import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { validateCouponInput } from '@/lib/coupons'
import { createCoupon, describeCouponError, listCoupons } from '@/lib/data/coupons'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const coupons = await listCoupons()
    return NextResponse.json({ coupons }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (err) {
    const { status, message } = describeCouponError(err)
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: Request) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const parsed = validateCouponInput(await request.json().catch(() => null))
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const coupon = await createCoupon(parsed.value)
    return NextResponse.json({ coupon }, { status: 201 })
  } catch (err) {
    const { status, message } = describeCouponError(err)
    return NextResponse.json({ error: message }, { status })
  }
}
