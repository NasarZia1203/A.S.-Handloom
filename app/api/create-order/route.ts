import { NextResponse } from 'next/server'
import Razorpay from 'razorpay'
import { upsertOrderRecord } from '@/lib/data/orders-store'
import { calculateOrderPricingAsync, type ClientCartItemInput } from '@/lib/promotions/server-pricing'
import type { OrderItemRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
    const keySecret = process.env.RAZORPAY_KEY_SECRET

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: 'Razorpay credentials are not configured on the server.' },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
    }

    const rawAmount = Number(body.amount)
    const itemsList = Array.isArray(body.items) ? (body.items as OrderItemRecord[]) : []
    const requestedCoupon =
      typeof body.coupon_code === 'string' ? body.coupon_code.trim().toUpperCase() : ''

    let resolvedItems = itemsList
    let amount = Math.round(rawAmount)
    let appliedCouponCode: string | undefined
    let couponDiscountInInr = 0
    let sitewideDiscountInInr = 0

    if (itemsList.length > 0) {
      const calculated = await calculateOrderPricingAsync(
        itemsList as ClientCartItemInput[],
        requestedCoupon
      )
      if (calculated.couponError) {
        return NextResponse.json({ error: calculated.couponError }, { status: 400 })
      }
      resolvedItems = calculated.items
      sitewideDiscountInInr = calculated.sitewideDiscountInInr
      couponDiscountInInr = calculated.couponDiscountInInr
      appliedCouponCode = calculated.coupon?.code
      amount = Math.round(calculated.finalAmountInInr * 100)
    }

    if (!Number.isFinite(amount) || amount < 100) {
      return NextResponse.json(
        { error: 'Amount must be a valid number of at least 100 paise (₹1.00).' },
        { status: 400 }
      )
    }

    const currency =
      typeof body.currency === 'string' && body.currency.trim()
        ? body.currency.trim().toUpperCase()
        : 'INR'
    const receipt =
      typeof body.receipt === 'string' && body.receipt.trim()
        ? body.receipt.trim().slice(0, 40)
        : `ash_${Date.now()}`

    let sanitizedNotes: Record<string, string> | undefined
    if (body.notes && typeof body.notes === 'object' && !Array.isArray(body.notes)) {
      const entries = Object.entries(body.notes as Record<string, unknown>)
        .slice(0, 12)
        .map(([k, v]) => [k.slice(0, 250), String(v ?? '').slice(0, 250)] as const)
      if (entries.length > 0) {
        sanitizedNotes = Object.fromEntries(entries)
      }
    }

    if (appliedCouponCode || sitewideDiscountInInr > 0) {
      sanitizedNotes = {
        ...(sanitizedNotes || {}),
        ...(appliedCouponCode ? { coupon_code: appliedCouponCode } : {}),
        ...(couponDiscountInInr > 0 ? { coupon_discount_in_inr: String(couponDiscountInInr) } : {}),
        ...(sitewideDiscountInInr > 0 ? { sitewide_discount_in_inr: String(sitewideDiscountInInr) } : {}),
      }
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    })

    const order = await razorpay.orders.create({
      amount,
      currency,
      receipt,
      payment_capture: true,
      ...(sanitizedNotes ? { notes: sanitizedNotes } : {}),
    })

    const n = sanitizedNotes || {}
    await upsertOrderRecord({
      id: order.id,
      order_id: order.id,
      payment_method: 'ONLINE_RAZORPAY',
      payment_status: 'PENDING',
      fulfillment_status: 'NEW',
      amount_in_inr: Math.round(Number(order.amount || amount) / 100),
      currency: order.currency || currency,
      items_summary:
        n.items_summary ||
        (resolvedItems.length > 0
          ? resolvedItems.map((i) => `${i.code} x${i.quantity} (₹${i.price * i.quantity})`).join(', ')
          : n.product_code || receipt),
      items: resolvedItems,
      customer_name: n.customer_name || '',
      customer_phone: n.customer_phone || '',
      customer_email: n.customer_email || '',
      shipping_address: n.shipping_address || '',
      shipping_landmark: n.shipping_landmark || undefined,
      shipping_city: n.shipping_city || '',
      shipping_state: n.shipping_state || '',
      shipping_pincode: n.shipping_pincode || '',
      order_notes: n.order_notes || undefined,
      coupon_code: appliedCouponCode,
      coupon_discount_in_inr: couponDiscountInInr,
      sitewide_discount_in_inr: sitewideDiscountInInr,
    })

    return NextResponse.json(
      {
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
      },
      { status: 200 }
    )
  } catch (err: unknown) {
    const errorObj = err as { statusCode?: number; error?: { description?: string }; message?: string }
    const statusCode = errorObj?.statusCode

    if (statusCode === 401) {
      return NextResponse.json(
        { error: errorObj?.error?.description || 'Razorpay authentication failed.' },
        { status: 401 }
      )
    }

    return NextResponse.json(
      {
        error:
          errorObj?.error?.description ||
          errorObj?.message ||
          'Failed to create Razorpay order.',
      },
      { status: 500 }
    )
  }
}
