import { createServerClient } from '@/lib/supabase/server'
import {
  deleteStoredCoupon,
  getSiteSettings,
  getStoredCoupons,
  updateSiteSettings,
  upsertStoredCoupon,
} from '@/lib/data/store-manager'
import { DEFAULT_SITE_SETTINGS } from '@/lib/data/site-settings'
import type { CouponRecord, SiteSettings } from '@/lib/types'

function normalizeSiteSettings(raw: Partial<SiteSettings> | null | undefined, fallback: SiteSettings): SiteSettings {
  const mergedSections = [...(raw?.homepage_sections || fallback.homepage_sections || [])]
  for (const defSec of DEFAULT_SITE_SETTINGS.homepage_sections) {
    if (!mergedSections.some((s) => s.id === defSec.id)) {
      mergedSections.push(defSec)
    }
  }

  return {
    ...DEFAULT_SITE_SETTINGS,
    ...fallback,
    ...(raw || {}),
    outlets:
      Array.isArray(raw?.outlets) && raw.outlets.length > 0
        ? raw.outlets
        : fallback.outlets || DEFAULT_SITE_SETTINGS.outlets,
    homepage_sections: mergedSections.sort((a, b) => a.sort_order - b.sort_order),
    policies: {
      ...(DEFAULT_SITE_SETTINGS.policies || {}),
      ...(fallback.policies || {}),
      ...(raw?.policies || {}),
    },
    sitewide_promotion: {
      ...DEFAULT_SITE_SETTINGS.sitewide_promotion!,
      ...(fallback.sitewide_promotion || {}),
      ...(raw?.sitewide_promotion || {}),
    },
    promotion_banners: Array.isArray(raw?.promotion_banners)
      ? raw.promotion_banners
      : fallback.promotion_banners || [],
    free_shipping_threshold_in_inr:
      typeof raw?.free_shipping_threshold_in_inr === 'number'
        ? raw.free_shipping_threshold_in_inr
        : fallback.free_shipping_threshold_in_inr ?? 2999,
  }
}

export async function getSiteSettingsAsync(): Promise<SiteSettings> {
  const local = getSiteSettings()

  try {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from('site_settings')
      .select('settings')
      .eq('id', 'default')
      .maybeSingle()

    if (!error && data?.settings && typeof data.settings === 'object') {
      return normalizeSiteSettings(data.settings as Partial<SiteSettings>, local)
    }
  } catch {
    // Fallback to local store-state.json if Supabase site_settings table is not yet created
  }

  return local
}

export async function saveSiteSettingsAsync(updates: Partial<SiteSettings>): Promise<{
  settings: SiteSettings
  persistedToSupabase: boolean
  supabaseWarning?: string
}> {
  const current = await getSiteSettingsAsync()
  const nextSettings = normalizeSiteSettings(updates, current)

  updateSiteSettings(nextSettings)

  let persistedToSupabase = false
  let supabaseWarning: string | undefined

  try {
    const supabase = await createServerClient()
    const { error } = await supabase.from('site_settings').upsert(
      {
        id: 'default',
        settings: nextSettings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    if (!error) {
      persistedToSupabase = true
    } else {
      supabaseWarning = error.message
    }
  } catch (err: unknown) {
    supabaseWarning = (err as Error)?.message || 'Supabase site_settings table unavailable'
  }

  return { settings: nextSettings, persistedToSupabase, supabaseWarning }
}

function mapRowToCoupon(row: Record<string, any>): CouponRecord {
  return {
    id: String(row.id),
    code: String(row.code || '').toUpperCase().trim(),
    title: String(row.title || ''),
    description: row.description ? String(row.description) : undefined,
    discount_type: row.discount_type === 'FIXED_INR' ? 'FIXED_INR' : 'PERCENTAGE',
    discount_value: Number(row.discount_value || 0),
    max_discount_in_inr:
      row.max_discount_in_inr !== null && row.max_discount_in_inr !== undefined
        ? Number(row.max_discount_in_inr)
        : undefined,
    min_order_in_inr:
      row.min_order_in_inr !== null && row.min_order_in_inr !== undefined
        ? Number(row.min_order_in_inr)
        : undefined,
    applies_to: row.applies_to === 'category' ? 'category' : 'all',
    category_slug: row.category_slug ? String(row.category_slug) : undefined,
    usage_limit:
      row.usage_limit !== null && row.usage_limit !== undefined
        ? Number(row.usage_limit)
        : undefined,
    used_count: Number(row.used_count || 0),
    starts_at: row.starts_at ? String(row.starts_at) : undefined,
    expires_at: row.expires_at ? String(row.expires_at) : undefined,
    is_active: row.is_active !== false,
    show_on_storefront: row.show_on_storefront !== false,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || row.created_at || new Date().toISOString()),
  }
}

export async function getCouponsAsync(): Promise<CouponRecord[]> {
  const local = getStoredCoupons()
  const byCode = new Map<string, CouponRecord>()

  for (const c of local) {
    byCode.set(c.code.toUpperCase().trim(), c)
  }

  try {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false })

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const mapped = mapRowToCoupon(row)
        byCode.set(mapped.code.toUpperCase().trim(), mapped)
      }
    }
  } catch {
    // Keep local store fallback
  }

  return Array.from(byCode.values()).sort((a, b) =>
    (b.created_at || '').localeCompare(a.created_at || '')
  )
}

