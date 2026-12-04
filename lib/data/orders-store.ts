import Razorpay from 'razorpay'
import type { OrderFulfillmentStatus, OrderItemRecord, OrderRecord } from '@/lib/types'
import { createServerClient } from '@/lib/supabase/server'
import { getStoredOrders, upsertStoredOrder } from '@/lib/data/store-manager'

function getRazorpayClient(): Razorpay | null {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) return null
  return new Razorpay({ key_id: keyId, key_secret: keySecret })
}

function mapRowToOrder(row: Record<string, any>): OrderRecord {
  return {
    id: String(row.id || row.order_id),
    order_id: String(row.order_id || row.id),
    payment_id: row.payment_id ? String(row.payment_id) : undefined,
    payment_method: row.payment_method === 'WHATSAPP_ORDER' ? 'WHATSAPP_ORDER' : 'ONLINE_RAZORPAY',
    payment_status: row.payment_status || 'PENDING',
    fulfillment_status: row.fulfillment_status || 'NEW',
    amount_in_inr: Number(row.amount_in_inr || 0),
    currency: String(row.currency || 'INR'),
    items_summary: String(row.items_summary || ''),
    items: Array.isArray(row.items) ? row.items : [],
    customer_name: String(row.customer_name || ''),
    customer_phone: String(row.customer_phone || ''),
    customer_email: String(row.customer_email || ''),
    shipping_address: String(row.shipping_address || ''),
    shipping_landmark: row.shipping_landmark ? String(row.shipping_landmark) : undefined,
    shipping_city: String(row.shipping_city || ''),
    shipping_state: String(row.shipping_state || ''),
    shipping_pincode: String(row.shipping_pincode || ''),
    order_notes: row.order_notes ? String(row.order_notes) : undefined,
    coupon_code: row.coupon_code ? String(row.coupon_code) : undefined,
    coupon_discount_in_inr:
      row.coupon_discount_in_inr !== undefined && row.coupon_discount_in_inr !== null
        ? Number(row.coupon_discount_in_inr)
        : undefined,
    sitewide_discount_in_inr:
      row.sitewide_discount_in_inr !== undefined && row.sitewide_discount_in_inr !== null
        ? Number(row.sitewide_discount_in_inr)
        : undefined,
    delivery_partner: row.delivery_partner ? String(row.delivery_partner) : undefined,
    awb_number: row.awb_number ? String(row.awb_number) : undefined,
    shipped_at: row.shipped_at ? String(row.shipped_at) : undefined,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || row.created_at || new Date().toISOString()),
  }
}

export async function upsertOrderRecord(
  input: Partial<OrderRecord> & { order_id: string }
): Promise<OrderRecord> {
  const existingLocal = getStoredOrders().find(
    (o) => o.order_id === input.order_id || o.id === input.order_id
  )
  const now = new Date().toISOString()

  const merged: OrderRecord = {
    id: input.id || existingLocal?.id || input.order_id,
    order_id: input.order_id,
    payment_id: input.payment_id ?? existingLocal?.payment_id,
    payment_method: input.payment_method ?? existingLocal?.payment_method ?? 'ONLINE_RAZORPAY',
    payment_status: input.payment_status ?? existingLocal?.payment_status ?? 'PENDING',
    fulfillment_status: input.fulfillment_status ?? existingLocal?.fulfillment_status ?? 'NEW',
    amount_in_inr: input.amount_in_inr ?? existingLocal?.amount_in_inr ?? 0,
    currency: input.currency ?? existingLocal?.currency ?? 'INR',
    items_summary: input.items_summary ?? existingLocal?.items_summary ?? '',
    items:
      input.items && input.items.length > 0
        ? input.items
        : existingLocal?.items || [],
    customer_name: input.customer_name ?? existingLocal?.customer_name ?? '',
    customer_phone: input.customer_phone ?? existingLocal?.customer_phone ?? '',
    customer_email: input.customer_email ?? existingLocal?.customer_email ?? '',
    shipping_address: input.shipping_address ?? existingLocal?.shipping_address ?? '',
    shipping_landmark: input.shipping_landmark ?? existingLocal?.shipping_landmark,
    shipping_city: input.shipping_city ?? existingLocal?.shipping_city ?? '',
    shipping_state: input.shipping_state ?? existingLocal?.shipping_state ?? '',
    shipping_pincode: input.shipping_pincode ?? existingLocal?.shipping_pincode ?? '',
    order_notes: input.order_notes ?? existingLocal?.order_notes,
    coupon_code: input.coupon_code ?? existingLocal?.coupon_code,
    coupon_discount_in_inr: input.coupon_discount_in_inr ?? existingLocal?.coupon_discount_in_inr,
    sitewide_discount_in_inr: input.sitewide_discount_in_inr ?? existingLocal?.sitewide_discount_in_inr,
    delivery_partner: input.delivery_partner ?? existingLocal?.delivery_partner,
    awb_number: input.awb_number ?? existingLocal?.awb_number,
    shipped_at: input.shipped_at ?? existingLocal?.shipped_at,
    created_at: input.created_at || existingLocal?.created_at || now,
    updated_at: now,
  }

  upsertStoredOrder(merged)

  try {
    const supabase = await createServerClient()
    const { error } = await supabase.from('orders').upsert(merged, { onConflict: 'order_id' })
    if (error && /coupon_code|coupon_discount_in_inr|sitewide_discount_in_inr/i.test(error.message || '')) {
      const { coupon_code: _cc, coupon_discount_in_inr: _cd, sitewide_discount_in_inr: _sd, ...legacyRow } = merged
      await supabase.from('orders').upsert(legacyRow, { onConflict: 'order_id' })
    }
  } catch {
    // Supabase orders table optional until migration runs
  }

  return merged
}

