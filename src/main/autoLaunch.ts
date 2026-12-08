import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { app } from 'electron'
import { getAutoLaunchEnabled, setAutoLaunchEnabled } from './store'

// Electron's login-item API only exists on macOS and Windows. On Linux the
// freedesktop way is a .desktop file in ~/.config/autostart, which GNOME, KDE,
// XFCE, Cinnamon etc. all honour. The flag tells us we were started that way.
const HIDDEN_FLAG = '--hidden'
const isLinux = process.platform === 'linux'

function linuxAutostartFile(): string {
  const configHome = process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
  return join(configHome, 'autostart', 'server-manager.desktop')
}

function linuxExecutable(): string {
  // An AppImage's execPath points inside a temporary mount; APPIMAGE is the real file.
  return process.env.APPIMAGE || process.execPath
}

function writeLinuxAutostart(enabled: boolean): void {
  const file = linuxAutostartFile()
  if (!enabled) {
    rmSync(file, { force: true })
    return
  }
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(
    file,
    [
      '[Desktop Entry]',
      'Type=Application',
      'Name=Server Manager',
      `Exec="${linuxExecutable()}" ${HIDDEN_FLAG}`,
      'X-GNOME-Autostart-enabled=true',
      'Terminal=false',
      ''
    ].join('\n')
  )
}

/** The OS is the source of truth — the user may have toggled it in system settings. */
export function syncAutoLaunchFromOs(): boolean {
  const enabled = isLinux
    ? existsSync(linuxAutostartFile())
    : app.getLoginItemSettings().openAtLogin
  if (enabled !== getAutoLaunchEnabled()) setAutoLaunchEnabled(enabled)
  return enabled
}

export function setAutoLaunch(enabled: boolean): boolean {
  if (isLinux) writeLinuxAutostart(enabled)
  else app.setLoginItemSettings({ openAtLogin: enabled })
  setAutoLaunchEnabled(enabled)
  return enabled
}

/** True when the OS started the app at login rather than the user opening it. */
export function wasOpenedAtLogin(): boolean {
  if (isLinux) return process.argv.includes(HIDDEN_FLAG)
  return app.getLoginItemSettings().wasOpenedAtLogin === true
}
