import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import CustomerOrderDetailClient from '@/components/CustomerOrderDetailClient'
import { getCustomerSession } from '@/lib/auth/session'
import { getOrderByIdOrOrderId } from '@/lib/data/orders-store'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Order Details & Tracking | A S Handloom',
}

export default async function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await getCustomerSession()
  if (!user) {
    redirect('/login?redirect=/account')
  }

  const { id } = await params
  const order = await getOrderByIdOrOrderId(decodeURIComponent(id))
  if (!order) {
    notFound()
  }

  const emailMatch =
    order.customer_email &&
    order.customer_email.trim().toLowerCase() === user.email.trim().toLowerCase()
  const userDigits = user.phone.replace(/[^0-9]/g, '').slice(-10)
  const orderDigits = (order.customer_phone || '').replace(/[^0-9]/g, '').slice(-10)
  const phoneMatch = userDigits.length === 10 && orderDigits === userDigits

  if (!emailMatch && !phoneMatch) {
    notFound()
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '115px', background: '#FAF8F5', minHeight: '85vh' }}>
        <CustomerOrderDetailClient order={order} />
      </main>
      <Footer />
    </>
  )
}
