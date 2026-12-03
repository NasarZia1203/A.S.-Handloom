import ProductForm from '@/components/admin/ProductForm'
import Link from 'next/link'

export default function NewProductPage() {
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
            <i className="fas fa-plus" style={{ color: 'white', fontSize: '12px' }}></i>
          </div>
          Add New Masterpiece
        </h1>
        <p style={{ color: '#64748B', fontSize: '10.5px', margin: 0 }}>
          Register a handcrafted saree or pure artisanal fabric into the A S Handloom Bhagalpur catalog.
        </p>
      </div>
      
      <ProductForm />
    </div>
  )
}
