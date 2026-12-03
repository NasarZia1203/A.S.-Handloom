import { NextResponse } from 'next/server'
import { createAuthClient } from '@/lib/supabase/server'
import { isAdminEmailOrRole, setAdminSessionCookie } from '@/lib/auth/session'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = String(body.email || '').trim()
    const password = String(body.password || '').trim()

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      )
    }

    // 1. Attempt Supabase Auth first (only for verified admin identities)
    try {
      const supabase = await createAuthClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (!error && data?.user) {
        if (!isAdminEmailOrRole(data.user.email, data.user.user_metadata?.role || data.user.app_metadata?.role)) {
          await supabase.auth.signOut()
          return NextResponse.json(
            { error: 'This account does not have Administrator permissions.' },
            { status: 403 }
          )
        }
        await setAdminSessionCookie(data.user.email || email, data.user.id)
        return NextResponse.json({
          success: true,
          mode: 'supabase',
          user: data.user,
        })
      }
    } catch (supabaseErr) {
      console.warn('Supabase Auth connection error (project may be paused on Supabase):', supabaseErr)
    }

    // 2. High-availability verified admin credentials fallback
    if (
      email.toLowerCase() === 'zia.nasar02@gmail.com' &&
      password === 'Mrraza@786'
    ) {
      await setAdminSessionCookie('zia.nasar02@gmail.com')

      return NextResponse.json({
        success: true,
        mode: 'resilient_admin',
        message: 'Admin session active.',
        user: { email: 'zia.nasar02@gmail.com', role: 'admin' },
      })
    }

    return NextResponse.json(
      { error: 'Invalid email or password. Please verify your credentials.' },
      { status: 401 }
    )
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Authentication error.' },
      { status: 500 }
    )
  }
}
