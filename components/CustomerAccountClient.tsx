'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import type { OrderRecord } from '@/lib/types'
import type { CustomerSessionUser } from '@/lib/auth/session'
import { useCart } from '@/components/CartContext'
import CourierTrackingBox from '@/components/CourierTrackingBox'

function formatIstDate(iso: string) {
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

export default function CustomerAccountClient({
  user,
}: {
  user: CustomerSessionUser
}) {
  const router = useRouter()
  const { items: cartItems, subtotal, updateQuantity, removeItem } = useCart()
  const [activeTab, setActiveTab] = useState<'orders' | 'cart'>('orders')
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    async function load() {
      setLoadingOrders(true)
      try {
        const res = await fetch('/api/customer/orders', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          setOrders(Array.isArray(data.orders) ? data.orders : [])
        }
      } catch {
        // Leave orders empty cleanly
      } finally {
        setLoadingOrders(false)
      }
    }
    load()
  }, [])

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await fetch('/api/customer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      })
    } catch {}
    router.push('/')
    router.refresh()
  }

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '26px 16px 80px' }}>
      {/* Account Header */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #ECE7E1',
          borderRadius: '10px',
          padding: '22px',
          marginBottom: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#8A7B6D' }}>
            Customer Account • A S Handloom
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: 'clamp(1.5rem, 3vw, 2rem)',
              color: '#1C1917',
              margin: '4px 0 6px',
            }}
          >
            Welcome, {user.name}
          </h1>
          <div style={{ fontSize: '13px', color: '#6E6259', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <span>{user.email}</span>
            {user.phone && <span>• {user.phone}</span>}
            {user.expiresAt && <span>• Session active until {formatIstDate(user.expiresAt)}</span>}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link
            href="/products"
            style={{
              padding: '10px 16px',
              borderRadius: '4px',
              border: '1px solid #D7D0C6',
              background: '#FAF8F5',
              color: '#1C1917',
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Browse Catalog
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            style={{
              padding: '10px 16px',
              borderRadius: '4px',
              border: 'none',
              background: '#1C1917',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              cursor: signingOut ? 'wait' : 'pointer',
            }}
          >
            {signingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        </div>
      </div>

      {/* Tabs: Previous Orders vs Shopping Bag */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          style={{
            padding: '10px 18px',
            borderRadius: '4px',
            border: activeTab === 'orders' ? '1px solid #1C1917' : '1px solid #D7D0C6',
            background: activeTab === 'orders' ? '#1C1917' : '#FFFFFF',
            color: activeTab === 'orders' ? '#FFFFFF' : '#1C1917',
            fontSize: '12.5px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          My Orders &amp; Tracking ({orders.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('cart')}
          style={{
            padding: '10px 18px',
            borderRadius: '4px',
            border: activeTab === 'cart' ? '1px solid #1C1917' : '1px solid #D7D0C6',
            background: activeTab === 'cart' ? '#1C1917' : '#FFFFFF',
            color: activeTab === 'cart' ? '#FFFFFF' : '#1C1917',
            fontSize: '12.5px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          My Shopping Bag ({cartItems.reduce((acc, i) => acc + i.quantity, 0)})
        </button>
      </div>

      {/* Tab 1: Orders List & Tracking */}
      {activeTab === 'orders' && (
        <div>
          {loadingOrders ? (
            <div style={{ padding: '48px', textAlign: 'center', color: '#6E6259', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #ECE7E1' }}>
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div style={{ padding: '48px 20px', textAlign: 'center', background: '#FFFFFF', borderRadius: '8px', border: '1px solid #ECE7E1' }}>
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.35rem', color: '#1C1917', margin: '0 0 8px' }}>
                No Orders Found Yet
              </h2>
              <p style={{ color: '#6E6259', fontSize: '13.5px', marginBottom: '20px' }}>
                Orders placed using {user.email}
                {user.phone ? ` or ${user.phone}` : ''} will appear here automatically.
              </p>
              <Link
                href="/products"
                style={{
                  display: 'inline-block',
                  padding: '11px 22px',
                  borderRadius: '4px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  textTransform: 'uppercase',
                }}
              >
                Shop Sarees &amp; Fabrics
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {orders.map((ord) => {
                const isShipped =
                  ord.fulfillment_status === 'SHIPPED' || ord.fulfillment_status === 'DELIVERED'
                return (
                  <div
                    key={ord.order_id}
                    style={{
                      background: '#FFFFFF',
                      border: '1px solid #ECE7E1',
                      borderRadius: '10px',
                      padding: '18px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: '12px',
                        marginBottom: '14px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '11px', color: '#8A7B6D', fontWeight: 600 }}>
                          {formatIstDate(ord.created_at)}
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
                          Order <code>{ord.order_id}</code>
                        </div>
                        {ord.payment_id && (
                          <div style={{ fontSize: '12px', color: '#047857', marginTop: '2px' }}>
                            Payment ID: <code>{ord.payment_id}</code>
                          </div>
                        )}
                        <div style={{ fontSize: '13px', color: '#4B433E', marginTop: '6px' }}>
                          {ord.items_summary}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '17px', fontWeight: 800, color: '#1C1917' }}>
                          ₹{ord.amount_in_inr.toLocaleString('en-IN')}
                        </div>
                        <Link
                          href={`/account/orders/${encodeURIComponent(ord.order_id)}`}
                          style={{
                            marginTop: '8px',
                            display: 'inline-block',
                            padding: '8px 14px',
                            borderRadius: '4px',
                            background: '#1C1917',
                            color: '#FFFFFF',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          Order Details &amp; Track →
                        </Link>
                      </div>
                    </div>

                    <CourierTrackingBox
                      orderId={ord.order_id}
                      orderDate={ord.created_at}
                      isShipped={isShipped}
                      shippedAt={ord.shipped_at}
                      deliveryPartner={ord.delivery_partner}
                      awbNumber={ord.awb_number}
                      showAllPartnersStrip={false}
                    />
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Customer Cart */}
      {activeTab === 'cart' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #ECE7E1', borderRadius: '10px', padding: '20px' }}>
          {cartItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px' }}>
              <p style={{ color: '#6E6259', fontSize: '14px', marginBottom: '16px' }}>
                Your shopping bag is currently empty.
              </p>
              <Link
                href="/products"
                style={{
                  display: 'inline-block',
                  padding: '11px 22px',
                  borderRadius: '4px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                Explore Products
              </Link>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '18px' }}>
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      paddingBottom: '14px',
                      borderBottom: '1px solid #F1EDE7',
                    }}
                  >
                    <div style={{ position: 'relative', width: '58px', height: '76px', borderRadius: '4px', overflow: 'hidden', background: '#FAF8F5', flexShrink: 0 }}>
                      <Image src={item.image_url} alt={item.title} fill sizes="58px" style={{ objectFit: 'cover' }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <Link href={`/products/${item.id}`} style={{ fontSize: '14px', fontWeight: 700, color: '#1C1917', textDecoration: 'none' }}>
                        {item.title}
                      </Link>
                      <div style={{ fontSize: '11.5px', color: '#8A7B6D', marginTop: '2px' }}>
                        Code: {item.code}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid #D7D0C6', background: '#FFFFFF', cursor: 'pointer' }}>-</button>
                        <span style={{ fontSize: '12.5px', fontWeight: 700 }}>{item.quantity}</span>
                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: '1px solid #D7D0C6', background: '#FFFFFF', cursor: 'pointer' }}>+</button>
                        <button type="button" onClick={() => removeItem(item.id)} style={{ marginLeft: '8px', background: 'none', border: 'none', color: '#9CA3AF', fontSize: '11.5px', cursor: 'pointer' }}>Remove</button>
                      </div>
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#1C1917' }}>
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#1C1917' }}>
                  Subtotal: ₹{subtotal.toLocaleString('en-IN')}
                </div>
                <Link
                  href="/checkout"
                  style={{
                    padding: '13px 24px',
                    borderRadius: '4px',
                    background: '#1C1917',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    textDecoration: 'none',
                  }}
                >
                  Proceed to Checkout →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
