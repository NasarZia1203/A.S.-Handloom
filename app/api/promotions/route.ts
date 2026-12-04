import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import {
  getCouponsAsync,
  getPromotionsPersistenceHealthAsync,
  getSiteSettingsAsync,
} from '@/lib/data/promotions-store'
import { isScheduleActive, isSitewideSaleLive } from '@/lib/promotions/pricing'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const includeAdmin = searchParams.get('admin') === 'true'

  const [settings, coupons] = await Promise.all([getSiteSettingsAsync(), getCouponsAsync()])
  const nowMs = Date.now()

  const liveSitewide = isSitewideSaleLive(settings.sitewide_promotion, nowMs)
    ? settings.sitewide_promotion
    : null

  const activeBanners = (settings.promotion_banners || [])
    .filter((b) => b.is_active && isScheduleActive(b.starts_at, b.ends_at, nowMs))
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

  const featuredCoupons = coupons
    .filter(
      (c) =>
        c.is_active &&
        c.show_on_storefront !== false &&
        isScheduleActive(c.starts_at, c.expires_at, nowMs) &&
        !(typeof c.usage_limit === 'number' && c.usage_limit > 0 && c.used_count >= c.usage_limit)
    )
    .map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      discount_type: c.discount_type,
      discount_value: c.discount_value,
      max_discount_in_inr: c.max_discount_in_inr,
      min_order_in_inr: c.min_order_in_inr,
      applies_to: c.applies_to,
      category_slug: c.category_slug,
      expires_at: c.expires_at,
    }))

  if (includeAdmin) {
    const admin = await getAdminSession()
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const persistenceHealth = await getPromotionsPersistenceHealthAsync()
    return NextResponse.json(
      {
        sitewide_promotion: settings.sitewide_promotion,
        live_sitewide_promotion: liveSitewide,
        promotion_banners: settings.promotion_banners || [],
        active_banners: activeBanners,
        free_shipping_threshold_in_inr: settings.free_shipping_threshold_in_inr ?? 2999,
        featured_coupons: featuredCoupons,
        coupons,
        persistence_health: persistenceHealth,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  }

  return NextResponse.json(
    {
      sitewide_promotion: liveSitewide,
      banners: activeBanners,
      featured_coupons: featuredCoupons,
      free_shipping_threshold_in_inr: settings.free_shipping_threshold_in_inr ?? 2999,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  )
}
