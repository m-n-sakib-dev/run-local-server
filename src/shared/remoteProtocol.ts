/** Messages between a phone's browser and the phone-access server. */
export type RemoteClientMessage =
  | { type: 'invoke'; id: number; channel: string; args: unknown[] }
  | { type: 'send'; channel: string; args: unknown[] }
  /** Only watched commands have their output streamed, to spare mobile data. */
  | { type: 'watch' | 'unwatch'; commandId: string }
  | { type: 'ping' }

export type RemoteServerMessage =
  | { type: 'result'; id: number; result: unknown }
  | { type: 'error'; id: number; message: string }
  | { type: 'event'; channel: string; payload: unknown }
  | { type: 'pong' }

export const MIN_REMOTE_PASSWORD_LENGTH = 6

/** WebSocket subprotocol. The login token travels as a second one, because
 *  browsers can't set headers on a WebSocket. */
export const REMOTE_WS_PROTOCOL = 'server-manager'
