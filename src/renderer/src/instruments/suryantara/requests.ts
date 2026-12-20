/**
 * The Sūryāntara Dial's engine requests (INSTRUMENTS-PORT §6.8 Data and Performance; R-R): SU1 `synodicCycle` per
 * dialled graha, GO4 with SU2 elongation (`transitSeries`), and in Transit mode the shipped `computeChart` at the
 * instant (`sensitivity: false`). Each key carries the tab, the chart's input and settings and the instant or window
 * (kit/series `seriesKey` for GO4), so nothing crosses tabs or charts. Pure apart from the cycles known (`noteCycle`):
 * a moment inside a cycle already fetched asks that cycle's key again, so a scrub inside a cycle sends nothing.
 */
import type { JyotishApi } from '@shared/api'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { ChartResult, PlanetId, SynodicCycle, TransitSeries } from '@shared/types'
import { EngineCallError, unwrap } from '../../api'
import { jdToMs, msToJd } from '../../model/time'
import { transitInput } from '../../model/transitInput'
import { INSTANT_END, INSTANT_MIN, instantInRange } from '../kit/bus'
import type { EngineRequest, Route } from '../kit/cache'
import { fetchWindow, seriesKey, settingsHash, type Window } from '../kit/series'
import { DIALLED, TRANSIT_CHART, seriesName, type Dialled } from './model'

/** The part of a key a chart contributes: its input and its settings. */
export function chartKey(chart: Pick<ChartResult, 'input' | 'settings'>): string {
  return `${settingsHash(chart.input)}|${settingsHash(chart.settings)}`
}

const prefetch = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

/** The API, or how to load it (a prefetch registered at module load has no component to take it from). */
export type ApiRef = JyotishApi | (() => Promise<JyotishApi>)
const apiOf = (a: ApiRef): Promise<JyotishApi> => (typeof a === 'function' ? a() : Promise.resolve(a))

/** SU1 at an instant. */
export function cycleRequest(api: ApiRef, tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, p: Dialled, jdUt: number): EngineRequest<SynodicCycle> {
  return {
    key: `su1|${tabId}|${chartKey(chart)}|${p}|${jdUt}`,
    tabId,
    label: seriesName(p),
    years: 3,
    run: (route) =>
      apiOf(api)
        .then((a) =>
          a.synodicCycle({
            input: chart.input,
            settings: chart.settings,
            body: p,
            jdUt,
            ...prefetch(route),
          }),
        )
        .then(unwrap)
        .then((c) => {
          noteCycle(tabId, chart, p, jdUt, c)
          return c
        }),
  }
}

/** GO4 with SU2 over a window, for the six dialled grahas. */
export function seriesRequest(api: ApiRef, tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, w: Window, label: string): EngineRequest<TransitSeries> {
  const bodies: PlanetId[] = [...DIALLED]
  return {
    key: seriesKey(tabId, chartKey(chart), `su2:${bodies.join(',')}`, w),
    tabId,
    label,
    years: (w.end - w.start) / 365.25,
    run: (route) =>
      apiOf(api)
        .then((a) =>
          a.transitSeries({
            input: chart.input,
            settings: chart.settings,
            bodies,
            startJdUt: w.start,
            endJdUt: w.end,
            elongation: true,
            ...prefetch(route),
          }),
        )
        .then(unwrap),
  }
}

/** An instant to its whole UTC second, the instant the shared `transitInput` builds the chart's input from. */
export const wholeSecond = (jdUt: number): number => msToJd(Math.floor(jdToMs(jdUt) / 1000) * 1000)

/** The start of an instant's UTC minute. */
export const minuteStart = (jdUt: number): number => msToJd(Math.floor(jdToMs(jdUt) / 60_000) * 60_000)

/**
 * Transit's instant (IN-suryantara §9 delta 31): the time bar's, and at now the start of the current minute, the minute
 * the time bar names, so the prefetch and the dial ask the same keys at now.
 */
export const transitInstant = (instant: 'now' | number, now: number): number => (instant === 'now' ? minuteStart(now) : instant)

/**
 * Whether the engine computes a chart at an instant (IN-suryantara §9 deltas 75 and 88): the kit's `instantInRange`,
 * the span the bus holds the tab's instant to (SCOPE C90). Transit's chart is built at the instant's UTC date
 * (`transitInput`), and the engine computes a chart only for a civil date from `CIVIL_DATE_MIN` to `CIVIL_DATE_MAX`
 * (astro-core §1.3.1), so the dial and the bus read one bound.
 */
