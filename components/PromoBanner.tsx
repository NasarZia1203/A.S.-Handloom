'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { PromotionBanner } from '@/lib/types'
import { BANNER_THEME_STYLES, getActiveBannersForSlot } from '@/lib/promotions/pricing'
import { useCountdownLabel, usePromotions } from '@/components/PromotionsContext'

interface SinglePromoBannerCardProps {
  banner: PromotionBanner
  compact?: boolean
}

export function SinglePromoBannerCard({ banner, compact = false }: SinglePromoBannerCardProps) {
  const [copied, setCopied] = useState(false)
  const countdown = useCountdownLabel(banner.ends_at)
  const palette = BANNER_THEME_STYLES[banner.theme || 'gold'] || BANNER_THEME_STYLES.gold

  const handleCopy = async () => {
    if (!banner.coupon_code) return
    try {
      await navigator.clipboard.writeText(banner.coupon_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div
      style={{
        background: palette.bg,
        color: palette.text,
        border: `1px solid ${palette.border}`,
        borderRadius: '10px',
        padding: compact ? '16px 20px' : '22px 28px',
        display: 'grid',
        gridTemplateColumns: banner.image_url ? 'minmax(0, 1fr) auto' : '1fr',
        alignItems: 'center',
        gap: '20px',
        boxShadow: '0 10px 30px rgba(28, 25, 23, 0.08)',
        position: 'relative',
        overflow: 'hidden',
      }}
      className={banner.image_url ? 'promo-banner-with-img' : undefined}
    >
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '8px',
          }}
        >
          {banner.badge_text && (
            <span
              style={{
                background: palette.badgeBg,
                color: palette.badgeText,
                padding: '3px 10px',
                borderRadius: '999px',
                fontSize: '10px',
                fontWeight: 800,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              {banner.badge_text}
            </span>
          )}
          {countdown && (
            <span
              style={{
                background: 'rgba(0, 0, 0, 0.24)',
                color: '#FFFFFF',
                padding: '3px 9px',
                borderRadius: '999px',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <i className="fas fa-clock" style={{ fontSize: '9px' }}></i>
              Ends in {countdown}
            </span>
          )}
        </div>

        <h3
          style={{
            margin: '0 0 6px',
            fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
            fontSize: compact ? 'clamp(1.15rem, 2.2vw, 1.5rem)' : 'clamp(1.35rem, 2.6vw, 1.85rem)',
            fontWeight: 700,
            lineHeight: 1.2,
            color: palette.text,
          }}
        >
          {banner.title}
        </h3>

        {banner.subtitle && (
          <p
            style={{
              margin: '0 0 14px',
              fontSize: compact ? '13px' : '14px',
              lineHeight: 1.55,
              color: palette.subtext,
              maxWidth: '680px',
            }}
          >
            {banner.subtitle}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {banner.cta_label && (
            <Link
              href={banner.cta_href || '/products'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 18px',
                borderRadius: '4px',
                background: palette.ctaBg,
                color: palette.ctaText,
                fontSize: '11.5px',
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                textDecoration: 'none',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
              }}
            >
              <span>{banner.cta_label}</span>
              <i className="fas fa-arrow-right" style={{ fontSize: '10px' }}></i>
            </Link>
          )}

          {banner.coupon_code && (
            <button
              type="button"
              onClick={handleCopy}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 13px',
                borderRadius: '4px',
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px dashed rgba(255, 255, 255, 0.55)',
                color: palette.text,
                fontSize: '11.5px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                cursor: 'pointer',
              }}
            >
              <span>CODE: {banner.coupon_code}</span>
              <i className={copied ? 'fas fa-check' : 'fas fa-copy'} style={{ fontSize: '11px' }}></i>
              <span style={{ fontSize: '10px', opacity: 0.9 }}>
                {copied ? 'Copied!' : 'Copy'}
              </span>
            </button>
          )}
        </div>
      </div>

      {banner.image_url && (
        <div
          style={{
            position: 'relative',
            width: compact ? '130px' : '180px',
            height: compact ? '96px' : '128px',
            borderRadius: '8px',
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            flexShrink: 0,
            background: '#FFFFFF',
          }}
        >
          <Image
            src={banner.image_url}
            alt={banner.title}
            fill
            sizes="200px"
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}
    </div>
  )
}

interface PromoBannerProps {
  slot: string
  initialBanners?: PromotionBanner[]
  compact?: boolean
}

export default function PromoBanner({ slot, initialBanners, compact = false }: PromoBannerProps) {
  const { banners, loaded } = usePromotions()
  const activeList = loaded
    ? getActiveBannersForSlot(banners, slot)
    : getActiveBannersForSlot(initialBanners, slot)

  if (activeList.length === 0) return null

  return (
    <div style={{ padding: compact ? '14px 0' : '22px 0' }}>
      <div className="container-lux" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {activeList.map((banner) => (
          <SinglePromoBannerCard key={banner.id} banner={banner} compact={compact} />
        ))}
      </div>
    </div>
  )
}
