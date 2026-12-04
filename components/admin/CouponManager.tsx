'use client'

import { useState, type CSSProperties } from 'react'
import useSWR, { mutate } from 'swr'
import CouponCard from '@/components/admin/CouponCard'
import CouponForm from '@/components/admin/CouponForm'
import { couponToInput, getCouponStatus, requestJson } from '@/lib/coupons'
import type { Coupon, ProductCategory } from '@/lib/types'

const COUPONS_KEY = '/api/admin/coupons'
const CATEGORIES_KEY = '/api/categories'

const panelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid rgba(197, 160, 89, 0.25)',
  borderRadius: '16px',
  padding: '20px',
  boxShadow: '0 3px 12px rgba(17, 24, 39, 0.04)',
}

const headingStyle: CSSProperties = {
  fontFamily: 'var(--font-heading)',
  fontSize: '1.25rem',
  fontWeight: 700,
  color: '#111827',
  margin: 0,
}

const mutedStyle: CSSProperties = {
  fontSize: '0.8rem',
  color: '#4B5563',
  margin: '4px 0 0',
}

const statPillStyle: CSSProperties = {
  padding: '8px 14px',
  borderRadius: '999px',
  background: '#FAF8F5',
  border: '1px solid rgba(197, 160, 89, 0.25)',
  fontSize: '11px',
  fontWeight: 600,
  color: '#4B5563',
}

const primaryButtonStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  padding: '10px 18px',
  borderRadius: '999px',
  border: 'none',
  background: 'linear-gradient(135deg, #B38728 0%, #D4AF37 50%, #C59B27 100%)',
  color: '#FFFFFF',
  fontSize: '12px',
  fontWeight: 700,
  cursor: 'pointer',
  boxShadow: '0 3px 10px rgba(212, 175, 55, 0.35)',
}

const secondaryButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  background: '#FFFFFF',
  color: '#111827',
  border: '1px solid rgba(17, 24, 39, 0.15)',
  boxShadow: 'none',
}

const errorStyle: CSSProperties = {
  padding: '12px 14px',
  borderRadius: '10px',
  background: '#FEF2F2',
  border: '1px solid #FCA5A5',
  color: '#991B1B',
  fontSize: '12.5px',
  fontWeight: 600,
}

export default function CouponManager() {
  const { data, error, isLoading } = useSWR<{ coupons: Coupon[] }>(COUPONS_KEY, (url: string) =>
    requestJson<{ coupons: Coupon[] }>(url)
  )
  const { data: categoryData } = useSWR<ProductCategory[]>(CATEGORIES_KEY, (url: string) =>
    requestJson<ProductCategory[]>(url)
  )

  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null)
  const [busyCouponId, setBusyCouponId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const coupons = data?.coupons ?? []
  const activeCategories = (Array.isArray(categoryData) ? categoryData : [])
    .filter((category) => category.is_active)
    .map((category) => ({ slug: category.slug, name: category.name }))
  const liveCount = coupons.filter((coupon) => getCouponStatus(coupon) === 'active').length
  const totalRedemptions = coupons.reduce((sum, coupon) => sum + coupon.times_redeemed, 0)

  const openNewBuilder = () => {
    setActionError(null)
    setEditingCoupon(null)
    setBuilderOpen(true)
  }

  const openEditBuilder = (coupon: Coupon) => {
    setActionError(null)
    setEditingCoupon(coupon)
    setBuilderOpen(true)
  }

  const closeBuilder = () => {
    setBuilderOpen(false)
    setEditingCoupon(null)
  }

  const handleSaved = async () => {
    closeBuilder()
    await mutate(COUPONS_KEY)
  }

  const handleToggle = async (coupon: Coupon) => {
    setActionError(null)
    setBusyCouponId(coupon.id)
    try {
      await requestJson(`${COUPONS_KEY}/${coupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...couponToInput(coupon), is_active: !coupon.is_active }),
      })
      await mutate(COUPONS_KEY)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update this coupon.')
    } finally {
      setBusyCouponId(null)
    }
  }

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon ${coupon.code}? This cannot be undone.`)) return
    setActionError(null)
    setBusyCouponId(coupon.id)
    try {
      await requestJson(`${COUPONS_KEY}/${coupon.id}`, { method: 'DELETE' })
      await mutate(COUPONS_KEY)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete this coupon.')
    } finally {
      setBusyCouponId(null)
    }
  }

  return (
    <section aria-labelledby="coupon-manager-title" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <header style={{ ...panelStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h2 id="coupon-manager-title" style={headingStyle}>
            Coupon Maker &amp; Discount Codes
          </h2>
          <p style={mutedStyle}>
            Percentage or flat-rupee codes with minimum spend, category rules, usage limits, and quick-apply offers at checkout.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={statPillStyle}>
            Total: {coupons.length} &middot; Live: {liveCount} &middot; Redemptions: {totalRedemptions}
          </span>
          {builderOpen ? (
            <button type="button" onClick={closeBuilder} style={secondaryButtonStyle}>
              <i className="fas fa-times" aria-hidden="true" />
              <span>Close Builder</span>
            </button>
          ) : (
            <button type="button" onClick={openNewBuilder} style={primaryButtonStyle}>
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Create New Coupon</span>
            </button>
          )}
        </div>
      </header>

      {builderOpen && (
        <CouponForm
          key={editingCoupon?.id ?? 'new'}
          coupon={editingCoupon}
          categories={activeCategories}
          onSaved={handleSaved}
          onCancel={closeBuilder}
        />
      )}

      {actionError && (
        <div role="alert" style={errorStyle}>
          {actionError}
        </div>
      )}

      {error && (
        <div role="alert" style={errorStyle}>
          {error.message || 'Could not load coupons.'}
        </div>
      )}

      {isLoading && (
        <p style={{ ...mutedStyle, textAlign: 'center', padding: '32px 0' }}>Loading coupons...</p>
      )}

      {!isLoading && !error && coupons.length === 0 && (
        <div style={{ ...panelStyle, textAlign: 'center', padding: '40px 20px' }}>
          <p style={{ ...headingStyle, fontSize: '1.05rem' }}>No coupons yet</p>
          <p style={mutedStyle}>Create your first discount code to offer customers a saving at checkout.</p>
        </div>
      )}

      {coupons.length > 0 && (
        <ul
          aria-label="Discount coupons"
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '14px',
          }}
        >
          {coupons.map((coupon) => (
            <li key={coupon.id}>
              <CouponCard
                coupon={coupon}
                busy={busyCouponId === coupon.id}
                onEdit={openEditBuilder}
                onToggle={handleToggle}
                onDelete={handleDelete}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
