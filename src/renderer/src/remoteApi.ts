import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot, RendererApi } from '@shared/api'
import {
  REMOTE_WS_PROTOCOL,
  type RemoteClientMessage,
  type RemoteServerMessage
} from '@shared/remoteProtocol'
import type { CommandRuntimeState, PtyDataPayload } from '@shared/types'
import { isLoggedIn, readToken } from './session'

// What the preload bridge is to the app window, this is to a phone's browser: the
// same RendererApi, carried over a WebSocket to remoteServer.ts on the PC.

const PING_INTERVAL_MS = 15_000
/** No answer for this long means the socket is dead, even if it claims otherwise. */
const PONG_TIMEOUT_MS = 4000
const MAX_RETRY_DELAY_MS = 5000

interface PendingCall {
  message: RemoteClientMessage
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

class Connection {
  private socket: WebSocket | null = null
  private nextId = 1
  private retries = 0
  private retryTimer?: number
  private pongTimer?: number
  /** False until the very first connection, when early calls wait instead of failing. */
  private everConnected = false
  private pending = new Map<number, PendingCall>()
  private watchCounts = new Map<string, number>()
  private eventListeners = new Map<string, Set<(payload: never) => void>>()
  private connectionListeners = new Set<(connected: boolean) => void>()

  /** Called once logged in. Requests made before that wait for it. */
  start(): void {
    this.connect()
    window.setInterval(() => {
      if (!document.hidden) this.checkAlive()
    }, PING_INTERVAL_MS)
    // Phones freeze background tabs and drop their sockets without telling the
    // page, so check the moment the user comes back rather than waiting.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.checkAlive()
    })
    window.addEventListener('online', () => this.checkAlive())
    window.addEventListener('pageshow', () => this.checkAlive())
  }

  private get isOpen(): boolean {
    return this.socket?.readyState === WebSocket.OPEN
  }

  private connect(): void {
    window.clearTimeout(this.retryTimer)
    const socket = new WebSocket(`ws://${location.host}/ws`, [REMOTE_WS_PROTOCOL, readToken()])
    this.socket = socket

    socket.onopen = () => {
      if (socket !== this.socket) return
      this.retries = 0
      for (const commandId of this.watchCounts.keys()) this.post({ type: 'watch', commandId })
      for (const call of this.pending.values()) this.post(call.message)
      if (this.everConnected) this.notify(true)
      this.everConnected = true
    }
    socket.onmessage = (event) => {
      if (socket === this.socket) this.receive(JSON.parse(event.data as string))
    }
    socket.onclose = () => this.dropped(socket)
  }

  private dropped(socket: WebSocket): void {
    if (socket !== this.socket) return
    this.socket = null
    window.clearTimeout(this.pongTimer)
    this.pongTimer = undefined
    // Don't replay a Start or Stop tapped before the drop: by the time we're back
    // it may no longer be what the user wants.
    if (this.everConnected) {
      for (const { reject } of this.pending.values()) reject(new Error('Connection lost'))
      this.pending.clear()
    }
    this.notify(false)
    // A refused login looks just like a dropped link from here, so ask. Reloading
    // brings up the login screen.
    void isLoggedIn().then((ok) => {
      if (!ok) location.reload()
    })
    const delay = Math.min(MAX_RETRY_DELAY_MS, 300 * 2 ** this.retries++)
    this.retryTimer = window.setTimeout(() => this.connect(), delay)
  }

  private checkAlive(): void {
    if (!this.socket) {
      this.retries = 0
      this.connect()
      return
    }
    if (this.pongTimer !== undefined) return
    const socket = this.socket
    if (this.isOpen) this.post({ type: 'ping' })
    this.pongTimer = window.setTimeout(() => {
      this.pongTimer = undefined
      if (socket !== this.socket) return
      // close() can hang for a long time on a dead link, so move on without it.
      socket.close()
      this.dropped(socket)
    }, PONG_TIMEOUT_MS)
  }

  private receive(message: RemoteServerMessage): void {
    // Any traffic proves the link works, not only a pong.
    window.clearTimeout(this.pongTimer)
    this.pongTimer = undefined

    if (message.type === 'event') {
      this.eventListeners.get(message.channel)?.forEach((cb) => cb(message.payload as never))
    } else if (message.type === 'result' || message.type === 'error') {
      const call = this.pending.get(message.id)
      this.pending.delete(message.id)
      if (message.type === 'result') call?.resolve(message.result)
      else call?.reject(new Error(message.message))
    }
  }

  private notify(connected: boolean): void {
    this.connectionListeners.forEach((cb) => cb(connected))
  }

  private post(message: RemoteClientMessage): void {
    if (this.isOpen) this.socket?.send(JSON.stringify(message))
  }

  invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.isOpen && this.everConnected) {
        reject(new Error('Not connected'))
        return
      }
      const id = this.nextId++
      const message: RemoteClientMessage = { type: 'invoke', id, channel, args }
      this.pending.set(id, { message, resolve: resolve as (value: unknown) => void, reject })
      this.post(message)
    })
  }

  send(channel: string, ...args: unknown[]): void {
    this.post({ type: 'send', channel, args })
  }

  onEvent<T>(channel: string, cb: (payload: T) => void): () => void {
    const listeners = this.eventListeners.get(channel) ?? new Set()
    this.eventListeners.set(channel, listeners)
    listeners.add(cb)
    return () => listeners.delete(cb)
  }

  onConnectionChanged(cb: (connected: boolean) => void): () => void {
    this.connectionListeners.add(cb)
    return () => this.connectionListeners.delete(cb)
  }

  watch(commandId: string): () => void {
    const count = this.watchCounts.get(commandId) ?? 0
    this.watchCounts.set(commandId, count + 1)
    if (count === 0) this.post({ type: 'watch', commandId })
    return () => {
      const left = (this.watchCounts.get(commandId) ?? 1) - 1
      if (left > 0) {
        this.watchCounts.set(commandId, left)
        return
      }
      this.watchCounts.delete(commandId)
      this.post({ type: 'unwatch', commandId })
    }
  }
}

