import Link from 'next/link'
import OrdersTable from '@/components/admin/OrdersTable'

export const dynamic = 'force-dynamic'

export default function AdminOrdersPage() {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
        <Link
          href="/admin/dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '10.5px',
            fontWeight: 600,
            color: '#4B5563',
            textDecoration: 'none',
          }}
        >
          <i className="fas fa-arrow-left"></i>
          <span>Back to Admin Overview</span>
        </Link>
      </div>

      <OrdersTable />
    </div>
  )
}
