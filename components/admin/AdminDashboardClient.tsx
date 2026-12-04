'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import ProductTable from '@/components/admin/ProductTable'
import OrdersTable from '@/components/admin/OrdersTable'
import CategoryManager from '@/components/admin/CategoryManager'
import SectionBuilder from '@/components/admin/SectionBuilder'
import PromotionManager from '@/components/admin/PromotionManager'
import CouponManager from '@/components/admin/CouponManager'
import StoreSettingsView from '@/components/admin/StoreSettingsView'
import ThreeDTilt from '@/components/ThreeDTilt'

export type AdminDashboardTab =
  | 'inventory'
  | 'orders'
  | 'promotions'
  | 'coupons'
  | 'categories'
  | 'sections'
  | 'settings'

interface AdminDashboardClientProps {
  initialCounts: {
    total: number
    active: number
    sarees: number
    fabrics: number
    chadars: number
    suits: number
  }
  initialTab?: AdminDashboardTab
}

export default function AdminDashboardClient({
  initialCounts,
  initialTab = 'inventory',
}: AdminDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<AdminDashboardTab>(initialTab)

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  const stats = [
    {
      label: 'Total Catalog Weaves',
      value: initialCounts.total,
      sub: 'Wholesale & Retail Ready',
      icon: 'fas fa-boxes',
      color: '#B38728',
      bg: '#FFF9E6',
      border: 'rgba(212, 175, 55, 0.35)',
    },
    {
      label: 'Active on Storefront',
      value: initialCounts.active,
      sub: 'Visible on A S Handloom',
      icon: 'fas fa-check-circle',
      color: '#2D6A4F',
      bg: '#F0F7F2',
      border: 'rgba(45, 106, 79, 0.35)',
    },
    {
      label: 'Handloom Sarees',
      value: initialCounts.sarees,
      sub: 'Desi Silk, Linen, Moonga, Organza',
      icon: 'fas fa-tshirt',
      color: '#C2596A',
      bg: '#FDF2F4',
      border: 'rgba(194, 89, 106, 0.35)',
    },
    {
      label: 'Fabric Yardage Rolls',
      value: initialCounts.fabrics,
      sub: 'Linen 80/70/60 LEA, Khadi, Tussar',
      icon: 'fas fa-scroll',
      color: '#C05634',
      bg: '#FDF4F0',
      border: 'rgba(192, 86, 52, 0.35)',
    },
    {
      label: 'Chadar, Gamcha & Lungi',
      value: initialCounts.chadars,
      sub: 'Bhagalpuri DULL Chadar & Weaves',
      icon: 'fas fa-bed',
      color: '#D4AF37',
      bg: '#FFF9E6',
      border: 'rgba(212, 175, 55, 0.35)',
    },
    {
      label: 'Suit Salwar & Dupatta',
      value: initialCounts.suits,
      sub: 'Banarsi Cut Fabric Sets',
      icon: 'fas fa-female',
      color: '#6D28D9',
      bg: '#F5F3FF',
      border: 'rgba(109, 40, 217, 0.3)',
    },
  ]

  return (
    <div>
      {/* Page Header with Round Boutique Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Round Boutique Avatar / Showcase */}
          <div
            style={{
              position: 'relative',
              width: '66px',
              height: '66px',
              borderRadius: '50%',
              padding: '3px',
              background: 'linear-gradient(135deg, rgba(212, 175, 55, 0.5) 0%, rgba(255, 255, 255, 0.98) 50%, rgba(197, 160, 89, 0.5) 100%)',
              boxShadow: '0 6px 18px rgba(212, 175, 55, 0.25), 0 0 0 1px rgba(212, 175, 55, 0.4)',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                overflow: 'hidden',
                background: '#1C1917',
              }}
            >
              <img
                src="/assets/images/linen-galaxy-boutique.png"
                alt="Linen Galaxy Flagship Boutique"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
              <span
                style={{
                  background: '#FFF9E6',
                  color: '#996515',
                  border: '1px solid rgba(212, 175, 55, 0.4)',
                  borderRadius: '50px',
                  padding: '3px 9px',
                  fontSize: '8.5px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                }}
              >
                Flagship Enterprise • A S Handloom
              </span>
            </div>
            <h1 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.65rem',
              fontWeight: 700,
              color: '#111827',
              margin: '2px 0 4px',
            }}>
              A S Handloom Master Admin Center
            </h1>
            <p style={{ color: '#4B5563', fontSize: '0.72rem', margin: 0 }}>
              Manage wholesale rolls, retail sarees, Chadars, custom weave types, modular section layout, and global price controls.
            </p>
          </div>
        </div>

        <Link
          href="/admin/dashboard/products/new"
          className="btn-pastel-primary"
          style={{ padding: '9px 18px', fontSize: '10.5px' }}
        >
          <i className="fas fa-plus"></i>
          <span>Add New Product</span>
        </Link>
      </div>

      {/* 3D Overview Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
          gap: '12px',
          marginBottom: '22px',
        }}
      >
        {stats.map((stat, idx) => (
          <ThreeDTilt key={idx} intensity={6}>
            <div
              className="pastel-card"
              style={{
                padding: '14px 12px',
                background: '#FFFFFF',
                borderRadius: '14px',
                border: `1px solid ${stat.border}`,
                boxShadow: '0 4px 12px -3px rgba(17, 24, 39, 0.05)',
                height: '100%',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '8px' }}>
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '8px',
                    background: stat.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: stat.color,
                    fontSize: '12px',
                    flexShrink: 0,
                  }}
                >
                  <i className={stat.icon}></i>
                </div>
                <div style={{ fontSize: '9.5px', fontWeight: 600, color: '#4B5563' }}>
                  {stat.label}
                </div>
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '1.55rem',
                  fontWeight: 700,
                  color: '#111827',
                  lineHeight: 1.1,
                }}
              >
                {stat.value}
              </div>
              <div style={{ fontSize: '8.5px', color: '#6B7280', marginTop: '3px' }}>
                {stat.sub}
              </div>
            </div>
          </ThreeDTilt>
        ))}
      </div>

      {/* Admin Module Switcher Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '6px',
          background: '#FFFFFF',
          padding: '6px',
          borderRadius: '50px',
          border: '1px solid rgba(197, 160, 89, 0.25)',
          boxShadow: '0 3px 12px rgba(17, 24, 39, 0.04)',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
        {[
          { id: 'inventory', label: 'Catalog & Products', icon: 'fas fa-boxes' },
          { id: 'orders', label: 'Customer Orders', icon: 'fas fa-receipt' },
          { id: 'promotions', label: 'Sitewide Sale & Banners', icon: 'fas fa-bullhorn' },
          { id: 'coupons', label: 'Coupon Maker', icon: 'fas fa-ticket-alt' },
          { id: 'categories', label: 'Categories & Weave Types', icon: 'fas fa-layer-group' },
          { id: 'sections', label: 'Homepage Section Builder', icon: 'fas fa-puzzle-piece' },
          { id: 'settings', label: 'Global Prices & Store Settings', icon: 'fas fa-cog' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as AdminDashboardTab)}
            style={{
              flex: 1,
              minWidth: '150px',
              padding: '8px 14px',
              borderRadius: '50px',
              border: 'none',
              background: activeTab === tab.id
                ? 'linear-gradient(135deg, #B38728 0%, #D4AF37 50%, #C59B27 100%)'
                : 'transparent',
              color: activeTab === tab.id ? '#FFFFFF' : '#4B5563',
              fontWeight: activeTab === tab.id ? 700 : 600,
              fontSize: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              boxShadow: activeTab === tab.id ? '0 3px 10px rgba(212, 175, 55, 0.35)' : 'none',
              transition: 'all 0.25s ease',
              whiteSpace: 'nowrap',
            }}
          >
            <i className={tab.icon}></i>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Active Module View */}
      {activeTab === 'inventory' && <ProductTable />}
      {activeTab === 'orders' && <OrdersTable />}
      {activeTab === 'promotions' && <PromotionManager />}
      {activeTab === 'coupons' && <CouponManager />}
      {activeTab === 'categories' && <CategoryManager />}
      {activeTab === 'sections' && <SectionBuilder />}
      {activeTab === 'settings' && <StoreSettingsView />}
    </div>
  )
}
