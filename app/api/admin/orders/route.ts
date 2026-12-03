import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { getAllMergedOrders } from '@/lib/data/orders-store'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const filter = (searchParams.get('filter') || 'all').toLowerCase()

  const allOrders = await getAllMergedOrders()

  const filtered = allOrders.filter((ord) => {
    if (filter === 'paid' && ord.payment_status !== 'PAID') return false
    if (filter === 'whatsapp' && ord.payment_method !== 'WHATSAPP_ORDER') return false
    if (filter === 'pending' && ord.payment_status !== 'PENDING') return false
    if (filter === 'new' && ord.fulfillment_status !== 'NEW') return false
    if (filter === 'shipped' && ord.fulfillment_status !== 'SHIPPED') return false

    if (search) {
      const hay = [
        ord.order_id,
        ord.payment_id,
        ord.customer_name,
        ord.customer_phone,
        ord.customer_email,
        ord.shipping_address,
        ord.shipping_city,
        ord.shipping_pincode,
        ord.items_summary,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!hay.includes(search)) return false
    }
    return true
  })

  return NextResponse.json(
    { orders: filtered, total: filtered.length },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}
