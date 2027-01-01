import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { WebSocket, WebSocketServer } from 'ws'
import { IPC } from '@shared/ipcChannels'
import type { PtyDataPayload, RemoteAccessState } from '@shared/types'
import {
  REMOTE_WS_PROTOCOL,
  type RemoteClientMessage,
  type RemoteServerMessage
} from '@shared/remoteProtocol'
import { onBroadcast } from './broadcast'
import { dispatch } from './ipc/router'
import { isValidToken, login, saveCredentials } from './remoteAuth'
import { getRemoteAccessEnabled, getRemoteCredentials, setRemoteAccessEnabled } from './store'

/**
 * Serves the app's own UI to a phone's browser over Tailscale.
 *
 * Whoever gets in can run commands here, so the WebSocket that carries everything
 * needs a login, and the server binds to the Tailscale address only, never to
 * 0.0.0.0. The page's own files are public; they hold no data.
 */

const PORT = 4780
/** Tailscale can connect after us (login) or change address, so keep looking. */
const WATCH_INTERVAL_MS = 5000
const HEARTBEAT_MS = 30_000
/** A phone this far behind is dropped; it reconnects and replays the buffer. */
const MAX_BACKLOG_BYTES = 4 * 1024 * 1024

const RENDERER_DIR = resolve(__dirname, '../renderer')
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
}

interface Client {
  socket: WebSocket
  /** Commands whose output this phone is showing; the rest isn't sent. */
  watching: Set<string>
  alive: boolean
}

let server: Server | null = null
let boundAddress: string | null = null
let lastError: string | undefined
let syncing: Promise<void> = Promise.resolve()
const clients = new Set<Client>()

/** Tailscale hands out 100.64.0.0/10. The interface name matters too, because
 *  some ISPs and mobile carriers use that same range. */
function tailscaleAddress(): string | null {
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    if (!/^(tailscale|utun)/i.test(name)) continue
    for (const { family, address } of addresses ?? []) {
      const [a, b] = address.split('.').map(Number)
      if (family === 'IPv4' && a === 100 && b >= 64 && b <= 127) return address
    }
  }
  return null
}

/** Stops a random website from reaching us through a DNS name it controls. */
function isOurHost(host: string | undefined): boolean {
  const name = (host ?? '').replace(/:\d+$/, '').toLowerCase()
  return name === boundAddress || name.endsWith('.ts.net') || /^[a-z0-9-]+$/.test(name)
}

const MAX_LOGIN_BYTES = 4096

async function handleLogin(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > MAX_LOGIN_BYTES) {
      res.writeHead(413).end()
      return
    }
  }
  let username: unknown
  let password: unknown
  try {
    ;({ username, password } = JSON.parse(body))
  } catch {
    // Falls through to the type check below.
  }
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.writeHead(400).end()
    return
  }
  const result = await login(req.socket.remoteAddress ?? '', username, password)
  if ('error' in result) {
    res.writeHead(result.error === 'locked' ? 429 : 401).end()
    return
  }
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(result))
}

async function serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!isOurHost(req.headers.host)) {
    res.writeHead(403).end()
    return
  }
  if (req.url === '/login' && req.method === 'POST') return handleLogin(req, res)
  if (req.url === '/session') {
    const token = req.headers.authorization?.replace(/^Bearer /, '')
    res.writeHead(isValidToken(token) ? 204 : 401, { 'cache-control': 'no-store' }).end()
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }

  // `npm run dev`: the UI lives in Vite's dev server, which only this PC can reach.
  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) {
    const upstream = await fetch(new URL(req.url ?? '/', devUrl), {
      headers: { accept: req.headers.accept ?? '*/*' }
    })
    res.writeHead(upstream.status, {
      'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream',
      'cache-control': 'no-store'
    })
    res.end(Buffer.from(await upstream.arrayBuffer()))
    return
  }

  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  const file = resolve(join(RENDERER_DIR, path === '/' ? 'index.html' : path))
  if (!file.startsWith(RENDERER_DIR + sep)) {
    res.writeHead(404).end()
    return
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      // Asset names carry a content hash; index.html must always be fresh so an
      // app update reaches the phone.
      'cache-control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache'
    })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}

function sendTo(client: Client, message: RemoteServerMessage): void {
  if (client.socket.readyState !== WebSocket.OPEN) return
  if (client.socket.bufferedAmount > MAX_BACKLOG_BYTES) {
    client.socket.terminate()
    return
  }
  client.socket.send(JSON.stringify(message))
}

