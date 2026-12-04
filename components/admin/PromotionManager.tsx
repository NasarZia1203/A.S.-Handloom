'use client'

import { useState, useEffect, useCallback } from 'react'
import type {
  ProductCategory,
  PromotionBanner,
  PromotionBannerTheme,
  SitewidePromotion,
} from '@/lib/types'
import { BANNER_THEME_STYLES, PROMOTION_SECTION_SLOTS } from '@/lib/promotions/pricing'
import { SinglePromoBannerCard } from '@/components/PromoBanner'
import ImageUploaderWithCropper from '@/components/admin/ImageUploaderWithCropper'
import Select from '@/components/ui/select'
import Checkbox from '@/components/ui/checkbox'
import DateTimePicker from '@/components/ui/datetime-picker'

const EMPTY_SITEWIDE: SitewidePromotion = {
  is_active: false,
  title: 'Festive Pit-Loom Sale',
  discount_percent: 15,
  applies_to: 'all',
  included_categories: [],
  exclude_on_sale_items: false,
  badge_label: 'FESTIVE 15% OFF',
  announcement_text: 'FESTIVE HANDLOOM SALE — FLAT 15% OFF SITEWIDE',
  starts_at: '',
  ends_at: '',
}

const createEmptyBanner = (count: number): PromotionBanner => ({
  id: `bnr_${Date.now()}`,
  title: '',
  subtitle: '',
  badge_text: 'SPECIAL OFFER',
  cta_label: 'Shop Collection',
  cta_href: '/products',
  coupon_code: '',
  image_url: '',
  theme: 'crimson',
  placement_section: 'top-strip',
  is_active: true,
  sort_order: count + 1,
  starts_at: '',
  ends_at: '',
})

