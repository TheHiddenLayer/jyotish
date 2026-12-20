/**
 * The Gocara Strands' data and words (INSTRUMENTS T1-03; docs/spec/redesign/IN-strands.md §1, §4–§9): the window and
 * its zoom, the strands the window offers, each strand's series, its events in the window from the ledger (sign entries,
 * stations, retrograde spans), the staff lines, the gutter, the kakṣyā dots, the checks run before anything is drawn, the
 * rule line and the spoken list. Every value is the engine's (D24): the GO4 series, the shipped ledger, GO5's contacts,
 * the chart's aṣṭakavarga and GO6 `houseFrom`; this module orders, clips, counts and words them.
 */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import type { BodySeries, ChartInput, ChartResult, DisplaySettings, PlanetId, SaturnMerged, SaturnPhaseSpan, SaturnRaw, SaturnZone, SevenPlanetId, TransitContact, TransitCrossing, TransitLedger, TransitSeries, TransitStation } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { angleSpoken, shownSign, TRUNCATED } from '../../components/planetFacts'
import { avMarks } from '../../model/ashtakavarga'
import { grahaName } from '../../model/nameForms'
import { pointEnglish, pointName, signName, type LabelMode } from '../../model/names'
import { PHASE_WORDS, ZONES, contraryWords, ordinal, passageHouses, rawsOf } from '../../model/saturnCycle'
import { CALC_SETTING_CATALOGUE } from '../../model/settingsMeta'
import { chartZone, fmtTime, type ZoneTime } from '../../model/time'
import { pointWords, settingWords } from '../kakshya/model'
import { INSTANT_END, INSTANT_MIN, instantInRange } from '../kit/bus'
import { checkNodes, checkSeries, fail, pass, pendingCheck, type CheckResult } from '../kit/checks'
import { dayArc, spokenAngles } from '../kit/format'
import { leftOutText } from '../kit/leftOut'
import { pendingText } from '../kit/pending'
import { scaleText, wrap180, wrap360 } from '../kit/frames'
import { angleSeries, lonSamples, type Series, type SeriesRefusal } from '../kit/series'

/**
 * A graha's other forms, for the title of its short name in the label mode (`Guru`, the Layers' rows and the Transit
 * view's tables): the full name where it carries an alias (`Guru (Bṛhaspati)`), then its English name, each where it
 * differs from the name shown (`Guru (Bṛhaspati) · Jupiter`; none for `Rāhu` in IAST or `Jupiter` in English).
 */
export function grahaForms(p: PlanetId, mode: LabelMode): string | undefined {
  const shown = grahaName(p, mode)
  return [...new Set([pointName(p, mode), pointEnglish(p)])].filter((f) => f !== shown).join(' · ') || undefined
}

/** The registry key and the bus key. */
export const STRANDS_ID = 'strands'
/** A month on the axis and in the zoom steps: a Julian year over twelve. */
export const MONTH = 365.25 / 12
/** The zoom steps, months (T1-03). */
export const ZOOMS = [1, 3, 6, 12, 24, 36, 60, 120] as const
export const DEFAULT_ZOOM = 36
/** The strands in drawing and ↑/↓ order. */
export const STRAND_ORDER: readonly PlanetId[] = ['Sa', 'Ju', 'Ra', 'Ke', 'Ma', 'Su', 'Mo', 'Me', 'Ve']
export const DEFAULT_BODIES: readonly PlanetId[] = ['Sa', 'Ju', 'Ra', 'Ke']
/** The longest window (months) at which a strand is offered (T1-03 Marks). */
export const LIMIT: Readonly<Record<PlanetId, number>> = {
  Sa: Infinity,
  Ju: Infinity,
  Ra: Infinity,
  Ke: Infinity,
  Ma: 36,
  Su: 36,
  Mo: 3,
  Me: 3,
  Ve: 3,
}
/** The natal grahas a staff pin may name (the Moon and the Lagna are always staff lines). */
export const PINNABLE: readonly PlanetId[] = ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
export const MAX_PINS = 3
/** Strands whose BAV chips stand at every entry; another graha's only while selected (IN-strands §4). */
export const CHIP_ALWAYS: readonly PlanetId[] = ['Sa', 'Ju']

export type RefKind = 'candra' | 'lagna' | 'mesa'
export type Background = 'none' | 'kakshya'

export const isNode = (g: PlanetId): boolean => g === 'Ra' || g === 'Ke'

/** A half-open window [start, end) in JD UT. */
export interface Win {
  start: number
  end: number
}

// ---------------------------------------------------------------------------------------------- window and zoom

/**
 * The station or sign crossing `[`/`]` steps to (IN-strands §6): the first of `events` after `from` (`by` 1) or the last
 * before it (−1), inside the span the tab's instant is held to (ruling C90): an event past the span is never stepped to.
 */
export function eventPast<E extends { jdUt: number }>(events: readonly E[], by: 1 | -1, from: number): E | undefined {
  return by > 0 ? events.find((x) => x.jdUt > from + 1e-6 && instantInRange(x.jdUt)) : events.findLast((x) => x.jdUt < from - 1e-6 && instantInRange(x.jdUt))
}

/** Whether a step can go on past the ledger's span that way (IN-strands §6): the ledger stops short of the instant's span's end. */
export function canGoOn(ledger: Pick<TransitLedger, 'start' | 'end'> | null, by: 1 | -1): boolean {
  return ledger !== null && (by > 0 ? ledger.end < INSTANT_END - 1e-6 : ledger.start > INSTANT_MIN + 1e-6)
}

/** Whether `[` (−1) or `]` (1) can act from the instant: an event that way inside the span, or a ledger past this one to ask. */
export function canStep(events: readonly { jdUt: number }[], ledger: Pick<TransitLedger, 'start' | 'end'> | null, by: 1 | -1, instant: number): boolean {
  return eventPast(events, by, instant) !== undefined || canGoOn(ledger, by)
}

/** A Ledger row's press (IN-strands §6): the instant it moves to, or null where its event lies outside the span (C90). */
export const rowInstant = (jd: number): number | null => (instantInRange(jd) ? jd : null)

/** The window's span in months (the zoom step it stands at). */
export const monthsOf = (w: Win): number => (w.end - w.start) / MONTH

/**
 * The tab bus key of a Layers flag (IN-strands §6): a strand's is set where the strand differs from its default (on for
 * Sa, Ju, Ra and Ke, off for the rest), a pin's where the natal graha is pinned. The flags are the tab's, kept while the
 * tab is open, as the card's other states are.
 */
export const layerKey = (kind: 'strand' | 'pin', g: PlanetId): string => `strands.${kind}.${g}`

/** The chosen strands and pins of a tab, from its bus flags (`layerKey`), in STRAND_ORDER and PINNABLE order. */
export function layersOf(open: Readonly<Record<string, boolean>>): {
  bodies: PlanetId[]
  pins: PlanetId[]
} {
  return {
    bodies: STRAND_ORDER.filter((g) => DEFAULT_BODIES.includes(g) !== (open[layerKey('strand', g)] === true)),
    pins: PINNABLE.filter((g) => open[layerKey('pin', g)] === true).slice(0, MAX_PINS),
  }
}

/** Whether the strand of `g` is offered at a window of `months`. */
export const offered = (g: PlanetId, months: number): boolean => months <= LIMIT[g] + 1e-9

/** The strands drawn: the chosen ones the window offers, in STRAND_ORDER. */
export function shownBodies(chosen: readonly PlanetId[], months: number): PlanetId[] {
  return STRAND_ORDER.filter((g) => chosen.includes(g) && offered(g, months))
}

/** The last instant of the transit chart's span (ruling C90): 1 ms before its end, 2399-11-30 23:59:59.999 UT. */
export const INSTANT_LAST = INSTANT_END - 1 / 86_400_000

/**
 * An instant a click or a key sets, held to the transit chart's span [INSTANT_MIN, INSTANT_END) that the tab's instant
 * is held to (ruling C90; IN-strands §6): one past it is that span's first or last instant.
 */
export const clampInstant = (jd: number): number => Math.min(INSTANT_LAST, Math.max(INSTANT_MIN, jd))

/**
 * A window kept inside the ephemeris range so that at least three quarters of it has engine values (the rest is drawn
 * `beyond ephemeris`, IN-strands §4).
 */
export function clampWindow(w: Win): Win {
  const span = w.end - w.start
  const lo = JD_UT_MIN - span / 4
  const hi = JD_UT_MAX + span / 4
  if (w.start < lo) return { start: lo, end: lo + span }
  if (w.end > hi) return { start: hi - span, end: hi }
  return w
}

