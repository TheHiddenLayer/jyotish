/**
 * The Kakṣyā Field's engine requests (INSTRUMENTS-PORT §6.2 Data and Performance; R-R; IN-kakshya §14): GO4
 * `transitSeries` for the seven grahas over a bucketed window clamped to the ephemeris (the pins' longitudes), the
 * shipped `computeChart` at the view instant's minute (`sensitivity: false`: each pin's sign, slot and point, by the
 * shared `kakshyaRow`, as the gocara table reads them), both at the Transits view's place (`transitPlace`), and AV1
 * `nextKakshyaBindu` for the focus graha, observed from the same place under topocentric positions. Each key carries the
 * tab, the chart's input and settings, the place and the instant or window (kit/series `seriesKey` for GO4), so nothing
 * crosses tabs or charts. Pure apart from the AV1 answers known (`noteNext`): an answer holds from the instant it was
 * asked at up to its entry, so an instant inside that span asks that answer's key again and sends nothing.
 */
import type { JyotishApi } from '@shared/api'
import { kakshyaRow } from '@shared/astro/kakshya'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { AshtakavargaResult, AvContributor, ChartResult, NextKakshyaBindu, Place, PlanetId, SevenPlanetId, TransitSeries } from '@shared/types'
import { unwrap } from '../../api'
import { jdToMs, msToJd } from '../../model/time'
import { transitInput } from '../../model/transitInput'
import type { EngineRequest, Route } from '../kit/cache'
import { angleSeries, fetchWindow, lonSamples, seriesKey, settingsHash, type Window } from '../kit/series'
import { RINGS } from './geometry'
import type { KxPin } from './layout'

type Chart = Pick<ChartResult, 'input' | 'settings'>

/** The part of a key a chart contributes: its input and its settings. */
const chartKey = (chart: Chart): string => `${settingsHash(chart.input)}|${settingsHash(chart.settings)}`

const prefetch = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

/** The API, or how to load it (a prefetch registered at module load has no component to take it from). */
export type ApiRef = JyotishApi | (() => Promise<JyotishApi>)
const apiOf = (a: ApiRef): Promise<JyotishApi> => (typeof a === 'function' ? a() : Promise.resolve(a))

/** The pending state's names (`<label>: computing`): the pins, and the next point. */
export const PINS_LABEL = 'transits'
export const NEXT_LABEL = 'next point'

/** GO4's buckets (days): the instant's bucket and one more each side are fetched (kit/series `fetchWindow`). */
export const BUCKET_DAYS = 30

/**
 * The bucket a moment falls in (offset: a neighbour), its fetched window clamped to the ephemeris range (astro-core
 * §1.3.1; over IPC a window past it is refused, IR-SKY §3.1 R2), or null where the bucket lies wholly outside it.
 */
export function bucketWindow(t: number, offset = 0): Window | null {
  const b = (Math.floor(t / BUCKET_DAYS) + offset) * BUCKET_DAYS
  const w = fetchWindow({ start: b, end: b + BUCKET_DAYS })
  const start = Math.max(JD_UT_MIN, w.start)
  const end = Math.min(JD_UT_MAX, w.end)
  return end > start ? { start, end } : null
}

/**
 * The place the transits are reckoned at (IN-kakshya §14), the Transits view's: `at` (the caller's place picked in that
 * view, else the display's home place) where there is one, else the birthplace. Under geocentric positions no graha's
 * longitude depends on the place, so there it is the birthplace and one key serves every observer.
 */
export function transitPlace(chart: Chart, at: Place | null): Place {
  return chart.settings.core.positions.topocentric ? (at ?? chart.input.place) : chart.input.place
}

/** A place's part of a key: where it is. */
const placeKey = (p: Place): string => `${p.lat},${p.lon},${p.elevation}`

/**
 * AV1's observer for the pins' place (IR-AV §2.2; IN-kakshya §14): that place under topocentric positions, so the next
 * point is reckoned where the pins are; none under geocentric positions, where no longitude depends on a place (the
 * engine reads the birthplace, and one key serves every place).
 */
const observerOf = (chart: Chart, place: Place): Place | null => (chart.settings.core.positions.topocentric ? place : null)

/** An observer's part of a key: where it is, or `birthplace` for none. */
const observerKey = (o: Place | null): string => (o === null ? 'birthplace' : placeKey(o))

/** The instant floored to its UTC minute, as the Transits view reads the view instant (`Math.floor(ms / 60000)`). */
export const minuteJd = (jdUt: number): number => msToJd(Math.floor(jdToMs(jdUt) / 60000) * 60000)

/** GO4 over a window, for the seven grahas (the rings' order), observed from `place` (its input's place). */
export function seriesRequest(api: ApiRef, tabId: string, chart: Chart, w: Window, place: Place): EngineRequest<TransitSeries> {
  const bodies: PlanetId[] = [...RINGS]
  return {
    key: seriesKey(tabId, `${chartKey(chart)}|${placeKey(place)}`, `kx:${bodies.join(',')}`, w),
    tabId,
    label: PINS_LABEL,
    years: (w.end - w.start) / 365.25,
    run: (route) =>
      apiOf(api)
        .then((a) => a.transitSeries({ input: { ...chart.input, place }, settings: chart.settings, bodies, startJdUt: w.start, endJdUt: w.end, ...prefetch(route) }))
        .then(unwrap),
  }
}

