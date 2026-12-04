'use client'

import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import Checkbox from '@/components/ui/checkbox'
import Select from '@/components/ui/select'
import Switch from '@/components/ui/switch'
import {
  calculateCouponDiscount,
  describeCouponValue,
  EMPTY_COUPON_INPUT,
  formatRupees,
  fromDateTimeInputValue,
  generateCouponCode,
  requestJson,
  toDateTimeInputValue,
} from '@/lib/coupons'
import type { Coupon, CouponInput } from '@/lib/types'

const PREVIEW_SUBTOTAL_INR = 4000

interface CategoryOption {
  slug: string
  name: string
}

interface CouponFormProps {
  coupon: Coupon | null
  categories: CategoryOption[]
  onSaved: () => void | Promise<void>
  onCancel: () => void
}

interface CouponDraft {
  code: string
  title: string
  discount_type: CouponInput['discount_type']
  discount_value: string
  max_discount_cap: string
  min_order_subtotal: string
  applies_to: CouponInput['applies_to']
  category_slug: string
  usage_limit: string
  starts_at: string
  expires_at: string
  customer_description: string
  is_active: boolean
  show_as_chip: boolean
}

function toOptionalNumber(value: string): number | null {
  return value.trim() === '' ? null : Number(value)
}

function createDraft(coupon: Coupon | null): CouponDraft {
  if (!coupon) {
    return {
      ...EMPTY_COUPON_INPUT,
      code: generateCouponCode(),
      discount_value: String(EMPTY_COUPON_INPUT.discount_value),
      max_discount_cap: '',
      min_order_subtotal: '',
      category_slug: '',
      usage_limit: '',
      starts_at: '',
      expires_at: '',
    }
  }
  return {
    code: coupon.code,
    title: coupon.title,
    discount_type: coupon.discount_type,
    discount_value: String(coupon.discount_value),
    max_discount_cap: coupon.max_discount_cap === null ? '' : String(coupon.max_discount_cap),
    min_order_subtotal: coupon.min_order_subtotal ? String(coupon.min_order_subtotal) : '',
    applies_to: coupon.applies_to,
    category_slug: coupon.category_slug ?? '',
    usage_limit: coupon.usage_limit === null ? '' : String(coupon.usage_limit),
    starts_at: toDateTimeInputValue(coupon.starts_at),
    expires_at: toDateTimeInputValue(coupon.expires_at),
    customer_description: coupon.customer_description,
    is_active: coupon.is_active,
    show_as_chip: coupon.show_as_chip,
  }
}

function draftToPayload(draft: CouponDraft): CouponInput {
  const isPercentage = draft.discount_type === 'percentage'
  const isCategory = draft.applies_to === 'category'
  return {
    code: draft.code,
    title: draft.title,
    discount_type: draft.discount_type,
    discount_value: Number(draft.discount_value),
    max_discount_cap: isPercentage ? toOptionalNumber(draft.max_discount_cap) : null,
    min_order_subtotal: toOptionalNumber(draft.min_order_subtotal) ?? 0,
    applies_to: draft.applies_to,
    category_slug: isCategory ? draft.category_slug : null,
    usage_limit: toOptionalNumber(draft.usage_limit),
    starts_at: fromDateTimeInputValue(draft.starts_at),
    expires_at: fromDateTimeInputValue(draft.expires_at),
    customer_description: draft.customer_description,
    is_active: draft.is_active,
    show_as_chip: draft.show_as_chip,
  }
}

const fieldLabelStyle: CSSProperties = {
  fontSize: '10.5px',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: '#374151',
}

const inputStyle: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 12px',
  borderRadius: '9px',
  border: '1px solid rgba(197, 160, 89, 0.3)',
  background: '#FFFFFF',
  color: '#111827',
  fontSize: '13px',
  fontFamily: 'inherit',
}

const hintStyle: CSSProperties = {
  fontSize: '11px',
  color: '#6B7280',
  lineHeight: 1.4,
}

const sectionStyle: CSSProperties = {
  border: 'none',
  padding: 0,
  margin: 0,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
}

const sectionLegendStyle: CSSProperties = {
  padding: 0,
  marginBottom: '12px',
  fontFamily: 'var(--font-heading)',
  fontSize: '1rem',
  fontWeight: 700,
  color: '#111827',
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: '14px',
}

function Field({
  id,
  label,
  hint,
  children,
  fullWidth = false,
}: {
  id: string
  label: string
  hint?: string
  children: ReactNode
  fullWidth?: boolean
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', gridColumn: fullWidth ? '1 / -1' : undefined }}>
      <label htmlFor={id} style={fieldLabelStyle}>
        {label}
      </label>
      {children}
      {hint && <span style={hintStyle}>{hint}</span>}
    </div>
  )
}

