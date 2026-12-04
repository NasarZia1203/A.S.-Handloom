import { NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/auth/session'
import { getSiteSettingsAsync, saveSiteSettingsAsync } from '@/lib/data/promotions-store'
import type { PromotionBanner, SitewidePromotion } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const settings = await getSiteSettingsAsync()
  return NextResponse.json({
    sitewide_promotion: settings.sitewide_promotion,
    promotion_banners: settings.promotion_banners || [],
    free_shipping_threshold_in_inr: settings.free_shipping_threshold_in_inr ?? 2999,
  })
}

export async function POST(request: Request) {
  const admin = await getAdminSession()
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as {
    sitewide_promotion?: Partial<SitewidePromotion>
    promotion_banners?: PromotionBanner[]
    free_shipping_threshold_in_inr?: number
  } | null

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const current = await getSiteSettingsAsync()
  const updates: Record<string, unknown> = {}

  if (body.sitewide_promotion && typeof body.sitewide_promotion === 'object') {
    const rawPct = Number(body.sitewide_promotion.discount_percent ?? current.sitewide_promotion?.discount_percent ?? 0)
    if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 90) {
      return NextResponse.json({ error: 'Discount percentage must be between 0% and 90%.' }, { status: 400 })
    }
    updates.sitewide_promotion = {
      ...current.sitewide_promotion,
      ...body.sitewide_promotion,
      discount_percent: Math.round(rawPct),
      title: String(body.sitewide_promotion.title ?? current.sitewide_promotion?.title ?? 'Sitewide Sale').trim(),
      badge_label: String(body.sitewide_promotion.badge_label ?? '').trim(),
      announcement_text: String(body.sitewide_promotion.announcement_text ?? '').trim(),
      included_categories: Array.isArray(body.sitewide_promotion.included_categories)
        ? body.sitewide_promotion.included_categories
        : current.sitewide_promotion?.included_categories || [],
    }
  }

  if (Array.isArray(body.promotion_banners)) {
    updates.promotion_banners = body.promotion_banners.map((b, idx) => ({
      ...b,
      id: b.id || `bnr_${Date.now()}_${idx}`,
      title: String(b.title || '').trim(),
      subtitle: b.subtitle ? String(b.subtitle).trim() : '',
      badge_text: b.badge_text ? String(b.badge_text).trim() : '',
      cta_label: b.cta_label ? String(b.cta_label).trim() : '',
      cta_href: b.cta_href ? String(b.cta_href).trim() : '/products',
      coupon_code: b.coupon_code ? String(b.coupon_code).toUpperCase().trim() : '',
      placement_section: String(b.placement_section || 'top-strip'),
      theme: b.theme || 'gold',
      is_active: b.is_active !== false,
      sort_order: typeof b.sort_order === 'number' ? b.sort_order : idx + 1,
    }))
  }

  if (body.free_shipping_threshold_in_inr !== undefined) {
    const threshold = Math.max(0, Math.round(Number(body.free_shipping_threshold_in_inr || 0)))
    updates.free_shipping_threshold_in_inr = threshold
  }

  const saved = await saveSiteSettingsAsync(updates)
  return NextResponse.json({
    ok: true,
    sitewide_promotion: saved.settings.sitewide_promotion,
    promotion_banners: saved.settings.promotion_banners || [],
    free_shipping_threshold_in_inr: saved.settings.free_shipping_threshold_in_inr ?? 2999,
    persistedToSupabase: saved.persistedToSupabase,
    supabaseWarning: saved.supabaseWarning,
  })
}
