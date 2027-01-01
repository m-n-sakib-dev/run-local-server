import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { MIN_REMOTE_PASSWORD_LENGTH } from '@shared/remoteProtocol'
import { getRemoteCredentials, setRemoteCredentials } from './store'

// Login for phone access. Only a salted hash of the password is stored. A phone
// keeps a signed token, so it stays logged in across restarts of this app.

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  length: number
) => Promise<Buffer>

const SESSION_MS = 180 * 24 * 60 * 60 * 1000
const MAX_FAILURES = 5
const LOCKOUT_MS = 30_000

const failures = new Map<string, { count: number; lockedUntil: number }>()

/** A new secret every time, which logs out every phone when the login changes. */
export async function saveCredentials(username: string, password: string): Promise<void> {
  const name = username.trim()
  if (!name) throw new Error('Enter a username.')
  if (password.length < MIN_REMOTE_PASSWORD_LENGTH) {
    throw new Error(`Use at least ${MIN_REMOTE_PASSWORD_LENGTH} characters for the password.`)
  }
  const salt = randomBytes(16).toString('hex')
  const hash = (await scryptAsync(password, salt, 32)).toString('hex')
  const secret = randomBytes(32).toString('hex')
  setRemoteCredentials({ username: name, salt, hash, secret })
  failures.clear()
}

function equal(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

const sign = (expires: string, secret: string): string =>
  createHmac('sha256', secret).update(expires).digest('hex')

export type LoginResult = { token: string } | { error: 'wrong' | 'locked' }

export async function login(
  address: string,
  username: string,
  password: string
): Promise<LoginResult> {
  const stored = getRemoteCredentials()
  if (!stored) return { error: 'wrong' }

  const record = failures.get(address) ?? { count: 0, lockedUntil: 0 }
  if (record.lockedUntil > Date.now()) return { error: 'locked' }
  // Counted before the slow hash, so parallel guesses can't slip past the limit.
  record.count += 1
  if (record.count >= MAX_FAILURES) {
    record.count = 0
    record.lockedUntil = Date.now() + LOCKOUT_MS
  }
  failures.set(address, record)

  const hash = (await scryptAsync(password, stored.salt, 32)).toString('hex')
  const passwordOk = equal(hash, stored.hash)
  // Phone keyboards like to capitalise the first letter, so case is ignored here.
  const nameOk = equal(username.trim().toLowerCase(), stored.username.toLowerCase())
  if (!passwordOk || !nameOk) return { error: 'wrong' }

  failures.delete(address)
  const expires = String(Date.now() + SESSION_MS)
  return { token: `${expires}.${sign(expires, stored.secret)}` }
}

export function isValidToken(token: string | undefined): boolean {
  const stored = getRemoteCredentials()
  const [expires, signature] = (token ?? '').split('.')
  if (!stored || !expires || !signature) return false
  return equal(signature, sign(expires, stored.secret)) && Number(expires) > Date.now()
}