async function fetchRazorpayOrdersSummary(): Promise<OrderRecord[]> {
  const rzp = getRazorpayClient()
  if (!rzp) return []

  try {
    const list = await rzp.orders.all({ count: 40 })
    const items = Array.isArray(list?.items) ? list.items : []

    const mapped = await Promise.all(
      items.map(async (ord: any): Promise<OrderRecord> => {
        const notes = (ord.notes && typeof ord.notes === 'object' ? ord.notes : {}) as Record<
          string,
          unknown
        >
        const strNote = (k: string) => (notes[k] !== undefined && notes[k] !== null ? String(notes[k]) : '')

        let paymentId: string | undefined
        let contactFallback = ''
        let emailFallback = ''

        if (ord.status === 'paid' || Number(ord.amount_paid || 0) > 0) {
          try {
            const payList = await rzp.orders.fetchPayments(ord.id)
            const payments = Array.isArray(payList?.items) ? payList.items : []
            const captured =
              payments.find((p: any) => p.status === 'captured') ||
              payments.find((p: any) => p.status === 'authorized') ||
              payments[0]
            if (captured) {
              paymentId = String(captured.id)
              contactFallback = captured.contact ? String(captured.contact) : ''
              emailFallback = captured.email ? String(captured.email) : ''
            }
          } catch {
            // Skip payment sub-lookup on transient API limit
          }
        }

        const createdIso = ord.created_at
          ? new Date(Number(ord.created_at) * 1000).toISOString()
          : new Date().toISOString()

        const parsedItems: OrderItemRecord[] = []
        if (strNote('product_code')) {
          parsedItems.push({
            code: strNote('product_code'),
            title: strNote('product_name') || strNote('product_code'),
            quantity: 1,
            price: Math.round(Number(ord.amount || 0) / 100),
          })
        }

        return {
          id: String(ord.id),
          order_id: String(ord.id),
          payment_id: paymentId,
          payment_method: 'ONLINE_RAZORPAY',
          payment_status:
            ord.status === 'paid'
              ? 'PAID'
              : ord.status === 'attempted'
                ? 'PENDING'
                : 'PENDING',
          fulfillment_status: 'NEW',
          amount_in_inr: Math.round(Number(ord.amount || 0) / 100),
          currency: String(ord.currency || 'INR'),
          items_summary:
            strNote('items_summary') ||
            (strNote('product_code') ? `${strNote('product_code')} x1` : String(ord.receipt || ord.id)),
          items: parsedItems,
          customer_name: strNote('customer_name') || 'Online Customer',
          customer_phone: strNote('customer_phone') || contactFallback,
          customer_email: strNote('customer_email') || emailFallback,
          shipping_address: strNote('shipping_address'),
          shipping_landmark: strNote('shipping_landmark') || undefined,
          shipping_city: strNote('shipping_city'),
          shipping_state: strNote('shipping_state'),
          shipping_pincode: strNote('shipping_pincode'),
          order_notes: strNote('order_notes') || undefined,
          created_at: createdIso,
          updated_at: createdIso,
        }
      })
    )

    return mapped
  } catch {
    return []
  }
}

