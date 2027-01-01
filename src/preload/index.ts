import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '@shared/ipcChannels'
import type { AppSnapshot, RendererApi } from '@shared/api'
import type { CommandRuntimeState, PtyDataPayload, UpdateState } from '@shared/types'

// Every mounted terminal registers its own pty:data listener, so the default
// cap of 10 would start printing MaxListeners warnings at ~10 commands.
ipcRenderer.setMaxListeners(0)

const api: RendererApi = {
  loadState: () => ipcRenderer.invoke(IPC.stateLoad),

  projects: {
    create: (input) => ipcRenderer.invoke(IPC.projectsCreate, input),
    update: (id, patch) => ipcRenderer.invoke(IPC.projectsUpdate, id, patch),
    remove: (id) => ipcRenderer.invoke(IPC.projectsDelete, id)
  },

  commands: {
    create: (projectId, input) => ipcRenderer.invoke(IPC.commandsCreate, projectId, input),
    update: (id, patch) => ipcRenderer.invoke(IPC.commandsUpdate, id, patch),
    remove: (id) => ipcRenderer.invoke(IPC.commandsDelete, id),
    start: (id) => ipcRenderer.invoke(IPC.commandsStart, id),
    stop: (id) => ipcRenderer.invoke(IPC.commandsStop, id),
    restart: (id) => ipcRenderer.invoke(IPC.commandsRestart, id),
    getAllRuntimeStatus: () => ipcRenderer.invoke(IPC.commandsGetAllRuntimeStatus),
    getBuffer: (id) => ipcRenderer.invoke(IPC.commandsGetBuffer, id),
    resize: (id, cols, rows) => ipcRenderer.send(IPC.commandsResize, id, cols, rows),
    write: (id, data) => ipcRenderer.send(IPC.commandsWrite, id, data)
  },

  selectDirectory: () => ipcRenderer.invoke(IPC.dialogSelectDirectory),
  copyText: (text) => ipcRenderer.send(IPC.clipboardWriteText, text),

  platform: process.platform,
  setTheme: (mode, titleBar) => ipcRenderer.send(IPC.windowSetTheme, mode, titleBar),

  settings: {
    getAutoLaunch: () => ipcRenderer.invoke(IPC.settingsGetAutoLaunch),
    setAutoLaunch: (enabled) => ipcRenderer.invoke(IPC.settingsSetAutoLaunch, enabled)
  },

  remoteAccess: {
    getState: () => ipcRenderer.invoke(IPC.remoteGetState),
    setEnabled: (enabled) => ipcRenderer.invoke(IPC.remoteSetEnabled, enabled),
    setCredentials: (username, password) =>
      ipcRenderer.invoke(IPC.remoteSetCredentials, username, password)
  },

  updates: {
    getState: () => ipcRenderer.invoke(IPC.updatesGetState),
    check: () => ipcRenderer.invoke(IPC.updatesCheck),
    install: () => ipcRenderer.invoke(IPC.updatesInstall),
    onStateChanged(cb) {
      const listener = (_event: IpcRendererEvent, state: UpdateState): void => cb(state)
      ipcRenderer.on(IPC.updatesStateChanged, listener)
      return () => {
        ipcRenderer.off(IPC.updatesStateChanged, listener)
      }
    }
  },

  onPtyData(commandId, cb) {
    // One shared channel, filtered here — simpler than per-command channel names.
    const listener = (_event: IpcRendererEvent, payload: PtyDataPayload): void => {
      if (payload.commandId === commandId) cb(payload.data, payload.seq)
    }
    ipcRenderer.on(IPC.ptyData, listener)
    return () => {
      ipcRenderer.off(IPC.ptyData, listener)
    }
  },

  onStateChanged(cb) {
    const listener = (_event: IpcRendererEvent, snapshot: AppSnapshot): void => cb(snapshot)
    ipcRenderer.on(IPC.stateChanged, listener)
    return () => {
      ipcRenderer.off(IPC.stateChanged, listener)
    }
  },

  onConnectionChanged: () => () => {},

  onStatusChanged(cb) {
    const listener = (_event: IpcRendererEvent, state: CommandRuntimeState): void => cb(state)
    ipcRenderer.on(IPC.commandsStatusChanged, listener)
    return () => {
      ipcRenderer.off(IPC.commandsStatusChanged, listener)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
