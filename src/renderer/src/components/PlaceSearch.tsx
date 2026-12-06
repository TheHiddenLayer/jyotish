/**
 * Place typeahead over the offline place database (`searchPlaces`). APG combobox pattern: the input owns focus,
 * Up/Down move the active option, Enter picks it, Esc closes.
 */
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import type { Place } from '@shared/types'
import { unwrap, errorText } from '../api'
import { useApp } from '../state'

export function placeLabel(p: Place): string {
  return [p.name, p.admin1, p.countryCode].filter(Boolean).join(', ')
}

export function PlaceSearch(props: { label: string; value: Place | null; onPick: (p: Place) => void; id?: string }): React.JSX.Element {
  const { api } = useApp()
  const auto = useId()
  const id = props.id ?? auto
  const [query, setQuery] = useState(props.value ? placeLabel(props.value) : '')
  const [results, setResults] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (!open || q.length < 2) return
    let alive = true
    const t = window.setTimeout(() => {
      setSearching(true)
      api
        .searchPlaces({ query: q, limit: 12 })
        .then((r) => {
          if (!alive) return
          setResults(unwrap(r))
          setActive(0)
          setError(null)
        })
        .catch((e: unknown) => {
          if (alive) setError(errorText(e))
        })
        .finally(() => {
          if (alive) setSearching(false)
        })
    }, 150)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [api, query, open])

  const pick = (p: Place): void => {
    props.onPick(p)
    setQuery(placeLabel(p))
    setOpen(false)
  }

  const shown = open && query.trim().length >= 2 ? results : []

  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(shown.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && open && shown[active]) {
      e.preventDefault()
      pick(shown[active])
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="combo">
      <label htmlFor={`${id}-input`}>{props.label}</label>
      <input
        id={`${id}-input`}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-expanded={shown.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={shown.length ? `${id}-opt-${active}` : undefined}
        value={query}
        placeholder="Type a city…"
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {searching && <span className="muted small combo-status">searching…</span>}
      {error && (
        <span className="error small" role="alert">
          {error}
        </span>
      )}
      {shown.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="combo-list" aria-label={`${props.label} results`}>
          {shown.map((p, i) => (
            <li
              key={`${p.geonameId ?? p.name}-${i}`}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(p)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{placeLabel(p)}</span>
              <span className="muted small num">
                {' '}
                {p.lat.toFixed(3)}, {p.lon.toFixed(3)} · {p.tz}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && query.trim().length >= 2 && !searching && shown.length === 0 && !error && <span className="muted small">No match. Enter coordinates below.</span>}
    </div>
  )
}
