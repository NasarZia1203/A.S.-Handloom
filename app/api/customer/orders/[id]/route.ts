import { NextResponse } from 'next/server'
import { getCustomerSession } from '@/lib/auth/session'
import { getOrderByIdOrOrderId } from '@/lib/data/orders-store'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCustomerSession()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const order = await getOrderByIdOrOrderId(decodeURIComponent(id))
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  const emailMatch =
    order.customer_email &&
    order.customer_email.trim().toLowerCase() === user.email.trim().toLowerCase()
  const userDigits = user.phone.replace(/[^0-9]/g, '').slice(-10)
  const orderDigits = (order.customer_phone || '').replace(/[^0-9]/g, '').slice(-10)
  const phoneMatch = userDigits.length === 10 && orderDigits === userDigits

  if (!emailMatch && !phoneMatch) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