/**
 * The chart at an instant at a place (`sensitivity: false`): the pins' signs and slots. Its input is the Transits view's
 * for a transit moment, the one shared `transitInput` (model/transitInput, IN-kakshya §12), asked at the minute
 * (`minuteJd`).
 */
export function transitChartRequest(api: ApiRef, tabId: string, chart: Chart, jdUt: number, place: Place): EngineRequest<ChartResult> {
  return {
    key: `kx-chart|${tabId}|${chartKey(chart)}|${placeKey(place)}|${jdUt}`,
    tabId,
    label: PINS_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.computeChart({ input: transitInput(place, jdUt), settings: chart.settings, opts: { sensitivity: false }, ...prefetch(route) }))
        .then(unwrap),
  }
}

/**
 * AV1 for a graha at an instant, on the natal input, observed from the pins' place (`place`, `transitPlace`) under
 * topocentric positions, that place then in its key; under geocentric positions it sends no observer (IN-kakshya §14).
 */
export function nextRequest(api: ApiRef, tabId: string, chart: Chart, g: SevenPlanetId, jdUt: number, place: Place): EngineRequest<NextKakshyaBindu> {
  const observer = observerOf(chart, place)
  return {
    key: `kx-av1|${tabId}|${chartKey(chart)}|${observerKey(observer)}|${g}|${jdUt}`,
    tabId,
    label: NEXT_LABEL,
    years: 0,
    run: (route) =>
      apiOf(api)
        .then((a) => a.nextKakshyaBindu({ input: chart.input, settings: chart.settings, body: g, jdUt, ...(observer === null ? {} : { observer }), ...prefetch(route) }))
        .then(unwrap)
        .then((r) => {
          noteNext(tabId, chart, g, place, r)
          return r
        }),
  }
}

/**
 * The pins at t from the two answers (IR-SKY R2): each graha's longitude GO4's at t (the kit's Hermite series), its sign,
 * slot, lord and point the chart's at t by the shared `kakshyaRow` (the gocara table's function), the point null where
 * the slot is open (`open(g, lord, sign)`: its prastāra cell on the graha's own ring is listed, ruling C9). Null where
 * any graha's series has no value at t (the window does not hold it, or the series was refused).
 */
export function pinsAt(ts: TransitSeries, tc: Pick<ChartResult, 'bodies'>, av: Pick<AshtakavargaResult, 'prastara' | 'bav' | 'sav'>, t: number, open: (g: SevenPlanetId, c: AvContributor, s: number) => boolean): Partial<Record<SevenPlanetId, KxPin>> | null {
  const out: Partial<Record<SevenPlanetId, KxPin>> = {}
  for (const g of RINGS) {
    const bs = ts.series.find((x) => x.body === g)
    const sr = bs ? angleSeries(bs.patches.map(lonSamples), bs.maxErrorDeg) : null
    const lon = sr?.ok ? sr.series.at(t) : null
    if (lon === null || lon === undefined) return null
    const row = kakshyaRow(g, tc.bodies[g].lon, av)
    out[g] = { g, lon, sign: row.sign, index: row.index, lord: row.lord, point: open(g, row.lord, row.sign) ? null : row.bindu === 1 ? 1 : 0 }
  }
  return out
}

// ---------------------------------------------------------------------------------------------- the answers known

interface Known {
  jdUt: number
  /** The answer holds for every instant from `jdUt` up to this one (its entry, or the search's end). */
  until: number
}

const known = new Map<string, Known[]>()
/** Answers kept per graha and chart (the oldest go first). */
const KNOWN_MAX = 12

/** Answers are kept per observer too: under topocentric positions the place moves the Moon's entry by hours (IR-AV §2.2). */
const knownKey = (tabId: string, chart: Chart, g: SevenPlanetId, place: Place): string => `${tabId}|${chartKey(chart)}|${observerKey(observerOf(chart, place))}|${g}`

/** Records an answer that landed: no entry into a slot with a point lies between its instant and its entry. */
export function noteNext(tabId: string, chart: Chart, g: SevenPlanetId, place: Place, r: Pick<NextKakshyaBindu, 'jdUt' | 'searchEnd' | 'next'>): void {
  const k = knownKey(tabId, chart, g, place)
  const list = (known.get(k) ?? []).filter((x) => x.jdUt !== r.jdUt)
  list.push({ jdUt: r.jdUt, until: r.next?.jdUt ?? r.searchEnd })
  known.set(k, list.slice(-KNOWN_MAX))
}

/** The instant to ask AV1 at for a moment: that of an answer already landed that holds it, else the moment itself. */
export function nextInstant(tabId: string, chart: Chart, g: SevenPlanetId, place: Place, t: number): number {
  const hit = known.get(knownKey(tabId, chart, g, place))?.find((x) => x.jdUt <= t && t < x.until)
  return hit ? hit.jdUt : t
}
