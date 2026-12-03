import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import CustomerAccountClient from '@/components/CustomerAccountClient'
import { getCustomerSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'My Account | A S Handloom',
  description: 'View your shopping bag, past orders, and shipment tracking on A S Handloom.',
}

export default async function CustomerAccountPage() {
  const user = await getCustomerSession()
  if (!user) {
    redirect('/login?redirect=/account')
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '115px', background: '#FAF8F5', minHeight: '85vh' }}>
        <CustomerAccountClient user={user} />
      </main>
      <Footer />
    </>
  )
}
