import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme, shell } from 'electron'
import type { ThemeMode, TitleBarColors } from '@shared/types'

let mainWindow: BrowserWindow | null = null
let quitting = false

/** Matches --surface in src/renderer/src/styles/index.css, so the window doesn't
 *  flash a mismatched colour before the renderer paints. */
const BACKGROUND = { light: '#f6f7f9', dark: '#101216' }
/** Matches --text, for the Linux window-control glyphs until the renderer reports in. */
const FOREGROUND = { light: '#1b1e24', dark: '#e6e9ef' }

const isMac = process.platform === 'darwin'
const isLinux = process.platform === 'linux'
/** Same height as the renderer's top drag strip (h-11). */
const TITLE_BAR_HEIGHT = 44
/** Zoom levels are exponential (scale = 1.2 ^ level): roughly 70% to 207%. */
const ZOOM_STEP = 0.5
const MIN_ZOOM_LEVEL = -2
const MAX_ZOOM_LEVEL = 4

/** Native chrome differs per OS:
 *  macOS  hidden title bar with the traffic lights inset over our own UI.
 *  Linux  hidden title bar too (GNOME paints its own one white regardless of the
 *         app theme), with min/max/close drawn as an overlay in our colours.
 *         The menu bar goes with it — nothing in the app needs File/Edit/View. */
function chromeOptions(): Electron.BrowserWindowConstructorOptions {
  if (isMac) return { titleBarStyle: 'hiddenInset' }
  if (!isLinux) return {}
  const dark = nativeTheme.shouldUseDarkColors
  return {
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: dark ? BACKGROUND.dark : BACKGROUND.light,
      symbolColor: dark ? FOREGROUND.dark : FOREGROUND.light,
      height: TITLE_BAR_HEIGHT
    },
    autoHideMenuBar: true,
    icon: app.isPackaged
      ? join(process.resourcesPath, 'icon.png')
      : join(__dirname, '../../build/icon.png')
  }
}

/** Renderer theme changes: native dialogs/menus follow via themeSource, and on
 *  Linux the window-controls overlay is recoloured to sit flush with the UI. */
export function applyTheme(mode: ThemeMode, titleBar: TitleBarColors): void {
  nativeTheme.themeSource = mode
  if (isLinux && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitleBarOverlay({ ...titleBar, height: TITLE_BAR_HEIGHT })
  }
}

/** Ctrl +/-/0 zoom. On macOS the default app menu provides it; on Linux the menu
 *  is removed, and its shortcuts go with it. Handled before the page sees the key
 *  so it works wherever focus is, including inside a terminal. */
function registerZoomShortcuts(win: BrowserWindow): void {
  const contents = win.webContents
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !input.control || input.alt || input.meta) return
    let level: number
    // '+' is Shift+'=' on most layouts, so accept both. Numpad keys report the same.
    if (input.key === '+' || input.key === '=') level = contents.getZoomLevel() + ZOOM_STEP
    else if (input.key === '-') level = contents.getZoomLevel() - ZOOM_STEP
    else if (input.key === '0') level = 0
    else return
    event.preventDefault()
    contents.setZoomLevel(Math.min(MAX_ZOOM_LEVEL, Math.max(MIN_ZOOM_LEVEL, level)))
  })
}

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
    ...chromeOptions(),
    backgroundColor: nativeTheme.shouldUseDarkColors ? BACKGROUND.dark : BACKGROUND.light,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (isLinux) {
    mainWindow.removeMenu()
    registerZoomShortcuts(mainWindow)
  }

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