/** navigator.clipboard only exists on https pages, and this one is plain http. */
function copyText(text: string): void {
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.className = 'fixed top-0 left-0 opacity-0'
  document.body.append(area)
  area.select()
  area.setSelectionRange(0, text.length)
  document.execCommand('copy')
  area.remove()
}

const onlyOnPc = (): Promise<never> => Promise.reject(new Error('Only available on the PC'))

export function createRemoteApi(): { api: RendererApi; connect: () => void } {
  const link = new Connection()

  const api: RendererApi = {
    loadState: () => link.invoke(IPC.stateLoad),

    projects: {
      create: (input) => link.invoke(IPC.projectsCreate, input),
      update: (id, patch) => link.invoke(IPC.projectsUpdate, id, patch),
      remove: (id) => link.invoke(IPC.projectsDelete, id)
    },

    commands: {
      create: (projectId, input) => link.invoke(IPC.commandsCreate, projectId, input),
      update: (id, patch) => link.invoke(IPC.commandsUpdate, id, patch),
      remove: (id) => link.invoke(IPC.commandsDelete, id),
      start: (id) => link.invoke(IPC.commandsStart, id),
      stop: (id) => link.invoke(IPC.commandsStop, id),
      restart: (id) => link.invoke(IPC.commandsRestart, id),
      getAllRuntimeStatus: () => link.invoke(IPC.commandsGetAllRuntimeStatus),
      getBuffer: (id) => link.invoke(IPC.commandsGetBuffer, id),
      resize: (id, cols, rows) => link.send(IPC.commandsResize, id, cols, rows),
      write: (id, data) => link.send(IPC.commandsWrite, id, data)
    },

    selectDirectory: async () => null,
    copyText,
    platform: 'web',
    // The phone's theme is its own; it must not restyle the PC's window.
    setTheme: () => {},

    // The UI hides these on a phone.
    settings: { getAutoLaunch: async () => false, setAutoLaunch: onlyOnPc },
    remoteAccess: { getState: onlyOnPc, setEnabled: onlyOnPc, setCredentials: onlyOnPc },
    updates: {
      getState: async () => ({
        currentVersion: '',
        canInstall: false,
        status: { kind: 'idle' }
      }),
      check: onlyOnPc,
      install: onlyOnPc,
      onStateChanged: () => () => {}
    },

    onPtyData(commandId, cb) {
      const unwatch = link.watch(commandId)
      const off = link.onEvent<PtyDataPayload>(IPC.ptyData, (payload) => {
        if (payload.commandId === commandId) cb(payload.data, payload.seq)
      })
      return () => {
        off()
        unwatch()
      }
    },
    onStateChanged: (cb) => link.onEvent<AppSnapshot>(IPC.stateChanged, cb),
    onStatusChanged: (cb) => link.onEvent<CommandRuntimeState>(IPC.commandsStatusChanged, cb),
    onConnectionChanged: (cb) => link.onConnectionChanged(cb)
  }
  return { api, connect: () => link.start() }
}
