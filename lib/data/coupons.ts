import { createServerClient } from '@/lib/supabase/server'
import {
  COUPON_MIGRATION_PATH,
  COUPON_STATUS_MESSAGE,
  calculateCouponDiscount,
  describeCouponValue,
  getCouponStatus,
  normalizeCouponCode,
} from '@/lib/coupons'
import type { Coupon, CouponInput, CouponOffer, CouponQuote } from '@/lib/types'

type ServerSupabase = Awaited<ReturnType<typeof createServerClient>>
type CouponRow = Record<string, unknown>

export interface CouponCartItem {
  id?: string
  price: number
  quantity: number
}

export class CouponStoreError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'CouponStoreError'
    this.status = status
  }
}

export function describeCouponError(err: unknown): { status: number; message: string } {
  if (err instanceof CouponStoreError) return { status: err.status, message: err.message }
  return { status: 500, message: 'Something went wrong. Please try again.' }
}

function toStoreError(error: { code?: string; message: string }): CouponStoreError {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return new CouponStoreError(
      `Coupon tables are not set up yet. Run ${COUPON_MIGRATION_PATH} in the Supabase SQL editor.`,
      503
    )
  }
  if (error.code === '23505') return new CouponStoreError('A coupon with this code already exists.', 409)
  if (error.code === '23503') {
    return new CouponStoreError('This coupon has redemptions, so pause it instead of deleting it.', 409)
  }
  return new CouponStoreError(error.message, 500)
}

function mapCouponRow(row: CouponRow, timesRedeemed: number): Coupon {
  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title ?? ''),
    discount_type: row.discount_type === 'flat' ? 'flat' : 'percentage',
    discount_value: Number(row.discount_value),
    max_discount_cap: row.max_discount_cap == null ? null : Number(row.max_discount_cap),
    min_order_subtotal: Number(row.min_order_subtotal ?? 0),
    applies_to: row.applies_to === 'category' ? 'category' : 'all',
    category_slug: row.category_slug ? String(row.category_slug) : null,
    usage_limit: row.usage_limit == null ? null : Number(row.usage_limit),
    times_redeemed: timesRedeemed,
    starts_at: row.starts_at ? String(row.starts_at) : null,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    customer_description: String(row.customer_description ?? ''),
    is_active: Boolean(row.is_active),
    show_as_chip: Boolean(row.show_as_chip),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

function toRow(input: CouponInput): Record<string, unknown> {
  return {
    code: input.code,
    title: input.title,
    discount_type: input.discount_type,
    discount_value: input.discount_value,
    max_discount_cap: input.max_discount_cap,
    min_order_subtotal: input.min_order_subtotal,
    applies_to: input.applies_to,
    category_slug: input.applies_to === 'category' ? input.category_slug : null,
    usage_limit: input.usage_limit,
    starts_at: input.starts_at,
    expires_at: input.expires_at,
    customer_description: input.customer_description,
    is_active: input.is_active,
    show_as_chip: input.show_as_chip,
    updated_at: new Date().toISOString(),
  }
}

async function countRedemptionsByCoupon(supabase: ServerSupabase): Promise<Map<string, number>> {
  const { data, error } = await supabase.from('coupon_redemptions').select('coupon_id')
  if (error) throw toStoreError(error)
  const counts = new Map<string, number>()
  for (const row of (data ?? []) as CouponRow[]) {
    const couponId = String(row.coupon_id)
    counts.set(couponId, (counts.get(couponId) ?? 0) + 1)
  }
  return counts
}

async function countRedemptions(supabase: ServerSupabase, couponId: string): Promise<number> {
  const { count, error } = await supabase
    .from('coupon_redemptions')
    .select('order_id', { count: 'exact', head: true })
    .eq('coupon_id', couponId)
  if (error) throw toStoreError(error)
  return count ?? 0
}

export async function listCoupons(): Promise<Coupon[]> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw toStoreError(error)

  const counts = await countRedemptionsByCoupon(supabase)
  return ((data ?? []) as CouponRow[]).map((row) => mapCouponRow(row, counts.get(String(row.id)) ?? 0))
}

export async function createCoupon(input: CouponInput): Promise<Coupon> {
  const supabase = await createServerClient()
  const { data, error } = await supabase.from('coupons').insert(toRow(input)).select('*').single()
  if (error) throw toStoreError(error)
  return mapCouponRow(data as CouponRow, 0)
}

