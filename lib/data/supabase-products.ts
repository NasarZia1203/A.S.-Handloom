import type { Product } from '@/lib/types'
import { createServerClient } from '@/lib/supabase/server'
import { getStoredProducts } from '@/lib/data/store-manager'

const META_PREFIX = '<!--ASH_META:'
const META_SUFFIX = '-->'
const META_REGEX = /\n?<!--ASH_META:([\s\S]*?)-->\s*$/

interface ProductMetaPayload {
  title?: string
  secondary_image_url?: string
  additional_images?: string[]
  product_type?: string
  price?: number
  compare_at_price?: number
  wholesale_price?: number
  min_wholesale_qty?: string
  is_on_sale?: boolean
  is_ndd?: boolean
  is_out_of_stock?: boolean
  gsm?: string
  weight?: string
  colors?: string[]
  sizes?: string[]
  variants?: Product['variants']
}

/**
 * Strips any embedded ASH_META comment block from a product description.
 */
export function stripProductMeta(rawDescription?: string | null): string {
  if (!rawDescription) return ''
  return rawDescription.replace(META_REGEX, '').trim()
}

/**
 * Serializes a product's human-readable description alongside extended metadata
 * so fields not yet present as dedicated Supabase columns (title, pricing, specs,
 * secondary image, flags) persist reliably across deployments.
 */
export function serializeProductDescription(product: Partial<Product>): string {
  const cleanDescription = stripProductMeta(product.description)

  const meta: ProductMetaPayload = {}
  if (product.title !== undefined && product.title !== '') meta.title = product.title
  if (product.secondary_image_url) meta.secondary_image_url = product.secondary_image_url
  if (Array.isArray(product.additional_images) && product.additional_images.length > 0) {
    meta.additional_images = product.additional_images
  }
  if (product.product_type) meta.product_type = product.product_type
  if (typeof product.price === 'number' && !Number.isNaN(product.price)) meta.price = product.price
  if (typeof product.compare_at_price === 'number' && !Number.isNaN(product.compare_at_price)) {
    meta.compare_at_price = product.compare_at_price
  }
  if (typeof product.wholesale_price === 'number' && !Number.isNaN(product.wholesale_price)) {
    meta.wholesale_price = product.wholesale_price
  }
  if (product.min_wholesale_qty) meta.min_wholesale_qty = product.min_wholesale_qty
  if (product.is_on_sale) meta.is_on_sale = true
  if (product.is_ndd) meta.is_ndd = true
  if (product.is_out_of_stock) meta.is_out_of_stock = true
  if (product.gsm) meta.gsm = product.gsm
  if (product.weight) meta.weight = product.weight
  if (Array.isArray(product.colors) && product.colors.length > 0) meta.colors = product.colors
  if (Array.isArray(product.sizes) && product.sizes.length > 0) meta.sizes = product.sizes
  if (Array.isArray(product.variants) && product.variants.length > 0) meta.variants = product.variants

  if (Object.keys(meta).length === 0) {
    return cleanDescription
  }

  return `${cleanDescription}\n${META_PREFIX}${JSON.stringify(meta)}${META_SUFFIX}`
}

/**
 * Parses a raw Supabase products row (including any embedded ASH_META payload)
 * and merges optional local store fallback fields into a complete Product object.
 */
export function deserializeSupabaseProduct(
  row: Record<string, any>,
  localFallback?: Partial<Product>
): Product {
  const rawDescription = typeof row.description === 'string' ? row.description : ''
  const match = rawDescription.match(META_REGEX)
  const cleanDescription = stripProductMeta(rawDescription)

  let meta: ProductMetaPayload = {}
  if (match && match[1]) {
    try {
      const parsed = JSON.parse(match[1])
      if (parsed && typeof parsed === 'object') {
        meta = parsed as ProductMetaPayload
      }
    } catch {
      // Ignore malformed metadata block and continue with clean description
    }
  }

  const pickNumber = (val: any, fallback?: number) => {
    if (val === null || val === undefined || val === '') return fallback
    const n = Number(val)
    return Number.isNaN(n) ? fallback : n
  }

  const resolvedTitle =
    meta.title ||
    row.title ||
    localFallback?.title ||
    cleanDescription

  return {
    ...localFallback,
    id: row.id || localFallback?.id || '',
    code: row.code || localFallback?.code || '',
    title: resolvedTitle,
    description: cleanDescription || localFallback?.description || '',
    image_url: row.image_url || localFallback?.image_url || '',
    secondary_image_url:
      meta.secondary_image_url ?? row.secondary_image_url ?? localFallback?.secondary_image_url,
    additional_images:
      meta.additional_images ?? row.additional_images ?? localFallback?.additional_images,
    category: row.category || localFallback?.category || 'saree',
    product_type: meta.product_type ?? row.product_type ?? localFallback?.product_type,
    price: meta.price ?? pickNumber(row.price, localFallback?.price),
    compare_at_price:
      meta.compare_at_price ?? pickNumber(row.compare_at_price, localFallback?.compare_at_price),
    wholesale_price:
      meta.wholesale_price ?? pickNumber(row.wholesale_price, localFallback?.wholesale_price),
    min_wholesale_qty:
      meta.min_wholesale_qty ?? row.min_wholesale_qty ?? localFallback?.min_wholesale_qty,
    is_on_sale: meta.is_on_sale ?? row.is_on_sale ?? localFallback?.is_on_sale ?? false,
    is_ndd: meta.is_ndd ?? row.is_ndd ?? localFallback?.is_ndd ?? false,
    is_out_of_stock:
      meta.is_out_of_stock ?? row.is_out_of_stock ?? localFallback?.is_out_of_stock ?? false,
    gsm: meta.gsm ?? row.gsm ?? localFallback?.gsm,
    weight: meta.weight ?? row.weight ?? localFallback?.weight,
    colors: meta.colors ?? row.colors ?? localFallback?.colors,
    sizes: meta.sizes ?? row.sizes ?? localFallback?.sizes,
    variants: meta.variants ?? row.variants ?? localFallback?.variants,
    is_active: row.is_active ?? localFallback?.is_active ?? true,
    sort_order: row.sort_order ?? localFallback?.sort_order ?? 0,
    created_at: row.created_at ?? localFallback?.created_at,
    updated_at: row.updated_at ?? localFallback?.updated_at,
  }
}

/**
 * Fetches products from Supabase (deserializing ASH_META) and merges with any
 * local-only products stored in store-state.json.
 */
export async function getAllMergedProducts(): Promise<Product[]> {
  const localItems = getStoredProducts()

  try {
    const supabase = await createServerClient()
    const { data, error } = await supabase.from('products').select('*')
    if (!error && data && data.length > 0) {
      const mergedFromSupabase = data.map((sbProd) => {
        const local = localItems.find((p) => p.id === sbProd.id || p.code === sbProd.code)
        return deserializeSupabaseProduct(sbProd, local)
      })
      const unmatchedLocal = localItems.filter(
        (local) => !mergedFromSupabase.some((sb) => sb.id === local.id || sb.code === local.code)
      )
      return [...mergedFromSupabase, ...unmatchedLocal]
    }
  } catch {
    // Fall back to local products
  }

  return localItems
}
