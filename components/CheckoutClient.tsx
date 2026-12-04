'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { useCart } from '@/components/CartContext'
import type { OrderCustomerInfo } from '@/lib/notifications/order-alerts'
import useSWR from 'swr'
import CouponField from '@/components/CouponField'
import { requestJson } from '@/lib/coupons'
import type { CouponQuote } from '@/lib/types'

const CUSTOMER_STORAGE_KEY = 'ash_checkout_customer_v1'

interface RazorpayRedirectOptions {
  key: string
  amount: number
  currency: string
  name: string
  description: string
  order_id: string
  callback_url: string
  redirect: boolean
  prefill?: {
    name?: string
    email?: string
    contact?: string
  }
  notes?: Record<string, string>
  theme?: { color?: string }
  modal?: { ondismiss?: () => void }
}

function loadCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false)
      return
    }
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true)
      return
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    )
    if (existing) {
      existing.addEventListener(
        'load',
        () => resolve(Boolean((window as unknown as { Razorpay?: unknown }).Razorpay)),
        { once: true }
      )
      existing.addEventListener('error', () => resolve(false), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(Boolean((window as unknown as { Razorpay?: unknown }).Razorpay))
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

function CheckoutInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { items, subtotal, totalSavings, updateQuantity, removeItem, saveLastOrder } = useCart()

  const [customer, setCustomer] = useState<OrderCustomerInfo>({
    name: '',
    phone: '',
    email: '',
    address: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    notes: '',
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [processingOnline, setProcessingOnline] = useState(false)
  const [processingWhatsapp, setProcessingWhatsapp] = useState(false)
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)

  const cartItems = items.map((item) => ({ id: item.id, price: item.price, quantity: item.quantity }))
  const cartKey = JSON.stringify(cartItems)
  const { data: appliedQuote } = useSWR<CouponQuote>(
    appliedCouponCode ? `checkout-coupon:${appliedCouponCode}:${cartKey}` : null,
    () =>
      requestJson<CouponQuote>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: appliedCouponCode, items: cartItems }),
      })
  )
  const couponDiscount = appliedQuote?.valid ? appliedQuote.discount : 0
  const payableTotal = Math.max(0, subtotal - couponDiscount)
  const couponIssue = appliedCouponCode && appliedQuote && !appliedQuote.valid ? appliedQuote.message : couponError
  const couponBlockMessage = appliedCouponCode && !appliedQuote?.valid
    ? couponIssue ?? 'Checking your coupon. Please try again in a moment.'
    : null

  useEffect(() => {
    const gatewayError = searchParams.get('payment_error')
    if (gatewayError) {
      setFormError(gatewayError)
    }
  }, [searchParams])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          setCustomer((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {}

    // Pre-fill signed-in customer profile if fields are blank
    fetch('/api/customer/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCustomer((prev) => ({
            ...prev,
            name: prev.name || data.user.name || '',
            email: prev.email || data.user.email || '',
            phone: prev.phone || data.user.phone || '',
          }))
        }
      })
      .catch(() => {})
  }, [])

  const updateField = (key: keyof OrderCustomerInfo, value: string) => {
    setCustomer((prev) => {
      const updated = { ...prev, [key]: value }
      try {
        localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(updated))
      } catch {}
      return updated
    })
  }

  const validateCustomerForm = (): string | null => {
    if (!customer.name.trim()) return 'Please enter your Full Name.'
    const cleanDigits = customer.phone.replace(/[^0-9]/g, '')
    if (cleanDigits.length < 10) return 'Please enter a valid 10-digit Phone / WhatsApp number.'
    if (!customer.email.trim() || !customer.email.includes('@') || !customer.email.includes('.')) {
      return 'Please enter a valid Email Address for order updates & receipt.'
    }
    if (!customer.address.trim()) return 'Please enter your full House No. / Street Delivery Address.'
    if (!customer.city.trim()) return 'Please enter your City.'
    if (!customer.state.trim()) return 'Please enter your State.'
    const cleanPin = customer.pincode.replace(/[^0-9]/g, '')
    if (cleanPin.length !== 6) return 'Please enter a valid 6-digit PIN Code.'
    return null
  }

  const handleApplyCoupon = async (code: string) => {
    setCouponBusy(true)
    setCouponError(null)
    try {
      const quote = await requestJson<CouponQuote>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code, items: cartItems }),
      })
      if (quote.valid) setAppliedCouponCode(quote.code)
      else setCouponError(quote.message)
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Could not apply this coupon.')
    } finally {
      setCouponBusy(false)
    }
  }

  const handleRemoveCoupon = () => {
    setAppliedCouponCode(null)
    setCouponError(null)
  }

  const handlePayOnline = async () => {
    setFormError(null)
    if (couponBlockMessage) {
      setFormError(couponBlockMessage)
      return
    }
    const err = validateCustomerForm()
    if (err) {
      setFormError(err)
      return
    }
    const amountPaise = Math.round(payableTotal * 100)
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      setFormError('Minimum online order amount is ₹1.00.')
      return
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
    if (!keyId) {
      setFormError('Online payment key is not configured. Please use WhatsApp Order or contact support.')
      return
    }

    setProcessingOnline(true)
    try {
      const loaded = await loadCheckoutScript()
      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: RazorpayRedirectOptions) => { open: () => void }
        }
      ).Razorpay

      if (!loaded || !RazorpayCtor) {
        setFormError('Unable to load payment gateway script. Please check your internet connection.')
        setProcessingOnline(false)
        return
      }

      const itemsSummary = items
        .map((i) => `${i.code} x${i.quantity} (₹${i.price * i.quantity})`)
        .join(', ')
      const cleanAddress = [customer.address, customer.landmark].filter(Boolean).join(', ')

      const orderRes = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          couponCode: appliedCouponCode ?? '',
          receipt: `ash_${Date.now()}`.slice(0, 40),
          items: items.map((i) => ({
            id: i.id,
            code: i.code,
            title: i.title,
            image_url: i.image_url,
            quantity: i.quantity,
            price: i.price,
          })),
          notes: {
            customer_name: customer.name.trim(),
            customer_phone: customer.phone.trim(),
            customer_email: customer.email.trim(),
            shipping_address: cleanAddress,
            shipping_landmark: customer.landmark?.trim() || '',
            shipping_city: customer.city.trim(),
            shipping_state: customer.state.trim(),
            shipping_pincode: customer.pincode.trim(),
            order_notes: customer.notes?.trim() || '',
            items_summary: itemsSummary,
          },
        }),
      })

      const orderData = await orderRes.json().catch(() => ({}))
      if (!orderRes.ok || !orderData.order_id) {
        setFormError(orderData.error || 'Could not initiate payment order. Please try again.')
        setProcessingOnline(false)
        return
      }

      saveLastOrder({
        orderId: orderData.order_id,
        paymentMethod: 'ONLINE_RAZORPAY',
        amountInInr: payableTotal,
        items,
        customer,
        createdAt: new Date().toISOString(),
      })

      const rzp = new RazorpayCtor({
        key: keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'A S Handloom',
        description: itemsSummary.slice(0, 240) || 'A S Handloom Order',
        order_id: orderData.order_id,
        callback_url: `${window.location.origin}/api/razorpay-callback`,
        redirect: true,
        prefill: {
          name: customer.name.trim(),
          email: customer.email.trim(),
          contact: customer.phone.replace(/[^0-9]/g, '').slice(-10),
        },
        notes: {
          customer_name: customer.name.trim(),
          items_summary: itemsSummary.slice(0, 240),
        },
        theme: { color: '#1C1917' },
        modal: {
          ondismiss: () => {
            setProcessingOnline(false)
            setFormError('Payment was cancelled before completion. You can try again or order on WhatsApp.')
          },
        },
      })

      rzp.open()
    } catch {
      setFormError('Unexpected error starting payment. Please try again.')
      setProcessingOnline(false)
    }
  }

  const handleWhatsappOrder = async () => {
    setFormError(null)
    if (couponBlockMessage) {
      setFormError(couponBlockMessage)
      return
    }
    const err = validateCustomerForm()
    if (err) {
      setFormError(err)
      return
    }

    setProcessingWhatsapp(true)
    const waOrderId = `ASH-WA-${Date.now().toString().slice(-6)}`
    const fullAddress = [
      customer.address,
      customer.landmark,
      customer.city,
      customer.state,
      customer.pincode,
    ]
      .filter(Boolean)
      .join(', ')

    try {
      await fetch('/api/notify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: waOrderId,
          paymentMethod: 'WHATSAPP_ORDER',
          amountInInr: payableTotal,
          items: items.map((i) => ({
            code: i.code,
            title: i.title,
            quantity: i.quantity,
            price: i.price,
          })),
          customer,
        }),
      })
    } catch {
      // Proceed cleanly to WhatsApp even if notification fails
    }

    saveLastOrder({
      orderId: waOrderId,
      paymentMethod: 'WHATSAPP_ORDER',
      amountInInr: payableTotal,
      items,
      customer,
      createdAt: new Date().toISOString(),
    })

    const itemLines = items
      .map(
        (i) =>
          `• ${i.code} (${i.title}) × ${i.quantity} = ₹${(i.price * i.quantity).toLocaleString('en-IN')}`
      )
      .join('\n')

    const msg = `Hello A S Handloom! New Order via Website:\nRef: ${waOrderId}\n\nCustomer: ${customer.name}\nPhone: ${customer.phone}\nEmail: ${customer.email}\nAddress: ${fullAddress}${
      customer.notes ? `\nNotes: ${customer.notes}` : ''
    }\n\nItems:\n${itemLines}\n\n${appliedCouponCode ? `Coupon: ${appliedCouponCode} (-₹${couponDiscount.toLocaleString('en-IN')})\n` : ''}Total Payable: ₹${payableTotal.toLocaleString('en-IN')}`

    window.open(`https://wa.me/919798141494?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
    router.push(
      `/order-success?order_id=${encodeURIComponent(waOrderId)}&amount=${encodeURIComponent(
        String(subtotal)
      )}&method=whatsapp`
    )
  }

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid #D7D0C6',
    background: '#FFFFFF',
    fontSize: '13.5px',
    color: '#1C1917',
    outline: 'none',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: '#4B433E',
    marginBottom: '5px',
  }

  if (items.length === 0) {
    return (
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '70px 20px', textAlign: 'center' }}>
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: '#FAF8F5',
            border: '1px solid #ECE7E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 18px',
            fontSize: '24px',
            color: '#8A7B6D',
          }}
        >
          <i className="fas fa-shopping-bag"></i>
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
            fontSize: '1.9rem',
            color: '#1C1917',
            margin: '0 0 10px',
          }}
        >
          Your Shopping Bag is Empty
        </h1>
        <p style={{ color: '#6E6259', fontSize: '14px', lineHeight: 1.6, marginBottom: '26px' }}>
          Add handwoven sarees or linen fabrics to your bag before proceeding to checkout.
        </p>
        <Link
          href="/products"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '13px 26px',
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
          <span>Explore Handloom Catalog</span>
          <i className="fas fa-arrow-right" style={{ fontSize: '11px' }}></i>
        </Link>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 72px' }}>
      {/* Breadcrumb */}
      <div
        style={{
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: '#8A7B6D',
          marginBottom: '18px',
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <Link href="/" style={{ color: '#8A7B6D', textDecoration: 'none' }}>
          Home
        </Link>
        <span>/</span>
        <Link href="/products" style={{ color: '#8A7B6D', textDecoration: 'none' }}>
          Catalog
        </Link>
        <span>/</span>
        <span style={{ color: '#1C1917' }}>Checkout</span>
      </div>

      <h1
        style={{
          fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
          fontSize: 'clamp(1.65rem, 3vw, 2.25rem)',
          color: '#1C1917',
          margin: '0 0 8px',
        }}
      >
        Complete Your Order
      </h1>
      <p style={{ fontSize: '13.5px', color: '#6E6259', margin: '0 0 24px' }}>
        Enter your delivery address below and choose Online Payment or WhatsApp Order confirmation.
      </p>

      {formError && (
        <div
          role="alert"
          style={{
            marginBottom: '20px',
            padding: '12px 16px',
            borderRadius: '6px',
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            color: '#991B1B',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          <i className="fas fa-exclamation-circle" style={{ marginRight: '8px' }}></i>
          {formError}
        </div>
      )}

      <div className="checkout-layout-grid">
        {/* Left: Customer & Shipping Form */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #ECE7E1',
            borderRadius: '8px',
            padding: '24px',
          }}
        >
          <h2
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: '1.25rem',
              color: '#1C1917',
              margin: '0 0 18px',
              paddingBottom: '10px',
              borderBottom: '1px solid #F1EDE7',
            }}
          >
            Customer &amp; Delivery Address
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px' }}>
            <div>
              <label htmlFor="chk-name" style={labelStyle}>
                Full Name *
              </label>
              <input
                id="chk-name"
                type="text"
                value={customer.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Ayesha Khan"
                style={fieldStyle}
              />
            </div>

            <div>
              <label htmlFor="chk-phone" style={labelStyle}>
                Phone / WhatsApp Number *
              </label>
              <input
                id="chk-phone"
                type="tel"
                value={customer.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="10-digit mobile number"
                style={fieldStyle}
              />
            </div>
          </div>

          <div style={{ marginTop: '14px' }}>
            <label htmlFor="chk-email" style={labelStyle}>
              Email Address (For Receipt &amp; Tracking) *
            </label>
            <input
              id="chk-email"
              type="email"
              value={customer.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="name@example.com"
              style={fieldStyle}
            />
          </div>

          <div style={{ marginTop: '14px' }}>
            <label htmlFor="chk-address" style={labelStyle}>
              House No., Building, Street, Locality *
            </label>
            <textarea
              id="chk-address"
              rows={2}
              value={customer.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Full delivery address"
              style={{ ...fieldStyle, resize: 'vertical' }}
            />
          </div>

          <div style={{ marginTop: '14px' }}>
            <label htmlFor="chk-landmark" style={labelStyle}>
              Landmark / Area (Optional)
            </label>
            <input
              id="chk-landmark"
              type="text"
              value={customer.landmark || ''}
              onChange={(e) => updateField('landmark', e.target.value)}
              placeholder="Near main market, hospital, etc."
              style={fieldStyle}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
              gap: '14px',
              marginTop: '14px',
            }}
          >
            <div>
              <label htmlFor="chk-city" style={labelStyle}>
                City / Town *
              </label>
              <input
                id="chk-city"
                type="text"
                value={customer.city}
                onChange={(e) => updateField('city', e.target.value)}
                placeholder="City"
                style={fieldStyle}
              />
            </div>

            <div>
              <label htmlFor="chk-state" style={labelStyle}>
                State *
              </label>
              <input
                id="chk-state"
                type="text"
                value={customer.state}
                onChange={(e) => updateField('state', e.target.value)}
                placeholder="State"
                style={fieldStyle}
              />
            </div>

            <div>
              <label htmlFor="chk-pincode" style={labelStyle}>
                PIN Code *
              </label>
              <input
                id="chk-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={customer.pincode}
                onChange={(e) => updateField('pincode', e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="6-digit PIN"
                style={fieldStyle}
              />
            </div>
          </div>

          <div style={{ marginTop: '14px' }}>
            <label htmlFor="chk-notes" style={labelStyle}>
              Order Notes (Optional)
            </label>
            <input
              id="chk-notes"
              type="text"
              value={customer.notes || ''}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Any delivery timing or gift wrapping instructions"
              style={fieldStyle}
            />
          </div>
        </div>

        {/* Right: Bag Summary, Shipping Guarantee & Payment */}
        <div
          style={{
            background: '#FAF8F5',
            border: '1px solid #ECE7E1',
            borderRadius: '8px',
            padding: '22px',
          }}
        >
          <h2
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: '1.2rem',
              color: '#1C1917',
              margin: '0 0 16px',
              paddingBottom: '10px',
              borderBottom: '1px solid #E5DEC9',
            }}
          >
            Order Summary ({items.reduce((acc, i) => acc + i.quantity, 0)} Items)
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  gap: '10px',
                  paddingBottom: '12px',
                  borderBottom: '1px solid #ECE7E1',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '54px',
                    height: '70px',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    flexShrink: 0,
                    background: '#FFFFFF',
                    border: '1px solid #ECE7E1',
                  }}
                >
                  <Image src={item.image_url} alt={item.title} fill sizes="54px" style={{ objectFit: 'cover' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#1C1917', lineHeight: 1.3 }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '11px', color: '#8A7B6D', marginTop: '2px' }}>
                    Code: {item.code}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '4px',
                          border: '1px solid #D7D0C6',
                          background: '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        -
                      </button>
                      <span style={{ fontSize: '12px', fontWeight: 700 }}>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '4px',
                          border: '1px solid #D7D0C6',
                          background: '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#9CA3AF',
                          fontSize: '11px',
                          cursor: 'pointer',
                          marginLeft: '4px',
                        }}
                      >
                        Remove
                      </button>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1C1917' }}>
                      ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

                    <CouponField
            appliedCode={appliedCouponCode}
            discount={couponDiscount}
            error={couponIssue}
            busy={couponBusy}
            onApply={handleApplyCoupon}
            onRemove={handleRemoveCoupon}
          />

          {/* Totals */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', fontSize: '13.5px' }}>
            {totalSavings > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857', fontWeight: 600 }}>
                <span>Discount Savings</span>
                <span>- ₹{totalSavings.toLocaleString('en-IN')}</span>
              </div>
            )}
            {appliedCouponCode && couponDiscount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857', fontWeight: 600 }}>
                <span>Coupon {appliedCouponCode}</span>
                <span>- ₹{couponDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#6E6259' }}>
              <span>Shipping</span>
              <span style={{ color: '#047857', fontWeight: 700 }}>Tracked Pan-India</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '10px',
                borderTop: '1px solid #D7D0C6',
                fontSize: '17px',
                fontWeight: 800,
                color: '#1C1917',
              }}
            >
              <span>Total Payable</span>
              <span>₹{payableTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Shipping Guarantee & Return Policy Box */}
          <div
            style={{
              padding: '12px 14px',
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              borderRadius: '6px',
              color: '#065F46',
              fontSize: '12px',
              lineHeight: 1.5,
              marginBottom: '12px',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: '2px' }}>
              <i className="fas fa-truck" style={{ marginRight: '6px' }}></i>
              Order Dispatch: Ships within 2–3 working days
            </div>
            <div>Packed carefully from our Bhagalpur handloom house with live tracking shared on WhatsApp &amp; email.</div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              background: '#FFFFFF',
              border: '1px solid #ECE7E1',
              borderRadius: '6px',
              color: '#6E6259',
              fontSize: '11.5px',
              lineHeight: 1.5,
              marginBottom: '16px',
            }}
          >
            <strong>Cancellation &amp; Returns:</strong> Orders cannot be cancelled after dispatch. For returns initiated for reasons where the company is not at fault, return shipping charges are borne by the customer.{' '}
            <Link href="/policies/refund-cancellation" style={{ color: '#1C1917', fontWeight: 700, textDecoration: 'underline' }}>
              Read full policy
            </Link>
          </div>

          {/* Checkout Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={handlePayOnline}
              disabled={processingOnline || processingWhatsapp}
              style={{
                width: '100%',
                padding: '15px 20px',
                borderRadius: '4px',
                border: 'none',
                background: processingOnline ? '#57534E' : '#1C1917',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: processingOnline ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <i className={`fas ${processingOnline ? 'fa-spinner fa-spin' : 'fa-lock'}`}></i>
              <span>
                {processingOnline
                  ? 'Redirecting to Payment...'
                  : `Pay Online Now • ₹${payableTotal.toLocaleString('en-IN')}`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleWhatsappOrder}
              disabled={processingOnline || processingWhatsapp}
              style={{
                width: '100%',
                padding: '13px 20px',
                borderRadius: '4px',
                border: '1px solid #1C1917',
                background: '#FFFFFF',
                color: '#1C1917',
                fontSize: '12.5px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: processingWhatsapp ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '16px' }}></i>
              <span>{processingWhatsapp ? 'Submitting...' : 'Order via WhatsApp'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CheckoutClient() {
  return (
    <Suspense
      fallback={
        <div style={{ textAlign: 'center', padding: '120px 20px', color: '#8A7B6D' }}>
          Loading checkout...
        </div>
      }
    >
      <CheckoutInner />
    </Suspense>
  )
}
