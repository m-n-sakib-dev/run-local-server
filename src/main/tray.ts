import { join } from 'node:path'
import { app, Menu, nativeImage, type NativeImage, Tray } from 'electron'
import { showMainWindow } from './window'

// A "template" image (black + alpha only) so macOS tints it for light/dark menu
// bars. Embedded rather than shipped as a file so packaging stays trivial.
const ICON_1X =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJElEQVR42mNgGJbgPxRTbMAwMGSIamagVDOhwCTLdRQbMMgBACHbG+UgDd+IAAAAAElFTkSuQmCC'
const ICON_2X =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAPklEQVR42mNgGAWjYBQQBv/R8KgD6O6QAXfAaEiMhsRouTDq89G6YMAsHjQOILdgolvUjTpgwB0wCkbB0AYAGmxvkdb2ydwAAAAASUVORK5CYII='

let tray: Tray | null = null

function macTemplateIcon(): NativeImage {
  const icon = nativeImage.createFromDataURL(ICON_1X)
  icon.addRepresentation({ scaleFactor: 2, dataURL: ICON_2X })
  icon.setTemplateImage(true)
  return icon
}

/** Linux panels don't tint template images, so a black glyph vanishes on a dark
 *  panel. Use the app logo instead (shipped via extraResources when packaged). */
function colourIcon(): NativeImage {
  const path = app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(__dirname, '../../build/icon.png')
  const icon = nativeImage.createFromPath(path)
  return icon.isEmpty() ? macTemplateIcon() : icon.resize({ width: 22, height: 22 })
}

export function createTray(): void {
  if (tray) return

  tray = new Tray(process.platform === 'darwin' ? macTemplateIcon() : colourIcon())
  tray.setToolTip('Server Manager')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Server Manager', click: () => showMainWindow() },
      { type: 'separator' },
      // Quit goes through app.quit() so the before-quit hook stops every pty.
      { label: 'Quit', click: () => app.quit() }
    ])
  )
}
