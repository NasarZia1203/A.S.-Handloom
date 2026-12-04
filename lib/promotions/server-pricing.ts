import { getAllMergedProducts } from '@/lib/data/supabase-products'
import { findCouponByCodeAsync, getSiteSettingsAsync } from '@/lib/data/promotions-store'
import {
  evaluateCoupon,
  getEffectiveProductPricing,
  isSitewideSaleLive,
} from '@/lib/promotions/pricing'
import type { CouponRecord, OrderItemRecord } from '@/lib/types'

export interface ClientCartItemInput {
  id?: string
  code?: string
  title?: string
  image_url?: string
  category?: string
  price?: number
  quantity?: number
}

export interface CalculatedOrderPricing {
  items: OrderItemRecord[]
  itemsSubtotalAfterSitewide: number
  sitewideDiscountInInr: number
  coupon: CouponRecord | null
  couponDiscountInInr: number
  finalAmountInInr: number
  couponError?: string
}

/**
 * Recomputes authoritative item prices (using catalog retail price + live sitewide promotion)
 * and evaluates any submitted coupon code server-side.
 */
export async function calculateOrderPricingAsync(
  rawItems: ClientCartItemInput[],
  rawCouponCode?: string | null
): Promise<CalculatedOrderPricing> {
  const [settings, catalogProducts] = await Promise.all([
    getSiteSettingsAsync(),
    getAllMergedProducts(),
  ])

  const promo = isSitewideSaleLive(settings.sitewide_promotion)
    ? settings.sitewide_promotion
    : undefined

  let sitewideDiscountTotal = 0
  let subtotalAfterSitewide = 0

  const resolvedItems: OrderItemRecord[] = rawItems.map((raw) => {
    const qty = Math.max(1, Math.min(50, Math.round(Number(raw.quantity || 1))))
    const matched = catalogProducts.find(
      (p) =>
        (raw.id && p.id === raw.id) ||
        (raw.code && p.code.toLowerCase() === raw.code.toLowerCase())
    )

    if (matched && typeof matched.price === 'number' && matched.price > 0) {
      const pricing = getEffectiveProductPricing(matched, promo)
      const lineDiscount = Math.max(0, pricing.basePrice - pricing.effectivePrice) * qty
      sitewideDiscountTotal += lineDiscount
      subtotalAfterSitewide += pricing.effectivePrice * qty
      return {
        id: matched.id,
        code: matched.code,
        title: matched.title || matched.description,
        image_url: matched.image_url,
        quantity: qty,
        price: pricing.effectivePrice,
      }
    }

    const fallbackPrice = Math.max(0, Math.round(Number(raw.price || 0)))
    subtotalAfterSitewide += fallbackPrice * qty
    return {
      id: raw.id,
      code: String(raw.code || raw.id || 'ITEM'),
      title: String(raw.title || 'A S Handloom Item'),
      image_url: raw.image_url,
      quantity: qty,
      price: fallbackPrice,
    }
  })

  const evalItems = resolvedItems.map((item, idx) => {
    const raw = rawItems[idx]
    const matched = catalogProducts.find(
      (p) =>
        (item.id && p.id === item.id) ||
        (item.code && p.code.toLowerCase() === item.code.toLowerCase())
    )
    return {
      category: matched?.category || raw?.category,
      price: item.price,
      quantity: item.quantity,
    }
  })

  const cleanCode = (rawCouponCode || '').toUpperCase().trim()
  if (!cleanCode) {
    return {
      items: resolvedItems,
      itemsSubtotalAfterSitewide: subtotalAfterSitewide,
      sitewideDiscountInInr: sitewideDiscountTotal,
      coupon: null,
      couponDiscountInInr: 0,
      finalAmountInInr: subtotalAfterSitewide,
    }
  }

  const coupon = await findCouponByCodeAsync(cleanCode)
  if (!coupon) {
    return {
      items: resolvedItems,
      itemsSubtotalAfterSitewide: subtotalAfterSitewide,
      sitewideDiscountInInr: sitewideDiscountTotal,
      coupon: null,
      couponDiscountInInr: 0,
      finalAmountInInr: subtotalAfterSitewide,
      couponError: `Coupon code "${cleanCode}" was not found.`,
    }
  }

  const evaluation = evaluateCoupon(coupon, evalItems, subtotalAfterSitewide)
  if (!evaluation.valid) {
    return {
      items: resolvedItems,
      itemsSubtotalAfterSitewide: subtotalAfterSitewide,
      sitewideDiscountInInr: sitewideDiscountTotal,
      coupon,
      couponDiscountInInr: 0,
      finalAmountInInr: subtotalAfterSitewide,
      couponError: evaluation.reason || 'Coupon cannot be applied to this order.',
    }
  }

  return {
    items: resolvedItems,
    itemsSubtotalAfterSitewide: subtotalAfterSitewide,
    sitewideDiscountInInr: sitewideDiscountTotal,
    coupon,
    couponDiscountInInr: evaluation.discountInInr,
    finalAmountInInr: evaluation.finalTotalInInr,
  }
}