/**
 * The default window: a year before `now` to two years after it (T1-03 Geometry), from the UT midnight that begins
 * `now`'s day, so the prefetch and a mount later that day ask for the same window.
 */
export function defaultWindow(now: number): Win {
  const day = Math.floor(now - 0.5) + 0.5
  return clampWindow({
    start: day - (DEFAULT_ZOOM / 3) * MONTH,
    end: day + ((2 * DEFAULT_ZOOM) / 3) * MONTH,
  })
}

/** The window at `months`, the instant keeping its place across it (clamped to the window's ends first). */
export function zoomWindow(w: Win, instant: number, months: number): Win {
  const f = Math.min(1, Math.max(0, (instant - w.start) / (w.end - w.start)))
  const span = months * MONTH
  return clampWindow({
    start: instant - f * span,
    end: instant - f * span + span,
  })
}

/** The window again with the instant at one third when the instant has left it (IN-strands §6); else the same window. */
export function followInstant(w: Win, instant: number): Win {
  if (instant >= w.start && instant < w.end) return w
  const span = w.end - w.start
  return clampWindow({
    start: instant - span / 3,
    end: instant - span / 3 + span,
  })
}

/** The tab's instant as the strands last saw it, and whether it was the clock's now (IN-strands §6). */
export interface SeenInstant {
  t: number
  now: boolean
}

/**
 * The window after the tab's instant went from `prev` (null: never seen on the tab) to `next` (IN-strands §6): a new
 * instant outside the window takes it with it (`followInstant`); the same instant seen again (a mount, a view or tab
 * switch back) leaves the window where a pan left it; and the clock's next minute while the instant is now moves it
 * only while the window held the minute before, so a pan that left now outside the window stays.
 */
export function followChange(w: Win, prev: SeenInstant | null, next: SeenInstant): Win {
  if (prev !== null && prev.t === next.t) return w
  if (prev !== null && prev.now && next.now && !(prev.t >= w.start && prev.t < w.end)) return w
  return followInstant(w, next.t)
}

/** The next zoom step in or out from a window's span. */
export function zoomStep(months: number, by: 1 | -1): number {
  const i = ZOOMS.findIndex((z) => z >= months - 1e-6)
  const at = i < 0 ? ZOOMS.length - 1 : i
  const exact = i >= 0 && Math.abs(ZOOMS[i]! - months) < 1e-6
  const next = by > 0 ? (exact ? at + 1 : at) : at - 1
  return ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, next))]!
}

const covers = (a: Win, b: Win): boolean => a.start <= b.start && a.end >= b.end

/**
 * The window a pan out of a first fetched window asks (IN-strands §5): that window with one span more on each side,
 * inside the ephemeris range; null where `held` is not a first window (one visible window `span` wide), so the prefetch
 * can ask it before the pan.
 */
export function panOutWindow(held: Win, span: number): Win | null {
  if (Math.abs(held.end - held.start - span) > 1e-6) return null
  return {
    start: Math.max(JD_UT_MIN, held.start - span),
    end: Math.min(JD_UT_MAX, held.end + span),
  }
}

/**
 * The window the engine is asked for, inside the ephemeris range (IN-strands §5): first the visible one itself (the
 * ledger's 150 ms budget is the default window's); kept while it still covers the visible window; a pan out of a first
 * window its pan-out window (`panOutWindow`), which the prefetch has asked; past that, the visible one and one more on
 * each side, so a pan goes on from the cache.
 */
export function fetchFor(visible: Win, held: Win | null): Win {
  const inRange = {
    start: Math.max(JD_UT_MIN, visible.start),
    end: Math.min(JD_UT_MAX, visible.end),
  }
  if (held === null) return inRange
  if (covers(held, inRange)) return held
  const span = visible.end - visible.start
  const out = panOutWindow(held, span)
  if (out && covers(out, inRange)) return out
  return {
    start: Math.max(JD_UT_MIN, visible.start - span),
    end: Math.min(JD_UT_MAX, visible.end + span),
  }
}

// ---------------------------------------------------------------------------------------------- reference

/** The references a chart offers: no Lagna without a birth time (R-K). */
export function refOrder(chart: Pick<ChartResult, 'unknownTime'>): RefKind[] {
  return chart.unknownTime ? ['candra', 'mesa'] : ['candra', 'lagna', 'mesa']
}

/** The natal Moon as the strands read it: its longitude, or under an unknown time its day range (unwrapped lo ≤ hi). */
export function natalMoon(chart: Pick<ChartResult, 'unknownTime' | 'bodies'>): { kind: 'point'; lon: number } | { kind: 'range'; lo: number; hi: number } {
  const arc = dayArc(chart, 'Mo')
  return arc ? { kind: 'range', lo: arc.lo, hi: arc.hi } : { kind: 'point', lon: chart.bodies.Mo.lon }
}

/** The reference longitude: the natal Moon (its range's middle under an unknown time), the Lagna, or Meṣa 0°. */
export function refLon(chart: Pick<ChartResult, 'unknownTime' | 'bodies' | 'lagna'>, ref: RefKind): number {
  if (ref === 'mesa') return 0
  if (ref === 'lagna') return wrap360(chart.lagna.lon)
  const m = natalMoon(chart)
  return wrap360(m.kind === 'point' ? m.lon : (m.lo + m.hi) / 2)
}

/**
 * The sign the gutter's houses count from (GO6), or null where the birth time leaves it open: the Moon's sign while it
 * holds all day, the Lagna's at a known time, Meṣa.
 */
export function refSign(chart: Pick<ChartResult, 'unknownTime' | 'bodies' | 'lagna'>, ref: RefKind): number | null {
  if (ref === 'mesa') return 0
  if (ref === 'lagna') return chart.unknownTime ? null : chart.lagna.sign
  const signs = chart.unknownTime?.moonSigns
  if (signs && signs.length !== 1) return null
  return signs ? signs[0]!.value : chart.bodies.Mo.sign
}

/** The reference as the rule line and the spoken list name it. */
export function refWords(ref: RefKind, unknown: boolean): string {
  if (ref === 'mesa') return 'Meṣa 0°'
  if (ref === 'lagna') return 'natal Lagna'
  return unknown ? 'natal Candra range' : 'natal Candra'
}

// ---------------------------------------------------------------------------------------------- strands

/** A strand's data in the window: the series, its events from the ledger and its BAV by sign. */
export interface StrandData {
  body: PlanetId
  node: boolean
  series: Series
  /** The instants at which the ledger's own longitude is drawn (R16): sign crossings at their boundary, stations at their λ. */
  exact: readonly { t: number; lon: number }[]
  /** Sign crossings in the window, in time order. */
  entries: readonly TransitCrossing[]
  /** Stations in the window (none for the nodes). */
  stations: readonly TransitStation[]
  /** Retrograde spans [start, end) over the ledger's span (none for the nodes). */
  retro: readonly RetroSpan[]
  /** The graha's BAV by sign, or null (the nodes; or the birth time leaves the BAV open, R-K). */
  bav: readonly number[] | null
  /**
   * The sign the strand stands in at the window's start (at the ledger's, where the window starts before it), from the
   * ledger's state at its start and its sign crossings since: what the spoken list opens the strand's line with.
   */
  start: { t: number; sign: number } | null
}

/** A strand that could not be read: its series refused. */
export interface StrandRefused {
  body: PlanetId
  refusal: SeriesRefusal
  maxErrorDeg: number
}

/** The events of the ledger in the visible window, in time order: stations and sign crossings of the given bodies. */
export function windowEvents(ledger: TransitLedger, bodies: readonly PlanetId[], w: Win): (TransitStation | TransitCrossing)[] {
  return ledger.events.filter((e): e is TransitStation | TransitCrossing => bodies.includes(e.body) && e.jdUt >= w.start && e.jdUt < w.end && (e.kind === 'sign' || (e.kind === 'station' && !isNode(e.body))))
}

/**
 * A retrograde span [start, end): its ends the ledger's stations, or where the ledger's span cuts it (the graha
 * retrograde at the span's start, or still at its end) that span's edge, `openStart` / `openEnd`.
 */
export interface RetroSpan {
  start: number
  end: number
  openStart: boolean
  openEnd: boolean
}

