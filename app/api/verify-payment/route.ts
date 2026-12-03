import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { sendOrderNotifications, type OrderCustomerInfo, type OrderLineItem } from '@/lib/notifications/order-alerts'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET
    if (!keySecret) {
      return NextResponse.json(
        { verified: false, error: 'Razorpay secret key is not configured on the server.' },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { verified: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      )
    }

    const razorpayOrderId =
      typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : ''
    const razorpayPaymentId =
      typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : ''
    const razorpaySignature =
      typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : ''

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        {
          verified: false,
          error: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.',
        },
        { status: 400 }
      )
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex')

    const expectedBuf = Buffer.from(expectedSignature, 'utf8')
    const receivedBuf = Buffer.from(razorpaySignature, 'utf8')

    const isValidSignature =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf)

    if (!isValidSignature) {
      return NextResponse.json(
        { verified: false, error: 'Payment signature verification failed.' },
        { status: 400 }
      )
    }

    if (body.customer && typeof body.customer === 'object') {
      const items = Array.isArray(body.items) ? (body.items as OrderLineItem[]) : []
      const itemsSummary =
        items.length > 0
          ? items.map((i) => `${i.code} x${i.quantity} (₹${i.price * i.quantity})`).join(', ')
          : String(body.itemsSummary || 'A S Handloom Order')
      await sendOrderNotifications({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        paymentMethod: 'ONLINE_RAZORPAY',
        amountInInr: Number(body.amountInInr || 0),
        itemsSummary,
        items,
        customer: body.customer as OrderCustomerInfo,
      })
    }

    return NextResponse.json(
      {
        verified: true,
        order_id: razorpayOrderId,
        payment_id: razorpayPaymentId,
      },
      { status: 200 }
    )
  } catch (err: unknown) {
    const errorObj = err as { message?: string }
    return NextResponse.json(
      { verified: false, error: errorObj?.message || 'Unable to verify payment.' },
      { status: 500 }
    )
  }
}
