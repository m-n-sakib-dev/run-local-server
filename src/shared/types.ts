/** A project groups the commands you run together, e.g. "Backend API". */
export interface Project {
  id: string
  name: string
  /** Default working directory; commands inherit this unless they set their own. */
  cwd?: string
  createdAt: number
  updatedAt: number
}

/** One saved terminal command inside a project, e.g. "API server" -> `npm run dev`. */
export interface Command {
  id: string
  projectId: string
  name: string
  command: string
  /** Overrides the project's cwd when set. */
  cwd?: string
  /** Run this command automatically when the app launches. */
  autoStart: boolean
  createdAt: number
  updatedAt: number
}

export type ProjectInput = Pick<Project, 'name' | 'cwd'>
export type CommandInput = Pick<Command, 'name' | 'command' | 'cwd' | 'autoStart'>

export type CommandRuntimeStatus =
  | 'idle'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'restarting'
  | 'stopped'
  | 'crashed'

/** Live process state. Owned by the main process only — never persisted. */
export interface CommandRuntimeState {
  commandId: string
  status: CommandRuntimeStatus
  pid?: number
  exitCode?: number | null
  signal?: number | null
  startedAt?: number
}

/** Everything that gets written to disk. */
export interface PersistedState {
  projects: Project[]
  commands: Command[]
  autoLaunchEnabled: boolean
  /** Serve the UI to other devices on the user's Tailscale network. */
  remoteAccessEnabled: boolean
  remoteCredentials?: RemoteCredentials
}

/** Login for phone access. The password itself is never stored. */
export interface RemoteCredentials {
  username: string
  salt: string
  hash: string
  /** Signs login tokens; replaced whenever the login changes. */
  secret: string
}

export interface RemoteAccessState {
  enabled: boolean
  /** Null until a login has been set, which has to happen before turning it on. */
  username: string | null
  /** Address to open on the phone; null while off or Tailscale isn't connected. */
  url: string | null
  error?: string
  connectedClients: number
}

export interface PtyDataPayload {
  commandId: string
  data: string
  /** Cumulative character count emitted for this command, used to de-dupe replays. */
  seq: number
}

/** Scrollback replay handed to a terminal when it mounts. */
export interface PtyBuffer {
  text: string
  seq: number
}

export type ThemeMode = 'system' | 'light' | 'dark'

/** Colours for the Linux window-controls overlay, read from the CSS tokens. */
export interface TitleBarColors {
  color: string
  symbolColor: string
}

/** Where the in-app updater is. Pushed main -> renderer on every change. */
export type UpdateStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'up-to-date'; checkedAt: number }
  | { kind: 'available'; version: string; notes: string }
  | { kind: 'downloading'; version: string; percent: number }
  | { kind: 'installing'; version: string }
  | { kind: 'error'; message: string }

export interface UpdateState {
  currentVersion: string
  /** False when this copy can't replace itself (dev build, run from the DMG, …). */
  canInstall: boolean
  /** Why canInstall is false, in words the user can act on. */
  cannotInstallReason?: string
  status: UpdateStatus
}