/** A body's retrograde spans over the ledger's span, from its state at the start and its stations (transits §1). */
export function retroSpans(ledger: TransitLedger, body: PlanetId): RetroSpan[] {
  const init = ledger.initial.find((s) => s.body === body)
  let from: number | null = init?.retrograde ? ledger.start : null
  let open = from !== null
  const out: RetroSpan[] = []
  for (const e of ledger.events) {
    if (e.kind !== 'station' || e.body !== body) continue
    if (e.station === 'retrograde') {
      from = e.jdUt
      open = false
    } else if (from !== null) {
      out.push({ start: from, end: e.jdUt, openStart: open, openEnd: false })
      from = null
    }
  }
  if (from !== null) out.push({ start: from, end: ledger.end, openStart: open, openEnd: true })
  return out
}

/**
 * Each shown strand's data, or its refusal (fail closed): the GO4 series by Hermite (kit/series), the ledger's events in
 * the window, and the BAV row (null for the nodes and while the birth time leaves the aṣṭakavarga open).
 */
export function strandData(chart: ChartResult, ledger: TransitLedger, series: TransitSeries, body: PlanetId, w: Win): StrandData | StrandRefused {
  const bs = series.series.find((s) => s.body === body)
  if (!bs)
    return {
      body,
      refusal: { kind: 'shape', detail: `no series for ${body}` },
      maxErrorDeg: Number.NaN,
    }
  const r = angleSeries(bs.patches.map(lonSamples), bs.maxErrorDeg)
  if (!r.ok) return { body, refusal: r.refusal, maxErrorDeg: bs.maxErrorDeg }
  const node = isNode(body)
  const entries = ledger.events.filter((e): e is TransitCrossing => e.kind === 'sign' && e.body === body && e.jdUt >= w.start && e.jdUt < w.end)
  const stations = node ? [] : ledger.events.filter((e): e is TransitStation => e.kind === 'station' && e.body === body && e.jdUt >= w.start && e.jdUt < w.end)
  const exact = [
    ...entries.map((e) => ({
      t: e.jdUt,
      lon: wrap360(30 * (e.motion === 'direct' ? e.to : e.from)),
    })),
    ...stations.map((e) => ({ t: e.jdUt, lon: e.lon })),
  ].sort((a, b) => a.t - b.t)
  // under an unknown time every sign's BAV takes the Lagna's point at some hours and not at others (T1-05's rule, R-K):
  // one width, no chips, until AV5 gives the day's ranges
  const seven = (SEVEN_PLANET_IDS as readonly PlanetId[]).includes(body)
  const bav = !seven || chart.unknownTime ? null : chart.ashtakavarga.bav[body as SevenPlanetId]
  return {
    body,
    node,
    series: r.series,
    exact,
    entries,
    stations,
    retro: node ? [] : retroSpans(ledger, body),
    bav,
    start: signAt(ledger, body, w.start),
  }
}

/**
 * The sign a body stands in at `t` (at the ledger's start where `t` is before it), from the ledger's state at its start
 * and its sign crossings before `t` (transits §1: `initial`, then the `sign` events); null where the ledger holds no state
 * for the body.
 */
export function signAt(ledger: Pick<TransitLedger, 'start' | 'initial' | 'events'>, body: PlanetId, t: number): { t: number; sign: number } | null {
  const init = ledger.initial.find((x) => x.body === body)
  if (!init) return null
  const at = Math.max(t, ledger.start)
  let sign: number = init.sign
  for (const e of ledger.events) {
    if (e.jdUt >= at) break
    if (e.kind === 'sign' && e.body === body) sign = e.to
  }
  return { t: at, sign }
}

export const isRefused = (s: StrandData | StrandRefused): s is StrandRefused => 'refusal' in s

/** The width class of a BAV value (T1-03: under 4, 4, over 4); `w0` one width under an unknown time. */
export function widthClass(bav: number | null): 'w0' | 'w1' | 'w2' | 'w3' {
  if (bav === null) return 'w0'
  return bav < 4 ? 'w1' : bav === 4 ? 'w2' : 'w3'
}

/** The stroke width of each class (px). */
export const WIDTH_PX = { w0: 1.75, w1: 1.25, w2: 2.25, w3: 3.5 } as const

// ---------------------------------------------------------------------------------------------- checks

/** The checks' labels (IN-strands §8), drawn alike while they pend and once they have run (ruling C76). */
const NODES_LABEL = 'Ke = Ra + 180°'
const NODES_SAID = 'Ketu = Rāhu + 180 degrees'
const SERIES_LABEL = 'series within 0.01°'
const STATIONS_LABEL = 'stations = ledger'

/**
 * The checks run before anything is drawn (IN-strands §8): Ke = Ra + 180° at every common sample instant of the two
 * node series (while both node strands are shown), each strand's series accepted (kit `checkSeries`), and every ledger
 * station of a shown strand in the window inside that strand's series span. Each stands from the first paint: pending
 * (the kit's `pendingCheck`, its final label, heard `computing`; ruling C76) until the series it reads have landed, the
 * node check the two node strands', the other two every shown strand's (`strands` holds the landed ones, drawn or
 * refused) and the ledger.
 */
export function strandChecks(o: { shown: readonly PlanetId[]; strands: readonly (StrandData | StrandRefused)[]; series: readonly BodySeries[]; ledger: TransitLedger | null; w: Win }): CheckResult[] {
  const { strands, series, ledger, w } = o
  const out: CheckResult[] = []
  const ra = series.find((s) => s.body === 'Ra')
  const ke = series.find((s) => s.body === 'Ke')
  const landed = o.shown.every((b) => strands.some((s) => s.body === b))
  if (o.shown.includes('Ra') && o.shown.includes('Ke') && !(ra && ke)) out.push(pendingCheck('Nodes', NODES_LABEL, NODES_SAID))
  else if (ra && ke) {
    let worst = { rahu: 0, ketu: 180, off: -1 }
    for (const p of ra.patches)
      for (let j = 0; j < p.n; j++) {
        const t = p.t0 + j * p.stepDays
        const q = ke.patches.find((k) => t >= k.t0 - 1e-9 && t <= k.t0 + (k.n - 1) * k.stepDays + 1e-9)
        if (!q) continue
        const i = Math.round((t - q.t0) / q.stepDays)
        if (Math.abs(q.t0 + i * q.stepDays - t) > 1e-9) continue
        const off = Math.abs(wrap180(q.lon[i]! - p.lon[j]! - 180))
        if (off > worst.off) worst = { rahu: p.lon[j]!, ketu: q.lon[i]!, off }
      }
    out.push(checkNodes(worst.rahu, worst.ketu))
  }
  const refused = strands.filter(isRefused)
  if (refused.length) for (const r of refused) out.push(checkSeries(`${r.body} series`, r.refusal, r.maxErrorDeg))
  else out.push(landed ? pass('Series', SERIES_LABEL) : pendingCheck('Series', SERIES_LABEL))
  if (!ledger || !landed) out.push(pendingCheck('Stations', STATIONS_LABEL))
  else {
    const missing: string[] = []
    let n = 0
    for (const s of strands) {
      if (isRefused(s)) continue
      for (const st of ledger.events)
        if (st.kind === 'station' && st.body === s.body && !s.node && st.jdUt >= w.start && st.jdUt < w.end) {
          n++
          if (s.series.at(st.jdUt) === null) missing.push(`${st.body} ${st.station} at JD ${st.jdUt}`)
        }
    }
    out.push(missing.length === 0 ? pass('Stations', STATIONS_LABEL) : fail('Stations', STATIONS_LABEL, `${missing.length} of ${n} ledger stations lie outside the series window (${missing.slice(0, 3).join('; ')})`))
  }
  return out
}

// ---------------------------------------------------------------------------------------------- staff, gutter, dots

/** A staff line: a natal point the strands are read against (the Moon, the Lagna, a pin). */
export type Staff = { id: PlanetId | 'As'; kind: 'moon' | 'lagna' | 'pin'; lon: number } | { id: 'Mo'; kind: 'moonRange'; lo: number; hi: number }

/** Whether a natal graha can be pinned: one longitude all day (R-K: one that moves 1′ or more cannot). */
export const pinnable = (chart: Pick<ChartResult, 'unknownTime'>, g: PlanetId): boolean => dayArc(chart, g) === null

/** The staff lines: the natal Moon (its day range under an unknown time), the Lagna at a known time, then the pins. */
export function staffLines(chart: Pick<ChartResult, 'unknownTime' | 'bodies' | 'lagna'>, pins: readonly PlanetId[]): Staff[] {
  const m = natalMoon(chart)
  const out: Staff[] = [m.kind === 'point' ? { id: 'Mo', kind: 'moon', lon: wrap360(m.lon) } : { id: 'Mo', kind: 'moonRange', lo: m.lo, hi: m.hi }]
  if (!chart.unknownTime) out.push({ id: 'As', kind: 'lagna', lon: wrap360(chart.lagna.lon) })
  for (const g of pins.slice(0, MAX_PINS)) if (pinnable(chart, g)) out.push({ id: g, kind: 'pin', lon: wrap360(chart.bodies[g].lon) })
  return out
}

