'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useState } from 'react'

interface AdminSidebarProps {
  isOpen?: boolean
  onClose?: () => void
}

export default function AdminSidebar({ isOpen = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [hoveredLink, setHoveredLink] = useState<string | null>(null)

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {}
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
    } catch {}
    router.refresh()
    window.location.href = '/'
  }

  const navItems = [
    { href: '/admin/dashboard', icon: 'fas fa-th-large', label: 'Overview Dashboard' },
    { href: '/admin/dashboard/orders', icon: 'fas fa-receipt', label: 'Customer Orders' },
    { href: '/admin/dashboard?tab=promotions', icon: 'fas fa-bullhorn', label: 'Promotions & Banners' },
    { href: '/admin/dashboard?tab=coupons', icon: 'fas fa-ticket-alt', label: 'Coupon Maker' },
    { href: '/admin/dashboard/products/new', icon: 'fas fa-plus-circle', label: 'Add New Product' },
    { href: '/products', icon: 'fas fa-store', label: 'Live Master Catalog' },
    { href: '/products?category=saree', icon: 'fas fa-female', label: 'Saree Collection' },
    { href: '/products?category=fabric', icon: 'fas fa-scroll', label: 'Fabric Collection' },
  ]

  const isActive = (href: string) =>
    href === '/admin/dashboard/orders'
      ? pathname.startsWith('/admin/dashboard/orders')
      : pathname === href

  return (
    <aside
      className={`admin-sidebar-el${isOpen ? ' open' : ''}`}
      style={{
        background: '#1A1D20',
        color: '#E6E9EE',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        borderRight: '1px solid rgba(229, 210, 184, 0.15)',
      }}
    >
      {/* Logo & Brand Header */}
      <div
        style={{
          padding: '16px 14px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            style={{
              position: 'relative',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              overflow: 'hidden',
              background: '#FFFFFF',
              border: '1.5px solid rgba(212, 175, 55, 0.75)',
              boxShadow: '0 4px 12px rgba(212, 175, 55, 0.25)',
              flexShrink: 0,
            }}
          >
            <Image
              src="/assets/images/as-handloom-logo.png"
              alt="A S Handloom"
              fill
              sizes="34px"
              style={{ objectFit: 'contain', padding: '2px' }}
            />
          </div>
          <div>
            <div
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '0.88rem',
                fontWeight: 700,
                color: '#FFFFFF',
                lineHeight: 1.1,
              }}
            >
              A S Handloom
            </div>
            <div style={{ fontSize: '8px', color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, marginTop: '2px' }}>
              Master Admin Center
            </div>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="admin-mobile-menu-btn"
            aria-label="Close sidebar"
            style={{
              background: 'rgba(255,255,255,0.08)',
              borderColor: 'rgba(255,255,255,0.15)',
              color: '#FFFFFF',
              width: '28px',
              height: '28px',
              fontSize: '12px',
              flexShrink: 0,
            }}
          >
            <i className="fas fa-times"></i>
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav style={{ flex: 1, padding: '16px 12px' }}>
        <div style={{ fontSize: '8.5px', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#7E8694', padding: '0 9px 9px', fontWeight: 700 }}>
          Catalog & Inventory
        </div>

        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {navItems.map((item) => {
            const active = isActive(item.href)
            const hovered = hoveredLink === item.href

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => onClose && onClose()}
                  onMouseEnter={() => setHoveredLink(item.href)}
                  onMouseLeave={() => setHoveredLink(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    textDecoration: 'none',
                    fontSize: '10.5px',
                    fontWeight: active ? 600 : 500,
                    color: active ? '#FFFFFF' : hovered ? '#FFFFFF' : '#A0AAB8',
                    background: active
                      ? 'linear-gradient(135deg, #B89668 0%, #D48C70 100%)'
                      : hovered
                      ? 'rgba(255, 255, 255, 0.05)'
                      : 'transparent',
                    boxShadow: active ? '0 6px 14px -3px rgba(184, 111, 84, 0.4)' : 'none',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <i className={item.icon} style={{ width: '14px', textAlign: 'center', color: active ? '#FFFFFF' : '#B89668' }}></i>
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer Info & Sign Out */}
      <div style={{ padding: '14px 12px', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <Link
          href="/"
          target="_blank"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            borderRadius: '9px',
            color: '#A0AAB8',
            textDecoration: 'none',
            fontSize: '10px',
            marginBottom: '6px',
            transition: 'background 0.2s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <i className="fas fa-external-link-alt" style={{ fontSize: '9.5px', color: '#B89668' }}></i>
          <span>View Public Storefront</span>
        </Link>

        <button
          onClick={handleSignOut}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            borderRadius: '9px',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            background: 'rgba(239, 68, 68, 0.08)',
            color: '#ef4444',
            fontSize: '10px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)'
          }}
        >
          <i className="fas fa-sign-out-alt"></i>
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  )
}
