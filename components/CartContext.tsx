'use client'

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import type { Product } from '@/lib/types'
import { usePromotions } from '@/components/PromotionsContext'
import { getEffectiveProductPricing } from '@/lib/promotions/pricing'

export interface CartItem {
  id: string
  code: string
  title: string
  image_url: string
  category: string
  price: number
  base_price?: number
  compare_at_price?: number
  is_on_sale?: boolean
  quantity: number
  is_ndd?: boolean
}

export interface LastOrderSnapshot {
  orderId: string
  paymentId?: string
  paymentMethod: 'ONLINE_RAZORPAY' | 'WHATSAPP_ORDER'
  amountInInr: number
  items: CartItem[]
  customer: {
    name: string
    phone: string
    email: string
    address: string
    landmark?: string
    city: string
    state: string
    pincode: string
    notes?: string
  }
  createdAt: string
}

interface CartContextValue {
  items: CartItem[]
  totalCount: number
  subtotal: number
  totalMrp: number
  totalSavings: number
  appliedCouponCode: string
  setAppliedCouponCode: (code: string) => void
  isCartOpen: boolean
  setCartOpen: (open: boolean) => void
  addItem: (product: Product, qty?: number, openDrawer?: boolean) => void
  removeItem: (idOrCode: string) => void
  updateQuantity: (idOrCode: string, quantity: number) => void
  clearCart: () => void
  saveLastOrder: (snapshot: LastOrderSnapshot) => void
  getLastOrder: () => LastOrderSnapshot | null
}

const CART_STORAGE_KEY = 'ash_cart_v1'
const COUPON_STORAGE_KEY = 'ash_coupon_code_v1'
const LAST_ORDER_STORAGE_KEY = 'ash_last_order_v1'

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { sitewidePromotion } = usePromotions()
  const [items, setItems] = useState<CartItem[]>([])
  const [appliedCouponCode, setAppliedCouponCodeState] = useState<string>('')
  const [hydrated, setHydrated] = useState(false)
  const [isCartOpen, setCartOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          setItems(parsed)
        }
      }
      const savedCoupon = localStorage.getItem(COUPON_STORAGE_KEY)
      if (savedCoupon) {
        setAppliedCouponCodeState(savedCoupon.toUpperCase().trim())
      }
    } catch {
      // Ignore invalid localStorage state
    }
    setHydrated(true)
  }, [])

  const setAppliedCouponCode = useCallback((code: string) => {
    const clean = code.toUpperCase().trim()
    setAppliedCouponCodeState(clean)
    try {
      if (clean) localStorage.setItem(COUPON_STORAGE_KEY, clean)
      else localStorage.removeItem(COUPON_STORAGE_KEY)
    } catch {}
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Ignore quota errors
    }
  }, [items, hydrated])

  const addItem = useCallback(
    (product: Product, qty = 1, openDrawer = true) => {
      const rawPrice = Number(product.price || 0)
      if (!Number.isFinite(rawPrice) || rawPrice < 1) return

      const effective = getEffectiveProductPricing(product, sitewidePromotion)

      setItems((prev) => {
        const existingIdx = prev.findIndex((i) => i.id === product.id || i.code === product.code)
        if (existingIdx >= 0) {
          return prev.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  base_price: rawPrice,
                  compare_at_price: product.compare_at_price,
                  is_on_sale: product.is_on_sale,
                  price: effective.effectivePrice,
                  quantity: Math.min(20, item.quantity + qty),
                }
              : item
          )
        }
        return [
          ...prev,
          {
            id: product.id,
            code: product.code,
            title: product.title || product.description,
            image_url: product.image_url,
            category: product.category,
            base_price: rawPrice,
            price: effective.effectivePrice,
            compare_at_price: product.compare_at_price,
            is_on_sale: product.is_on_sale,
            quantity: Math.max(1, Math.min(20, qty)),
            is_ndd: product.is_ndd,
          },
        ]
      })

      if (openDrawer) {
        setCartOpen(true)
      }
    },
    [sitewidePromotion]
  )

  const removeItem = useCallback((idOrCode: string) => {
    setItems((prev) => prev.filter((i) => i.id !== idOrCode && i.code !== idOrCode))
  }, [])

  const updateQuantity = useCallback((idOrCode: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.id !== idOrCode && i.code !== idOrCode))
      return
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === idOrCode || i.code === idOrCode ? { ...i, quantity: Math.min(20, quantity) } : i
      )
    )
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
    setAppliedCouponCode('')
    try {
      localStorage.removeItem(CART_STORAGE_KEY)
    } catch {}
  }, [setAppliedCouponCode])

  const saveLastOrder = useCallback((snapshot: LastOrderSnapshot) => {
    try {
      sessionStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(snapshot))
    } catch {}
  }, [])

  const getLastOrder = useCallback((): LastOrderSnapshot | null => {
    try {
      const raw = sessionStorage.getItem(LAST_ORDER_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as LastOrderSnapshot) : null
    } catch {
      return null
    }
  }, [])

  const effectiveItems = useMemo(() => {
    return items.map((item) => {
      const base = item.base_price ?? item.price
      const pricing = getEffectiveProductPricing(
        {
          price: base,
          compare_at_price: item.compare_at_price,
          category: item.category,
          is_on_sale: item.is_on_sale,
        },
        sitewidePromotion
      )
      return {
        ...item,
        base_price: base,
        price: pricing.effectivePrice,
        compare_at_price: pricing.originalPrice ?? item.compare_at_price,
      }
    })
  }, [items, sitewidePromotion])

  const totals = useMemo(() => {
    let totalCount = 0
    let subtotal = 0
    let totalMrp = 0
    for (const item of effectiveItems) {
      totalCount += item.quantity
      subtotal += item.price * item.quantity
      const mrp = item.compare_at_price && item.compare_at_price > item.price ? item.compare_at_price : item.price
      totalMrp += mrp * item.quantity
    }
    return {
      totalCount,
      subtotal,
      totalMrp,
      totalSavings: Math.max(0, totalMrp - subtotal),
    }
  }, [effectiveItems])

  return (
    <CartContext.Provider
      value={{
        items: effectiveItems,
        ...totals,
        appliedCouponCode,
        setAppliedCouponCode,
        isCartOpen,
        setCartOpen,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        saveLastOrder,
        getLastOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return ctx
}
