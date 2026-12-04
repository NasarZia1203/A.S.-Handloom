'use client'

type SwitchProps = {
  checked: boolean
  onToggle: () => void
  label: string
  disabled?: boolean
}

export default function Switch({ checked, onToggle, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      style={{
        position: 'relative',
        width: '56px',
        height: '32px',
        borderRadius: '999px',
        border: 'none',
        padding: 0,
        flexShrink: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        background: checked ? '#2D6A4F' : '#D1D5DB',
        transition: 'background-color 0.2s ease',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '4px',
          left: '4px',
          width: '24px',
          height: '24px',
          borderRadius: '50%',
          background: '#FFFFFF',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
          transform: checked ? 'translateX(24px)' : 'translateX(0)',
          transition: 'transform 0.2s ease',
        }}
      />
    </button>
  )
}
