'use client'

import type { CSSProperties } from 'react'
import Switch from '@/components/ui/switch'
import { COUPON_STATUS_META, describeCouponValue, formatRupees, getCouponStatus } from '@/lib/coupons'
import type { Coupon } from '@/lib/types'

interface CouponCardProps {
  coupon: Coupon
  busy: boolean
  onEdit: (coupon: Coupon) => void
  onToggle: (coupon: Coupon) => void
  onDelete: (coupon: Coupon) => void
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

function describeScope(coupon: Coupon): string {
  if (coupon.applies_to === 'category' && coupon.category_slug) {
    return `Category: ${coupon.category_slug.replace(/-/g, ' ')}`
  }
  return 'All products'
}

function describeWindow(coupon: Coupon): string {
  if (!coupon.starts_at && !coupon.expires_at) return 'Always on'
  const start = coupon.starts_at ? formatDate(coupon.starts_at) : 'Now'
  const end = coupon.expires_at ? formatDate(coupon.expires_at) : 'No end date'
  return `${start} to ${end}`
}

function describeUsage(coupon: Coupon): string {
  return coupon.usage_limit
    ? `${coupon.times_redeemed} of ${coupon.usage_limit} used`
    : `${coupon.times_redeemed} used`
}

const metaRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: '12px',
  fontSize: '12px',
  color: '#4B5563',
}

const iconButtonStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '7px 12px',
  borderRadius: '999px',
  border: '1px solid rgba(17, 24, 39, 0.15)',
  background: '#FFFFFF',
  color: '#111827',
  fontSize: '11.5px',
  fontWeight: 700,
  cursor: 'pointer',
}

export default function CouponCard({ coupon, busy, onEdit, onToggle, onDelete }: CouponCardProps) {
  const status = getCouponStatus(coupon)
  const statusMeta = COUPON_STATUS_META[status]
  const cap =
    coupon.discount_type === 'percentage' && coupon.max_discount_cap
      ? ` (up to ${formatRupees(coupon.max_discount_cap)})`
      : ''

  return (
    <article
      aria-labelledby={`coupon-${coupon.id}-code`}
      style={{
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '18px',
        borderRadius: '14px',
        background: '#FFFFFF',
        border: '1px solid rgba(197, 160, 89, 0.25)',
        boxShadow: '0 3px 12px rgba(17, 24, 39, 0.04)',
        opacity: busy ? 0.6 : 1,
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
        <div style={{ minWidth: 0 }}>
          <h3
            id={`coupon-${coupon.id}-code`}
            style={{
              margin: 0,
              display: 'inline-block',
              padding: '4px 9px',
              borderRadius: '6px',
              border: '1px solid #111827',
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#111827',
            }}
          >
            {coupon.code}
          </h3>
          {coupon.title && (
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#374151', fontWeight: 600 }}>{coupon.title}</p>
          )}
        </div>
        <span
          style={{
            flexShrink: 0,
            padding: '4px 10px',
            borderRadius: '999px',
            background: statusMeta.background,
            color: statusMeta.color,
            fontSize: '10.5px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          {statusMeta.label}
        </span>
      </header>

      <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.4rem', fontWeight: 700, color: '#111827' }}>
        {describeCouponValue(coupon)}
        {cap && <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#6B7280' }}>{cap}</span>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={metaRowStyle}>
          <span>Minimum</span>
          <span style={{ fontWeight: 600, color: '#111827' }}>
            {coupon.min_order_subtotal > 0 ? formatRupees(coupon.min_order_subtotal) : 'None'}
          </span>
        </div>
        <div style={metaRowStyle}>
          <span>Applies to</span>
          <span style={{ fontWeight: 600, color: '#111827', textAlign: 'right' }}>{describeScope(coupon)}</span>
        </div>
        <div style={metaRowStyle}>
          <span>Usage</span>
          <span style={{ fontWeight: 600, color: '#111827' }}>{describeUsage(coupon)}</span>
        </div>
        <div style={metaRowStyle}>
          <span>Validity</span>
          <span style={{ fontWeight: 600, color: '#111827', textAlign: 'right' }}>{describeWindow(coupon)}</span>
        </div>
        {coupon.show_as_chip && (
          <div style={{ alignSelf: 'flex-start', marginTop: '4px', padding: '3px 9px', borderRadius: '999px', background: '#FAF8F5', border: '1px solid rgba(197, 160, 89, 0.35)', fontSize: '10.5px', fontWeight: 700, color: '#8A6A1F' }}>
            Quick-apply chip
          </div>
        )}
      </div>

      <footer
        style={{
          marginTop: 'auto',
          paddingTop: '14px',
          borderTop: '1px solid #F1EDE7',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
          <Switch
            label={`${coupon.is_active ? 'Pause' : 'Activate'} coupon ${coupon.code}`}
            checked={coupon.is_active}
            disabled={busy}
            onToggle={() => onToggle(coupon)}
          />
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#374151' }}>
            {coupon.is_active ? 'Active' : 'Paused'}
          </span>
        </div>
        <div style={{ display: 'inline-flex', gap: '8px' }}>
          <button type="button" aria-label={`Edit coupon ${coupon.code}`} onClick={() => onEdit(coupon)} disabled={busy} style={iconButtonStyle}>
            <i className="fas fa-pen" aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            aria-label={`Delete coupon ${coupon.code}`}
            onClick={() => onDelete(coupon)}
            disabled={busy}
            style={{ ...iconButtonStyle, color: '#B91C1C', borderColor: 'rgba(185, 28, 28, 0.25)' }}
          >
            <i className="fas fa-trash" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      </footer>
    </article>
  )
}
