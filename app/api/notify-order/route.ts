import { NextResponse } from 'next/server'
import { sendOrderNotifications, type OrderCustomerInfo, type OrderLineItem } from '@/lib/notifications/order-alerts'
import { upsertOrderRecord } from '@/lib/data/orders-store'
import { incrementCouponUsageAsync } from '@/lib/data/promotions-store'
import { calculateOrderPricingAsync, type ClientCartItemInput } from '@/lib/promotions/server-pricing'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      orderId?: string
      paymentMethod?: 'WHATSAPP_ORDER' | 'ONLINE_RAZORPAY'
      amountInInr?: number
      couponCode?: string
      items?: OrderLineItem[]
      customer?: OrderCustomerInfo
    } | null

    if (!body || !body.customer || !body.customer.name || !body.customer.phone || !body.customer.address) {
      return NextResponse.json(
        { error: 'Customer name, phone number, and shipping address are required.' },
        { status: 400 }
      )
    }

    const rawItems = Array.isArray(body.items) ? body.items : []
    let items = rawItems
    let amountInInr = Number(body.amountInInr || 0)
    let appliedCouponCode: string | undefined
    let couponDiscountInInr = 0
    let sitewideDiscountInInr = 0

    if (rawItems.length > 0) {
      const calc = await calculateOrderPricingAsync(
        rawItems as ClientCartItemInput[],
        body.couponCode
      )
      if (calc.couponError) {
        return NextResponse.json({ error: calc.couponError }, { status: 400 })
      }
      items = calc.items
      amountInInr = calc.finalAmountInInr
      appliedCouponCode = calc.coupon?.code
      couponDiscountInInr = calc.couponDiscountInInr
      sitewideDiscountInInr = calc.sitewideDiscountInInr
    }

    const itemsSummary =
      items.length > 0
        ? items.map((i) => `${i.code} x${i.quantity} (₹${i.price * i.quantity})`).join(', ')
        : 'Direct Catalog Inquiry'

    const orderId = body.orderId || `ASH-WA-${Date.now().toString().slice(-6)}`
    const paymentMethod = body.paymentMethod || 'WHATSAPP_ORDER'

    await upsertOrderRecord({
      id: orderId,
      order_id: orderId,
      payment_method: paymentMethod,
      payment_status: paymentMethod === 'ONLINE_RAZORPAY' ? 'PAID' : 'WHATSAPP_REQUEST',
      fulfillment_status: 'NEW',
      amount_in_inr: amountInInr,
      currency: 'INR',
      items_summary: itemsSummary,
      items,
      customer_name: body.customer.name,
      customer_phone: body.customer.phone,
      customer_email: body.customer.email || '',
      shipping_address: body.customer.address,
      shipping_landmark: body.customer.landmark,
      shipping_city: body.customer.city || '',
      shipping_state: body.customer.state || '',
      shipping_pincode: body.customer.pincode || '',
      order_notes: body.customer.notes,
      coupon_code: appliedCouponCode,
      coupon_discount_in_inr: couponDiscountInInr,
      sitewide_discount_in_inr: sitewideDiscountInInr,
    })

    if (appliedCouponCode) {
      await incrementCouponUsageAsync(appliedCouponCode).catch(() => {})
    }

    const notifyResult = await sendOrderNotifications({
      orderId,
      paymentMethod,
      amountInInr,
      itemsSummary,
      items,
      customer: body.customer,
    })

    return NextResponse.json({ ok: true, orderId, notifyResult }, { status: 200 })
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'Failed to record order notification.' },
      { status: 500 }
    )
  }
}
