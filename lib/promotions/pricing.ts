import type {
  CouponRecord,
  Product,
  PromotionBanner,
  PromotionBannerTheme,
  SitewidePromotion,
} from '@/lib/types'

export interface PromotionSlotOption {
  value: string
  label: string
  description: string
}

export const PROMOTION_SECTION_SLOTS: PromotionSlotOption[] = [
  {
    value: 'top-strip',
    label: 'Top of Homepage (Below Hero)',
    description: 'Appears immediately after the Hero showcase',
  },
  {
    value: 'before:wholesale-retail',
    label: 'Before Wholesale & Retail Banner',
    description: 'Placed above the Wholesale / Direct Delivery section',
  },
  {
    value: 'after:wholesale-retail',
    label: 'After Wholesale & Retail Banner',
    description: 'Placed directly below Wholesale / Direct Delivery',
  },
  {
    value: 'before:ndd',
    label: 'Before Next Day Dispatch (NDD)',
    description: 'Highlights flash dispatch & promo above NDD items',
  },
  {
    value: 'after:ndd',
    label: 'After Next Day Dispatch (NDD)',
    description: 'Placed below Next Day Dispatch section',
  },
  {
    value: 'before:sale',
    label: 'Before Clearance & Flash Sale',
    description: 'Promo header banner above Clearance & Flash Sale',
  },
  {
    value: 'after:sale',
    label: 'After Clearance & Flash Sale',
    description: 'Placed immediately below Clearance & Flash Sale',
  },
  {
    value: 'before:sarees',
    label: 'Before Handcrafted Sarees Section',
    description: 'Showcases saree offers above Saree Masterpieces',
  },
  {
    value: 'after:sarees',
    label: 'After Handcrafted Sarees Section',
    description: 'Placed below Handcrafted Sarees grid',
  },
  {
    value: 'before:fabrics',
    label: 'Before Pure Running Fabrics Section',
    description: 'Highlights fabric & yardage deals above Fabrics',
  },
  {
    value: 'after:fabrics',
    label: 'After Pure Running Fabrics Section',
    description: 'Placed below Running Fabrics grid',
  },
  {
    value: 'before:chadar-gamcha',
    label: 'Before Bhagalpuri Chadar & Gamcha',
    description: 'Placed above Chadars, Gamchas & Lungis',
  },
  {
    value: 'before:suit-salwar',
    label: 'Before Suit Salwar & Dupattas',
    description: 'Placed above Banarsi Suit Salwar & Dupattas',
  },
  {
    value: 'before:outlets',
    label: 'Before Our Shops & Outlets',
    description: 'Placed above physical boutique locations',
  },
  {
    value: 'before:contact',
    label: 'Before Online Order & Inquiries',
    description: 'Conversion callout above Contact & Wholesale inquiry',
  },
  {
    value: 'catalog-top',
    label: 'Top of Master Catalog (/products)',
    description: 'Shown at the top of the /products catalog page',
  },
]

export const BANNER_THEME_STYLES: Record<
  PromotionBannerTheme,
  {
    name: string
    bg: string
    text: string
    subtext: string
    badgeBg: string
    badgeText: string
    ctaBg: string
    ctaText: string
    border: string
  }
