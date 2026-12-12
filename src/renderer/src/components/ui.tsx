/**
 * Small accessible UI primitives: language-tagged names, tabs (APG tabs pattern), segmented controls, panels,
 * modal dialog (Esc closes and returns focus, display §12), chips.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { PointId } from '@shared/types'
import { toNumerals } from '@shared/format'
import { degMin, degMinSec, hasIastMark, iastRuns, latLonText, spokenDeg, spokenLatLon } from '../model/format'
import { langOf, pointAbbr, pointName, type LabelMode } from '../model/names'
import { keyCaps, spokenChord } from '../shell/keymap'
import { useApp } from '../state'
import { Icon } from './Icon'
import { grahaCellName } from './planetFacts'

/**
 * A name in the active label mode, with `lang` for screen readers (WCAG 3.1.2). In English mode a Sanskrit proper name
 * is written in IAST (model/names `sanskritMode`); a caller that does not pass that mode still gets `sa-Latn` for a
 * name carrying an IAST mark (`Dhaniṣṭhā`), as chrome text does (`Txt`).
 */
export function Nm({ children, mode, className, title }: { children: ReactNode; mode?: LabelMode; className?: string; title?: string }): React.JSX.Element {
  const app = useApp()
  const m = mode ?? app.mode
  const lang = langOf(m) ?? (typeof children === 'string' && hasIastMark(children) ? 'sa-Latn' : undefined)
  return (
    <span lang={lang} className={`${className ?? ''}${m === 'hi' ? ' deva' : ''}`.trim() || undefined} title={title}>
      {children}
    </span>
  )
}

/**
 * Chrome text (view-bar labels, status bar, palette rows) with its IAST words tagged `lang="sa-Latn"` (display §11.2,
 * WCAG 3.1.2), so a screen reader switches pronunciation for "Daśā" but not for "year".
 */
export function Txt({ children }: { children: string }): React.JSX.Element {
  return (
    <>
      {iastRuns(children).map((r, i) =>
        r.sa ? (
          <span key={i} lang="sa-Latn">
            {r.text}
          </span>
        ) : (
          r.text
        ),
      )}
    </>
  )
}

/**
 * "Ju Guru" style graha cell (display §8.1 column 1). The name is the Grahas table's (`grahaCellName`): short, without
 * its alias (`Guru`, not `Guru (Bṛhaspati)`), and the Lagna's the term itself in every mode, so one point never carries
 * two names on one screen; the full name, when it differs, is the title.
 */