export default function CouponForm({ coupon, categories, onSaved, onCancel }: CouponFormProps) {
  const [draft, setDraft] = useState<CouponDraft>(() => createDraft(coupon))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = <K extends keyof CouponDraft>(key: K, value: CouponDraft[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }))
  }

  const payload = draftToPayload(draft)
  const previewDiscount = calculateCouponDiscount(payload, PREVIEW_SUBTOTAL_INR)
  const previewTotal = PREVIEW_SUBTOTAL_INR - previewDiscount
  const isPercentage = draft.discount_type === 'percentage'

  const discountTypeOptions = [
    { value: 'percentage', label: 'Percentage (% off)' },
    { value: 'flat', label: 'Flat amount (₹ off)' },
  ]

  const scopeOptions = [
    { value: 'all', label: 'All products' },
    { value: 'category', label: 'Specific category only' },
  ]

  const categoryOptions =
    categories.length > 0
      ? categories.map((category) => ({ value: category.slug, label: category.name }))
      : [{ value: '', label: 'No active categories', disabled: true }]

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await requestJson(coupon ? `/api/admin/coupons/${coupon.id}` : '/api/admin/coupons', {
        method: coupon ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      })
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this coupon.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="coupon-form-title"
      style={{
        background: '#FFFFFF',
        border: '1px solid rgba(197, 160, 89, 0.45)',
        borderRadius: '16px',
        padding: '22px',
        boxShadow: '0 8px 24px -12px rgba(179, 135, 40, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: '22px',
      }}
    >
      <div>
        <h3 id="coupon-form-title" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem', color: '#111827', margin: 0 }}>
          {coupon ? `Edit ${coupon.code}` : 'Create discount coupon'}
        </h3>
        <p style={{ ...hintStyle, fontSize: '12px', margin: '4px 0 0' }}>
          Discounts are recalculated on the server at checkout, so customers cannot change them.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '28px', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '26px' }}>
          <fieldset style={sectionStyle}>
            <legend style={sectionLegendStyle}>Identity</legend>
            <div style={gridStyle}>
              <Field id="coupon-code" label="Coupon code" hint="Customers type this exactly. Letters, numbers, dashes, underscores.">
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    id="coupon-code"
                    value={draft.code}
                    onChange={(event) => update('code', event.target.value.toUpperCase())}
                    placeholder="e.g. SILK15"
                    maxLength={32}
                    required
                    style={{ ...inputStyle, fontFamily: 'var(--font-mono, monospace)', letterSpacing: '0.06em', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    onClick={() => update('code', generateCouponCode())}
                    style={{
                      flexShrink: 0,
                      padding: '0 14px',
                      borderRadius: '9px',
                      border: '1px solid rgba(197, 160, 89, 0.3)',
                      background: '#FAF8F5',
                      color: '#111827',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Auto
                  </button>
                </div>
              </Field>
              <Field id="coupon-title" label="Offer title" hint="Internal name shown in the admin list.">
                <input
                  id="coupon-title"
                  value={draft.title}
                  onChange={(event) => update('title', event.target.value)}
                  placeholder="e.g. Festive Linen Offer"
                  style={inputStyle}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={sectionLegendStyle}>Discount</legend>
            <div style={gridStyle}>
              <Field id="coupon-discount-type" label="Discount type">
                <Select
                  id="coupon-discount-type"
                  value={draft.discount_type}
                  options={discountTypeOptions}
                  onChange={(value) => update('discount_type', value as CouponDraft['discount_type'])}
                  fullWidth
                />
              </Field>
              <Field
                id="coupon-discount-value"
                label={isPercentage ? 'Discount %' : 'Discount amount (₹)'}
                hint={isPercentage ? 'Percent off the eligible subtotal.' : 'Rupees off the eligible subtotal.'}
              >
                <input
                  id="coupon-discount-value"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={isPercentage ? 100 : undefined}
                  step="any"
                  value={draft.discount_value}
                  onChange={(event) => update('discount_value', event.target.value)}
                  required
                  style={inputStyle}
                />
              </Field>
              <Field
                id="coupon-max-cap"
                label="Max discount cap (₹)"
                hint={isPercentage ? 'Optional ceiling for percentage coupons.' : 'Only applies to percentage coupons.'}
              >
                <input
                  id="coupon-max-cap"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={draft.max_discount_cap}
                  disabled={!isPercentage}
                  onChange={(event) => update('max_discount_cap', event.target.value)}
                  placeholder="e.g. 1000"
                  style={{ ...inputStyle, opacity: isPercentage ? 1 : 0.55 }}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={sectionLegendStyle}>Eligibility &amp; limits</legend>
            <div style={gridStyle}>
              <Field id="coupon-applies-to" label="Applies to">
                <Select
                  id="coupon-applies-to"
                  value={draft.applies_to}
                  options={scopeOptions}
                  onChange={(value) => update('applies_to', value as CouponDraft['applies_to'])}
                  fullWidth
                />
              </Field>
              {draft.applies_to === 'category' && (
                <Field id="coupon-category" label="Category">
                  <Select
                    id="coupon-category"
                    value={draft.category_slug}
                    options={categoryOptions}
                    placeholder="Choose a category"
                    onChange={(value) => update('category_slug', value)}
                    fullWidth
                  />
                </Field>
              )}
              <Field id="coupon-min-subtotal" label="Minimum order subtotal (₹)" hint="Leave blank for no minimum.">
                <input
                  id="coupon-min-subtotal"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={draft.min_order_subtotal}
                  onChange={(event) => update('min_order_subtotal', event.target.value)}
                  placeholder="e.g. 2000"
                  style={inputStyle}
                />
              </Field>
              <Field id="coupon-usage-limit" label="Total usage limit" hint="Counts paid orders only.">
                <input
                  id="coupon-usage-limit"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={draft.usage_limit}
                  onChange={(event) => update('usage_limit', event.target.value)}
                  placeholder="Blank = unlimited"
                  style={inputStyle}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={sectionLegendStyle}>Schedule &amp; copy</legend>
            <div style={gridStyle}>
              <Field id="coupon-starts-at" label="Starts at (optional)">
                <input
                  id="coupon-starts-at"
                  type="datetime-local"
                  value={draft.starts_at}
                  onChange={(event) => update('starts_at', event.target.value)}
                  style={inputStyle}
                />
              </Field>
              <Field id="coupon-expires-at" label="Expires at (optional)">
                <input
                  id="coupon-expires-at"
                  type="datetime-local"
                  value={draft.expires_at}
                  onChange={(event) => update('expires_at', event.target.value)}
                  style={inputStyle}
                />
              </Field>
              <Field
                id="coupon-description"
                label="Short customer description"
                hint="Shown under the code at checkout."
                fullWidth
              >
                <input
                  id="coupon-description"
                  value={draft.customer_description}
                  onChange={(event) => update('customer_description', event.target.value)}
                  maxLength={160}
                  placeholder="e.g. Valid on silk and linen orders above ₹2,000"
                  style={inputStyle}
                />
              </Field>
            </div>
          </fieldset>

          <fieldset style={sectionStyle}>
            <legend style={sectionLegendStyle}>Visibility</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
                <Switch
                  label={`Coupon active for ${draft.code || 'this coupon'}`}
                  checked={draft.is_active}
                  onToggle={() => update('is_active', !draft.is_active)}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#374151' }}>Coupon active</span>
              </div>
              <Checkbox
                checked={draft.show_as_chip}
                onToggle={() => update('show_as_chip', !draft.show_as_chip)}
              >
                Show as quick-apply chip in cart and checkout
              </Checkbox>
            </div>
          </fieldset>
        </div>

        <aside
          aria-label="Customer preview"
          style={{
            flex: '0 1 280px',
            minWidth: '240px',
            boxSizing: 'border-box',
            padding: '20px',
            borderRadius: '14px',
            background: '#FAF8F5',
            border: '1px dashed rgba(197, 160, 89, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <p style={{ ...fieldLabelStyle, color: '#8A6A1F', margin: 0 }}>Customer preview</p>
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid #111827',
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#111827',
            }}
          >
            {draft.code || 'CODE'}
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>
            {describeCouponValue(payload)}
          </div>
          <p style={{ ...hintStyle, fontSize: '12px', margin: 0 }}>
            {draft.customer_description || 'Your short description appears here.'}
          </p>
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', fontSize: '12.5px' }}>
            <dt style={{ color: '#6B7280' }}>Sample order</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 600 }}>{formatRupees(PREVIEW_SUBTOTAL_INR)}</dd>
            <dt style={{ color: '#6B7280' }}>Customer saves</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 600, color: '#2D6A4F' }}>
              {formatRupees(previewDiscount)}
            </dd>
            <dt style={{ color: '#6B7280' }}>Pays</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }}>{formatRupees(previewTotal)}</dd>
            {payload.min_order_subtotal > 0 && (
              <>
                <dt style={{ color: '#6B7280' }}>Minimum</dt>
                <dd style={{ margin: 0, textAlign: 'right' }}>{formatRupees(payload.min_order_subtotal)}</dd>
              </>
            )}
          </dl>
        </aside>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '10px 18px',
            borderRadius: '999px',
            border: '1px solid rgba(17, 24, 39, 0.15)',
            background: '#FFFFFF',
            color: '#111827',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '10px 20px',
            borderRadius: '999px',
            border: 'none',
            background: saving ? '#9CA3AF' : 'linear-gradient(135deg, #B38728 0%, #D4AF37 50%, #C59B27 100%)',
            color: '#FFFFFF',
            fontSize: '12px',
            fontWeight: 700,
            cursor: saving ? 'wait' : 'pointer',
            boxShadow: saving ? 'none' : '0 3px 10px rgba(212, 175, 55, 0.35)',
          }}
        >
          {saving ? 'Saving...' : coupon ? 'Save Coupon' : 'Create Coupon'}
        </button>
      </div>
    </form>
  )
}
