/**
 * The per-tab instrument store (INSTRUMENTS-PORT §4.8, R-Q; docs/spec/redesign/IK.md §10). One record per chart tab:
 * the view instant (the time bar's instant, I5: `'now'` or a JD UT), the Sandhi ladder's trial offset, which cards are
 * opened, and each instrument's segment, X, reference, zoom, window and mode, kept while the tab lives so a view switch
 * or a tab switch returns to them. Nothing crosses tabs; a tab never written reads the defaults. Read with
 * `useTabBus` (useSyncExternalStore); the record of a closed tab is dropped by `pruneTabs`.
 */
import { useSyncExternalStore } from 'react'
import { TRIAL_OFFSET_MAX_MS } from '@shared/types'

/** A view instant: the running moment, or a JD UT. */
export type Instant = 'now' | number

export interface TimeWindow {
  start: number
  end: number
}

/** One instrument's own state in a tab (each field absent until the instrument sets it: the instrument's default). */
export interface InstrumentView {
  segment?: string
  x?: number
  reference?: string
  zoom?: number
  window?: TimeWindow
  mode?: string
}

export interface TabBus {
  instant: Instant
  /** The Sandhi ladder's trial offset from the recorded birth time, in whole ms within ±TRIAL_OFFSET_MAX_MS (0: none). */
  trialOffsetMs: number
  /** Opened cards and sections, by key. */
  open: Readonly<Record<string, boolean>>
  /** Each instrument's state, by instrument id. */
  views: Readonly<Record<string, InstrumentView>>
}

export const TAB_DEFAULTS: TabBus = Object.freeze({ instant: 'now', trialOffsetMs: 0, open: Object.freeze({}), views: Object.freeze({}) })

const NO_VIEW: InstrumentView = Object.freeze({})

let tabs = new Map<string, TabBus>()
const listeners = new Set<() => void>()

function emit(): void {
  for (const l of [...listeners]) l()
}

function write(tabId: string, f: (b: TabBus) => TabBus): void {
  const prev = tabs.get(tabId) ?? TAB_DEFAULTS
  const next = f(prev)
  if (next === prev) return
  tabs = new Map(tabs).set(tabId, next)
  emit()
}

export function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** A tab's record (the frozen defaults for a tab never written). */
export function tabBus(tabId: string | null): TabBus {
  return (tabId !== null && tabs.get(tabId)) || TAB_DEFAULTS
}

/** One instrument's state in a tab (an empty record for an instrument never written). */
export function instrumentView(tabId: string | null, id: string): InstrumentView {
  return tabBus(tabId).views[id] ?? NO_VIEW
}

export function setInstant(tabId: string, instant: Instant): void {
  write(tabId, (b) => (b.instant === instant ? b : { ...b, instant }))
}

/** `N`: the view instant returns to now. */
export function toNow(tabId: string): void {
  setInstant(tabId, 'now')
}

/**
 * The Sandhi ladder's trial offset, held as the engine takes it (IC.md §10.1; IK.md §10): the whole milliseconds of
 * `ms` (truncated), so an offset under 1 ms in size is 0, no trial (−0 included), and a held trial is never shown as
 * `±0:00`. A figure that is not finite, or whose size is over TRIAL_OFFSET_MAX_MS (no trial chart can be computed
 * there), is refused: a RangeError, the bus left as it was.
 */
export function setTrialOffset(tabId: string, ms: number): void {
  const whole = Math.trunc(ms) + 0
  if (!Number.isFinite(whole) || Math.abs(whole) > TRIAL_OFFSET_MAX_MS) throw new RangeError(`setTrialOffset: a trial offset is a finite number of ms within ±${TRIAL_OFFSET_MAX_MS}, got ${ms}`)
  write(tabId, (b) => (b.trialOffsetMs === whole ? b : { ...b, trialOffsetMs: whole }))
}

export function setOpen(tabId: string, key: string, open: boolean): void {
  write(tabId, (b) => ((b.open[key] ?? false) === open ? b : { ...b, open: { ...b.open, [key]: open } }))
}

/** Merges `patch` into an instrument's state (a field set to undefined is reset to the instrument's default). */
export function setView(tabId: string, id: string, patch: InstrumentView): void {
  write(tabId, (b) => {
    const cur = b.views[id] ?? NO_VIEW
    const next: InstrumentView = { ...cur }
    let changed = false
    for (const k of Object.keys(patch) as (keyof InstrumentView)[]) {
      const v = patch[k]
      if (v === undefined) {
        if (k in next) {
          delete next[k]
          changed = true
        }
      } else if (!sameValue(cur[k], v)) {
        ;(next as Record<string, unknown>)[k] = v
        changed = true
      }
    }
    return changed ? { ...b, views: { ...b.views, [id]: next } } : b
  })
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null) {
    const wa = a as TimeWindow
    const wb = b as TimeWindow
    return wa.start === wb.start && wa.end === wb.end
  }
  return false
}

/** Drops the records of tabs no longer open (a reopened chart is a new tab, at the defaults). */
export function pruneTabs(live: Iterable<string>): void {
  const keep = new Set(live)
  let dropped = false
  const next = new Map<string, TabBus>()
  for (const [id, b] of tabs) {
    if (keep.has(id)) next.set(id, b)
    else dropped = true
  }
  if (!dropped) return
  tabs = next
  emit()
}

/** The chart tab id an instrument's `idPrefix` carries (`<view>-tab-<n>`), or null. */
export function tabIdOf(idPrefix: string): string | null {
  const m = /(?:^|-)(tab-\d+)$/.exec(idPrefix)
  return m ? m[1]! : null
}

/** A tab's record, re-rendering on change. */
export function useTabBus(tabId: string | null): TabBus {
  return useSyncExternalStore(subscribe, () => tabBus(tabId), () => tabBus(tabId))
}

/** One instrument's state in a tab, re-rendering on change. */
export function useInstrumentView(tabId: string | null, id: string): InstrumentView {
  return useSyncExternalStore(subscribe, () => instrumentView(tabId, id), () => instrumentView(tabId, id))
}
