import crypto from 'crypto'
import { cookies } from 'next/headers'
import { createAuthClient } from '@/lib/supabase/server'

const ADMIN_EMAILS = ['zia.nasar02@gmail.com']

export const CUSTOMER_COOKIE_NAME = 'ash_customer_token'
export const ADMIN_COOKIE_NAME = 'ashandloom_admin_session'

// Long persistent TTLs so closing & reopening browser keeps session active until expiry
export const CUSTOMER_SESSION_TTL_SECONDS = 14 * 24 * 60 * 60 // 14 days
export const ADMIN_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days

export interface CustomerSessionUser {
  id: string
  email: string
  name: string
  phone: string
  expiresAt?: string
}

interface SignedTokenPayload {
  sub: string
  email: string
  name: string
  phone: string
  role: 'customer' | 'admin'
  iat: number
  exp: number
}

function getSigningSecret(): string | null {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RAZORPAY_KEY_SECRET
  return secret ? secret.trim() : null
}

export function isAdminEmailOrRole(email?: string | null, role?: unknown): boolean {
  if (role === 'admin') return true
  if (email && ADMIN_EMAILS.includes(email.toLowerCase().trim())) return true
  return false
}

export function createSignedSessionToken(
  user: { id: string; email: string; name: string; phone?: string; role: 'customer' | 'admin' },
  ttlSeconds: number
): string | null {
  const secret = getSigningSecret()
  if (!secret) return null

  const nowSec = Math.floor(Date.now() / 1000)
  const payload: SignedTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || '',
    role: user.role,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  }

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('hex')

  return `${encodedPayload}.${signature}`
}

export function verifySignedSessionToken(
  token: string | undefined,
  expectedRole: 'customer' | 'admin'
): SignedTokenPayload | null {
  if (!token) return null
  const secret = getSigningSecret()
  if (!secret) return null

  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encodedPayload, receivedSig] = parts
  if (!encodedPayload || !receivedSig) return null

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('hex')

  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  const receivedBuf = Buffer.from(receivedSig, 'utf8')
  if (expectedBuf.length !== receivedBuf.length) return null
  if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) return null

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SignedTokenPayload
    if (!payload || payload.role !== expectedRole) return null
    const nowSec = Math.floor(Date.now() / 1000)
    if (!Number.isFinite(payload.exp) || nowSec >= payload.exp) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export async function setCustomerSessionCookie(user: {
  id: string
  email: string
  name: string
  phone?: string
}): Promise<string | undefined> {
  const token = createSignedSessionToken(
    { ...user, role: 'customer' },
    CUSTOMER_SESSION_TTL_SECONDS
  )
  if (!token) return undefined

  const cookieStore = await cookies()
  cookieStore.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: CUSTOMER_SESSION_TTL_SECONDS,
  })

  return new Date(Date.now() + CUSTOMER_SESSION_TTL_SECONDS * 1000).toISOString()
}

export async function clearCustomerSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(CUSTOMER_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

export async function setAdminSessionCookie(email: string, id = 'admin-master'): Promise<void> {
  const token = createSignedSessionToken(
    { id, email, name: 'Administrator', role: 'admin' },
    ADMIN_SESSION_TTL_SECONDS
  )
  if (!token) return

  const cookieStore = await cookies()
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  })
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

export async function getAdminSession(): Promise<{ email: string; expiresAt?: string } | null> {
  const cookieStore = await cookies()
  const rawAdminCookie = cookieStore.get(ADMIN_COOKIE_NAME)?.value

  if (rawAdminCookie) {
    const verified = verifySignedSessionToken(rawAdminCookie, 'admin')
    if (verified) {
      return {
        email: verified.email,
        expiresAt: new Date(verified.exp * 1000).toISOString(),
      }
    }
    // Cookie present but expired/invalid — force re-login
    return null
  }

  try {
    const supabase = await createAuthClient()
    const { data } = await supabase.auth.getUser()
    const user = data?.user
    if (
      user &&
      isAdminEmailOrRole(user.email, user.user_metadata?.role || user.app_metadata?.role)
    ) {
      return { email: user.email || 'zia.nasar02@gmail.com' }
    }
  } catch {
    // Session unavailable
  }

  return null
}

export async function getCustomerSession(): Promise<CustomerSessionUser | null> {
  const cookieStore = await cookies()
  const rawToken = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value

  if (!rawToken) {
    // Strictly require dedicated customer token — never fall back to Admin Supabase cookies
    return null
  }

  const verified = verifySignedSessionToken(rawToken, 'customer')
  if (!verified || isAdminEmailOrRole(verified.email, verified.role)) {
    return null
  }

  return {
    id: verified.sub,
    email: verified.email,
    name: verified.name,
    phone: verified.phone,
    expiresAt: new Date(verified.exp * 1000).toISOString(),
  }
}
