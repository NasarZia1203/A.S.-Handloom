import type { Metadata } from 'next'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import TrackOrderClient from '@/components/TrackOrderClient'

export const metadata: Metadata = {
  title: 'Track Order | A S Handloom',
  description: 'Check dispatch status and courier AWB tracking for your A S Handloom order.',
}

export default function TrackOrderPage() {
  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '120px', background: '#FAF8F5', minHeight: '85vh' }}>
        <TrackOrderClient />
      </main>
      <Footer />
    </>
  )
}
