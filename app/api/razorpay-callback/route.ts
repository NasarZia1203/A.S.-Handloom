import { NextResponse } from 'next/server'
import crypto from 'crypto'
import Razorpay from 'razorpay'
import { sendOrderNotifications } from '@/lib/notifications/order-alerts'
import { getOrderByIdOrOrderId, upsertOrderRecord } from '@/lib/data/orders-store'
import { incrementCouponUsageAsync } from '@/lib/data/promotions-store'

export const dynamic = 'force-dynamic'

function buildRedirectUrl(request: Request, path: string): URL {
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'
  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host')
  const baseOrigin = forwardedHost
    ? `${forwardedProto}://${forwardedHost}`
    : new URL(request.url).origin
  return new URL(path, baseOrigin)
}

async function parseRazorpayCallbackBody(request: Request): Promise<Record<string, string>> {
  const contentType = request.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const json = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(json || {})) {
      if (typeof v === 'string') out[k] = v
    }
    return out
  }

  const formData = await request.formData().catch(() => null)
  const out: Record<string, string> = {}
  if (formData) {
    formData.forEach((value, key) => {
      if (typeof value === 'string') out[key] = value
    })
  }
  return out
}

export async function POST(request: Request) {
  try {
    const body = await parseRazorpayCallbackBody(request)

    const errorDesc = body['error[description]'] || body['error[reason]'] || body.error_description
    if (errorDesc) {
      const failUrl = buildRedirectUrl(
        request,
        `/checkout?payment_error=${encodeURIComponent(errorDesc)}`
      )
      return NextResponse.redirect(failUrl, 303)
    }

    const razorpayOrderId = (body.razorpay_order_id || '').trim()
    const razorpayPaymentId = (body.razorpay_payment_id || '').trim()
    const razorpaySignature = (body.razorpay_signature || '').trim()

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      const failUrl = buildRedirectUrl(
        request,
        '/checkout?payment_error=Payment+details+missing+from+gateway'
      )
      return NextResponse.redirect(failUrl, 303)
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
    if (!keySecret || !keyId) {
      const failUrl = buildRedirectUrl(
        request,
        '/checkout?payment_error=Payment+configuration+unavailable'
      )
      return NextResponse.redirect(failUrl, 303)
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex')

    const expectedBuf = Buffer.from(expectedSignature, 'utf8')
    const receivedBuf = Buffer.from(razorpaySignature, 'utf8')
    const isValid =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf)

    if (!isValid) {
      const failUrl = buildRedirectUrl(
        request,
        '/checkout?payment_error=Payment+signature+verification+failed'
      )
      return NextResponse.redirect(failUrl, 303)
    }

    // Fetch Razorpay Order to recover verified amount & customer/product notes reliably
    let amountInInr = 0
    let notes: Record<string, string> = {}
    try {
      const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret })
      const order = await razorpay.orders.fetch(razorpayOrderId)
      amountInInr = Math.round(Number(order.amount || 0) / 100)
      if (order.notes && typeof order.notes === 'object') {
        for (const [k, v] of Object.entries(order.notes)) {
          if (v !== null && v !== undefined) notes[k] = String(v)
        }
      }
    } catch {
      // Continue redirect cleanly even if order lookup fails transiently
    }

    const existingOrder = await getOrderByIdOrOrderId(razorpayOrderId).catch(() => null)
    const wasAlreadyPaid = existingOrder?.payment_status === 'PAID'
    const appliedCouponCode = notes.coupon_code || existingOrder?.coupon_code

    await upsertOrderRecord({
      id: razorpayOrderId,
      order_id: razorpayOrderId,
      payment_id: razorpayPaymentId,
      payment_method: 'ONLINE_RAZORPAY',
      payment_status: 'PAID',
      fulfillment_status: 'NEW',
      ...(amountInInr > 0 ? { amount_in_inr: amountInInr } : {}),
      ...(notes.items_summary ? { items_summary: notes.items_summary } : {}),
      ...(notes.customer_name ? { customer_name: notes.customer_name } : {}),
      ...(notes.customer_phone ? { customer_phone: notes.customer_phone } : {}),
      ...(notes.customer_email ? { customer_email: notes.customer_email } : {}),
      ...(notes.shipping_address ? { shipping_address: notes.shipping_address } : {}),
      ...(notes.shipping_landmark ? { shipping_landmark: notes.shipping_landmark } : {}),
      ...(notes.shipping_city ? { shipping_city: notes.shipping_city } : {}),
      ...(notes.shipping_state ? { shipping_state: notes.shipping_state } : {}),
      ...(notes.shipping_pincode ? { shipping_pincode: notes.shipping_pincode } : {}),
      ...(notes.order_notes ? { order_notes: notes.order_notes } : {}),
      ...(appliedCouponCode ? { coupon_code: appliedCouponCode } : {}),
      ...(notes.coupon_discount_in_inr
        ? { coupon_discount_in_inr: Number(notes.coupon_discount_in_inr) }
        : {}),
      ...(notes.sitewide_discount_in_inr
        ? { sitewide_discount_in_inr: Number(notes.sitewide_discount_in_inr) }
        : {}),
    })

    if (appliedCouponCode && !wasAlreadyPaid) {
      await incrementCouponUsageAsync(appliedCouponCode).catch(() => {})
    }

    await sendOrderNotifications({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      paymentMethod: 'ONLINE_RAZORPAY',
      amountInInr,
      itemsSummary: notes.items_summary || 'A S Handloom Order',
      customer: {
        name: notes.customer_name || '',
        phone: notes.customer_phone || '',
        email: notes.customer_email || '',
        address: notes.shipping_address || '',
        city: notes.shipping_city || '',
        state: notes.shipping_state || '',
        pincode: notes.shipping_pincode || '',
        notes: notes.order_notes || '',
      },
    })

    const successUrl = buildRedirectUrl(
      request,
      `/order-success?order_id=${encodeURIComponent(razorpayOrderId)}&payment_id=${encodeURIComponent(
        razorpayPaymentId
      )}&amount=${encodeURIComponent(String(amountInInr))}&method=online&verified=1`
    )
    return NextResponse.redirect(successUrl, 303)
  } catch {
    const failUrl = buildRedirectUrl(
      request,
      '/checkout?payment_error=Unable+to+confirm+payment.+Please+contact+support.'
    )
    return NextResponse.redirect(failUrl, 303)
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const orderId = searchParams.get('order_id') || ''
  const paymentId = searchParams.get('payment_id') || ''
  if (orderId && paymentId) {
    return NextResponse.redirect(
      buildRedirectUrl(
        request,
        `/order-success?order_id=${encodeURIComponent(orderId)}&payment_id=${encodeURIComponent(paymentId)}`
      ),
      303
    )
  }
  return NextResponse.redirect(buildRedirectUrl(request, '/checkout'), 303)
}
