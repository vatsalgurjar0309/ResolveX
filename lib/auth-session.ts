import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import type { DepartmentName, UserRole } from '@/lib/types'

export const SESSION_COOKIE_NAME = 'campusresolve_session'

export interface SessionUser {
  userId: string
  role: UserRole
  name: string
  email: string
  rollNo?: string
  program?: string
  department?: DepartmentName
  title?: string
  isPrincipal?: boolean
  exp: number
}

export function getSessionSecret(): string {
  const privateSecret = process.env.AUTH_SESSION_SECRET?.trim()
  if (privateSecret && privateSecret.length >= 16) {
    return privateSecret
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AUTH_SESSION_SECRET must be set to a private secret (at least 16 characters) in production.',
    )
  }
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || 'campusresolve_dev_only_session_secret'
}

function getSecret(): string {
  return getSessionSecret()
}

function sign(encodedPayload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(encodedPayload).digest('base64url')
}

export function createSessionToken(user: Omit<SessionUser, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const payload: SessionUser = {
    ...user,
    exp: Date.now() + ttlSeconds * 1000,
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = sign(encoded)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token) return null
  const dotIdx = token.indexOf('.')
  if (dotIdx <= 0) return null
  const encoded = token.slice(0, dotIdx)
  const providedSig = token.slice(dotIdx + 1)
  if (!encoded || !providedSig) return null

  const expectedSig = sign(encoded)
  const a = Buffer.from(providedSig)
  const b = Buffer.from(expectedSig)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionUser
    if (!parsed?.userId || !parsed?.role || !parsed?.exp || parsed.exp < Date.now()) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export async function getServerSession(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE_NAME)?.value
  return verifySessionToken(token)
}

export async function setServerSessionCookie(user: Omit<SessionUser, 'exp'>) {
  const token = createSessionToken(user)
  const store = await cookies()
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 7,
  })
}

export async function clearServerSessionCookie() {
  const store = await cookies()
  store.delete(SESSION_COOKIE_NAME)
}
