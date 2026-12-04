import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { getCouponsAsync, upsertCouponAsync } from '@/lib/data/promotions-store'
import type { CouponRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const coupons = await getCouponsAsync()
  return NextResponse.json({ coupons })
}

export async function POST(request: Request) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as Partial<CouponRecord> | null
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const cleanCode = String(body.code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .trim()

  if (!cleanCode || cleanCode.length < 3) {
    return NextResponse.json(
      { error: 'Coupon code must be at least 3 letters/numbers (A–Z, 0–9).' },
      { status: 400 }
    )
  }

  const discountType = body.discount_type === 'FIXED_INR' ? 'FIXED_INR' : 'PERCENTAGE'
  const discountValue = Number(body.discount_value || 0)

  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return NextResponse.json({ error: 'Discount value must be greater than 0.' }, { status: 400 })
  }
  if (discountType === 'PERCENTAGE' && discountValue > 95) {
    return NextResponse.json({ error: 'Percentage coupon cannot exceed 95%.' }, { status: 400 })
  }

  const result = await upsertCouponAsync({
    ...body,
    code: cleanCode,
    discount_type: discountType,
    discount_value: Math.round(discountValue),
  })

  return NextResponse.json({
    ok: true,
    coupon: result.coupon,
    persistedToSupabase: result.persistedToSupabase,
    supabaseWarning: result.supabaseWarning,
  })
}
