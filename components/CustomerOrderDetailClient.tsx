'use client'

import Link from 'next/link'
import Image from 'next/image'
import type { OrderRecord } from '@/lib/types'
import CourierTrackingBox from '@/components/CourierTrackingBox'

function formatIstFull(iso: string) {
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

export default function CustomerOrderDetailClient({ order }: { order: OrderRecord }) {
  const isShipped =
    order.fulfillment_status === 'SHIPPED' || order.fulfillment_status === 'DELIVERED'

  const fullAddress = [
    order.shipping_address,
    order.shipping_landmark,
    order.shipping_city,
    order.shipping_state,
    order.shipping_pincode,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '24px 16px 80px' }}>
      <div style={{ marginBottom: '18px' }}>
        <Link
          href="/account"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            fontWeight: 700,
            color: '#6E6259',
            textDecoration: 'none',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          <i className="fas fa-arrow-left"></i>
          <span>Back to My Orders</span>
        </Link>
      </div>

      {/* Header */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #ECE7E1',
          borderRadius: '10px',
          padding: '22px',
          marginBottom: '18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 700 }}>
            {order.payment_method === 'WHATSAPP_ORDER' ? 'WhatsApp Order' : 'Online Payment'}
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: '1.5rem',
              color: '#1C1917',
              margin: '4px 0 6px',
            }}
          >
            Order <code>{order.order_id}</code>
          </h1>
          <div style={{ fontSize: '12.5px', color: '#6E6259' }}>
            Placed on <strong>{formatIstFull(order.created_at)}</strong>
            {order.payment_id && (
              <>
                {' '}
                • Payment ID: <code style={{ color: '#047857', fontWeight: 700 }}>{order.payment_id}</code>
              </>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '11px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 700 }}>
            Order Total
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1C1917' }}>
            ₹{order.amount_in_inr.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Courier Tracking Section */}
      <div style={{ marginBottom: '18px' }}>
        <CourierTrackingBox
          orderId={order.order_id}
          orderDate={order.created_at}
          isShipped={isShipped}
          shippedAt={order.shipped_at}
          deliveryPartner={order.delivery_partner}
          awbNumber={order.awb_number}
          showAllPartnersStrip={true}
        />
      </div>

      {/* Items & Shipping Details */}
      <div className="resp-grid-2" style={{ alignItems: 'start' }}>
        <div style={{ background: '#FFFFFF', border: '1px solid #ECE7E1', borderRadius: '10px', padding: '18px' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#1C1917' }}>
            Items Ordered
          </h2>
          {order.items && order.items.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {order.items.map((item, idx) => (
                <div key={`${item.code}-${idx}`} style={{ display: 'flex', gap: '10px', alignItems: 'center', paddingBottom: '10px', borderBottom: '1px solid #F1EDE7' }}>
                  {item.image_url && (
                    <div style={{ position: 'relative', width: '48px', height: '62px', borderRadius: '4px', overflow: 'hidden', background: '#FAF8F5', flexShrink: 0 }}>
                      <Image src={item.image_url} alt={item.title} fill sizes="48px" style={{ objectFit: 'cover' }} />
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917' }}>{item.title}</div>
                    <div style={{ fontSize: '11.5px', color: '#6E6259' }}>
                      Code: {item.code} • Qty: {item.quantity} × ₹{item.price.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1C1917' }}>
                    ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '13px', color: '#4B433E' }}>{order.items_summary}</div>
          )}
        </div>

        <div style={{ background: '#FFFFFF', border: '1px solid #ECE7E1', borderRadius: '10px', padding: '18px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#1C1917' }}>
            Shipping Address
          </h2>
          <div style={{ fontSize: '13px', lineHeight: 1.7, color: '#4B433E' }}>
            <div><strong>{order.customer_name}</strong></div>
            {order.customer_phone && <div>Phone: {order.customer_phone}</div>}
            {order.customer_email && <div>Email: {order.customer_email}</div>}
            <div style={{ marginTop: '6px' }}>{fullAddress || '—'}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
