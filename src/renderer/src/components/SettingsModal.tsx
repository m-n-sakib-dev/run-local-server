import { useEffect, useState, type ReactNode } from 'react'
import { MIN_REMOTE_PASSWORD_LENGTH } from '@shared/remoteProtocol'
import type { Command, RemoteAccessState, UpdateState } from '@shared/types'
import { useAppState } from '../context/AppStateContext'
import { useThemeContext } from '../context/ThemeContext'
import { useUpdates } from '../hooks/useUpdates'
import { isWeb } from '../platform'
import type { ThemeMode } from '../theme'
import { Modal } from './Modal'

const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark']

export function SettingsModal({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [autoLaunch, setAutoLaunch] = useState(false)

  useEffect(() => {
    void window.api.settings.getAutoLaunch().then(setAutoLaunch)
  }, [])

  return (
    <Modal title="Settings" onClose={onClose} wide>
      <div className="space-y-6">
        {!isWeb() && <GeneralSection autoLaunch={autoLaunch} setAutoLaunch={setAutoLaunch} />}
        {!isWeb() && <PhoneAccessSection />}
        <AppearanceSection />
        <AutoStartSection autoLaunch={autoLaunch} />
        {!isWeb() && <UpdatesSection />}
      </div>
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section>
      <h3 className="label mb-2">{title}</h3>
      {children}
    </section>
  )
}

function GeneralSection({
  autoLaunch,
  setAutoLaunch
}: {
  autoLaunch: boolean
  setAutoLaunch: (enabled: boolean) => void
}): React.JSX.Element {
  const toggle = async (): Promise<void> => {
    setAutoLaunch(await window.api.settings.setAutoLaunch(!autoLaunch))
  }

  return (
    <Section title="General">
      <label className="flex cursor-pointer items-start justify-between gap-4 rounded-md border border-border px-3 py-2.5">
        <span>
          <span className="block font-medium">Launch at login</span>
          <span className="mt-0.5 block text-muted">
            Opens Server Manager in the background (tray only) when you log in to your computer.
          </span>
        </span>
        <input
          type="checkbox"
          className="mt-1 accent-[var(--accent)]"
          checked={autoLaunch}
          onChange={() => void toggle()}
        />
      </label>
    </Section>
  )
}

function PhoneAccessSection(): React.JSX.Element {
  const [state, setState] = useState<RemoteAccessState | null>(null)
  const [copied, setCopied] = useState(false)
  const [editingLogin, setEditingLogin] = useState(false)

  // Tailscale and phones come and go while this is open.
  useEffect(() => {
    const refresh = (): void => void window.api.remoteAccess.getState().then(setState)
    refresh()
    const timer = setInterval(refresh, 2000)
    return () => clearInterval(timer)
  }, [])

  const toggle = async (): Promise<void> => {
    // The first time, it needs a login before it can go on.
    if (!state?.username) {
      setEditingLogin(!editingLogin)
      return
    }
    setState(await window.api.remoteAccess.setEnabled(!state.enabled))
  }
  const saveLogin = async (username: string, password: string): Promise<void> => {
    const firstTime = !state?.username
    let next = await window.api.remoteAccess.setCredentials(username, password)
    if (firstTime) next = await window.api.remoteAccess.setEnabled(true)
    setState(next)
    setEditingLogin(false)
  }
  const copy = (url: string): void => {
    window.api.copyText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Section title="Phone access">
      <div className="rounded-md border border-border">
        <label className="flex cursor-pointer items-start justify-between gap-4 px-3 py-2.5">
          <span>
            <span className="block font-medium">Control from your phone</span>
            <span className="mt-0.5 block text-muted">
              Opens this app in your phone's browser over Tailscale. Anyone with the username and
              password can run commands on this computer.
            </span>
          </span>
          <input
            type="checkbox"
            className="mt-1 accent-[var(--accent)]"
            checked={state?.enabled || (editingLogin && !state?.username)}
            disabled={!state}
            onChange={() => void toggle()}
          />
        </label>

        {state?.enabled && (
          <div className="border-t border-border px-3 py-2.5">
            {state.url ? (
              <Row
                left={
                  <span>
                    <span className="font-mono text-accent select-text">{state.url}</span>
                    <span className="block text-muted">
                      {state.connectedClients > 0
                        ? `${state.connectedClients} connected`
                        : 'Open this address on your phone.'}
                    </span>
                  </span>
                }
                right={
                  <button className="btn-ghost" onClick={() => copy(state.url!)}>
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                }
              />
            ) : (
              <p className="text-warning">
                {state.error ?? "Tailscale isn't connected on this computer. Waiting for it…"}
              </p>
            )}
          </div>
        )}

        {state && editingLogin ? (
          <PhoneLoginForm
            username={state.username}
            onSave={saveLogin}
            onCancel={() => setEditingLogin(false)}
          />
        ) : (
          state?.username && (
            <div className="border-t border-border px-3 py-2.5">
              <Row
                left={
                  <span className="block truncate">
                    Username <span className="font-mono">{state.username}</span>
                  </span>
                }
                right={
                  <button className="btn-ghost shrink-0" onClick={() => setEditingLogin(true)}>
                    Change login
                  </button>
                }
              />
            </div>
          )
        )}
      </div>
    </Section>
  )
}

/** Sets the phone login the first time, and changes it after that. */
function PhoneLoginForm({
  username: current,
  onSave,
  onCancel
}: {
  username: string | null
  onSave: (username: string, password: string) => Promise<void>
  onCancel: () => void
}): React.JSX.Element {
  const [username, setUsername] = useState(current ?? '')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = username.trim() !== '' && password.length >= MIN_REMOTE_PASSWORD_LENGTH

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault()
    try {
      await onSave(username, password)
    } catch {
      setError('Could not save the login. Try again.')
    }
  }

  return (
    <form
      className="space-y-3 border-t border-border px-3 py-3"
      onSubmit={(event) => void submit(event)}
    >
      <label className="block">
        <span className="label">Username</span>
        <input
          className="input"
          autoFocus
          spellCheck={false}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </label>
      <div>
        <label className="label" htmlFor="phone-password">
          {current ? 'New password' : 'Password'}
        </label>
        <div className="flex gap-2">
          <input
            id="phone-password"
            className="input"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={`At least ${MIN_REMOTE_PASSWORD_LENGTH} characters`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="btn-ghost shrink-0"
            onClick={() => setVisible(!visible)}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>
      {current && <p className="text-muted">Phones that are logged in will have to log in again.</p>}
      {error && <p className="text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary" disabled={!valid}>
          {current ? 'Save' : 'Save and turn on'}
        </button>
      </div>
    </form>
  )
}

function AppearanceSection(): React.JSX.Element {
  const { mode, setMode } = useThemeContext()

  return (
    <Section title="Appearance">
      <div className="flex gap-0.5 rounded-md border border-border p-0.5">
        {THEME_MODES.map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded px-2 py-1.5 capitalize transition-colors ${
              mode === m ? 'bg-accent text-accent-fg' : 'text-muted hover:bg-hover hover:text-fg'
            }`}
          >
            {m}
          </button>
        ))}
      </div>
    </Section>
  )
}

/** Every command across every project, with its "start when the app opens" flag. */
function AutoStartSection({ autoLaunch }: { autoLaunch: boolean }): React.JSX.Element {
  const { projects, commandsOf, mutate } = useAppState()
  const withCommands = projects.filter((p) => commandsOf(p.id).length > 0)
  const anyAutoStart = withCommands.some((p) => commandsOf(p.id).some((c) => c.autoStart))

  const toggle = (command: Command): Promise<void> =>
    mutate(() => window.api.commands.update(command.id, { autoStart: !command.autoStart }))

  return (
    <Section title="Start commands automatically">
      <p className="mb-2 text-muted">
        Ticked commands start by themselves whenever Server Manager opens
        {autoLaunch ? ' — including at login, since Launch at login is on.' : '.'}
      </p>

      {anyAutoStart && !autoLaunch && !isWeb() && (
        <p className="mb-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-warning">
          Turn on Launch at login above to have these servers running as soon as you log in.
        </p>
      )}

      {withCommands.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-muted">
          No commands yet.
        </p>
      ) : (
        <div className="divide-y divide-border rounded-md border border-border">
          {withCommands.map((project) => (
            <div key={project.id} className="px-3 py-2">
              <div className="mb-1 font-medium">{project.name}</div>
              {commandsOf(project.id).map((command) => (
                <label
                  key={command.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-hover"
                >
                  <input
                    type="checkbox"
                    className="accent-[var(--accent)]"
                    checked={command.autoStart}
                    onChange={() => void toggle(command)}
                  />
                  <span className="shrink-0">{command.name}</span>
                  <span className="truncate font-mono text-muted">{command.command}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

function UpdatesSection(): React.JSX.Element {
  const state = useUpdates()

  return (
    <Section title="Updates">
      <div className="rounded-md border border-border px-3 py-2.5">
        {state ? <UpdateBody state={state} /> : <span className="text-muted">Loading…</span>}
      </div>
    </Section>
  )
}

function UpdateBody({ state }: { state: UpdateState }): React.JSX.Element {
  const { status, currentVersion, canInstall, cannotInstallReason } = state
  const check = (): void => void window.api.updates.check()
  const install = (): void => void window.api.updates.install()

  const versionLine = (
    <span>
      Current version <span className="font-mono">{currentVersion}</span>
    </span>
  )

  switch (status.kind) {
    case 'checking':
      return <Row left={versionLine} right={<span className="text-muted">Checking…</span>} />

    case 'available':
      return (
        <div className="space-y-2">
          <Row
            left={
              <span>
                <span className="font-medium text-accent">
                  Version {status.version} is available
                </span>
                <span className="block text-muted">You have {currentVersion}</span>
              </span>
            }
            right={
              <button className="btn-primary" disabled={!canInstall} onClick={install}>
                Update now
              </button>
            }
          />
          {!canInstall && cannotInstallReason && (
            <p className="text-warning">{cannotInstallReason}</p>
          )}
          {status.notes && (
            <pre className="max-h-32 overflow-y-auto rounded bg-sunken px-2 py-1.5 font-sans whitespace-pre-wrap text-muted">
              {status.notes}
            </pre>
          )}
          {canInstall && (
            <p className="text-muted">
              Running servers are stopped, the app restarts on the new version, and auto-start
              commands come back up.
            </p>
          )}
        </div>
      )

    case 'downloading':
      return (
        <div className="space-y-2">
          <Row
            left={<span>Downloading {status.version}…</span>}
            right={<span className="font-mono text-muted">{status.percent}%</span>}
          />
          <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
            <div
              className="h-full bg-accent transition-[width]"
              style={{ width: `${status.percent}%` }}
            />
          </div>
        </div>
      )

    case 'installing':
      return <Row left={<span>Installing {status.version} — the app will restart…</span>} />

    case 'error':
      return (
        <div className="space-y-1">
          <Row
            left={versionLine}
            right={
              <button className="btn-ghost" onClick={check}>
                Try again
              </button>
            }
          />
          <p className="text-danger">{status.message}</p>
        </div>
      )

    case 'up-to-date':
      return (
        <Row
          left={
            <span>
              {versionLine}
              <span className="block text-success">You're on the latest version.</span>
            </span>
          }
          right={
            <button className="btn-ghost" onClick={check}>
              Check again
            </button>
          }
        />
      )

    default:
      return (
        <Row
          left={versionLine}
          right={
            <button className="btn-ghost" onClick={check}>
              Check for updates
            </button>
          }
        />
      )
  }
}

function Row({ left, right }: { left: ReactNode; right?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">{left}</div>
      {right}
    </div>
  )
}