export async function getAllMergedOrders(): Promise<OrderRecord[]> {
  const orderMap = new Map<string, OrderRecord>()

  // 1. Live Razorpay orders (base layer so past/serverless online transactions are always visible)
  const rzpOrders = await fetchRazorpayOrdersSummary()
  for (const ord of rzpOrders) {
    orderMap.set(ord.order_id, ord)
  }

  // 2. Local store orders (override/enrich Razorpay notes cleanly)
  for (const local of getStoredOrders()) {
    const prev = orderMap.get(local.order_id)
    orderMap.set(local.order_id, {
      ...(prev || {}),
      ...local,
      payment_id: local.payment_id || prev?.payment_id,
      payment_status:
        local.payment_status === 'PAID' || prev?.payment_status === 'PAID'
          ? 'PAID'
          : local.payment_status,
      items: local.items && local.items.length > 0 ? local.items : prev?.items || [],
    })
  }

  // 3. Supabase orders (authoritative persisted admin edits when table exists)
  try {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)
    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const mapped = mapRowToOrder(row)
        const prev = orderMap.get(mapped.order_id)
        orderMap.set(mapped.order_id, {
          ...(prev || {}),
          ...mapped,
          payment_id: mapped.payment_id || prev?.payment_id,
          items: mapped.items.length > 0 ? mapped.items : prev?.items || [],
        })
      }
    }
  } catch {
    // Supabase table optional
  }

  return Array.from(orderMap.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )
}

export async function getOrderByIdOrOrderId(id: string): Promise<OrderRecord | null> {
  const all = await getAllMergedOrders()
  const match = all.find((o) => o.order_id === id || o.id === id)
  if (match) return match

  // Fallback: direct Razorpay fetch if order_id starts with order_
  if (id.startsWith('order_')) {
    const rzp = getRazorpayClient()
    if (rzp) {
      try {
        const ord = await rzp.orders.fetch(id)
        if (ord) {
          const notes = (ord.notes && typeof ord.notes === 'object' ? ord.notes : {}) as Record<
            string,
            unknown
          >
          const strNote = (k: string) =>
            notes[k] !== undefined && notes[k] !== null ? String(notes[k]) : ''
          const payList = await rzp.orders.fetchPayments(ord.id).catch(() => null)
          const payments = Array.isArray(payList?.items) ? payList.items : []
          const captured =
            payments.find((p: any) => p.status === 'captured') || payments[0]

          return {
            id: String(ord.id),
            order_id: String(ord.id),
            payment_id: captured?.id ? String(captured.id) : undefined,
            payment_method: 'ONLINE_RAZORPAY',
            payment_status: ord.status === 'paid' ? 'PAID' : 'PENDING',
            fulfillment_status: 'NEW',
            amount_in_inr: Math.round(Number(ord.amount || 0) / 100),
            currency: String(ord.currency || 'INR'),
            items_summary: strNote('items_summary') || String(ord.receipt || ord.id),
            items: [],
            customer_name: strNote('customer_name') || 'Online Customer',
            customer_phone: strNote('customer_phone') || (captured?.contact ? String(captured.contact) : ''),
            customer_email: strNote('customer_email') || (captured?.email ? String(captured.email) : ''),
            shipping_address: strNote('shipping_address'),
            shipping_landmark: strNote('shipping_landmark') || undefined,
            shipping_city: strNote('shipping_city'),
            shipping_state: strNote('shipping_state'),
            shipping_pincode: strNote('shipping_pincode'),
            order_notes: strNote('order_notes') || undefined,
            created_at: ord.created_at
              ? new Date(Number(ord.created_at) * 1000).toISOString()
              : new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        }
      } catch {
        // Not found
      }
    }
  }

  return null
}

export async function updateAdminOrder(
  id: string,
  updates: {
    fulfillment_status?: OrderFulfillmentStatus
    order_notes?: string
    delivery_partner?: string
    awb_number?: string
  }
): Promise<OrderRecord | null> {
  const current = await getOrderByIdOrOrderId(id)
  if (!current) return null

  const nextStatus = updates.fulfillment_status ?? current.fulfillment_status
  const shouldSetShippedAt =
    (nextStatus === 'SHIPPED' || nextStatus === 'DELIVERED') && !current.shipped_at

  return upsertOrderRecord({
    ...current,
    fulfillment_status: nextStatus,
    ...(updates.order_notes !== undefined ? { order_notes: updates.order_notes } : {}),
    ...(updates.delivery_partner !== undefined ? { delivery_partner: updates.delivery_partner } : {}),
    ...(updates.awb_number !== undefined ? { awb_number: updates.awb_number } : {}),
    ...(shouldSetShippedAt ? { shipped_at: new Date().toISOString() } : {}),
  })
}