/** The natal points GO5 is asked to meet: the staff lines' (the Moon's range is one point to GO5, which returns both edges). */
export const contactPoints = (staff: readonly Staff[]): (PlanetId | 'As')[] => [...new Set(staff.map((s) => s.id))]

/** One sign's gutter row: its house from the reference sign (GO6) and its SAV, each null where it is not shown. */
export interface GutterRow {
  sign: number
  house: number | null
  sav: number | null
}

export function gutterRows(chart: ChartResult, ref: RefKind): GutterRow[] {
  const rs = refSign(chart, ref)
  // no SAV under an unknown time (T1-05's rule, R-K: every sign's SAV takes the Lagna's point at some hours)
  const unknown = !!chart.unknownTime
  return Array.from({ length: 12 }, (_, s) => ({
    sign: s,
    house: rs === null ? null : houseFrom(s, rs),
    sav: unknown ? null : chart.ashtakavarga.sav[s]!,
  }))
}

/** A kakṣyā dot of the focused graha: its sign, its kakṣyā (0–7) and whether it holds (`on`) or is open (R-K). */
export interface KxDot {
  sign: number
  k: number
  state: 'on' | 'open'
}

/**
 * The focus graha's kakṣyā dots (IN-strands §4; S14-A2): prastāra bindu 1, or open where the engine lists that cell
 * (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9; every cell where it flags the whole record). A cell fixed for the
 * whole day is drawn as known though its contributor is listed (W8).
 */
export function kakshyaDots(chart: ChartResult, focus: SevenPlanetId): KxDot[] {
  const vm = avMarks(chart)
  const out: KxDot[] = []
  for (let s = 0; s < 12; s++)
    for (let k = 0; k < 8; k++) {
      const c = KAKSHYA_ORDER[k]!
      if (vm.whole || vm.prastaraCell(focus, c, s)) out.push({ sign: s, k, state: 'open' })
      else if (chart.ashtakavarga.prastara[focus][c][s] === 1) out.push({ sign: s, k, state: 'on' })
    }
  return out
}

/** The kakṣyā dots in the layout's input: the focus graha whose prastāra they show, and the dots. */
export interface KxField {
  focus: SevenPlanetId
  dots: readonly KxDot[]
}

/** A kakṣyā dot's title (IN-strands §4): `Moon's kakṣyā of Karka, Saturn's prastāra: may hold a point`. */
export function kxDotTitle(dot: KxDot, focus: SevenPlanetId, words: Pick<Words, 'graha' | 'sign'>): string {
  const lord = KAKSHYA_ORDER[dot.k]!
  return `${words.graha(lord)}’s kakṣyā of ${words.sign(dot.sign)}, ${words.graha(focus)}’s prastāra: ${pointWords(dot.state === 'open' ? null : 1)}`
}

/** The gutter key's title over the dot column (IN-strands §4): whose prastāra the dots show, and why that graha. */
export const kxKeyTitle = (focus: SevenPlanetId, words: Pick<Words, 'graha'>): string => `Kakṣyā dots at the plot’s left edge: ${words.graha(focus)}’s prastāra (the selected graha of the seven, else ${words.graha('Sa')})`

/** The kakṣyā dots in the spoken list (IN-strands §4): `Kakṣyā dots: Saturn's prastāra, 30 points, 3 may hold a point.` */
export function kxSaid(f: KxField, words: Pick<Words, 'graha' | 'num'>): string {
  const on = f.dots.filter((d) => d.state === 'on').length
  const open = f.dots.length - on
  return `Kakṣyā dots: ${words.graha(f.focus)}’s prastāra, ${words.num(String(on))} ${on === 1 ? 'point' : 'points'}${open ? `, ${words.num(String(open))} may hold a point` : ''}.`
}

/** The focus graha of the kakṣyā dots: the selected graha if one of the seven, else Śani. */
export function kxFocus(selected: PlanetId | null): SevenPlanetId {
  return selected !== null && (SEVEN_PLANET_IDS as readonly PlanetId[]).includes(selected) ? (selected as SevenPlanetId) : 'Sa'
}

// ---------------------------------------------------------------------------------------------- contacts

/** GO5's contacts in the window for the shown strands. */
export function windowContacts(contacts: readonly TransitContact[], bodies: readonly PlanetId[], w: Win): TransitContact[] {
  return contacts.filter((c) => bodies.includes(c.body) && c.jdUt >= w.start && c.jdUt < w.end)
}

// ---------------------------------------------------------------------------------------------- words

/** The formatters the words take (the host's display settings): dates on the transit place's clock, names in English. */
export interface Words {
  date: (jd: number) => string
  graha: (g: PlanetId | 'As') => string
  sign: (s: number) => string
  num: (s: string) => string
  /** The natal Moon's range in figures (`Cn 16°28′ to Cn 28°23′`), under an unknown time. */
  moonRange: string | null
  /** The natal Moon's day range, its ends and their figures, under an unknown time (the contacts' edges, §9). */
  moonEdges: MoonEdges | null
  /**
   * The `i`-th Moon sign of an unknown-time date (`unknownTime.moonSigns`) with its birth instants: `Siṃha (born after
   * 03:14:27)` (`moonSignWhen`; §9).
   */
  moonSign: (i: number) => string
}

/**
 * When a birth on the date puts the Moon in the date's `i`-th Moon sign (IN-strands §9), each change by its second as the
 * view writes every instant (`clock`, seconds truncated): the sign before a change `born before <t>`, the sign after it
 * `born after <t>`, so the change's own second is named by both and claimed by neither (review 1 of wave 5: `born from
 * 03:14` put the 26 s before the change at 03:14:27 under the later sign).
 */
export function moonSignWhen(alts: readonly { start: number; end: number }[], i: number, clock: (jd: number) => string): string {
  const a = alts[i]!
  if (i === 0) return `born before ${clock(a.end)}`
  const after = `born after ${clock(a.start)}`
  return i === alts.length - 1 ? after : `${after} and before ${clock(a.end)}`
}

/**
 * The clock a Moon sign's condition names its change on (IN-strands §9): the chart's own birth clock (`chartZone`: the
 * zone's clock, the birthplace's LMT or the fixed offset), the clock the birth time is entered on and the unknown-time
 * birth date is defined on, to the second. The lane's conditions and the gocara rows read it (review 1 of the close-out
 * wave: read on the place's IANA zone, Chennai 1850-03-01 named the change at 20:48:14 LMT `21:20:35`).
 */
export function birthClock(chart: { input: ChartInput; time: ZoneTime }, display: DisplaySettings): (jd: number) => string {
  const zone = chartZone(chart.input, chart.time)
  return (jd) => fmtTime(jd, zone, display, true)
}

/**
 * The lane's words for the `i`-th Moon sign of an unknown-time date (`Words.moonSign`; IN-strands §9): the sign in the
 * sentence's `mode` and its condition on the chart's own birth clock (`birthClock`), `Siṃha (born after 03:14:27)`.
 * StrandsCard's titles, spoken list and Copy as text read it.
 */
export function moonSignWords(chart: Pick<ChartResult, 'input' | 'time' | 'unknownTime'>, display: DisplaySettings, mode: LabelMode): (i: number) => string {
  const ms = chart.unknownTime?.moonSigns ?? []
  const born = birthClock(chart, display)
  return (i) => `${signName(ms[i]!.value, mode)} (${moonSignWhen(ms, i, born)})`
}

/** The natal Moon's day range (`unknownTime.arcs.Mo`, unwrapped lo ≤ hi) and its ends as written (`Cn 16°28′`). */
export interface MoonEdges {
  lo: number
  hi: number
  loText: string
  hiText: string
}

/**
 * The Moon's range edges as the spoken list says them (IN-strands §9; DESIGN §6: never °′″), each as the kit's
 * `lonSpoken` says an end of the range (`Cancer 16 degrees 28 minutes`; the sign in the sentence's `mode`).
 */
export function edgesSaid(e: MoonEdges, mode: LabelMode): MoonEdges {
  const end = (lon: number): string => {
    const x = wrap360(lon)
    return `${signName(shownSign(x, TRUNCATED), mode)} ${angleSpoken(x, TRUNCATED, { unit: 'dm', kind: 'inSign' })}`
  }
  return { ...e, loText: end(e.lo), hiText: end(e.hi) }
}