> = {
  crimson: {
    name: 'Festive Crimson',
    bg: 'linear-gradient(135deg, #7F1D1D 0%, #B91C1C 55%, #991B1B 100%)',
    text: '#FFFFFF',
    subtext: 'rgba(255, 255, 255, 0.88)',
    badgeBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#FEF2F2',
    ctaBg: '#FFFFFF',
    ctaText: '#991B1B',
    border: '#DC2626',
  },
  gold: {
    name: 'Royal Zari Gold',
    bg: 'linear-gradient(135deg, #2B2111 0%, #4A3718 55%, #78551B 100%)',
    text: '#FFFBEB',
    subtext: 'rgba(254, 243, 199, 0.88)',
    badgeBg: 'rgba(212, 175, 55, 0.25)',
    badgeText: '#FDE68A',
    ctaBg: '#D4AF37',
    ctaText: '#1C1917',
    border: '#B38728',
  },
  emerald: {
    name: 'Emerald Silk',
    bg: 'linear-gradient(135deg, #064E3B 0%, #047857 60%, #065F46 100%)',
    text: '#FFFFFF',
    subtext: 'rgba(236, 253, 245, 0.88)',
    badgeBg: 'rgba(255, 255, 255, 0.16)',
    badgeText: '#ECFDF5',
    ctaBg: '#FFFFFF',
    ctaText: '#065F46',
    border: '#059669',
  },
  charcoal: {
    name: 'Editorial Charcoal',
    bg: 'linear-gradient(135deg, #111827 0%, #1C1917 65%, #292524 100%)',
    text: '#FFFFFF',
    subtext: 'rgba(245, 245, 244, 0.82)',
    badgeBg: 'rgba(212, 175, 55, 0.22)',
    badgeText: '#FDE68A',
    ctaBg: '#FFFFFF',
    ctaText: '#1C1917',
    border: '#374151',
  },
  sand: {
    name: 'Warm Handloom Sand',
    bg: 'linear-gradient(135deg, #FAF6EE 0%, #F3E9D7 100%)',
    text: '#1C1917',
    subtext: '#574C43',
    badgeBg: '#991B1B',
    badgeText: '#FFFFFF',
    ctaBg: '#1C1917',
    ctaText: '#FFFFFF',
    border: '#E5D7C3',
  },
}

export function isScheduleActive(
  startsAt?: string | null,
  endsAt?: string | null,
  nowMs: number = Date.now()
): boolean {
  if (startsAt && startsAt.trim()) {
    const startMs = Date.parse(startsAt)
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return false
    }
  }
  if (endsAt && endsAt.trim()) {
    const endMs = Date.parse(endsAt)
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return false
    }
  }
  return true
}

export function isSitewideSaleLive(
  promo?: SitewidePromotion | null,
  nowMs: number = Date.now()
): boolean {
  if (!promo || !promo.is_active) return false
  const pct = Number(promo.discount_percent || 0)
  if (!Number.isFinite(pct) || pct <= 0 || pct > 90) return false
  return isScheduleActive(promo.starts_at, promo.ends_at, nowMs)
}

export function isPromotionApplicableToProduct(
  product: Pick<Product, 'category' | 'is_on_sale' | 'compare_at_price' | 'price'>,
  promo?: SitewidePromotion | null,
  nowMs: number = Date.now()
): boolean {
  if (!isSitewideSaleLive(promo, nowMs) || !promo) return false
  if (promo.exclude_on_sale_items) {
    const hasOwnDiscount = Boolean(
      product.is_on_sale ||
        (product.compare_at_price && product.price && product.compare_at_price > product.price)
    )
    if (hasOwnDiscount) return false
  }
  if (promo.applies_to === 'categories') {
    const allowed = Array.isArray(promo.included_categories) ? promo.included_categories : []
    if (allowed.length === 0) return false
    return allowed.some((cat) => cat.toLowerCase() === String(product.category || '').toLowerCase())
  }
  return true
}

export interface EffectiveProductPricing {
  basePrice: number
  effectivePrice: number
  originalPrice?: number
  hasDiscount: boolean
  discountPercent: number
  sitewideApplied: boolean
  sitewidePercent: number
  badgeLabel?: string
}