export async function findCouponByCodeAsync(code: string): Promise<CouponRecord | null> {
  const normalized = code.toUpperCase().trim()
  if (!normalized) return null
  const all = await getCouponsAsync()
  return all.find((c) => c.code.toUpperCase().trim() === normalized) || null
}

export async function upsertCouponAsync(
  input: Partial<CouponRecord> & { code: string }
): Promise<{
  coupon: CouponRecord
  persistedToSupabase: boolean
  supabaseWarning?: string
}> {
  const now = new Date().toISOString()
  const existing = input.id
    ? (await getCouponsAsync()).find((c) => c.id === input.id)
    : await findCouponByCodeAsync(input.code)

  const normalized: CouponRecord = {
    id: input.id || existing?.id || `cpn_${Date.now()}`,
    code: input.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').trim(),
    title: (input.title ?? existing?.title ?? '').trim() || input.code.toUpperCase().trim(),
    description: input.description ?? existing?.description,
    discount_type: input.discount_type ?? existing?.discount_type ?? 'PERCENTAGE',
    discount_value: Number(input.discount_value ?? existing?.discount_value ?? 0),
    max_discount_in_inr:
      input.max_discount_in_inr !== undefined
        ? input.max_discount_in_inr
        : existing?.max_discount_in_inr,
    min_order_in_inr:
      input.min_order_in_inr !== undefined ? input.min_order_in_inr : existing?.min_order_in_inr,
    applies_to: input.applies_to ?? existing?.applies_to ?? 'all',
    category_slug:
      input.applies_to === 'category'
        ? input.category_slug || existing?.category_slug
        : undefined,
    usage_limit: input.usage_limit !== undefined ? input.usage_limit : existing?.usage_limit,
    used_count: input.used_count !== undefined ? input.used_count : existing?.used_count || 0,
    starts_at: input.starts_at !== undefined ? input.starts_at : existing?.starts_at,
    expires_at: input.expires_at !== undefined ? input.expires_at : existing?.expires_at,
    is_active: input.is_active !== undefined ? input.is_active : existing?.is_active ?? true,
    show_on_storefront:
      input.show_on_storefront !== undefined
        ? input.show_on_storefront
        : existing?.show_on_storefront ?? true,
    created_at: existing?.created_at || now,
    updated_at: now,
  }

  const savedLocal = upsertStoredCoupon(normalized)
  let persistedToSupabase = false
  let supabaseWarning: string | undefined

  try {
    const supabase = await createServerClient()
    const payload = {
      ...normalized,
      starts_at: normalized.starts_at || null,
      expires_at: normalized.expires_at || null,
      max_discount_in_inr: normalized.max_discount_in_inr || null,
      min_order_in_inr: normalized.min_order_in_inr || null,
      usage_limit: normalized.usage_limit || null,
      category_slug: normalized.category_slug || null,
    }
    const { error } = await supabase.from('coupons').upsert(payload, { onConflict: 'code' })
    if (!error) {
      persistedToSupabase = true
    } else {
      supabaseWarning = error.message
    }
  } catch (err: unknown) {
    supabaseWarning = (err as Error)?.message || 'Supabase coupons table unavailable'
  }

  return { coupon: savedLocal, persistedToSupabase, supabaseWarning }
}

export async function deleteCouponAsync(idOrCode: string): Promise<boolean> {
  const localDeleted = deleteStoredCoupon(idOrCode)
  let dbDeleted = false

  try {
    const supabase = await createServerClient()
    const { error: e1 } = await supabase.from('coupons').delete().eq('id', idOrCode)
    const { error: e2 } = await supabase.from('coupons').delete().eq('code', idOrCode.toUpperCase())
    if (!e1 || !e2) dbDeleted = true
  } catch {
    // Ignore DB failure
  }

  return localDeleted || dbDeleted
}

export async function incrementCouponUsageAsync(code: string): Promise<void> {
  const coupon = await findCouponByCodeAsync(code)
  if (!coupon) return
  await upsertCouponAsync({
    ...coupon,
    used_count: (coupon.used_count || 0) + 1,
  })
}

export async function getPromotionsPersistenceHealthAsync(): Promise<{
  siteSettingsReady: boolean
  couponsReady: boolean
}> {
  let siteSettingsReady = false
  let couponsReady = false

  try {
    const supabase = await createServerClient()
    const [settingsCheck, couponsCheck] = await Promise.all([
      supabase.from('site_settings').select('id').limit(1),
      supabase.from('coupons').select('id').limit(1),
    ])
    siteSettingsReady = !settingsCheck.error
    couponsReady = !couponsCheck.error
  } catch {
    // Ignore errors
  }

  return { siteSettingsReady, couponsReady }
}
