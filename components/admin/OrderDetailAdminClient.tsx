'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { OrderFulfillmentStatus, OrderRecord } from '@/lib/types'
import { INDIAN_COURIER_PARTNERS, getCourierPartnerInfo } from '@/lib/data/couriers'

function formatIstFull(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function OrderDetailAdminClient({ initialOrder }: { initialOrder: OrderRecord }) {
  const [order, setOrder] = useState<OrderRecord>(initialOrder)
  const [status, setStatus] = useState<OrderFulfillmentStatus>(initialOrder.fulfillment_status)
  const [deliveryPartner, setDeliveryPartner] = useState<string>(
    initialOrder.delivery_partner || INDIAN_COURIER_PARTNERS[0].name
  )
  const [awbNumber, setAwbNumber] = useState<string>(initialOrder.awb_number || '')
  const [notes, setNotes] = useState<string>(initialOrder.order_notes || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [copiedAddr, setCopiedAddr] = useState(false)

  const partnerInfo = getCourierPartnerInfo(order.delivery_partner || deliveryPartner)

  const fullAddress = [
    order.shipping_address,
    order.shipping_landmark,
    order.shipping_city,
    order.shipping_state,
    order.shipping_pincode,
  ]
    .filter(Boolean)
    .join(', ')

  const cleanPhone = order.customer_phone.replace(/[^0-9]/g, '')
  const trackingLine =
    (order.awb_number || awbNumber) && (order.delivery_partner || deliveryPartner)
      ? ` Courier: ${order.delivery_partner || deliveryPartner}, AWB: ${order.awb_number || awbNumber}${
          partnerInfo ? ` (Track: ${partnerInfo.trackingUrl})` : ''
        }`
      : ''
  const whatsappTrackHref = cleanPhone
    ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(
        `Hello ${order.customer_name || 'Patron'}, regarding your A S Handloom order ${order.order_id} (₹${order.amount_in_inr.toLocaleString('en-IN')}): Status is ${status}.${trackingLine}`
      )}`
    : ''

  const saveOrderPatch = async (nextStatus: OrderFulfillmentStatus) => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.order_id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fulfillment_status: nextStatus,
          delivery_partner: deliveryPartner.trim(),
          awb_number: awbNumber.trim(),
          order_notes: notes,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage(data.error || 'Failed to update order')
      } else if (data.order) {
        setOrder(data.order)
        setStatus(data.order.fulfillment_status)
        setMessage(
          nextStatus === 'SHIPPED'
            ? 'Marked as Shipped with AWB & delivery partner saved.'
            : 'Order status and tracking details saved.'
        )
      }
    } catch {
      setMessage('Network error updating order.')
    } finally {
      setSaving(false)
    }
  }

  const handleSave = () => saveOrderPatch(status)
  const handleMarkShipped = () => {
    if (!awbNumber.trim()) {
      setMessage('Please enter the AWB Tracking Number before marking as Shipped.')
      return
    }
    saveOrderPatch('SHIPPED')
  }

  const copyAddress = () => {
    if (!fullAddress) return
    navigator.clipboard?.writeText(fullAddress)
    setCopiedAddr(true)
    setTimeout(() => setCopiedAddr(false), 1800)
  }

  return (
    <div style={{ width: '100%' }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
        <Link
          href="/admin/dashboard/orders"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '10.5px',
            fontWeight: 600,
            color: '#4B5563',
            textDecoration: 'none',
          }}
        >
          <i className="fas fa-arrow-left"></i>
          <span>Back to All Orders</span>
        </Link>

        <div style={{ fontSize: '10px', color: '#6B7280' }}>
          Placed: <strong style={{ color: '#111827' }}>{formatIstFull(order.created_at)} IST</strong>
        </div>
      </div>

      {/* Main Header Card */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid rgba(197, 160, 89, 0.25)',
          padding: '18px',
          marginBottom: '16px',
          boxShadow: '0 4px 14px rgba(17, 24, 39, 0.04)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#B38728' }}>
            {order.payment_method === 'WHATSAPP_ORDER' ? 'WhatsApp Checkout Order' : 'Razorpay Online Checkout'}
          </div>
          <h1 style={{ margin: '4px 0 6px', fontFamily: 'var(--font-heading)', fontSize: '1.4rem', color: '#111827' }}>
            Order <code>{order.order_id}</code>
          </h1>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '10.5px', color: '#4B5563' }}>
            <span>
              Payment ID:{' '}
              <strong style={{ color: order.payment_id ? '#047857' : '#6B7280' }}>
                <code>{order.payment_id || 'N/A'}</code>
              </strong>
            </span>
            <span>•</span>
            <span>
              Payment Status:{' '}
              <strong style={{ color: order.payment_status === 'PAID' ? '#047857' : '#B45309' }}>
                {order.payment_status}
              </strong>
            </span>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '9.5px', color: '#6B7280', textTransform: 'uppercase', fontWeight: 700 }}>
            Total Amount
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#111827' }}>
            ₹{order.amount_in_inr.toLocaleString('en-IN')}
          </div>
          {(order.coupon_code || (order.sitewide_discount_in_inr && order.sitewide_discount_in_inr > 0)) && (
            <div style={{ fontSize: '10px', color: '#047857', fontWeight: 700, marginTop: '3px' }}>
              {order.coupon_code && (
                <span>
                  Coupon <code>{order.coupon_code}</code> (-₹
                  {(order.coupon_discount_in_inr || 0).toLocaleString('en-IN')})
                </span>
              )}
              {order.sitewide_discount_in_inr && order.sitewide_discount_in_inr > 0 ? (
                <span style={{ marginLeft: order.coupon_code ? '8px' : 0 }}>
                  Sitewide Saved: ₹{order.sitewide_discount_in_inr.toLocaleString('en-IN')}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* 2-Column Detail Grid */}
      <div className="checkout-layout-grid">
        {/* Left: Items & Fulfillment Management */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Ordered Items Table */}
          <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #ECE7E1', padding: '16px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Ordered Items
            </h2>

            {order.items && order.items.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {order.items.map((item, idx) => (
                  <div
                    key={`${item.code}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      paddingBottom: '10px',
                      borderBottom: '1px solid #F3F4F6',
                    }}
                  >
                    {item.image_url && (
                      <div style={{ position: 'relative', width: '48px', height: '62px', borderRadius: '6px', overflow: 'hidden', background: '#FAF8F5', flexShrink: 0 }}>
                        <Image src={item.image_url} alt={item.title} fill sizes="48px" style={{ objectFit: 'cover' }} />
                      </div>
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '11.5px', color: '#111827' }}>{item.title}</div>
                      <div style={{ fontSize: '10px', color: '#6B7280' }}>
                        Code: <strong>{item.code}</strong> • Qty: <strong>{item.quantity}</strong> × ₹{item.price.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '12px', color: '#111827' }}>
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '12px', borderRadius: '8px', background: '#FAF8F5', fontSize: '11.5px', color: '#1F2937' }}>
                <strong>Summary:</strong> {order.items_summary || 'No item breakdown stored.'}
              </div>
            )}
          </div>

          {/* Fulfillment & Courier AWB Update Card */}
          <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #ECE7E1', padding: '16px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Dispatch &amp; Courier Tracking (AWB)
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  Delivery Partner *
                </label>
                <select
                  value={deliveryPartner}
                  onChange={(e) => setDeliveryPartner(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '11px',
                    fontWeight: 600,
                    background: '#FFFFFF',
                  }}
                >
                  {INDIAN_COURIER_PARTNERS.map((partner) => (
                    <option key={partner.id} value={partner.name}>
                      {partner.name}
                    </option>
                  ))}
                  <option value="Speed Post / Other">Speed Post / Other</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  AWB Tracking Number *
                </label>
                <input
                  type="text"
                  value={awbNumber}
                  onChange={(e) => setAwbNumber(e.target.value)}
                  placeholder="Enter courier AWB / waybill no."
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  Order Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderFulfillmentStatus)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '11px',
                    fontWeight: 600,
                    background: '#FFFFFF',
                  }}
                >
                  <option value="NEW">NEW</option>
                  <option value="PROCESSING">PROCESSING (PACKING)</option>
                  <option value="SHIPPED">SHIPPED</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                  Internal Order Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional packing / dispatch notes..."
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '11px',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleMarkShipped}
                disabled={saving}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#047857',
                  color: '#FFFFFF',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <i className="fas fa-shipping-fast"></i>
                <span>{saving ? 'Updating...' : 'Shipped — Save AWB & Partner'}</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  color: '#111827',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                Save Status Only
              </button>

              {partnerInfo && (order.awb_number || awbNumber) && (
                <a
                  href={partnerInfo.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: '#1D4ED8',
                    textDecoration: 'underline',
                  }}
                >
                  Open {partnerInfo.name} Tracking Portal ↗
                </a>
              )}
            </div>

            {message && (
              <div style={{ marginTop: '10px', fontSize: '10.5px', fontWeight: 600, color: '#047857' }}>
                {message}
              </div>
            )}
          </div>
        </div>

        {/* Right: Customer Details & Shipping Address */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #ECE7E1', padding: '16px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Customer Contact
            </h2>

            <div style={{ fontSize: '11.5px', lineHeight: 1.75, color: '#374151' }}>
              <div>
                <strong>Full Name:</strong> {order.customer_name || 'Not Provided'}
              </div>
              <div>
                <strong>Contact Number:</strong>{' '}
                {order.customer_phone ? (
                  <a href={`tel:${order.customer_phone}`} style={{ color: '#1D4ED8', fontWeight: 700 }}>
                    {order.customer_phone}
                  </a>
                ) : (
                  'Not Provided'
                )}
              </div>
              <div>
                <strong>Email:</strong>{' '}
                {order.customer_email ? (
                  <a href={`mailto:${order.customer_email}`} style={{ color: '#1D4ED8' }}>
                    {order.customer_email}
                  </a>
                ) : (
                  'Not Provided'
                )}
              </div>
            </div>

            {whatsappTrackHref && (
              <a
                href={whatsappTrackHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginTop: '12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  color: '#047857',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <i className="fab fa-whatsapp" style={{ fontSize: '13px' }}></i>
                <span>Message Customer on WhatsApp</span>
              </a>
            )}
          </div>

          <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #ECE7E1', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#111827', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Shipping Address
              </h2>
              {fullAddress && (
                <button
                  type="button"
                  onClick={copyAddress}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '6px',
                    border: '1px solid #E5E7EB',
                    background: '#FAF8F5',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedAddr ? 'Copied!' : 'Copy'}
                </button>
              )}
            </div>

            <div style={{ fontSize: '11.5px', lineHeight: 1.7, color: '#374151' }}>
              <div><strong>Address:</strong> {order.shipping_address || '—'}</div>
              {order.shipping_landmark && <div><strong>Landmark:</strong> {order.shipping_landmark}</div>}
              <div><strong>City:</strong> {order.shipping_city || '—'}</div>
              <div><strong>State:</strong> {order.shipping_state || '—'}</div>
              <div><strong>PIN Code:</strong> {order.shipping_pincode || '—'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
