'use client'

import { useState } from 'react'
import AdminSidebar from './AdminSidebar'

interface AdminDashboardShellProps {
  userEmail: string
  children: React.ReactNode
}

export default function AdminDashboardShell({
  userEmail,
  children,
}: AdminDashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0f0f1a' }}>
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {sidebarOpen && (
        <div
          className="admin-mobile-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <main
        className="admin-main-el"
        style={{
          background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
          overflowY: 'auto',
          position: 'relative',
          minHeight: '100vh',
        }}
      >
        {/* Sticky Admin Top Bar */}
        <div
          style={{
            background: 'white',
            borderBottom: '1px solid #e2e8f0',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="admin-mobile-menu-btn"
              aria-label="Toggle admin menu"
            >
              <i className={`fas ${sidebarOpen ? 'fa-times' : 'fa-bars'}`}></i>
            </button>

            <div
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#10b981',
                boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.2)',
              }}
            />
            <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b' }}>
              Catalog System Live
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '4px 10px',
                background: '#f8fafc',
                borderRadius: '50px',
                border: '1px solid #e2e8f0',
              }}
            >
              <div
                style={{
                  width: '21px',
                  height: '21px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #B38728 0%, #D4AF37 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontSize: '9.5px',
                  fontWeight: 700,
                }}
              >
                {userEmail.charAt(0).toUpperCase()}
              </div>
              <span className="admin-user-email-text" style={{ fontSize: '10px', color: '#334155', fontWeight: 500 }}>
                {userEmail}
              </span>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="admin-panel-root" style={{ padding: '12px 10px' }}>
          {children}
        </div>
      </main>
    </div>
  )
}
