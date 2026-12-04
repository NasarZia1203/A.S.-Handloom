'use client'

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { createPortal } from 'react-dom'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

interface SelectProps {
  id?: string
  name?: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  size?: 'sm' | 'md'
  fullWidth?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
}

const MENU_OFFSET_PX = 6
const MENU_MAX_HEIGHT_PX = 260
const GOLD = '#D4AF37'
const GOLD_BORDER = 'rgba(197, 160, 89, 0.3)'

export default function Select({
  id,
  name,
  value,
  options,
  onChange,
  placeholder = 'Select...',
  disabled = false,
  size = 'md',
  fullWidth = false,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: SelectProps) {
  const listboxId = useId()
  const optionIdPrefix = `${listboxId}-option-`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [menuPosition, setMenuPosition] = useState<CSSProperties>({})

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined
  const fontSize = size === 'sm' ? '10.5px' : '12px'
  const highlighted = open || focused

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openAbove = spaceBelow < MENU_MAX_HEIGHT_PX + MENU_OFFSET_PX && rect.top > spaceBelow
    setMenuPosition({
      left: rect.left,
      width: rect.width,
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + MENU_OFFSET_PX }
        : { top: rect.bottom + MENU_OFFSET_PX }),
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updateMenuPosition()
    window.addEventListener('resize', updateMenuPosition)
    window.addEventListener('scroll', updateMenuPosition, true)
    return () => {
      window.removeEventListener('resize', updateMenuPosition)
      window.removeEventListener('scroll', updateMenuPosition, true)
    }
  }, [open, updateMenuPosition])

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open || activeIndex < 0) return
    document.getElementById(`${optionIdPrefix}${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex, optionIdPrefix])

  const openMenu = () => {
    if (disabled) return
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : options.findIndex((option) => !option.disabled))
    setOpen(true)
  }

  const closeMenu = (restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  const chooseOption = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(option.value)
    closeMenu()
  }

  const moveActive = (direction: 1 | -1) => {
    if (options.length === 0) return
    let next = activeIndex < 0 ? (direction === 1 ? -1 : options.length) : activeIndex
    for (let step = 0; step < options.length; step++) {
      next = (next + direction + options.length) % options.length
      if (!options[next].disabled) {
        setActiveIndex(next)
        return
      }
    }
  }

  const jumpActive = (edge: 'first' | 'last') => {
    const enabledIndexes = options.flatMap((option, index) => (option.disabled ? [] : [index]))
    if (enabledIndexes.length === 0) return
    setActiveIndex(edge === 'first' ? enabledIndexes[0] : enabledIndexes[enabledIndexes.length - 1])
  }

  const handleTriggerClick = (event: MouseEvent<HTMLButtonElement>) => {
    // Keyboard-generated clicks have detail 0 and are handled by handleKeyDown.
    if (event.detail === 0) return
    if (open) closeMenu(false)
    else openMenu()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault()
        if (open) moveActive(event.key === 'ArrowDown' ? 1 : -1)
        else openMenu()
        break
      case 'Home':
      case 'End':
        if (!open) return
        event.preventDefault()
        jumpActive(event.key === 'Home' ? 'first' : 'last')
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (!open) openMenu()
        else if (activeIndex >= 0) chooseOption(activeIndex)
        else closeMenu()
        break
      case 'Escape':
        if (!open) return
        event.preventDefault()
        closeMenu()
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  const triggerStyle: CSSProperties = {
    width: '100%',
    minWidth: fullWidth ? undefined : '150px',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    padding: size === 'sm' ? '8px 11px' : '9px 12px',
    borderRadius: '9px',
    border: `1px solid ${highlighted ? GOLD : GOLD_BORDER}`,
    background: disabled ? '#F3F4F6' : '#FFFFFF',
    boxShadow: highlighted ? '0 0 0 3px rgba(212, 175, 55, 0.18)' : 'none',
    color: '#111827',
    fontFamily: 'inherit',
    fontSize,
    fontWeight: 600,
    textAlign: 'left',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.7 : 1,
    outline: 'none',
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
  }

  const menuStyle: CSSProperties = {
    position: 'fixed',
    zIndex: 1000,
    boxSizing: 'border-box',
    margin: 0,
    padding: '4px',
    listStyle: 'none',
    background: '#FFFFFF',
    border: `1px solid ${GOLD_BORDER}`,
    borderRadius: '10px',
    boxShadow: '0 16px 36px -10px rgba(17, 24, 39, 0.22)',
    maxHeight: `${MENU_MAX_HEIGHT_PX}px`,
    overflowY: 'auto',
    ...menuPosition,
  }

  return (
    <div
      style={{
        position: 'relative',
        display: fullWidth ? 'block' : 'inline-block',
        width: fullWidth ? '100%' : undefined,
      }}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${optionIdPrefix}${activeIndex}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={handleTriggerClick}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={triggerStyle}
      >
        <span
          style={{
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: selectedOption || value ? '#111827' : '#9CA3AF',
          }}
        >
          {selectedOption?.label ?? (value || placeholder)}
        </span>
        <i
          className="fas fa-chevron-down"
          aria-hidden="true"
          style={{
            flexShrink: 0,
            fontSize: '10px',
            color: '#B38728',
            transition: 'transform 0.2s ease',
            transform: open ? 'rotate(180deg)' : undefined,
          }}
        />
      </button>

      {name && <input type="hidden" name={name} value={value} />}

      {open &&
        createPortal(
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            style={menuStyle}
          >
            {options.map((option, index) => {
              const isActive = index === activeIndex && !option.disabled
              const isSelected = index === selectedIndex
              return (
                <li
                  key={`${index}-${option.value}`}
                  id={`${optionIdPrefix}${index}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => {
                    if (!option.disabled) setActiveIndex(index)
                  }}
                  onClick={() => chooseOption(index)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: size === 'sm' ? '7px 9px' : '8px 10px',
                    borderRadius: '7px',
                    fontSize,
                    fontWeight: isSelected ? 700 : 500,
                    color: option.disabled ? '#9CA3AF' : '#111827',
                    background: isActive ? 'rgba(212, 175, 55, 0.14)' : 'transparent',
                    cursor: option.disabled ? 'not-allowed' : 'pointer',
                    userSelect: 'none',
                  }}
                >
                  <span>{option.label}</span>
                  {isSelected && (
                    <i className="fas fa-check" aria-hidden="true" style={{ fontSize: '10px', color: '#B38728' }} />
                  )}
                </li>
              )
            })}
          </ul>,
          document.body
        )}
    </div>
  )
}
