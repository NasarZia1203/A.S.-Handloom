'use client'

type CheckboxProps = {
  checked: boolean
  onToggle: () => void
  children: string
  disabled?: boolean
}

export default function Checkbox({ checked, onToggle, children, disabled = false }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        fontSize: '13px',
        fontWeight: 600,
        color: '#374151',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '18px',
          height: '18px',
          borderRadius: '5px',
          border: checked ? '1.5px solid #1C1917' : '1.5px solid #B8AE9C',
          background: checked ? '#1C1917' : '#FFFFFF',
          transition: 'background-color 0.15s ease, border-color 0.15s ease',
        }}
      >
        {checked && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </span>
      {children}
    </button>
  )
}
