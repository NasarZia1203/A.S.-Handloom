'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCart } from '@/components/CartContext'
import { usePromotions } from '@/components/PromotionsContext'

export default function CartDrawer() {
  const router = useRouter()
  const {
    items,
    totalCount,
    subtotal,
    totalSavings,
    setAppliedCouponCode,
    isCartOpen,
    setCartOpen,
    updateQuantity,
    removeItem,
  } = useCart()
  const { sitewidePromotion, featuredCoupons } = usePromotions()

  if (!isCartOpen) return null

  const whatsappSummary = items
    .map(
      (i) =>
        `• ${i.code} (${i.title}) × ${i.quantity} = ₹${(i.price * i.quantity).toLocaleString('en-IN')}`
    )
    .join('\n')
  const whatsappUrl = `https://wa.me/919798141494?text=${encodeURIComponent(
    `Hello A S Handloom! I would like to order from my Shopping Bag:\n${whatsappSummary}\n\nTotal: ₹${subtotal.toLocaleString(
      'en-IN'
    )}\nPlease confirm availability and dispatch.`
  )}`

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={() => setCartOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '410px',
          height: '100%',
          background: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.16)',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid #ECE7E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
                fontSize: '1.25rem',
                color: '#1C1917',
              }}
            >
              Shopping Bag ({totalCount})
            </h3>
            <div style={{ fontSize: '11px', color: '#047857', fontWeight: 600, marginTop: '2px' }}>
              <i className="fas fa-shipping-fast" style={{ marginRight: '5px' }}></i>
              FREE Standard Delivery in 4 to 6 working days
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            style={{
              background: '#FAF8F5',
              border: '1px solid #ECE7E1',
              borderRadius: '6px',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              color: '#1C1917',
            }}
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        {/* Cart Items */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 16px', color: '#6E6259' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: '#FAF8F5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px',
                  fontSize: '22px',
                  color: '#8A7B6D',
                }}
              >
                <i className="fas fa-shopping-bag"></i>
              </div>
              <div style={{ fontWeight: 600, color: '#1C1917', marginBottom: '6px' }}>
                Your shopping bag is empty
              </div>
              <p style={{ fontSize: '13px', margin: '0 0 18px' }}>
                Explore our handwoven Bhagalpuri sarees and linen yardage.
              </p>
              <Link
                href="/products"
                onClick={() => setCartOpen(false)}
                style={{
                  display: 'inline-block',
                  padding: '10px 20px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Browse Collections
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    gap: '12px',
                    paddingBottom: '14px',
                    borderBottom: '1px solid #F1EDE7',
                  }}
                >
                  <Link
                    href={`/products/${item.id}`}
                    onClick={() => setCartOpen(false)}
                    style={{
                      position: 'relative',
                      width: '68px',
                      height: '88px',
                      borderRadius: '4px',
                      overflow: 'hidden',
                      background: '#FAF8F5',
                      flexShrink: 0,
                      border: '1px solid #ECE7E1',
                    }}
                  >
                    <Image
                      src={item.image_url}
                      alt={item.title}
                      fill
                      sizes="68px"
                      style={{ objectFit: 'cover' }}
                    />
                  </Link>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                        alignItems: 'flex-start',
                      }}
                    >
                      <Link
                        href={`/products/${item.id}`}
                        onClick={() => setCartOpen(false)}
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: '#1C1917',
                          textDecoration: 'none',
                          lineHeight: 1.35,
                        }}
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.code}`}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#9CA3AF',
                          cursor: 'pointer',
                          padding: '2px',
                          fontSize: '12px',
                        }}
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </div>

                    <div style={{ fontSize: '11px', color: '#8A7B6D', marginTop: '2px' }}>
                      Code: <strong>{item.code}</strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: '10px',
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: '1px solid #D7D0C6',
                          borderRadius: '4px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          style={{
                            width: '26px',
                            height: '26px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            color: '#1C1917',
                            fontWeight: 700,
                          }}
                        >
                          -
                        </button>
                        <span style={{ padding: '0 8px', fontSize: '12px', fontWeight: 700 }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          style={{
                            width: '26px',
                            height: '26px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            color: '#1C1917',
                            fontWeight: 700,
                          }}
                        >
                          +
                        </button>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1C1917' }}>
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </div>
                        {item.compare_at_price && item.compare_at_price > item.price && (
                          <div style={{ fontSize: '11px', color: '#9CA3AF', textDecoration: 'line-through' }}>
                            ₹{(item.compare_at_price * item.quantity).toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div style={{ padding: '16px 20px', borderTop: '1px solid #ECE7E1', background: '#FAF8F5' }}>
            <div
              style={{
                marginBottom: '12px',
                padding: '9px 11px',
                borderRadius: '6px',
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#065F46' }}>
                <i className="fas fa-truck" style={{ marginRight: '6px' }}></i>
                Standard Delivery (4 to 6 working days)
              </span>
              <span
                style={{
                  background: '#047857',
                  color: '#FFFFFF',
                  padding: '2px 7px',
                  borderRadius: '4px',
                  fontSize: '10px',
                  fontWeight: 800,
                }}
              >
                FREE
              </span>
            </div>

            {featuredCoupons.length > 0 && (
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#6E6259', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>
                  Available Coupon Offers (Tap to apply at checkout)
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {featuredCoupons.slice(0, 3).map((cpn) => (
                    <button
                      key={cpn.id}
                      type="button"
                      onClick={() => {
                        setAppliedCouponCode(cpn.code)
                        setCartOpen(false)
                        router.push('/checkout')
                      }}
                      style={{
                        border: '1px dashed #B38728',
                        background: '#FFFBEB',
                        color: '#78350F',
                        borderRadius: '4px',
                        padding: '4px 8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {cpn.code} •{' '}
                      {cpn.discount_type === 'PERCENTAGE'
                        ? `${cpn.discount_value}% OFF`
                        : `₹${cpn.discount_value} OFF`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sitewidePromotion && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '11.5px', color: '#991B1B', fontWeight: 700 }}>
                <span>{sitewidePromotion.title}</span>
                <span>{sitewidePromotion.discount_percent}% OFF Applied</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
              <span style={{ color: '#6E6259', fontWeight: 600 }}>Subtotal</span>
              <span style={{ color: '#1C1917', fontWeight: 800, fontSize: '16px' }}>
                ₹{subtotal.toLocaleString('en-IN')}
              </span>
            </div>
            {totalSavings > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '12px', color: '#047857', fontWeight: 600 }}>
                <span>Total Savings</span>
                <span>- ₹{totalSavings.toLocaleString('en-IN')}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Link
                href="/checkout"
                onClick={() => setCartOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '13px 16px',
                  borderRadius: '4px',
                  background: '#1C1917',
                  color: '#FFFFFF',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                }}
              >
                <span>Proceed to Checkout</span>
                <i className="fas fa-arrow-right" style={{ fontSize: '11px' }}></i>
              </Link>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '11px 16px',
                  borderRadius: '4px',
                  background: '#FFFFFF',
                  color: '#1C1917',
                  border: '1px solid #D7D0C6',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                }}
              >
                <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '14px' }}></i>
                <span>Quick Order on WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
