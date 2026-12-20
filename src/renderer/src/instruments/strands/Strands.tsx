/**
 * The Gocara Strands (INSTRUMENTS T1-03; INSTRUMENTS-PORT §6.6; docs/spec/redesign/IN-strands.md): `useStrands`, the
 * per-tab state and the engine requests in issue order (R-R), shared by the card and its companion; `StrandsCard`, the
 * kit's card and measured mount around the pure layout (./layout.ts) with the title row, keys, pointer and the
 * reference SHIFT; `StrandsLedger`, the companion's Ledger (rows that move the instant); `StrandsZoom`, the view bar's
 * `Window − +`. It computes nothing about the sky (D24): the ledger, GO4 and GO5 are the engine's.
 */
import { DateTime } from 'luxon'
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type SVGProps, type WheelEvent } from 'react'
import { citedNumerals, toNumerals } from '@shared/format'
import type { BodySeries, ChartResult, DisplaySettings, PlanetId, TransitContacts, TransitCrossing, TransitLedger, TransitSeries, TransitStation } from '@shared/types'
import { arcShown } from '../../components/planetFacts'
import { Badge, Nm, Segmented, Txt } from '../../components/ui'
import { markerText } from '../../model/labels'
import { grahaName } from '../../model/nameForms'
import { langOf, pointAbbr, pointEnglish, pointName, signAbbr, signName } from '../../model/names'
import { DATE_RANGE_MESSAGE } from '../../model/parseInput'
import { ZONES, contraryWords } from '../../model/saturnCycle'
import { fmtDate, jdToMs, msToJd, wallParts, zoneAt, type ZoneSpec } from '../../model/time'
import { useApp } from '../../state'
import { setOpen, setView, useInstrumentView, useTabBus, type InstrumentView } from '../kit/bus'
import { PREFETCHER, useEngineRequests } from '../kit/cache'
import { firstFailure, type CheckResult } from '../kit/checks'
import { dayArc, lonShown, lonSpoken, noonScan, shownText, TRUNCATED } from '../kit/format'
import { wrap180 } from '../kit/frames'
import { handleInstrumentKey, roveKey, rovingTabIndex, type InstrumentKey } from '../kit/keys'
import { leftOutAt, leftOutRungs, leftOutText } from '../kit/leftOut'
import { kitMeasure, useKitFonts } from '../kit/measure'
import { lerp, tween, type MotionLayer, type Tween } from '../kit/motion'
import type { HitTarget, Scene } from '../kit/scene'
import { CapButton } from '../ui/CapButton'
import { InstrumentCard } from '../ui/InstrumentCard'
import { MeasuredMount, type Size } from '../ui/MeasuredMount'
import { PendingSeries, pendingText } from '../ui/PendingSeries'
import { Withheld } from '../ui/Withheld'
import { DAY_MARKS_DAYS, instantAt, leftWords, lonK, shiftFrame, shiftTarget, stBase, stGeom, stState, type AxisTick, type DayTick, type StInput, type StLabels, type StTitles } from './layout'
import {
  DEFAULT_BODIES,
  clampWindow,
  layerKey,
  layersOf,
  MAX_PINS,
  MONTH,
  MOON_RANGE_CAPTION,
  PINNABLE,
  RULE_SOURCE,
  STRANDS_ID,
  STRAND_ORDER,
  ariaLabel,
  canGoOn,
  canStep as canStepFrom,
  clampInstant,
  contactPoints,
  contactWords,
  defaultWindow,
  edgesSaid,
  eventPast as eventFrom,
  eventSaid,
  fetchFor,
  followChange,
  followInstant,
  grahaForms,
  gutterRows,
  instantSaid,
  isRefused,
  kakshyaDots,
  kxFocus,
  pendingSeries,
  monthsOf,
  moonSignWords,
  offered,
  panOutWindow,
  pinnable,
  refLon,
  refOrder,
  refSaid,
  refSign,
  rowInstant,
  ruleShown,
  ruleTags,
  selectionSaid,
  shownBodies,
  spokenLines,
  staffLines,
  strandChecks,
  strandData,
  unverifiedKeys,
  windowContacts,
  windowEvents,
  windowLimitSaid,
  windowSaid,
  zonesOpen,
  zoomNext,
  zoomWindow,
  type Background,
  type KxField,
  type LaneZone,
  type RefKind,
  type SeenInstant,
  type StrandData,
  type UnverifiedKey,
  type Win,
  type Words,
} from './model'
import { useKept } from './kept'
import { contactsReq, heldWindow, holdWindow, ledgerBodies, ledgerReq, reqCtx, seriesReq } from './requests'

export { STRANDS_ID }

/** The card's least width (`data-min-w`, IN-strands §2): the 1280 row (940) less a classic 11 px scroll bar, the gap and the 450 px column. */
export const ST_MIN_W = 469
/** The card's least height: a 300 px plot, the bands below it, the scene's top offset, the body's 18 px note line (IN-strands §7) and the card's chrome. */
export const ST_MIN_H = 449

/** A reference's short key: the charts' short form every graha and sign in the drawing is written in (`Mo`, `As`, `Ar`; `चं`, `ल`, `मे`). */
const refShort = (r: RefKind, d: Pick<DisplaySettings, 'labels'>): string => (r === 'mesa' ? signAbbr(0, d.labels.script) : pointAbbr(r === 'lagna' ? 'As' : 'Mo', d))

/** A reference's word at 1440, in the label script (INSTRUMENTS §1.10): `Candra · Lagna · Meṣa`, `चन्द्र · लग्न · मेष`. */
const refLong = (r: RefKind, script: 'en' | 'hi'): string => {
  const m = script === 'hi' ? 'hi' : 'iast'
  return r === 'mesa' ? signName(0, m) : pointName(r === 'lagna' ? 'As' : 'Mo', m)
}

/** The plot's keys in the keymap's names (`aria-keyshortcuts`), and the gated ones added while single-key shortcuts are on (D29). */
const PLOT_KEYS = 'ArrowLeft ArrowRight Shift+ArrowLeft Shift+ArrowRight ArrowUp ArrowDown Enter Space'
const PLOT_KEYS_SINGLE = '[ ] Plus - N R Shift+R'
/** The keys that work under the setting, in the plot's name. */
const PLOT_KEY_WORDS = 'left and right move it a day, with Shift a month; up and down select a strand; Enter or Space selects or clears'
const PLOT_KEY_WORDS_SINGLE = 'left and right move it a day, with Shift a month; brackets step events; plus and minus zoom; up and down select a strand; Enter or Space selects or clears; N returns to now; R changes the reference'
/** A press that moves this far (px) is a pan, not a click. */
const DRAG_PX = 3
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** The JD UT of a day's first midnight on the zone's clock (month 1–12). */
function dayStartJd(year: number, month: number, day: number, z: ZoneSpec, near: number): number {
  const at = zoneAt(z, jdToMs(near))
  const date = { year, month, day }
  const ms = at.kind === 'iana' ? DateTime.fromObject(date, { zone: at.zone }).toMillis() : DateTime.fromObject(date, { zone: 'UTC' }).toMillis() - at.offsetMinutes * 60_000
  return msToJd(ms)
}