/** The caption of the unknown-time Moon (IN-strands §9). */
export const MOON_RANGE_CAPTION = 'natal Moon varies within the birth date'

/**
 * The width rule's words: the split at 4, or under an unknown time one width, the BAV varying with the birth time as the
 * companion's Varies marks say (IN-strands §8, §9; the aṣṭakavarga stands, its counts are what the birth time moves).
 */
const widthWords = (unknown: boolean): string => (unknown ? 'one strand width (BAV varies with the birth time)' : 'BAV width split at 4')

/** The width convention in its short words: the short statement, and the words its Unverified key draws (§8). */
export const SPLIT_SHORT = 'BAV split at 4'

/**
 * The rule line's statement (IN-strands §8): `Longitude ↑ · centred on natal Candra · 1 px = 0.70° · …`; the scale is
 * the painted plot's (k px per degree), left out until the plot has a size.
 */
export function ruleWhat(ref: RefKind, unknown: boolean, k: number | null): string {
  return [`Longitude ↑`, `centred on ${refWords(ref, unknown)}`, ...(k !== null ? [scaleText(1 / k)] : []), widthWords(unknown)].join(' · ')
}
/**
 * The statement's short forms, which the fit ladder keeps where the line is short of room (§8; the kit's `whatShort`,
 * widest first): at a known time the width convention, the split at 4, never the aṣṭakavarga itself; under an unknown
 * time, which has no split, the statement without its scale (the axis prints the scale), then `one width: BAV varies`.
 */
export const ruleShort = (ref: RefKind, unknown: boolean): string | readonly string[] => (unknown ? [ruleWhat(ref, true, null), 'one width: BAV varies'] : SPLIT_SHORT)
export const RULE_SOURCE = 'Phaladīpikā 26 (gocara)'

/** A rule-line tag (the kit's `RuleTag`, ui/RuleLine.tsx, in this module's own words: the model stays free of JSX). */
export interface StRuleTag {
  text: string
  short?: string
  kind: 'variant'
  title?: string
}

/** Kaṇṭaka counted from the Lagna, in the words the rule line's tag and the note line's key draw (§8). */
const KANTAKA_LAGNA = 'Kaṇṭaka: from Lagna'

/**
 * The rule line's one tag (IN-strands §8): the settings in force in the Settings catalogue's words, the node type, the
 * Sāṛhe Sātī basis and Kaṇṭaka from the Lagna where it is counted so, as one tag at every width (`settings` in the
 * ladder's short form, each Settings item in its title), so the ladder moves them as one: a card draws all of them or
 * none, never the nodes alone (review 2 of wave 5). The line passes no Unverified tag (SCOPE C118): the tag's title says
 * which choice is unverified, and each Badge stands beside drawn words of its own on the body's note line
 * (`unverifiedKeys`). The spaces inside the tag are no-break (the kit sets a tag's runs as flex items, which drop a plain
 * space at a run's end).
 */
export function ruleTags(settings: Pick<ChartResult['settings'], 'core' | 'transits'>): StRuleTag[] {
  const nodes = settings.core.nodes.type
  const basis = settings.transits.sadeSati.basis
  const n = settingWords(CALC_SETTING_CATALOGUE, 'core.nodes.type', nodes)
  const b = settingWords(CALC_SETTING_CATALOGUE, 'transits.sadeSati.basis', basis)
  const k = settingWords(CALC_SETTING_CATALOGUE, 'transits.kantaka.reference', settings.transits.kantaka.reference)
  // the settings in force, their words, the Settings item that sets each, and whether the engine raises it as unverified
  const plain = [
    { text: `nodes: ${(n?.value ?? nodes).toLowerCase()}`, item: n ? `${n.item}: ${n.value}` : null, unverified: false },
    { text: `Sāṛhe Sātī: ${(b?.value ?? basis).toLowerCase()}`, item: b ? `${b.item}: ${b.value}` : null, unverified: basis === 'degreeWindow' },
    ...(settings.transits.kantaka.reference === 'lagna' ? [{ text: KANTAKA_LAGNA, item: k ? `${k.item}: ${k.value}` : null, unverified: true }] : []),
  ]
  return [
    {
      text: plain.map((v) => v.text).join(' · ').replace(/ /g, '\u00a0'),
      short: 'settings',
      kind: 'variant',
      title: `Settings in force. ${plain.map((v) => `${v.item ?? v.text}${v.unverified ? ', unverified' : ''}.`).join(' ')}`,
    },
  ]
}

/** An Unverified key of the body's note line (IN-strands §8; SCOPE C118): the shared Badge beside drawn words of its own. */
export interface UnverifiedKey {
  /** The words the Badge stands beside. */
  words: string
  /** Its words where the note line is short: a zone key's zone name alone (the split's words are already its shortest). */
  short: string
  /** The whole account: the key's title, and its line in the spoken list and Copy as text. */
  title: string
}

/**
 * The note line's Unverified keys (IN-strands §8; SCOPE C118): the split at 4 at a known time (under an unknown time the
 * strands keep one width), the degree-window Sāṛhe Sātī and Kaṇṭaka from the Lagna under those settings, each where the
 * lane draws its zone from the setting: not where the birth time leaves the zone undetermined (`zonesOpen`: the Moon's
 * day arc moves the degree window, the Lagna varies), since no figure shown then rests on it.
 */
export function unverifiedKeys(settings: Pick<ChartResult['settings'], 'transits'>, chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>): UnverifiedKey[] {
  const b = settingWords(CALC_SETTING_CATALOGUE, 'transits.sadeSati.basis', 'degreeWindow')
  const k = settingWords(CALC_SETTING_CATALOGUE, 'transits.kantaka.reference', 'lagna')
  const unv = (what: string, why: string): string => `Unverified: ${what}; ${why}.`
  return [
    ...(chart.unknownTime
      ? []
      : [
          {
            words: SPLIT_SHORT,
            short: SPLIT_SHORT,
            title: 'A convention, unverified: the strand widths split the BAV at 4 of 8 bindus (thin under 4, medium at 4, wide over 4), this instrument’s reading; no classical source located.',
          },
        ]),
    ...(settings.transits.sadeSati.basis === 'degreeWindow' && dayArc(chart, 'Mo') === null
      ? [
          {
            words: 'Sāṛhe Sātī: degree window',
            short: zoneWords('sadeSati'),
            title: unv(`Sāṛhe Sātī by degree window (natal Moon ± 45°)${b ? ` (${b.item}: ${b.value})` : ''}`, 'no classical source located, and its three phases are an app convention'),
          },
        ]
      : []),
    ...(settings.transits.kantaka.reference === 'lagna' && chart.indeterminate?.includes('lagna') !== true
      ? [
          {
            words: KANTAKA_LAGNA,
            short: zoneWords('kantaka'),
            title: unv(`Kaṇṭaka Śani counted from the Lagna${k ? ` (${k.item}: ${k.value})` : ''}`, 'secondary sources only'),
          },
        ]
      : []),
  ]
}

/**
 * The rule line and the note line's Unverified keys as the card draws them (INSTRUMENTS §1.10, SCOPE C23): the
 * statement and its short forms, the checks' labels and words, and the keys' words and titles, each figure in the
 * display's numerals and each citation as printed (`cite`, the shared `citedNumerals`). The spoken list takes the
 * model's own words, so that it says their angles in words first (`spokenLines`).
 */
export function ruleShown(
  o: { ref: RefKind; unknown: boolean; k: number | null; checks: readonly CheckResult[]; keys: readonly UnverifiedKey[] },
  cite: (s: string) => string,
): { what: string; whatShort: string | readonly string[]; checks: CheckResult[]; keys: UnverifiedKey[] } {
  const short = ruleShort(o.ref, o.unknown)
  return {
    what: cite(ruleWhat(o.ref, o.unknown, o.k)),
    whatShort: typeof short === 'string' ? cite(short) : short.map(cite),
    checks: o.checks.map((c) => ({ ...c, label: cite(c.label), text: cite(c.text) })),
    keys: o.keys.map((k) => ({ words: cite(k.words), short: cite(k.short), title: cite(k.title) })),
  }
}

