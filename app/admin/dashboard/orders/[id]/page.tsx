import { notFound } from 'next/navigation'
import { getOrderByIdOrOrderId } from '@/lib/data/orders-store'
import OrderDetailAdminClient from '@/components/admin/OrderDetailAdminClient'

export const dynamic = 'force-dynamic'

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const order = await getOrderByIdOrOrderId(decodeURIComponent(id))

  if (!order) {
    notFound()
  }

  return <OrderDetailAdminClient initialOrder={order} />
}
