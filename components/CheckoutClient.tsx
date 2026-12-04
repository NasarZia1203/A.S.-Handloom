'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { useCart } from '@/components/CartContext'
import { usePromotions } from '@/components/PromotionsContext'
import type { OrderCustomerInfo } from '@/lib/notifications/order-alerts'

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
  const {
    items,
    totalCount,
    subtotal,
    totalSavings,
    appliedCouponCode,
    setAppliedCouponCode,
    updateQuantity,
    removeItem,
    saveLastOrder,
  } = useCart()
  const { sitewidePromotion, featuredCoupons } = usePromotions()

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

  // Card accordions / inline drawers matching full-page Magic Checkout flow
  const [summaryExpanded, setSummaryExpanded] = useState(true)
  const [notesOpen, setNotesOpen] = useState(false)
  const [couponsExpanded, setCouponsExpanded] = useState(false)
  const [editingAddress, setEditingAddress] = useState(true)
  const [customerSignedIn, setCustomerSignedIn] = useState(false)
  const [signedInEmail, setSignedInEmail] = useState('')

  // Inline Email OTP Sign-In state for guest checkout
  const [otpStep, setOtpStep] = useState<'idle' | 'sent'>('idle')
  const [otpCode, setOtpCode] = useState('')
  const [otpSending, setOtpSending] = useState(false)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [otpInfo, setOtpInfo] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<'online' | 'whatsapp' | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(t)
  }, [resendCooldown])

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string
    title?: string
    discountInInr: number
  } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [applyingCoupon, setApplyingCoupon] = useState(false)

  const applyCouponByCode = useCallback(
    async (rawCode: string, silent = false) => {
      const code = rawCode.toUpperCase().trim()
      if (!code) {
        if (!silent) setCouponError('Please enter a coupon code.')
        return
      }
      if (items.length === 0) return

      setApplyingCoupon(true)
      if (!silent) setCouponError(null)
      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            items: items.map((i) => ({
              id: i.id,
              code: i.code,
              title: i.title,
              category: i.category,
              price: i.price,
              quantity: i.quantity,
            })),
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.valid) {
          setAppliedCoupon(null)
          if (silent) setAppliedCouponCode('')
          setCouponError(data.error || 'Coupon is not valid for this cart.')
          return
        }
        setAppliedCoupon({
          code: data.code,
          title: data.title,
          discountInInr: Number(data.discount_in_inr || 0),
        })
        setCouponInput(data.code)
        setAppliedCouponCode(data.code)
        setCouponError(null)
      } catch {
        if (!silent) setCouponError('Unable to verify coupon right now.')
      } finally {
        setApplyingCoupon(false)
      }
    },
    [items, setAppliedCouponCode]
  )

  useEffect(() => {
    if (appliedCouponCode && items.length > 0) {
      applyCouponByCode(appliedCouponCode, true)
    } else if (!appliedCouponCode) {
      setAppliedCoupon(null)
    }
    // Re-evaluate automatically when cart items/quantities update
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedCouponCode, subtotal, items.length])

  const couponDiscount = appliedCoupon ? appliedCoupon.discountInInr : 0
  const payableAmount = items.length > 0 ? Math.max(1, subtotal - couponDiscount) : 0
  const totalCombinedSavings = totalSavings + couponDiscount

  useEffect(() => {
    const gatewayError = searchParams.get('payment_error')
    if (gatewayError) {
      setFormError(gatewayError)
    }
  }, [searchParams])

  const isAddressComplete = (c: OrderCustomerInfo) => {
    const digits = c.phone.replace(/[^0-9]/g, '')
    const pin = c.pincode.replace(/[^0-9]/g, '')
    return Boolean(
      c.name.trim() &&
        digits.length >= 10 &&
        c.email.includes('@') &&
        c.email.includes('.') &&
        c.address.trim() &&
        c.city.trim() &&
        c.state.trim() &&
        pin.length === 6
    )
  }

  useEffect(() => {
    let loadedCustomer: OrderCustomerInfo | null = null
    try {
      const saved = localStorage.getItem(CUSTOMER_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          loadedCustomer = {
            name: parsed.name || '',
            phone: parsed.phone || '',
            email: parsed.email || '',
            address: parsed.address || '',
            landmark: parsed.landmark || '',
            city: parsed.city || '',
            state: parsed.state || '',
            pincode: parsed.pincode || '',
            notes: parsed.notes || '',
          }
          setCustomer(loadedCustomer)
          if (isAddressComplete(loadedCustomer)) {
            setEditingAddress(false)
          }
          if (loadedCustomer.notes) {
            setNotesOpen(true)
          }
        }
      }
    } catch {}

    fetch('/api/customer/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCustomerSignedIn(true)
          setSignedInEmail((data.user.email || '').toLowerCase())
          setCustomer((prev) => {
            const merged = {
              ...prev,
              name: prev.name || data.user.name || '',
              email: prev.email || data.user.email || '',
              phone: prev.phone || data.user.phone || '',
            }
            if (isAddressComplete(merged)) {
              setEditingAddress(false)
            }
            return merged
          })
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
    if (!customer.address.trim()) return 'Please enter your House No. / Street Delivery Address.'
    if (!customer.city.trim()) return 'Please enter your City.'
    if (!customer.state.trim()) return 'Please enter your State.'
    const cleanPin = customer.pincode.replace(/[^0-9]/g, '')
    if (cleanPin.length !== 6) return 'Please enter a valid 6-digit PIN Code.'
    return null
  }

  const needsOtpVerification =
    !customerSignedIn ||
    (Boolean(signedInEmail) && customer.email.trim().toLowerCase() !== signedInEmail)

  const sendCheckoutOtp = async (nextAction: 'online' | 'whatsapp' | null = null) => {
    setFormError(null)
    setOtpError(null)
    setOtpInfo(null)

    if (!customer.name.trim()) {
      setEditingAddress(true)
      setFormError('Please enter your Full Name before verifying your account.')
      return
    }
    if (customer.phone.replace(/[^0-9]/g, '').length < 10) {
      setEditingAddress(true)
      setFormError('Please enter a valid 10-digit Phone / WhatsApp number.')
      return
    }
    if (!customer.email.trim() || !customer.email.includes('@') || !customer.email.includes('.')) {
      setEditingAddress(true)
      setFormError('Please enter a valid Email Address to receive your sign-in OTP.')
      return
    }

    if (nextAction) setPendingAction(nextAction)
    setOtpSending(true)
    try {
      const res = await fetch('/api/customer/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          name: customer.name.trim(),
          phone: customer.phone.trim(),
          email: customer.email.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setOtpError(data.error || 'Could not send verification OTP.')
        return
      }
      setOtpStep('sent')
      setOtpCode('')
      setResendCooldown(30)
      setOtpInfo(`6-digit OTP sent to ${customer.email.trim()}. Enter it below to sign in & continue.`)
    } catch {
      setOtpError('Network error while sending OTP email.')
    } finally {
      setOtpSending(false)
    }
  }

  const verifyCheckoutOtp = async () => {
    setOtpError(null)
    const cleanOtp = otpCode.replace(/[^0-9]/g, '').trim()
    if (cleanOtp.length !== 6) {
      setOtpError('Please enter the 6-digit code sent to your email.')
      return
    }

    setOtpVerifying(true)
    try {
      const res = await fetch('/api/customer/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          email: customer.email.trim(),
          name: customer.name.trim(),
          phone: customer.phone.trim(),
          otp: cleanOtp,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        setOtpError(data.error || 'Invalid verification code.')
        return
      }

      setCustomerSignedIn(true)
      setSignedInEmail((data.user?.email || customer.email).trim().toLowerCase())
      setOtpStep('idle')
      setOtpCode('')
      setOtpError(null)
      setOtpInfo(null)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ash-customer-auth-changed'))
      }

      const actionToRun = pendingAction
      setPendingAction(null)
      if (actionToRun === 'online') {
        await executePayOnline()
      } else if (actionToRun === 'whatsapp') {
        await executeWhatsappOrder()
      }
    } catch {
      setOtpError('Unable to verify code. Please try again.')
    } finally {
      setOtpVerifying(false)
    }
  }

  const executePayOnline = async () => {
    setFormError(null)
    const err = validateCustomerForm()
    if (err) {
      setEditingAddress(true)
      setFormError(err)
      return
    }
    const amountPaise = Math.round(payableAmount * 100)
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
          receipt: `ash_${Date.now()}`.slice(0, 40),
          coupon_code: appliedCoupon?.code || undefined,
          items: items.map((i) => ({
            id: i.id,
            code: i.code,
            title: i.title,
            image_url: i.image_url,
            category: i.category,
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
        amountInInr: payableAmount,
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
        theme: { color: '#111827' },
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

  const handlePayOnline = async () => {
    setFormError(null)
    const err = validateCustomerForm()
    if (err) {
      setEditingAddress(true)
      setFormError(err)
      return
    }
    if (needsOtpVerification) {
      await sendCheckoutOtp('online')
      return
    }
    await executePayOnline()
  }

  const executeWhatsappOrder = async () => {
    setFormError(null)
    const err = validateCustomerForm()
    if (err) {
      setEditingAddress(true)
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
          amountInInr: payableAmount,
          couponCode: appliedCoupon?.code || undefined,
          items: items.map((i) => ({
            id: i.id,
            code: i.code,
            title: i.title,
            category: i.category,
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
      amountInInr: payableAmount,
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

    const couponLine = appliedCoupon
      ? `\nCoupon (${appliedCoupon.code}): -₹${appliedCoupon.discountInInr.toLocaleString('en-IN')}`
      : ''

    const msg = `Hello A S Handloom! New Order via Website:\nRef: ${waOrderId}\n\nCustomer: ${customer.name}\nPhone: ${customer.phone}\nEmail: ${customer.email}\nAddress: ${fullAddress}${
      customer.notes ? `\nNotes: ${customer.notes}` : ''
    }\n\nItems:\n${itemLines}${couponLine}\nDelivery: FREE (Standard 4–6 working days)\n\nTotal Payable: ₹${payableAmount.toLocaleString('en-IN')}`

    window.open(`https://wa.me/919798141494?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
    router.push(
      `/order-success?order_id=${encodeURIComponent(waOrderId)}&amount=${encodeURIComponent(
        String(payableAmount)
      )}&method=whatsapp`
    )
  }

  const handleWhatsappOrder = async () => {
    setFormError(null)
    const err = validateCustomerForm()
    if (err) {
      setEditingAddress(true)
      setFormError(err)
      return
    }
    if (needsOtpVerification) {
      await sendCheckoutOtp('whatsapp')
      return
    }
    await executeWhatsappOrder()
  }

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 11px',
    borderRadius: '8px',
    border: '1px solid #D1D5DB',
    background: '#FFFFFF',
    fontSize: '13px',
    color: '#111827',
    outline: 'none',
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '10.5px',
    fontWeight: 700,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#4B5563',
    marginBottom: '4px',
  }

  if (items.length === 0) {
    return (
      <div style={{ maxWidth: '580px', margin: '0 auto', padding: '70px 20px', textAlign: 'center' }}>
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
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.9rem', color: '#1C1917', margin: '0 0 10px' }}>
          Your Checkout Bag is Empty
        </h1>
        <p style={{ color: '#6E6259', fontSize: '14px', margin: '0 0 24px' }}>
          Add sarees or pure linen fabrics to your bag to proceed to checkout. Enjoy FREE Standard Delivery in 4 to 6 working days.
        </p>
        <Link
          href="/products"
          style={{
            display: 'inline-block',
            padding: '13px 28px',
            background: '#1C1917',
            color: '#FFFFFF',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            textDecoration: 'none',
          }}
        >
          Browse Collections
        </Link>
      </div>
    )
  }

  const addressPreviewLine = [customer.address, customer.landmark].filter(Boolean).join(', ')
  const addressSubLine = [customer.name, customer.phone, customer.city, customer.pincode]
    .filter(Boolean)
    .join(' • ')

  return (
    <div style={{ background: '#F6F5F2', minHeight: 'calc(100vh - 105px)', padding: '24px 14px 72px' }}>
      <div
        style={{
          maxWidth: '580px',
          margin: '0 auto',
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #E5E7EB',
          boxShadow: '0 14px 40px rgba(17, 24, 39, 0.08)',
          overflow: 'hidden',
        }}
      >
        {/* Top Branded Header Strip */}
        <div
          style={{
            background: '#0F0E0D',
            color: '#FFFFFF',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <Link
              href="/products"
              aria-label="Back to catalog"
              style={{
                color: '#FFFFFF',
                fontSize: '16px',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
              }}
            >
              <i className="fas fa-arrow-left"></i>
            </Link>

            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                background: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              <Image
                src="/assets/images/as-handloom-logo.png"
                alt="A S Handloom"
                width={34}
                height={34}
                style={{ width: 'auto', height: '32px', objectFit: 'contain' }}
              />
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '0.03em', lineHeight: 1.2 }}>
                A S HANDLOOM
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#D1D5DB', marginTop: '2px' }}>
                <i className="fas fa-shield-alt" style={{ color: '#22C55E', fontSize: '11px' }}></i>
                <span>Razorpay Trusted Business</span>
              </div>
            </div>
          </div>

          <Link
            href={customerSignedIn ? '/account' : '/login'}
            title={customerSignedIn ? 'My Account' : 'Sign In'}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.14)',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              textDecoration: 'none',
              fontSize: '13px',
              flexShrink: 0,
            }}
          >
            <i className="fas fa-user"></i>
          </Link>
        </div>

        {/* Mint-Green Savings Callout Banner */}
        {totalCombinedSavings > 0 && (
          <div
            style={{
              background: 'linear-gradient(90deg, #DCFCE7 0%, #F0FDF4 100%)',
              borderBottom: '1px solid #BBF7D0',
              padding: '10px 16px',
              textAlign: 'center',
              fontSize: '12.5px',
              fontWeight: 700,
              color: '#047857',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
            }}
          >
            <i className="fas fa-tag" style={{ fontSize: '11px' }}></i>
            <span>You have saved ₹{totalCombinedSavings.toLocaleString('en-IN')} so far</span>
          </div>
        )}

        {/* Stacked Checkout Body Cards */}
        <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px', background: '#F8F9FA' }}>
          {formError && (
            <div
              style={{
                padding: '10px 13px',
                borderRadius: '10px',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                fontSize: '12.5px',
                fontWeight: 600,
              }}
            >
              <i className="fas fa-exclamation-circle" style={{ marginRight: '6px' }}></i>
              {formError}
            </div>
          )}

          {/* CARD 1: Order Summary & Order Instructions */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '12px',
              border: '1px solid #E5E7EB',
              padding: '14px',
            }}
          >
            <button
              type="button"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                color: '#111827',
              }}
            >
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>
                Order summary <span style={{ color: '#6B7280', fontWeight: 500 }}>• {totalCount} {totalCount === 1 ? 'item' : 'items'}</span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                {!summaryExpanded && <span>₹{subtotal.toLocaleString('en-IN')}</span>}
                <i className={`fas fa-chevron-${summaryExpanded ? 'up' : 'down'}`} style={{ fontSize: '11px', color: '#6B7280' }}></i>
              </div>
            </button>

            {summaryExpanded && (
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      paddingBottom: '10px',
                      borderBottom: '1px solid #F3F4F6',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          position: 'relative',
                          width: '44px',
                          height: '44px',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          background: '#F3F4F6',
                          flexShrink: 0,
                          border: '1px solid #E5E7EB',
                        }}
                      >
                        <Image
                          src={item.image_url}
                          alt={item.title}
                          fill
                          sizes="48px"
                          style={{ objectFit: 'cover' }}
                        />
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#111827',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.title}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '4px',
                              border: '1px solid #D1D5DB',
                              background: '#FFFFFF',
                              fontSize: '11px',
                              cursor: 'pointer',
                            }}
                          >
                            -
                          </button>
                          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#374151' }}>
                            Qty {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '4px',
                              border: '1px solid #D1D5DB',
                              background: '#FFFFFF',
                              fontSize: '11px',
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
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', justifyContent: 'flex-end' }}>
                        {item.compare_at_price && item.compare_at_price > item.price && (
                          <span style={{ fontSize: '11.5px', color: '#9CA3AF', textDecoration: 'line-through' }}>
                            ₹{(item.compare_at_price * item.quantity).toLocaleString('en-IN')}
                          </span>
                        )}
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#111827' }}>
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Order instructions pill */}
                <div>
                  <button
                    type="button"
                    onClick={() => setNotesOpen((prev) => !prev)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      background: '#F9FAFB',
                      color: '#4B5563',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <i className="fas fa-pen" style={{ fontSize: '10px' }}></i>
                    <span>{customer.notes ? 'Edit order instructions' : 'Order instructions'}</span>
                  </button>

                  {notesOpen && (
                    <textarea
                      rows={2}
                      value={customer.notes || ''}
                      onChange={(e) => updateField('notes', e.target.value)}
                      placeholder="Gift wrap, delivery gate timing, or weave cut notes..."
                      style={{ ...fieldStyle, marginTop: '8px', resize: 'vertical' }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* CARD 2: Coupons & Offers Row */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '12px',
              border: '1px solid #E5E7EB',
              padding: '13px 14px',
            }}
          >
            <button
              type="button"
              onClick={() => setCouponsExpanded((prev) => !prev)}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: '#10B981',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  %
                </span>

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827' }}>
                    {appliedCoupon ? (
                      <>
                        Save ₹{appliedCoupon.discountInInr.toLocaleString('en-IN')} with{' '}
                        <span style={{ color: '#047857' }}>{appliedCoupon.code}</span>
                      </>
                    ) : featuredCoupons[0] ? (
                      <>Save with {featuredCoupons[0].code}</>
                    ) : (
                      'Apply Coupon / Promo Code'
                    )}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#6B7280', marginTop: '1px' }}>
                    {featuredCoupons.length > 0
                      ? `${featuredCoupons.length} ${featuredCoupons.length === 1 ? 'coupon' : 'coupons'} available`
                      : 'Enter discount code'}
                  </div>
                </div>
              </div>

              <i
                className={`fas fa-chevron-${couponsExpanded ? 'up' : 'right'}`}
                style={{ fontSize: '11.5px', color: '#6B7280', flexShrink: 0 }}
              ></i>
            </button>

            {(couponsExpanded || Boolean(couponError)) && (
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #F3F4F6' }}>
                {appliedCoupon ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 11px',
                      borderRadius: '8px',
                      background: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                      color: '#065F46',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    <span>
                      <i className="fas fa-check-circle" style={{ marginRight: '6px' }}></i>
                      {appliedCoupon.code} applied (-₹{appliedCoupon.discountInInr.toLocaleString('en-IN')})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null)
                        setAppliedCouponCode('')
                        setCouponInput('')
                        setCouponError(null)
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#991B1B',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase())
                        if (couponError) setCouponError(null)
                      }}
                      placeholder="Enter coupon code (e.g. SILK15)"
                      style={{ ...fieldStyle, textTransform: 'uppercase', fontWeight: 700 }}
                    />
                    <button
                      type="button"
                      disabled={applyingCoupon}
                      onClick={() => applyCouponByCode(couponInput)}
                      style={{
                        padding: '0 16px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#111827',
                        color: '#FFFFFF',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: applyingCoupon ? 'wait' : 'pointer',
                      }}
                    >
                      {applyingCoupon ? '...' : 'Apply'}
                    </button>
                  </div>
                )}

                {couponError && (
                  <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#DC2626', fontWeight: 600 }}>
                    {couponError}
                  </div>
                )}

                {!appliedCoupon && featuredCoupons.length > 0 && (
                  <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {featuredCoupons.map((cpn) => (
                      <button
                        key={cpn.id}
                        type="button"
                        onClick={() => applyCouponByCode(cpn.code)}
                        style={{
                          border: '1px dashed #B38728',
                          background: '#FFFBEB',
                          color: '#78350F',
                          borderRadius: '6px',
                          padding: '5px 9px',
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
                )}
              </div>
            )}
          </div>

          {/* CARD 3: Delivery Address + Account OTP Sign-In + Static Free Standard Delivery */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '12px',
              border: '1px solid #E5E7EB',
              overflow: 'hidden',
            }}
          >
            {/* Account Verification Status Banner */}
            <div
              style={{
                padding: '10px 14px',
                background: !needsOtpVerification ? '#ECFDF5' : '#FFFBEB',
                borderBottom: `1px solid ${!needsOtpVerification ? '#A7F3D0' : '#FDE68A'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: !needsOtpVerification ? '#065F46' : '#92400E',
              }}
            >
              {!needsOtpVerification ? (
                <span>
                  <i className="fas fa-user-check" style={{ marginRight: '6px' }}></i>
                  Signed in as <strong>{customer.name || signedInEmail}</strong> ({signedInEmail})
                </span>
              ) : (
                <>
                  <span>
                    <i className="fas fa-envelope-open-text" style={{ marginRight: '6px' }}></i>
                    New or guest customer: Verify your email via OTP at checkout to sign in &amp; order
                  </span>
                  <Link
                    href="/login?redirect=/checkout"
                    style={{ color: '#92400E', textDecoration: 'underline', fontWeight: 700 }}
                  >
                    Password Sign In
                  </Link>
                </>
              )}
            </div>

            {/* Address Summary / Editor */}
            <div style={{ padding: '14px' }}>
              {!editingAddress && isAddressComplete(customer) ? (
                <button
                  type="button"
                  onClick={() => setEditingAddress(true)}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '8px',
                        background: '#F3F4F6',
                        color: '#111827',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                        flexShrink: 0,
                      }}
                    >
                      <i className="fas fa-home"></i>
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: '#111827',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {addressPreviewLine}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#6B7280', marginTop: '2px' }}>
                        {addressSubLine}
                      </div>
                    </div>
                  </div>
                  <i className="fas fa-chevron-right" style={{ fontSize: '11.5px', color: '#6B7280', flexShrink: 0 }}></i>
                </button>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#111827' }}>
                      <i className="fas fa-home" style={{ color: '#4B5563' }}></i>
                      <span>Delivery Address</span>
                    </div>
                    {isAddressComplete(customer) && (
                      <button
                        type="button"
                        onClick={() => setEditingAddress(false)}
                        style={{
                          background: '#111827',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Done
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={labelStyle}>Full Name *</label>
                      <input
                        type="text"
                        required
                        value={customer.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="Recipient name"
                        style={fieldStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Phone / WhatsApp *</label>
                      <input
                        type="tel"
                        required
                        value={customer.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                        style={fieldStyle}
                      />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={labelStyle}>Email Address *</label>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <input
                          type="email"
                          required
                          value={customer.email}
                          onChange={(e) => {
                            updateField('email', e.target.value)
                            if (otpStep === 'sent') {
                              setOtpStep('idle')
                              setOtpInfo(null)
                              setOtpError(null)
                            }
                          }}
                          placeholder="you@example.com"
                          style={{ ...fieldStyle, flex: '1 1 210px' }}
                        />
                        {needsOtpVerification && (
                          <button
                            type="button"
                            disabled={otpSending}
                            onClick={() => sendCheckoutOtp(null)}
                            style={{
                              padding: '9px 12px',
                              borderRadius: '8px',
                              border: '1px solid #D4AF37',
                              background: '#FFFBEB',
                              color: '#92400E',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: otpSending ? 'wait' : 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {otpSending ? 'Sending...' : otpStep === 'sent' ? 'Resend OTP' : 'Verify Email OTP'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={labelStyle}>House No. / Street / Locality *</label>
                      <input
                        type="text"
                        required
                        value={customer.address}
                        onChange={(e) => updateField('address', e.target.value)}
                        placeholder="Flat / House No., Building, Road"
                        style={fieldStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Landmark (Optional)</label>
                      <input
                        type="text"
                        value={customer.landmark || ''}
                        onChange={(e) => updateField('landmark', e.target.value)}
                        placeholder="Near market / temple"
                        style={fieldStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>City *</label>
                      <input
                        type="text"
                        required
                        value={customer.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="City"
                        style={fieldStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>State *</label>
                      <input
                        type="text"
                        required
                        value={customer.state}
                        onChange={(e) => updateField('state', e.target.value)}
                        placeholder="State"
                        style={fieldStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>PIN Code *</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={customer.pincode}
                        onChange={(e) => updateField('pincode', e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="6-digit PIN"
                        style={fieldStyle}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Static Free Standard Delivery Row */}
            <div
              style={{
                padding: '12px 14px',
                borderTop: '1px solid #F3F4F6',
                background: '#FAFAFA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', fontWeight: 600, color: '#111827' }}>
                <i className="fas fa-truck" style={{ color: '#374151', fontSize: '13px' }}></i>
                <span>Delivery in 4 to 6 working days • Standard</span>
              </div>
              <span
                style={{
                  background: '#EFF6FF',
                  color: '#1D4ED8',
                  padding: '3px 9px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                }}
              >
                FREE
              </span>
            </div>
          </div>

          {/* Inline Email OTP Sign-In Verification Box (shown after sending OTP) */}
          {needsOtpVerification && otpStep === 'sent' && (
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '12px',
                border: '1.5px solid #D4AF37',
                padding: '15px',
                boxShadow: '0 8px 24px rgba(179, 135, 40, 0.12)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827' }}>
                  <i className="fas fa-shield-alt" style={{ color: '#B38728', marginRight: '7px' }}></i>
                  Enter Email OTP to Sign In &amp; Place Order
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('idle')
                    setPendingAction(null)
                    setOtpError(null)
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#6B7280',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>

              {otpInfo && (
                <div style={{ fontSize: '12px', color: '#047857', fontWeight: 600, marginBottom: '10px' }}>
                  {otpInfo}
                </div>
              )}

              {otpError && (
                <div style={{ fontSize: '12px', color: '#DC2626', fontWeight: 600, marginBottom: '10px' }}>
                  {otpError}
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="6-digit OTP"
                  style={{
                    ...fieldStyle,
                    flex: '1 1 160px',
                    fontSize: '16px',
                    fontWeight: 800,
                    letterSpacing: '0.28em',
                    textAlign: 'center',
                  }}
                />
                <button
                  type="button"
                  disabled={otpVerifying}
                  onClick={verifyCheckoutOtp}
                  style={{
                    padding: '10px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#111827',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: otpVerifying ? 'wait' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {otpVerifying
                    ? 'Verifying...'
                    : pendingAction
                    ? 'Verify OTP & Order'
                    : 'Verify & Sign In'}
                </button>
              </div>

              <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: '#6B7280' }}>
                <span>Code sent via A S Handloom email verification (valid 10 min)</span>
                <button
                  type="button"
                  disabled={otpSending || resendCooldown > 0}
                  onClick={() => sendCheckoutOtp(pendingAction)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: resendCooldown > 0 ? '#9CA3AF' : '#B38728',
                    fontWeight: 700,
                    cursor: resendCooldown > 0 ? 'default' : 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </div>
          )}

          {/* Standalone OTP Error banner (e.g. if send fails before opening box) */}
          {needsOtpVerification && otpStep === 'idle' && otpError && (
            <div
              style={{
                padding: '10px 13px',
                borderRadius: '10px',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <i className="fas fa-exclamation-circle" style={{ marginRight: '6px' }}></i>
              {otpError}
            </div>
          )}

          {/* CARD 4: Payment Summary & All Payment Options */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '12px',
              border: '1px solid #E5E7EB',
              padding: '14px',
            }}
          >
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827', marginBottom: '10px' }}>
              All Payment Options
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid #F3F4F6' }}>
              {sitewidePromotion && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#991B1B', fontWeight: 600 }}>
                  <span>{sitewidePromotion.title}</span>
                  <span>{sitewidePromotion.discount_percent}% OFF Applied</span>
                </div>
              )}
              {totalSavings > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857', fontWeight: 600 }}>
                  <span>Product Savings</span>
                  <span>- ₹{totalSavings.toLocaleString('en-IN')}</span>
                </div>
              )}
              {couponDiscount > 0 && appliedCoupon && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857', fontWeight: 700 }}>
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>- ₹{couponDiscount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#4B5563' }}>
                <span>Standard Delivery (4 to 6 working days)</span>
                <span style={{ color: '#047857', fontWeight: 800 }}>FREE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, color: '#111827', paddingTop: '4px' }}>
                <span>Total Payable</span>
                <span>₹{payableAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Razorpay Payment Option Row */}
            <div
              style={{
                padding: '11px 12px',
                borderRadius: '10px',
                border: '1px solid #E5E7EB',
                background: '#F9FAFB',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 700, color: '#111827' }}>
                  <i className="fas fa-bolt" style={{ color: '#047857' }}></i>
                  <span>UPI, Cards, NetBanking &amp; Wallets</span>
                </div>
                <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#047857' }}>
                  100% Secured
                </span>
              </div>

              <button
                type="button"
                onClick={handlePayOnline}
                disabled={processingOnline || processingWhatsapp || otpSending || otpVerifying}
                style={{
                  width: '100%',
                  padding: '13px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: processingOnline || otpSending ? '#4B5563' : '#111827',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  cursor: processingOnline || otpSending ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <i className={`fas ${processingOnline || otpSending ? 'fa-spinner fa-spin' : 'fa-lock'}`}></i>
                <span>
                  {otpSending
                    ? 'Sending Verification OTP...'
                    : processingOnline
                    ? 'Opening Payment...'
                    : needsOtpVerification
                    ? `Verify Email OTP & Pay • ₹${payableAmount.toLocaleString('en-IN')}`
                    : `Pay Online • ₹${payableAmount.toLocaleString('en-IN')}`}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleWhatsappOrder}
              disabled={processingOnline || processingWhatsapp || otpSending || otpVerifying}
              style={{
                width: '100%',
                padding: '11px 16px',
                borderRadius: '8px',
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                color: '#111827',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: processingWhatsapp || otpSending ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <i className="fab fa-whatsapp" style={{ color: '#25D366', fontSize: '15px' }}></i>
              <span>
                {processingWhatsapp
                  ? 'Submitting...'
                  : needsOtpVerification
                  ? 'Verify Email OTP & Order on WhatsApp'
                  : 'Order via WhatsApp'}
              </span>
            </button>

            <div style={{ fontSize: '11px', color: '#6B7280', marginTop: '10px', textAlign: 'center', lineHeight: 1.5 }}>
              FREE Pan-India delivery in 4–6 working days. Orders cannot be cancelled after dispatch.{' '}
              <Link href="/policies/refund-cancellation" style={{ color: '#111827', fontWeight: 700, textDecoration: 'underline' }}>
                Policy
              </Link>
            </div>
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
