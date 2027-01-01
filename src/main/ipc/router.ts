import { ipcMain } from 'electron'

// Handlers registered here are reachable from the app window *and* from a phone
// (see remoteServer.ts). Anything that only makes sense on this computer, such as
// file dialogs or the updater, uses ipcMain directly and so stays local.

type Handler = (...args: any[]) => unknown

const handlers = new Map<string, Handler>()

/** Request/response, like ipcMain.handle but without the event argument. */
export function handle(channel: string, handler: Handler): void {
  handlers.set(channel, handler)
  ipcMain.handle(channel, (_event, ...args) => handler(...args))
}

/** Fire-and-forget, like ipcMain.on but without the event argument. */
export function on(channel: string, handler: Handler): void {
  handlers.set(channel, handler)
  ipcMain.on(channel, (_event, ...args) => void handler(...args))
}

export async function dispatch(channel: string, args: unknown[]): Promise<unknown> {
  const handler = handlers.get(channel)
  if (!handler) throw new Error(`Not available remotely: ${channel}`)
  return handler(...args)
}
