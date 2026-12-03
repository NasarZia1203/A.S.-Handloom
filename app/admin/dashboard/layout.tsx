import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createAuthClient } from '@/lib/supabase/server'
import AdminDashboardShell from '@/components/admin/AdminDashboardShell'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const hasLocalAdmin = cookieStore.get('ashandloom_admin_session')?.value === 'authenticated_admin'

  let user = null
  try {
    const supabase = await createAuthClient()
    const { data } = await supabase.auth.getUser()
    user = data.user
  } catch {}

  if (!user && !hasLocalAdmin) {
    redirect('/admin/login')
  }

  const userEmail = user?.email || 'zia.nasar02@gmail.com'

  return <AdminDashboardShell userEmail={userEmail}>{children}</AdminDashboardShell>
}
