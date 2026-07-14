// FormulaInput — autosuggestion for formula expressions.
//
// Implements the 10 primitives from the knowledge base:
//   Q1: split on whitespace (keep separators) so each piece can be colored
//   Q2: detect the word currently being typed at the cursor
//   Q3: filter known tokens (payheads / variables) by what the user typed
//   Q4: replace the current word with the chosen suggestion
//   Q5: put the cursor in the right place after insertion (useRef + useEffect)
//   Q6: Tab inserts the highlighted suggestion (preventDefault)
//   Q7: show/hide dropdown with a 150ms blur delay so clicks register
//   Q8: colored overlay behind the textarea (identical typography)
//   Q9: mirror scrollTop from textarea to overlay
//  Q10: track confirmed inserted tokens via setState(prev => ...)

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ChevronRight } from 'lucide-react'

// Shared typography — overlay and textarea MUST use the same values.
const FONT_FAMILY = 'var(--font-mono)'
const FONT_SIZE = '0.875rem'
const LINE_HEIGHT = '1.5'
const PADDING_Y = '0.5rem'
const PADDING_X = '0.75rem'
const BORDER = '1px solid var(--color-gray-300)'
const BORDER_WIDTH_PX = 1

export default function FormulaInput({
  value,
  onChange,
  payHeads = [],
  variables = [],
  placeholder = 'e.g., [BASIC] + [HRA]',
  rows = 3,
}) {
  // Q3: combine all known tokens from payheads and variables into one source of truth
  const knownTokens = useMemo(() => {
    const fromPayHeads = (payHeads || [])
      .map(p => ({ code: p.head_code, label: p.head_name, kind: 'payhead' }))
      .filter(p => p.code)
    const fromVars = (variables || []).map(v => ({ code: v.code, label: v.description, kind: 'variable' }))
    const seen = new Set()
    return [...fromPayHeads, ...fromVars].filter(t => {
      const key = t.code.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [payHeads, variables])

  const isKnown = (piece) => {
    const trimmed = piece.trim()
    if (!trimmed) return false
    return knownTokens.some(t => t.code.toLowerCase() === trimmed.toLowerCase())
  }

  // Q1: split the formula so each piece can be colored independently
  const pieces = (value || '').split(/(\s+)/)

  // Q2 + refs
  const overlayRef = useRef(null)
  const textareaRef = useRef(null)
  const [cursorPos, setCursorPos] = useState(0)
  const before = (value || '').slice(0, cursorPos)
  const match = before.match(/[\w]+$/)
  const currentWord = match ? match[0] : ''

  // Q3: filter matches based on what the user has typed
  const suggestions = currentWord
    ? knownTokens
        .filter(t => t.code.toLowerCase().startsWith(currentWord.toLowerCase()))
        .slice(0, 6)
    : []

  // Q7: dropdown visibility state
  const [showDropdown, setShowDropdown] = useState(false)
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [isFocused, setIsFocused] = useState(false)
  const [dropdownRect, setDropdownRect] = useState(null)

  // Q10: track confirmed inserted tokens
  const [confirmedTokens, setConfirmedTokens] = useState([])

  // Q5: stash the desired cursor position across renders
  const pendingCursor = useRef(null)

  // Reposition the portal dropdown on resize only.
  // (Capture-phase scroll listeners used to thrash renders — root cause of
  //  "page becomes unresponsive" when multiple FormulaInputs are on screen.)
  useEffect(() => {
    if (!showDropdown) return
    const update = () => {
      if (!textareaRef.current) return
      const r = textareaRef.current.getBoundingClientRect()
      setDropdownRect({ top: r.bottom, left: r.left, width: r.width })
    }
    update()
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
    }
  }, [showDropdown])

  // Q7: keep dropdown visibility in sync with focus / current word
  useEffect(() => {
    const shouldShow = isFocused && currentWord.length > 0 && suggestions.length > 0
    setShowDropdown(shouldShow)
    if (shouldShow) setHighlightIndex(0)
  }, [isFocused, currentWord, suggestions.length])

  // Q5: apply the pending cursor position after React has rendered
  useEffect(() => {
    if (pendingCursor.current !== null && textareaRef.current) {
      const pos = pendingCursor.current
      textareaRef.current.setSelectionRange(pos, pos)
      pendingCursor.current = null
    }
  }, [value])

  // Q4: insert a suggestion at the cursor position
  const insertSuggestion = (token) => {
    if (!textareaRef.current) return
    const cursorPosition = textareaRef.current.selectionStart || cursorPos
    const beforeText = (value || '').slice(0, cursorPosition - currentWord.length)
    const afterText = (value || '').slice(cursorPosition)
    const newValue = beforeText + token + afterText
    const newCursor = beforeText.length + token.length

    onChange(newValue)
    pendingCursor.current = newCursor
    setCursorPos(newCursor)

    // Q10: track confirmed token (no duplicates)
    setConfirmedTokens(prev =>
      prev.some(t => t.toLowerCase() === token.toLowerCase()) ? prev : [...prev, token]
    )
    setShowDropdown(false)
  }

  // Q6: keyboard handler — Tab inserts, arrows navigate, Escape closes
  const handleKeyDown = (e) => {
    if (e.key === 'Tab' && showDropdown && suggestions[highlightIndex]) {
      e.preventDefault()
      insertSuggestion(suggestions[highlightIndex].code)
      return
    }
    if (showDropdown && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightIndex(i => (i + 1) % suggestions.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightIndex(i => (i - 1 + suggestions.length) % suggestions.length)
        return
      }
      if (e.key === 'Enter' && currentWord) {
        e.preventDefault()
        insertSuggestion(suggestions[highlightIndex].code)
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setShowDropdown(false)
        return
      }
    }
  }

  // Shared styles (defined here, not inline inside JSX expressions, to keep
  // the parser happy).
  const wrapperStyle = {
    position: 'relative',
    border: BORDER,
    borderRadius: '0.5rem',
    background: 'white',
    boxSizing: 'content-box',
  }

  const overlayStyle = {
    position: 'absolute',
    top: BORDER_WIDTH_PX,
    left: BORDER_WIDTH_PX,
    right: BORDER_WIDTH_PX,
    bottom: BORDER_WIDTH_PX,
    padding: `${PADDING_Y} ${PADDING_X}`,
    margin: 0,
    boxSizing: 'border-box',
    fontFamily: FONT_FAMILY,
    fontSize: FONT_SIZE,
    lineHeight: LINE_HEIGHT,
    letterSpacing: 'normal',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    color: 'transparent',
    pointerEvents: 'none',
    overflow: 'hidden',
  }

  const textareaStyle = {
    position: 'relative',
    display: 'block',
    width: '100%',
    background: 'transparent',
    color: 'var(--color-gray-900)',
    caretColor: 'var(--color-primary-600)',
    resize: 'vertical',
    fontFamily: FONT_FAMILY,
    fontSize: FONT_SIZE,
    lineHeight: LINE_HEIGHT,
    letterSpacing: 'normal',
    padding: `${PADDING_Y} ${PADDING_X}`,
    margin: 0,
    border: 'none',
    outline: 'none',
    boxSizing: 'border-box',
  }

  return (
    <div style={{ position: 'relative' }}>
      <div style={wrapperStyle}>
        <div ref={overlayRef} aria-hidden="true" style={overlayStyle}>
          {pieces.map((piece, i) => {
            const known = isKnown(piece)
            return (
              <span
                key={i}
                style={{
                  color: known ? 'var(--color-primary-600)' : 'transparent',
                  backgroundColor: known ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                  borderRadius: '0.25rem',
                }}
              >
                {piece}
              </span>
            )
          })}
        </div>

        <textarea
          ref={textareaRef}
          value={value}
          rows={rows}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value)
            setCursorPos(e.target.selectionStart)
          }}
          onSelect={(e) => setCursorPos(e.target.selectionStart)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setTimeout(() => setIsFocused(false), 150)}
          onKeyDown={handleKeyDown}
          onScroll={(e) => {
            if (overlayRef.current) {
              overlayRef.current.scrollTop = e.target.scrollTop
              overlayRef.current.scrollLeft = e.target.scrollLeft
            }
          }}
          style={textareaStyle}
        />
      </div>

      {showDropdown && suggestions.length > 0 && dropdownRect && createPortal(
        <div
          style={{
            position: 'fixed',
            top: dropdownRect.top + 4,
            left: dropdownRect.left,
            width: dropdownRect.width,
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
          {suggestions.map((s, i) => (
            <button
              key={s.code}
              type="button"
              onClick={() => insertSuggestion(s.code)}
              onMouseEnter={() => setHighlightIndex(i)}
              style={{
                display: 'flex',
                width: '100%',
                textAlign: 'left',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 0.75rem',
                background: i === highlightIndex ? 'var(--color-primary-50, #eff6ff)' : 'transparent',
                border: 'none',
                borderBottom: i < suggestions.length - 1 ? '1px solid var(--color-gray-100)' : 'none',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              <ChevronRight size={14} style={{ color: 'var(--color-gray-400)' }} />
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                  color: 'var(--color-primary-600)',
                }}
              >
                [{s.code}]
              </span>
              <span style={{ color: 'var(--color-gray-500)', fontSize: '0.75rem' }}>
                {s.kind === 'payhead' ? s.label : s.description}
              </span>
            </button>
          ))}
          <div
            style={{
              padding: '0.375rem 0.75rem',
              fontSize: '0.75rem',
              color: 'var(--color-gray-500)',
              borderTop: '1px solid var(--color-gray-100)',
              background: 'var(--color-gray-50, #f9fafb)',
            }}
          >
            <kbd style={kbdStyle}>Tab</kbd> or <kbd style={kbdStyle}>Enter</kbd> to insert · <kbd style={kbdStyle}>↑↓</kbd> to navigate · <kbd style={kbdStyle}>Esc</kbd> to close
          </div>
        </div>,
        document.body
      )}

      {confirmedTokens.length > 0 && (
        <div
          style={{
            marginTop: '0.5rem',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.375rem',
          }}
        >
          {confirmedTokens.map((t, i) => (
            <span
              key={i}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.125rem 0.5rem',
                borderRadius: '9999px',
                background: 'var(--color-primary-50, #eff6ff)',
                color: 'var(--color-primary-700, #1d4ed8)',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                fontWeight: 500,
              }}
            >
              [{t}]
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

const kbdStyle = {
  display: 'inline-block',
  padding: '0 0.25rem',
  border: '1px solid var(--color-gray-300)',
  borderRadius: '0.25rem',
  fontFamily: 'var(--font-mono)',
  fontSize: '0.7rem',
  background: 'white',
}