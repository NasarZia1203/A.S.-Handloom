'use client'

import { useState, type FormEvent } from 'react'
import CourierTrackingBox from '@/components/CourierTrackingBox'
import { INDIAN_COURIER_PARTNERS } from '@/lib/data/couriers'

interface TrackResponse {
  order_id: string
  order_date: string
  is_shipped: boolean
  shipped_at: string | null
  delivery_partner: string | null
  awb_number: string | null
  tracking_url: string | null
}

export default function TrackOrderClient() {
  const [orderIdInput, setOrderIdInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TrackResponse | null>(null)

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setResult(null)
    const trimmed = orderIdInput.trim()
    if (!trimmed) {
      setError('Please enter your Order ID (e.g. order_... or ASH-WA-...).')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`/api/track-order?order_id=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.tracking) {
        setError(data.error || 'No order found for that ID.')
      } else {
        setResult(data.tracking)
      }
    } catch {
      setError('Unable to check tracking right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', padding: '28px 16px 80px' }}>
      <div style={{ textAlign: 'center', marginBottom: '26px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8A7B6D' }}>
          A S Handloom • Shipment Lookup
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
            fontSize: 'clamp(1.7rem, 3.2vw, 2.2rem)',
            color: '#1C1917',
            margin: '8px 0 8px',
          }}
        >
          Track Your Order
        </h1>
        <p style={{ fontSize: '13.5px', color: '#6E6259', margin: 0 }}>
          Enter your Order ID to check dispatch status, courier partner, and AWB tracking number.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          background: '#FFFFFF',
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid #ECE7E1',
          marginBottom: '20px',
        }}
      >
        <input
          type="text"
          value={orderIdInput}
          onChange={(e) => setOrderIdInput(e.target.value)}
          placeholder="Enter Order ID (e.g. order_U7VUIT... or ASH-WA-...)"
          style={{
            flex: '1 1 260px',
            padding: '11px 14px',
            borderRadius: '6px',
            border: '1px solid #D7D0C6',
            fontSize: '13.5px',
            color: '#1C1917',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '11px 22px',
            borderRadius: '6px',
            border: 'none',
            background: '#1C1917',
            color: '#FFFFFF',
            fontSize: '12.5px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            cursor: loading ? 'wait' : 'pointer',
          }}
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            borderRadius: '6px',
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '20px',
          }}
        >
          {error}
        </div>
      )}

      {result && (
        <CourierTrackingBox
          orderId={result.order_id}
          orderDate={result.order_date}
          isShipped={result.is_shipped}
          shippedAt={result.shipped_at}
          deliveryPartner={result.delivery_partner}
          awbNumber={result.awb_number}
          showAllPartnersStrip={true}
        />
      )}

      {!result && (
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #ECE7E1',
            borderRadius: '8px',
            padding: '18px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#1C1917', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
            Direct Indian Delivery Partner Portals
          </div>
          <p style={{ fontSize: '12.5px', color: '#6E6259', margin: '0 0 12px' }}>
            Already have your AWB number from us? Track directly on your delivery partner&apos;s official website:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
            {INDIAN_COURIER_PARTNERS.map((partner) => (
              <a
                key={partner.id}
                href={partner.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '11px 14px',
                  borderRadius: '6px',
                  background: '#FAF8F5',
                  border: '1px solid #ECE7E1',
                  textDecoration: 'none',
                  color: '#1C1917',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px',
                  fontWeight: 700,
                }}
              >
                <span>{partner.name}</span>
                <span style={{ fontSize: '11px', color: '#8A7B6D' }}>Track ↗</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
