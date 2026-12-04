'use client'

import { useState } from 'react'
import { INDIAN_COURIER_PARTNERS, getCourierPartnerInfo } from '@/lib/data/couriers'

interface CourierTrackingBoxProps {
  orderId: string
  orderDate: string
  isShipped: boolean
  shippedAt?: string | null
  deliveryPartner?: string | null
  awbNumber?: string | null
  showAllPartnersStrip?: boolean
}

function formatDateIst(iso?: string | null) {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function CourierTrackingBox({
  orderId,
  orderDate,
  isShipped,
  shippedAt,
  deliveryPartner,
  awbNumber,
  showAllPartnersStrip = true,
}: CourierTrackingBoxProps) {
  const [copied, setCopied] = useState(false)
  const partner = getCourierPartnerInfo(deliveryPartner || undefined)

  const handleCopyAwb = () => {
    if (!awbNumber) return
    navigator.clipboard?.writeText(awbNumber)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      style={{
        background: '#FAF8F5',
        border: '1px solid #ECE7E1',
        borderRadius: '8px',
        padding: '18px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '14px',
          paddingBottom: '12px',
          borderBottom: '1px solid #E5DEC9',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>
            Order Tracking
          </div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
            <code>{orderId}</code>
          </div>
        </div>

        <span
          style={{
            padding: '5px 12px',
            borderRadius: '999px',
            background: isShipped ? '#ECFDF5' : '#FFFBEB',
            border: isShipped ? '1px solid #A7F3D0' : '1px solid #FDE68A',
            color: isShipped ? '#047857' : '#B45309',
            fontSize: '11.5px',
            fontWeight: 800,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
          }}
        >
          {isShipped ? 'Shipped' : 'Not Shipped Yet'}
        </span>
      </div>

      {/* Minimal Order Date + Shipped Status */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '12px',
          fontSize: '13px',
        }}
      >
        <div style={{ padding: '10px 12px', background: '#FFFFFF', borderRadius: '6px', border: '1px solid #ECE7E1' }}>
          <div style={{ fontSize: '10.5px', color: '#8A7B6D', fontWeight: 700, textTransform: 'uppercase' }}>
            Order Date
          </div>
          <div style={{ fontWeight: 700, color: '#1C1917', marginTop: '3px' }}>
            {formatDateIst(orderDate)}
          </div>
        </div>

        <div style={{ padding: '10px 12px', background: '#FFFFFF', borderRadius: '6px', border: '1px solid #ECE7E1' }}>
          <div style={{ fontSize: '10.5px', color: '#8A7B6D', fontWeight: 700, textTransform: 'uppercase' }}>
            Dispatch Status
          </div>
          <div style={{ fontWeight: 700, color: isShipped ? '#047857' : '#B45309', marginTop: '3px' }}>
            {isShipped
              ? `Shipped${shippedAt ? ` (${formatDateIst(shippedAt)})` : ''}`
              : 'Preparing • FREE Standard Delivery (4 to 6 working days)'}
          </div>
        </div>
      </div>

      {/* Courier Partner & Copyable AWB when Shipped */}
      {isShipped && (deliveryPartner || awbNumber) && (
        <div
          style={{
            marginTop: '14px',
            padding: '14px',
            background: '#FFFFFF',
            borderRadius: '6px',
            border: '1px solid #A7F3D0',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ fontSize: '11px', color: '#6E6259', fontWeight: 600 }}>
                Delivery Partner:{' '}
                <strong style={{ color: '#1C1917' }}>{deliveryPartner || 'Courier Partner'}</strong>
              </div>
              {awbNumber && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: '#6E6259' }}>AWB Number:</span>
                  <code
                    style={{
                      background: '#FAF8F5',
                      border: '1px solid #D7D0C6',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: '#1C1917',
                    }}
                  >
                    {awbNumber}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyAwb}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '4px',
                      border: '1px solid #1C1917',
                      background: copied ? '#047857' : '#FFFFFF',
                      color: copied ? '#FFFFFF' : '#1C1917',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <i className={`fas ${copied ? 'fa-check' : 'fa-copy'}`} style={{ marginRight: '5px' }}></i>
                    {copied ? 'Copied!' : 'Copy AWB'}
                  </button>
                </div>
              )}
            </div>

            {partner && (
              <a
                href={partner.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '9px 14px',
                  borderRadius: '4px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  letterSpacing: '0.04em',
                }}
              >
                Track on {partner.name} ↗
              </a>
            )}
          </div>
        </div>
      )}

      {/* Static Directory of Major Indian Delivery Partners */}
      {showAllPartnersStrip && (
        <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #E5DEC9' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#6E6259', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
            Official Indian Courier Tracking Portals
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {INDIAN_COURIER_PARTNERS.map((p) => (
              <a
                key={p.id}
                href={p.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={p.note}
                style={{
                  padding: '6px 11px',
                  borderRadius: '4px',
                  background: '#FFFFFF',
                  border: '1px solid #D7D0C6',
                  color: '#1C1917',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                {p.name} ↗
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
