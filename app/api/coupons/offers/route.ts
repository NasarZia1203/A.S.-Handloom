import { NextResponse } from 'next/server'
import { describeCouponError, listPublicOffers } from '@/lib/data/coupons'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const offers = await listPublicOffers()
    return NextResponse.json({ offers }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (err) {
    describeCouponError(err)
    return NextResponse.json({ offers: [] }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  }
}
