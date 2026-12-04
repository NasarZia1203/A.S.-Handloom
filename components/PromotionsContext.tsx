'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { CouponRecord, PromotionBanner, SitewidePromotion } from '@/lib/types'
import { getActiveBannersForSlot, isSitewideSaleLive } from '@/lib/promotions/pricing'

export type PublicCouponSummary = Pick<
  CouponRecord,
  | 'id'
  | 'code'
  | 'title'
  | 'description'
  | 'discount_type'
  | 'discount_value'
  | 'max_discount_in_inr'
  | 'min_order_in_inr'
  | 'applies_to'
  | 'category_slug'
  | 'expires_at'
>

interface PromotionsContextValue {
  sitewidePromotion: SitewidePromotion | null
  banners: PromotionBanner[]
  featuredCoupons: PublicCouponSummary[]
  freeShippingThreshold: number
  loaded: boolean
  refreshPromotions: () => Promise<void>
  getBannersForSlot: (slot: string) => PromotionBanner[]
}

const PromotionsContext = createContext<PromotionsContextValue>({
  sitewidePromotion: null,
  banners: [],
  featuredCoupons: [],
  freeShippingThreshold: 2999,
  loaded: false,
  refreshPromotions: async () => {},
  getBannersForSlot: () => [],
})

export function PromotionsProvider({ children }: { children: React.ReactNode }) {
  const [sitewidePromotion, setSitewidePromotion] = useState<SitewidePromotion | null>(null)
  const [banners, setBanners] = useState<PromotionBanner[]>([])
  const [featuredCoupons, setFeaturedCoupons] = useState<PublicCouponSummary[]>([])
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(2999)
  const [loaded, setLoaded] = useState(false)

  const refreshPromotions = useCallback(async () => {
    try {
      const res = await fetch('/api/promotions', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      const livePromo = isSitewideSaleLive(data?.sitewide_promotion)
        ? (data.sitewide_promotion as SitewidePromotion)
        : null
      setSitewidePromotion(livePromo)
      setBanners(Array.isArray(data?.banners) ? data.banners : [])
      setFeaturedCoupons(Array.isArray(data?.featured_coupons) ? data.featured_coupons : [])
      if (typeof data?.free_shipping_threshold_in_inr === 'number') {
        setFreeShippingThreshold(data.free_shipping_threshold_in_inr)
      }
      setLoaded(true)
    } catch {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    refreshPromotions()
  }, [refreshPromotions])

  const getBannersForSlot = useCallback(
    (slot: string) => getActiveBannersForSlot(banners, slot),
    [banners]
  )

  const value = useMemo(
    () => ({
      sitewidePromotion,
      banners,
      featuredCoupons,
      freeShippingThreshold,
      loaded,
      refreshPromotions,
      getBannersForSlot,
    }),
    [
      sitewidePromotion,
      banners,
      featuredCoupons,
      freeShippingThreshold,
      loaded,
      refreshPromotions,
      getBannersForSlot,
    ]
  )

  return <PromotionsContext.Provider value={value}>{children}</PromotionsContext.Provider>
}

export function usePromotions() {
  return useContext(PromotionsContext)
}

export function useCountdownLabel(endsAt?: string | null): string | null {
  const [label, setLabel] = useState<string | null>(null)

  useEffect(() => {
    if (!endsAt || !endsAt.trim()) {
      setLabel(null)
      return
    }
    const targetMs = Date.parse(endsAt)
    if (!Number.isFinite(targetMs)) {
      setLabel(null)
      return
    }

    const compute = () => {
      const diff = targetMs - Date.now()
      if (diff <= 0) {
        setLabel(null)
        return
      }
      const totalSeconds = Math.floor(diff / 1000)
      const days = Math.floor(totalSeconds / 86400)
      const hours = Math.floor((totalSeconds % 86400) / 3600)
      const minutes = Math.floor((totalSeconds % 3600) / 60)
      const seconds = totalSeconds % 60
      const pad = (n: number) => String(n).padStart(2, '0')
      setLabel(
        days > 0
          ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
          : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      )
    }

    compute()
    const timer = setInterval(compute, 1000)
    return () => clearInterval(timer)
  }, [endsAt])

  return label
}