export function Graha({ code, full = true }: { code: PointId; full?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const abbr = pointAbbr(code, display)
  const name = grahaCellName(code, mode)
  const long = pointName(code, mode)
  return (
    <span className="graha" data-graha={code}>
      <Nm className="graha-abbr" mode={display.labels.script === 'hi' ? 'hi' : 'en'}>
        {abbr}
      </Nm>
      {full && (
        <>
          {' '}
          <Nm className="graha-full" mode={name.mode} title={long !== name.text ? long : undefined}>
            {name.text}
          </Nm>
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

/**
 * Where focus goes when a dialog, the palette or a drawer closes and its opener is gone (plan-redesign §2.2, U1.md §10):
 * the opener when it is still in the document and shown (not in a chart tab or section hidden since), else the chart
 * name, else the content region.
 */
export function restoreFocus(opener: HTMLElement | null | undefined): void {
  if (opener && opener.isConnected && opener !== document.body && !opener.closest('[inert]') && opener.getClientRects().length > 0) {
    opener.focus({ preventScroll: true })
    return
  }
  ;(document.querySelector<HTMLElement>('.chart-name') ?? document.getElementById('main'))?.focus({ preventScroll: true })
}

/** True when focus was dropped (to the body, or left inside `node`, which is closing): only then is it restored. */
export function focusDropped(node: Element | null): boolean {
  const at = document.activeElement
  return !at || at === document.body || !at.isConnected || (node !== null && node.contains(at))
}

/**
 * Modal dialog: focus moves in on open, Esc closes (and stops there: it never also clears the chart selection), and
 * on close focus returns to the opener, else the chart name, else the content region (WCAG 2.1.2, display §12,
 * plan-redesign §2.2), but only when the close dropped it: a dialog that hands over to another dialog (Help →
 * Keyboard shortcuts) leaves focus in the new one. `opener` overrides the element focused when the dialog first
 * rendered (a dialog opened from the palette, whose field is gone, gets the palette's opener). `initialFocus` picks the
 * first focus: a ref (the resolution dialog's choice, I2), 'container' (the dialog itself), 'title' (Help), or by
 * default a child's autoFocus, else the first control after the header's close button.
 *
 * It closes only on an explicit act: Esc, the header's Close button, or a click on the backdrop that both pressed and
 * released there (a drag that began inside the dialog and ended outside it is not a close). `returnFocus: false`
 * leaves focus where the close put it (the first-run style question at boot: nothing had focus before it, so nothing
 * is given focus after it).
 */
export function Dialog(props: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  wide?: boolean
  footer?: ReactNode
  initialFocus?: RefObject<HTMLElement | null> | 'container' | 'title'
  className?: string
  opener?: HTMLElement | null
  returnFocus?: boolean
}): React.JSX.Element {
  const { onClose, initialFocus } = props
  const returnFocus = props.returnFocus ?? true
  const ref = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  // Whether the pointer was pressed on the backdrop itself (a backdrop close needs the press and the release there).
  const pressedOnBackdrop = useRef(false)
  // The element focused before the dialog opened (captured during the first render, before children autoFocus).
  const [openerRef] = useState(() => ({ current: props.opener !== undefined ? props.opener : typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null }))
  const hid = useId()
  useEffect(() => {
    const opener = openerRef.current
    const node = ref.current
    if (initialFocus === 'container') node?.focus()
    else if (initialFocus === 'title') titleRef.current?.focus()
    else if (initialFocus && typeof initialFocus === 'object') initialFocus.current?.focus()
    else if (!node?.contains(document.activeElement)) {
      const list = node?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      const target = list && list.length > 1 ? list[1] : list?.[0]
      target?.focus()
    }
    return () => {
      if (!returnFocus) return
      // After React commits the close (so the opener is not re-hidden by the same update), and only if the close
      // dropped focus: a dialog opened in its place has already taken it.
      requestAnimationFrame(() => {
        if (focusDropped(node)) restoreFocus(opener)
      })
    }
  }, [openerRef, initialFocus, returnFocus])
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'))
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current || document.activeElement === titleRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(e) => {
        pressedOnBackdrop.current = e.button === 0 && e.target === e.currentTarget
      }}
      onClick={(e) => {
        const close = pressedOnBackdrop.current && e.target === e.currentTarget
        pressedOnBackdrop.current = false
        if (close) onClose()
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hid}
        tabIndex={-1}
        className={`dialog${props.wide ? ' wide' : ''}${props.className ? ` ${props.className}` : ''}`}
        onKeyDown={onKey}
      >
        <header className="dialog-head">
          <h2 id={hid} ref={titleRef} tabIndex={initialFocus === 'title' ? -1 : undefined}>
            {props.title}
          </h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={14} />
          </button>
        </header>
        <div className="dialog-body">{props.children}</div>
        {props.footer && <footer className="dialog-foot">{props.footer}</footer>}
      </div>
    </div>
  )
}

/**
 * Key caps for a keymap chord (`mod+k` → ⌘ K): glyph keys are icons (not in the bundled fonts), text keys are text.
 * The caps are hidden from screen readers (controls carry the chord in `aria-keyshortcuts`); in running prose
 * (`spoken`) a visually hidden "Command-K" takes their place, so "Press ⌘ K to …" is not heard as "Press to …".
 */
export function Keys({ chord, className, spoken }: { chord: string; className?: string; spoken?: boolean }): React.JSX.Element {
  const caps = keyCaps(chord)
  return (
    <>
      <span className={`kbds${className ? ` ${className}` : ''}`} aria-hidden="true">
        {caps.map((c, i) => (
          <kbd key={i} className={'icon' in c ? 'kc-ico' : undefined}>
            {'icon' in c ? <Icon name={c.icon} size={10} /> : c.text}
          </kbd>
        ))}
      </span>
      {spoken && <SrText>{spokenChord(chord)}</SrText>}
    </>
  )
}

/**
 * Text for screen readers only (visually hidden, and left out of a mouse selection so a copy holds what is seen), its
 * IAST words tagged like chrome text (`Txt`).
 */
export function SrText({ children }: { children: string }): React.JSX.Element {
  return (
    <span className="visually-hidden sr-text">
      <Txt>{children}</Txt>
    </span>
  )
}

/**
 * The one empty value (W15): an em dash in text-3 (each view's `.t3`), heard as "none" by a screen reader (`SrText`:
 * left out of a selection, so a copy reads the `—` that is seen). For a fact-list value or a table cell with nothing to
 * show; a sentence keeps its words (`None in this rule.`), and a value never starts with `—` followed by words.
 * `title`: why the value is empty, when that is known (a Cancelled cell whose reference is not in the set).
 */
export function None({ title }: { title?: string }): React.JSX.Element {
  return (
    <span className="t3" title={title}>
      <span aria-hidden="true">—</span>
      <SrText>none</SrText>
    </span>
  )
}

/**
 * Text whose glyphs a screen reader would misread (°′″ are heard as "degrees prime double prime", DESIGN §6): the
 * glyph text for the eye, hidden from assistive technology, and its spoken form in place of it. An `aria-label` on a
 * plain span is not reliably read, so the spoken form is real (visually hidden) text.
 */
export function Spoken({ text, spoken, className, bold }: { text: string; spoken: string; className?: string; bold?: boolean }): React.JSX.Element {
  const Tag = bold ? 'b' : 'span'
  return (
    <Tag className={className}>
      <span aria-hidden="true">{text}</span>
      <SrText>{spoken}</SrText>
    </Tag>
  )
}

/**
 * A degree value, `16°20′` (`dm`) or `23°51′11″` (`dms`), truncated, in the display's numerals (`२३°३४′४१″`), read as
 * `16 degrees 20 minutes`.
 */
export function Deg({ value, unit = 'dm', className = 'num', bold }: { value: number; unit?: 'dm' | 'dms'; className?: string; bold?: boolean }): React.JSX.Element {
  const { display } = useApp()
  return <Spoken text={toNumerals(unit === 'dms' ? degMinSec(value) : degMin(value), display.format.numerals)} spoken={spokenDeg(value, unit)} className={className} bold={bold} />
}

/** Coordinates `28°36′50″N 77°12′32″E` in the display's numerals, read as `28 degrees 36 minutes 50 seconds north, …`. */
export function LatLon({ lat, lon, className = 'num' }: { lat: number; lon: number; className?: string }): React.JSX.Element {
  const { display } = useApp()
  return <Spoken text={toNumerals(latLonText(lat, lon), display.format.numerals)} spoken={spokenLatLon(lat, lon)} className={className} />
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
