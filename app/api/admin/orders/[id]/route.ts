import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { getOrderByIdOrOrderId, updateAdminOrder } from '@/lib/data/orders-store'
import type { OrderFulfillmentStatus } from '@/lib/types'

export const dynamic = 'force-dynamic'

const VALID_STATUSES: OrderFulfillmentStatus[] = [
  'NEW',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const order = await getOrderByIdOrOrderId(decodeURIComponent(id))
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  return NextResponse.json({ order }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = (await request.json().catch(() => null)) as {
    fulfillment_status?: string
    order_notes?: string
    delivery_partner?: string
    awb_number?: string
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
  }

  const nextStatus = body.fulfillment_status?.toUpperCase() as OrderFulfillmentStatus | undefined
  if (nextStatus && !VALID_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: 'Invalid fulfillment status' }, { status: 400 })
  }

  const updated = await updateAdminOrder(decodeURIComponent(id), {
    fulfillment_status: nextStatus,
    order_notes: body.order_notes,
    delivery_partner:
      typeof body.delivery_partner === 'string' ? body.delivery_partner.trim() : undefined,
    awb_number: typeof body.awb_number === 'string' ? body.awb_number.trim() : undefined,
  })

  if (!updated) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  return NextResponse.json({ order: updated })
}
