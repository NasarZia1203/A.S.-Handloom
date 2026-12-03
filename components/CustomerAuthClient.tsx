'use client'

import { useState, Suspense, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'

function CustomerAuthInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTarget = searchParams.get('redirect') || '/account'

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/customer/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: mode,
          name: mode === 'signup' ? name : undefined,
          email,
          phone: mode === 'signup' ? phone : undefined,
          password,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Authentication failed.')
        setLoading(false)
        return
      }
      router.push(redirectTarget)
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '11px 12px',
    borderRadius: '6px',
    border: '1px solid #D7D0C6',
    fontSize: '13.5px',
    color: '#1C1917',
    outline: 'none',
    background: '#FFFFFF',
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

  return (
    <div style={{ maxWidth: '460px', margin: '0 auto', padding: '28px 16px 80px' }}>
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #ECE7E1',
          borderRadius: '10px',
          padding: '28px 24px',
          boxShadow: '0 8px 28px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8A7B6D' }}>
            Customer Portal • A S Handloom
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-heading), "Playfair Display", Georgia, serif',
              fontSize: '1.75rem',
              color: '#1C1917',
              margin: '6px 0 6px',
            }}
          >
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
          </h1>
          <p style={{ fontSize: '13px', color: '#6E6259', margin: 0 }}>
            View your shopping bag, previous orders, receipts, and shipment AWB tracking.
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            padding: '4px',
            background: '#FAF8F5',
            borderRadius: '6px',
            border: '1px solid #ECE7E1',
            marginBottom: '20px',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
            }}
            style={{
              padding: '9px',
              borderRadius: '4px',
              border: 'none',
              background: mode === 'login' ? '#1C1917' : 'transparent',
              color: mode === 'login' ? '#FFFFFF' : '#6E6259',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError(null)
            }}
            style={{
              padding: '9px',
              borderRadius: '4px',
              border: 'none',
              background: mode === 'signup' ? '#1C1917' : 'transparent',
              color: mode === 'signup' ? '#FFFFFF' : '#6E6259',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: '6px',
              background: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
              fontSize: '12.5px',
              fontWeight: 600,
              marginBottom: '14px',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="cust-name" style={labelStyle}>
                  Full Name *
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="cust-phone" style={labelStyle}>
                  Phone / WhatsApp Number *
                </label>
                <input
                  id="cust-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  style={inputStyle}
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="cust-email" style={labelStyle}>
              Email Address *
            </label>
            <input
              id="cust-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="cust-password" style={labelStyle}>
              Password *
            </label>
            <input
              id="cust-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Create password (min 6 characters)' : 'Enter password'}
              style={inputStyle}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '4px',
              width: '100%',
              padding: '13px 18px',
              borderRadius: '4px',
              border: 'none',
              background: '#1C1917',
              color: '#FFFFFF',
              fontSize: '12.5px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading
              ? 'Please Wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account & Continue'}
          </button>
        </form>

        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #ECE7E1', textAlign: 'center', fontSize: '12px', color: '#6E6259' }}>
          Just want to check an order shipment?{' '}
          <Link href="/track-order" style={{ color: '#1C1917', fontWeight: 700, textDecoration: 'underline' }}>
            Track Order Without Login →
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function CustomerAuthClient() {
  return (
    <Suspense fallback={<div style={{ textAlign: 'center', padding: '100px 20px' }}>Loading...</div>}>
      <CustomerAuthInner />
    </Suspense>
  )
}
