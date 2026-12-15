import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

type Placement = { left: number; top: number; width: number; maxHeight: number }

export function Dropdown<T extends string>({ label, value, options, select, name }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  select: (value: T) => void
  name?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const [host, setHost] = useState<Element | null>(null)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const selected = Math.max(0, options.findIndex((option) => option.value === value))

  useLayoutEffect(() => {
    if (!open) return
    const button = trigger.current
    if (!button) return
    setHost(button.closest('dialog') ?? document.body)

    function position() {
      if (!trigger.current) return
      const rect = trigger.current.getBoundingClientRect()
      const viewport = window.visualViewport
      const leftEdge = (viewport?.offsetLeft ?? 0) + 8
      const topEdge = (viewport?.offsetTop ?? 0) + 8
      const rightEdge = leftEdge + (viewport?.width ?? window.innerWidth) - 16
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - 16
      const width = Math.max(0, Math.min(Math.max(rect.width, 190), 360, rightEdge - leftEdge))
      const below = Math.max(0, bottomEdge - rect.bottom - 6)
      const above = Math.max(0, rect.top - topEdge - 6)
      const preferBelow = below >= 220 || below >= above
      const maxHeight = Math.min(280, preferBelow ? below : above)
      const height = Math.min(maxHeight, popup.current?.scrollHeight ?? maxHeight)
      const top = preferBelow ? rect.bottom + 6 : rect.top - 6 - height
      setPlacement({
        left: Math.max(leftEdge, Math.min(rect.left, rightEdge - width)),
        top: Math.max(topEdge, Math.min(top, bottomEdge - height)),
        width,
        maxHeight,
      })
    }

    position()
    const observer = new ResizeObserver(position)
    observer.observe(button)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open || !host || !popup.current) return
    const menu = popup.current
    // The top layer keeps the menu clear of sheet clipping and sticky headers.
    if (typeof menu.showPopover === 'function') menu.showPopover()
    return () => {
      if (menu.matches(':popover-open')) menu.hidePopover()
    }
  }, [open, host])

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      const target = event.target as Node
      if (!root.current?.contains(target) && !popup.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  useEffect(() => {
    if (open) popup.current?.querySelector('[data-active=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active, open, host])

  function choose(option: T) {
    select(option)
    if (name || root.current?.closest('form')) trigger.current?.dispatchEvent(new Event('input', { bubbles: true }))
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function keys(event: KeyboardEvent<HTMLButtonElement>) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        setActive(open ? (active + direction + options.length) % options.length : selected)
        setOpen(true)
        break
      }
      case 'Home':
      case 'End':
        if (!open) break
        event.preventDefault()
        setActive(event.key === 'Home' ? 0 : options.length - 1)
        break
      case 'Enter':
      case ' ':
        if (!open) break
        event.preventDefault()
        if (options[active]) choose(options[active].value)
        break
      case 'Escape':
        if (!open) break
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  return <div className="dropdown" ref={root}>
    {name && <input type="hidden" name={name} value={value} />}
    <button type="button" ref={trigger} className="dropdown-trigger" role="combobox"
      aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
      aria-activedescendant={open ? id + '-' + active : undefined} onKeyDown={keys}
      onClick={() => { setActive(selected); setOpen(!open) }}>
      <span>{options[selected]?.label}</span><ChevronDown size={17} className="chevron" />
    </button>
    {open && host && placement && createPortal(
      <div ref={popup} popover="manual" className="dropdown-menu" id={id} role="listbox" aria-label={label} style={placement}>
        {options.map((option, index) => <div key={option.value} id={id + '-' + index} role="option"
          aria-selected={value === option.value} data-active={active === index}
          onPointerMove={() => setActive(index)} onMouseDown={(event) => event.preventDefault()}
          onClick={() => choose(option.value)}>
          <span>{option.label}</span>{value === option.value && <Check size={16} />}
        </div>)}
      </div>, host)}
  </div>
}
