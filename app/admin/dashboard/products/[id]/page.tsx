import { notFound } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import type { Product } from '@/lib/types'
import { getStoredProducts } from '@/lib/data/store-manager'
import { deserializeSupabaseProduct } from '@/lib/data/supabase-products'
import ProductForm from '@/components/admin/ProductForm'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  let product: Product | null = null
  const localMatch = getStoredProducts().find((p) => p.id === id || p.code === id)

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

  try {
    const supabase = await createServerClient()
    let sbRow = null
    if (UUID_REGEX.test(id)) {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (!error && data) {
        sbRow = data
      }
    }

    if (!sbRow) {
      const { data: byCode, error: errCode } = await supabase
        .from('products')
        .select('*')
        .eq('code', localMatch?.code || id)
        .maybeSingle()

      if (!errCode && byCode) {
        sbRow = byCode
      }
    }

    if (sbRow) {
      product = deserializeSupabaseProduct(sbRow, localMatch)
    }
  } catch (err) {
    console.warn('Supabase fetch failed in EditProductPage, falling back to local dataset:', err)
  }

  if (!product && localMatch) {
    product = localMatch
  }

  if (!product) {
    notFound()
  }

  return (
    <div style={{ width: '100%' }}>
      {/* Page Header */}
      <div style={{ marginBottom: '18px' }}>
        <Link
          href="/admin/dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: '#64748B',
            textDecoration: 'none',
            fontSize: '10px',
            fontWeight: 500,
            marginBottom: '10px',
            transition: 'color 0.2s ease',
          }}
        >
          <i className="fas fa-arrow-left" style={{ fontSize: '9px', color: '#C5A059' }}></i>
          Back to Artisan Inventory
        </Link>
        <h1
          style={{
            fontSize: '20px',
            fontFamily: 'var(--font-heading, "Playfair Display", serif)',
            fontWeight: 600,
            color: '#1E293B',
            marginBottom: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            letterSpacing: '-0.01em',
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              background: 'linear-gradient(135deg, #C5A059 0%, #B76E79 100%)',
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 3px 10px -2px rgba(197, 160, 89, 0.4)',
            }}
          >
            <i className="fas fa-edit" style={{ color: 'white', fontSize: '12px' }}></i>
          </div>
          Edit Weave & Fabric Masterpiece
        </h1>
        <p style={{ color: '#64748B', fontSize: '10.5px', margin: 0 }}>
          Refining design code:{' '}
          <span
            style={{
              fontWeight: 600,
              color: '#8A5A2B',
              background: 'rgba(197, 160, 89, 0.15)',
              padding: '2px 6px',
              borderRadius: '5px',
              fontSize: '10px',
            }}
          >
            {product.code}
          </span>
        </p>
      </div>
      
      <ProductForm
        initialValues={product}
        productId={id}
      />
    </div>
  )
}
