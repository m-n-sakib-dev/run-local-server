import { existsSync } from 'node:fs'
import * as pty from 'node-pty'
import { IPC } from '@shared/ipcChannels'
import type {
  CommandRuntimeState,
  CommandRuntimeStatus,
  PtyBuffer,
  PtyDataPayload
} from '@shared/types'
import { getCommand, resolveCwd, snapshot } from './store'
import { getMainWindow } from './window'

/** The user's own login shell when it's one that understands `-ilc` the way
 *  zsh/bash do; otherwise the platform default (zsh on macOS, bash on Linux). */
function userShell(): string {
  const shell = process.env.SHELL
  if (shell && /\/(zsh|bash)$/.test(shell) && existsSync(shell)) return shell
  return process.platform === 'darwin' ? '/bin/zsh' : '/bin/bash'
}

interface Session {
  pty: pty.IPty
  status: CommandRuntimeStatus
  pid: number
  startedAt: number
  /** Distinguishes "user pressed Stop" from "the process died on its own". */
  userInitiatedStop: boolean
  killTimer?: NodeJS.Timeout
  exitWaiters: Array<() => void>
}

/** SIGTERM grace period before we escalate to SIGKILL. */
const GRACEFUL_KILL_MS = 3000
/** Scrollback kept per command so a terminal mounting late can replay it. */
const MAX_BUFFER_CHARS = 200_000

const sessions = new Map<string, Session>()
/** Last known state per command, so a fresh renderer can resync after a reload. */
const lastState = new Map<string, CommandRuntimeState>()
/** Terminal size reported by the renderer, remembered across restarts. */
const preferredSize = new Map<string, { cols: number; rows: number }>()
/** In-memory only — output is deliberately never written to disk. */
const buffers = new Map<string, PtyBuffer>()

function send(channel: string, payload: unknown): void {
  const win = getMainWindow()
  if (win && !win.webContents.isDestroyed()) win.webContents.send(channel, payload)
}

function emitState(state: CommandRuntimeState): CommandRuntimeState {
  lastState.set(state.commandId, state)
  send(IPC.commandsStatusChanged, state)
  return state
}

function emitData(commandId: string, data: string): void {
  const buffer = buffers.get(commandId) ?? { text: '', seq: 0 }
  buffer.seq += data.length
  buffer.text = (buffer.text + data).slice(-MAX_BUFFER_CHARS)
  buffers.set(commandId, buffer)
  send(IPC.ptyData, { commandId, data, seq: buffer.seq } satisfies PtyDataPayload)
}

/** A terminal replays this on mount and then ignores any chunk at or below `seq`. */
export function getBuffer(commandId: string): PtyBuffer {
  const buffer = buffers.get(commandId)
  return buffer ? { ...buffer } : { text: '', seq: 0 }
}

export function getState(commandId: string): CommandRuntimeState {
  return lastState.get(commandId) ?? { commandId, status: 'idle' }
}

export function getAllRuntimeStatus(): Record<string, CommandRuntimeState> {
  return Object.fromEntries(lastState)
}

export function isRunning(commandId: string): boolean {
  const status = sessions.get(commandId)?.status
  return status === 'running' || status === 'starting' || status === 'restarting'
}

export function resize(commandId: string, cols: number, rows: number): void {
  if (cols < 1 || rows < 1) return
  preferredSize.set(commandId, { cols, rows })
  const session = sessions.get(commandId)
  if (!session) return
  try {
    session.pty.resize(cols, rows)
  } catch {
    // The pty can exit between the renderer measuring and this call landing.
  }
}

/** Forwards keystrokes from the UI terminal into the running process. */
export function write(commandId: string, data: string): void {
  const session = sessions.get(commandId)
  if (!session) return
  try {
    session.pty.write(data)
  } catch {
    // Race with an exiting process; nothing to do.
  }
}

