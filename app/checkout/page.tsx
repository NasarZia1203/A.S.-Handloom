import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WhatsAppFloat from '@/components/WhatsAppFloat'
import CheckoutClient from '@/components/CheckoutClient'

export const metadata: Metadata = {
  title: 'Checkout | A S Handloom',
  description: 'Complete your order with A S Handloom via secure online payment or WhatsApp checkout.',
}

export default function CheckoutPage() {
  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '115px', background: '#FFFFFF', minHeight: '85vh' }}>
        <CheckoutClient />
      </main>
      <Footer />
      <WhatsAppFloat />
    </>
  )
}