export const chartCovers = (jdUt: number): boolean => instantInRange(jdUt)

/**
 * The first instant `chartCovers` holds (`CIVIL_DATE_MIN` at 00:00 UT) and the first after it that it does not (the day
 * after `CIVIL_DATE_MAX` at 00:00 UT), the kit's: the bounds the beyond note states (IN-suryantara §9 delta 81).
 */
export const CHARTS_FROM = INSTANT_MIN
export const CHARTS_UNTIL = INSTANT_END

/** The instants whose charts a landed Transit instant asks ahead (±1 day; at now the next minute too), those the charts cover. */
export const chartsAhead = (t: number, atNow: boolean): number[] =>
  [msToJd(jdToMs(t) - 86_400_000), msToJd(jdToMs(t) + 86_400_000), ...(atNow ? [msToJd(jdToMs(t) + 60_000)] : [])].filter(chartCovers)

/**
 * The chart at an instant at the birthplace (Transit mode's Motion / day, C and R; `sensitivity: false`), keyed by its
 * whole-second instant. On the view route it is coalesced per tab, latest wins (D35): a held → drops the stale charts,
 * each answered CANCELLED (`isCancelled`).
 */
export function transitChartRequest(api: ApiRef, tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, jdUt: number): EngineRequest<ChartResult> {
  const t = wholeSecond(jdUt)
  return {
    key: `su-chart|${tabId}|${chartKey(chart)}|${t}`,
    tabId,
    label: TRANSIT_CHART,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) =>
          a.computeChart({
            input: transitInput(chart.input.place, t),
            settings: chart.settings,
            opts: { sensitivity: false },
            ...(route === 'view' ? { coalesceKey: `su-chart-${tabId}` } : { prefetch: true }),
          }),
        )
        .then(unwrap),
  }
}

/** Whether a failed request was superseded by a later one of its `coalesceKey` (not a failure of the series). */
export const isCancelled = (error: unknown): boolean => error instanceof EngineCallError && error.code === 'CANCELLED'

// ---------------------------------------------------------------------------------------------- the cycles known

interface Known {
  jdUt: number
  start: number
  end: number
}

const known = new Map<string, Known[]>()
/** Cycles kept per graha and chart (a scrub's neighbours; the oldest go first). */
const KNOWN_MAX = 12

const knownKey = (tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, p: Dialled): string => `${tabId}|${chartKey(chart)}|${p}`

/** Records a cycle that landed, under the instant it was asked at. */
export function noteCycle(tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, p: Dialled, jdUt: number, c: Pick<SynodicCycle, 'start' | 'end'>): void {
  const k = knownKey(tabId, chart, p)
  const list = (known.get(k) ?? []).filter((x) => x.jdUt !== jdUt)
  list.push({ jdUt, start: c.start, end: c.end })
  known.set(k, list.slice(-KNOWN_MAX))
}

/** The instant to ask SU1 at for a moment: that of a cycle already landed that holds it, else the moment itself. */
export function cycleInstant(tabId: string, chart: Pick<ChartResult, 'input' | 'settings'>, p: Dialled, t: number): number {
  const hit = known.get(knownKey(tabId, chart, p))?.find((x) => x.start <= t && t < x.end)
  return hit ? hit.jdUt : t
}

/** The cycles on either side of a landed one (asked ahead, so a scrub across a cycle's end lands at once). */
export function neighbourInstants(c: Pick<SynodicCycle, 'start' | 'end'>): number[] {
  return [c.end, c.start - 1 / 86400]
}

// ---------------------------------------------------------------------------------------------- Transit's window

/** Transit mode's GO4 buckets (days): the visible bucket and one more each side are fetched (kit/series `fetchWindow`). */
export const BUCKET_DAYS = 60

/**
 * The bucket a moment falls in, and its fetched window, clamped to the ephemeris's range (IN-suryantara §9 delta 57):
 * near either end the margins would reach past it and the request be refused.
 */
export function bucketWindow(t: number, offset = 0): Window {
  const b = (Math.floor(t / BUCKET_DAYS) + offset) * BUCKET_DAYS
  const w = fetchWindow({ start: b, end: b + BUCKET_DAYS })
  return { start: Math.max(JD_UT_MIN, w.start), end: Math.min(JD_UT_MAX, w.end) }
}
