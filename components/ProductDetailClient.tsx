'use client'

import { useState, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import ProductCard from '@/components/ProductCard'
import { useCart } from '@/components/CartContext'
import type { Product, SiteSettings } from '@/lib/types'

interface ProductDetailClientProps {
  product: Product
  relatedProducts: Product[]
  recentlyViewed: Product[]
  settings: SiteSettings
}

export default function ProductDetailClient({
  product,
  relatedProducts,
  recentlyViewed,
  settings,
}: ProductDetailClientProps) {
  const router = useRouter()
  const { addItem } = useCart()
  // Collect real gallery images (1 to 5 images, deduped cleanly)
  const galleryImages = Array.from(
    new Set(
      [
        product.image_url,
        product.secondary_image_url,
        ...(product.additional_images || []),
      ].filter((u): u is string => Boolean(u && u.trim()))
    )
  ).slice(0, 5)

  const [selectedImage, setSelectedImage] = useState<string>(galleryImages[0] || product.image_url)
  // Exclude currently active main photo so sub-images only show the remaining 1-4 photos
  const subImages = galleryImages.filter((img) => img !== selectedImage)
  const [openAccordion, setOpenAccordion] = useState<string | null>('description')
  const [zoomActive, setZoomActive] = useState(false)
  const [zoomState, setZoomState] = useState<{
    cursorX: number
    cursorY: number
    stageW: number
    stageH: number
  }>({ cursorX: 0, cursorY: 0, stageW: 0, stageH: 0 })

  const canDesktopZoom = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    window.innerWidth > 900

  const updateZoomCoordinates = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const cursorX = Math.min(rect.width, Math.max(0, e.clientX - rect.left))
    const cursorY = Math.min(rect.height, Math.max(0, e.clientY - rect.top))
    setZoomState({
      cursorX,
      cursorY,
      stageW: rect.width,
      stageH: rect.height,
    })
  }

  const ZOOM_FACTOR = 1.5
  const lensW = Math.min(180, Math.round(zoomState.stageW * 0.34))
  const lensH = Math.min(135, Math.round(zoomState.stageH * 0.24))
  const lensLeft = Math.min(
    Math.max(0, zoomState.stageW - lensW),
    Math.max(0, zoomState.cursorX - lensW / 2)
  )
  const lensTop = Math.min(
    Math.max(0, zoomState.stageH - lensH),
    Math.max(0, zoomState.cursorY - lensH / 2)
  )
  const zoomTranslateX = zoomState.cursorX - lensLeft - zoomState.cursorX * ZOOM_FACTOR
  const zoomTranslateY = zoomState.cursorY - lensTop - zoomState.cursorY * ZOOM_FACTOR

  const handleMainImageEnter = (e: MouseEvent<HTMLDivElement>) => {
    if (!canDesktopZoom()) return
    setZoomActive(true)
    updateZoomCoordinates(e)
  }

  const handleMainImageMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!canDesktopZoom()) {
      if (zoomActive) setZoomActive(false)
      return
    }
    if (!zoomActive) setZoomActive(true)
    updateZoomCoordinates(e)
  }

  const handleMainImageLeave = () => {
    setZoomActive(false)
  }

  const toggleAccordion = (id: string) => {
    setOpenAccordion((prev) => (prev === id ? null : id))
  }

  const showPrices = settings.show_prices !== false
  const showWholesalePrices = settings.show_wholesale_prices !== false

  const originalPrice = product.compare_at_price
  const currentPrice = product.price || 0
  const hasDiscount = Boolean(originalPrice && originalPrice > currentPrice && currentPrice > 0)
  const discountPercent = hasDiscount && originalPrice
    ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
    : 0
  const savings = hasDiscount && originalPrice ? originalPrice - currentPrice : 0

  const unit = product.category === 'fabric' ? '/ Meter' : '/ Piece'
  const shopName = settings.business_name || 'Linen Galaxy'
  const whatsappNumber = settings.whatsapp_number?.replace(/[^0-9]/g, '') || '919798141494'

  const retailMessage = `Hello ${shopName}! I would like to order:
• Code: ${product.code}
• Product: ${product.title || product.description}
• Price: ₹${currentPrice ? currentPrice.toLocaleString('en-IN') : 'Contact'} ${unit}
Please share payment details and dispatch timeline.`

  const wholesaleMessage = `Hello ${shopName}! I am inquiring about Wholesale bulk rates for:
• Code: ${product.code}
• Product: ${product.title || product.description}
• Listed Wholesale: ₹${product.wholesale_price ? product.wholesale_price.toLocaleString('en-IN') : 'Contact'}
• Required MOQ: ${product.min_wholesale_qty || '10 Pieces'}
Please share roll/bundle availability and commercial invoice terms.`

  return (
    <div className="product-detail-container">
      
      {/* Editorial Breadcrumbs */}
      <div
        style={{
          padding: '20px 0 16px',
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: '#8A7B6D',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <Link href="/" style={{ color: '#8A7B6D', textDecoration: 'none' }}>
          HOME
        </Link>
        <span>/</span>
        <Link
          href={`/products?category=${encodeURIComponent(product.category || 'all')}`}
          style={{ color: '#8A7B6D', textDecoration: 'none' }}
        >
          {(product.category || 'COLLECTIONS').toUpperCase()}
        </Link>
        <span>/</span>
        <span style={{ color: '#1C1917' }}>{product.code}</span>
      </div>

      {/* Main Product Showcase (2-Column Responsive Editorial Grid) */}
      <div
        className="resp-grid-2"
        style={{
          alignItems: 'start',
          marginBottom: '64px',
        }}
      >
        {/* Left Column: Multi-Angle Editorial Gallery */}
        <div>
          {/* Main Active Photo + Hover 1.5x Magnifier Stage */}
          <div style={{ position: 'relative', marginBottom: '16px' }}>
            <div
              className="product-main-zoom-stage"
              onMouseEnter={handleMainImageEnter}
              onMouseMove={handleMainImageMove}
              onMouseLeave={handleMainImageLeave}
              style={{
                position: 'relative',
                width: '100%',
                paddingBottom: '130%',
                background: '#F7F5F0',
                borderRadius: '6px',
                overflow: 'hidden',
                border: '1px solid #ECE7E1',
                cursor: zoomActive ? 'zoom-in' : 'default',
              }}
            >
              <Image
                src={selectedImage}
                alt={product.title || product.description}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 680px"
                style={{ objectFit: 'cover' }}
              />

              {/* Inline 1.5x Rectangular Magnifier Loupe */}
              {zoomActive && zoomState.stageW > 0 && zoomState.stageH > 0 && (
                <div
                  className="product-zoom-lens"
                  aria-hidden="true"
                  style={{
                    left: `${lensLeft.toFixed(1)}px`,
                    top: `${lensTop.toFixed(1)}px`,
                    width: `${lensW}px`,
                    height: `${lensH}px`,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: `${zoomState.stageW}px`,
                      height: `${zoomState.stageH}px`,
                      transformOrigin: '0 0',
                      transform: `translate(${zoomTranslateX.toFixed(1)}px, ${zoomTranslateY.toFixed(1)}px) scale(${ZOOM_FACTOR})`,
                      pointerEvents: 'none',
                    }}
                  >
                    <Image
                      src={selectedImage}
                      alt=""
                      fill
                      sizes="1020px"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                  <span className="product-zoom-lens-badge">
                    <i className="fas fa-search-plus" />
                    <span>1.5x</span>
                  </span>
                </div>
              )}

              {/* Subtle Desktop Magnifier Hint */}
              <div className="product-zoom-hint" aria-hidden="true">
                <i className="fas fa-search-plus" />
                <span>{zoomActive ? '1.5x Zoom' : 'Hover to zoom'}</span>
              </div>

              {/* Badges Overlay */}
              <div
                style={{
                  position: 'absolute',
                  top: '16px',
                  left: '16px',
                  display: 'flex',
                  gap: '8px',
                  zIndex: 3,
                  flexWrap: 'wrap',
                  pointerEvents: 'none',
                }}
              >
                {product.is_out_of_stock && (
                  <span
                    style={{
                      background: '#111827',
                      color: '#F9FAFB',
                      padding: '4px 10px',
                      borderRadius: '3px',
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                    }}
                  >
                    Sold Out
                  </span>
                )}

                {(product.is_on_sale || hasDiscount) && (
                  <span
                    style={{
                      background: '#DC2626',
                      color: '#FFFFFF',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {discountPercent > 0 ? `SAVE ${discountPercent}%` : 'SALE'}
                  </span>
                )}

                {product.is_ndd && (
                  <span
                    style={{
                      background: '#047857',
                      color: '#FFFFFF',
                      padding: '4px 10px',
                      borderRadius: '3px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <i className="fas fa-bolt" style={{ fontSize: '10px' }}></i>
                    NDD Ready
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Sub-Image Strip (Shows remaining photos only — never duplicates active main image) */}
          {subImages.length > 0 && (
            <div
              className="product-detail-thumbs"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(4, subImages.length)}, minmax(0, 1fr))`,
                gap: '10px',
              }}
            >
              {subImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  aria-label={`View photo ${idx + 1} of ${subImages.length}`}
                  style={{
                    position: 'relative',
                    display: 'block',
                    width: '100%',
                    aspectRatio: '3 / 4',
                    background: '#F7F5F0',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    border: '1px solid #ECE7E1',
                    cursor: 'pointer',
                    padding: 0,
                    outline: 'none',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <Image
                    src={img}
                    alt={`${product.title || product.code} - Sub Photo ${idx + 1}`}
                    fill
                    sizes="160px"
                    style={{ objectFit: 'cover' }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Sticky Product Purchase Details (Unsticks on Mobile) */}
        <div
          className="product-detail-sticky"
          style={{
            background: '#FFFFFF',
            padding: '10px 0',
          }}
        >
          {/* Collection / Sub-type */}
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#8A7B6D',
              marginBottom: '8px',
            }}
          >
            {product.product_type || product.category} • CODE: {product.code}
          </div>

          {/* Product Title */}
          <h1
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: 'clamp(1.75rem, 3.5vw, 2.35rem)',
              fontWeight: 600,
              color: '#1C1917',
              lineHeight: 1.2,
              marginBottom: '12px',
            }}
          >
            {product.title || product.description}
          </h1>

          {/* Star Rating & Reviews */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
            <div style={{ display: 'flex', color: '#D97706', fontSize: '13px', gap: '3px' }}>
              <i className="fas fa-star"></i>
              <i className="fas fa-star"></i>
              <i className="fas fa-star"></i>
              <i className="fas fa-star"></i>
              <i className="fas fa-star-half-alt"></i>
            </div>
            <span style={{ fontSize: '12.5px', color: '#4B433E', fontWeight: 600 }}>
              {product.rating || 4.9}
            </span>
            <span style={{ fontSize: '12px', color: '#8A7B6D' }}>
              ({product.reviews_count || 24} customer reviews)
            </span>
          </div>

          {/* Pricing Deck */}
          <div
            style={{
              padding: '18px 0',
              borderTop: '1px solid #ECE7E1',
              borderBottom: '1px solid #ECE7E1',
              marginBottom: '22px',
            }}
          >
            {showPrices ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '2rem',
                      fontWeight: 700,
                      color: hasDiscount ? '#DC2626' : '#1C1917',
                      letterSpacing: '-0.02em',
                    }}
                  >
                    ₹{currentPrice ? currentPrice.toLocaleString('en-IN') : 'Contact for Price'}
                  </span>

                  {hasDiscount && (
                    <span
                      style={{
                        fontSize: '1.25rem',
                        color: '#9CA3AF',
                        textDecoration: 'line-through',
                        fontWeight: 400,
                      }}
                    >
                      ₹{originalPrice?.toLocaleString('en-IN')}
                    </span>
                  )}

                  {hasDiscount && (
                    <span
                      style={{
                        background: '#DC2626',
                        color: '#FFFFFF',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '4px 10px',
                        borderRadius: '4px',
                        letterSpacing: '0.04em',
                      }}
                    >
                      SAVE {discountPercent}% (₹{savings.toLocaleString('en-IN')} OFF)
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '12px', color: '#786F66', marginTop: '6px' }}>
                  Tax included. Next Day Dispatch (NDD) available across India.
                </div>

                {/* Out of Stock Notice */}
                {product.is_out_of_stock && (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '10px 14px',
                      background: '#FEF2F2',
                      border: '1px solid #FECACA',
                      borderRadius: '4px',
                      color: '#991B1B',
                      fontSize: '12.5px',
                      fontWeight: 600,
                    }}
                  >
                    <i className="fas fa-exclamation-circle" style={{ marginRight: '6px' }}></i>
                    Currently Out of Stock on Pit-Looms. Inquire below to reserve or order from the next loom run.
                  </div>
                )}

                {/* Wholesale Pricing Tier (Displayed ONLY when enabled sitewide) */}
                {showWholesalePrices && product.wholesale_price && (
                  <div
                    style={{
                      marginTop: '14px',
                      padding: '12px 16px',
                      background: '#FFFBEB',
                      border: '1px solid #FCD34D',
                      borderRadius: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#92400E' }}>
                        Wholesale Rate (Factory Price)
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#B45309' }}>
                        MOQ: {product.min_wholesale_qty || '10 Pieces'}
                      </span>
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#92400E', marginTop: '4px' }}>
                      ₹{product.wholesale_price.toLocaleString('en-IN')}{unit}
                    </div>
                    <div style={{ fontSize: '11px', color: '#78350F', marginTop: '2px' }}>
                      Direct pit-loom weaver pricing. GST invoice and commercial bulk bills provided.
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '12px 16px',
                  background: '#F3F4F6',
                  borderRadius: '4px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#374151',
                }}
              >
                Price on Request via WhatsApp
              </div>
            )}
          </div>

          {/* Quick Specifications Highlights */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '12px',
              marginBottom: '24px',
            }}
          >
            <div style={{ padding: '10px 14px', background: '#FAF9F6', borderRadius: '4px', border: '1px solid #ECE7E1' }}>
              <div style={{ fontSize: '10.5px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 600 }}>
                Weave Technique
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
                Handloom Pit-Loom
              </div>
            </div>

            <div style={{ padding: '10px 14px', background: '#FAF9F6', borderRadius: '4px', border: '1px solid #ECE7E1' }}>
              <div style={{ fontSize: '10.5px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 600 }}>
                Purity Certification
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
                100% Natural Fiber
              </div>
            </div>

            {product.gsm && (
              <div style={{ padding: '10px 14px', background: '#FAF9F6', borderRadius: '4px', border: '1px solid #ECE7E1' }}>
                <div style={{ fontSize: '10.5px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 600 }}>
                  Weave Count / GSM
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
                  {product.gsm}
                </div>
              </div>
            )}

            {product.weight && (
              <div style={{ padding: '10px 14px', background: '#FAF9F6', borderRadius: '4px', border: '1px solid #ECE7E1' }}>
                <div style={{ fontSize: '10.5px', color: '#8A7B6D', textTransform: 'uppercase', fontWeight: 600 }}>
                  Drape Weight
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917', marginTop: '2px' }}>
                  {product.weight}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons Deck */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '26px' }}>
            {/* Primary Order Online (or Out of Stock Restock Inquiry) */}
            {product.is_out_of_stock ? (
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello ${shopName}! I noticed that ${product.code} (${product.title || product.description}) is currently Out of Stock. Could you let me know when it will be re-woven on pit-looms or if an advance custom order can be placed?`)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  width: '100%',
                  padding: '16px 24px',
                  borderRadius: '4px',
                  background: '#374151',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#1F2937'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#374151'
                }}
              >
                <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '18px' }}></i>
                <span>Out of Stock — Inquire Restock / Loom Run</span>
              </a>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                {showPrices && currentPrice >= 1 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.75fr', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        addItem(product, 1, false)
                        router.push('/checkout')
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        width: '100%',
                        padding: '15px 18px',
                        borderRadius: '4px',
                        border: 'none',
                        background: '#B45309',
                        color: '#FFFFFF',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                      }}
                    >
                      <i className="fas fa-lock" style={{ fontSize: '13px' }}></i>
                      <span>Buy Now • ₹{currentPrice.toLocaleString('en-IN')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => addItem(product, 1, true)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        width: '100%',
                        padding: '15px 12px',
                        borderRadius: '4px',
                        border: '1px solid #1C1917',
                        background: '#FAF8F5',
                        color: '#1C1917',
                        fontSize: '12px',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                      }}
                    >
                      <i className="fas fa-shopping-bag" style={{ fontSize: '13px' }}></i>
                      <span>Add to Bag</span>
                    </button>
                  </div>
                )}
                <a
                  href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(retailMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    width: '100%',
                    padding: '15px 24px',
                    borderRadius: '4px',
                    background: '#1C1917',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#000000'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#1C1917'
                  }}
                >
                  <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '18px' }}></i>
                  <span>Order via WhatsApp</span>
                </a>

                {/* Clear Shipping & Cancellation Notice */}
                <div
                  style={{
                    padding: '10px 12px',
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                    borderRadius: '4px',
                    fontSize: '12px',
                    color: '#065F46',
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>
                    <i className="fas fa-shipping-fast" style={{ marginRight: '6px' }}></i>
                    Order will be shipped within 2–3 working days
                  </div>
                  <div style={{ fontSize: '11px', color: '#4B5563', marginTop: '3px' }}>
                    For returns where the company is not at fault, return shipping charges are borne by the customer.{' '}
                    <Link href="/policies/refund-cancellation" style={{ color: '#1C1917', fontWeight: 700, textDecoration: 'underline' }}>
                      Return Policy
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Wholesale Inquiry Button (Displayed ONLY when wholesale prices enabled) */}
            {showWholesalePrices && product.wholesale_price && (
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(wholesaleMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '14px 20px',
                  borderRadius: '4px',
                  background: '#FFFFFF',
                  color: '#92400E',
                  border: '1px solid #F59E0B',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#FEF3C7'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#FFFFFF'
                }}
              >
                <i className="fas fa-boxes" style={{ fontSize: '13px' }}></i>
                <span>Inquire Wholesale Bulk (MOQ: {product.min_wholesale_qty || '10 Pcs'})</span>
              </a>
            )}
          </div>

          {/* Trust & Safe Checkout Line (Linen World Exact Style) */}
          <div
            style={{
              padding: '14px 0',
              borderTop: '1px solid #ECE7E1',
              borderBottom: '1px solid #ECE7E1',
              marginBottom: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '11px',
                color: '#6E6259',
                fontWeight: 600,
                letterSpacing: '0.04em',
                marginBottom: '10px',
              }}
            >
              <i className="fas fa-lock" style={{ color: '#059669', fontSize: '12px' }}></i>
              <span>Guaranteed safe & secure checkout</span>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              {['UPI', 'GPay', 'PhonePe', 'Paytm', 'Visa', 'Mastercard', 'RuPay'].map((brand, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    color: '#6B7280',
                    background: '#F3F4F6',
                    padding: '3px 8px',
                    borderRadius: '3px',
                    border: '1px solid #E5E7EB',
                  }}
                >
                  {brand}
                </span>
              ))}
            </div>
          </div>

          {/* Accordion Drawers (Linen World Style) */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            
            {/* 1. Description Accordion */}
            <div style={{ borderBottom: '1px solid #ECE7E1' }}>
              <button
                onClick={() => toggleAccordion('description')}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px 0',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1C1917',
                }}
              >
                <span>Description</span>
                <i className={`fas fa-${openAccordion === 'description' ? 'minus' : 'plus'}`} style={{ fontSize: '11px', color: '#8A7B6D' }}></i>
              </button>
              {openAccordion === 'description' && (
                <div style={{ paddingBottom: '16px', fontSize: '13.5px', color: '#4B433E', lineHeight: 1.7 }}>
                  <p style={{ margin: '0 0 10px' }}>
                    {product.description}
                  </p>
                  <p style={{ margin: 0 }}>
                    Handcrafted in Bhagalpur by the master pit-loom weavers of {settings.parent_company || 'A S Handloom'}. Each piece reflects ancestral textile heritage, woven with unhurried precision and natural fibers for enduring drape and timeless elegance.
                  </p>
                </div>
              )}
            </div>

            {/* 2. Fabric & Care Accordion */}
            <div style={{ borderBottom: '1px solid #ECE7E1' }}>
              <button
                onClick={() => toggleAccordion('care')}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px 0',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1C1917',
                }}
              >
                <span>Fabric & Specifications</span>
                <i className={`fas fa-${openAccordion === 'care' ? 'minus' : 'plus'}`} style={{ fontSize: '11px', color: '#8A7B6D' }}></i>
              </button>
              {openAccordion === 'care' && (
                <div style={{ paddingBottom: '16px', fontSize: '13px', color: '#4B433E', lineHeight: 1.7 }}>
                  <ul style={{ margin: 0, paddingLeft: '18px' }}>
                    <li><strong>Fiber:</strong> 100% Pure Natural Handloom Weave ({product.product_type || product.category})</li>
                    <li><strong>Length:</strong> 6.5 Meters (Includes matched running blouse piece)</li>
                    <li><strong>Width:</strong> 44–46 Inches standard artisan width</li>
                    <li><strong>Care:</strong> Dry clean recommended for first wash. Store wrapped in pure unbleached cotton muslin bag. Iron on silk/low setting.</li>
                  </ul>
                </div>
              )}
            </div>

            {/* 3. Shipping & Delivery (NDD) */}
            <div style={{ borderBottom: '1px solid #ECE7E1' }}>
              <button
                onClick={() => toggleAccordion('shipping')}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px 0',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1C1917',
                }}
              >
                <span>Shipping & Delivery (NDD)</span>
                <i className={`fas fa-${openAccordion === 'shipping' ? 'minus' : 'plus'}`} style={{ fontSize: '11px', color: '#8A7B6D' }}></i>
              </button>
              {openAccordion === 'shipping' && (
                <div style={{ paddingBottom: '16px', fontSize: '13px', color: '#4B433E', lineHeight: 1.7 }}>
                  <p style={{ margin: '0 0 8px' }}>
                    <strong>Next Day Dispatch (NDD):</strong> In-stock orders are packed and dispatched from our Bhagalpur loft within 24 hours.
                  </p>
                  <p style={{ margin: '0 0 8px' }}>
                    <strong>Delivery Window:</strong> 3–5 business days across metro cities; 5–7 days for tier 2/3 cities across India.
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>Tracking:</strong> Complete real-time courier airway bill (AWB) sent immediately to your WhatsApp upon loft dispatch.
                  </p>
                </div>
              )}
            </div>

            {/* 4. Wholesale Inquiries */}
            <div style={{ borderBottom: '1px solid #ECE7E1' }}>
              <button
                onClick={() => toggleAccordion('wholesale')}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px 0',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#1C1917',
                }}
              >
                <span>Wholesale & Bulk Merchant Terms</span>
                <i className={`fas fa-${openAccordion === 'wholesale' ? 'minus' : 'plus'}`} style={{ fontSize: '11px', color: '#8A7B6D' }}></i>
              </button>
              {openAccordion === 'wholesale' && (
                <div style={{ paddingBottom: '16px', fontSize: '13px', color: '#4B433E', lineHeight: 1.7 }}>
                  <p style={{ margin: '0 0 8px' }}>
                    We supply certified handloom sarees and fabric yardage directly to boutiques, designers, and textile showrooms across India.
                  </p>
                  <ul style={{ margin: 0, paddingLeft: '18px' }}>
                    <li><strong>Minimum Order Quantity (MOQ):</strong> {product.min_wholesale_qty || '10 Pieces (or 50 Meters for yardage)'}</li>
                    <li><strong>Invoicing:</strong> Official GST billing with HSN classification (GSTIN: {settings.gstin || '10AJXPA6956B1ZD'})</li>
                    <li><strong>Custom Yardage:</strong> Custom colors and fabric lengths available on advance order.</li>
                  </ul>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Related Products: YOU MAY ALSO LIKE */}
      {relatedProducts.length > 0 && (
        <section style={{ padding: '60px 0 40px', borderTop: '1px solid #ECE7E1' }}>
          <div style={{ textAlign: 'center', marginBottom: '36px' }}>
            <h2
              style={{
                fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
                fontSize: '1.75rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: '#1C1917',
              }}
            >
              You May Also Like
            </h2>
            <div style={{ width: '40px', height: '1px', background: '#1C1917', margin: '12px auto 0' }} />
          </div>

          <div className="resp-cards-grid mobile-peek-strip">
            {relatedProducts.slice(0, 4).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                showPrices={showPrices}
                showWholesalePrices={showWholesalePrices}
              />
            ))}
          </div>
        </section>
      )}

      {/* RECENTLY VIEWED */}
      {recentlyViewed.length > 0 && (
        <section style={{ padding: '40px 0 80px' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <h2
              style={{
                fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
                fontSize: '1.5rem',
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: '#1C1917',
              }}
            >
              Recently Viewed
            </h2>
            <div style={{ width: '40px', height: '1px', background: '#1C1917', margin: '12px auto 0' }} />
          </div>

          <div className="resp-cards-grid mobile-peek-strip">
            {recentlyViewed.slice(0, 4).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                showPrices={showPrices}
                showWholesalePrices={showWholesalePrices}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Order Bar (Linen World Mobile Style) */}
      <div
        className="product-mobile-sticky-cta"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 990,
          padding: '10px 68px 10px 14px',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(10px)',
          borderTop: '1px solid #ECE7E1',
          boxShadow: '0 -6px 20px rgba(0, 0, 0, 0.06)',
          gap: '8px',
        }}
      >
        {!product.is_out_of_stock && showPrices && currentPrice >= 1 && (
          <button
            type="button"
            onClick={() => {
              addItem(product, 1, false)
              router.push('/checkout')
            }}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '12px 10px',
              borderRadius: '4px',
              border: 'none',
              background: '#B45309',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            <span>Buy Now</span>
          </button>
        )}
        <a
          href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(retailMessage)}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '12px 10px',
            borderRadius: '4px',
            background: '#1C1917',
            color: '#FFFFFF',
            fontSize: '11.5px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            textDecoration: 'none',
          }}
        >
          <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '14px' }}></i>
          <span>{product.is_out_of_stock ? 'Notify Me' : 'WhatsApp'}</span>
        </a>
      </div>

    </div>
  )
}
