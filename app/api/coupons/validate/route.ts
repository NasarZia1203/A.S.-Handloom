import { NextResponse } from 'next/server'
import { calculateOrderPricingAsync, type ClientCartItemInput } from '@/lib/promotions/server-pricing'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      code?: string
      items?: ClientCartItemInput[]
    } | null

    const code = (body?.code || '').toUpperCase().trim()
    if (!code) {
      return NextResponse.json({ valid: false, error: 'Please enter a coupon code.' }, { status: 400 })
    }

    const items = Array.isArray(body?.items) ? body!.items : []
    if (items.length === 0) {
      return NextResponse.json(
        { valid: false, error: 'Your cart is empty.' },
        { status: 400 }
      )
    }

    const pricing = await calculateOrderPricingAsync(items, code)
    if (pricing.couponError || !pricing.coupon) {
      return NextResponse.json(
        {
          valid: false,
          error: pricing.couponError || 'Invalid coupon code.',
        },
        { status: 400 }
      )
    }

    return NextResponse.json({
      valid: true,
      code: pricing.coupon.code,
      title: pricing.coupon.title,
      discount_type: pricing.coupon.discount_type,
      discount_value: pricing.coupon.discount_value,
      discount_in_inr: pricing.couponDiscountInInr,
      sitewide_discount_in_inr: pricing.sitewideDiscountInInr,
      subtotal_after_sitewide_in_inr: pricing.itemsSubtotalAfterSitewide,
      final_total_in_inr: pricing.finalAmountInInr,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { valid: false, error: (err as Error)?.message || 'Failed to validate coupon.' },
      { status: 500 }
    )
  }
}
