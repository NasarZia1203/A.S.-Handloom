import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import {
  clearOtpChallengeCookie,
  hashOtpCode,
  isAdminEmailOrRole,
  setCustomerSessionCookie,
  setOtpChallengeCookie,
  verifyOtpChallengeCookie,
} from '@/lib/auth/session'
import { sendCustomerOtpEmail } from '@/lib/notifications/order-alerts'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      action?: 'send' | 'verify'
      email?: string
      name?: string
      phone?: string
      otp?: string
    } | null

    if (!body || !body.action) {
      return NextResponse.json({ error: 'Invalid OTP request.' }, { status: 400 })
    }

    const email = String(body.email || '').trim().toLowerCase()
    if (!email || !email.includes('@') || !email.includes('.')) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    if (isAdminEmailOrRole(email)) {
      return NextResponse.json(
        { error: 'Admin email cannot be used as a customer account. Please use a customer email.' },
        { status: 403 }
      )
    }

    if (body.action === 'send') {
      const name = String(body.name || '').trim()
      const phone = String(body.phone || '').replace(/[^0-9+]/g, '').trim()

      if (!name) {
        return NextResponse.json({ error: 'Please enter your Full Name first.' }, { status: 400 })
      }
      if (phone.replace(/[^0-9]/g, '').length < 10) {
        return NextResponse.json(
          { error: 'Please enter a valid 10-digit Phone / WhatsApp number.' },
          { status: 400 }
        )
      }

      const otp = String(crypto.randomInt(100000, 1000000))
      const otpHash = hashOtpCode(email, otp)
      if (!otpHash) {
        return NextResponse.json({ error: 'Server signing secret unavailable.' }, { status: 500 })
      }

      const cookieSet = await setOtpChallengeCookie({ email, name, phone, otpHash })
      if (!cookieSet) {
        return NextResponse.json({ error: 'Unable to initialize verification challenge.' }, { status: 500 })
      }

      const emailRes = await sendCustomerOtpEmail({ toEmail: email, toName: name, otp })
      if (!emailRes.sent) {
        await clearOtpChallengeCookie()
        return NextResponse.json(
          { error: emailRes.error || 'Could not send OTP email right now.' },
          { status: 503 }
        )
      }

      return NextResponse.json({
        ok: true,
        email,
        expiresInSeconds: 600,
      })
    }

    if (body.action === 'verify') {
      const otp = String(body.otp || '').replace(/[^0-9]/g, '').trim()
      if (otp.length !== 6) {
        return NextResponse.json({ error: 'Please enter the 6-digit verification code.' }, { status: 400 })
      }

      const check = await verifyOtpChallengeCookie(email, otp)
      if (!check.valid || !check.email) {
        return NextResponse.json(
          { error: check.reason || 'Invalid verification code.' },
          { status: 401 }
        )
      }

      await clearOtpChallengeCookie()

      const resolvedName = String(body.name || check.name || email.split('@')[0]).trim()
      const resolvedPhone = String(body.phone || check.phone || '').trim()
      let userId = `otp_${crypto.createHash('sha256').update(check.email).digest('hex').slice(0, 20)}`

      // Create or look up customer user in Supabase Auth (ignoring errors cleanly if transient)
      try {
        const adminClient = await createServerClient()
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email: check.email,
          password: crypto.randomBytes(24).toString('hex'),
          email_confirm: true,
          user_metadata: {
            full_name: resolvedName,
            phone: resolvedPhone,
            role: 'customer',
          },
        })

        if (created?.user) {
          userId = created.user.id
        } else if (createErr) {
          const { data: listed } = await adminClient.auth.admin.listUsers({ perPage: 1000 })
          const existing = listed?.users?.find(
            (u) => (u.email || '').toLowerCase() === check.email
          )
          if (existing) {
            if (
              isAdminEmailOrRole(
                existing.email,
                existing.user_metadata?.role || existing.app_metadata?.role
              )
            ) {
              return NextResponse.json(
                { error: 'Admin email cannot be used as a customer account.' },
                { status: 403 }
              )
            }
            userId = existing.id
          }
        }
      } catch {
        // Session cookie still establishes verified customer login cleanly
      }

      const expiresAt = await setCustomerSessionCookie({
        id: userId,
        email: check.email,
        name: resolvedName,
        phone: resolvedPhone,
      })

      return NextResponse.json({
        success: true,
        user: {
          id: userId,
          email: check.email,
          name: resolvedName,
          phone: resolvedPhone,
          expiresAt,
        },
      })
    }

    return NextResponse.json({ error: 'Unsupported OTP action.' }, { status: 400 })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'OTP authentication failed.' },
      { status: 500 }
    )
  }
}
