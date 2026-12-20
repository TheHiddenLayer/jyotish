/**
 * The per-tab instrument store (INSTRUMENTS-PORT §4.8, R-Q; docs/spec/redesign/IK.md §10). One record per chart tab:
 * the view instant (the time bar's instant, I5: `'now'` or a JD UT), the Sandhi ladder's trial offset, the observer
 * place picked in the Transits view, which cards are opened, and each instrument's segment, X, reference, zoom, window
 * and mode, kept while the tab lives so a view switch
 * or a tab switch returns to them. Nothing crosses tabs; a tab never written reads the defaults. Read with
 * `useTabBus` (useSyncExternalStore); the record of a closed tab is dropped by `pruneTabs`.
 */
import { useSyncExternalStore } from 'react'
import { CIVIL_DATE_MAX, CIVIL_DATE_MIN } from '@shared/constants'
import { instantMs } from '@shared/format'
import { TRIAL_OFFSET_MAX_MS, type Place } from '@shared/types'

/** A view instant: the running moment, or a JD UT. */
export type Instant = 'now' | number

/** The ms since 1970-01-01T00:00Z of 00:00 UT on a civil date (proleptic Gregorian; `Date.UTC` rolls a day past the month's end over). */
const msAtMidnight = (d: { year: number; month: number; day: number }): number => Date.UTC(d.year, d.month - 1, d.day)

/** The span's ends in ms: 1800-02-01 00:00:00.000 UT (taken) and 2399-12-01 00:00:00.000 UT (refused). */
const SPAN_MS = [msAtMidnight(CIVIL_DATE_MIN), msAtMidnight({ ...CIVIL_DATE_MAX, day: CIVIL_DATE_MAX.day + 1 })] as const

/**
 * The span a tab's view instant is held to (SCOPE C90; IR-SU §4.1, Request 14): the transit chart's, from 00:00 UT of
 * the first supported civil date to 00:00 UT of the day after the last, [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT:
 * JD 2378527.5 (included) to 2597610.5 (excluded).
 */
export const INSTANT_MIN = SPAN_MS[0] / 86_400_000 + 2440587.5
export const INSTANT_END = SPAN_MS[1] / 86_400_000 + 2440587.5

/**
 * Whether a view instant may be set: `'now'`, or a JD UT that reads, to the millisecond (`instantMs`, the reading
 * `transitInput` dates the transit chart by), as an instant in [1800-02-01 00:00:00.000, 2399-12-01 00:00:00.000) UT
 * (IR-SU Request 23: a JD less than 0.5 ms below either bound reads as the bound). NaN and ±∞ may not.
 */
export function instantInRange(instant: Instant): boolean {
  if (instant === 'now') return true
  const ms = instantMs(instant)
  return ms >= SPAN_MS[0] && ms < SPAN_MS[1]
}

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
  /**
   * The observer place picked in the Transits view (IK.md §10); null for none picked, where a view shows the display's
   * home place, else the birthplace. An instrument computed at the observer's place follows it.
   */
  place: Place | null
  /** Opened cards and sections, by key. */
  open: Readonly<Record<string, boolean>>
  /** Each instrument's state, by instrument id. */
  views: Readonly<Record<string, InstrumentView>>
}

export const TAB_DEFAULTS: TabBus = Object.freeze({ instant: 'now', trialOffsetMs: 0, place: null, open: Object.freeze({}), views: Object.freeze({}) })

const NO_VIEW: InstrumentView = Object.freeze({})

let tabs = new Map<string, TabBus>()
const listeners = new Set<() => void>()
const refusals = new Set<(tabId: string) => void>()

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

/**
 * Sets a tab's view instant (I5) and returns true; a move outside [INSTANT_MIN, INSTANT_END), the instant read to the
 * millisecond as `transitInput` dates the chart (`instantInRange`), or to NaN or ±∞, is refused (SCOPE C90): the
 * instant stays where it was, every listener of `onInstantRefused` hears the tab (the kit's status announces
 * DATE_RANGE_MESSAGE), and it returns false. Every writer is bound, the dial's day step and the
 * River's boundary step among them, so every instant a tab holds has a transit chart.
 */
export function setInstant(tabId: string, instant: Instant): boolean {
  if (!instantInRange(instant)) {
    for (const l of [...refusals]) l(tabId)
    return false
  }
  write(tabId, (b) => (b.instant === instant ? b : { ...b, instant }))
  return true
}

/** Hears each refused move of a view instant (`setInstant`), with its tab; returns the unsubscribe. */
export function onInstantRefused(l: (tabId: string) => void): () => void {
  refusals.add(l)
  return () => refusals.delete(l)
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

/** The observer place picked in the Transits view, or null (none picked); a place equal field by field is no change. */
export function setPlace(tabId: string, place: Place | null): void {
  write(tabId, (b) => (samePlace(b.place, place) ? b : { ...b, place }))
}

function samePlace(a: Place | null, b: Place | null): boolean {
  if (a === null || b === null) return a === b
  const ka = Object.keys(a) as (keyof Place)[]
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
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
