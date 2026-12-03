'use client'

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import type { Product } from '@/lib/types'

export interface CartItem {
  id: string
  code: string
  title: string
  image_url: string
  category: string
  price: number
  compare_at_price?: number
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
const LAST_ORDER_STORAGE_KEY = 'ash_last_order_v1'

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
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
    } catch {
      // Ignore invalid localStorage state
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Ignore quota errors
    }
  }, [items, hydrated])

  const addItem = useCallback((product: Product, qty = 1, openDrawer = true) => {
    const unitPrice = Number(product.price || 0)
    if (!Number.isFinite(unitPrice) || unitPrice < 1) return

    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.id === product.id || i.code === product.code)
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: Math.min(20, item.quantity + qty) } : item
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
          price: unitPrice,
          compare_at_price: product.compare_at_price,
          quantity: Math.max(1, Math.min(20, qty)),
          is_ndd: product.is_ndd,
        },
      ]
    })

    if (openDrawer) {
      setCartOpen(true)
    }
  }, [])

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
    try {
      localStorage.removeItem(CART_STORAGE_KEY)
    } catch {}
  }, [])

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

  const totals = useMemo(() => {
    let totalCount = 0
    let subtotal = 0
    let totalMrp = 0
    for (const item of items) {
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
  }, [items])

  return (
    <CartContext.Provider
      value={{
        items,
        ...totals,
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
