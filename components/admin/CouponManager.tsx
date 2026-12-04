'use client'

import { useState, useEffect, useCallback } from 'react'
import type { CouponDiscountType, CouponRecord, ProductCategory } from '@/lib/types'
import { isScheduleActive } from '@/lib/promotions/pricing'

interface CouponDraft {
  id?: string
  code: string
  title: string
  description: string
  discount_type: CouponDiscountType
  discount_value: number
  max_discount_in_inr: string
  min_order_in_inr: string
  applies_to: 'all' | 'category'
  category_slug: string
  usage_limit: string
  starts_at: string
  expires_at: string
  is_active: boolean
  show_on_storefront: boolean
}

const createEmptyDraft = (): CouponDraft => ({
  code: '',
  title: '',
  description: '',
  discount_type: 'PERCENTAGE',
  discount_value: 15,
  max_discount_in_inr: '',
  min_order_in_inr: '',
  applies_to: 'all',
  category_slug: 'saree',
  usage_limit: '',
  starts_at: '',
  expires_at: '',
  is_active: true,
  show_on_storefront: true,
})

const toLocalDatetimeInput = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function CouponManager() {
  const [coupons, setCoupons] = useState<CouponRecord[]>([])
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [draft, setDraft] = useState<CouponDraft>(createEmptyDraft)
  const [message, setMessage] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadCoupons = useCallback(async () => {
    try {
      setLoading(true)
      const [cRes, catRes] = await Promise.all([
        fetch('/api/admin/coupons', { cache: 'no-store' }),
        fetch('/api/categories'),
      ])
      if (cRes.ok) {
        const data = await cRes.json()
        setCoupons(Array.isArray(data.coupons) ? data.coupons : [])
      }
      if (catRes.ok) {
        const catData = await catRes.json()
        if (Array.isArray(catData)) setCategories(catData)
      }
    } catch (err) {
      console.error('Failed to load coupons:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCoupons()
  }, [loadCoupons])

  const generateCode = () => {
    const prefixes = ['ASH', 'LOOM', 'SILK', 'LINEN', 'FESTIVE']
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)]
    const suffix = Math.floor(10 + Math.random() * 89)
    setDraft((prev) => ({
      ...prev,
      code: `${prefix}${prev.discount_value || suffix}`,
    }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.code.trim()) {
      setMessage({ type: 'warn', text: 'Please enter or generate a coupon code.' })
      return
    }

    setSaving(true)
    setMessage(null)
    try {
      const payload = {
        ...(draft.id ? { id: draft.id } : {}),
        code: draft.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').trim(),
        title: draft.title.trim() || draft.code.toUpperCase().trim(),
        description: draft.description.trim() || undefined,
        discount_type: draft.discount_type,
        discount_value: Number(draft.discount_value || 0),
        max_discount_in_inr: draft.max_discount_in_inr
          ? Number(draft.max_discount_in_inr)
          : undefined,
        min_order_in_inr: draft.min_order_in_inr ? Number(draft.min_order_in_inr) : undefined,
        applies_to: draft.applies_to,
        category_slug: draft.applies_to === 'category' ? draft.category_slug : undefined,
        usage_limit: draft.usage_limit ? Number(draft.usage_limit) : undefined,
        starts_at: draft.starts_at ? new Date(draft.starts_at).toISOString() : undefined,
        expires_at: draft.expires_at ? new Date(draft.expires_at).toISOString() : undefined,
        is_active: draft.is_active,
        show_on_storefront: draft.show_on_storefront,
      }

      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'warn', text: data.error || 'Could not save coupon.' })
        return
      }
      setMessage({
        type: data.supabaseWarning ? 'warn' : 'ok',
        text: data.supabaseWarning
          ? `Coupon ${data.coupon.code} saved locally (Supabase migration needed: ${data.supabaseWarning}).`
          : `Coupon ${data.coupon.code} saved & ready for checkout!`,
      })
      setShowForm(false)
      setDraft(createEmptyDraft())
      await loadCoupons()
      setTimeout(() => setMessage(null), 5000)
    } catch {
      setMessage({ type: 'warn', text: 'Failed to save coupon.' })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (coupon: CouponRecord) => {
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !coupon.is_active }),
      })
      if (res.ok) await loadCoupons()
    } catch {}
  }

  const handleDelete = async (coupon: CouponRecord) => {
    if (!confirm(`Delete coupon ${coupon.code}?`)) return
    try {
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'DELETE',
      })
      if (res.ok) await loadCoupons()
    } catch {}
  }

  const startEdit = (c: CouponRecord) => {
    setDraft({
      id: c.id,
      code: c.code,
      title: c.title || '',
      description: c.description || '',
      discount_type: c.discount_type,
      discount_value: c.discount_value,
      max_discount_in_inr: c.max_discount_in_inr ? String(c.max_discount_in_inr) : '',
      min_order_in_inr: c.min_order_in_inr ? String(c.min_order_in_inr) : '',
      applies_to: c.applies_to,
      category_slug: c.category_slug || 'saree',
      usage_limit: c.usage_limit ? String(c.usage_limit) : '',
      starts_at: toLocalDatetimeInput(c.starts_at),
      expires_at: toLocalDatetimeInput(c.expires_at),
      is_active: c.is_active,
      show_on_storefront: c.show_on_storefront !== false,
    })
    setShowForm(true)
  }

  const getCouponStatus = (c: CouponRecord): { label: string; bg: string; color: string } => {
    if (!c.is_active) return { label: 'Paused', bg: '#F3F4F6', color: '#4B5563' }
    if (c.usage_limit && c.usage_limit > 0 && c.used_count >= c.usage_limit) {
      return { label: 'Limit Reached', bg: '#FEF3C7', color: '#92400E' }
    }
    const now = Date.now()
    if (c.starts_at && Date.parse(c.starts_at) > now) {
      return { label: 'Scheduled', bg: '#EFF6FF', color: '#1E40AF' }
    }
    if (!isScheduleActive(c.starts_at, c.expires_at, now)) {
      return { label: 'Expired', bg: '#FEE2E2', color: '#991B1B' }
    }
    return { label: 'Active', bg: '#ECFDF5', color: '#047857' }
  }

  const activeCount = coupons.filter((c) => getCouponStatus(c).label === 'Active').length
  const totalUses = coupons.reduce((sum, c) => sum + Number(c.used_count || 0), 0)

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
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
          {message.text}
        </div>
      )}

      {/* Metrics & Header */}
      <div
        className="pastel-card"
        style={{
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid rgba(197, 160, 89, 0.25)',
          padding: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '1.25rem', color: '#111827' }}>
            Coupon Maker &amp; Discount Codes
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#6B7280' }}>
            Create percentage or flat-rupee coupons with minimum spend, category rules, max cap, usage limits, and checkout visibility.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ padding: '6px 12px', borderRadius: '8px', background: '#FAF8F5', border: '1px solid #ECE7E1', fontSize: '11.5px', fontWeight: 700 }}>
            Total: {coupons.length} • Active: {activeCount} • Redemptions: {totalUses}
          </div>

          <button
            type="button"
            onClick={() => {
              setDraft(createEmptyDraft())
              setShowForm((prev) => !prev)
            }}
            className="btn-pastel-primary"
            style={{ padding: '9px 16px', fontSize: '11.5px' }}
          >
            <i className={`fas ${showForm ? 'fa-times' : 'fa-plus'}`}></i>
            <span>{showForm ? 'Close Builder' : 'Create New Coupon'}</span>
          </button>
        </div>
      </div>

      {/* Create / Edit Coupon Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          style={{
            background: '#FFFFFF',
            borderRadius: '16px',
            border: '1.5px solid #D4AF37',
            padding: '22px',
            boxShadow: '0 8px 24px rgba(17, 24, 39, 0.06)',
          }}
        >
          <h3 style={{ margin: '0 0 16px', fontSize: '14px', fontWeight: 700, color: '#111827' }}>
            {draft.id ? `Edit Coupon: ${draft.code}` : 'Create Discount Coupon'}
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={labelStyle}>Coupon Code *</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  required
                  style={{ ...inputStyle, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.06em' }}
                  value={draft.code}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                    })
                  }
                  placeholder="e.g. SILK15"
                />
                <button
                  type="button"
                  onClick={generateCode}
                  title="Auto-generate code"
                  style={{
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    background: '#FAF8F5',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Auto
                </button>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Offer Title</label>
              <input
                type="text"
                style={inputStyle}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g. Festive Linen Offer"
              />
            </div>

            <div>
              <label style={labelStyle}>Discount Type</label>
              <select
                style={inputStyle}
                value={draft.discount_type}
                onChange={(e) =>
                  setDraft({ ...draft, discount_type: e.target.value as CouponDiscountType })
                }
              >
                <option value="PERCENTAGE">Percentage (% OFF)</option>
                <option value="FIXED_INR">Flat Rupee Discount (₹ OFF)</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>
                {draft.discount_type === 'PERCENTAGE' ? 'Discount % *' : 'Discount Amount (₹) *'}
              </label>
              <input
                type="number"
                min={1}
                max={draft.discount_type === 'PERCENTAGE' ? 95 : 100000}
                required
                style={inputStyle}
                value={draft.discount_value}
                onChange={(e) =>
                  setDraft({ ...draft, discount_value: Number(e.target.value || 0) })
                }
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            {draft.discount_type === 'PERCENTAGE' && (
              <div>
                <label style={labelStyle}>Max Discount Cap (₹ Optional)</label>
                <input
                  type="number"
                  min={0}
                  style={inputStyle}
                  value={draft.max_discount_in_inr}
                  onChange={(e) => setDraft({ ...draft, max_discount_in_inr: e.target.value })}
                  placeholder="e.g. 1000"
                />
              </div>
            )}

            <div>
              <label style={labelStyle}>Minimum Order Subtotal (₹)</label>
              <input
                type="number"
                min={0}
                style={inputStyle}
                value={draft.min_order_in_inr}
                onChange={(e) => setDraft({ ...draft, min_order_in_inr: e.target.value })}
                placeholder="e.g. 2000 (blank = none)"
              />
            </div>

            <div>
              <label style={labelStyle}>Applies To</label>
              <select
                style={inputStyle}
                value={draft.applies_to}
                onChange={(e) =>
                  setDraft({ ...draft, applies_to: e.target.value as 'all' | 'category' })
                }
              >
                <option value="all">All Products</option>
                <option value="category">Specific Category Only</option>
              </select>
            </div>

            {draft.applies_to === 'category' && (
              <div>
                <label style={labelStyle}>Target Category</label>
                <select
                  style={inputStyle}
                  value={draft.category_slug}
                  onChange={(e) => setDraft({ ...draft, category_slug: e.target.value })}
                >
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label style={labelStyle}>Total Usage Limit</label>
              <input
                type="number"
                min={0}
                style={inputStyle}
                value={draft.usage_limit}
                onChange={(e) => setDraft({ ...draft, usage_limit: e.target.value })}
                placeholder="Blank = unlimited"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={labelStyle}>Starts At (Optional)</label>
              <input
                type="datetime-local"
                style={inputStyle}
                value={draft.starts_at}
                onChange={(e) => setDraft({ ...draft, starts_at: e.target.value })}
              />
            </div>

            <div>
              <label style={labelStyle}>Expires At (Optional)</label>
              <input
                type="datetime-local"
                style={inputStyle}
                value={draft.expires_at}
                onChange={(e) => setDraft({ ...draft, expires_at: e.target.value })}
              />
            </div>

            <div>
              <label style={labelStyle}>Short Customer Description</label>
              <input
                type="text"
                style={inputStyle}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="e.g. Valid on silk & linen orders above ₹2,000"
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
              />
              Coupon Active
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={draft.show_on_storefront}
                onChange={(e) => setDraft({ ...draft, show_on_storefront: e.target.checked })}
              />
              Show as quick-apply offer chip in Cart &amp; Checkout
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setDraft(createEmptyDraft())
              }}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-pastel-primary"
              style={{ padding: '9px 20px', fontSize: '12px' }}
            >
              <i className={`fas ${saving ? 'fa-spinner fa-spin' : 'fa-check'}`}></i>
              <span>{saving ? 'Saving...' : draft.id ? 'Update Coupon' : 'Create Coupon'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Coupons List */}
      <div
        className="pastel-card"
        style={{
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid rgba(197, 160, 89, 0.25)',
          padding: '20px',
          overflowX: 'auto',
        }}
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6B7280', fontSize: '13px' }}>
            Loading coupons...
          </div>
        ) : coupons.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 20px', color: '#6B7280', fontSize: '13px' }}>
            No coupons created yet. Click <strong>Create New Coupon</strong> to launch your first discount code.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ECE7E1', textAlign: 'left', color: '#6B7280', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ padding: '10px 8px' }}>Code &amp; Title</th>
                <th style={{ padding: '10px 8px' }}>Offer</th>
                <th style={{ padding: '10px 8px' }}>Rules</th>
                <th style={{ padding: '10px 8px' }}>Usage</th>
                <th style={{ padding: '10px 8px' }}>Status</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const status = getCouponStatus(c)
                return (
                  <tr key={c.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '12px 8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <code
                          style={{
                            background: '#FFF9E6',
                            border: '1px dashed #D4AF37',
                            color: '#78350F',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontWeight: 800,
                            fontSize: '12px',
                          }}
                        >
                          {c.code}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(c.code)
                              setCopiedId(c.id)
                              setTimeout(() => setCopiedId(null), 1500)
                            } catch {}
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#6B7280',
                            cursor: 'pointer',
                            fontSize: '11px',
                          }}
                          title="Copy coupon code"
                        >
                          <i className={copiedId === c.id ? 'fas fa-check' : 'fas fa-copy'}></i>
                        </button>
                      </div>
                      <div style={{ fontWeight: 600, color: '#111827', marginTop: '3px' }}>{c.title}</div>
                    </td>

                    <td style={{ padding: '12px 8px', fontWeight: 700, color: '#991B1B' }}>
                      {c.discount_type === 'PERCENTAGE'
                        ? `${c.discount_value}% OFF`
                        : `₹${c.discount_value.toLocaleString('en-IN')} OFF`}
                      {c.max_discount_in_inr ? (
                        <div style={{ fontSize: '11px', color: '#6B7280', fontWeight: 500 }}>
                          Cap: ₹{c.max_discount_in_inr.toLocaleString('en-IN')}
                        </div>
                      ) : null}
                    </td>

                    <td style={{ padding: '12px 8px', color: '#4B5563', fontSize: '11.5px' }}>
                      <div>
                        Min Order:{' '}
                        <strong>
                          {c.min_order_in_inr
                            ? `₹${c.min_order_in_inr.toLocaleString('en-IN')}`
                            : 'None'}
                        </strong>
                      </div>
                      <div>
                        Scope:{' '}
                        <strong>
                          {c.applies_to === 'category' && c.category_slug
                            ? c.category_slug
                            : 'All products'}
                        </strong>
                      </div>
                    </td>

                    <td style={{ padding: '12px 8px', fontWeight: 700, color: '#111827' }}>
                      {c.used_count || 0} / {c.usage_limit ? c.usage_limit : '∞'}
                    </td>

                    <td style={{ padding: '12px 8px' }}>
                      <span
                        style={{
                          background: status.bg,
                          color: status.color,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '10.5px',
                          fontWeight: 700,
                        }}
                      >
                        {status.label}
                      </span>
                    </td>

                    <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(c)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: '6px',
                            border: '1px solid #D1D5DB',
                            background: '#FFFFFF',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {c.is_active ? 'Pause' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          style={{
                            padding: '5px 9px',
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
                          onClick={() => handleDelete(c)}
                          style={{
                            padding: '5px 9px',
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
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
