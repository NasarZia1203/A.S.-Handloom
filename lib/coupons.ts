import type { Coupon, CouponInput, CouponStatus } from '@/lib/types'

export const COUPON_MIGRATION_PATH = 'supabase/migrations/20260313000000_create_coupons_table.sql'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const EMPTY_COUPON_INPUT: CouponInput = {
  code: '',
  title: '',
  discount_type: 'percentage',
  discount_value: 10,
  max_discount_cap: null,
  min_order_subtotal: 0,
  applies_to: 'all',
  category_slug: null,
  usage_limit: null,
  starts_at: null,
  expires_at: null,
  customer_description: '',
  is_active: true,
  show_as_chip: false,
}

export const COUPON_STATUS_META: Record<CouponStatus, { label: string; color: string; background: string }> = {
  active: { label: 'Live', color: '#2D6A4F', background: '#F0F7F2' },
  scheduled: { label: 'Scheduled', color: '#1D4ED8', background: '#EFF6FF' },
  expired: { label: 'Expired', color: '#6B7280', background: '#F3F4F6' },
  paused: { label: 'Paused', color: '#B45309', background: '#FFFBEB' },
  exhausted: { label: 'Used up', color: '#B91C1C', background: '#FEF2F2' },
}

export const COUPON_STATUS_MESSAGE: Record<Exclude<CouponStatus, 'active'>, string> = {
  paused: 'This coupon is currently paused.',
  scheduled: 'This coupon is not active yet.',
  expired: 'This coupon has expired.',
  exhausted: 'This coupon has reached its usage limit.',
}

export type CouponValidationResult = { ok: true; value: CouponInput } | { ok: false; error: string }

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
}

export function generateCouponCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const body = Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('')
  return `ASH-${body.slice(0, 4)}-${body.slice(4)}`
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

export function describeCouponValue(coupon: Pick<Coupon, 'discount_type' | 'discount_value'>): string {
  return coupon.discount_type === 'percentage'
    ? `${coupon.discount_value}% off`
    : `${formatRupees(coupon.discount_value)} off`
}

export function calculateCouponDiscount(
  coupon: Pick<Coupon, 'discount_type' | 'discount_value' | 'max_discount_cap'>,
  eligibleSubtotal: number
): number {
  if (eligibleSubtotal <= 0) return 0
  const rawDiscount =
    coupon.discount_type === 'percentage'
      ? (eligibleSubtotal * coupon.discount_value) / 100
      : coupon.discount_value
  const cappedDiscount =
    coupon.discount_type === 'percentage' && coupon.max_discount_cap
      ? Math.min(rawDiscount, coupon.max_discount_cap)
      : rawDiscount
  return Math.round(Math.min(cappedDiscount, eligibleSubtotal) * 100) / 100
}

export function getCouponStatus(
  coupon: Pick<Coupon, 'is_active' | 'starts_at' | 'expires_at' | 'usage_limit' | 'times_redeemed'>,
  now: number = Date.now()
): CouponStatus {
  if (!coupon.is_active) return 'paused'
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now) return 'expired'
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) return 'scheduled'
  if (coupon.usage_limit && coupon.times_redeemed >= coupon.usage_limit) return 'exhausted'
  return 'active'
}

export function couponToInput(coupon: Coupon): CouponInput {
  return {
    code: coupon.code,
    title: coupon.title,
    discount_type: coupon.discount_type,
    discount_value: coupon.discount_value,
    max_discount_cap: coupon.max_discount_cap,
    min_order_subtotal: coupon.min_order_subtotal,
    applies_to: coupon.applies_to,
    category_slug: coupon.category_slug,
    usage_limit: coupon.usage_limit,
    starts_at: coupon.starts_at,
    expires_at: coupon.expires_at,
    customer_description: coupon.customer_description,
    is_active: coupon.is_active,
    show_as_chip: coupon.show_as_chip,
  }
}

export function toDateTimeInputValue(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localTime.toISOString().slice(0, 16)
}

export function fromDateTimeInputValue(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function readNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim() !== '') return Number(value)
  return Number.NaN
}

function readOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  return readNumber(value)
}

function readOptionalDate(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === '') return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function validateCouponInput(raw: unknown): CouponValidationResult {
  const fail = (error: string): CouponValidationResult => ({ ok: false, error })
  if (!raw || typeof raw !== 'object') return fail('Invalid coupon data.')

  const body = raw as Record<string, unknown>
  const code = normalizeCouponCode(String(body.code ?? ''))
  if (code.length < 3 || code.length > 32) {
    return fail('Coupon code must be 3 to 32 letters, numbers, dashes, or underscores.')
  }

  const discountType = body.discount_type === 'flat' ? 'flat' : body.discount_type === 'percentage' ? 'percentage' : null
  if (!discountType) return fail('Choose a discount type.')

  const discountValue = readNumber(body.discount_value)
  if (!(discountValue > 0)) return fail('Discount value must be greater than zero.')
  if (discountType === 'percentage' && discountValue > 100) {
    return fail('A percentage discount cannot exceed 100%.')
  }

  const maxDiscountCap = readOptionalNumber(body.max_discount_cap)
  if (maxDiscountCap !== null && !(maxDiscountCap > 0)) {
    return fail('The maximum discount cap must be greater than zero, or left blank.')
  }

  const minOrderSubtotal = readOptionalNumber(body.min_order_subtotal) ?? 0
  if (!(minOrderSubtotal >= 0)) return fail('Minimum order subtotal cannot be negative.')

  const appliesTo = body.applies_to === 'category' ? 'category' : 'all'
  const categorySlug = appliesTo === 'category' ? String(body.category_slug ?? '').trim() : ''
  if (appliesTo === 'category' && !categorySlug) return fail('Choose the category this coupon applies to.')

  const usageLimit = readOptionalNumber(body.usage_limit)
  if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) {
    return fail('The usage limit must be a whole number of at least 1, or left blank.')
  }

  const startsAt = readOptionalDate(body.starts_at)
  const expiresAt = readOptionalDate(body.expires_at)
  if (startsAt === undefined || expiresAt === undefined) return fail('Enter valid start and end dates.')
  if (startsAt && expiresAt && new Date(expiresAt) <= new Date(startsAt)) {
    return fail('The end date must be after the start date.')
  }

  return {
    ok: true,
    value: {
      code,
      title: String(body.title ?? '').trim().slice(0, 120),
      discount_type: discountType,
      discount_value: discountValue,
      max_discount_cap: discountType === 'percentage' ? maxDiscountCap : null,
      min_order_subtotal: minOrderSubtotal,
      applies_to: appliesTo,
      category_slug: appliesTo === 'category' ? categorySlug : null,
      usage_limit: usageLimit,
      starts_at: startsAt,
      expires_at: expiresAt,
      customer_description: String(body.customer_description ?? '').trim().slice(0, 160),
      is_active: body.is_active !== false,
      show_as_chip: body.show_as_chip === true,
    },
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Request failed. Please try again.')
  }
  return data as T
}
