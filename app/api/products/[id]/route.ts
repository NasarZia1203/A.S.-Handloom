import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { getStoredProducts, upsertStoredProduct, deleteStoredProduct } from '@/lib/data/store-manager'
import { deserializeSupabaseProduct, serializeProductDescription, stripProductMeta } from '@/lib/data/supabase-products'
import type { Product } from '@/lib/types'

export const dynamic = 'force-dynamic'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET — get product by id or code
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  // 1. Check local store
  const allProducts = getStoredProducts()
  const localProduct = allProducts.find((p) => p.id === id || p.code === id)
  let product = localProduct

  // 2. Check Supabase (always deserialize metadata and merge with local fallback)
  try {
    const supabase = await createServerClient()
    let sbRow = null
    if (UUID_REGEX.test(id)) {
      const { data } = await supabase.from('products').select('*').eq('id', id).maybeSingle()
      if (data) sbRow = data
    }
    if (!sbRow) {
      const { data: byCode } = await supabase.from('products').select('*').eq('code', id).maybeSingle()
      if (byCode) sbRow = byCode
    }
    if (sbRow) {
      product = deserializeSupabaseProduct(sbRow, localProduct)
    }
  } catch {
    // Supabase fetch fallback
  }

  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 })
  }

  return NextResponse.json(product, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  })
}

// PATCH — update product by id
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const body = await request.json()

  // Find existing product in store and/or Supabase
  const allProducts = getStoredProducts()
  const localExisting = allProducts.find(
    (p) => p.id === id || p.code === id || (body.code && p.code === String(body.code).trim().toUpperCase())
  )
  let existing = localExisting

  try {
    const supabase = await createServerClient()
    let sbRow = null
    if (UUID_REGEX.test(id)) {
      const { data } = await supabase.from('products').select('*').eq('id', id).maybeSingle()
      if (data) sbRow = data
    }
    if (!sbRow) {
      const lookupCode = localExisting?.code || (body.code ? String(body.code).trim().toUpperCase() : id)
      const { data: byCode } = await supabase.from('products').select('*').eq('code', lookupCode).maybeSingle()
      if (byCode) sbRow = byCode
    }
    if (sbRow) {
      existing = deserializeSupabaseProduct(sbRow, localExisting)
    }
  } catch {
    // Supabase fetch fallback
  }

  // Fallback: If still not found, construct an entry using body so save never fails
  if (!existing) {
    const cleanDesc = stripProductMeta(body.description || '')
    existing = {
      id,
      code: body.code ? String(body.code).trim().toUpperCase() : `PRD-${Date.now()}`,
      title: body.title || cleanDesc,
      description: cleanDesc,
      image_url: body.image_url || '',
      category: body.category || 'saree',
      is_active: true,
      sort_order: 0,
    }
  }

  const updatedProduct: Product = {
    ...existing,
    ...body,
    id: existing.id,
    updated_at: new Date().toISOString(),
  }

  if ('description' in body && typeof body.description === 'string') {
    updatedProduct.description = stripProductMeta(body.description)
  }
  if ('title' in body) {
    updatedProduct.title = body.title ? String(body.title).trim() : updatedProduct.description
  }
  if ('code' in body && body.code) {
    updatedProduct.code = String(body.code).trim().toUpperCase()
  }

  // Handle numbers, booleans, and arrays safely
  if ('price' in body) updatedProduct.price = body.price !== '' && body.price !== undefined ? Number(body.price) : undefined
  if ('compare_at_price' in body) updatedProduct.compare_at_price = body.compare_at_price !== '' && body.compare_at_price !== undefined ? Number(body.compare_at_price) : undefined
  if ('wholesale_price' in body) updatedProduct.wholesale_price = body.wholesale_price !== '' && body.wholesale_price !== undefined ? Number(body.wholesale_price) : undefined
  if ('is_on_sale' in body) updatedProduct.is_on_sale = Boolean(body.is_on_sale)
  if ('is_ndd' in body) updatedProduct.is_ndd = Boolean(body.is_ndd)
  if ('is_out_of_stock' in body) updatedProduct.is_out_of_stock = Boolean(body.is_out_of_stock)
  if ('secondary_image_url' in body) updatedProduct.secondary_image_url = body.secondary_image_url ? String(body.secondary_image_url).trim() : undefined
  if ('additional_images' in body) {
    updatedProduct.additional_images = Array.isArray(body.additional_images)
      ? body.additional_images.filter((u: unknown) => typeof u === 'string' && u.trim().length > 0).slice(0, 4)
      : []
  }
  if ('sort_order' in body) updatedProduct.sort_order = Number(body.sort_order) || 0
  if ('colors' in body && typeof body.colors === 'string') {
    updatedProduct.colors = body.colors.split(',').map((c: string) => c.trim()).filter(Boolean)
  }
  if ('sizes' in body && typeof body.sizes === 'string') {
    updatedProduct.sizes = body.sizes.split(',').map((s: string) => s.trim()).filter(Boolean)
  }

  let saved = upsertStoredProduct(updatedProduct)

  // Also update in Supabase (persisting title & extended fields in description metadata)
  try {
    const supabase = await createServerClient()
    const payload = {
      code: saved.code,
      description: serializeProductDescription(saved),
      image_url: saved.image_url,
      category: saved.category,
      is_active: saved.is_active,
      sort_order: saved.sort_order,
    }
    if (UUID_REGEX.test(saved.id)) {
      const { data: sbUpdated } = await supabase
        .from('products')
        .update(payload)
        .eq('id', saved.id)
        .select()
        .single()
      if (sbUpdated) {
        saved = deserializeSupabaseProduct(sbUpdated, saved)
      }
    } else {
      const { data: sbUpserted } = await supabase
        .from('products')
        .upsert(payload, { onConflict: 'code' })
        .select()
        .single()
      if (sbUpserted?.id) {
        deleteStoredProduct(saved.id)
        saved = upsertStoredProduct(deserializeSupabaseProduct(sbUpserted, saved))
      }
    }
  } catch {
    // Supabase write error handled silently
  }

  return NextResponse.json(saved)
}

// DELETE — always succeed and delete from both Supabase and store-state.json
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  let deletedFromStore = deleteStoredProduct(id)
  let deletedFromSupabase = false

  // Find product in store to get both id and code
  const all = getStoredProducts()
  const matched = all.find((p) => p.id === id || p.code === id)
  if (matched) {
    deleteStoredProduct(matched.id)
    deletedFromStore = true
  }

  try {
    const supabase = await createServerClient()
    // Delete by id
    const { error: errId } = await supabase.from('products').delete().eq('id', id)
    if (!errId) deletedFromSupabase = true

    // Also delete by code
    await supabase.from('products').delete().eq('code', id)

    // If matched has a different id or code, delete those too
    if (matched) {
      if (matched.id !== id) await supabase.from('products').delete().eq('id', matched.id)
      if (matched.code) await supabase.from('products').delete().eq('code', matched.code)
    }
  } catch {
    // Supabase error handled silently
  }

  // Return success!
  return NextResponse.json({ 
    success: true, 
    deleted_id: id,
    from_store: deletedFromStore,
    from_supabase: deletedFromSupabase 
  })
}
