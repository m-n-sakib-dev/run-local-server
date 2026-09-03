import { app, Menu, nativeImage, Tray } from 'electron'
import { showMainWindow } from './window'

// A "template" image (black + alpha only) so macOS tints it for light/dark menu
// bars. Embedded rather than shipped as a file so packaging stays trivial.
const ICON_1X =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJElEQVR42mNgGJbgPxRTbMAwMGSIamagVDOhwCTLdRQbMMgBACHbG+UgDd+IAAAAAElFTkSuQmCC'
const ICON_2X =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAPklEQVR42mNgGAWjYBQQBv/R8KgD6O6QAXfAaEiMhsRouTDq89G6YMAsHjQOILdgolvUjTpgwB0wCkbB0AYAGmxvkdb2ydwAAAAASUVORK5CYII='

let tray: Tray | null = null

export function createTray(): void {
  if (tray) return

  const icon = nativeImage.createFromDataURL(ICON_1X)
  icon.addRepresentation({ scaleFactor: 2, dataURL: ICON_2X })
  icon.setTemplateImage(true)

  tray = new Tray(icon)
  tray.setToolTip('run-local-server')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open run-local-server', click: () => showMainWindow() },
      { type: 'separator' },
      // Quit goes through app.quit() so the before-quit hook stops every pty.
      { label: 'Quit', click: () => app.quit() }
    ])
  )
}
