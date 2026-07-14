// NameSuggest — autosuggest input for the "Name" cells in the payhead table.
//
// Dropdown is rendered into a React portal on document.body so it escapes any
// parent that has `overflow: hidden` (such as the modal body container).
//
// Each instance owns a unique portal id so multiple instances on the same page
// don't step on each other.

import React, { useState, useEffect, useRef, useId } from 'react'
import { createPortal } from 'react-dom'
import { Input } from '@/components/ui/input'
import { Plus, ChevronRight } from 'lucide-react'

export default function NameSuggest({
  value,
  onChange,
  onPick,
  suggestions = [],
  placeholder = 'Type payhead name…',
}) {
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)
  const [focused, setFocused] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [rect, setRect] = useState(null)

  // Unique id for this instance's portal root — multiple NameSuggest instances
  // can be on the page at once (one per row + AddRowInput × Earnings + Deductions).
  const portalId = useId()

  const q = (value || '').trim().toLowerCase()
  const matches = q
    ? suggestions
        .filter(s => s.head_name?.toLowerCase().includes(q))
        .slice(0, 6)
    : suggestions.slice(0, 6)

  const exact = matches.find(m => m.head_name?.toLowerCase() === q)
  const showCreate = q.length > 0 && !exact

  const items = [
    ...matches.map(m => ({ kind: 'existing', payload: m })),
    ...(showCreate ? [{ kind: 'create', payload: { head_name: value } }] : []),
  ]

  const show = focused && items.length > 0

  useEffect(() => { setHighlight(0) }, [q])

  // Track this instance's position; reposition on resize only.
  // (We deliberately DON'T listen to scroll: with N inputs each having a
  //  portal, capture-phase scroll listeners thrash renders during any scroll
  //  inside the modal — root cause of "page becomes unresponsive" reports.)
  useEffect(() => {
    if (!show) return
    const update = () => {
      if (!inputRef.current) return
      const r = inputRef.current.getBoundingClientRect()
      setRect({ top: r.bottom, left: r.left, width: r.width })
    }
    update()
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
    }
  }, [show])

  // Click-outside closes only this instance's dropdown.
  useEffect(() => {
    if (!show) return
    const onMouseDown = (e) => {
      const portal = document.getElementById(portalId)
      if (wrapperRef.current && wrapperRef.current.contains(e.target)) return
      if (portal && portal.contains(e.target)) return
      setFocused(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [show, portalId])

  const choose = (item) => {
    if (item.kind === 'existing') {
      onChange(item.payload.head_name)
      onPick?.(item.payload)
    } else {
      onChange(item.payload.head_name)
      onPick?.({ head_name: value, isNew: true })
    }
    setFocused(false)
  }

  const handleKey = (e) => {
    if (!show || items.length === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight(h => (h + 1) % items.length); return }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setHighlight(h => (h - 1 + items.length) % items.length); return }
    if (e.key === 'Enter')     { e.preventDefault(); choose(items[highlight]); return }
    if (e.key === 'Escape')    { e.preventDefault(); setFocused(false); return }
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <Input
        ref={inputRef}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        onKeyDown={handleKey}
      />
      {show && items.length > 0 && rect && createPortal(
        <div
          id={portalId}
          style={{
            position: 'fixed',
            top: rect.top + 4,
            left: rect.left,
            width: rect.width,
            background: 'white',
            border: '1px solid var(--color-gray-300)',
            borderRadius: '0.5rem',
            boxShadow: '0 10px 25px rgba(0,0,0,0.18)',
            zIndex: 9999,
            maxHeight: '220px',
            overflowY: 'auto',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => choose(item)}
              onMouseEnter={() => setHighlight(i)}
              style={{
                display: 'flex',
                width: '100%',
                textAlign: 'left',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 0.75rem',
                background: i === highlight ? 'var(--color-primary-50, #eff6ff)' : 'transparent',
                border: 'none',
                borderBottom: i < items.length - 1 ? '1px solid var(--color-gray-100)' : 'none',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              {item.kind === 'create' ? (
                <>
                  <Plus size={14} style={{ color: 'var(--color-primary-600)' }} />
                  <span style={{ fontWeight: 500 }}>Create new: "{item.payload.head_name}"</span>
                </>
              ) : (
                <>
                  <ChevronRight size={14} style={{ color: 'var(--color-gray-400)' }} />
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {item.payload.head_code ? `[${item.payload.head_code}] ` : ''}
                  </span>
                  <span>{item.payload.head_name}</span>
                </>
              )}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  )
}
