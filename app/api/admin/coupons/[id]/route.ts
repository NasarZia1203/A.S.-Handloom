import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { deleteCouponAsync, getCouponsAsync, upsertCouponAsync } from '@/lib/data/promotions-store'
import type { CouponRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = (await request.json().catch(() => null)) as Partial<CouponRecord> | null
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const all = await getCouponsAsync()
  const existing = all.find((c) => c.id === id || c.code.toLowerCase() === id.toLowerCase())
  if (!existing) {
    return NextResponse.json({ error: 'Coupon not found' }, { status: 404 })
  }

  const result = await upsertCouponAsync({
    ...existing,
    ...body,
    id: existing.id,
    code: (body.code || existing.code).toUpperCase().replace(/[^A-Z0-9_-]/g, '').trim(),
  })

  return NextResponse.json({
    ok: true,
    coupon: result.coupon,
    persistedToSupabase: result.persistedToSupabase,
    supabaseWarning: result.supabaseWarning,
  })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const deleted = await deleteCouponAsync(id)
  if (!deleted) {
    return NextResponse.json({ error: 'Coupon not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
