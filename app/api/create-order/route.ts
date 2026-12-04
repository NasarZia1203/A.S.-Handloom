import { NextResponse } from 'next/server'
import Razorpay from 'razorpay'
import { upsertOrderRecord } from '@/lib/data/orders-store'
import { describeCouponError, quoteCoupon } from '@/lib/data/coupons'
import type { CouponQuote, OrderItemRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

const COUPON_NOTE_LIMIT = 13

type CouponApplication =
  | { ok: true; quote: CouponQuote; payableInr: number }
  | { ok: false; status: number; error: string }

async function applyCouponToCart(code: string, items: OrderItemRecord[]): Promise<CouponApplication> {
  const cartItems = items.map((item) => ({
    id: item.id ? String(item.id) : undefined,
    price: Number(item.price),
    quantity: Number(item.quantity),
  }))
  const subtotalInr = cartItems.reduce(
    (sum, item) =>
      sum + (Number.isFinite(item.price) && Number.isFinite(item.quantity) ? item.price * item.quantity : 0),
    0
  )
  if (subtotalInr <= 0) return { ok: false, status: 400, error: 'Your bag is empty.' }

  try {
    const quote = await quoteCoupon(code, cartItems)
    if (!quote.valid) return { ok: false, status: 400, error: quote.message }
    return { ok: true, quote, payableInr: subtotalInr - quote.discount }
  } catch (err) {
    const { status } = describeCouponError(err)
    return status === 503
      ? { ok: false, status: 503, error: 'Coupons are unavailable right now. Please try again later.' }
      : { ok: false, status: 500, error: 'Could not apply this coupon. Please try again.' }
  }
}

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
    if (!Number.isFinite(rawAmount) || Math.round(rawAmount) < 100) {
      return NextResponse.json(
        { error: 'Amount must be a valid number of at least 100 paise (₹1.00).' },
        { status: 400 }
      )
    }

    const itemsList = Array.isArray(body.items) ? (body.items as OrderItemRecord[]) : []
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim() : ''

    let amount = Math.round(rawAmount)
    let couponQuote: CouponQuote | null = null
    if (couponCode) {
      const application = await applyCouponToCart(couponCode, itemsList)
      if (!application.ok) {
        return NextResponse.json({ error: application.error }, { status: application.status })
      }
      couponQuote = application.quote
      amount = Math.round(application.payableInr * 100)
      if (amount < 100) {
        return NextResponse.json(
          { error: 'Amount after discount must be at least ₹1.00.' },
          { status: 400 }
        )
      }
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
        .slice(0, 15)
        .map(([k, v]) => [k.slice(0, 250), String(v ?? '').slice(0, 250)] as const)
      if (entries.length > 0) {
        sanitizedNotes = Object.fromEntries(entries)
      }
    }

    if (couponQuote) {
      sanitizedNotes = {
        ...Object.fromEntries(Object.entries(sanitizedNotes ?? {}).slice(0, COUPON_NOTE_LIMIT)),
        coupon_code: couponQuote.code,
        discount_in_inr: String(couponQuote.discount),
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
        (itemsList.length > 0
          ? itemsList.map((i) => `${i.code} x${i.quantity} (₹${i.price * i.quantity})`).join(', ')
          : n.product_code || receipt),
      items: itemsList,
      customer_name: n.customer_name || '',
      customer_phone: n.customer_phone || '',
      customer_email: n.customer_email || '',
      shipping_address: n.shipping_address || '',
      shipping_landmark: n.shipping_landmark || undefined,
      shipping_city: n.shipping_city || '',
      shipping_state: n.shipping_state || '',
      shipping_pincode: n.shipping_pincode || '',
      order_notes: n.order_notes || undefined,
      coupon_code: couponQuote?.code,
      discount_in_inr: couponQuote?.discount ?? 0,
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
