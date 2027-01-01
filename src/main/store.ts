import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot } from '@shared/api'
import type {
  Command,
  CommandInput,
  PersistedState,
  Project,
  ProjectInput,
  RemoteCredentials
} from '@shared/types'
import { broadcast } from './broadcast'

const EMPTY: PersistedState = {
  projects: [],
  commands: [],
  autoLaunchEnabled: false,
  remoteAccessEnabled: false
}

let statePath = ''
let state: PersistedState = EMPTY

/** Must run after app.whenReady() — userData isn't resolvable before that. */
export function initStore(): void {
  statePath = join(app.getPath('userData'), 'data.json')
  state = load()
}

function load(): PersistedState {
  if (!existsSync(statePath)) return { ...EMPTY }
  try {
    const parsed = JSON.parse(readFileSync(statePath, 'utf-8')) as Partial<PersistedState>
    // Self-heal rather than crash on a hand-edited or truncated file.
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      commands: Array.isArray(parsed.commands) ? parsed.commands : [],
      autoLaunchEnabled: Boolean(parsed.autoLaunchEnabled),
      remoteAccessEnabled: Boolean(parsed.remoteAccessEnabled),
      remoteCredentials: parsed.remoteCredentials
    }
  } catch (error) {
    // Keep the unreadable file — the next write would otherwise erase whatever
    // projects were in it, and a hand-fixable backup beats silent data loss.
    const backup = `${statePath}.corrupt-${Date.now()}`
    try {
      renameSync(statePath, backup)
      console.error(`[store] unreadable data.json, moved to ${backup}:`, error)
    } catch (renameError) {
      console.error('[store] unreadable data.json and could not back it up:', renameError)
    }
    return { ...EMPTY }
  }
}

/** Temp file + rename, so a crash mid-write can't leave a half-written config. */
function persist(): void {
  mkdirSync(dirname(statePath), { recursive: true })
  const tmp = `${statePath}.tmp`
  // Readable by this user only: it holds the phone-access login.
  writeFileSync(tmp, JSON.stringify(state, null, 2), { encoding: 'utf-8', mode: 0o600 })
  renameSync(tmp, statePath)
  // An edit made on the phone has to show up on the PC, and the other way round.
  broadcast(IPC.stateChanged, snapshot())
}

export function snapshot(): AppSnapshot {
  return { projects: state.projects, commands: state.commands }
}

export function getProject(id: string): Project | undefined {
  return state.projects.find((p) => p.id === id)
}

export function getCommand(id: string): Command | undefined {
  return state.commands.find((c) => c.id === id)
}

export function getCommandsForProject(projectId: string): Command[] {
  return state.commands.filter((c) => c.projectId === projectId)
}

export function createProject(input: ProjectInput): Project {
  const now = Date.now()
  const project: Project = {
    id: randomUUID(),
    name: input.name.trim(),
    cwd: input.cwd?.trim() || undefined,
    createdAt: now,
    updatedAt: now
  }
  state.projects.push(project)
  persist()
  return project
}

export function updateProject(id: string, patch: Partial<ProjectInput>): Project | undefined {
  const project = getProject(id)
  if (!project) return undefined
  if (patch.name !== undefined) project.name = patch.name.trim()
  if (patch.cwd !== undefined) project.cwd = patch.cwd.trim() || undefined
  project.updatedAt = Date.now()
  persist()
  return project
}

/** Removes the project and its commands. Callers stop running ptys first. */
export function deleteProject(id: string): void {
  state.projects = state.projects.filter((p) => p.id !== id)
  state.commands = state.commands.filter((c) => c.projectId !== id)
  persist()
}

export function createCommand(projectId: string, input: CommandInput): Command | undefined {
  if (!getProject(projectId)) return undefined
  const now = Date.now()
  const command: Command = {
    id: randomUUID(),
    projectId,
    name: input.name.trim(),
    command: input.command.trim(),
    cwd: input.cwd?.trim() || undefined,
    autoStart: Boolean(input.autoStart),
    createdAt: now,
    updatedAt: now
  }
  state.commands.push(command)
  persist()
  return command
}

export function updateCommand(id: string, patch: Partial<CommandInput>): Command | undefined {
  const command = getCommand(id)
  if (!command) return undefined
  if (patch.name !== undefined) command.name = patch.name.trim()
  if (patch.command !== undefined) command.command = patch.command.trim()
  if (patch.cwd !== undefined) command.cwd = patch.cwd.trim() || undefined
  if (patch.autoStart !== undefined) command.autoStart = patch.autoStart
  command.updatedAt = Date.now()
  persist()
  return command
}

export function deleteCommand(id: string): void {
  state.commands = state.commands.filter((c) => c.id !== id)
  persist()
}

/** Where a command actually runs: its own cwd, else its project's, else $HOME. */
export function resolveCwd(command: Command): string {
  return command.cwd || getProject(command.projectId)?.cwd || app.getPath('home')
}

export function getAutoLaunchEnabled(): boolean {
  return state.autoLaunchEnabled
}

export function setAutoLaunchEnabled(enabled: boolean): void {
  state.autoLaunchEnabled = enabled
  persist()
}

export function getRemoteAccessEnabled(): boolean {
  // Never on without a login, whatever the file says.
  return state.remoteAccessEnabled && state.remoteCredentials !== undefined
}

export function setRemoteAccessEnabled(enabled: boolean): void {
  state.remoteAccessEnabled = enabled
  persist()
}

export function getRemoteCredentials(): RemoteCredentials | undefined {
  return state.remoteCredentials
}

export function setRemoteCredentials(credentials: RemoteCredentials): void {
  state.remoteCredentials = credentials
  persist()
}