export async function updateCoupon(id: string, input: CouponInput): Promise<Coupon> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('coupons')
    .update(toRow(input))
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) throw toStoreError(error)
  if (!data) throw new CouponStoreError('Coupon not found.', 404)
  return mapCouponRow(data as CouponRow, await countRedemptions(supabase, id))
}

export async function deleteCoupon(id: string): Promise<void> {
  const supabase = await createServerClient()
  const { error } = await supabase.from('coupons').delete().eq('id', id)
  if (error) throw toStoreError(error)
}

export async function quoteCoupon(rawCode: string, items: CouponCartItem[]): Promise<CouponQuote> {
  const code = normalizeCouponCode(rawCode)
  const fail = (message: string): CouponQuote => ({ valid: false, code, discount: 0, label: '', message })

  if (!code) return fail('Enter a coupon code.')

  const supabase = await createServerClient()
  const { data, error } = await supabase.from('coupons').select('*').eq('code', code).maybeSingle()
  if (error) throw toStoreError(error)
  if (!data) return fail('This coupon code is not valid.')

  const row = data as CouponRow
  const coupon = mapCouponRow(row, await countRedemptions(supabase, String(row.id)))
  const status = getCouponStatus(coupon)
  if (status !== 'active') return fail(COUPON_STATUS_MESSAGE[status])

  const cartItems = items.filter(
    (item) => Number.isFinite(item.price) && item.price >= 0 && Number.isFinite(item.quantity) && item.quantity > 0
  )
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  if (subtotal <= 0) return fail('Add items to your bag before applying a coupon.')

  if (coupon.min_order_subtotal > subtotal) {
    const shortfall = Math.ceil(coupon.min_order_subtotal - subtotal)
    return fail(`Add ₹${shortfall.toLocaleString('en-IN')} more to use this coupon.`)
  }

  let eligibleSubtotal = subtotal
  if (coupon.applies_to === 'category') {
    const productIds = Array.from(new Set(cartItems.map((item) => item.id).filter((id): id is string => Boolean(id))))
    const { data: products, error: productError } = await supabase
      .from('products')
      .select('id, category')
      .in('id', productIds)
    if (productError) return fail('This coupon could not be verified right now. Please try again.')

    const eligibleIds = new Set(
      ((products ?? []) as CouponRow[])
        .filter((product) => product.category === coupon.category_slug)
        .map((product) => String(product.id))
    )
    eligibleSubtotal = cartItems
      .filter((item) => item.id && eligibleIds.has(item.id))
      .reduce((sum, item) => sum + item.price * item.quantity, 0)
    if (eligibleSubtotal <= 0) return fail('None of the items in your bag qualify for this coupon.')
  }

  const discount = calculateCouponDiscount(coupon, eligibleSubtotal)
  const label = describeCouponValue(coupon)
  return {
    valid: true,
    code,
    discount,
    label,
    message: `${label} applied. You save ₹${discount.toLocaleString('en-IN')}.`,
  }
}

export async function recordCouponRedemption(input: {
  orderId: string
  code: string
  discountInInr: number
}): Promise<void> {
  const code = normalizeCouponCode(input.code)
  if (!code || !(input.discountInInr > 0)) return

  const supabase = await createServerClient()
  const { data: coupon, error } = await supabase.from('coupons').select('id').eq('code', code).maybeSingle()
  if (error || !coupon) {
    console.error('[v0] Coupon redemption skipped, coupon not found:', code, error?.message)
    return
  }

  const { error: insertError } = await supabase.from('coupon_redemptions').upsert(
    {
      order_id: input.orderId,
      coupon_id: (coupon as CouponRow).id,
      code,
      discount_in_inr: input.discountInInr,
    },
    { onConflict: 'order_id', ignoreDuplicates: true }
  )
  if (insertError) console.error('[v0] Coupon redemption insert failed:', insertError.message)
}

export async function listPublicOffers(): Promise<CouponOffer[]> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from('coupons')
    .select('*')
    .eq('is_active', true)
    .eq('show_as_chip', true)
    .order('created_at', { ascending: false })
  if (error) throw toStoreError(error)

  const counts = await countRedemptionsByCoupon(supabase)
  return ((data ?? []) as CouponRow[])
    .map((row) => mapCouponRow(row, counts.get(String(row.id)) ?? 0))
    .filter((coupon) => getCouponStatus(coupon) === 'active')
    .map((coupon) => ({
      code: coupon.code,
      title: coupon.title,
      label: describeCouponValue(coupon),
      customer_description: coupon.customer_description,
      min_order_subtotal: coupon.min_order_subtotal,
    }))
}
