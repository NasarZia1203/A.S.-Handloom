import { NextResponse } from 'next/server'
import { quoteCoupon, describeCouponError, type CouponCartItem } from '@/lib/data/coupons'

export const dynamic = 'force-dynamic'

const MAX_CART_ITEMS = 50

function readCartItems(value: unknown): CouponCartItem[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, MAX_CART_ITEMS).map((raw) => {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    return {
      id: item.id ? String(item.id) : undefined,
      price: Number(item.price),
      quantity: Number(item.quantity),
    }
  })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body.code !== 'string') {
    return NextResponse.json({ error: 'Enter a coupon code.' }, { status: 400 })
  }

  try {
    const quote = await quoteCoupon(body.code, readCartItems(body.items))
    return NextResponse.json(quote, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (err) {
    const { status } = describeCouponError(err)
    const message =
      status === 503 ? 'Coupons are unavailable right now. Please try again later.' : 'Could not check this coupon. Please try again.'
    return NextResponse.json({ error: message }, { status: status === 503 ? 503 : 500 })
  }
}
