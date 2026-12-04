'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Product } from '@/lib/types'
import { usePromotions } from '@/components/PromotionsContext'
import { getEffectiveProductPricing } from '@/lib/promotions/pricing'

interface ProductCardProps {
  product: Product
  variant?: 'saree' | 'fabric' | 'heritage' | 'suit'
  showPrices?: boolean
  showWholesalePrices?: boolean
  onImageClick?: (product: Product) => void
}

export default function ProductCard({
  product,
  showPrices = true,
}: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const { sitewidePromotion } = usePromotions()

  // Only load 2 images on the card: Primary + Secondary (instant swap on hover)
  const primaryImg = product.image_url
  const secondaryImg =
    [product.secondary_image_url, ...(product.additional_images || [])].find(
      (u): u is string => Boolean(u && u.trim() && u.trim() !== primaryImg?.trim())
    ) || ''

  const effective = getEffectiveProductPricing(product, sitewidePromotion)
  const originalPrice = effective.originalPrice
  const currentPrice = effective.effectivePrice
  const hasDiscount = effective.hasDiscount
  const discountPercent = effective.discountPercent

  const productUrl = `/products/${product.id}`
  const displayTitle = product.title || product.description

  return (
    <div
      className={`product-card-root${isHovered ? ' is-hovered' : ''}${product.is_out_of_stock ? ' is-oos' : ''}${secondaryImg ? ' has-secondary' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: 'transparent',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      {/* Clean Editorial Image Frame */}
      <div
        className="product-card-img-wrap"
        style={{
          position: 'relative',
          width: '100%',
          paddingBottom: '128%',
          background: '#F7F5F0',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
        <Link
          href={productUrl}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'block',
          }}
        >
          {/* Primary View */}
          <Image
            src={primaryImg}
            alt={displayTitle}
            fill
            sizes="(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 320px"
            className="product-card-img product-card-primary"
            style={{
              objectFit: 'cover',
              zIndex: 1,
              opacity: isHovered && secondaryImg ? 0 : product.is_out_of_stock ? 0.75 : undefined,
              filter: product.is_out_of_stock ? 'grayscale(70%)' : 'none',
            }}
          />

          {/* Secondary Hover View */}
          {secondaryImg && (
            <Image
              src={secondaryImg}
              alt={`${displayTitle} - Alternate View`}
              fill
              loading="eager"
              sizes="(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 320px"
              className="product-card-img product-card-secondary"
              style={{
                objectFit: 'cover',
                zIndex: 2,
                opacity: isHovered ? (product.is_out_of_stock ? 0.75 : 1) : undefined,
                filter: product.is_out_of_stock ? 'grayscale(70%)' : 'none',
              }}
            />
          )}
        </Link>

        {/* Minimal Top-Left Badge: OUT OF STOCK or SAVE % */}
        {(product.is_out_of_stock || product.is_on_sale || hasDiscount) && (
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              zIndex: 3,
              pointerEvents: 'none',
            }}
          >
            {product.is_out_of_stock ? (
              <span
                style={{
                  background: '#1C1917',
                  color: '#FFFFFF',
                  padding: '4px 9px',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  display: 'inline-block',
                }}
              >
                OUT OF STOCK
              </span>
            ) : (
              <span
                style={{
                  background: '#DC2626',
                  color: '#FFFFFF',
                  padding: '4px 10px',
                  borderRadius: '4px',
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  display: 'inline-block',
                }}
              >
                {discountPercent > 0 ? `SAVE ${discountPercent}%` : 'SALE'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Centered Minimal Title & Price */}
      <div
        className="product-card-body"
        style={{
          padding: '12px 6px 4px',
          textAlign: 'center',
        }}
      >
        <Link href={productUrl} style={{ textDecoration: 'none' }}>
          <h4
            className="product-card-title"
            style={{
              fontSize: '0.88rem',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#1C1917',
              lineHeight: 1.35,
              margin: '0 0 6px',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              transition: 'color 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#8A7B6D'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#1C1917'
            }}
          >
            {displayTitle}
          </h4>
        </Link>

        {showPrices && currentPrice > 0 ? (
          <div
            className="product-card-price-row"
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span
              className="product-card-price-val"
              style={{
                fontSize: '0.96rem',
                fontWeight: 600,
                color: hasDiscount ? '#DC2626' : '#1C1917',
              }}
            >
              ₹{currentPrice.toLocaleString('en-IN')}
            </span>
            {hasDiscount && (
              <span
                className="product-card-strike"
                style={{
                  fontSize: '0.92rem',
                  color: '#6B7280',
                  textDecoration: 'line-through',
                  fontWeight: 400,
                }}
              >
                ₹{originalPrice?.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        ) : (
          <div style={{ fontSize: '0.82rem', fontWeight: 500, color: '#6E6259' }}>
            Price on Request
          </div>
        )}
      </div>
    </div>
  )
}
