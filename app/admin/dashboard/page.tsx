import { getAllMergedProducts } from '@/lib/data/supabase-products'
import AdminDashboardClient, { type AdminDashboardTab } from '@/components/admin/AdminDashboardClient'

export const dynamic = 'force-dynamic'

const VALID_TABS: AdminDashboardTab[] = [
  'inventory',
  'orders',
  'promotions',
  'coupons',
  'categories',
  'sections',
  'settings',
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const [productList, resolvedParams] = await Promise.all([
    getAllMergedProducts(),
    searchParams,
  ])

  const requestedTab = resolvedParams?.tab as AdminDashboardTab | undefined
  const initialTab: AdminDashboardTab =
    requestedTab && VALID_TABS.includes(requestedTab) ? requestedTab : 'inventory'

  const counts = {
    total: productList.length,
    active: productList.filter((p) => p.is_active).length,
    sarees: productList.filter((p) => p.category === 'saree').length,
    fabrics: productList.filter((p) => p.category === 'fabric').length,
    chadars: productList.filter((p) => ['chadar', 'gamcha', 'lungi'].includes(p.category)).length,
    suits: productList.filter((p) => ['suit-salwar', 'dupatta-stole'].includes(p.category)).length,
  }

  return <AdminDashboardClient initialCounts={counts} initialTab={initialTab} />
}
