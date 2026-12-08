import { join } from 'node:path'
import { BrowserWindow, nativeTheme, shell } from 'electron'

let mainWindow: BrowserWindow | null = null
let quitting = false

/** Matches --surface in src/renderer/src/styles/index.css, so the window doesn't
 *  flash a mismatched colour before the renderer paints. */
const BACKGROUND = { light: '#f6f7f9', dark: '#101216' }

/** Set on before-quit so the close handler stops intercepting. */
export function markQuitting(): void {
  quitting = true
}

export function createMainWindow(options: { show?: boolean } = {}): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return mainWindow
  }
  const shouldShow = options.show ?? true

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 560,
    show: false,
    // Linux keeps its native frame: 'hiddenInset' would leave it with no window controls.
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // When launched at login we still load the renderer (so autoStart output is
  // captured) but never surface the window.
  mainWindow.on('ready-to-show', () => {
    if (shouldShow) mainWindow?.show()
  })

  // Closing the window must not kill running dev servers — hide to the tray
  // instead. Only an explicit Quit tears things down.
  mainWindow.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    mainWindow?.hide()
  })

  // Links in the UI (and clickable URLs in terminal output) open in the real browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  return mainWindow
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

export function showMainWindow(): void {
  const win = getMainWindow() ?? createMainWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