export function start(commandId: string): CommandRuntimeState {
  if (isRunning(commandId)) return getState(commandId)

  const command = getCommand(commandId)
  if (!command) return emitState({ commandId, status: 'idle' })

  const cwd = resolveCwd(command)
  if (!existsSync(cwd)) {
    emitData(commandId, `\r\n\x1b[31mWorking directory not found: ${cwd}\x1b[0m\r\n`)
    return emitState({ commandId, status: 'crashed', exitCode: null })
  }

  emitState({ commandId, status: 'starting' })

  const { cols, rows } = preferredSize.get(commandId) ?? { cols: 80, rows: 24 }

  let child: pty.IPty
  try {
    // `-ilc` matters: a GUI app (Finder launch or login item) inherits none of the
    // shell PATH, so without an interactive login shell sourcing .zshrc/.zprofile,
    // nvm/Homebrew/volta installs of node & npm are simply not found.
    child = pty.spawn(userShell(), ['-ilc', command.command], {
      name: 'xterm-256color',
      cwd,
      cols,
      rows,
      env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' } as Record<
        string,
        string
      >
    })
  } catch (error) {
    emitData(commandId, `\r\n\x1b[31mFailed to start: ${String(error)}\x1b[0m\r\n`)
    return emitState({ commandId, status: 'crashed', exitCode: null })
  }

  const session: Session = {
    pty: child,
    status: 'running',
    pid: child.pid,
    startedAt: Date.now(),
    userInitiatedStop: false,
    exitWaiters: []
  }
  sessions.set(commandId, session)

  child.onData((data) => emitData(commandId, data))

  child.onExit(({ exitCode, signal }) => {
    if (session.killTimer) clearTimeout(session.killTimer)
    sessions.delete(commandId)
    session.exitWaiters.forEach((resolve) => resolve())
    session.exitWaiters.length = 0

    const stoppedByUser = session.userInitiatedStop
    const status: CommandRuntimeStatus = stoppedByUser ? 'stopped' : 'crashed'
    emitData(
      commandId,
      stoppedByUser
        ? `\r\n\x1b[90m— stopped —\x1b[0m\r\n`
        : `\r\n\x1b[31m— exited (code ${exitCode})\x1b[0m\r\n`
    )
    emitState({ commandId, status, exitCode, signal: signal ?? null })
  })

  return emitState({
    commandId,
    status: 'running',
    pid: session.pid,
    startedAt: session.startedAt
  })
}

function waitForExit(session: Session): Promise<void> {
  return new Promise((resolve) => session.exitWaiters.push(resolve))
}

export async function stop(commandId: string): Promise<CommandRuntimeState> {
  const session = sessions.get(commandId)
  if (!session) return getState(commandId)

  session.userInitiatedStop = true
  session.status = 'stopping'
  emitState({ commandId, status: 'stopping', pid: session.pid })

  const exited = waitForExit(session)
  try {
    // Killing the pty's shell signals its whole foreground process group, the
    // same way Ctrl+C in a real terminal takes down the dev server it spawned.
    session.pty.kill('SIGTERM')
  } catch {
    // Already gone; onExit still fires.
  }

  session.killTimer = setTimeout(() => {
    try {
      session.pty.kill('SIGKILL')
    } catch {
      // Nothing left to kill.
    }
  }, GRACEFUL_KILL_MS)

  await exited
  return getState(commandId)
}

export async function restart(commandId: string): Promise<CommandRuntimeState> {
  if (sessions.has(commandId)) {
    emitState({ commandId, status: 'restarting' })
    await stop(commandId)
  }
  emitData(commandId, `\r\n\x1b[90m— restarting —\x1b[0m\r\n`)
  return start(commandId)
}

/** Called before quitting so no dev server is left orphaned. */
export async function stopAll(): Promise<void> {
  await Promise.all([...sessions.keys()].map((id) => stop(id)))
}

export function forgetCommand(commandId: string): void {
  lastState.delete(commandId)
  preferredSize.delete(commandId)
  buffers.delete(commandId)
}

/** Runs the commands the user flagged as autoStart, once, at app launch. */
export function startAutoStartCommands(): void {
  for (const command of snapshot().commands) {
    if (command.autoStart) start(command.id)
  }
}
