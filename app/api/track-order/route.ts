import { NextResponse } from 'next/server'
import { getAllMergedOrders } from '@/lib/data/orders-store'
import { getCourierPartnerInfo } from '@/lib/data/couriers'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const rawOrderId = (searchParams.get('order_id') || '').trim()

  if (!rawOrderId) {
    return NextResponse.json({ error: 'Please enter an Order ID.' }, { status: 400 })
  }

  const allOrders = await getAllMergedOrders()
  const match = allOrders.find(
    (o) =>
      o.order_id.toLowerCase() === rawOrderId.toLowerCase() ||
      o.id.toLowerCase() === rawOrderId.toLowerCase()
  )

  if (!match) {
    return NextResponse.json(
      { error: `No order found matching "${rawOrderId}". Please verify your Order ID.` },
      { status: 404 }
    )
  }

  const isShipped =
    match.fulfillment_status === 'SHIPPED' || match.fulfillment_status === 'DELIVERED'
  const partnerInfo = getCourierPartnerInfo(match.delivery_partner)

  // Return strictly non-PII tracking info only: order date, shipped status, partner & AWB
  return NextResponse.json(
    {
      tracking: {
        order_id: match.order_id,
        order_date: match.created_at,
        is_shipped: isShipped,
        shipped_at: isShipped ? match.shipped_at || match.updated_at : null,
        delivery_partner: isShipped ? match.delivery_partner || null : null,
        awb_number: isShipped ? match.awb_number || null : null,
        tracking_url: isShipped ? partnerInfo?.trackingUrl || null : null,
      },
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}
