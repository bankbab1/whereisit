import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export function Dropdown<T extends string>({ label, value, options, select, name }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  select: (value: T) => void
  name?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const selected = options.findIndex((option) => option.value === value)

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function choose(option: T) {
    select(option)
    if (name || root.current?.closest('form')) trigger.current?.dispatchEvent(new Event('input', { bubbles: true }))
    setOpen(false)
    trigger.current?.focus()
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
        choose(options[active].value)
        break
      case 'Escape':
        if (!open) break
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        break
    }
  }

  return <div className="dropdown" ref={root} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    {name && <input type="hidden" name={name} value={value} />}
    <button type="button" ref={trigger} className="dropdown-trigger" role="combobox"
      aria-label={label} aria-expanded={open} aria-controls={id}
      aria-activedescendant={open ? id + '-' + active : undefined} onKeyDown={keys}
      onClick={() => { setActive(selected); setOpen(!open) }}>
      <span>{options[selected]?.label}</span><ChevronDown size={17} className="chevron" />
    </button>
    <div className="dropdown-popup" id={id} role="listbox" aria-label={label} aria-hidden={!open} inert={!open}>
      {options.map((option, index) => <div key={option.value} id={id + '-' + index} role="option"
        aria-selected={value === option.value} data-active={active === index}
        onPointerMove={() => setActive(index)} onPointerDown={(event) => event.preventDefault()}
        onClick={() => choose(option.value)}>
        {option.label}{value === option.value && <Check size={16} />}
      </div>)}
    </div>
  </div>
}
