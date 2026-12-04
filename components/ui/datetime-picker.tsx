'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'

interface DateTimePickerProps {
  id?: string
  value: string // 'YYYY-MM-DDTHH:mm' or ''
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  'aria-label'?: string
}

const GOLD = '#D4AF37'
const GOLD_BORDER = 'rgba(197, 160, 89, 0.3)'
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function parseLocalDateTime(val: string): Date | null {
  if (!val || !val.trim()) return null
  const m = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!m) {
    const fallback = new Date(val)
    return Number.isNaN(fallback.getTime()) ? null : fallback
  }
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    0,
    0
  )
  return Number.isNaN(d.getTime()) ? null : d
}

function formatToLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`
}

function formatDisplayLabel(val: string): string {
  const d = parseLocalDateTime(val)
  if (!d) return ''
  const day = pad2(d.getDate())
  const mon = MONTHS[d.getMonth()].slice(0, 3)
  const yr = d.getFullYear()
  const rawHour = d.getHours()
  const ampm = rawHour >= 12 ? 'PM' : 'AM'
  const h12 = rawHour % 12 || 12
  return `${day} ${mon} ${yr} • ${pad2(h12)}:${pad2(d.getMinutes())} ${ampm}`
}

export default function DateTimePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date & time...',
  disabled = false,
  'aria-label': ariaLabel,
}: DateTimePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const parsedValue = parseLocalDateTime(value)
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const [menuPosition, setMenuPosition] = useState<CSSProperties>({})

  const [viewYear, setViewYear] = useState(() => (parsedValue || new Date()).getFullYear())
  const [viewMonth, setViewMonth] = useState(() => (parsedValue || new Date()).getMonth())

  // Sync calendar month view when opening
  const syncViewToValue = useCallback(() => {
    const base = parseLocalDateTime(value) || new Date()
    setViewYear(base.getFullYear())
    setViewMonth(base.getMonth())
  }, [value])

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const popoverW = Math.min(348, window.innerWidth - 20)
    const popoverH = 340
    const spaceBelow = window.innerHeight - rect.bottom
    const openAbove = spaceBelow < popoverH + 10 && rect.top > spaceBelow
    const left = Math.min(Math.max(10, rect.left), window.innerWidth - popoverW - 10)

    setMenuPosition({
      left,
      width: popoverW,
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updatePopoverPosition()
    window.addEventListener('resize', updatePopoverPosition)
    window.addEventListener('scroll', updatePopoverPosition, true)
    return () => {
      window.removeEventListener('resize', updatePopoverPosition)
      window.removeEventListener('scroll', updatePopoverPosition, true)
    }
  }, [open, updatePopoverPosition])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return
      setOpen(false)
    }
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const activeDate = parsedValue || new Date()
  const activeHour24 = parsedValue ? parsedValue.getHours() : 0
  const activeMinute = parsedValue ? parsedValue.getMinutes() : 0
  const activeAmPm: 'AM' | 'PM' = activeHour24 >= 12 ? 'PM' : 'AM'
  const activeHour12 = activeHour24 % 12 || 12

  const updateDateParts = (next: Date) => {
    onChange(formatToLocalInput(next))
  }

  const selectDay = (dayNum: number) => {
    const base = parsedValue ? new Date(parsedValue) : new Date()
    base.setFullYear(viewYear, viewMonth, dayNum)
    if (!parsedValue) {
      base.setHours(0, 0, 0, 0)
    }
    updateDateParts(base)
  }

  const selectTime12 = (h12: number, min: number, period: 'AM' | 'PM') => {
    const base = parsedValue ? new Date(parsedValue) : new Date(viewYear, viewMonth, activeDate.getDate())
    let h24 = h12 % 12
    if (period === 'PM') h24 += 12
    base.setHours(h24, min, 0, 0)
    updateDateParts(base)
  }

  const goMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  // Build 42 calendar cells
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const today = new Date()

  const cells: Array<{ day: number; inMonth: boolean }> = []
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: 0, inMonth: false })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, inMonth: true })
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: 0, inMonth: false })
  }

  const displayStr = formatDisplayLabel(value)
  const highlighted = open || focused

  const hours12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  const minutes5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          if (!open) syncViewToValue()
          setOpen((prev) => !prev)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '9px 12px',
          borderRadius: '9px',
          border: `1px solid ${highlighted ? GOLD : GOLD_BORDER}`,
          background: disabled ? '#F3F4F6' : '#FFFFFF',
          boxShadow: highlighted ? '0 0 0 3px rgba(212, 175, 55, 0.18)' : 'none',
          color: displayStr ? '#111827' : '#9CA3AF',
          fontFamily: 'inherit',
          fontSize: '12px',
          fontWeight: 600,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          outline: 'none',
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
        }}
      >
        <span
          style={{
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {displayStr || placeholder}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear date and time"
              onClick={(e) => {
                e.stopPropagation()
                onChange('')
              }}
              style={{
                width: '16px',
                height: '16px',
                borderRadius: '50%',
                background: '#F3F4F6',
                color: '#6B7280',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '9px',
              }}
            >
              <i className="fas fa-times" />
            </span>
          )}
          <i className="fas fa-calendar-alt" style={{ fontSize: '12px', color: '#B38728' }} />
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose date and time"
            style={{
              position: 'fixed',
              zIndex: 1100,
              boxSizing: 'border-box',
              background: '#FFFFFF',
              border: `1px solid ${GOLD_BORDER}`,
              borderRadius: '14px',
              boxShadow: '0 18px 44px -10px rgba(17, 24, 39, 0.24)',
              padding: '12px',
              ...menuPosition,
            }}
          >
            {/* Header Month Navigation */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
                paddingBottom: '8px',
                borderBottom: '1px solid #F3EFE8',
              }}
            >
              <button
                type="button"
                onClick={() => goMonth(-1)}
                aria-label="Previous month"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  border: '1px solid #ECE7E1',
                  background: '#FAF8F5',
                  color: '#1C1917',
                  cursor: 'pointer',
                  fontSize: '10px',
                }}
              >
                <i className="fas fa-chevron-left" />
              </button>

              <div
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#111827',
                }}
              >
                {MONTHS[viewMonth]} {viewYear}
              </div>

              <button
                type="button"
                onClick={() => goMonth(1)}
                aria-label="Next month"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  border: '1px solid #ECE7E1',
                  background: '#FAF8F5',
                  color: '#1C1917',
                  cursor: 'pointer',
                  fontSize: '10px',
                }}
              >
                <i className="fas fa-chevron-right" />
              </button>
            </div>

            {/* Main Grid: Calendar (Left) + Time Columns (Right) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 108px', gap: '10px' }}>
              {/* Calendar Day Grid */}
              <div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    gap: '2px',
                    marginBottom: '4px',
                    textAlign: 'center',
                  }}
                >
                  {WEEKDAYS.map((w) => (
                    <span
                      key={w}
                      style={{
                        fontSize: '9.5px',
                        fontWeight: 700,
                        color: '#8A7B6D',
                        textTransform: 'uppercase',
                        padding: '2px 0',
                      }}
                    >
                      {w}
                    </span>
                  ))}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, 1fr)',
                    gap: '2px',
                  }}
                >
                  {cells.map((cell, idx) => {
                    if (!cell.inMonth) {
                      return <span key={`empty-${idx}`} style={{ height: '28px' }} />
                    }
                    const isSelected =
                      Boolean(parsedValue) &&
                      parsedValue!.getFullYear() === viewYear &&
                      parsedValue!.getMonth() === viewMonth &&
                      parsedValue!.getDate() === cell.day
                    const isToday =
                      today.getFullYear() === viewYear &&
                      today.getMonth() === viewMonth &&
                      today.getDate() === cell.day

                    return (
                      <button
                        key={cell.day}
                        type="button"
                        onClick={() => selectDay(cell.day)}
                        style={{
                          height: '28px',
                          borderRadius: '7px',
                          border: isToday && !isSelected ? `1px solid ${GOLD}` : 'none',
                          background: isSelected
                            ? 'linear-gradient(135deg, #B38728 0%, #D4AF37 100%)'
                            : 'transparent',
                          color: isSelected ? '#FFFFFF' : '#111827',
                          fontSize: '11.5px',
                          fontWeight: isSelected || isToday ? 700 : 500,
                          cursor: 'pointer',
                        }}
                      >
                        {cell.day}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Time Selector (Hours + Minutes + AM/PM) */}
              <div
                style={{
                  borderLeft: '1px solid #F3EFE8',
                  paddingLeft: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', gap: '4px' }}>
                  {(['AM', 'PM'] as const).map((period) => {
                    const active = activeAmPm === period
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => selectTime12(activeHour12, activeMinute, period)}
                        style={{
                          flex: 1,
                          padding: '4px 0',
                          borderRadius: '6px',
                          border: active ? 'none' : '1px solid #ECE7E1',
                          background: active ? '#1C1917' : '#FAF8F5',
                          color: active ? '#FFFFFF' : '#4B5563',
                          fontSize: '10px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {period}
                      </button>
                    )
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                  {/* Hours */}
                  <div style={{ maxHeight: '164px', overflowY: 'auto', paddingRight: '2px' }}>
                    {hours12.map((h) => {
                      const active = activeHour12 === h
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => selectTime12(h, activeMinute, activeAmPm)}
                          style={{
                            width: '100%',
                            padding: '4px 0',
                            marginBottom: '2px',
                            borderRadius: '5px',
                            border: 'none',
                            background: active
                              ? 'linear-gradient(135deg, #B38728 0%, #D4AF37 100%)'
                              : 'transparent',
                            color: active ? '#FFFFFF' : '#111827',
                            fontSize: '11px',
                            fontWeight: active ? 700 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {pad2(h)}
                        </button>
                      )
                    })}
                  </div>

                  {/* Minutes (5-min steps + highlight exact) */}
                  <div style={{ maxHeight: '164px', overflowY: 'auto', paddingRight: '2px' }}>
                    {minutes5.map((m) => {
                      const active = activeMinute === m
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => selectTime12(activeHour12, m, activeAmPm)}
                          style={{
                            width: '100%',
                            padding: '4px 0',
                            marginBottom: '2px',
                            borderRadius: '5px',
                            border: 'none',
                            background: active
                              ? 'linear-gradient(135deg, #B38728 0%, #D4AF37 100%)'
                              : 'transparent',
                            color: active ? '#FFFFFF' : '#111827',
                            fontSize: '11px',
                            fontWeight: active ? 700 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {pad2(m)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Shortcuts */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '10px',
                paddingTop: '8px',
                borderTop: '1px solid #F3EFE8',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6B7280',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>

              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date()
                    setViewYear(now.getFullYear())
                    setViewMonth(now.getMonth())
                    updateDateParts(now)
                  }}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '6px',
                    border: '1px solid #ECE7E1',
                    background: '#FAF8F5',
                    color: '#1C1917',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Now
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  style={{
                    padding: '4px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #B38728 0%, #D4AF37 100%)',
                    color: '#FFFFFF',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
