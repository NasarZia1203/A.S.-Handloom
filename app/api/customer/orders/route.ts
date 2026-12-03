import { NextResponse } from 'next/server'
import { getCustomerSession } from '@/lib/auth/session'
import { getAllMergedOrders } from '@/lib/data/orders-store'
import type { OrderRecord } from '@/lib/types'

export const dynamic = 'force-dynamic'

function orderBelongsToCustomer(
  order: OrderRecord,
  customerEmail: string,
  customerPhone: string
): boolean {
  if (
    customerEmail &&
    order.customer_email &&
    order.customer_email.trim().toLowerCase() === customerEmail.trim().toLowerCase()
  ) {
    return true
  }
  const cleanUserPhone = customerPhone.replace(/[^0-9]/g, '').slice(-10)
  const cleanOrderPhone = (order.customer_phone || '').replace(/[^0-9]/g, '').slice(-10)
  if (cleanUserPhone.length === 10 && cleanOrderPhone === cleanUserPhone) {
    return true
  }
  return false
}

export async function GET() {
  const user = await getCustomerSession()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const allOrders = await getAllMergedOrders()
  const customerOrders = allOrders.filter((ord) =>
    orderBelongsToCustomer(ord, user.email, user.phone)
  )

  return NextResponse.json(
    { orders: customerOrders },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}
