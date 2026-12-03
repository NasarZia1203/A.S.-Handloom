'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import type { OrderRecord } from '@/lib/types'

function formatIstDateTime(iso: string) {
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

function getPaymentBadge(status: OrderRecord['payment_status'], method: OrderRecord['payment_method']) {
  if (status === 'PAID') {
    return { label: 'PAID ONLINE', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' }
  }
  if (method === 'WHATSAPP_ORDER' || status === 'WHATSAPP_REQUEST') {
    return { label: 'WHATSAPP', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' }
  }
  if (status === 'FAILED') {
    return { label: 'FAILED', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' }
  }
  return { label: 'PENDING', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' }
}

function getFulfillmentBadge(status: OrderRecord['fulfillment_status']) {
  switch (status) {
    case 'SHIPPED':
      return { bg: '#E0F2FE', color: '#0369A1' }
    case 'DELIVERED':
      return { bg: '#DCFCE7', color: '#15803D' }
    case 'PROCESSING':
      return { bg: '#FEF3C7', color: '#B45309' }
    case 'CANCELLED':
      return { bg: '#FEE2E2', color: '#B91C1C' }
    default:
      return { bg: '#F3F4F6', color: '#374151' }
  }
}

export default function OrdersTable() {
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'paid' | 'whatsapp' | 'pending' | 'new' | 'shipped'>('all')
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (filter !== 'all') params.set('filter', filter)
      if (search.trim()) params.set('search', search.trim())
      const res = await fetch(`/api/admin/orders?${params.toString()}`, { cache: 'no-store' })
      if (!res.ok) {
        throw new Error('Failed to load orders')
      }
      const data = await res.json()
      setOrders(Array.isArray(data.orders) ? data.orders : [])
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Could not load orders')
    } finally {
      setLoading(false)
    }
  }, [filter, search])

  useEffect(() => {
    const t = setTimeout(() => {
      loadOrders()
    }, 180)
    return () => clearTimeout(t)
  }, [loadOrders])

  const filterTabs: Array<{ id: typeof filter; label: string }> = [
    { id: 'all', label: 'All Orders' },
    { id: 'paid', label: 'Paid Online' },
    { id: 'whatsapp', label: 'WhatsApp Orders' },
    { id: 'pending', label: 'Pending' },
    { id: 'new', label: 'New' },
    { id: 'shipped', label: 'Shipped' },
  ]

  return (
    <div style={{ width: '100%' }}>
      {/* Header & Controls */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid rgba(197, 160, 89, 0.22)',
          padding: '14px 16px',
          marginBottom: '14px',
          boxShadow: '0 4px 14px rgba(17, 24, 39, 0.04)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '1.15rem', color: '#111827' }}>
              Customer Orders &amp; Payments ({orders.length})
            </h2>
            <div style={{ fontSize: '9.5px', color: '#6B7280', marginTop: '2px' }}>
              Tracks Razorpay Order IDs, Payment IDs, timestamps, customer contacts, shipping addresses, and dispatch status.
            </div>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #E5E7EB',
              background: '#FAF8F5',
              color: '#1F2937',
              fontSize: '10px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-sync-alt'}`}></i>
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Filter Row */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <i
              className="fas fa-search"
              style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', fontSize: '10px', color: '#9CA3AF' }}
            ></i>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, Payment ID, Customer, Phone, Code, City..."
              style={{
                width: '100%',
                padding: '7px 10px 7px 30px',
                borderRadius: '8px',
                border: '1px solid #E5E7EB',
                fontSize: '10.5px',
                color: '#111827',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                style={{
                  padding: '6px 11px',
                  borderRadius: '50px',
                  border: filter === tab.id ? '1px solid #B38728' : '1px solid #E5E7EB',
                  background: filter === tab.id ? '#FFF9E6' : '#FFFFFF',
                  color: filter === tab.id ? '#996515' : '#4B5563',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '11px', marginBottom: '12px' }}>
          {error}
        </div>
      )}

      {/* Desktop Orders Table */}
      <div
        className="admin-table-desktop"
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid #ECE7E1',
          overflowX: 'auto',
          boxShadow: '0 4px 16px rgba(17, 24, 39, 0.04)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px' }}>
          <thead>
            <tr style={{ background: '#FAF8F5', borderBottom: '1px solid #ECE7E1', textAlign: 'left', color: '#6B7280', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <th style={{ padding: '11px 12px' }}>Date &amp; Time (IST)</th>
              <th style={{ padding: '11px 12px' }}>Order / Payment ID</th>
              <th style={{ padding: '11px 12px' }}>Customer &amp; Contact</th>
              <th style={{ padding: '11px 12px' }}>Delivery Address</th>
              <th style={{ padding: '11px 12px' }}>Products / Codes</th>
              <th style={{ padding: '11px 12px' }}>Amount</th>
              <th style={{ padding: '11px 12px' }}>Status</th>
              <th style={{ padding: '11px 12px', textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && orders.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '32px', textAlign: 'center', color: '#6B7280' }}>
                  Loading orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '36px', textAlign: 'center', color: '#6B7280' }}>
                  No matching orders found yet.
                </td>
              </tr>
            ) : (
              orders.map((ord) => {
                const payBadge = getPaymentBadge(ord.payment_status, ord.payment_method)
                const fulBadge = getFulfillmentBadge(ord.fulfillment_status)
                const detailHref = `/admin/dashboard/orders/${encodeURIComponent(ord.order_id)}`
                const fullAddr = [ord.shipping_address, ord.shipping_city, ord.shipping_state, ord.shipping_pincode]
                  .filter(Boolean)
                  .join(', ')

                return (
                  <tr key={ord.order_id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: '#374151', fontWeight: 600 }}>
                      {formatIstDateTime(ord.created_at)}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <Link href={detailHref} style={{ fontWeight: 700, color: '#111827', textDecoration: 'none' }}>
                        <code>{ord.order_id}</code>
                      </Link>
                      {ord.payment_id && (
                        <div style={{ fontSize: '9px', color: '#047857', marginTop: '2px' }}>
                          Pay: <code>{ord.payment_id}</code>
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ fontWeight: 700, color: '#111827' }}>{ord.customer_name || 'Guest'}</div>
                      {ord.customer_phone && (
                        <div style={{ fontSize: '9.5px', color: '#4B5563' }}>
                          <i className="fas fa-phone-alt" style={{ fontSize: '8.5px', marginRight: '4px' }}></i>
                          {ord.customer_phone}
                        </div>
                      )}
                      {ord.customer_email && (
                        <div style={{ fontSize: '9px', color: '#6B7280' }}>{ord.customer_email}</div>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', maxWidth: '210px', color: '#4B5563', fontSize: '9.5px' }}>
                      {fullAddr || '—'}
                    </td>
                    <td style={{ padding: '10px 12px', maxWidth: '180px', color: '#1F2937', fontSize: '9.5px' }}>
                      {ord.items_summary || '—'}
                    </td>
                    <td style={{ padding: '10px 12px', fontWeight: 800, color: '#111827', whiteSpace: 'nowrap' }}>
                      ₹{ord.amount_in_inr.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background: payBadge.bg,
                          color: payBadge.color,
                          border: `1px solid ${payBadge.border}`,
                          fontSize: '8.5px',
                          fontWeight: 800,
                          marginBottom: '4px',
                        }}
                      >
                        {payBadge.label}
                      </span>
                      <div>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 7px',
                            borderRadius: '4px',
                            background: fulBadge.bg,
                            color: fulBadge.color,
                            fontSize: '8.5px',
                            fontWeight: 700,
                          }}
                        >
                          {ord.fulfillment_status}
                        </span>
                        {ord.awb_number && (
                          <div style={{ fontSize: '8.5px', color: '#0369A1', marginTop: '3px', fontWeight: 600 }}>
                            {ord.delivery_partner || 'AWB'}: <code>{ord.awb_number}</code>
                          </div>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link
                        href={detailHref}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '6px',
                          background: '#1C1917',
                          color: '#FFFFFF',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          textDecoration: 'none',
                          display: 'inline-block',
                        }}
                      >
                        View Details →
                      </Link>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Orders Cards */}
      <div className="admin-cards-mobile">
        {orders.map((ord) => {
          const payBadge = getPaymentBadge(ord.payment_status, ord.payment_method)
          const fulBadge = getFulfillmentBadge(ord.fulfillment_status)
          const detailHref = `/admin/dashboard/orders/${encodeURIComponent(ord.order_id)}`
          return (
            <div
              key={`mob-${ord.order_id}`}
              style={{
                background: '#FFFFFF',
                borderRadius: '12px',
                border: '1px solid #ECE7E1',
                padding: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '9px', color: '#6B7280' }}>{formatIstDateTime(ord.created_at)}</div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#111827', marginTop: '2px' }}>
                    <code>{ord.order_id}</code>
                  </div>
                  {ord.payment_id && (
                    <div style={{ fontSize: '9px', color: '#047857' }}>
                      Pay: <code>{ord.payment_id}</code>
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#111827' }}>
                    ₹{ord.amount_in_inr.toLocaleString('en-IN')}
                  </div>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: payBadge.bg,
                      color: payBadge.color,
                      border: `1px solid ${payBadge.border}`,
                      fontSize: '8px',
                      fontWeight: 800,
                    }}
                  >
                    {payBadge.label}
                  </span>
                </div>
              </div>

              <div style={{ marginTop: '8px', fontSize: '10px', color: '#374151', lineHeight: 1.45 }}>
                <strong>{ord.customer_name || 'Guest'}</strong>
                {ord.customer_phone && ` • ${ord.customer_phone}`}
                {ord.shipping_city && (
                  <div style={{ color: '#6B7280' }}>
                    {[ord.shipping_address, ord.shipping_city, ord.shipping_pincode].filter(Boolean).join(', ')}
                  </div>
                )}
                <div style={{ marginTop: '4px', color: '#1F2937' }}>{ord.items_summary}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #F3F4F6' }}>
                <span style={{ padding: '2px 7px', borderRadius: '4px', background: fulBadge.bg, color: fulBadge.color, fontSize: '8.5px', fontWeight: 700 }}>
                  {ord.fulfillment_status}
                </span>
                <Link
                  href={detailHref}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '6px',
                    background: '#1C1917',
                    color: '#FFFFFF',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Open Order →
                </Link>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
