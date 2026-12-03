import { redirect } from 'next/navigation'
import { getAdminSession } from '@/lib/auth/session'
import AdminDashboardShell from '@/components/admin/AdminDashboardShell'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const admin = await getAdminSession()

  if (!admin) {
    redirect('/admin/login')
  }

  return <AdminDashboardShell userEmail={admin.email}>{children}</AdminDashboardShell>
}
