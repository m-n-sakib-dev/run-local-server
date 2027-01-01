import { getMainWindow } from './window'

type Listener = (channel: string, payload: unknown) => void

const listeners = new Set<Listener>()

/** Lets the phone-access server see the same events the window gets. */
export function onBroadcast(listener: Listener): void {
  listeners.add(listener)
}

/** Pushes an event to every UI: the app window and any connected phone. */
export function broadcast(channel: string, payload: unknown): void {
  const win = getMainWindow()
  if (win && !win.webContents.isDestroyed()) win.webContents.send(channel, payload)
  for (const listener of listeners) listener(channel, payload)
}
