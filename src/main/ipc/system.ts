import { clipboard, dialog, ipcMain } from 'electron'
import { IPC } from '@shared/ipcChannels'
import { setAutoLaunch, syncAutoLaunchFromOs } from '../autoLaunch'
import { changeRemoteCredentials, getRemoteAccessState, setRemoteAccess } from '../remoteServer'
import { checkForUpdates, getUpdateState, installUpdate } from '../updater'
import type { ThemeMode, TitleBarColors } from '@shared/types'
import { applyTheme, getMainWindow } from '../window'

export function registerSystemIpc(): void {
  ipcMain.handle(IPC.dialogSelectDirectory, async (): Promise<string | null> => {
    const win = getMainWindow()
    const result = win
      ? await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] })
      : await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  ipcMain.on(IPC.clipboardWriteText, (_event, text: string) => clipboard.writeText(text))

  ipcMain.handle(IPC.settingsGetAutoLaunch, (): boolean => syncAutoLaunchFromOs())

  ipcMain.handle(IPC.settingsSetAutoLaunch, (_event, enabled: boolean): boolean =>
    setAutoLaunch(enabled)
  )

  ipcMain.on(IPC.windowSetTheme, (_event, mode: ThemeMode, titleBar: TitleBarColors) =>
    applyTheme(mode, titleBar)
  )

  ipcMain.handle(IPC.remoteGetState, () => getRemoteAccessState())
  ipcMain.handle(IPC.remoteSetEnabled, (_event, enabled: boolean) => setRemoteAccess(enabled))
  ipcMain.handle(IPC.remoteSetCredentials, (_event, username: string, password: string) =>
    changeRemoteCredentials(username, password)
  )

  ipcMain.handle(IPC.updatesGetState, () => getUpdateState())
  ipcMain.handle(IPC.updatesCheck, () => checkForUpdates())
  ipcMain.handle(IPC.updatesInstall, () => installUpdate())
}
