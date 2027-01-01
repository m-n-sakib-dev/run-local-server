import { spawn } from 'node:child_process'
import {
  accessSync,
  chmodSync,
  constants,
  createWriteStream,
  existsSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { app, BrowserWindow, net } from 'electron'
import { IPC } from '@shared/ipcChannels'
import type { UpdateState, UpdateStatus } from '@shared/types'

/**
 * In-app updater backed by GitHub Releases.
 *
 * electron-updater isn't used because on macOS it goes through Squirrel.Mac,
 * which refuses any update that isn't signed with an Apple Developer ID — and
 * this app is only ad-hoc signed. So instead:
 *   macOS     download the .zip, unpack it, and once we've quit, a tiny shell
 *             script swaps the .app bundle and reopens it.
 *   .deb      download it and install with `pkexec dpkg -i` (graphical password
 *             prompt), then relaunch.
 *   AppImage  download it next to the running file and rename it over the top.
 */

const REPO = 'm-n-sakib-dev/run-local-server'
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`
const RELEASES_PAGE = `https://github.com/${REPO}/releases`

interface ReleaseAsset {
  name: string
  size: number
  browser_download_url: string
}

interface Release {
  tag_name: string
  body: string | null
  assets: ReleaseAsset[]
}

type InstallKind = 'mac' | 'deb' | 'appimage'

let status: UpdateStatus = { kind: 'idle' }
let latest: { version: string; asset: ReleaseAsset } | null = null

/** For testing the whole flow against an existing release: set this to an older
 *  version (e.g. 0.0.1) and the app behaves as if it were that version. */
function currentVersion(): string {
  return process.env.SERVER_MANAGER_PRETEND_VERSION || app.getVersion()
}

// ── What kind of install is this? ──────────────────────────────────────────

function macAppBundle(): string {
  // …/Server Manager.app/Contents/MacOS/Server Manager → …/Server Manager.app
  return resolve(process.execPath, '../../..')
}

function isWritable(path: string): boolean {
  try {
    accessSync(path, constants.W_OK)
    return true
  } catch {
    return false
  }
}

function installKind(): { kind: InstallKind } | { reason: string } {
  if (!app.isPackaged)
    return { reason: 'Updates install only in the packaged app, not in dev mode.' }

  if (process.platform === 'darwin') {
    const bundle = macAppBundle()
    if (bundle.startsWith('/Volumes/'))
      return {
        reason: 'Drag Server Manager into Applications first — it is running from the disk image.'
      }
    if (bundle.includes('/AppTranslocation/'))
      return {
        reason:
          'macOS is running this copy from a read-only location. Move it into Applications and open it again.'
      }
    if (!isWritable(dirname(bundle)) || !isWritable(bundle))
      return { reason: `No permission to replace ${bundle}.` }
    return { kind: 'mac' }
  }

  if (process.platform === 'linux') {
    const appImage = process.env.APPIMAGE
    if (appImage) {
      return isWritable(dirname(appImage))
        ? { kind: 'appimage' }
        : { reason: `No permission to replace ${appImage}.` }
    }
    if (process.execPath.startsWith('/opt/')) {
      return existsSync('/usr/bin/pkexec')
        ? { kind: 'deb' }
        : { reason: 'Installing the update needs pkexec (package "pkexec" / "policykit-1").' }
    }
    return {
      reason: 'This copy was not installed from the .deb or AppImage, so it cannot update itself.'
    }
  }

  return { reason: 'Updates are not supported on this platform.' }
}

// ── State ──────────────────────────────────────────────────────────────────

export function getUpdateState(): UpdateState {
  const install = installKind()
  return {
    currentVersion: currentVersion(),
    canInstall: 'kind' in install,
    cannotInstallReason: 'reason' in install ? install.reason : undefined,
    status
  }
}

function setStatus(next: UpdateStatus): void {
  status = next
  const state = getUpdateState()
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(IPC.updatesStateChanged, state)
  }
}

const busy = (): boolean => status.kind === 'downloading' || status.kind === 'installing'

// ── Checking ───────────────────────────────────────────────────────────────

function parseVersion(version: string): number[] {
  return version
    .replace(/^v/, '')
    .split('-')[0]
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0)
}

function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate)
  const b = parseVersion(current)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff > 0
  }
  return false
}

const ARCH_ALIASES: Record<string, string[]> = {
  x64: ['x64', 'amd64', 'x86_64'],
  arm64: ['arm64', 'aarch64']
}

