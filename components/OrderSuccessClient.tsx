'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useCart, type LastOrderSnapshot } from '@/components/CartContext'

function OrderSuccessInner() {
  const searchParams = useSearchParams()
  const { clearCart, getLastOrder } = useCart()
  const [snapshot, setSnapshot] = useState<LastOrderSnapshot | null>(null)

  const orderId = searchParams.get('order_id') || ''
  const paymentId = searchParams.get('payment_id') || ''
  const amountParam = searchParams.get('amount') || ''
  const method = searchParams.get('method') || 'online'

  useEffect(() => {
    const stored = getLastOrder()
    if (stored) {
      setSnapshot(stored)
    }
    clearCart()
  }, [clearCart, getLastOrder])

  const displayOrderId = orderId || snapshot?.orderId || 'CONFIRMED'
  const displayAmount = amountParam
    ? Number(amountParam)
    : snapshot?.amountInInr || 0
  const isWhatsapp = method === 'whatsapp' || snapshot?.paymentMethod === 'WHATSAPP_ORDER'

  const whatsappConfirmUrl = `https://wa.me/919798141494?text=${encodeURIComponent(
    `Hello A S Handloom! Following up on my order:\nOrder ID: ${displayOrderId}${
      paymentId ? `\nPayment ID: ${paymentId}` : ''
    }\nAmount: ₹${displayAmount.toLocaleString('en-IN')}`
  )}`

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', padding: '36px 16px 80px' }}>
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #ECE7E1',
          borderRadius: '10px',
          padding: '32px 26px',
          boxShadow: '0 8px 28px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <div
            style={{
              width: '62px',
              height: '62px',
              borderRadius: '50%',
              background: '#ECFDF5',
              color: '#047857',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              marginBottom: '14px',
            }}
          >
            <i className="fas fa-check-circle"></i>
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: 'clamp(1.6rem, 3.2vw, 2.1rem)',
              color: '#1C1917',
              margin: '0 0 8px',
            }}
          >
            {isWhatsapp ? 'Order Request Submitted!' : 'Payment Verified & Order Confirmed!'}
          </h1>

          <p style={{ fontSize: '14px', color: '#6E6259', margin: 0 }}>
            Thank you for shopping with A S Handloom, Bhagalpur.
          </p>
        </div>

        {/* Shipping Promise Banner */}
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '6px',
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '20px',
            textAlign: 'center',
          }}
        >
          <i className="fas fa-shipping-fast" style={{ marginRight: '8px' }}></i>
          <strong>FREE Standard Delivery in 4 to 6 working days</strong> across India. Tracking details will be sent to your WhatsApp &amp; email.
        </div>

        {/* Receipt Summary */}
        <div
          style={{
            padding: '18px',
            borderRadius: '8px',
            background: '#FAF8F5',
            border: '1px solid #ECE7E1',
            marginBottom: '22px',
            fontSize: '13.5px',
            lineHeight: 1.7,
          }}
        >
          <div>
            <strong>Order Reference:</strong> <code>{displayOrderId}</code>
          </div>
          {paymentId && (
            <div>
              <strong>Payment ID:</strong> <code>{paymentId}</code>
            </div>
          )}
          {displayAmount > 0 && (
            <div>
              <strong>Order Total:</strong> ₹{displayAmount.toLocaleString('en-IN')}
            </div>
          )}
          {snapshot?.customer && (
            <>
              <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #ECE7E1' }}>
                <strong>Customer:</strong> {snapshot.customer.name} ({snapshot.customer.phone})
              </div>
              <div>
                <strong>Shipping To:</strong>{' '}
                {[
                  snapshot.customer.address,
                  snapshot.customer.landmark,
                  snapshot.customer.city,
                  snapshot.customer.state,
                  snapshot.customer.pincode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </div>
            </>
          )}
          {snapshot?.items && snapshot.items.length > 0 && (
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #ECE7E1' }}>
              <strong>Items Ordered:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                {snapshot.items.map((item) => (
                  <li key={item.id}>
                    {item.code} — {item.title} × {item.quantity} (₹
                    {(item.price * item.quantity).toLocaleString('en-IN')})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Cancellation Policy Reminder */}
        <p style={{ fontSize: '12px', color: '#6E6259', lineHeight: 1.6, marginBottom: '22px' }}>
          Note: Returns on non-fault grounds require the customer to bear return shipping charges. View our{' '}
          <Link href="/policies/refund-cancellation" style={{ color: '#1C1917', fontWeight: 700, textDecoration: 'underline' }}>
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <a
            href={whatsappConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              flex: 1,
              minWidth: '200px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '13px 20px',
              borderRadius: '4px',
              background: '#1C1917',
              color: '#FFFFFF',
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '15px' }}></i>
            <span>Message Us on WhatsApp</span>
          </a>

          <Link
            href="/products"
            style={{
              flex: 1,
              minWidth: '200px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '13px 20px',
              borderRadius: '4px',
              background: '#FFFFFF',
              color: '#1C1917',
              border: '1px solid #D7D0C6',
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function OrderSuccessClient() {
  return (
    <Suspense
      fallback={
        <div style={{ textAlign: 'center', padding: '120px 20px', color: '#8A7B6D' }}>
          Loading confirmation...
        </div>
      }
    >
      <OrderSuccessInner />
    </Suspense>
  )
}
