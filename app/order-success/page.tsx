import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WhatsAppFloat from '@/components/WhatsAppFloat'
import OrderSuccessClient from '@/components/OrderSuccessClient'

export const metadata: Metadata = {
  title: 'Order Confirmed | A S Handloom',
  description: 'Thank you for ordering authentic Bhagalpur handloom sarees and fabrics from A S Handloom.',
}

export default function OrderSuccessPage() {
  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '115px', background: '#FAF8F5', minHeight: '85vh' }}>
        <OrderSuccessClient />
      </main>
      <Footer />
      <WhatsAppFloat />
    </>
  )
}