/** The month starts over a window, on the zone's clock (the axis's ticks). */
export function monthTicks(w: Win, z: ZoneSpec): AxisTick[] {
  const p = wallParts(w.start, z)
  let y = p.year
  let m = p.month
  const out: AxisTick[] = []
  for (let i = 0; i < 400; i++) {
    const t = dayStartJd(y, m, 1, z, w.start)
    if (t >= w.end) break
    if (t >= w.start) out.push({ t, month: m - 1, year: y })
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

/** The day starts after the first of each month over a window of DAY_MARKS_DAYS or less, on the zone's clock (the axis's day marks). */
export function dayTicks(w: Win, z: ZoneSpec): DayTick[] {
  if (w.end - w.start > DAY_MARKS_DAYS) return []
  const p = wallParts(w.start, z)
  let y = p.year
  let m = p.month
  const out: DayTick[] = []
  while (dayStartJd(y, m, 1, z, w.start) < w.end) {
    const n = DateTime.utc(y, m).daysInMonth ?? 31
    for (let d = 2; d <= n; d++) {
      const t = dayStartJd(y, m, d, z, w.start)
      if (t > w.start && t < w.end) out.push({ t, day: d, month: m - 1, year: y })
    }
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------- the shared state

/** One strand's data per series reply, ledger, chart and window: the same object while they stay (the layout memoises on it). */
const STRAND_MEMO = new WeakMap<
  TransitSeries,
  Map<
    PlanetId,
    {
      chart: ChartResult
      ledger: TransitLedger
      win: Win
      value: ReturnType<typeof strandData>
    }
  >
>()
function strandOf(chart: ChartResult, ledger: TransitLedger, s: TransitSeries, body: PlanetId, win: Win): ReturnType<typeof strandData> {
  const byBody = STRAND_MEMO.get(s) ?? new Map()
  STRAND_MEMO.set(s, byBody)
  const hit = byBody.get(body)
  if (hit && hit.chart === chart && hit.ledger === ledger && hit.win.start === win.start && hit.win.end === win.end) return hit.value
  const value = strandData(chart, ledger, s, body, win)
  byBody.set(body, { chart, ledger, win, value })
  return value
}

/** The list as it was while its items are the same objects in the same order (React's state from the previous render). */
function useStableList<T>(xs: readonly T[]): readonly T[] {
  const [kept, setKept] = useState<readonly T[]>(xs)
  const same = kept.length === xs.length && kept.every((x, i) => x === xs[i])
  if (!same) setKept(xs)
  return same ? kept : xs
}

/** The ledger as the card and its companion read it. */
export type LedgerState = { status: 'done'; value: TransitLedger } | { status: 'pending' } | { status: 'failed' }

const sameWin = (a: Win, b: Win): boolean => a.start === b.start && a.end === b.end

/** The instant each tab's strands last saw (`followChange`), kept while the card is unmounted (Traditional, another view). */
const SEEN = new Map<string, SeenInstant>()

export interface StrandsModel {
  chart: ChartResult
  tabId: string
  win: Win
  months: number
  ref: RefKind
  refs: readonly RefKind[]
  background: Background
  bodies: readonly PlanetId[]
  pins: readonly PlanetId[]
  shown: readonly PlanetId[]
  instant: number
  now: number
  zone: ZoneSpec
  /** The ledger for the fetched window (kept while a request for another set of bodies runs). */
  ledger: LedgerState
  /** Each shown strand: its data once the ledger and its series have landed, or the request's state. */
  strands: readonly StrandData[]
  pendingStrands: readonly PlanetId[]
  series: readonly BodySeries[]
  /** The contacts for the fetched window (the cache's reply, kept while a request for another set of strands or pins runs). */
  contacts: TransitContacts | null
  contactsPending: boolean
  checks: readonly CheckResult[]
  failed: string | null
  /** Sets the tab's instant, a number clamped to the transit chart's span (`clampInstant`, C90); false where the bus refused it. */
  setInstant: (jd: number | 'now') => boolean
  setRef: (r: RefKind) => void
  setZoom: (months: number) => void
  setWin: (w: Win) => void
  setBackground: (b: Background) => void
  setBodies: (b: readonly PlanetId[]) => void
  setPins: (p: readonly PlanetId[]) => void
  /** The events [ ] step through: stations and sign crossings of the shown strands in the ledger's span. */
  events: readonly (TransitStation | TransitCrossing)[]
  /** The companion the column shows (the tab's `segment`, IN-strands §2): the gocara table, or the Ledger. */
  companion: Companion
  setCompanion: (c: Companion) => void
}

/** The column's companion (R16). */
export type Companion = 'gocara' | 'ledger'

/**
 * The strands' state for a chart tab (R-Q: reference, zoom, window and background on the bus, and the Layers menu's
 * strands and pins as the tab's flags, so a view switch keeps them) and the engine requests, issued in R-R's order: the ledger, then the shown strands' series (one
 * GO4 request), then the contacts.
 */
export function useStrands(o: { chart: ChartResult; tabId: string; now: number; instant: number; setInstant: (jd: number | 'now') => boolean; zone: ZoneSpec }): StrandsModel {
  const { chart, now, instant, zone, tabId } = o
  const { api, display } = useApp()
  const view = useInstrumentView(tabId, STRANDS_ID)
  const put = (patch: InstrumentView): void => setView(tabId, STRANDS_ID, patch)
  const refs = refOrder(chart)
  const ref: RefKind = refs.includes(view.reference as RefKind) ? (view.reference as RefKind) : 'candra'
  // the first window holds the instant from the first render, so the first requests are the prefetch's (requests.ts)
  const [first] = useState(() => followInstant(defaultWindow(now), instant))
  const win = view.window ?? first
  const months = monthsOf(win)
  const background: Background = view.mode === 'kakshya' ? 'kakshya' : 'none'
  const companion: Companion = view.segment === 'ledger' ? 'ledger' : 'gocara'
  // the Layers menu's strands and pins: the tab's flags on the bus, kept while the tab is open (IN-strands §6), one
  // list object while they stay the same
  const bus = useTabBus(tabId)
  const layers = layersOf(bus.open)
  const bodiesKey = layers.bodies.join(' ')
  const pinsKey = layers.pins.join(' ')
  const bodies = useMemo(() => (bodiesKey ? (bodiesKey.split(' ') as PlanetId[]) : []), [bodiesKey])
  const pins = useMemo(() => (pinsKey ? (pinsKey.split(' ') as PlanetId[]) : []), [pinsKey])
  const shown = useMemo(() => shownBodies(bodies, months), [bodies, months])

  // a new instant outside the window takes the window with it (IN-strands §6); a pan leaves the instant where it is:
  // the same instant seen again (this mount, an Activity's re-show after a view or tab switch) and the clock's next
  // minute while a pan has left now outside the window keep the window (review 2 of the green-up: each threw the pan away)
  const follow = useEffectEvent((t: number): void => {
    const seen = { t, now: t === now }
    const next = followChange(win, SEEN.get(tabId) ?? null, seen)
    SEEN.set(tabId, seen)
    if (next !== win) put({ window: next })
  })
  useEffect(() => follow(instant), [instant])

  // -- the fetched window: kept while it covers the visible one; the tab's, so a card mounted again asks what it held
  // and the prefetch asks what the card will (IN-strands §5)
  const [held, setHeld] = useState<Win | null>(() => heldWindow(tabId))
  const fw = fetchFor(win, held)
  if (fw !== held) setHeld(fw)
  useEffect(() => holdWindow(tabId, fw), [tabId, fw])
  const ctx = useMemo(() => reqCtx(api, chart, tabId), [api, chart, tabId])
  const lBodies = useMemo(() => ledgerBodies(shown), [shown])
  const ledgerReqs = useMemo(() => [ledgerReq(ctx, fw, lBodies)] as const, [ctx, fw, lBodies])
  const ledgerNow = useEngineRequests<[TransitLedger]>(ledgerReqs)
  const seriesReqs = useMemo(() => [seriesReq(ctx, fw, shown)] as const, [ctx, fw, shown])
  const seriesNow = useEngineRequests<[TransitSeries]>(seriesReqs)
  const staff = useMemo(() => staffLines(chart, pins), [chart, pins])
  const points = useMemo(() => contactPoints(staff), [staff])
  const contactReqs = useMemo(() => [contactsReq(ctx, fw, shown, points)] as const, [ctx, fw, shown, points])
  const contactsNow = useEngineRequests<[TransitContacts]>(contactReqs)
  // while the fetched window is a first one, the kit's prefetcher asks its pan-out window (`firstRequests`), so the
  // first pan draws from the cache: the kit's driver schedules on a bus change alone, and a mount makes none. The
  // prefetcher issues it once no view request waits, so after this window's own replies (IN-strands §5)
  const firstKey = panOutWindow(fw, win.end - win.start) ? `${ledgerReqs[0].key} ${seriesReqs[0].key} ${contactReqs[0].key}` : null
  const schedule = useEffectEvent((): void => PREFETCHER.schedule({ tabId, chart, bus, home: display.home.place }))
  useEffect(() => {
    if (firstKey !== null) schedule()
  }, [firstKey])

  // -- each strand: drawn once a ledger and a series reply holding it have landed for the fetched window (a strand
  // already drawn keeps its replies while a request for another set of strands runs); a PendingSeries until then
  const ledgerKept = useKept(ledgerNow, { fw, bodies: lBodies }, ledgerReqs[0].key)
  const seriesKept = useKept(seriesNow, { fw, bodies: shown }, seriesReqs[0].key)
  const contactsKept = useKept(contactsNow, fw, contactReqs[0].key)
  const contacts = contactsKept && sameWin(contactsKept.tag, fw) ? contactsKept.value : null
  const ledgerFor = (b: PlanetId): TransitLedger | null => (ledgerKept && sameWin(ledgerKept.tag.fw, fw) && ledgerKept.tag.bodies.includes(b) ? ledgerKept.value : null)
  const seriesFor = (b: PlanetId): TransitSeries | null => (seriesKept && sameWin(seriesKept.tag.fw, fw) && seriesKept.tag.bodies.includes(b) ? seriesKept.value : null)
  const ledgerValue = ledgerKept && sameWin(ledgerKept.tag.fw, fw) ? ledgerKept.value : null
  const ledger: LedgerState = ledgerValue ? { status: 'done', value: ledgerValue } : ledgerNow.status === 'failed' ? { status: 'failed' } : { status: 'pending' }
  const failed: string | null = ledgerNow.status === 'failed' ? ledgerNow.label : seriesNow.status === 'failed' ? seriesNow.label : null
  const series: BodySeries[] = []
  const ready: StrandData[] = []
  const pending: PlanetId[] = []
  const refused: ReturnType<typeof strandData>[] = []
  for (const body of shown) {
    const l = ledgerFor(body)
    const r = seriesFor(body)
    if (!l || !r) {
      pending.push(body)
      continue
    }
    series.push(...r.series.filter((x) => x.body === body))
    const d = strandOf(chart, l, r, body, win)
    if (isRefused(d)) refused.push(d)
    else ready.push(d)
  }
  const strands = useStableList(ready)
  const pendingStrands = useStableList(pending)
  const seriesList = useStableList(series)
  const refusedKept = useStableList(refused)
  // the three checks from the first paint, each pending until the series it reads land (ruling C76)
  const checks = useMemo(
    () =>
      strandChecks({
        shown,
        strands: [...strands, ...refusedKept],
        series: seriesList,
        ledger: ledgerValue,
        w: win,
      }),
    [shown, strands, refusedKept, seriesList, ledgerValue, win],
  )
  const events = useMemo(
    () =>
      ledgerValue
        ? windowEvents(ledgerValue, shown, {
            start: ledgerValue.start,
            end: ledgerValue.end,
          })
        : [],
    [ledgerValue, shown],
  )

  return {
    chart,
    tabId,
    win,
    months,
    ref,
    refs,
    background,
    bodies,
    pins,
    shown,
    instant,
    now,
    zone,
    ledger,
    strands,
    pendingStrands,
    series: seriesList,
    contacts,
    contactsPending: contactsNow.status === 'pending',
    checks,
    failed,
    // the instant stays inside the transit chart's span the bus holds it to (C90): a click in the hatched area or a key
    // past the span's end commits the span's end
    setInstant: (jd) => {
      const t = jd === 'now' ? now : clampInstant(jd)
      if (!o.setInstant(jd === 'now' ? 'now' : t)) return false
      // the window takes a set instant with it at once: `N` at now changes nothing on the bus, but brings a panned
      // window back to now
      const next = followInstant(win, t)
      if (next !== win) put({ window: next })
      return true
    },
    setRef: (r) => put({ reference: r === 'candra' ? undefined : r }),
    setZoom: (m) => put({ window: zoomWindow(win, instant, m), zoom: m }),
    setWin: (w) => put({ window: clampWindow(w) }),
    setBackground: (b) => put({ mode: b === 'kakshya' ? 'kakshya' : undefined }),
    setBodies: (list) => {
      for (const g of STRAND_ORDER) setOpen(tabId, layerKey('strand', g), list.includes(g) !== DEFAULT_BODIES.includes(g))
    },
    setPins: (list) => {
      for (const g of PINNABLE) setOpen(tabId, layerKey('pin', g), list.includes(g))
    },
    events,
    companion,
    setCompanion: (c) => put({ segment: c === 'ledger' ? 'ledger' : undefined }),
  }
}

// ---------------------------------------------------------------------------------------------- the card

/**
 * A zoom step out (more months) or in, said in the app's polite live region (IN-strands §2, §6): the card's `−` and
 * `+` and the view bar's caps alike; at the longest or the shortest window it changes nothing and says so.
 */
function zoomStrands(st: StrandsModel, out: boolean, words: Pick<Words, 'date' | 'num'>, say: (msg: string) => void): void {
  const next = zoomNext(st.months, out)
  if (next === null) {
    say(windowLimitSaid(Math.round(st.months), out, words))
    return
  }
  st.setZoom(next)
  say(windowSaid(zoomWindow(st.win, st.instant, next), words))
}

/** An element's box as the observer reports it (fractional CSS px, the content box), the measured mount's reading. */
function useBox(el: HTMLElement | null): Size | null {
  const [box, setBox] = useState<Size | null>(null)
  useLayoutEffect(() => {
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const r = entries[entries.length - 1]?.contentRect
      if (!r) return
      setBox((b) => (b && b.w === r.width && b.h === r.height ? b : { w: r.width, h: r.height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return box
}

export interface StrandsCardProps {
  st: StrandsModel
  selected: PlanetId | null
  /** Sets the app's selection to the graha, or clears it (the card toggles a clicked label itself). */
  onSelect: (g: PlanetId | null) => void
  /** The card narrower than its row's 1440 width (the 1280 row): the Ref keys short, `Mo · As · Ar` (R16). */
  narrow: boolean
}

export function StrandsCard({ st, selected, onSelect, narrow }: StrandsCardProps): React.JSX.Element {
  const { chart } = st
  const { display, mode, announce } = useApp()
  const unknown = !!chart.unknownTime
  const lonRef = refLon(chart, st.ref)
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  // the Moon's day range as the body's line writes it (the label script), and as the sentences say it: the titles, the
  // spoken list and Copy as text are English, so their sign forms are Latin (no Devanagari run inside an English
  // sentence, review 1 of the green-up)
  // the spoken list and Copy as text say degrees in words (DESIGN §6; IN-strands §9), a sign in English, or in IAST
  // under Devanagari labels: the range as the kit says it (`from Cancer 16 degrees 28 minutes to … over the birth day`)
  const sayMode = mode === 'hi' ? 'iast' : mode
  const moonRange = unknown ? shownText(lonShown(chart, 'Mo', TRUNCATED, script)) : null
  const moonRangeSaid = unknown ? lonSpoken(chart, 'Mo', TRUNCATED, sayMode) : null
  const moonArc = dayArc(chart, 'Mo')
  const moonEdges = useMemo(() => {
    if (!moonArc) return null
    // the range's ends as written (the Moon moves direct all day: its path runs from lo to hi)
    const e = arcShown(
      {
        startLon: moonArc.lo,
        endLon: moonArc.hi,
        lo: moonArc.lo,
        hi: moonArc.hi,
        stations: [],
      },
      TRUNCATED,
      'en',
    )
    return e.kind === 'path' ? { lo: moonArc.lo, hi: moonArc.hi, loText: e.from, hiText: e.to } : null
  }, [moonArc])
  // the same ends said, as the kit's lonSpoken says each end (`Cancer 16 degrees 28 minutes`), for the spoken contacts
  const moonEdgesSaid = useMemo(() => (moonEdges ? edgesSaid(moonEdges, sayMode) : null), [moonEdges, sayMode])
  // an unknown-time date's Moon signs with their birth instants on the chart's own birth clock, as the gocara rows word
  // them (`Siṃha (born after 03:14:27)`; IN-strands §9)
  const moonSign = useMemo(() => moonSignWords(chart, display, sayMode), [chart, display, sayMode])

  // -- words and labels
  const words: Words = useMemo(
    () => ({
      date: (jd) => fmtDate(jd, st.zone, display),
      graha: (g) => (g === 'As' ? 'Lagna' : pointEnglish(g)),
      // the sentences are English: a sign is named in English, else in IAST (the gocara table's titles' words), never
      // a Devanagari run inside an English sentence
      sign: (s) => signName(s, sayMode),
      num: (s) => toNumerals(s, display.format.numerals),
      moonRange: moonRangeSaid,
      moonEdges,
      moonSign,
    }),
    [st.zone, display, sayMode, moonRangeSaid, moonEdges, moonSign],
  )
  const labels: StLabels = useMemo(
    () => ({
      // one form of each name in the drawing, the charts' short form (IN-strands §3, review 4)
      graha: (g) => pointAbbr(g, display),
      sign: (s) => signAbbr(s, display.labels.script),
      ...(display.labels.script === 'hi' ? { lang: 'sa-Deva' } : {}),
      num: (s) => toNumerals(s, display.format.numerals),
      // the reference named as the card's labels name it (चं, ल, मे under Devanagari labels)
      refKey: refShort(st.ref, display),
      zone: (z: LaneZone) => {
        const zz = ZONES.find((x) => x.key === z)!
        return mode === 'hi' ? { text: zz.deva, lang: zz.langDeva } : { text: zz.iast, lang: zz.langLatn }
      },
      month: (m) => MONTHS[m]!,
      // the station letters in the label script: the shipped retrograde mark (व), and मा for mārgī (IN-strands §4)
      station: (s) =>
        script === 'hi'
          ? {
              text: s === 'retrograde' ? markerText('retro', 'hi')! : 'मा',
              lang: 'sa-Deva',
            }
          : { text: s === 'retrograde' ? 'R' : 'D' },
      // a node's `no aṣṭakavarga`: the term in the label script (IN-strands §4)
      avTerm: script === 'hi' ? { text: 'अष्टकवर्ग', lang: 'sa-Deva' } : { text: 'aṣṭakavarga', lang: 'sa-Latn' },
    }),
    [mode, display, st.ref, script],
  )
  // the spoken list's words: a contact's edge of the Moon's range said in words, as the range is (a title prints it)
  const said: Words = useMemo(() => ({ ...words, moonEdges: moonEdgesSaid }), [words, moonEdgesSaid])
  const titles: StTitles = useMemo(
    () => ({
      graha: words.graha,
      sign: words.sign,
      date: words.date,
      contact: (c) => contactWords(c, words),
      contactSaid: (c) => contactWords(c, said),
      moonSign: words.moonSign,
    }),
    [words, said],
  )

  // -- the layout's input
  const staff = useMemo(() => staffLines(chart, st.pins), [chart, st.pins])
  const gutter = useMemo(() => gutterRows(chart, st.ref), [chart, st.ref])
  const focus = kxFocus(selected)
  const dots: KxField | null = useMemo(() => (st.background === 'kakshya' ? { focus, dots: kakshyaDots(chart, focus) } : null), [chart, focus, st.background])
  const ticks = useMemo(() => monthTicks(st.win, st.zone), [st.win, st.zone])
  const days = useMemo(() => dayTicks(st.win, st.zone), [st.win, st.zone])
  const ledger = st.ledger.status === 'done' ? st.ledger.value : null
  const contacts = useMemo(() => (st.contacts && ledger ? windowContacts(st.contacts.contacts, st.shown, st.win) : null), [st.contacts, ledger, st.shown, st.win])
  const open = useMemo(() => (ledger ? zonesOpen(chart, ledger, st.win) : []), [chart, ledger, st.win])
  const ledgerPending = st.ledger.status === 'pending'
  const inp: StInput = useMemo(
    () => ({
      win: st.win,
      ref: st.ref,
      lonRef,
      strands: st.strands,
      pending: st.pendingStrands,
      ledgerPending,
      contacts,
      staff,
      gutter,
      dots,
      zones: ledger?.saturn ?? null,
      zonesOpen: open,
      ticks,
      days,
      selected,
      labels,
      titles,
    }),
    [st.win, st.ref, lonRef, st.strands, st.pendingStrands, ledgerPending, contacts, staff, gutter, dots, ledger, open, ticks, days, selected, labels, titles],
  )
  // the body's box, read here so that the card lays the base out itself, in the render that paints it: the rule line's
  // scale, the note line and the spoken list (Copy as text with it) read the drawing as it stands, never a paint behind
  // it (the mount's own reading of the scene comes with its audits, AUDIT_QUIET_MS and an idle callback later)
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null)
  const box = useBox(bodyEl)
  const fonts = useKitFonts()
  const base = useMemo(() => {
    void fonts
    return box ? stBase(inp, stGeom(box.w, box.h, st.win, lonRef), kitMeasure) : null
  }, [inp, box, st.win, lonRef, fonts])
  const layout = useCallback((b: Size): Scene => (base && box && b.w === box.w && b.h === box.h ? base : stBase(inp, stGeom(b.w, b.h, st.win, lonRef), kitMeasure)), [base, box, inp, st.win, lonRef])
  /** The plot's px per degree (the rule line's scale), none until the body has a size. */
  const scaleK = base ? lonK(base) : null
  /** What the drawing leaves out for want of room, as said (ruling C21; the note line's words are below, `left`). */
  const leftSaid = useMemo(() => (base ? leftWords(base, true) : []), [base])

  // -- the state: the instant, now and the hover preview
  const [preview, setPreview] = useState<number | null>(null)
  const nowWord = 'now'
  const state = useMemo(
    () => (base: Scene) =>
      stState(
        base,
        {
          instant: st.instant,
          now: st.now,
          preview,
          selected,
          date: words.date,
          nowWord,
        },
        kitMeasure,
      ),
    [st.instant, st.now, preview, selected, words],
  )

  // -- the painted drawing: its svg and scene (the pointer's reading through the scene's time frame)
  const painted = useRef<{ svg: SVGSVGElement; base: Scene } | null>(null)
  /** The pointer in the plot: its x in the scene and the scene's plot width, or null outside the plot. */
  const inPlot = (clientX: number, clientY: number): { x: number; base: Scene } | null => {
    const p = painted.current
    const plot = p?.base.regions.plot
    if (!p || !plot) return null
    const r = p.svg.getBoundingClientRect()
    const x = clientX - r.left
    const y = clientY - r.top
    return x >= plot.x0 && x <= plot.x1 && y >= plot.y0 && y <= plot.y1 ? { x, base: p.base } : null
  }
  const daysPerPx = (base: Scene): number => {
    const plot = base.regions.plot!
    return (st.win.end - st.win.start) / (plot.x1 - plot.x0)
  }

  // -- SHIFT: the reference change, the plot translating along the wrap. A reference asked for while a SHIFT runs (a
  // second R) retargets it from where the plot stands toward the new reference, measured from the same painted scene,
  // and the SHIFT commits the last one asked for: two quick R presses land two references on. Its frame at p = 1 is the
  // target reference's cold render at the painted box (C24), laid out from the card's latest state
  const motion = useRef<MotionLayer>(null)
  type Shift = {
    tw: Tween<number>
    target: RefKind
    base: Scene
    lonFrom: number
    to: number
  }
  const shiftRef = useRef<Shift | null>(null)
  const running = (): Shift | null => (shiftRef.current && !shiftRef.current.tw.done ? shiftRef.current : null)
  /** The reference a running SHIFT goes to, which the Ref control shows from its start (the card's takes it at the commit). */
  const [asked, setAsked] = useState<RefKind | null>(null)
  /** The base scene of reference r at a box: the SHIFT's target, and the note line's words while the SHIFT runs. */
  const baseAt = useCallback(
    (r: RefKind, w: number, h: number): Scene => {
      const lon = refLon(chart, r)
      return stBase(
        {
          ...inp,
          ref: r,
          lonRef: lon,
          gutter: gutterRows(chart, r),
          labels: { ...labels, refKey: refShort(r, display) },
        },
        stGeom(w, h, st.win, lon),
        kitMeasure,
      )
    },
    [chart, inp, labels, display, st.win],
  )
  const sceneAt = (r: RefKind, w: number, h: number): Scene => state(baseAt(r, w, h))
  const latest = useRef(sceneAt)
  useLayoutEffect(() => {
    latest.current = sceneAt
  })
  const cycleRef = (by: 1 | -1): void => {
    const from = running()?.target ?? st.ref
    const i = st.refs.indexOf(from)
    const next = st.refs[(i + by + st.refs.length) % st.refs.length]!
    toRef(next)
    announce(refSaid(next, unknown, words.num))
  }
  const toRef = (next: RefKind): void => {
    const run = running()
    if (run) {
      if (next === run.target) return
      run.target = next
      run.to = lonK(run.base) * wrap180(refLon(chart, next) - run.lonFrom)
      run.tw.retarget(run.to)
      setAsked(next)
      return
    }
    if (next === st.ref) return
    const layer = motion.current
    const p = painted.current
    if (!p || !layer) {
      st.setRef(next)
      return
    }
    const { base, svg } = p
    // SHIFT (IN-strands §6): the strands, staff, kakṣyā rules, marks and their texts translate along the wrap; the
    // instant and now lines stand
    const r = {
      target: next,
      base,
      lonFrom: lonRef,
      to: lonK(base) * wrap180(refLon(chart, next) - lonRef),
    } as Shift
    shiftRef.current = r
    setAsked(next)
    r.tw = tween({
      verb: 'shift',
      from: 0,
      to: r.to,
      interp: lerp,
      draw: (dy) => layer.draw(dy === r.to ? shiftTarget(latest.current(r.target, base.w, base.h)) : shiftFrame(base, dy)),
      commit: () =>
        layer.settle(() => {
          st.setRef(r.target)
          setAsked(null)
        }),
      onFrame: (ms) => layer.frame(ms),
      onCancel: () => layer.settle(() => setAsked(null)),
      el: svg,
    })
  }

  // -- what a key or a click changed, said in the app's polite live region (IN-strands §6)
  const say = (msg: string): void => announce(words.num(msg))
  // an instant the bus took is said (a refused one is said by the kit's status, DATE_RANGE_MESSAGE)
  const moveInstant = (jd: number | 'now'): void => {
    if (st.setInstant(jd)) say(instantSaid(jd === 'now' ? null : words.date(clampInstant(jd))))
  }
  /** Sets the selection (a key steps, it never toggles: IN-strands §6), and says it. */
  const selectTo = (g: PlanetId | null): void => {
    onSelect(g)
    say(selectionSaid(g, words))
  }

  // -- [ ]: the stations and sign crossings of the shown strands; past the ledger's span the window moves on so that the
  // ledger past it is asked for, and the step lands once it has (IN-strands §6)
  const ledgerNow = st.ledger.status === 'done' ? st.ledger.value : null
  /**
   * A step waiting for the ledger past the one it found no event in: its direction, the instant it left, the span's edge
   * and the window it set. A pan, a zoom or a new instant before that ledger lands drops it (the window or the instant
   * is no longer the step's), so a later ledger never moves the instant on its own.
   */
  const seek = useRef<{
    by: 1 | -1
    from: number
    edge: number
    win: Win
  } | null>(null)
  /** The next event that way inside the span the instant is held to (C90). */
  const eventPast = (by: 1 | -1, from: number): TransitStation | TransitCrossing | undefined => eventFrom(st.events, by, from)
  const canStep = (by: 1 | -1): boolean => canStepFrom(st.events, ledgerNow, by, st.instant)
  const toEvent = (e: TransitStation | TransitCrossing): void => {
    if (st.setInstant(e.jdUt)) say(eventSaid(e, words))
  }
  const stepEvent = (by: 1 | -1): void => {
    const e = eventPast(by, st.instant)
    if (e) {
      toEvent(e)
      return
    }
    // a cap that cannot act says why (IN-strands §6), as its key does
    if (!ledgerNow || !canGoOn(ledgerNow, by)) {
      say(ledgerNow ? `No ${by > 0 ? 'later' : 'earlier'} station or sign crossing of the shown strands` : `Events: ${pendingText('ledger')}`)
      return
    }
    const span = st.win.end - st.win.start
    const start = by > 0 ? ledgerNow.end - span / 3 : ledgerNow.start + span / 3 - span
    const win = clampWindow({ start, end: start + span })
    seek.current = {
      by,
      from: st.instant,
      edge: by > 0 ? ledgerNow.end : ledgerNow.start,
      win,
    }
    st.setWin(win)
  }
  const landed = useEffectEvent((l: TransitLedger | null): void => {
    const s = seek.current
    if (!s || !l) return
    if (!sameWin(s.win, st.win) || s.from !== st.instant) {
      seek.current = null
      return
    }
    if (s.by > 0 ? l.end <= s.edge + 1e-6 : l.start >= s.edge - 1e-6) return
    seek.current = null
    const e = eventPast(s.by, s.from)
    if (e) toEvent(e)
    else say(windowSaid(st.win, words))
  })
  useEffect(() => landed(ledgerNow), [ledgerNow])

  // -- keys (one Tab stop: the plot)
  const stepStrand = (by: 1 | -1): void => {
    const list = st.shown
    if (!list.length) return
    const i = selected !== null ? list.indexOf(selected) : -1
    const next = i < 0 ? (by > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, i + by))
    selectTo(list[next]!)
  }
  const zoomBy = (by: 1 | -1): void => zoomStrands(st, by < 0, words, say)
  /** The single keys (gated by the setting, D29): the plot's, and the card's wherever its focus is (`onCardKey`). */
  const singles: InstrumentKey[] = [
    { keys: ['['], run: () => stepEvent(-1) },
    { keys: [']'], run: () => stepEvent(1) },
    { keys: ['+', '='], run: () => zoomBy(1) },
    { keys: ['-'], run: () => zoomBy(-1) },
    { keys: ['n', 'N'], run: () => moveInstant('now') },
    { keys: ['r'], run: () => cycleRef(1) },
    { keys: ['R'], run: () => cycleRef(-1) },
  ]
  const bindings: InstrumentKey[] = [
    { keys: ['ArrowLeft'], run: () => moveInstant(st.instant - 1) },
    { keys: ['ArrowRight'], run: () => moveInstant(st.instant + 1) },
    ...singles,
    { keys: ['ArrowUp'], run: () => stepStrand(-1) },
    { keys: ['ArrowDown'], run: () => stepStrand(1) },
    {
      keys: ['Enter', ' '],
      gated: false,
      run: () => (selected !== null ? selectTo(null) : stepStrand(1)),
    },
  ]
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>): void => {
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      e.stopPropagation()
      moveInstant(st.instant + (e.key === 'ArrowLeft' ? -MONTH : MONTH))
      return
    }
    handleInstrumentKey(e, bindings, display.ui.singleKeyShortcuts)
  }
  // the card's single keys wherever its focus is (IN-strands §6): the Event caps name `[` and `]` (aria-keyshortcuts), so
  // the keys work on the caps, the title row and the note as on the plot, as the River's do (BhavaRiver.tsx); the plot's
  // own handler takes them first, and a field, a checkbox or a radiogroup keeps its keys
  const onCardKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if ((e.target as Element).closest('input, select, textarea, [role="combobox"], [role="radiogroup"]')) return
    handleInstrumentKey(e, singles, display.ui.singleKeyShortcuts)
  }

  // -- the pointer: hover previews, a click commits the instant, a drag pans. A drag ends with its button: a move with
  // the primary button up, a cancel or a lost capture ends it where it stands (IN-strands §6)
  const drag = useRef<{
    x: number
    win: Win
    perPx: number
    moved: boolean
    id: number
  } | null>(null)
  const endDrag = (): void => {
    drag.current = null
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    const p = inPlot(e.clientX, e.clientY)
    if (p)
      drag.current = {
        x: e.clientX,
        win: st.win,
        perPx: daysPerPx(p.base),
        moved: false,
        id: e.pointerId,
      }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (d && d.id === e.pointerId && (e.buttons & 1) === 0) endDrag()
    else if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) < DRAG_PX) return
      if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
      d.moved = true
      st.setWin({
        start: d.win.start - dx * d.perPx,
        end: d.win.end - dx * d.perPx,
      })
      setPreview(null)
      return
    }
    const p = inPlot(e.clientX, e.clientY)
    setPreview(p ? instantAt(p.base, p.x) : null)
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    endDrag()
    if (!d || d.id !== e.pointerId || d.moved) return
    const p = inPlot(e.clientX, e.clientY)
    if (p) moveInstant(instantAt(p.base, p.x))
  }
  const onWheel = (e: WheelEvent<HTMLDivElement>): void => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    const p = inPlot(e.clientX, e.clientY)
    if (!p) return
    const days = e.deltaX * daysPerPx(p.base)
    st.setWin({ start: st.win.start + days, end: st.win.end + days })
  }

  // -- hits: the plot is the Tab stop; a strand label toggles its graha
  const single = display.ui.singleKeyShortcuts
  const hitProps = (h: HitTarget): SVGProps<SVGRectElement> => {
    if (h.key === 'plot')
      return {
        role: 'button',
        tabIndex: 0,
        'aria-keyshortcuts': single ? `${PLOT_KEYS} ${PLOT_KEYS_SINGLE}` : PLOT_KEYS,
        'aria-label': `${pendingWords || 'Gocara Strands'}: the instant ${words.date(st.instant)}; ${single ? PLOT_KEY_WORDS_SINGLE : PLOT_KEY_WORDS}`,
      }
    const g = String(h.data?.g ?? '') as PlanetId
    return {
      role: 'button',
      tabIndex: -1,
      'aria-pressed': g === selected,
      onClick: (e) => {
        e.stopPropagation()
        onSelect(g === selected ? null : g)
      },
      onPointerDown: (e) => e.stopPropagation(),
    }
  }

  // -- words: checks, rule line, spoken list
  // the series not landed yet, each by its name (`<series>: computing`, R-R): the ledger, each strand, the contacts
  const pendingNames = useMemo(
    () =>
      pendingSeries(
        {
          ledger: ledgerPending,
          strands: st.pendingStrands,
          contacts: st.contactsPending,
        },
        words,
      ),
    [ledgerPending, st.pendingStrands, st.contactsPending, words],
  )
  const pendingWords = pendingNames.map(pendingText).join('; ')
  const failedCheck = firstFailure(st.checks)
  // the note line's Unverified keys: each Badge beside drawn words of its own, never on the rule line (SCOPE C118;
  // IN-strands §8)
  const keys = useMemo(() => unverifiedKeys(chart.settings, chart), [chart])
  // the rule line's and the note line's figures in the display's numerals, each citation as printed (INSTRUMENTS §1.10,
  // SCOPE C23)
  const shown = useMemo(
    () => ruleShown({ ref: st.ref, unknown, k: scaleK, checks: st.checks, keys }, (s) => citedNumerals(s, display.format.numerals)),
    [st.ref, unknown, scaleK, st.checks, keys, display.format.numerals],
  )
  const spoken = useMemo(
    () =>
      spokenLines({
        strands: st.strands,
        pending: pendingNames,
        contacts,
        zones: ledger?.saturn ?? null,
        open,
        ref: st.ref,
        unknown,
        k: scaleK,
        w: st.win,
        words: said,
        checks: st.checks,
        left: leftSaid,
        keys,
        kakshya: dots,
      }).map(words.num),
    [st.strands, pendingNames, contacts, ledger, open, st.ref, unknown, scaleK, st.win, said, words, st.checks, leftSaid, keys, dots],
  )
  // the drawing's name, with what it left out for want of room (ruling C21)
  const aria = useMemo(() => `${ariaLabel(st.strands, refSign(chart, 'candra'), st.ref, unknown, st.win, words)}${leftSaid.length ? `. ${leftOutText(leftSaid)}` : ''}`, [st.strands, chart, st.ref, unknown, st.win, words, leftSaid])
  // the note line's words: what the drawing leaves out for want of room (ruling C21); while a SHIFT runs, the target's,
  // as the Ref control shows the target, so that the frame at p = 1 and the commit after it change no pixel (IN-strands §6)
  const left = useMemo(() => {
    const shown = asked !== null && box ? baseAt(asked, box.w, box.h) : base
    return shown ? leftWords(shown) : []
  }, [asked, box, base, baseAt])
  // the note line's rungs: what the drawing left out, the longest form the line holds, `+N` last (rulings C21, C64)
  const rungs = useMemo(() => (left.length ? leftOutRungs(left, words.num) : null), [left, words])
  const tags = useMemo(() => ruleTags(chart.settings), [chart.settings])
  const noon = useMemo(() => noonScan(chart), [chart])

  // -- the title row: Ref, Layers, Event [ ] (at 1280 the Ref word drops and the keys are short, R16)
  // at 1280 the keys in the charts' short form, as the gutter's key and the staff labels write them (R16), each radio
  // still named by the reference's word: the key hidden from a screen reader, the word visually hidden (IN-strands §7)
  // at 1440 the words in the label script, Devanagari or IAST, each tagged with its language
  const longLang = script === 'hi' ? 'sa-Deva' : 'sa-Latn'
  const refOptions = st.refs.map((r) => ({
    value: r,
    label: narrow ? (
      <>
        <span aria-hidden="true" lang={script === 'hi' ? 'sa-Deva' : undefined}>
          {refShort(r, display)}
        </span>
        <span className="visually-hidden" lang={longLang}>
          {refLong(r, script)}
        </span>
      </>
    ) : (
      <span lang={longLang}>{refLong(r, script)}</span>
    ),
    // the drawing's own words for the reference: under an unknown time, the natal Moon's day range
    title: `${refSaid(r, unknown, words.num)} (R)`,
  }))
  const controls = (
    <>
      {!narrow && (
        <span className="st-step-l" aria-hidden="true">
          Ref
        </span>
      )}
      <Segmented label="Reference" small value={asked ?? st.ref} onChange={(v) => toRef(v)} options={refOptions} />
      <LayersMenu st={st} />
      <span className="st-step" role="group" aria-label="Event">
        {/* at 1280 the brackets alone, so Copy as text and Collapse keep their place in the title row (IN-strands §7) */}
        {!narrow && (
          <span className="st-step-l" aria-hidden="true">
            Event
          </span>
        )}
        <CapButton side="l" cap="[" label="Previous station or sign crossing" keys={single ? '[' : undefined} disabled={!canStep(-1)} onClick={() => stepEvent(-1)} />
        <CapButton side="r" cap="]" label="Next station or sign crossing" keys={single ? ']' : undefined} disabled={!canStep(1)} onClick={() => stepEvent(1)} />
      </span>
    </>
  )
  const failedReq = st.failed
  return (
    <div className="st-host" onKeyDown={onCardKey}>
      <InstrumentCard
        id={STRANDS_ID}
        surface="transits"
        title={'Gocara Strands'}
        deva="गोचर"
        controls={controls}
        spoken={spoken}
        rule={{
          what: shown.what,
          whatShort: shown.whatShort,
          source: RULE_SOURCE,
          tags,
          checks: shown.checks,
        }}
        minW={ST_MIN_W}
        className="st-card"
      >
        {/* the body's note line, always there (IN-strands §7, C42): under an unknown time the Moon's caption and its range,
          visible text (§9, R-S); then what the drawing left out for want of room (C21); at its end the Unverified keys
          (§8, SCOPE C118) */}
        <NoteLine
          moon={
            moonRange === null ? null : (
              <>
                {MOON_RANGE_CAPTION}: <span lang={script === 'hi' ? 'sa-Deva' : undefined}>{words.num(moonRange)}</span>
              </>
            )
          }
          rungs={rungs}
          keys={shown.keys}
        />
        {failedCheck ? (
          <Withheld check={failedCheck} companionWhere="beside" />
        ) : failedReq !== null ? (
          <div className="empty-well inst-withheld" role="status">
            <p>
              <Txt>{`The ${failedReq} could not be computed. The gocara table and the ledger beside are the engine's output.`}</Txt>
            </p>
          </div>
        ) : (
          <div
            className="st-body"
            ref={setBodyEl}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onPointerLeave={() => setPreview(null)}
            onWheel={onWheel}
          >
            <MeasuredMount
              id={STRANDS_ID}
              width={box?.w ?? 0}
              height={box?.h ?? 0}
              label={aria}
              roleDescription="graphic ephemeris"
              layout={layout}
              state={state}
              hitProps={hitProps}
              onKeyDown={onKeyDown}
              motion={motion}
              noon={noon}
              onPaint={(svg, scene) => {
                painted.current = { svg, base: scene }
              }}
              overlay={(scene) => {
                // each pending series holds its area: the ledger the Śani lane (its zones), a strand and the contacts the plot
                const { plot, lane } = scene.regions
                if (!plot || !lane) return null
                return pendingNames.map((n) => <PendingSeries key={n} label={n} box={n === 'ledger' ? lane : plot} />)
              }}
            />
          </div>
        )}
      </InstrumentCard>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------- the note

/**
 * An Unverified key's measures on the note line (IN-strands §8; transits.css `.st-ukeys`): the Badge's word at its
 * 600 10.5 px with its 0.01 em letter-spacing after each letter and its 4 px padding each side (controls.css `.badge`),
 * set 4 px after the key's words, and the keys 12 px apart.
 */
const UKEY = { word: 'Unverified', size: 10.5, track: 0.01, pad: 4, gap: 4, apart: 12 } as const
/** The Badge as drawn: its word with the letter-spacing, and its padding. */
const badgeWidth = (): number => kitMeasure(UKEY.word, UKEY.size, 600) + UKEY.word.length * UKEY.track * UKEY.size + 2 * UKEY.pad
/** The keys' width in a form at the line's text size: each key's words, the Badge after them, the gaps between the keys. */
const keysWidth = (keys: readonly UnverifiedKey[], short: boolean, size: number): number =>
  keys.reduce((a, k, i) => a + (i ? UKEY.apart : 0) + kitMeasure(short ? k.short : k.words, size, 400) + UKEY.gap + badgeWidth(), 0)

/**
 * The body's note line (IN-strands §7, §9; ruling C21 as C42 rules it for the Year): under an unknown time the natal
 * Moon's caption and range, never cut; then what the drawing left out, the first rung of the kit's ladder that fits the
 * room before the Unverified keys (the full words, then the counts, `+N` last: never dropped, C64), the full words its
 * title where a shorter rung stands; at its end the Unverified keys, each Badge beside drawn words of its own (§8, SCOPE
 * C118). The keys never give way to the note: they keep their full words where those and the note's least rung fit the
 * line, else each zone key draws the zone's name alone, a choice the line's width makes, never the series landing. The
 * line is always there (C77), so the plot never moves when a mark is left out or comes back. Where not even `+N` fits,
 * it takes the line's second row (never cut).
 */
function NoteLine({ moon, rungs, keys }: { moon: ReactNode | null; rungs: readonly string[] | null; keys: readonly UnverifiedKey[] }): React.JSX.Element {
  const line = useRef<HTMLParagraphElement>(null)
  const cap = useRef<HTMLSpanElement>(null)
  const keyed = useRef<HTMLSpanElement>(null)
  // a face that arrives re-renders the line, and the widths below are measured again in the new generation
  useKitFonts()
  const [room, setRoom] = useState<{ line: number; w: number; size: number; gap: number } | null>(null)
  // the keys' form: their full words where they and the note's least rung (`+99`) fit the room the caption leaves
  const short = room !== null && keys.length > 0 && keysWidth(keys, false, room.size) + room.gap + kitMeasure('+99', room.size, 400) > room.line
  // the caption comes and goes with the unknown time, and the keys with the settings: the observers then watch the new
  // ones; a change of the keys' form measures their new width
  const captioned = moon !== null
  const hasKeys = keys.length > 0
  useLayoutEffect(() => {
    const el = line.current
    if (!el) return
    const read = (): void => {
      const cs = getComputedStyle(el)
      const gap = parseFloat(cs.columnGap) || 0
      const size = parseFloat(cs.fontSize) || 11
      // the room after the caption: its width, the gap and the separator's (`·` and its margin, the same gap)
      const after = el.clientWidth - (cap.current ? cap.current.getBoundingClientRect().width + 2 * gap + kitMeasure('·', size, 400) : 0)
      // the note's room: that, less the keys and the gap before them
      setRoom({
        line: after,
        w: after - (keyed.current ? keyed.current.getBoundingClientRect().width + gap : 0),
        size,
        gap,
      })
    }
    const ro = new ResizeObserver(read)
    ro.observe(el)
    if (cap.current) ro.observe(cap.current)
    if (keyed.current) ro.observe(keyed.current)
    read()
    return () => ro.disconnect()
  }, [captioned, hasKeys, short])
  // the first rung that fits; where none does, `+N`, on the line's second row
  const rung = rungs === null ? null : rungs[room === null ? rungs.length - 1 : leftOutAt(rungs, room.w, (t) => kitMeasure(t, room.size, 400))]!
  return (
    <p ref={line} className="st-note">
      {moon !== null && (
        <span ref={cap} className="st-mnote">
          {moon}
        </span>
      )}
      {rungs !== null && rung !== null && (
        <span className="st-left" title={rung === rungs[0] ? undefined : rungs[0]}>
          <Txt>{rung}</Txt>
        </span>
      )}
      {hasKeys && (
        <span ref={keyed} className="st-ukeys">
          {keys.map((k) => (
            <span key={k.words} className="st-ukey" title={k.title}>
              {/* the words one flex item, so a space after a tagged IAST run is kept (`Sāṛhe Sātī: degree window`) */}
              <span className="st-ukw">
                <Txt>{short ? k.short : k.words}</Txt>
              </span>
              <Badge kind="unverified">{UKEY.word}</Badge>
            </span>
          ))}
        </span>
      )}
    </p>
  )
}

// ---------------------------------------------------------------------------------------------- Layers

function LayersMenu({ st }: { st: StrandsModel }): React.JSX.Element {
  const { display, mode } = useApp()
  const num = (s: string | number): string => toNumerals(String(s), display.format.numerals)
  // each graha by its short name in the label script (INSTRUMENTS §1.10), its other forms the title (`Guru (Bṛhaspati) ·
  // Jupiter`), as the gocara table and the events table beside write it (IN-strands §7)
  const graha = (g: PlanetId): React.JSX.Element => <Nm title={grahaForms(g, mode)}>{grahaName(g, mode)}</Nm>
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const popId = useId()
  useEffect(() => {
    if (!open) return
    const off = (e: MouseEvent): void => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [open])
  const toggle = (list: readonly PlanetId[], g: PlanetId, on: boolean, max = Infinity): PlanetId[] => (on ? (list.includes(g) || list.length >= max ? [...list] : [...list, g]) : list.filter((x) => x !== g))
  const months = st.months
  // a box that cannot be changed stays in the Tab order, `aria-disabled` and described by its reason, as a key cap that
  // cannot act says why (IN-strands §7)
  type Reason = 'm36' | 'm3' | 'full' | 'moves'
  const reasons: Readonly<Record<Reason, string>> = {
    m36: `Offered at a window of ${num(36)} months or less`,
    m3: `Offered at a window of ${num(3)} months or less`,
    full: `Up to ${num(MAX_PINS)} pins`,
    moves: 'Moves 1′ or more over the birth date: no single longitude to pin',
  }
  const offProps = (why: Reason | null): { 'aria-disabled'?: true; 'aria-describedby'?: string } => (why === null ? {} : { 'aria-disabled': true, 'aria-describedby': `${popId}-${why}` })
  return (
    <span className="st-layers" ref={wrap}>
      <button
        type="button"
        className={`btn small st-layers-b${open ? ' on' : ''}`}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        title="Strands, staff pins and the background"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setOpen(false)
          }
        }}
      >
        Layers
      </button>
      {open && (
        <div
          id={popId}
          className="popover st-layers-p"
          role="group"
          aria-label="Layers"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
              wrap.current?.querySelector<HTMLButtonElement>('.st-layers-b')?.focus()
            }
          }}
        >
          <fieldset>
            <legend>Strands</legend>
            {STRAND_ORDER.map((g) => {
              const why = offered(g, months) ? null : g === 'Ma' || g === 'Su' ? 'm36' : 'm3'
              return (
                <label key={g} className={why === null ? undefined : 'off'} title={why === null ? undefined : reasons[why]}>
                  <input
                    type="checkbox"
                    checked={st.bodies.includes(g)}
                    {...offProps(why)}
                    data-g={g}
                    onChange={(e) => {
                      if (why === null) st.setBodies(toggle(st.bodies, g, e.target.checked))
                    }}
                  />
                  {graha(g)}
                </label>
              )
            })}
          </fieldset>
          <fieldset>
            <legend>Staff pins (up to {num(MAX_PINS)})</legend>
            {PINNABLE.map((g) => {
              const why = !pinnable(st.chart, g) ? 'moves' : st.pins.length >= MAX_PINS && !st.pins.includes(g) ? 'full' : null
              return (
                <label key={g} className={why === null ? undefined : 'off'} title={why === null ? undefined : reasons[why]}>
                  <input
                    type="checkbox"
                    checked={st.pins.includes(g)}
                    {...offProps(why)}
                    data-pin={g}
                    onChange={(e) => {
                      if (why === null) st.setPins(toggle(st.pins, g, e.target.checked, MAX_PINS))
                    }}
                  />
                  <span>natal {graha(g)}</span>
                </label>
              )
            })}
          </fieldset>
          <fieldset>
            <legend>Background</legend>
            <Segmented
              label="Background"
              small
              value={st.background}
              onChange={(v) => st.setBackground(v)}
              options={[
                { value: 'none', label: 'None' },
                {
                  value: 'kakshya',
                  label: <Txt>Kakṣyā</Txt>,
                  title: citedNumerals('The 3°45′ kakṣyā divisions, and the focus graha’s prastāra points at the plot’s left edge (Saturn unless a graha of the seven is selected)', display.format.numerals),
                },
              ]}
            />
          </fieldset>
          {/* why a box is off, in words its checkbox is described by (the title alone reaches neither the keyboard nor a
              screen reader) */}
          {(Object.keys(reasons) as Reason[]).map((r) => (
            <span key={r} id={`${popId}-${r}`} className="visually-hidden">
              {reasons[r]}
            </span>
          ))}
        </div>
      )}
    </span>
  )
}