/** A zone of the Śani lane (the ledger's keys). */
export type LaneZone = 'sadeSati' | 'ashtama' | 'kantaka'
/** A zone's name in the sentences (titles, the spoken list): the Saturn panel's own Latin form (`Sāṛhe Sātī`, SCOPE C79). */
export const zoneWords = (z: LaneZone): string => ZONES.find((x) => x.key === z)!.iast
export const LANE_ZONES: readonly LaneZone[] = ['sadeSati', 'ashtama', 'kantaka']

/** One Moon sign's count of an open zone (transits §4.6): its place in `unknownTime.moonSigns` and its passages. */
export interface ZoneBySign {
  /** Its place in `unknownTime.moonSigns` (and in `saturnByMoonSign`), for its condition's words (`Words.moonSign`). */
  i: number
  /** The lane's zones as counted from this sign: the working chart's, with this sign's count of the open zone. */
  saturn: LaneSaturn
  /** The open zone's passages under this sign that meet the window. */
  merged: SaturnMerged[]
}

/** A zone the birth time leaves open, and why (IN-strands §9). */
export interface ZoneOpen {
  zone: LaneZone | 'dhaiya'
  why: string
  /** A lane zone counted from the Moon's sign: its passages under each Moon sign of the date, in their order. */
  bySign?: ZoneBySign[]
}

/**
 * Śani's zones the unknown birth time leaves undetermined in the window `w` (IN-strands §9; R-K), by the engine's facts:
 * the Moon-counted zones where `bodies.Mo.sign` varies, Sāṛhe Sātī under the degree window where the Moon has a day arc,
 * Kaṇṭaka from the Lagna where `lagna` varies. None at a known time. A Moon-counted zone that no Moon sign of the date
 * gives in the window (`saturnByMoonSign`, transits §4.6, and the working chart's own count) holds under no birth time
 * and is not open; a lane zone some sign gives carries each sign's passages (`bySign`).
 */
export function zonesOpen(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>, ledger: Pick<TransitLedger, 'saturn' | 'saturnByMoonSign'>, w: Win): ZoneOpen[] {
  if (!chart.unknownTime) return []
  const { saturn } = ledger
  const varies = (key: string): boolean => chart.indeterminate?.includes(key) === true
  const sign = varies('bodies.Mo.sign')
  const MOON = 'the natal Moon’s sign changes within the birth date'
  const meets = (z: SaturnZone): SaturnMerged[] => z.merged.filter((m) => m.end > w.start && m.start < w.end)
  // a Moon-counted zone by each Moon sign's count (none where the ledger gives no count per sign: the zone stays open)
  const byMoon = (zone: LaneZone | 'dhaiya'): ZoneOpen | null => {
    const per = ledger.saturnByMoonSign.map((e) => e[zone])
    if (!per.length || !per.every((z): z is SaturnZone => z !== null)) return { zone, why: MOON }
    if (meets(saturn[zone]).length === 0 && per.every((z) => meets(z).length === 0)) return null
    if (zone === 'dhaiya') return { zone, why: MOON }
    const own = (z: SaturnZone): LaneSaturn => ({
      sadeSati: zone === 'sadeSati' ? { ...z, basis: saturn.sadeSati.basis } : saturn.sadeSati,
      ashtama: zone === 'ashtama' ? z : saturn.ashtama,
      kantaka: zone === 'kantaka' ? z : saturn.kantaka,
    })
    return { zone, why: MOON, bySign: per.map((z, i) => ({ i, saturn: own(z), merged: meets(z) })) }
  }
  const out: ZoneOpen[] = []
  const add = (o: ZoneOpen | null): void => {
    if (o) out.push(o)
  }
  if (saturn.sadeSati.basis === 'degreeWindow' && dayArc(chart, 'Mo') !== null)
    out.push({
      zone: 'sadeSati',
      why: 'its degree window moves with the natal Moon within the birth date',
    })
  else if (sign) add(byMoon('sadeSati'))
  if (sign) add(byMoon('ashtama'))
  if (saturn.kantaka.reference === 'lagna') {
    if (varies('lagna')) out.push({ zone: 'kantaka', why: 'it is counted from the Lagna, which the birth time decides' })
  } else if (sign) add(byMoon('kantaka'))
  if (sign) add(byMoon('dhaiya'))
  return out
}

/**
 * An open zone's passages under each Moon sign, each after its condition (IN-strands §9): `If the natal Moon is in Siṃha
 * (born after 03:14:27): Aṣṭama passage from <date> to <date> (8th from the Moon).`, a sign with none `… : no Aṣṭama in
 * the window.`; one sentence a passage, worded as at a known time (`zonePassage`).
 */
export function bySignLines(o: ZoneOpen & { zone: LaneZone }, moonSign: (i: number) => string, date: (jd: number) => string): string[] {
  return (o.bySign ?? []).flatMap((e) => {
    const cond = `If the natal Moon is in ${moonSign(e.i)}`
    return e.merged.length ? e.merged.map((m) => `${cond}: ${zonePassage(o.zone, m, e.saturn, date)}.`) : [`${cond}: no ${zoneWords(o.zone)} in the window.`]
  })
}

/** A merged passage in words (IN-strands §4): `Kaṇṭaka passage from <date> to <date>`, a cut end `or earlier` / `or later`. */
export function passageWords(zone: string, m: Pick<SaturnMerged, 'start' | 'end' | 'openStart' | 'openEnd'>, date: (jd: number) => string): string {
  return `${zone} passage from ${date(m.start)}${m.openStart ? ' or earlier' : ''} to ${date(m.end)}${m.openEnd ? ' or later' : ''}`
}

/** Śani's zones as the lane reads them: each zone's passages with their raw intervals, and what Kaṇṭaka is counted from. */
export type LaneSaturn = Pick<TransitLedger['saturn'], LaneZone>

/** What a zone's houses are counted from: the Moon, or the Lagna for Kaṇṭaka where the settings count it so. */
const zoneFrom = (z: LaneZone, saturn: LaneSaturn): string => (z === 'kantaka' && saturn.kantaka.reference === 'lagna' ? 'Lagna' : 'Moon')

/** A Sāṛhe Sātī phase's house (`1st from the Moon`) from its raw intervals in the passage; null under the degree window. */
function phaseHouse(ph: SaturnPhaseSpan, m: Pick<SaturnMerged, 'start' | 'end'>, saturn: LaneSaturn): string | null {
  const h = rawsOf(m, saturn.sadeSati.raw).find((r) => r.phase === ph.phase && r.house !== null)?.house
  return h === undefined || h === null ? null : `${ordinal(h)} from the Moon`
}

/**
 * A stretch of a passage where Śani stands apart from what the stretch's words say (transits §4.2–§4.3: the merged
 * span bridges his retrograde exits, the phases are partitioned by first entry, and the raw list says where he is): out
 * of the zone (`raw` null: a gap between two raw intervals), or in a raw interval of another phase.
 */
export interface Away {
  start: number
  end: number
  raw: SaturnRaw | null
}

/**
 * The aways in [from, to) of a passage's raw intervals (IN-strands §4): each gap between them, and, for a Sāṛhe Sātī phase
 * (`phase`), each raw interval of another phase (a retrograde return into the house before). In time order.
 */
export function awaysIn(raws: readonly SaturnRaw[], from: number, to: number, phase: number | null): Away[] {
  const out: Away[] = []
  let at = from
  for (const r of [...raws].sort((a, b) => a.start - b.start)) {
    if (r.end <= from || r.start >= to) continue
    const a = Math.max(r.start, from)
    const b = Math.min(r.end, to)
    if (a > at) out.push({ start: at, end: a, raw: null })
    if (phase !== null && r.phase !== phase) out.push({ start: a, end: b, raw: r })
    at = Math.max(at, b)
  }
  if (to > at) out.push({ start: at, end: to, raw: null })
  return out
}

/**
 * The aways in words (IN-strands §4), grouped by where Śani is, in time order: `out of it from <date> to <date> and from
 * <date> to <date>`, `in the 1st from <date> to <date>` (`in phase 2` under the degree window, which has no house).
 */
export function awayWords(aways: readonly Away[], date: (jd: number) => string): string {
  const groups = new Map<string, Away[]>()
  for (const a of aways) {
    const where = a.raw === null ? 'out of it' : a.raw.house !== null ? `in the ${ordinal(a.raw.house)}` : `in phase ${a.raw.phase}`
    groups.set(where, [...(groups.get(where) ?? []), a])
  }
  return [...groups].map(([where, xs]) => `${where} ${xs.map((a) => `from ${date(a.start)} to ${date(a.end)}`).join(' and ')}`).join('; ')
}

