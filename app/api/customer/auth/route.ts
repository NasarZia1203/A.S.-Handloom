import { NextResponse } from 'next/server'
import { createClient as createStatelessSupabaseClient } from '@supabase/supabase-js'
import { createServerClient } from '@/lib/supabase/server'
import {
  clearCustomerSessionCookie,
  getCustomerSession,
  isAdminEmailOrRole,
  setCustomerSessionCookie,
} from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

function getStatelessCustomerAuthClient() {
  return createStatelessSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  )
}

export async function GET() {
  const user = await getCustomerSession()
  return NextResponse.json({ user }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: 'signup' | 'login' | 'logout'
      name?: string
      email?: string
      phone?: string
      password?: string
    } | null

    if (!body || !body.action) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }

    if (body.action === 'logout') {
      // Clear only customer cookie so admin session (if any) stays isolated
      await clearCustomerSessionCookie()
      return NextResponse.json({ success: true })
    }

    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (!email || !email.includes('@') || !password) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 })
    }

    // Strictly block administrator emails from customer sign-in / registration
    if (isAdminEmailOrRole(email)) {
      return NextResponse.json(
        { error: 'Admin email cannot be used as a customer account. Please use a customer email.' },
        { status: 403 }
      )
    }

    if (body.action === 'signup') {
      const name = String(body.name || '').trim()
      const phone = String(body.phone || '').replace(/[^0-9+]/g, '').trim()

      if (!name) {
        return NextResponse.json({ error: 'Full name is required.' }, { status: 400 })
      }
      if (phone.replace(/[^0-9]/g, '').length < 10) {
        return NextResponse.json({ error: 'Please enter a valid 10-digit phone number.' }, { status: 400 })
      }
      if (password.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 })
      }

      const adminClient = await createServerClient()
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          phone,
          role: 'customer',
        },
      })

      if (createErr || !created.user) {
        const msg = createErr?.message || 'Unable to create customer account.'
        const status = msg.toLowerCase().includes('already') ? 409 : 400
        return NextResponse.json({ error: msg }, { status })
      }

      const expiresAt = await setCustomerSessionCookie({
        id: created.user.id,
        email: created.user.email || email,
        name,
        phone,
      })

      return NextResponse.json({
        success: true,
        user: {
          id: created.user.id,
          email: created.user.email,
          name,
          phone,
          expiresAt,
        },
      })
    }

    if (body.action === 'login') {
      const authClient = getStatelessCustomerAuthClient()
      const { data, error } = await authClient.auth.signInWithPassword({
        email,
        password,
      })

      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || 'Invalid email or password.' },
          { status: 401 }
        )
      }

      const meta = (data.user.user_metadata || {}) as Record<string, unknown>
      if (isAdminEmailOrRole(data.user.email, meta.role || data.user.app_metadata?.role)) {
        return NextResponse.json(
          { error: 'Admin email cannot be used as a customer account. Please use a customer email.' },
          { status: 403 }
        )
      }

      const resolvedName =
        typeof meta.full_name === 'string' ? meta.full_name : email.split('@')[0]
      const resolvedPhone = typeof meta.phone === 'string' ? meta.phone : ''
      const expiresAt = await setCustomerSessionCookie({
        id: data.user.id,
        email: data.user.email || email,
        name: resolvedName,
        phone: resolvedPhone,
      })

      return NextResponse.json({
        success: true,
        user: {
          id: data.user.id,
          email: data.user.email,
          name: resolvedName,
          phone: resolvedPhone,
          expiresAt,
        },
      })
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'Customer authentication error' },
      { status: 500 }
    )
  }
}