function pickAsset(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  const arches = ARCH_ALIASES[process.arch] ?? [process.arch]
  const matchesArch = (name: string): boolean => arches.some((a) => name.includes(a))
  const install = installKind()
  // Without an installable kind we still want to report "update available".
  const kind: InstallKind =
    'kind' in install
      ? install.kind
      : process.platform === 'darwin'
        ? 'mac'
        : process.env.APPIMAGE
          ? 'appimage'
          : 'deb'
  const extension = { mac: '.zip', deb: '.deb', appimage: '.AppImage' }[kind]
  return assets.find((a) => a.name.endsWith(extension) && matchesArch(a.name))
}

/** The REST API gives everything in one call, but allows only 60 anonymous
 *  requests an hour per IP — easily used up on a shared office network. */
async function fetchLatestFromApi(): Promise<Release | 'rate-limited'> {
  const response = await net.fetch(LATEST_RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' }
  })
  if (response.status === 403 || response.status === 429) return 'rate-limited'
  if (response.status === 404) throw new Error('No releases have been published yet.')
  if (!response.ok) throw new Error(`GitHub answered ${response.status}.`)
  return (await response.json()) as Release
}

/** Fallback through the plain website, which has no such limit: /releases/latest
 *  redirects to the newest tag, and expanded_assets lists that tag's files.
 *  Sizes aren't listed there (0 = take the download's Content-Length). */