const toLocalDatetimeInput = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function PromotionManager() {
  const [sitewide, setSitewide] = useState<SitewidePromotion>(EMPTY_SITEWIDE)
  const [banners, setBanners] = useState<PromotionBanner[]>([])
  const [freeShipThreshold, setFreeShipThreshold] = useState<number>(2999)
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null)
  const [persistenceHealth, setPersistenceHealth] = useState<{
    siteSettingsReady: boolean
    couponsReady: boolean
  } | null>(null)

  const [editingBanner, setEditingBanner] = useState<PromotionBanner | null>(null)
  const [showBannerForm, setShowBannerForm] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      setLoading(true)
      const [promoRes, catRes] = await Promise.all([
        fetch('/api/promotions?admin=true', { cache: 'no-store' }),
        fetch('/api/categories'),
      ])
      if (promoRes.ok) {
        const data = await promoRes.json()
        if (data.sitewide_promotion) {
          setSitewide({
            ...EMPTY_SITEWIDE,
            ...data.sitewide_promotion,
            starts_at: toLocalDatetimeInput(data.sitewide_promotion.starts_at),
            ends_at: toLocalDatetimeInput(data.sitewide_promotion.ends_at),
          })
        }
        if (Array.isArray(data.promotion_banners)) {
          setBanners(
            data.promotion_banners.map((b: PromotionBanner) => ({
              ...b,
              starts_at: toLocalDatetimeInput(b.starts_at),
              ends_at: toLocalDatetimeInput(b.ends_at),
            }))
          )
        }
        if (typeof data.free_shipping_threshold_in_inr === 'number') {
          setFreeShipThreshold(data.free_shipping_threshold_in_inr)
        }
        if (data.persistence_health) {
          setPersistenceHealth(data.persistence_health)
        }
      }
      if (catRes.ok) {
        const cData = await catRes.json()
        if (Array.isArray(cData)) setCategories(cData)
      }
    } catch (err) {
      console.error('Failed to load promotions:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const persistPromotions = async (
    nextSitewide: SitewidePromotion,
    nextBanners: PromotionBanner[],
    nextThreshold: number,
    successMsg: string
  ) => {
    setSaving(true)
    setMessage(null)
    try {
      const payload = {
        sitewide_promotion: {
          ...nextSitewide,
          starts_at: nextSitewide.starts_at ? new Date(nextSitewide.starts_at).toISOString() : '',
          ends_at: nextSitewide.ends_at ? new Date(nextSitewide.ends_at).toISOString() : '',
        },
        promotion_banners: nextBanners.map((b, i) => ({
          ...b,
          sort_order: i + 1,
          starts_at: b.starts_at ? new Date(b.starts_at).toISOString() : '',
          ends_at: b.ends_at ? new Date(b.ends_at).toISOString() : '',
        })),
        free_shipping_threshold_in_inr: nextThreshold,
      }

      const res = await fetch('/api/admin/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'warn', text: data.error || 'Failed to save promotions.' })
        return
      }
      if (data.supabaseWarning) {
        setMessage({
          type: 'warn',
          text: `${successMsg} (Saved locally; Supabase migration needed for cloud persistence: ${data.supabaseWarning})`,
        })
      } else {
        setMessage({ type: 'ok', text: successMsg })
      }
      setTimeout(() => setMessage(null), 5000)
    } catch {
      setMessage({ type: 'warn', text: 'Network error while saving promotions.' })
    } finally {
      setSaving(false)
    }
  }

  const toggleCategory = (slug: string) => {
    setSitewide((prev) => {
      const list = prev.included_categories || []
      const exists = list.includes(slug)
      return {
        ...prev,
        included_categories: exists ? list.filter((s) => s !== slug) : [...list, slug],
      }
    })
  }

  const handleSaveBannerForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingBanner || !editingBanner.title.trim()) {
      setMessage({ type: 'warn', text: 'Please enter a banner headline.' })
      return
    }

    const exists = banners.some((b) => b.id === editingBanner.id)
    const nextList = exists
      ? banners.map((b) => (b.id === editingBanner.id ? editingBanner : b))
      : [...banners, editingBanner]

    setBanners(nextList)
    setShowBannerForm(false)
    setEditingBanner(null)
    await persistPromotions(
      sitewide,
      nextList,
      freeShipThreshold,
      exists ? 'Promotional banner updated & published!' : 'New promotional banner placed on storefront!'
    )
  }

  const handleDeleteBanner = async (id: string) => {
    if (!confirm('Delete this promotional banner?')) return
    const nextList = banners.filter((b) => b.id !== id)
    setBanners(nextList)
    await persistPromotions(sitewide, nextList, freeShipThreshold, 'Promotional banner removed.')
  }

  const handleToggleBannerActive = async (id: string) => {
    const nextList = banners.map((b) => (b.id === id ? { ...b, is_active: !b.is_active } : b))
    setBanners(nextList)
    await persistPromotions(sitewide, nextList, freeShipThreshold, 'Banner visibility updated.')
  }

  const sampleRetail = 4000
  const sampleAfter = Math.round(
    sampleRetail * (1 - Math.min(90, Math.max(0, Number(sitewide.discount_percent || 0))) / 100)
  )

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: '#6B7280' }}>
        <i className="fas fa-spinner fa-spin" style={{ fontSize: '26px', color: '#D4AF37' }}></i>
        <div style={{ marginTop: '10px', fontSize: '13px' }}>Loading sitewide promotions &amp; banners...</div>
      </div>
    )
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '11px',
    fontWeight: 700,
    color: '#374151',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '5px',
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 11px',
    borderRadius: '8px',
    border: '1px solid #D1D5DB',
    fontSize: '13px',
    color: '#111827',
    background: '#FFFFFF',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {message && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: message.type === 'ok' ? '#ECFDF5' : '#FFFBEB',
            border: `1px solid ${message.type === 'ok' ? '#A7F3D0' : '#FCD34D'}`,
            color: message.type === 'ok' ? '#065F46' : '#92400E',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          <i className={`fas ${message.type === 'ok' ? 'fa-check-circle' : 'fa-exclamation-triangle'}`} style={{ marginRight: '8px' }}></i>
          {message.text}
        </div>
      )}

      {persistenceHealth && (!persistenceHealth.siteSettingsReady || !persistenceHealth.couponsReady) && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            color: '#1E3A8A',
            fontSize: '12px',
            lineHeight: 1.5,
          }}
        >
          <strong>Cloud Sync Tip:</strong> Run migration{' '}
          <code>supabase/migrations/20260313000000_create_promotions_coupons.sql</code> in your Supabase SQL Editor so sitewide sales, banners, and coupons persist across Vercel deployments.
        </div>
      )}

      {/* 1. SITEWIDE PERCENTAGE SALE CARD */}
      <div
        className="pastel-card"
        style={{
          background: '#FFFFFF',
          borderRadius: '16px',
          border: sitewide.is_active ? '1.5px solid #DC2626' : '1px solid rgba(197, 160, 89, 0.25)',
          padding: '22px',
          boxShadow: '0 4px 16px rgba(17, 24, 39, 0.04)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '1.25rem', color: '#111827' }}>
                Sitewide Percentage Sale
              </h2>
              <span
                style={{
                  padding: '3px 10px',
                  borderRadius: '999px',
                  fontSize: '10px',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  background: sitewide.is_active ? '#FEE2E2' : '#F3F4F6',
                  color: sitewide.is_active ? '#991B1B' : '#6B7280',
                }}
              >
                {sitewide.is_active ? `LIVE • ${sitewide.discount_percent}% OFF` : 'PAUSED'}
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#6B7280' }}>
              Automatically discounts prices across product cards, detail pages, cart, and Razorpay checkout.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSitewide((prev) => ({ ...prev, is_active: !prev.is_active }))}
            style={{
              padding: '9px 16px',
              borderRadius: '999px',
              border: 'none',
              background: sitewide.is_active ? '#DC2626' : '#111827',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {sitewide.is_active ? 'Turn Sitewide Sale OFF' : 'Enable Sitewide Sale'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '14px' }}>
          <div>
            <label style={labelStyle}>Promotion Name</label>
            <input
              type="text"
              style={inputStyle}
              value={sitewide.title}
              onChange={(e) => setSitewide((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Festive Pit-Loom Sale"
            />
          </div>

          <div>
            <label style={labelStyle}>Discount Percentage (%)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input
                type="number"
                min={1}
                max={90}
                style={inputStyle}
                value={sitewide.discount_percent}
                onChange={(e) =>
                  setSitewide((prev) => ({
                    ...prev,
                    discount_percent: Math.min(90, Math.max(0, Number(e.target.value || 0))),
                  }))
                }
              />
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#047857', whiteSpace: 'nowrap' }}>
                ₹{sampleRetail.toLocaleString('en-IN')} → ₹{sampleAfter.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div>
            <label style={labelStyle}>Product Badge Label</label>
            <input
              type="text"
              style={inputStyle}
              value={sitewide.badge_label || ''}
              onChange={(e) => setSitewide((prev) => ({ ...prev, badge_label: e.target.value }))}
              placeholder={`e.g. FESTIVE ${sitewide.discount_percent}% OFF`}
            />
          </div>

          <div>
            <label style={labelStyle}>Free Tracked Shipping Above (₹)</label>
            <input
              type="number"
              min={0}
              style={inputStyle}
              value={freeShipThreshold}
              onChange={(e) => setFreeShipThreshold(Math.max(0, Number(e.target.value || 0)))}
              placeholder="0 to hide cart bar"
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '14px' }}>
          <div>
            <label style={labelStyle}>Top Navbar Announcement Strip Text</label>
            <input
              type="text"
              style={inputStyle}
              value={sitewide.announcement_text || ''}
              onChange={(e) => setSitewide((prev) => ({ ...prev, announcement_text: e.target.value }))}
              placeholder="e.g. FESTIVE HANDLOOM SALE — FLAT 15% OFF SITEWIDE"
            />
          </div>

          <div>
            <label style={labelStyle}>Starts At (Optional Schedule)</label>
            <DateTimePicker
              aria-label="Sitewide sale starts at"
              value={sitewide.starts_at || ''}
              onChange={(val) => setSitewide((prev) => ({ ...prev, starts_at: val }))}
              placeholder="Start date & time..."
            />
          </div>

          <div>
            <label style={labelStyle}>Ends At (Enables Live Countdown)</label>
            <DateTimePicker
              aria-label="Sitewide sale ends at"
              value={sitewide.ends_at || ''}
              onChange={(val) => setSitewide((prev) => ({ ...prev, ends_at: val }))}
              placeholder="End date & time..."
            />
          </div>
        </div>

        {/* Scope & Exclusion Options */}
        <div style={{ padding: '14px', background: '#FAF8F5', borderRadius: '10px', border: '1px solid #ECE7E1', marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center', marginBottom: sitewide.applies_to === 'categories' ? '12px' : 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12.5px', fontWeight: 600 }}>
              <span>Apply To:</span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={sitewide.applies_to === 'all'}
                  onChange={() => setSitewide((prev) => ({ ...prev, applies_to: 'all' }))}
                />
                All Catalog Categories
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={sitewide.applies_to === 'categories'}
                  onChange={() => setSitewide((prev) => ({ ...prev, applies_to: 'categories' }))}
                />
                Specific Categories Only
              </label>
            </div>

            <Checkbox
              checked={Boolean(sitewide.exclude_on_sale_items)}
              onToggle={() =>
                setSitewide((prev) => ({
                  ...prev,
                  exclude_on_sale_items: !prev.exclude_on_sale_items,
                }))
              }
            >
              Do not stack onto items already marked On Sale / Clearance
            </Checkbox>
          </div>

          {sitewide.applies_to === 'categories' && categories.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {categories.map((cat) => {
                const selected = (sitewide.included_categories || []).includes(cat.slug)
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => toggleCategory(cat.slug)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: selected ? '1px solid #B38728' : '1px solid #D1D5DB',
                      background: selected ? '#FFF9E6' : '#FFFFFF',
                      color: selected ? '#92400E' : '#4B5563',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {selected ? '✓ ' : ''}
                    {cat.name}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persistPromotions(
                sitewide,
                banners,
                freeShipThreshold,
                'Sitewide promotion & shipping settings saved!'
              )
            }
            className="btn-pastel-primary"
            style={{ padding: '10px 22px', fontSize: '12px' }}
          >
            <i className={`fas ${saving ? 'fa-spinner fa-spin' : 'fa-save'}`}></i>
            <span>{saving ? 'Saving...' : 'Save Sitewide Sale Settings'}</span>
          </button>
        </div>
      </div>

      {/* 2. PROMOTIONAL BANNERS BY SECTION PLACEMENT */}
      <div
        className="pastel-card"
        style={{
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid rgba(197, 160, 89, 0.25)',
          padding: '22px',
          boxShadow: '0 4px 16px rgba(17, 24, 39, 0.04)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '1.25rem', color: '#111827' }}>
              Section Promotional Banners
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#6B7280' }}>
              Create promotional banners, attach optional coupons or countdown timers, and choose the exact storefront section where each banner appears.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBanner(createEmptyBanner(banners.length))
              setShowBannerForm(true)
            }}
            className="btn-pastel-primary"
            style={{ padding: '9px 16px', fontSize: '11.5px' }}
          >
            <i className="fas fa-plus"></i>
            <span>Add Promotional Banner</span>
          </button>
        </div>

        {/* Add / Edit Banner Form */}
        {showBannerForm && editingBanner && (
          <form
            onSubmit={handleSaveBannerForm}
            style={{
              padding: '18px',
              background: '#FAF8F5',
              borderRadius: '12px',
              border: '1px solid #E5D7C3',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <strong style={{ fontSize: '13.5px', color: '#111827' }}>
                {banners.some((b) => b.id === editingBanner.id)
                  ? 'Edit Promotional Banner'
                  : 'Create New Promotional Banner'}
              </strong>
              <button
                type="button"
                onClick={() => {
                  setShowBannerForm(false)
                  setEditingBanner(null)
                }}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #D1D5DB',
                  borderRadius: '6px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={labelStyle}>Target Section Placement *</label>
                <Select
                  fullWidth
                  aria-label="Target Section Placement"
                  value={editingBanner.placement_section}
                  onChange={(val) =>
                    setEditingBanner({ ...editingBanner, placement_section: val })
                  }
                  options={PROMOTION_SECTION_SLOTS.map((slot) => ({
                    value: slot.value,
                    label: slot.label,
                  }))}
                />
              </div>

              <div>
                <label style={labelStyle}>Banner Headline *</label>
                <input
                  type="text"
                  required
                  style={inputStyle}
                  value={editingBanner.title}
                  onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                  placeholder="e.g. Festive Saree Extravaganza — Flat 15% Off"
                />
              </div>

              <div>
                <label style={labelStyle}>Top Badge Pill</label>
                <input
                  type="text"
                  style={inputStyle}
                  value={editingBanner.badge_text || ''}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, badge_text: e.target.value })
                  }
                  placeholder="e.g. LIMITED TIME OFFER"
                />
              </div>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={labelStyle}>Subtitle / Supporting Text</label>
              <input
                type="text"
                style={inputStyle}
                value={editingBanner.subtitle || ''}
                onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
                placeholder="e.g. Extra 10% off pure Bhagalpuri linen sarees & festive weaves above ₹3,000."
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={labelStyle}>CTA Button Label</label>
                <input
                  type="text"
                  style={inputStyle}
                  value={editingBanner.cta_label || ''}
                  onChange={(e) =>
                    setEditingBanner({ ...editingBanner, cta_label: e.target.value })
                  }
                  placeholder="e.g. Shop Sarees"
                />
              </div>

              <div>
                <label style={labelStyle}>CTA Destination Link</label>
                <input
                  type="text"
                  style={inputStyle}
                  value={editingBanner.cta_href || ''}
                  onChange={(e) => setEditingBanner({ ...editingBanner, cta_href: e.target.value })}
                  placeholder="/products?category=saree"
                />
              </div>

              <div>
                <label style={labelStyle}>Linked Coupon Code (Click-to-Copy)</label>
                <input
                  type="text"
                  style={{ ...inputStyle, textTransform: 'uppercase', fontWeight: 700 }}
                  value={editingBanner.coupon_code || ''}
                  onChange={(e) =>
                    setEditingBanner({
                      ...editingBanner,
                      coupon_code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="e.g. SILK15"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div>
                <label style={labelStyle}>Banner Color Theme</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {(Object.keys(BANNER_THEME_STYLES) as PromotionBannerTheme[]).map((themeKey) => (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => setEditingBanner({ ...editingBanner, theme: themeKey })}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border:
                          editingBanner.theme === themeKey
                            ? '2px solid #111827'
                            : '1px solid #D1D5DB',
                        background: BANNER_THEME_STYLES[themeKey].bg,
                        color: BANNER_THEME_STYLES[themeKey].text,
                        fontSize: '10.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {BANNER_THEME_STYLES[themeKey].name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={labelStyle}>Starts At (Optional)</label>
                <DateTimePicker
                  aria-label="Banner starts at"
                  value={editingBanner.starts_at || ''}
                  onChange={(val) =>
                    setEditingBanner({ ...editingBanner, starts_at: val })
                  }
                  placeholder="Start date & time..."
                />
              </div>

              <div>
                <label style={labelStyle}>Ends At (Shows Live Countdown)</label>
                <DateTimePicker
                  aria-label="Banner ends at"
                  value={editingBanner.ends_at || ''}
                  onChange={(val) =>
                    setEditingBanner({ ...editingBanner, ends_at: val })
                  }
                  placeholder="End date & time..."
                />
              </div>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <ImageUploaderWithCropper
                label="Optional Editorial Banner Image"
                description="Upload an optional promotional photo to show inside this storefront banner."
                value={editingBanner.image_url || ''}
                onChange={(url) => setEditingBanner({ ...editingBanner, image_url: url })}
                initialAspectRatio="4:3"
                enableCircleMask={false}
                uploadFolder="ashandloom/banners"
              />
            </div>

            {/* Live Banner Preview */}
            {editingBanner.title.trim() && (
              <div style={{ marginBottom: '14px' }}>
                <div style={labelStyle}>Live Storefront Preview</div>
                <SinglePromoBannerCard banner={editingBanner} compact />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="submit" disabled={saving} className="btn-pastel-primary" style={{ padding: '9px 18px', fontSize: '11.5px' }}>
                <i className="fas fa-check"></i>
                <span>{saving ? 'Saving...' : 'Save & Publish Banner'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Placed Banners List */}
        {banners.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 20px', background: '#FAF8F5', borderRadius: '10px', color: '#6B7280', fontSize: '13px' }}>
            No promotional banners placed yet. Click <strong>Add Promotional Banner</strong> to highlight sales in any storefront section.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {banners.map((banner) => {
              const slotMeta = PROMOTION_SECTION_SLOTS.find(
                (s) => s.value === banner.placement_section
              )
              return (
                <div
                  key={banner.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '10px',
                    border: '1px solid #ECE7E1',
                    background: banner.is_active ? '#FFFFFF' : '#F9FAFB',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div style={{ minWidth: '240px', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <span
                        style={{
                          background: '#FFF9E6',
                          border: '1px solid #FDE68A',
                          color: '#92400E',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '10px',
                          fontWeight: 700,
                        }}
                      >
                        Slot: {slotMeta?.label || banner.placement_section}
                      </span>
                      {banner.coupon_code && (
                        <span
                          style={{
                            background: '#EFF6FF',
                            color: '#1E40AF',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '10px',
                            fontWeight: 700,
                          }}
                        >
                          Code: {banner.coupon_code}
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: banner.is_active ? '#047857' : '#6B7280',
                        }}
                      >
                        • {banner.is_active ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: '#111827' }}>{banner.title}</div>
                    {banner.subtitle && (
                      <div style={{ fontSize: '12px', color: '#6B7280', marginTop: '2px' }}>
                        {banner.subtitle}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleBannerActive(banner.id)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '6px',
                        border: '1px solid #D1D5DB',
                        background: '#FFFFFF',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {banner.is_active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBanner(banner)
                        setShowBannerForm(true)
                      }}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '6px',
                        border: '1px solid #D1D5DB',
                        background: '#FFFFFF',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBanner(banner.id)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '6px',
                        border: '1px solid #FECACA',
                        background: '#FEF2F2',
                        color: '#991B1B',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