export function getEffectiveProductPricing(
  product: Pick<Product, 'price' | 'compare_at_price' | 'category' | 'is_on_sale'>,
  promo?: SitewidePromotion | null,
  nowMs: number = Date.now()
): EffectiveProductPricing {
  const basePrice = Number(product.price || 0)
  const mrp = Number(product.compare_at_price || 0)

  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    return {
      basePrice: 0,
      effectivePrice: 0,
      originalPrice: mrp > 0 ? mrp : undefined,
      hasDiscount: false,
      discountPercent: 0,
      sitewideApplied: false,
      sitewidePercent: 0,
    }
  }

  const sitewideApplies = isPromotionApplicableToProduct(product, promo, nowMs)
  if (sitewideApplies && promo) {
    const pct = Math.min(90, Math.max(1, Number(promo.discount_percent || 0)))
    const discounted = Math.max(1, Math.round(basePrice * (1 - pct / 100)))
    const originalPrice = Math.max(basePrice, mrp)
    const combinedPercent =
      originalPrice > discounted
        ? Math.round(((originalPrice - discounted) / originalPrice) * 100)
        : pct

    return {
      basePrice,
      effectivePrice: discounted,
      originalPrice,
      hasDiscount: originalPrice > discounted,
      discountPercent: combinedPercent,
      sitewideApplied: true,
      sitewidePercent: pct,
      badgeLabel: promo.badge_label?.trim() || `${pct}% OFF`,
    }
  }

  const hasDiscount = mrp > basePrice
  const discountPercent = hasDiscount ? Math.round(((mrp - basePrice) / mrp) * 100) : 0

  return {
    basePrice,
    effectivePrice: basePrice,
    originalPrice: hasDiscount ? mrp : undefined,
    hasDiscount,
    discountPercent,
    sitewideApplied: false,
    sitewidePercent: 0,
  }
}

export function getActiveBannersForSlot(
  banners: PromotionBanner[] | undefined,
  slot: string,
  nowMs: number = Date.now()
): PromotionBanner[] {
  if (!Array.isArray(banners) || banners.length === 0) return []
  return banners
    .filter(
      (b) =>
        b &&
        b.is_active &&
        b.placement_section === slot &&
        isScheduleActive(b.starts_at, b.ends_at, nowMs)
    )
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
}

export interface CouponEvalItem {
  category?: string
  price: number
  quantity: number
}

export interface CouponEvaluationResult {
  valid: boolean
  discountInInr: number
  finalTotalInInr: number
  eligibleSubtotalInInr: number
  reason?: string
}

