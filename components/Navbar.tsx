'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { ProductCategory } from '@/lib/types'
import { DEFAULT_CATEGORIES } from '@/lib/data/categories'
import { useCart } from '@/components/CartContext'
import { useCountdownLabel, usePromotions } from '@/components/PromotionsContext'

export default function Navbar() {
  const { totalCount, setCartOpen } = useCart()
  const { sitewidePromotion, featuredCoupons } = usePromotions()
  const sitewideCountdown = useCountdownLabel(sitewidePromotion?.ends_at)
  const [copiedBannerCoupon, setCopiedBannerCoupon] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [shopMegaOpen, setShopMegaOpen] = useState(false)
  const [mobileShopExpanded, setMobileShopExpanded] = useState(false)
  const [categories, setCategories] = useState<ProductCategory[]>(DEFAULT_CATEGORIES)
  const [customerSignedIn, setCustomerSignedIn] = useState(false)
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Fetch dynamic categories and customer session status
  useEffect(() => {
    async function loadNavMeta() {
      try {
        const res = await fetch('/api/categories')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setCategories(data.filter((c: ProductCategory) => c.is_active !== false))
          }
        }
      } catch (err) {
        console.warn('Failed to load dynamic categories in Navbar:', err)
      }
      try {
        const authRes = await fetch('/api/customer/auth', { cache: 'no-store' })
        if (authRes.ok) {
          const authData = await authRes.json()
          setCustomerSignedIn(Boolean(authData?.user))
        }
      } catch {}
    }
    loadNavMeta()

    const handleAuthSync = () => {
      fetch('/api/customer/auth', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          setCustomerSignedIn(Boolean(data?.user))
        })
        .catch(() => {})
    }
    window.addEventListener('ash-customer-auth-changed', handleAuthSync)
    return () => window.removeEventListener('ash-customer-auth-changed', handleAuthSync)
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 25)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Lock body scroll on mobile drawer
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const handleMouseEnterShop = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    setShopMegaOpen(true)
  }

  const handleMouseLeaveShop = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setShopMegaOpen(false)
    }, 150)
  }

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const href = e.currentTarget.getAttribute('href')
      if (href) {
        const hash = href.includes('#') ? '#' + href.split('#')[1] : null
        if (hash) {
          if (typeof window !== 'undefined') {
            if (window.location.pathname !== '/') {
              return
            }
            e.preventDefault()
            const target = document.querySelector(hash)
            if (target) {
              const offsetTop = (target as HTMLElement).offsetTop - 85
              window.scrollTo({ top: offsetTop, behavior: 'smooth' })
            }
          }
        }
      }
      setShopMegaOpen(false)
      setMenuOpen(false)
    },
    []
  )

  const leftNavItems = [
    { href: '/products?sale=true', label: 'CLEARANCE', isRed: true },
    { href: '/products?category=saree', label: 'BEST SELLERS' },
  ]

  const rightNavItems = [
    { href: '/track-order', label: 'TRACK ORDER', isRoute: true },
    { href: customerSignedIn ? '/account' : '/login', label: customerSignedIn ? 'ACCOUNT' : 'SIGN IN', isRoute: true },
  ]

  const colHeaderStyle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: '#1C1917',
    marginBottom: '14px',
    paddingBottom: '6px',
    borderBottom: '1px solid #ECE7E1',
    display: 'block',
  }

  return (
    <header
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        background: '#FFFFFF',
        transition: 'all 0.25s ease',
        boxShadow: scrolled ? '0 2px 12px rgba(0, 0, 0, 0.05)' : 'none',
      }}
    >
      {/* Top Announcement Bar (Dynamic Sitewide Sale or Default) */}
      <div
        className="navbar-announcement"
        style={{
          background: sitewidePromotion ? '#991B1B' : '#FAF8F5',
          borderBottom: sitewidePromotion ? '1px solid #7F1D1D' : '1px solid #ECE7E1',
          padding: '7px 16px',
          textAlign: 'center',
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: sitewidePromotion ? '#FFFFFF' : '#6E6259',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        {sitewidePromotion ? (
          <>
            <span style={{ fontWeight: 700 }}>
              {sitewidePromotion.announcement_text?.trim() ||
                `${sitewidePromotion.title} — ${sitewidePromotion.discount_percent}% OFF`}
            </span>
            {sitewideCountdown && (
              <span
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                }}
              >
                ENDS IN {sitewideCountdown}
              </span>
            )}
            {featuredCoupons[0] && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(featuredCoupons[0].code)
                    setCopiedBannerCoupon(true)
                    setTimeout(() => setCopiedBannerCoupon(false), 1800)
                  } catch {}
                }}
                style={{
                  background: '#FFFFFF',
                  color: '#991B1B',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '2px 9px',
                  fontSize: '10px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  cursor: 'pointer',
                }}
              >
                {copiedBannerCoupon
                  ? `COPIED ${featuredCoupons[0].code}!`
                  : `CODE: ${featuredCoupons[0].code}`}
              </button>
            )}
            <Link
              href="/products"
              style={{
                color: '#FDE68A',
                textDecoration: 'underline',
                fontWeight: 700,
                fontSize: '10px',
              }}
            >
              SHOP NOW
            </Link>
          </>
        ) : (
          <>
            <span>HANDWOVEN</span>
            <span style={{ opacity: 0.35 }}>•</span>
            <span>FREE DELIVERY IN 4–6 WORKING DAYS</span>
            <span style={{ opacity: 0.35 }}>•</span>
            <span>BEST PRICE</span>
          </>
        )}
      </div>

      {/* Main Luxury Header Bar */}
      <nav
        style={{
          borderBottom: '1px solid #ECE7E1',
          padding: scrolled ? '8px 0' : '14px 0',
          transition: 'padding 0.25s ease',
          background: '#FFFFFF',
          position: 'relative',
        }}
      >
        <div
          className="navbar-main-inner"
          style={{
            maxWidth: '1480px',
            margin: '0 auto',
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Left Column: Primary Navigation Links */}
          <div
            className="desktop-only"
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '26px',
            }}
          >
            {/* SHOP Item with Mega Menu Trigger */}
            <div
              onMouseEnter={handleMouseEnterShop}
              onMouseLeave={handleMouseLeaveShop}
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
            >
              <Link
                href="/products"
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#2D2825',
                  textDecoration: 'none',
                  padding: '8px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  borderBottom: shopMegaOpen ? '2px solid #1C1917' : '2px solid transparent',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>SHOP</span>
                <i className={`fas fa-chevron-${shopMegaOpen ? 'up' : 'down'}`} style={{ fontSize: '9px', opacity: 0.6 }}></i>
              </Link>
            </div>

            {leftNavItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={handleNavClick}
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: item.isRed ? '#DC2626' : '#2D2825',
                  textDecoration: 'none',
                  transition: 'color 0.2s ease',
                  padding: '8px 0',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = item.isRed ? '#991B1B' : '#B89668'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = item.isRed ? '#DC2626' : '#2D2825'
                }}
              >
                {item.label}
              </a>
            ))}
          </div>

          {/* Center Column: Text-Only Luxury Typography (No Image Logo) */}
          <div className="navbar-brand-wrap" style={{ textAlign: 'center', flexShrink: 0, padding: '0 16px' }}>
            <Link
              href="/"
              className="navbar-brand-link"
              style={{
                textDecoration: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <span
                className="navbar-brand-title"
                style={{
                  fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
                  fontSize: '1.48rem',
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  color: '#1C1917',
                  textTransform: 'uppercase',
                  lineHeight: 1.1,
                }}
              >
                A S HANDLOOM
              </span>
              <span
                className="navbar-brand-sub"
                style={{
                  fontSize: '0.58rem',
                  letterSpacing: '0.22em',
                  textTransform: 'uppercase',
                  color: '#8A7B6D',
                  fontWeight: 600,
                  marginTop: '3px',
                }}
              >
                PIT-LOOM HOUSE • ESTD. 2007 • BHAGALPUR
              </span>
            </Link>
          </div>

          {/* Right Column: Auxiliary Links & Order CTA */}
          <div
            className="desktop-only"
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '16px',
            }}
          >
            {rightNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleNavClick}
                style={{
                  fontSize: '11.5px',
                  fontWeight: 600,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: '#2D2825',
                  textDecoration: 'none',
                  transition: 'color 0.2s ease',
                  padding: '8px 0',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#B89668'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#2D2825'
                }}
              >
                {item.label}
              </Link>
            ))}

            {/* Shopping Bag / Cart Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${totalCount} items)`}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '4px',
                background: '#FAF8F5',
                border: '1px solid #E5DEC9',
                color: '#1C1917',
                fontSize: '11.5px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: 'pointer',
              }}
            >
              <i className="fas fa-shopping-bag" style={{ fontSize: '13px' }}></i>
              <span>Bag</span>
              {totalCount > 0 && (
                <span
                  style={{
                    background: '#B45309',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: 800,
                    minWidth: '18px',
                    height: '18px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 5px',
                  }}
                >
                  {totalCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile Bag & Hamburger Controls */}
          <div className="mobile-only-flex">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag (${totalCount} items)`}
              style={{
                position: 'relative',
                background: '#FAF8F5',
                border: '1px solid #E5DEC9',
                borderRadius: '6px',
                padding: '6px 9px',
                fontSize: '15px',
                color: '#1C1917',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <i className="fas fa-shopping-bag"></i>
              {totalCount > 0 && (
                <span
                  style={{
                    background: '#B45309',
                    color: '#FFFFFF',
                    fontSize: '9.5px',
                    fontWeight: 800,
                    minWidth: '16px',
                    height: '16px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                  }}
                >
                  {totalCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '22px',
                color: '#1C1917',
                cursor: 'pointer',
                padding: '6px',
              }}
            >
              <i className={`fas ${menuOpen ? 'fa-times' : 'fa-bars'}`}></i>
            </button>
          </div>
        </div>

        {/* Full-Width SHOP Mega Dropdown (Linen World Exact Structure) */}
        {shopMegaOpen && (
          <div
            onMouseEnter={handleMouseEnterShop}
            onMouseLeave={handleMouseLeaveShop}
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              maxHeight: 'calc(100vh - 90px)',
              overflowY: 'auto',
              background: '#FFFFFF',
              borderBottom: '1px solid #ECE7E1',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.08)',
              padding: '24px 0 28px',
              zIndex: 999,
              animation: 'megaFadeIn 0.2s ease',
            }}
          >
            <div
              style={{
                maxWidth: '1480px',
                margin: '0 auto',
                padding: '0 28px',
                display: 'grid',
                gridTemplateColumns: '1fr 1.05fr 1fr 1.05fr 1.25fr',
                gap: '24px',
                alignItems: 'start',
              }}
            >
              {/* Column 1: Handloom Sarees */}
              <div>
                {(() => {
                  const sareeCat = categories.find((c) => c.slug === 'saree')
                  if (!sareeCat) return null
                  return (
                    <div>
                      <Link
                        href={`/products?category=${sareeCat.slug}`}
                        onClick={() => setShopMegaOpen(false)}
                        style={{ textDecoration: 'none' }}
                      >
                        <span style={colHeaderStyle}>{sareeCat.name.toUpperCase()}</span>
                      </Link>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <Link
                          href={`/products?category=${sareeCat.slug}`}
                          onClick={() => setShopMegaOpen(false)}
                          className="mega-link"
                          style={{ fontWeight: 600 }}
                        >
                          All {sareeCat.name}
                        </Link>
                        {(sareeCat.types || []).map((type, idx) => (
                          <Link
                            key={idx}
                            href={`/products?category=${sareeCat.slug}&type=${encodeURIComponent(type.toLowerCase())}`}
                            onClick={() => setShopMegaOpen(false)}
                            className="mega-link"
                          >
                            {type}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Column 2: Pure Running Fabrics */}
              <div>
                {(() => {
                  const fabricCat = categories.find((c) => c.slug === 'fabric')
                  if (!fabricCat) return null
                  return (
                    <div>
                      <Link
                        href={`/products?category=${fabricCat.slug}`}
                        onClick={() => setShopMegaOpen(false)}
                        style={{ textDecoration: 'none' }}
                      >
                        <span style={colHeaderStyle}>{fabricCat.name.toUpperCase()}</span>
                      </Link>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <Link
                          href={`/products?category=${fabricCat.slug}`}
                          onClick={() => setShopMegaOpen(false)}
                          className="mega-link"
                          style={{ fontWeight: 600 }}
                        >
                          All {fabricCat.name}
                        </Link>
                        {(fabricCat.types || []).map((type, idx) => (
                          <Link
                            key={idx}
                            href={`/products?category=${fabricCat.slug}&type=${encodeURIComponent(type.toLowerCase())}`}
                            onClick={() => setShopMegaOpen(false)}
                            className="mega-link"
                          >
                            {type}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Column 3: Suits, Salwars & Dupattas */}
              <div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {categories
                    .filter((c) => (c.slug === 'suit-salwar' || c.slug === 'dupatta-stole') && c.is_active !== false)
                    .map((cat) => (
                      <div key={cat.id}>
                        <Link
                          href={`/products?category=${cat.slug}`}
                          onClick={() => setShopMegaOpen(false)}
                          style={{ textDecoration: 'none' }}
                        >
                          <span style={colHeaderStyle}>{cat.name.toUpperCase()}</span>
                        </Link>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <Link
                            href={`/products?category=${cat.slug}`}
                            onClick={() => setShopMegaOpen(false)}
                            className="mega-link"
                            style={{ fontWeight: 600 }}
                          >
                            All {cat.name}
                          </Link>
                          {(cat.types || []).map((type, idx) => (
                            <Link
                              key={idx}
                              href={`/products?category=${cat.slug}&type=${encodeURIComponent(type.toLowerCase())}`}
                              onClick={() => setShopMegaOpen(false)}
                              className="mega-link"
                            >
                              {type}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Column 4: Heritage Weaves (Chadar, Gamcha, Lungis & Other) */}
              <div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {categories
                    .filter(
                      (c) =>
                        ['chadar', 'gamcha', 'lungi'].includes(c.slug) ||
                        (!['saree', 'fabric', 'suit-salwar', 'dupatta-stole', 'chadar', 'gamcha', 'lungi'].includes(c.slug) &&
                          c.is_active !== false)
                    )
                    .map((cat) => (
                      <div key={cat.id}>
                        <Link
                          href={`/products?category=${cat.slug}`}
                          onClick={() => setShopMegaOpen(false)}
                          style={{ textDecoration: 'none' }}
                        >
                          <span style={colHeaderStyle}>{cat.name.toUpperCase()}</span>
                        </Link>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                          <Link
                            href={`/products?category=${cat.slug}`}
                            onClick={() => setShopMegaOpen(false)}
                            className="mega-link"
                            style={{ fontWeight: 600 }}
                          >
                            All {cat.name}
                          </Link>
                          {(cat.types || []).map((type, idx) => (
                            <Link
                              key={idx}
                              href={`/products?category=${cat.slug}&type=${encodeURIComponent(type.toLowerCase())}`}
                              onClick={() => setShopMegaOpen(false)}
                              className="mega-link"
                            >
                              {type}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Column 5: Dual Compact Promo Showcase Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                {/* Promo Card 1: Shop Sarees */}
                <Link
                  href="/products?category=saree"
                  onClick={() => setShopMegaOpen(false)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    textDecoration: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '3 / 4',
                      borderRadius: '4px',
                      overflow: 'hidden',
                      background: '#F5F5F4',
                      marginBottom: '8px',
                    }}
                  >
                    <Image
                      src="/assets/images/sarees/saree1.webp"
                      alt="Shop Handloom Sarees"
                      fill
                      sizes="(max-width: 1480px) 180px, 220px"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: '#1C1917',
                      textAlign: 'center',
                    }}
                  >
                    SHOP SAREES
                  </div>
                </Link>

                {/* Promo Card 2: Shop Fabrics */}
                <Link
                  href="/products?category=fabric"
                  onClick={() => setShopMegaOpen(false)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    textDecoration: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '3 / 4',
                      borderRadius: '4px',
                      overflow: 'hidden',
                      background: '#F5F5F4',
                      marginBottom: '8px',
                    }}
                  >
                    <Image
                      src="/assets/images/fabrics/fabric1.webp"
                      alt="Shop Pure Running Fabrics"
                      fill
                      sizes="(max-width: 1480px) 180px, 220px"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: '#1C1917',
                      textAlign: 'center',
                    }}
                  >
                    SHOP FABRICS
                  </div>
                </Link>
              </div>

            </div>
          </div>
        )}
      </nav>

      {/* Mobile Slide-Out Drawer */}
      {menuOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(28, 25, 23, 0.45)',
            backdropFilter: 'blur(4px)',
            zIndex: 1001,
          }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: '84%',
              maxWidth: '340px',
              height: '100%',
              background: '#FFFFFF',
              padding: '28px 22px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '-8px 0 30px rgba(0, 0, 0, 0.15)',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header with Text-Only Logo */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '26px' }}>
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
                    fontSize: '1.25rem',
                    fontWeight: 700,
                    letterSpacing: '0.16em',
                    color: '#1C1917',
                    textTransform: 'uppercase',
                  }}
                >
                  A S HANDLOOM
                </div>
                <div style={{ fontSize: '0.52rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#8A7B6D', marginTop: '2px' }}>
                  PIT-LOOM HOUSE • ESTD. 2007 • BHAGALPUR
                </div>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '20px', color: '#1C1917', cursor: 'pointer' }}
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Navigation Tree */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#1C1917', textDecoration: 'none' }}
              >
                Home
              </Link>

              {/* Mobile Expandable SHOP Accordion */}
              <div>
                <button
                  type="button"
                  onClick={() => setMobileShopExpanded(!mobileShopExpanded)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontSize: '13px',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: '#1C1917',
                    cursor: 'pointer',
                  }}
                >
                  <span>Shop Categories</span>
                  <i className={`fas fa-chevron-${mobileShopExpanded ? 'up' : 'down'}`} style={{ fontSize: '10px' }}></i>
                </button>

                {mobileShopExpanded && (
                  <div style={{ paddingLeft: '12px', marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px', borderLeft: '2px solid #ECE7E1' }}>
                    <Link
                      href="/products"
                      onClick={() => setMenuOpen(false)}
                      style={{ fontSize: '13px', color: '#1C1917', textDecoration: 'none', fontWeight: 700 }}
                    >
                      • Browse All Collections
                    </Link>
                    {categories.map((cat) => (
                      <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <Link
                          href={`/products?category=${cat.slug}`}
                          onClick={() => setMenuOpen(false)}
                          style={{ fontSize: '13px', color: '#1C1917', textDecoration: 'none', fontWeight: 600 }}
                        >
                          • {cat.name}
                        </Link>
                        {cat.types && cat.types.length > 0 && (
                          <div style={{ paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {cat.types.map((type, idx) => (
                              <Link
                                key={idx}
                                href={`/products?category=${cat.slug}&type=${encodeURIComponent(type.toLowerCase())}`}
                                onClick={() => setMenuOpen(false)}
                                style={{ fontSize: '12px', color: '#6E6259', textDecoration: 'none' }}
                              >
                                - {type}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Link
                href="/products?sale=true"
                onClick={() => setMenuOpen(false)}
                style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#DC2626', textDecoration: 'none' }}
              >
                Clearance & Flash Sale
              </Link>
              <Link
                href="/#ndd"
                onClick={handleNavClick}
                style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#047857', textDecoration: 'none' }}
              >
                Next Day Dispatch (NDD)
              </Link>
              <Link
                href="/#wholesale"
                onClick={handleNavClick}
                style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#1C1917', textDecoration: 'none' }}
              >
                Wholesale Manufacturing
              </Link>
              <Link
                href="/track-order"
                onClick={() => setMenuOpen(false)}
                style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#1C1917', textDecoration: 'none' }}
              >
                Track Order
              </Link>
              <Link
                href={customerSignedIn ? '/account' : '/login'}
                onClick={() => setMenuOpen(false)}
                style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#B45309', textDecoration: 'none' }}
              >
                {customerSignedIn ? 'My Account & Orders' : 'Customer Sign In'}
              </Link>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: '22px', borderTop: '1px solid #ECE7E1' }}>
              <a
                href="https://wa.me/919798141494?text=Hello%20Linen%20Galaxy!%20I%20would%20like%20to%20order%20handloom%20sarees%20and%20fabrics."
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '12px',
                  borderRadius: '4px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                }}
              >
                <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '16px' }}></i>
                <span>Direct WhatsApp Order</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
