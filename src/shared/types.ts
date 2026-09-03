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