/**
 * A Sāṛhe Sātī phase in words (IN-strands §4): `Sāṛhe Sātī phase 2, peak (1st from the Moon), from <date> to <date>`, an
 * end the passage's search cuts `or earlier` / `or later`, and where Śani stands apart from it inside it, by the raw
 * intervals (`(2nd from the Moon; in the 1st from <date> to <date>)`: his retrograde return into the peak's sign inside
 * the setting phase); the tick that starts it says `from <date>` alone (`to` false).
 */
export function phaseWords(ph: SaturnPhaseSpan, m: SaturnMerged, saturn: LaneSaturn, date: (jd: number) => string, to = true): string {
  const house = phaseHouse(ph, m, saturn)
  const from = `${date(ph.start)}${ph.start === m.start && m.openStart ? ' or earlier' : ''}`
  const away = to ? awayWords(awaysIn(rawsOf(m, saturn.sadeSati.raw), ph.start, ph.end, ph.phase), date) : ''
  const where = [house, away].filter((x) => x !== null && x !== '').join('; ')
  return `${zoneWords('sadeSati')} phase ${ph.phase}, ${PHASE_WORDS[ph.phase]}${where ? ` (${where})` : ''}, from ${from}${to ? ` to ${date(ph.end)}${ph.end === m.end && m.openEnd ? ' or later' : ''}` : ''}`
}

/** A Sāṛhe Sātī phase by its number, with its house where the basis has one: `… phase 2, peak (1st from the Moon)`. */
const phaseHead = (phase: 1 | 2 | 3, house: string | null): string => `${zoneWords('sadeSati')} phase ${phase}, ${PHASE_WORDS[phase]}${house === null ? '' : ` (${house})`}`

/** A Sāṛhe Sātī return: a stretch of a phase where Śani stands in a raw interval of another phase (`awaysIn`). */
export type SadeSatiReturn = Away & { raw: SaturnRaw & { phase: 1 | 2 | 3 } }

/** The returns inside a Sāṛhe Sātī phase (IN-strands §4), in time order. */
export const returnsIn = (raws: readonly SaturnRaw[], ph: SaturnPhaseSpan): SadeSatiReturn[] => awaysIn(raws, ph.start, ph.end, ph.phase).filter((a): a is SadeSatiReturn => a.raw !== null && a.raw.phase !== null)

/**
 * A return in words (IN-strands §4): titled by the phase Śani is back in, `Sāṛhe Sātī phase 2, peak (1st from the
 * Moon), back from <date> to <date>`; the tick at its end by the phase he resumes, `Sāṛhe Sātī phase 3, setting (2nd
 * from the Moon), again from <date>`.
 */
export function returnWords(a: SadeSatiReturn, date: (jd: number) => string): string {
  return `${phaseHead(a.raw.phase, a.raw.house === null ? null : `${ordinal(a.raw.house)} from the Moon`)}, back from ${date(a.start)} to ${date(a.end)}`
}

/** The tick at a return's end, by the phase Śani resumes there (`returnWords`). */
export function resumeWords(ph: SaturnPhaseSpan, m: SaturnMerged, saturn: LaneSaturn, at: number, date: (jd: number) => string): string {
  return `${phaseHead(ph.phase, phaseHouse(ph, m, saturn))}, again from ${date(at)}`
}

/**
 * A zone's passage in words, its title in the lane and its line in the spoken list (IN-strands §4): Sāṛhe Sātī's
 * phases by their starts (`: rising <date> · peak <date> · setting <date>`, as the Traditional Śani panel writes them),
 * Aṣṭama's and Kaṇṭaka's houses from their raw intervals (`(10th from the Moon)`); and where Śani stands apart from
 * them inside the passage, by its raw intervals: out of the zone (`(10th from the Moon; out of it from <date> to
 * <date>)`), or in another phase's house (`; in the 12th from <date> to <date>`).
 */
export function zonePassage(z: LaneZone, m: SaturnMerged, saturn: LaneSaturn, date: (jd: number) => string): string {
  const passage = passageWords(zoneWords(z), m, date)
  const raws = rawsOf(m, saturn[z].raw)
  if (z === 'sadeSati') {
    if (!m.phases.length) return passage
    const away = awayWords(
      m.phases.flatMap((ph) => awaysIn(raws, ph.start, ph.end, ph.phase)),
      date,
    )
    return `${passage}: ${m.phases.map((ph) => `${PHASE_WORDS[ph.phase]} ${date(ph.start)}${ph.start === m.start && m.openStart ? ' or earlier' : ''}`).join(' · ')}${away ? `; ${away}` : ''}`
  }
  const houses = passageHouses(m, saturn[z].raw)
  const away = awayWords(awaysIn(raws, m.start, m.end, null), date)
  const where = [...(houses.length ? [`${houses.map(ordinal).join(', ')} from the ${zoneFrom(z, saturn)}`] : []), ...(away ? [away] : [])].join('; ')
  return where ? `${passage} (${where})` : passage
}

/** What a zone is counted from, and Sāṛhe Sātī's phases, as the lane's key names them (IN-strands §4). */
export function laneKeyTitle(saturn: Pick<TransitLedger['saturn'], 'sadeSati' | 'kantaka'>): string {
  const phases = 'phases 1 rising, 2 peak, 3 setting'
  const ss = saturn.sadeSati.basis === 'degreeWindow' ? `Sāṛhe Sātī (the natal Moon’s degree window, ${phases})` : `Sāṛhe Sātī (${phases})`
  return saturn.kantaka.reference === 'lagna' ? `Śani’s zones: ${ss} and Aṣṭama from the natal Moon, Kaṇṭaka from the natal Lagna` : `Śani’s zones from the natal Moon: ${ss}, Aṣṭama, Kaṇṭaka`
}

/**
 * A contact's motion against the graha's mean direction (IN-strands §4): `retrograde` for a planet's vakra pass, `moving
 * forward` for Rāhu or Ketu moving direct, none in the mean direction (a node moving retrograde).
 */
const contactMotion = (c: Pick<TransitContact, 'body' | 'motion'>): string | null => (isNode(c.body) ? (c.motion === 'direct' ? 'moving forward' : null) : c.motion === 'retrograde' ? 'retrograde' : null)

/**
 * A GO5 contact in words (IN-strands §4, §9): `Jupiter meets the natal Moon <date>, pass 1`, its motion against the
 * graha's mean direction after it (`contactMotion`); under an unknown time a contact with an edge of the Moon's day
 * range (the nearer edge to its `pointLon`) says whether the graha enters or leaves the range there: it enters at the
 * lower edge moving direct, or at the upper moving retrograde. The edge, written or said in Latin digits (`MoonEdges`,
 * `edgesSaid`: TRUNCATED), takes the display's numerals through `num`, as the date and the pass do (SCOPE C173(a),
 * INSTRUMENTS §1.10).
 */
export function contactWords(c: TransitContact, words: Pick<Words, 'graha' | 'date' | 'num' | 'moonEdges'>): string {
  const motion = contactMotion(c)
  const tail = `${words.date(c.jdUt)}, pass ${words.num(String(c.pass))}${motion ? `, ${motion}` : ''}`
  const e = words.moonEdges
  if (c.point !== 'Mo' || e === null) return `${words.graha(c.body)} meets the natal ${words.graha(c.point)} ${tail}`
  const lower = Math.abs(wrap180(c.pointLon - e.lo)) <= Math.abs(wrap180(c.pointLon - e.hi))
  const enters = lower === (c.motion === 'direct')
  return `${words.graha(c.body)} ${enters ? 'enters' : 'leaves'} the natal Moon’s day range at ${words.num(lower ? e.loText : e.hiText)} ${tail}`
}

// ---------------------------------------------------------------------------------------------- announcements

/** What a key changed, for the app's polite live region (IN-strands §6): the instant (`now` for N). */
export const instantSaid = (date: string | null): string => (date === null ? 'Instant now' : `Instant ${date}`)

/**
 * The event a step moved the instant to: `Saturn turns retrograde <date>`, `Jupiter enters Leo <date>`; an entry against
 * the graha's mean direction says so as the Traditional events table does (`, moving back`; `, moving forward` for a
 * node: the ledger's `contrary`, IN-strands §4).
 */
export function eventSaid(e: TransitStation | TransitCrossing, words: Pick<Words, 'graha' | 'sign' | 'date'>): string {
  if (e.kind === 'station') return `${words.graha(e.body)} turns ${e.station} ${words.date(e.jdUt)}`
  const against = contraryWords(e)
  return `${words.graha(e.body)} enters ${words.sign(e.to)} ${words.date(e.jdUt)}${against ? `, ${against}` : ''}`
}

