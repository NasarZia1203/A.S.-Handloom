import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { validateCouponInput } from '@/lib/coupons'
import { deleteCoupon, describeCouponError, updateCoupon } from '@/lib/data/coupons'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const parsed = validateCouponInput(await request.json().catch(() => null))
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }

  try {
    const coupon = await updateCoupon(id, parsed.value)
    return NextResponse.json({ coupon })
  } catch (err) {
    const { status, message } = describeCouponError(err)
    return NextResponse.json({ error: message }, { status })
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  try {
    await deleteCoupon(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const { status, message } = describeCouponError(err)
    return NextResponse.json({ error: message }, { status })
  }
}