// ---------------------------------------------------------------------------------------------- the companion's Ledger

/** A Ledger row's key (its event). */
const rowKey = (e: TransitStation | TransitCrossing): string => `${e.body}-${e.kind}-${e.jdUt}`

/**
 * The strands' own ledger in the window, rows that move the instant to their event (R16): one Tab stop, the rows
 * roving with ↑/↓, Home and End (IN-strands §2); a row says the instant it set, as a click on the plot does (§6).
 */
export function StrandsLedger({ st }: { st: StrandsModel }): React.JSX.Element {
  const { display, mode, announce } = useApp()
  const list = useRef<HTMLDivElement>(null)
  const ledger = st.ledger.status === 'done' ? st.ledger.value : null
  const rows = useMemo(() => (ledger ? windowEvents(ledger, st.shown, st.win) : []), [ledger, st.shown, st.win])
  const near = rows.reduce<number | null>((best, e, i) => (best === null || Math.abs(e.jdUt - st.instant) < Math.abs(rows[best]!.jdUt - st.instant) ? i : best), null)
  /** The row a key or a focus left the Tab stop on (its event's key), else the current row. */
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const kept = focusKey === null ? -1 : rows.findIndex((e) => rowKey(e) === focusKey)
  const cur = kept >= 0 ? kept : (near ?? 0)
  // the current row scrolled into the list's view whenever the instant or the rows change (IN-strands §2): the list's
  // own scroll alone, by the least distance (a row already in view stays where it is; the workspace never moves)
  useEffect(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!box || !row) return
    const r = row.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    if (r.top < b.top) box.scrollTop += r.top - b.top
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom
  }, [near, rows])
  if (!ledger) return <p className="t3">{st.ledger.status === 'failed' ? 'The ledger could not be computed.' : pendingText('ledger')}</p>
  if (rows.length === 0) return <p className="t3 st-ledger-none">No station or sign crossing of the shown strands in the window.</p>
  const num = (s: string): string => toNumerals(s, display.format.numerals)
  const date = (jd: number): string => fmtDate(jd, st.zone, display)
  const onKeyDown = (ev: KeyboardEvent<HTMLDivElement>): void => {
    const j = roveKey(ev, cur, rows.length)
    if (j === null) return
    setFocusKey(rowKey(rows[j]!))
    list.current?.querySelectorAll<HTMLButtonElement>('.st-lrow')[j]?.focus()
  }
  return (
    <div ref={list} className="st-ledger" role="list" aria-label="Stations and sign crossings in the window" onKeyDown={onKeyDown}>
      {/* each row a list item holding its button, so a screen reader hears both the list and that the row moves the instant */}
      {rows.map((e, i) => (
        <div key={rowKey(e)} role="listitem" className="st-li">
          <button
            type="button"
            className={`st-lrow${i === near ? ' cur' : ''}`}
            aria-current={i === near ? 'true' : undefined}
            tabIndex={rovingTabIndex(i, cur)}
            data-t={e.jdUt}
            data-body={e.body}
            data-kind={e.kind}
            title={`Move the instant to ${date(e.jdUt)}`}
            onFocus={() => setFocusKey(rowKey(e))}
            onClick={() => {
              // an event outside the transit chart's span moves nothing (C90): said as the kit's status says a refusal
              const t = rowInstant(e.jdUt)
              if (t === null) announce(DATE_RANGE_MESSAGE)
              else if (st.setInstant(t)) announce(num(instantSaid(date(t))))
            }}
          >
            <span className="d num">{num(date(e.jdUt))}</span>
            {/* the charts' short form to the eye, the graha's name in words to a screen reader */}
            <b lang={display.labels.script === 'hi' ? 'sa-Deva' : undefined} aria-hidden="true">
              {pointAbbr(e.body, display)}
            </b>
            <span className="visually-hidden">{` ${pointEnglish(e.body)} `}</span>
            <span>
              {e.kind === 'station' ? (
                `turns ${e.station}`
              ) : (
                <>
                  {/* the sign's name in its own language: Sanskrit in Devanagari or IAST, an English name untagged */}
                  enters <span lang={langOf(mode)}>{signName(e.to, mode)}</span>
                  {/* an entry against the graha's mean direction, as the Traditional events table words it (the ledger's
                      `contrary`: `moving back`, `moving forward` for a node; IN-strands §4) */}
                  {contraryWords(e) && <span className="t3">, {contraryWords(e)}</span>}
                </>
              )}
            </span>
          </button>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------- the view bar's zoom

/** The view bar's `Window − +` (IN-strands §2): its value in words to a screen reader; a press says the new window, as `+`/`−` do. */
export function StrandsZoom({ st }: { st: StrandsModel }): React.JSX.Element {
  const { display, announce } = useApp()
  const m = Math.round(st.months)
  const num = (s: string): string => toNumerals(s, display.format.numerals)
  const single = display.ui.singleKeyShortcuts
  // a cap that cannot act says why, as the key does (IN-strands §2)
  const zoom = (out: boolean): void => zoomStrands(st, out, { date: (jd) => fmtDate(jd, st.zone, display), num }, announce)
  // the keys the caps name work on the caps, as on the plot (aria-keyshortcuts, IN-strands §2)
  const keys: InstrumentKey[] = [
    { keys: ['-'], run: () => zoom(true) },
    { keys: ['+', '='], run: () => zoom(false) },
  ]
  return (
    <span className="st-zoom" role="group" aria-label={num(`Window: ${m} ${m === 1 ? 'month' : 'months'}`)} onKeyDown={(e) => handleInstrumentKey(e, keys, single)}>
      <span className="st-zoom-l" aria-hidden="true">
        Window
      </span>
      <span className="num st-zoom-v" aria-hidden="true">
        {num(`${m} mo`)}
      </span>
      <CapButton side="l" cap="−" label="Zoom out" keys={single ? '-' : undefined} disabled={zoomNext(st.months, true) === null} onClick={() => zoom(true)} />
      <CapButton side="r" cap="+" label="Zoom in" keys={single ? 'Plus' : undefined} disabled={zoomNext(st.months, false) === null} onClick={() => zoom(false)} />
    </span>
  )
}
