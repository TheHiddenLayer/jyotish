/**
 * Small accessible UI primitives: language-tagged names, tabs (APG tabs pattern), segmented controls, panels,
 * modal dialog (Esc closes and returns focus, display §12), chips.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { PointId } from '@shared/types'
import { langOf, pointAbbr, pointName, type LabelMode } from '../model/names'
import { useApp } from '../state'

/** A name in the active label mode, with `lang` for screen readers (WCAG 3.1.2). */
export function Nm({ children, mode, className }: { children: ReactNode; mode?: LabelMode; className?: string }): React.JSX.Element {
  const app = useApp()
  const m = mode ?? app.mode
  const lang = langOf(m)
  return (
    <span lang={lang} className={`${className ?? ''}${m === 'hi' ? ' deva' : ''}`.trim() || undefined}>
      {children}
    </span>
  )
}

/** "Ju Guru" style graha cell (display §8.1 column 1). */
export function Graha({ code, full = true }: { code: PointId; full?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const abbr = pointAbbr(code, display)
  return (
    <span className="graha" data-graha={code}>
      <Nm className="graha-abbr" mode={display.labels.script === 'hi' ? 'hi' : 'en'}>
        {abbr}
      </Nm>
      {full && (
        <>
          {' '}
          <Nm className="graha-full">{pointName(code, mode)}</Nm>
        </>
      )}
    </span>
  )
}

export interface TabDef<T extends string> {
  id: T
  label: ReactNode
  hint?: string
}

/** APG tabs: roving tabindex, Left/Right/Home/End. */
export function Tabs<T extends string>(props: {
  tabs: readonly TabDef<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
  idPrefix?: string
}): React.JSX.Element {
  const { tabs, value, onChange, label, className } = props
  const auto = useId()
  const prefix = props.idPrefix ?? auto
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const i = tabs.findIndex((t) => t.id === value)
    let j = -1
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = tabs.length - 1
    if (j < 0) return
    e.preventDefault()
    const t = tabs[j]
    if (!t) return
    onChange(t.id)
    refs.current.get(t.id)?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className={`tabs ${className ?? ''}`} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t.id}
          ref={(el) => {
            if (el) refs.current.set(t.id, el)
            else refs.current.delete(t.id)
          }}
          role="tab"
          id={`${prefix}-tab-${t.id}`}
          aria-controls={`${prefix}-panel-${t.id}`}
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          title={t.hint}
          className="tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function TabPanel({ id, idPrefix, children, className }: { id: string; idPrefix: string; children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} className={className}>
      {children}
    </div>
  )
}

/** Segmented control implemented as a radio group. */
export function Segmented<T extends string | number>(props: {
  label: string
  value: T
  options: readonly { value: T; label: ReactNode; title?: string }[]
  onChange: (v: T) => void
  small?: boolean
}): React.JSX.Element {
  const { label, value, options, onChange, small } = props
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={`segmented${small ? ' small' : ''}`}>
      {options.map((o) => (
        <label key={String(o.value)} className={o.value === value ? 'on' : undefined} title={o.title}>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  )
}

export function Panel(props: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }): React.JSX.Element {
  const hid = useId()
  return (
    <section className={`panel ${props.className ?? ''}`} aria-labelledby={props.title ? hid : undefined} id={props.id}>
      {(props.title || props.actions) && (
        <header className="panel-head">
          {props.title && <h2 id={hid}>{props.title}</h2>}
          {props.actions && <div className="panel-actions">{props.actions}</div>}
        </header>
      )}
      {props.children}
    </section>
  )
}

export function Chip({ children, tone, title }: { children: ReactNode; tone?: 'retro' | 'combust' | 'accent' | 'exalt' | 'debil' | 'muted' | 'transit' | 'warn'; title?: string }): React.JSX.Element {
  return (
    <span className={`chip${tone ? ` chip-${tone}` : ''}`} title={title}>
      {children}
    </span>
  )
}

/** Modal dialog: focus moves in on open, Esc closes, focus returns to the opener (WCAG 2.1.2, display §12). */
export function Dialog(props: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }): React.JSX.Element {
  const { onClose } = props
  const ref = useRef<HTMLDivElement>(null)
  // The element focused before the dialog opened (captured during the first render, before children autoFocus).
  const [openerRef] = useState(() => ({ current: typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null }))
  const hid = useId()
  useEffect(() => {
    const opener = openerRef.current
    // Keep a child's autoFocus; otherwise focus the first control after the header's close button.
    if (!ref.current?.contains(document.activeElement)) {
      const list = ref.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      const target = list && list.length > 1 ? list[1] : list?.[0]
      target?.focus()
    }
    return () => opener?.focus?.()
  }, [openerRef])
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'))
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={hid} className={`dialog${props.wide ? ' wide' : ''}`} onKeyDown={onKey}>
        <header className="dialog-head">
          <h2 id={hid}>{props.title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="1.8" fill="none" />
            </svg>
          </button>
        </header>
        <div className="dialog-body">{props.children}</div>
        {props.footer && <footer className="dialog-foot">{props.footer}</footer>}
      </div>
    </div>
  )
}

export function Badge({ kind, children }: { kind: 'disputed' | 'unverified' | 'mock' | 'experimental'; children?: ReactNode }): React.JSX.Element {
  const text = children ?? kind.toUpperCase()
  return <span className={`badge badge-${kind}`}>{text}</span>
}

export function Empty({ children }: { children: ReactNode }): React.JSX.Element {
  return <p className="empty">{children}</p>
}

/** Chevron icon (U+2192 is not in the bundled fonts, display §11.5). */
export function Chevron({ dir = 'right', size = 10 }: { dir?: 'right' | 'left' | 'down' | 'up'; size?: number }): React.JSX.Element {
  const rot = { right: 0, down: 90, left: 180, up: 270 }[dir]
  return (
    <svg viewBox="0 0 10 10" width={size} height={size} aria-hidden="true" style={{ transform: `rotate(${rot}deg)` }} className="chev">
      <path d="M3 1.5 L7 5 L3 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}
