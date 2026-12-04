'use client'

import { useState, type CSSProperties, type FormEvent } from 'react'
import useSWR from 'swr'
import { formatRupees, requestJson } from '@/lib/coupons'
import type { CouponOffer } from '@/lib/types'

interface CouponFieldProps {
  appliedCode: string | null
  discount: number
  error: string | null
  busy: boolean
  onApply: (code: string) => void
  onRemove: () => void
}

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: '#4B433E',
  marginBottom: '6px',
}

const inputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: '10px 12px',
  borderRadius: '6px',
  border: '1px solid #D7D0C6',
  background: '#FFFFFF',
  fontSize: '13.5px',
  color: '#1C1917',
  textTransform: 'uppercase',
}

const offerButtonStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: '2px',
  padding: '8px 12px',
  borderRadius: '6px',
  border: '1px dashed #B8AE9C',
  background: '#FFFFFF',
  color: '#1C1917',
  textAlign: 'left',
  cursor: 'pointer',
}

export default function CouponField({ appliedCode, discount, error, busy, onApply, onRemove }: CouponFieldProps) {
  const [draft, setDraft] = useState('')
  const { data } = useSWR<{ offers: CouponOffer[] }>('/api/coupons/offers', (url: string) =>
    requestJson<{ offers: CouponOffer[] }>(url)
  )
  const offers = data?.offers ?? []

  const submitDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const code = draft.trim()
    if (code && !busy) onApply(code)
  }

  return (
    <div style={{ marginBottom: '18px' }}>
      <span style={labelStyle}>Coupon code</span>

      {appliedCode ? (
        <div
          role="status"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 12px',
            borderRadius: '6px',
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            fontSize: '13px',
          }}
        >
          <span>
            <strong>{appliedCode}</strong> applied, you save {formatRupees(discount)}
          </span>
          <button
            type="button"
            onClick={onRemove}
            style={{ background: 'none', border: 'none', color: '#065F46', fontSize: '12px', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
          >
            Remove
          </button>
        </div>
      ) : (
        <form onSubmit={submitDraft} style={{ display: 'flex', gap: '8px' }}>
          <label htmlFor="checkout-coupon-code" className="sr-only">
            Enter coupon code
          </label>
          <input
            id="checkout-coupon-code"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Enter code"
            autoComplete="off"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={busy || draft.trim() === ''}
            style={{
              padding: '0 16px',
              borderRadius: '6px',
              border: '1px solid #1C1917',
              background: '#FFFFFF',
              color: '#1C1917',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy || draft.trim() === '' ? 0.6 : 1,
            }}
          >
            {busy ? 'Checking...' : 'Apply'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" style={{ margin: '8px 0 0', fontSize: '12px', fontWeight: 600, color: '#991B1B' }}>
          {error}
        </p>
      )}

      {!appliedCode && offers.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
          {offers.map((offer) => (
            <button
              key={offer.code}
              type="button"
              onClick={() => onApply(offer.code)}
              disabled={busy}
              style={offerButtonStyle}
            >
              <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '12px', fontWeight: 700, letterSpacing: '0.05em' }}>
                {offer.code}
              </span>
              <span style={{ fontSize: '11.5px', color: '#4B5563' }}>
                {offer.label}
                {offer.min_order_subtotal > 0 ? `, min. ${formatRupees(offer.min_order_subtotal)}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