export function evaluateCoupon(
  coupon: CouponRecord,
  items: CouponEvalItem[],
  cartSubtotalInInr: number,
  nowMs: number = Date.now()
): CouponEvaluationResult {
  const safeTotal = Math.max(0, Math.round(cartSubtotalInInr))

  if (!coupon.is_active) {
    return { valid: false, discountInInr: 0, finalTotalInInr: safeTotal, eligibleSubtotalInInr: 0, reason: 'This coupon is currently inactive.' }
  }

  if (coupon.starts_at && coupon.starts_at.trim()) {
    const startMs = Date.parse(coupon.starts_at)
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return { valid: false, discountInInr: 0, finalTotalInInr: safeTotal, eligibleSubtotalInInr: 0, reason: 'This coupon has not started yet.' }
    }
  }

  if (coupon.expires_at && coupon.expires_at.trim()) {
    const endMs = Date.parse(coupon.expires_at)
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return { valid: false, discountInInr: 0, finalTotalInInr: safeTotal, eligibleSubtotalInInr: 0, reason: 'This coupon has expired.' }
    }
  }

  if (
    typeof coupon.usage_limit === 'number' &&
    coupon.usage_limit > 0 &&
    (coupon.used_count || 0) >= coupon.usage_limit
  ) {
    return { valid: false, discountInInr: 0, finalTotalInInr: safeTotal, eligibleSubtotalInInr: 0, reason: 'This coupon has reached its redemption limit.' }
  }

  if (typeof coupon.min_order_in_inr === 'number' && coupon.min_order_in_inr > 0 && safeTotal < coupon.min_order_in_inr) {
    return {
      valid: false,
      discountInInr: 0,
      finalTotalInInr: safeTotal,
      eligibleSubtotalInInr: 0,
      reason: `Minimum order value of ₹${coupon.min_order_in_inr.toLocaleString('en-IN')} required for ${coupon.code}.`,
    }
  }

  let eligibleSubtotal = safeTotal
  if (coupon.applies_to === 'category' && coupon.category_slug) {
    const targetSlug = coupon.category_slug.toLowerCase().trim()
    eligibleSubtotal = items.reduce((sum, item) => {
      if ((item.category || '').toLowerCase().trim() === targetSlug) {
        return sum + Math.max(0, Number(item.price || 0)) * Math.max(1, Number(item.quantity || 1))
      }
      return sum
    }, 0)
    eligibleSubtotal = Math.round(eligibleSubtotal)
    if (eligibleSubtotal <= 0) {
      return {
        valid: false,
        discountInInr: 0,
        finalTotalInInr: safeTotal,
        eligibleSubtotalInInr: 0,
        reason: `Coupon ${coupon.code} applies only to ${coupon.category_slug} items.`,
      }
    }
  }

  let rawDiscount = 0
  if (coupon.discount_type === 'PERCENTAGE') {
    const pct = Math.min(95, Math.max(0, Number(coupon.discount_value || 0)))
    rawDiscount = Math.round((eligibleSubtotal * pct) / 100)
    if (typeof coupon.max_discount_in_inr === 'number' && coupon.max_discount_in_inr > 0) {
      rawDiscount = Math.min(rawDiscount, Math.round(coupon.max_discount_in_inr))
    }
  } else {
    rawDiscount = Math.round(Math.max(0, Number(coupon.discount_value || 0)))
  }

  // Keep payable amount >= ₹1 on paid orders when subtotal >= ₹1
  const maxAllowedDiscount = safeTotal > 1 ? safeTotal - 1 : 0
  const discountInInr = Math.max(0, Math.min(rawDiscount, maxAllowedDiscount))
  const finalTotalInInr = Math.max(0, safeTotal - discountInInr)

  return {
    valid: true,
    discountInInr,
    finalTotalInInr,
    eligibleSubtotalInInr: eligibleSubtotal,
  }
}

export const RAZORPAY_STANDARD_FEE_PERCENT_WITH_GST = 2.36 // 2% standard domestic + 18% GST on fee
export const RAZORPAY_TOP_FEE_PERCENT_WITH_GST = 3.54 // 3% top tier (intl/Amex/Diners/EMI) + 18% GST on fee

/**
 * Rounds an INR amount to the nearest whole number ending in 9 (e.g. 1409, 1419, 1499),
 * ensuring the result never drops below minFloor.
 */
export function roundToNearestEndingInNine(amount: number, minFloor: number = 9): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0
  let rounded = Math.round((amount - 9) / 10) * 10 + 9
  if (rounded < 9) rounded = 9
  while (rounded < minFloor) {
    rounded += 10
  }
  return rounded
}

/**
 * Increases a base selling price by the Razorpay commission percentage and rounds
 * to the nearest psychological price ending in 9 (1409, 1419, 1499, etc.).
 */
export function calculatePriceWithRazorpayFeeNearestNine(
  baseAmount: number,
  feePercent: number = RAZORPAY_TOP_FEE_PERCENT_WITH_GST
): {
  baseAmount: number
  feePercent: number
  rawIncreasedAmount: number
  finalNearestNineAmount: number
} {
  const cleanBase = Number(baseAmount)
  if (!Number.isFinite(cleanBase) || cleanBase <= 0) {
    return { baseAmount: 0, feePercent, rawIncreasedAmount: 0, finalNearestNineAmount: 0 }
  }
  const safePct = Math.max(0, Number(feePercent || 0))
  const rawIncreased = cleanBase * (1 + safePct / 100)
  const finalNearestNine = roundToNearestEndingInNine(rawIncreased, Math.ceil(cleanBase))
  return {
    baseAmount: cleanBase,
    feePercent: safePct,
    rawIncreasedAmount: Math.round(rawIncreased * 100) / 100,
    finalNearestNineAmount: finalNearestNine,
  }
}
