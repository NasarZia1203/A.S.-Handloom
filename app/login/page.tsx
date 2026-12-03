import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import CustomerAuthClient from '@/components/CustomerAuthClient'
import { getCustomerSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Customer Sign In | A S Handloom',
  description: 'Sign in or create an account to view your cart, orders, and shipment tracking at A S Handloom.',
}

export default async function CustomerLoginPage() {
  const user = await getCustomerSession()
  if (user) {
    redirect('/account')
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '120px', background: '#FAF8F5', minHeight: '85vh' }}>
        <CustomerAuthClient />
      </main>
      <Footer />
    </>
  )
}