async function fetchLatestFromWebsite(): Promise<Release> {
  // Node's fetch, not net.fetch: Electron leaves `response.url` empty, and the
  // address we were redirected to is the whole point here.
  const latestPage = await fetch(`${RELEASES_PAGE}/latest`)
  if (!latestPage.ok) throw new Error(`GitHub answered ${latestPage.status}.`)
  const tag = /\/releases\/tag\/([^/?#]+)$/.exec(latestPage.url)?.[1]
  if (!tag) throw new Error('No releases have been published yet.')

  const assetsPage = await net.fetch(`${RELEASES_PAGE}/expanded_assets/${tag}`)
  if (!assetsPage.ok) throw new Error(`GitHub answered ${assetsPage.status}.`)
  const html = await assetsPage.text()
  const names = new Set(
    [...html.matchAll(/\/releases\/download\/[^/"]+\/([^"]+)"/g)].map((m) =>
      decodeURIComponent(m[1])
    )
  )
  return {
    tag_name: decodeURIComponent(tag),
    body: null,
    assets: [...names].map((name) => ({
      name,
      size: 0,
      browser_download_url: `${RELEASES_PAGE}/download/${tag}/${encodeURIComponent(name)}`
    }))
  }
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (busy()) return getUpdateState()
  setStatus({ kind: 'checking' })
  try {
    const fromApi = await fetchLatestFromApi()
    const release = fromApi === 'rate-limited' ? await fetchLatestFromWebsite() : fromApi
    const version = release.tag_name.replace(/^v/, '')

    if (!isNewer(version, currentVersion())) {
      latest = null
      setStatus({ kind: 'up-to-date', checkedAt: Date.now() })
      return getUpdateState()
    }

    const asset = pickAsset(release.assets)
    if (!asset)
      throw new Error(
        `Version ${version} has no download for this system (${process.platform}-${process.arch}).`
      )
    latest = { version, asset }
    setStatus({ kind: 'available', version, notes: (release.body ?? '').trim().slice(0, 4000) })
  } catch (error) {
    latest = null
    setStatus({ kind: 'error', message: errorMessage(error) })
  }
  return getUpdateState()
}

// ── Installing ─────────────────────────────────────────────────────────────

async function download(asset: ReleaseAsset, destination: string, version: string): Promise<void> {
  const response = await net.fetch(asset.browser_download_url)
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status}).`)

  const total = Number(response.headers.get('content-length')) || asset.size
  if (!total) throw new Error('Could not tell how big the download is. Please try again.')
  const file = createWriteStream(destination)
  const reader = response.body.getReader()
  let received = 0
  let lastPercent = -1
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.byteLength
      if (!file.write(value)) await new Promise<void>((r) => file.once('drain', () => r()))
      const percent = Math.floor((received / total) * 100)
      if (percent !== lastPercent) {
        lastPercent = percent
        setStatus({ kind: 'downloading', version, percent })
      }
    }
  } finally {
    await new Promise<void>((r) => file.end(r))
  }
  // Cheap integrity check: a truncated download is the realistic failure.
  if (statSync(destination).size !== (asset.size || total)) {
    throw new Error('The download was incomplete. Please try again.')
  }
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (chunk) => (stderr += String(chunk)))
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolvePromise()
      else reject(new Error(stderr.trim() || `${command} exited with code ${code}`))
    })
  })
}

/** Relaunch without --hidden: after an update the user should see the window. */
function relaunchArgs(): string[] {
  return process.argv.slice(1).filter((arg) => arg !== '--hidden')
}

async function installMac(zip: string, workDir: string): Promise<void> {
  const unpacked = join(workDir, 'unpacked')
  // ditto keeps the bundle's symlinks and signature intact; unzip can break them.
  await run('/usr/bin/ditto', ['-x', '-k', zip, unpacked])
  const newApp = readdirSync(unpacked).find((name) => name.endsWith('.app'))
  if (!newApp) throw new Error('The downloaded archive did not contain the app.')

  // The bundle can't be replaced while we're running, so a detached script
  // waits for this process to exit, swaps the bundles (rolling back if the
  // move fails) and opens the new one.
  const script = join(workDir, 'swap.sh')
  writeFileSync(
    script,
    `#!/bin/bash
APP="$1"; NEW="$2"; PID="$3"
while kill -0 "$PID" 2>/dev/null; do sleep 0.3; done
rm -rf "$APP.old"
if mv "$APP" "$APP.old" && mv "$NEW" "$APP"; then
  rm -rf "$APP.old"
else
  rm -rf "$APP"; mv "$APP.old" "$APP"
fi
xattr -dr com.apple.quarantine "$APP" 2>/dev/null
open "$APP"
rm -rf "${workDir}"
`,
    { mode: 0o755 }
  )
  spawn('/bin/bash', [script, macAppBundle(), join(unpacked, newApp), String(process.pid)], {
    detached: true,
    stdio: 'ignore'
  }).unref()
  app.quit()
}

/** Runs a command as root behind the desktop's password prompt. */
async function runAsRoot(command: string[]): Promise<void> {
  const pkexec = ['/usr/bin/pkexec', ...command]
  try {
    await run(pkexec[0], pkexec.slice(1))
  } catch (error) {
    // Despite the wording, pkexec itself is usually fine. Depending on how the app
    // was launched, Linux can bar it and everything it starts from gaining root.
    // The user's systemd isn't under that restriction, so have it start pkexec.
    if (!/must be setuid root/i.test(errorMessage(error))) throw error
    await run('systemd-run', ['--user', '--wait', '--pipe', '--collect', '--quiet', ...pkexec])
  }
}

async function installDeb(deb: string, workDir: string): Promise<void> {
  try {
    await runAsRoot(['dpkg', '-i', deb])
  } catch (error) {
    // 126: the user dismissed the password prompt.
    throw new Error(
      /126|dismissed|Not authorized/i.test(errorMessage(error))
        ? 'Installation was cancelled.'
        : `Installing the package failed: ${errorMessage(error)}`
    )
  }
  rmSync(workDir, { recursive: true, force: true })
  app.relaunch({ args: relaunchArgs() })
  app.quit()
}

function installAppImage(downloaded: string): void {
  const target = process.env.APPIMAGE as string
  chmodSync(downloaded, 0o755)
  renameSync(downloaded, target) // same directory, so this is an atomic swap
  app.relaunch({ execPath: target, args: relaunchArgs() })
  app.quit()
}

export async function installUpdate(): Promise<void> {
  if (busy() || !latest) return
  const install = installKind()
  if (!('kind' in install)) {
    setStatus({ kind: 'error', message: install.reason })
    return
  }
  const { version, asset } = latest
  const workDir = mkdtempSync(join(app.getPath('temp'), 'server-manager-update-'))

  try {
    setStatus({ kind: 'downloading', version, percent: 0 })
    // An AppImage is downloaded beside the running file so the final rename
    // can't cross filesystems.
    const destination =
      install.kind === 'appimage' ? `${process.env.APPIMAGE}.download` : join(workDir, asset.name)
    await download(asset, destination, version)

    setStatus({ kind: 'installing', version })
    if (install.kind === 'mac') await installMac(destination, workDir)
    else if (install.kind === 'deb') await installDeb(destination, workDir)
    else installAppImage(destination)
  } catch (error) {
    if (install.kind === 'appimage') rmSync(`${process.env.APPIMAGE}.download`, { force: true })
    rmSync(workDir, { recursive: true, force: true })
    setStatus({ kind: 'error', message: errorMessage(error) })
  }
}

/** A quiet check shortly after launch, so the Settings button can show a dot. */
export function checkInBackgroundOnLaunch(): void {
  if (!app.isPackaged) return
  setTimeout(() => void checkForUpdates(), 10_000)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