async function onMessage(client: Client, raw: string): Promise<void> {
  let message: RemoteClientMessage
  try {
    message = JSON.parse(raw) as RemoteClientMessage
  } catch {
    return
  }
  switch (message.type) {
    case 'ping':
      return sendTo(client, { type: 'pong' })
    case 'watch':
      client.watching.add(message.commandId)
      return
    case 'unwatch':
      client.watching.delete(message.commandId)
      return
    case 'send':
      await dispatch(message.channel, message.args).catch((error) =>
        console.error('[remote]', error)
      )
      return
    case 'invoke':
      try {
        const result = await dispatch(message.channel, message.args)
        sendTo(client, { type: 'result', id: message.id, result })
      } catch (error) {
        sendTo(client, { type: 'error', id: message.id, message: String(error) })
      }
  }
}

function onConnection(socket: WebSocket): void {
  const client: Client = { socket, watching: new Set(), alive: true }
  clients.add(client)
  socket.on('message', (data) => void onMessage(client, data.toString()))
  socket.on('pong', () => (client.alive = true))
  socket.on('error', () => socket.terminate())
  socket.on('close', () => clients.delete(client))
}

function listen(address: string): Promise<void> {
  return new Promise((done) => {
    const http = createServer((req, res) => {
      serve(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(502)
        res.end()
      })
    })
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })
    sockets.on('connection', onConnection)

    http.on('upgrade', (req, socket, head) => {
      const { host, origin } = req.headers
      // Browsers let any site open a WebSocket anywhere, so only accept our own page.
      if (req.url !== '/ws' || !isOurHost(host) || origin !== `http://${host}`) {
        socket.destroy()
        return
      }
      const [protocol, token] = (req.headers['sec-websocket-protocol'] ?? '').split(/,\s*/)
      if (protocol !== REMOTE_WS_PROTOCOL || !isValidToken(token)) {
        socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
        return
      }
      sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws))
    })

    http.once('error', (error: NodeJS.ErrnoException) => {
      lastError =
        error.code === 'EADDRINUSE' ? `Port ${PORT} is already in use.` : error.message
      done()
    })
    http.listen(PORT, address, () => {
      http.on('error', (error) => console.error('[remote]', error))
      server = http
      boundAddress = address
      lastError = undefined
      done()
    })
  })
}

async function close(): Promise<void> {
  const closing = server
  server = null
  boundAddress = null
  for (const { socket } of clients) socket.terminate()
  clients.clear()
  if (!closing) return
  closing.closeAllConnections()
  await new Promise((done) => closing.close(done))
}

/** Brings the server in line with the setting and the current Tailscale address. */
function sync(): Promise<void> {
  syncing = syncing.then(async () => {
    const wanted = getRemoteAccessEnabled() ? tailscaleAddress() : null
    if (wanted === boundAddress) return
    await close()
    if (wanted) await listen(wanted)
  })
  return syncing
}

export function getRemoteAccessState(): RemoteAccessState {
  return {
    enabled: getRemoteAccessEnabled(),
    username: getRemoteCredentials()?.username ?? null,
    url: boundAddress ? `http://${boundAddress}:${PORT}` : null,
    error: lastError,
    connectedClients: clients.size
  }
}

export async function setRemoteAccess(enabled: boolean): Promise<RemoteAccessState> {
  setRemoteAccessEnabled(enabled)
  lastError = undefined
  await sync()
  return getRemoteAccessState()
}

/** Phones still connected on the old login are cut off and asked for the new one. */
export async function changeRemoteCredentials(
  username: string,
  password: string
): Promise<RemoteAccessState> {
  await saveCredentials(username, password)
  for (const { socket } of clients) socket.terminate()
  return getRemoteAccessState()
}

export function startRemoteAccess(): void {
  onBroadcast((channel, payload) => {
    for (const client of clients) {
      if (
        channel === IPC.ptyData &&
        !client.watching.has((payload as PtyDataPayload).commandId)
      ) {
        continue
      }
      sendTo(client, { type: 'event', channel, payload })
    }
  })

  setInterval(() => void sync(), WATCH_INTERVAL_MS)
  setInterval(() => {
    for (const client of clients) {
      if (!client.alive) {
        client.socket.terminate()
        continue
      }
      client.alive = false
      client.socket.ping()
    }
  }, HEARTBEAT_MS)

  void sync()
}