/** A window's span in words: `24 months`, `1 month`. */
const monthsSaid = (m: number, words: Pick<Words, 'num'>): string => `${words.num(String(m))} ${m === 1 ? 'month' : 'months'}`

/** The window a zoom set: `Window 24 months, <start> to <end>` (`Window 1 month, …`). */
export const windowSaid = (w: Win, words: Pick<Words, 'date' | 'num'>): string => `Window ${monthsSaid(Math.round(monthsOf(w)), words)}, ${words.date(w.start)} to ${words.date(w.end)}`

/**
 * A zoom that cannot go on, as the key and the view bar's cap both say it (IN-strands §2, §6): `Window 120 months: the
 * longest`, `Window 1 month: the shortest`.
 */
export const windowLimitSaid = (months: number, out: boolean, words: Pick<Words, 'num'>): string => `Window ${monthsSaid(months, words)}: the ${out ? 'longest' : 'shortest'}`

/**
 * A zoom step, out (more months) or in, from a window of `months`: the next zoom step, or null at the longest (out) or
 * the shortest (in) window, where the step changes nothing and says so (`windowLimitSaid`).
 */
export function zoomNext(months: number, out: boolean): number | null {
  const m = Math.round(months)
  if (out ? m >= ZOOMS[ZOOMS.length - 1]! : m <= ZOOMS[0]!) return null
  return zoomStep(months, out ? 1 : -1)
}

/** The selection a key set. */
export const selectionSaid = (g: PlanetId | null, words: Pick<Words, 'graha'>): string => (g === null ? 'Selection cleared' : `${words.graha(g)} strand selected`)

/**
 * The reference as the drawing's accessible name and the live region say it (T1-03 Accessibility), its degree in words
 * (DESIGN §6: spoken degrees never use °′″; IN-strands §9) and in the display's numerals (`num`; IN-strands §6).
 */
const ariaRef = (ref: RefKind, unknown: boolean, num: (s: string) => string): string => (ref === 'mesa' ? `Meṣa ${num('0')} degrees` : ref === 'lagna' ? 'the natal Lagna' : unknown ? 'the natal Moon’s day range' : 'the natal Moon')

/** The reference a key or the Ref control set, in the drawing's name's words: `Centred on the natal Moon’s day range`. */
export const refSaid = (r: RefKind, unknown: boolean, num: (s: string) => string): string => `Centred on ${ariaRef(r, unknown, num)}`

/**
 * The drawing's accessible name (T1-03 Accessibility), from the engine's events: `Transits from <start> to <end>
 * against <the reference in force>: Saturn enters the natal Moon's sign <date>; Saturn retrograde <date> to <date>; …`,
 * each retrograde span by the ledger's stations, an end the ledger's span cuts `<date> or earlier` / `<date> or later`
 * (IN-strands §6).
 */
export function ariaLabel(strands: readonly StrandData[], moonSign: number | null, ref: RefKind, unknown: boolean, w: Win, words: Words): string {
  const parts: string[] = []
  for (const s of strands) {
    const name = words.graha(s.body)
    for (const e of s.entries) {
      if (moonSign === null || e.to !== moonSign) continue
      // an entry against the graha's mean direction says so, as the Ledger, the chip and the spoken list do (IN-strands §4)
      const against = contraryWords(e)
      parts.push(`${name} enters the natal Moon's sign ${words.date(e.jdUt)}${against ? `, ${against}` : ''}`)
    }
    for (const r of s.retro) if (r.end > w.start && r.start < w.end) parts.push(`${name} retrograde ${words.date(r.start)}${r.openStart ? ' or earlier' : ''} to ${words.date(r.end)}${r.openEnd ? ' or later' : ''}`)
  }
  return `Transits from ${words.date(w.start)} to ${words.date(w.end)} against ${ariaRef(ref, unknown, words.num)}${parts.length ? `: ${parts.join('; ')}` : ''}`
}

/**
 * The series not landed yet, by name, in R-R's issue order (IN-strands §5): the ledger, each shown strand whose ledger
 * or series is pending, the contacts.
 */
export function pendingSeries(o: { ledger: boolean; strands: readonly PlanetId[]; contacts: boolean }, words: Pick<Words, 'graha'>): string[] {
  return [...(o.ledger ? ['ledger'] : []), ...o.strands.map((g) => `${words.graha(g)} strand`), ...(o.contacts ? ['contacts'] : [])]
}

/** The spoken list and Copy as text (T1-03: the ledger is the spoken list), one line per item. */
export function spokenLines(o: {
  strands: readonly StrandData[]
  /** The series not landed yet (`pendingSeries`), each said `<series>: computing` (R-R). */
  pending: readonly string[]
  contacts: readonly TransitContact[] | null
  zones: TransitLedger['saturn'] | null
  /** The zones the birth time leaves open (`zonesOpen`). */
  open: readonly ZoneOpen[]
  ref: RefKind
  unknown: boolean
  k: number | null
  w: Win
  words: Words
  checks: readonly CheckResult[]
  /** What the drawing left out for want of room, in words (`leftWords`; ruling C21). */
  left: readonly string[]
  /** The note line's Unverified keys (`unverifiedKeys`; SCOPE C118), each said as its whole account. */
  keys: readonly UnverifiedKey[]
  /** The kakṣyā dots under `Background: Kakṣyā`, else null. */
  kakshya: KxField | null
}): string[] {
  const { words } = o
  // a screen reader hears its angles in words (DESIGN §6: `1 px = 0.70 degrees`, `Meṣa 0 degrees`; IN-strands §9); the
  // Unverified keys after the statement, a line each, their angles in words too (IN-strands §8)
  const out: string[] = [`Gocara Strands from ${words.date(o.w.start)} to ${words.date(o.w.end)}, ${spokenAngles(ruleWhat(o.ref, o.unknown, o.k))}.`, ...o.keys.map((k) => spokenAngles(k.title))]
  if (o.unknown && words.moonRange) out.push(`${MOON_RANGE_CAPTION}: ${words.moonRange}.`)
  for (const n of o.pending) out.push(`${pendingText(n)}.`)
  for (const s of o.strands) {
    const name = words.graha(s.body)
    const ev: { t: number; text: string }[] = [
      ...s.entries.map((e) => ({
        t: e.jdUt,
        text: `enters ${words.sign(e.to)} ${words.date(e.jdUt)}${contraryWords(e) ? `, ${contraryWords(e)}` : ''}${s.bav ? ` (BAV ${words.num(String(s.bav[e.to]))})` : ''}`,
      })),
      ...s.stations.map((e) => ({
        t: e.jdUt,
        text: `turns ${e.station} ${words.date(e.jdUt)}`,
      })),
    ].sort((a, b) => a.t - b.t)
    // where the strand stands at the window's start and that sign's BAV, as the sign rows and the width draw it (C11: each
    // fact drawn reachable in words); under an unknown time the BAV varies with the birth time (IN-strands §9)
    const bav = (sign: number): string => (s.node ? '' : s.bav ? ` (BAV ${words.num(String(s.bav[sign]))})` : ' (BAV varies with the birth time)')
    const at = s.start ? `in ${words.sign(s.start.sign)} ${s.start.t === o.w.start ? 'at the window’s start' : `from ${words.date(s.start.t)}`}${bav(s.start.sign)}; ` : ''
    out.push(`${name}${s.node ? ' (no aṣṭakavarga)' : ''}: ${at}${ev.length ? ev.map((e) => e.text).join('; ') : 'no sign entry or station in the window'}.`)
  }
  if (o.contacts) for (const c of o.contacts) out.push(`${contactWords(c, words)}.`)
  if (o.kakshya) out.push(kxSaid(o.kakshya, words))
  if (o.zones)
    for (const z of LANE_ZONES) {
      const open = o.open.find((x) => x.zone === z)
      if (open) {
        // each Moon sign's passages after its condition, a line each (IN-strands §9)
        out.push(`${zoneWords(z)}: undetermined (${open.why}).`, ...bySignLines({ ...open, zone: z }, words.moonSign, words.date))
        continue
      }
      for (const m of o.zones[z].merged) if (m.end > o.w.start && m.start < o.w.end) out.push(`${zonePassage(z, m, o.zones, words.date)}.`)
    }
  if (o.left.length) out.push(`${leftOutText(o.left)}.`)
  // the checks once they have run (none before the ledger lands: no empty line in the list or in Copy as text)
  if (o.checks.length) out.push(o.checks.map((c) => c.text).join(' · '))
  return out
}
