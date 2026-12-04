'use client'

import { useState, useEffect, useMemo, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { Product, ProductCategory } from '@/lib/types'
import { DEFAULT_CATEGORIES } from '@/lib/data/categories'
import {
  RAZORPAY_STANDARD_FEE_PERCENT_WITH_GST,
  RAZORPAY_TOP_FEE_PERCENT_WITH_GST,
  calculatePriceWithRazorpayFeeNearestNine,
} from '@/lib/promotions/pricing'
import ProductImagesUploader from './ProductImagesUploader'

interface ProductFormProps {
  initialValues?: Partial<Product>
  productId?: string
}

export default function ProductForm({ initialValues, productId }: ProductFormProps) {
  const router = useRouter()

  // Form State (1 to 5 images, first image is automatically Main)
  const [images, setImages] = useState<string[]>(() => {
    const raw = [
      initialValues?.image_url,
      initialValues?.secondary_image_url,
      ...(initialValues?.additional_images || []),
    ].filter((u): u is string => Boolean(u && u.trim()))
    return Array.from(new Set(raw)).slice(0, 5)
  })
  const [code, setCode] = useState(initialValues?.code || '')
  const [title, setTitle] = useState(initialValues?.title || '')
  const [description, setDescription] = useState(initialValues?.description || '')
  const [category, setCategory] = useState<string>(initialValues?.category || 'saree')
  const [productType, setProductType] = useState<string>(initialValues?.product_type || '')
  const [customType, setCustomType] = useState<string>('')
  const [isCustomType, setIsCustomType] = useState(false)

  // Pricing, Sale & Commercial
  const [price, setPrice] = useState<string>(initialValues?.price ? String(initialValues.price) : '')
  const [compareAtPrice, setCompareAtPrice] = useState<string>(
    initialValues?.compare_at_price ? String(initialValues.compare_at_price) : ''
  )
  const [wholesalePrice, setWholesalePrice] = useState<string>(
    initialValues?.wholesale_price ? String(initialValues.wholesale_price) : ''
  )
  const [minWholesaleQty, setMinWholesaleQty] = useState(initialValues?.min_wholesale_qty || '10 Pieces')
  // Auto Razorpay fee markup (defaults ON for new products, OFF when editing existing saved prices to avoid double-compounding)
  const [applyRazorpayFeeMarkup, setApplyRazorpayFeeMarkup] = useState<boolean>(!productId)
  const [razorpayFeePercent, setRazorpayFeePercent] = useState<number>(RAZORPAY_TOP_FEE_PERCENT_WITH_GST)
  const [isOnSale, setIsOnSale] = useState(Boolean(initialValues?.is_on_sale))
  const [isNdd, setIsNdd] = useState(Boolean(initialValues?.is_ndd))
  const [isOutOfStock, setIsOutOfStock] = useState(Boolean(initialValues?.is_out_of_stock))

  // Weave Specifications
  const [gsm, setGsm] = useState(initialValues?.gsm || '')
  const [weight, setWeight] = useState(initialValues?.weight || '')
  const [colors, setColors] = useState(
    initialValues?.colors ? initialValues.colors.join(', ') : 'Natural Gold, Off-White'
  )
  const [sizes, setSizes] = useState(
    initialValues?.sizes ? initialValues.sizes.join(', ') : 'Standard Saree 6.3m (with blouse)'
  )

  const [isActive, setIsActive] = useState(initialValues?.is_active ?? true)
  const [sortOrder, setSortOrder] = useState(initialValues?.sort_order ?? 0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [focusedField, setFocusedField] = useState<string | null>(null)

  // Categories list
  const [categoriesList, setCategoriesList] = useState<ProductCategory[]>(DEFAULT_CATEGORIES)

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch('/api/categories')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setCategoriesList(data)
          }
        }
      } catch {}
    }
    fetchCategories()
  }, [])

  // Current sub-types for selected category
  const activeCategoryObj = useMemo(
    () => categoriesList.find((c) => c.slug === category),
    [categoriesList, category]
  )
  const availableTypes = useMemo(
    () => activeCategoryObj?.types || [],
    [activeCategoryObj]
  )

  // Default first type if empty
  useEffect(() => {
    if (!productType && availableTypes.length > 0) {
      setProductType(availableTypes[0])
    }
  }, [category, availableTypes, productType])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (images.length === 0) {
      setError('Please upload at least 1 product image (up to 5 images).')
      return
    }
    if (!code.trim()) {
      setError('Product code is required (e.g. SAR1001, FAB3001).')
      return
    }
    if (!title.trim()) {
      setError('Title / Short Name is required (shown as the product name on the website).')
      return
    }
    if (!description.trim()) {
      setError('Detailed Description is required.')
      return
    }

    setLoading(true)

    try {
      const selectedFinalType = isCustomType && customType.trim() ? customType.trim() : productType
      const parsedBasePrice = price ? parseFloat(price) : NaN
      const finalRetailPrice =
        !Number.isNaN(parsedBasePrice) && parsedBasePrice > 0
          ? applyRazorpayFeeMarkup
            ? calculatePriceWithRazorpayFeeNearestNine(parsedBasePrice, razorpayFeePercent)
                .finalNearestNineAmount
            : parsedBasePrice
          : undefined

      const body: Partial<Product> = {
        image_url: images[0],
        secondary_image_url: images[1] || '',
        additional_images: images.slice(2),
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        category,
        product_type: selectedFinalType,
        price: finalRetailPrice,
        compare_at_price: compareAtPrice ? parseFloat(compareAtPrice) : undefined,
        wholesale_price: wholesalePrice ? parseFloat(wholesalePrice) : undefined,
        min_wholesale_qty: minWholesaleQty.trim(),
        is_on_sale: isOnSale,
        is_ndd: isNdd,
        is_out_of_stock: isOutOfStock,
        gsm: gsm.trim(),
        weight: weight.trim(),
        colors: colors.split(',').map((c) => c.trim()).filter(Boolean),
        sizes: sizes.split(',').map((s) => s.trim()).filter(Boolean),
        is_active: isActive,
        sort_order: sortOrder,
      }

      const url = productId ? `/api/products/${productId}` : '/api/products'
      const method = productId ? 'PATCH' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save product')
      }

      router.push('/admin/dashboard')
      router.refresh()
    } catch (err: any) {
      setError(err.message || 'Something went wrong while saving')
    } finally {
      setLoading(false)
    }
  }

  const inputContainerStyle = (fieldName: string): React.CSSProperties => ({
    borderRadius: '9px',
    border: focusedField === fieldName ? '1.5px solid #D4AF37' : '1px solid #e2e8f0',
    background: focusedField === fieldName ? 'rgba(212, 175, 55, 0.05)' : '#fafafa',
    transition: 'all 0.3s ease',
  })

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    border: 'none',
    borderRadius: '9px',
    fontSize: '10.5px',
    fontFamily: 'inherit',
    background: 'transparent',
    outline: 'none',
    color: '#111827',
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        width: '100%',
        background: 'white',
        borderRadius: '16px',
        boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.06)',
        border: '1.5px solid rgba(197, 160, 89, 0.25)',
        overflow: 'hidden',
      }}
    >
      {/* Form Header */}
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '1px solid #f1f5f9',
          background: 'linear-gradient(135deg, rgba(212, 175, 55, 0.08) 0%, rgba(194, 89, 106, 0.06) 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '33px',
              height: '33px',
              background: 'linear-gradient(135deg, #B38728 0%, #D4AF37 50%, #C2596A 100%)',
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 3px 10px rgba(212, 175, 55, 0.35)',
            }}
          >
            <i className={productId ? 'fas fa-edit' : 'fas fa-plus'} style={{ color: 'white', fontSize: '13.5px' }}></i>
          </div>
          <div>
            <h2 style={{ fontSize: '14.5px', fontWeight: 700, color: '#111827', margin: 0 }}>
              {productId ? 'Edit Masterpiece Weave' : 'Register New Masterpiece'}
            </h2>
            <p style={{ fontSize: '10px', color: '#6B7280', margin: '2px 0 0' }}>
              A S Handloom • Authentic Bhagalpur Pit-Loom Catalog
            </p>
          </div>
        </div>
      </div>

      {/* Form Body */}
      <div style={{ padding: '20px' }}>
        {error && (
          <div
            style={{
              padding: '10px 14px',
              background: '#FEF2F2',
              color: '#DC2626',
              borderRadius: '9px',
              marginBottom: '16px',
              fontSize: '10.5px',
              border: '1px solid #FCA5A5',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <i className="fas fa-exclamation-circle"></i>
            {error}
          </div>
        )}

        {/* Images Upload (1 to 5 Images, First = Main) */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
            <i className="fas fa-images" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
            Product Photos * (1 to 5 images • First image is Main)
          </label>
          <ProductImagesUploader images={images} onChange={setImages} maxImages={5} />
        </div>

        {/* Code & Title Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px', marginBottom: '18px' }}>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
              <i className="fas fa-barcode" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
              Product Code *
            </label>
            <div style={inputContainerStyle('code')}>
              <input
                id="code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onFocus={() => setFocusedField('code')}
                onBlur={() => setFocusedField(null)}
                placeholder="e.g. SAR1001, FAB3001, CHD5001"
                style={inputStyle}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
              <i className="fas fa-heading" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
              Title / Short Name *
            </label>
            <div style={inputContainerStyle('title')}>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onFocus={() => setFocusedField('title')}
                onBlur={() => setFocusedField(null)}
                placeholder="e.g. Pure Desi Silk Handloom Saree"
                style={inputStyle}
                required
              />
            </div>
            <span style={{ fontSize: '9px', color: '#6B7280', display: 'block', marginTop: '4px' }}>
              Shown as the product name across store cards, carousels, and headings.
            </span>
          </div>
        </div>

        {/* Category & Product Sub-type Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px', marginBottom: '18px' }}>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
              <i className="fas fa-layer-group" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
              Category *
            </label>
            <div style={inputContainerStyle('category')}>
              <select
                id="category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setIsCustomType(false)
                }}
                onFocus={() => setFocusedField('category')}
                onBlur={() => setFocusedField(null)}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {categoriesList.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name} ({cat.slug})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
              <i className="fas fa-feather-alt" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
              Weave Sub-Type
            </label>
            <div style={inputContainerStyle('productType')}>
              <select
                id="productType"
                value={isCustomType ? '__custom__' : productType}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setIsCustomType(true)
                  } else {
                    setIsCustomType(false)
                    setProductType(e.target.value)
                  }
                }}
                onFocus={() => setFocusedField('productType')}
                onBlur={() => setFocusedField(null)}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {availableTypes.map((t, idx) => (
                  <option key={idx} value={t}>
                    {t}
                  </option>
                ))}
                {productType && !availableTypes.includes(productType) && (
                  <option value={productType}>{productType}</option>
                )}
                <option value="__custom__">+ Enter Custom Type...</option>
              </select>
            </div>
            {isCustomType && (
              <div style={{ marginTop: '8px' }}>
                <input
                  type="text"
                  placeholder="Enter custom weave type..."
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #D4AF37',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            )}
          </div>
        </div>

          {/* Commercial Pricing: MRP, Current Price & Auto Sale % */}
          <div style={{ padding: '14px', background: '#FFFDF9', borderRadius: '12px', border: '1px solid rgba(212, 175, 55, 0.3)', marginBottom: '18px' }}>
          {(() => {
            const mrpNum = parseFloat(compareAtPrice)
            const rawPriceNum = parseFloat(price)
            const rzpCalc =
              !Number.isNaN(rawPriceNum) && rawPriceNum > 0
                ? calculatePriceWithRazorpayFeeNearestNine(rawPriceNum, razorpayFeePercent)
                : null
            const effectiveSellingNum =
              applyRazorpayFeeMarkup && rzpCalc ? rzpCalc.finalNearestNineAmount : rawPriceNum
            const autoSalePercent =
              !Number.isNaN(mrpNum) &&
              !Number.isNaN(effectiveSellingNum) &&
              mrpNum > effectiveSellingNum &&
              effectiveSellingNum > 0
                ? Math.round(((mrpNum - effectiveSellingNum) / mrpNum) * 100)
                : 0
            const savingsAmount =
              autoSalePercent > 0 ? Math.round(mrpNum - effectiveSellingNum) : 0

            const updatePrices = (nextPrice: string, nextMrp: string) => {
              setPrice(nextPrice)
              setCompareAtPrice(nextMrp)
            }

            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#B38728' }}>
                    Commercial Pricing (INR ₹)
                  </div>

                  {autoSalePercent > 0 ? (
                    <span
                      style={{
                        background: '#DC2626',
                        color: '#FFFFFF',
                        padding: '3px 9px',
                        borderRadius: '4px',
                        fontSize: '9.5px',
                        fontWeight: 800,
                        letterSpacing: '0.05em',
                      }}
                    >
                      SAVE {autoSalePercent}% (₹{savingsAmount.toLocaleString('en-IN')} OFF)
                    </span>
                  ) : (
                    <span style={{ fontSize: '9px', color: '#6B7280' }}>
                      Enter MRP &amp; Current Price to auto-calculate Save %
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      MRP / Original Price (₹)
                    </label>
                    <div style={inputContainerStyle('compareAtPrice')}>
                      <input
                        id="compareAtPrice"
                        type="number"
                        step="1"
                        min="0"
                        value={compareAtPrice}
                        onChange={(e) => updatePrices(price, e.target.value)}
                        onFocus={() => setFocusedField('compareAtPrice')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. 3999"
                        style={inputStyle}
                      />
                    </div>
                    <span style={{ fontSize: '8.5px', color: '#6B7280' }}>Shown crossed out if higher than current price</span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Current Price (₹)
                    </label>
                    <div style={inputContainerStyle('price')}>
                      <input
                        id="price"
                        type="number"
                        step="1"
                        min="0"
                        value={price}
                        onChange={(e) => updatePrices(e.target.value, compareAtPrice)}
                        onFocus={() => setFocusedField('price')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. 2999"
                        style={inputStyle}
                      />
                    </div>
                    <span style={{ fontSize: '8.5px', color: '#6B7280' }}>
                      {applyRazorpayFeeMarkup
                        ? 'Enter net target price (auto-adjusted on save below)'
                        : 'Active selling price shown on product cards'}
                    </span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Sale Discount % (Auto)
                    </label>
                    <div
                      style={{
                        borderRadius: '9px',
                        border: autoSalePercent > 0 ? '1px solid #FCA5A5' : '1px solid #e2e8f0',
                        background: autoSalePercent > 0 ? '#FEF2F2' : '#f1f5f9',
                        padding: '9px 12px',
                        fontSize: '10.5px',
                        fontWeight: 800,
                        color: autoSalePercent > 0 ? '#DC2626' : '#64748b',
                      }}
                    >
                      {autoSalePercent > 0 ? `SAVE ${autoSalePercent}%` : '0%'}
                    </div>
                    <span style={{ fontSize: '8.5px', color: '#6B7280' }}>Rounded whole number shown on cards</span>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Wholesale Price (₹)
                    </label>
                    <div style={inputContainerStyle('wholesalePrice')}>
                      <input
                        id="wholesalePrice"
                        type="number"
                        step="1"
                        min="0"
                        value={wholesalePrice}
                        onChange={(e) => setWholesalePrice(e.target.value)}
                        onFocus={() => setFocusedField('wholesalePrice')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. 2450"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                      Min Wholesale Qty
                    </label>
                    <div style={inputContainerStyle('minWholesaleQty')}>
                      <input
                        id="minWholesaleQty"
                        type="text"
                        value={minWholesaleQty}
                        onChange={(e) => setMinWholesaleQty(e.target.value)}
                        onFocus={() => setFocusedField('minWholesaleQty')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. 10 Pieces / 50 Meters"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>

                {/* Razorpay Commission + Nearest-9 Psychological Rounding */}
                <div
                  style={{
                    marginTop: '12px',
                    padding: '11px 13px',
                    borderRadius: '10px',
                    background: applyRazorpayFeeMarkup ? '#ECFDF5' : '#F8FAFC',
                    border: `1px solid ${applyRazorpayFeeMarkup ? '#A7F3D0' : '#E2E8F0'}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '11px', fontWeight: 700, color: '#111827' }}>
                      <input
                        type="checkbox"
                        checked={applyRazorpayFeeMarkup}
                        onChange={(e) => setApplyRazorpayFeeMarkup(e.target.checked)}
                      />
                      <span>
                        Auto-add Razorpay Fee (+{razorpayFeePercent}%) &amp; round to nearest 9
                      </span>
                    </label>

                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setRazorpayFeePercent(RAZORPAY_TOP_FEE_PERCENT_WITH_GST)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          border:
                            razorpayFeePercent === RAZORPAY_TOP_FEE_PERCENT_WITH_GST
                              ? '1px solid #047857'
                              : '1px solid #CBD5E1',
                          background:
                            razorpayFeePercent === RAZORPAY_TOP_FEE_PERCENT_WITH_GST
                              ? '#D1FAE5'
                              : '#FFFFFF',
                          color: '#111827',
                          cursor: 'pointer',
                        }}
                      >
                        Top Tier 3.54% (3% + GST)
                      </button>
                      <button
                        type="button"
                        onClick={() => setRazorpayFeePercent(RAZORPAY_STANDARD_FEE_PERCENT_WITH_GST)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          border:
                            razorpayFeePercent === RAZORPAY_STANDARD_FEE_PERCENT_WITH_GST
                              ? '1px solid #047857'
                              : '1px solid #CBD5E1',
                          background:
                            razorpayFeePercent === RAZORPAY_STANDARD_FEE_PERCENT_WITH_GST
                              ? '#D1FAE5'
                              : '#FFFFFF',
                          color: '#111827',
                          cursor: 'pointer',
                        }}
                      >
                        Standard 2.36% (2% + GST)
                      </button>
                    </div>
                  </div>

                  {applyRazorpayFeeMarkup && rzpCalc && (
                    <div style={{ marginTop: '7px', fontSize: '11px', color: '#065F46', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span>
                        Base <strong>₹{rzpCalc.baseAmount.toLocaleString('en-IN')}</strong> + {rzpCalc.feePercent}% ={' '}
                        <strong>₹{rzpCalc.rawIncreasedAmount.toLocaleString('en-IN')}</strong>
                      </span>
                      <span>→</span>
                      <span style={{ background: '#047857', color: '#FFFFFF', padding: '2px 8px', borderRadius: '999px', fontWeight: 800 }}>
                        Saved Selling Price: ₹{rzpCalc.finalNearestNineAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>
              </>
            )
          })()}

          {/* Sale & NDD Badges Row */}
          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(212, 175, 55, 0.2)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '10px' }}>
            {/* Sale Switch */}
            <div
              onClick={() => setIsOnSale(!isOnSale)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '9px 12px',
                borderRadius: '9px',
                border: isOnSale ? '1.5px solid #DC2626' : '1px solid #E5E7EB',
                background: isOnSale ? '#FEE2E2' : '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '4px',
                  border: isOnSale ? '2px solid #DC2626' : '2px solid #D1D5DB',
                  background: isOnSale ? '#DC2626' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: '9px',
                }}
              >
                {isOnSale && <i className="fas fa-check"></i>}
              </div>
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: isOnSale ? '#991B1B' : '#374151' }}>
                  🔥 Flash Sale / Clearance Item
                </div>
                <div style={{ fontSize: '8.5px', color: '#6B7280' }}>
                  Features in Sale section with red SALE badge
                </div>
              </div>
            </div>

            {/* NDD Switch */}
            <div
              onClick={() => setIsNdd(!isNdd)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '9px 12px',
                borderRadius: '9px',
                border: isNdd ? '1.5px solid #059669' : '1px solid #E5E7EB',
                background: isNdd ? '#D1FAE5' : '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '4px',
                  border: isNdd ? '2px solid #059669' : '2px solid #D1D5DB',
                  background: isNdd ? '#059669' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: '9px',
                }}
              >
                {isNdd && <i className="fas fa-check"></i>}
              </div>
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: isNdd ? '#065F46' : '#374151' }}>
                  ⚡ Next Day Dispatch (NDD)
                </div>
                <div style={{ fontSize: '8.5px', color: '#6B7280' }}>
                  Pre-woven loft inventory, ready to dispatch within 24h
                </div>
              </div>
            </div>

            {/* Out of Stock Switch */}
            <div
              onClick={() => setIsOutOfStock(!isOutOfStock)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '9px 12px',
                borderRadius: '9px',
                border: isOutOfStock ? '1.5px solid #1F2937' : '1px solid #E5E7EB',
                background: isOutOfStock ? '#F3F4F6' : '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '4px',
                  border: isOutOfStock ? '2px solid #1F2937' : '2px solid #D1D5DB',
                  background: isOutOfStock ? '#1F2937' : '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: '9px',
                }}
              >
                {isOutOfStock && <i className="fas fa-check"></i>}
              </div>
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: isOutOfStock ? '#111827' : '#374151' }}>
                  📦 Mark as Out of Stock
                </div>
                <div style={{ fontSize: '8.5px', color: '#6B7280' }}>
                  Displays OUT OF STOCK tag & restock inquiry WhatsApp action
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications (GSM, Weight, Colors, Sizes) */}
        <div style={{ padding: '14px', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '18px' }}>
          <div style={{ fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#475569', marginBottom: '10px' }}>
            Weave Specifications & Attributes
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 175px), 1fr))', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                GSM / Yarn Count
              </label>
              <div style={inputContainerStyle('gsm')}>
                <input
                  id="gsm"
                  type="text"
                  value={gsm}
                  onChange={(e) => setGsm(e.target.value)}
                  onFocus={() => setFocusedField('gsm')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. 80 LEA, 140 GSM, 25 LEA"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                Item Weight
              </label>
              <div style={inputContainerStyle('weight')}>
                <input
                  id="weight"
                  type="text"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  onFocus={() => setFocusedField('weight')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. 480g, 580g, 160g"
                  style={inputStyle}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 175px), 1fr))', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                Available Colors (Comma separated)
              </label>
              <div style={inputContainerStyle('colors')}>
                <input
                  id="colors"
                  type="text"
                  value={colors}
                  onChange={(e) => setColors(e.target.value)}
                  onFocus={() => setFocusedField('colors')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. Tussar Gold, Blush Pink, Indigo"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
                Available Sizes / Dimensions
              </label>
              <div style={inputContainerStyle('sizes')}>
                <input
                  id="sizes"
                  type="text"
                  value={sizes}
                  onChange={(e) => setSizes(e.target.value)}
                  onFocus={() => setFocusedField('sizes')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. 6.3m (with blouse), 2.45m x 1.35m"
                  style={inputStyle}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Description */}
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px', fontSize: '10.5px', fontWeight: 700, color: '#374151' }}>
            <i className="fas fa-align-left" style={{ color: '#D4AF37', fontSize: '10px' }}></i>
            Detailed Weave Description *
          </label>
          <div style={inputContainerStyle('description')}>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter detailed weave description, pit-loom details, warp/weft specifics..."
              rows={3}
              style={{ ...inputStyle, resize: 'vertical', minHeight: '70px' }}
              required
            />
          </div>
          <span style={{ fontSize: '9px', color: '#6B7280', display: 'block', marginTop: '4px' }}>
            Stored and updated independently from Title; shown in the Description drawer on the product page.
          </span>
        </div>

        {/* Sort Order & Active Status */}
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '22px' }}>
          <div style={{ width: '130px' }}>
            <label style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>
              Sort Order
            </label>
            <div style={inputContainerStyle('sortOrder')}>
              <input
                id="sort_order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                onFocus={() => setFocusedField('sortOrder')}
                onBlur={() => setFocusedField(null)}
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{
              flex: 1,
              padding: '10px 14px',
              background: isActive ? '#ECFDF5' : '#F9FAFB',
              borderRadius: '10px',
              border: isActive ? '1px solid #10B981' : '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              marginTop: '16px',
            }}
            onClick={() => setIsActive(!isActive)}
          >
            <div
              style={{
                width: '36px',
                height: '20px',
                borderRadius: '10px',
                background: isActive ? '#10B981' : '#CBD5E1',
                position: 'relative',
                flexShrink: 0,
                transition: 'all 0.3s ease',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '2px',
                  left: isActive ? '18px' : '2px',
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: 'white',
                  transition: 'all 0.3s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#111827' }}>
                {isActive ? 'Active & Visible in Catalog' : 'Hidden from Storefront'}
              </div>
              <div style={{ fontSize: '9px', color: '#6B7280' }}>
                Toggle online visibility for retail and wholesale
              </div>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="btn-pastel-primary"
          style={{
            width: '100%',
            padding: '11px',
            fontSize: '11.5px',
            boxShadow: '0 8px 18px -4px rgba(212, 175, 55, 0.45)',
          }}
        >
          {loading ? (
            <>
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  border: '2px solid rgba(255, 255, 255, 0.4)',
                  borderTopColor: 'white',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
              Saving Masterpiece...
            </>
          ) : (
            <>
              <i className={productId ? 'fas fa-save' : 'fas fa-plus-circle'}></i>
              <span>{productId ? 'Update Product Details' : 'Create & Publish Product'}</span>
            </>
          )}
        </button>
      </div>
    </form>
  )
}
