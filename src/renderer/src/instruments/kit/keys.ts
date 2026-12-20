/**
 * Instrument keys (INSTRUMENTS-PORT §4.9; docs/spec/redesign/IK.md §11). Each instrument is one Tab stop: its focusable
 * items rove (tabIndex 0 on the current item, −1 on the rest) with the arrows, Home and End (model/wheel
 * `rovingIndex`); a handled key is `preventDefault`ed and stopped, so the shell's dispatcher never sees it; a plain
 * key (a letter, a digit, punctuation, or any binding marked `gated`) is inert while `display.ui.singleKeyShortcuts`
 * is off (D29), as the shell's are. The bindings are listed in the keymap's `instrument` scope (S2) for the shortcuts
 * sheet.
 */
import { rovingIndex } from '../../model/wheel'
import { PAGE, type PageElement } from './page'

/** One element key of an instrument. */
export interface InstrumentKey {
  /** `KeyboardEvent.key` values (`'n'`, `'ArrowLeft'`, `'['`). */
  keys: readonly string[]
  /** Inert while single-key shortcuts are off (D29). Default: true for a printable key, false otherwise. */
  gated?: boolean
  run: () => void
}

/** The minimal event shape the helper reads (a React or DOM KeyboardEvent satisfies it). */
export interface ElementKeyEvent {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  /** True when an element inside the instrument already handled the key (an Escape the chart used for itself). */
  defaultPrevented?: boolean
  preventDefault: () => void
  stopPropagation: () => void
}

/** A printable key (one character): gated by D29 unless its binding says otherwise. */
export function isPlainKey(key: string): boolean {
  return [...key].length === 1
}

/**
 * Runs the first binding of an unmodified key, honouring D29; returns true (and stops the event) when one ran. Keys
 * with ⌘, Ctrl or ⌥ always pass through to the shell; a key an element inside the instrument already handled
 * (`defaultPrevented`) is left to that element's handling (IK.md §11).
 */
export function handleInstrumentKey(e: ElementKeyEvent, bindings: readonly InstrumentKey[], singleKeys: boolean): boolean {
  if (e.defaultPrevented === true || e.metaKey || e.ctrlKey || e.altKey) return false
  const b = bindings.find((k) => k.keys.includes(e.key))
  if (!b) return false
  if ((b.gated ?? isPlainKey(e.key)) && !singleKeys) return false
  e.preventDefault()
  e.stopPropagation()
  b.run()
  return true
}

/**
 * Roving focus over `count` items: the next index for an arrow, Home or End (the event is stopped), or null for any
 * other key.
 */
export function roveKey(e: ElementKeyEvent, current: number, count: number): number | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null
  const j = rovingIndex(e.key, current, count)
  if (j === null) return null
  e.preventDefault()
  e.stopPropagation()
  return j
}

/** The roving tabIndex of item `i` (one Tab stop per instrument). */
export function rovingTabIndex(i: number, current: number): 0 | -1 {
  return i === current ? 0 : -1
}

/** Where focus was before a bus event: inside this instrument (and on which item) or not. */
export interface FocusMark {
  inside: boolean
  key: string | null
}

/** Records whether focus is inside `root`, and the `data-key` of the focused item. */
export function markFocus(root: PageElement | null, active: PageElement | null = PAGE.document?.activeElement ?? null): FocusMark {
  if (!root || !active || !root.contains(active)) return { inside: false, key: null }
  return { inside: true, key: active.closest('[data-key]')?.getAttribute('data-key') ?? null }
}

/**
 * After a bus event re-rendered the instrument: restores focus only when it was inside the instrument before the event
 * and was lost by the re-render (it fell to `<body>`: its item was replaced), to the item with the same `data-key`, else
 * to the instrument's roving item. Focus that was elsewhere before the event (on `<body>` included), or that is now on
 * another control, is never taken.
 */
export function restoreFocus(root: PageElement | null, mark: FocusMark, active: PageElement | null = PAGE.document?.activeElement ?? null): PageElement | null {
  if (!root || !mark.inside) return null
  if (active && active !== active.ownerDocument?.body) return null
  const same = mark.key === null ? null : root.querySelector(`[data-key="${mark.key.replace(/["\\]/g, '\\$&')}"]`)
  const target = same ?? root.querySelector('[tabindex="0"]')
  target?.focus?.()
  return target
}
