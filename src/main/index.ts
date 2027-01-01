import { join } from 'node:path'
import { app, nativeImage } from 'electron'
import { syncAutoLaunchFromOs, wasOpenedAtLogin } from './autoLaunch'
import { registerCommandIpc } from './ipc/commands'
import { registerProjectIpc } from './ipc/projects'
import { registerSystemIpc } from './ipc/system'
import * as ptyManager from './ptyManager'
import { startRemoteAccess } from './remoteServer'
import { initStore } from './store'
import { createTray } from './tray'
import { checkInBackgroundOnLaunch } from './updater'
import { createMainWindow, markQuitting, showMainWindow } from './window'

// Two copies would fight over the same data.json and spawn duplicate servers.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => showMainWindow())

  app.whenReady().then(() => {
    // In dev the app runs out of node_modules/electron, so the dock would show
    // the generic Electron icon. Packaged builds get theirs from the .icns.
    if (!app.isPackaged) {
      const icon = nativeImage.createFromPath(join(__dirname, '../../build/icon.png'))
      if (!icon.isEmpty()) app.dock?.setIcon(icon)
    }

    initStore()
    syncAutoLaunchFromOs()

    registerProjectIpc()
    registerCommandIpc()
    registerSystemIpc()

    createTray()
    createMainWindow({ show: !wasOpenedAtLogin() })
    ptyManager.startAutoStartCommands()
    startRemoteAccess()
    checkInBackgroundOnLaunch()

    app.on('activate', () => showMainWindow())
  })

  // The window hides instead of closing, so the app lives in the tray until quit.
  app.on('window-all-closed', () => {
    // Intentionally empty: quitting happens through the tray menu or Cmd+Q.
  })

  let cleanupDone = false
  app.on('before-quit', async (event) => {
    markQuitting()
    if (cleanupDone) return
    // Give every pty a chance to die before the process disappears, otherwise
    // dev servers survive as orphans holding their ports.
    event.preventDefault()
    await ptyManager.stopAll()
    cleanupDone = true
    app.quit()
  })
}
