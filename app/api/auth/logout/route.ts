import { NextResponse } from 'next/server'
import { createAuthClient } from '@/lib/supabase/server'
import { clearAdminSessionCookie } from '@/lib/auth/session'

export async function POST() {
  try {
    const supabase = await createAuthClient()
    await supabase.auth.signOut()
  } catch {}

  await clearAdminSessionCookie()

  return NextResponse.json({ success: true })
}
