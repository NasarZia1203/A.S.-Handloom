import { NextResponse } from 'next/server'
import { getSiteSettingsAsync, saveSiteSettingsAsync } from '@/lib/data/promotions-store'
import { getAdminSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const settings = await getSiteSettingsAsync()
    return NextResponse.json(settings)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to get settings' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const admin = await getAdminSession()
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 })
    }
    const body = await request.json()
    const result = await saveSiteSettingsAsync(body)
    return NextResponse.json(result.settings)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update settings' }, { status: 500 })
  }
}
