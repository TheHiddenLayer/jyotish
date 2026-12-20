/**
 * The Pañcāṅga Orrery's engine requests (R-R; INSTRUMENTS-PORT §6.7; docs/spec/redesign/IN-orrery.md §7, §13.1): PA1
 * `sunMoonSeries` for the lunation ± one round the instant (its window on a 30-day grid, clamped to the supported range),
 * PA2 `panchangaCycle` at the instant (one answer serves every instant its three cycles hold), and in the Year scope PA3
 * `calendarYear` for the amānta year holding the instant. All go through the kit's cache, tab-scoped and keyed on the
 * place and the calendar settings the view computes with. The prefetcher asks them for the tab's instant at the place
 * the view last used in that tab (the chart's birthplace before it has), PA3 first when the tab's scope is Year.
 */
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import type { JyotishApi } from '@shared/api'
import { useMemo } from 'react'
import type { CalcSettings, CalendarYear, DayPanchanga, PanchangaCycle, Place, SunMoonSeries } from '@shared/types'
import { unwrap } from '../../api'
import { UTC_ZONE, civilDate } from '../../model/time'
import { type Instant, type InstrumentView } from '../kit/bus'
import { ENGINE_CACHE, useEngineRequests, type EngineRequest, type PrefetchContext, type RequestCache, type Route } from '../kit/cache'
import { settingsHash } from '../kit/series'
import { LABEL, PA2_FIRST, PA2_LAST, currentAt, cycleHolds, type OrrNames } from './model'

export const ORRERY_ID = 'orrery'

// (the requests' names are the model's, which the readout's words read; kept here beside the requests that carry them)
export { LABEL }

/** Whether a tab's Orrery view is in the Year scope (the bus view's `segment`; Day when unset: R-Q). */
export const isYearScope = (v: InstrumentView): boolean => v.segment === 'year'

/** PA1's window grid and reach (days): a window on the 30-day grid nearest the instant, 60 days each side. */
const GRID = 30
const REACH = 60
const YEAR = 365.2425

/** The PA1 window for an instant, clamped to the supported range (IR-SKY R2). */
export function pa1Window(t: number): { start: number; end: number } {
  const a = GRID * Math.round(t / GRID)
  return { start: Math.max(JD_UT_MIN, a - REACH), end: Math.min(JD_UT_MAX, a + REACH) }
}

/**
 * Whether PA2 can be asked at an instant: its 70 days on each side inside the ephemeris (`JD_UT_MIN`, `JD_UT_MAX`, as
 * IR-PA §1 refuses), not the supported range, so from 1800-03-12 01:09 UT to 2399-10-22 23:49 UT (IN-orrery §3).
 */
export function pa2Askable(t: number): boolean {
  return t >= PA2_FIRST && t <= PA2_LAST
}

/** The body the requests are keyed on: the place and the settings the view computes with. */
function keyBase(tabId: string, place: Place, settings: CalcSettings): string {
  return `${ORRERY_ID}|${tabId}|${settingsHash({ place: { lat: place.lat, lon: place.lon, elevation: place.elevation, tz: place.tz }, settings })}`
}

const opts = (route: Route): { prefetch?: true } => (route === 'prefetch' ? { prefetch: true } : {})

/** The bridge, or a lazy load of it (the prefetch, which runs before any view has mounted: R-R). */
export type ApiRef = JyotishApi | (() => Promise<JyotishApi>)
const apiOf = (a: ApiRef): Promise<JyotishApi> => (typeof a === 'function' ? a() : Promise.resolve(a))

export function pa1Request(api: ApiRef, tabId: string, place: Place, settings: CalcSettings, w: { start: number; end: number }): EngineRequest<SunMoonSeries> {
  return {
    key: `${keyBase(tabId, place, settings)}|PA1|${w.start}|${w.end}`,
    tabId,
    label: LABEL.pa1,
    years: (w.end - w.start) / YEAR,
    run: async (route) => unwrap(await (await apiOf(api)).sunMoonSeries({ place, settings, startJdUt: w.start, endJdUt: w.end, ...opts(route) })),
  }
}

export function pa2Request(api: ApiRef, tabId: string, place: Place, settings: CalcSettings, jd: number): EngineRequest<PanchangaCycle> {
  return {
    key: `${keyBase(tabId, place, settings)}|PA2|${jd}`,
    tabId,
    label: LABEL.pa2,
    years: 0,
    run: async (route) => unwrap(await (await apiOf(api)).panchangaCycle({ place, settings, jdUt: jd, ...opts(route) })),
  }
}

/** PA3's years (IC §6: Caitra of 1800 to Caitra of 2398). */
export const PA3_YEARS = { min: 1800, max: 2398 } as const

/** The Year scope's words outside PA3's years, in the numerals of `n` (IN-orrery §13.1; SCOPE C163): `full`, and `short` for line 1 and `[`. */
export function pa3OutWords(n: Pick<OrrNames, 'num'>): { full: string; short: string } {
  const [a, b] = [n.num(String(PA3_YEARS.min)), n.num(String(PA3_YEARS.max))]
  return { full: `The amānta year is not computed: the instant lies outside the calendar years ${a} to ${b}`, short: `No amānta year: the instant lies outside ${a} to ${b}` }
}

export function pa3Request(api: ApiRef, tabId: string, place: Place, settings: CalcSettings, year: number): EngineRequest<CalendarYear> {
  return {
    key: `${keyBase(tabId, place, settings)}|PA3|${year}`,
    tabId,
    label: LABEL.pa3,
    years: 1,
    run: async (route) => unwrap(await (await apiOf(api)).calendarYear({ place, settings, year, ...opts(route) })),
  }
}

/**
 * The Caitra years whose record may hold t, a lookup on the civil calendar (IN-orrery §13.1): the UT civil year from
 * May to December, the year before from January to February, both in March and April (the Caitra start falls in those
 * months under every named mode, IR-PA3 §4.8); only those inside PA3's years.
 */
export function yearCandidates(t: number): number[] {
  const [y, m] = civilDate(t, UTC_ZONE).split('-').map(Number) as [number, number]
  const out = m >= 5 ? [y] : m <= 2 ? [y - 1] : [y - 1, y]
  return out.filter((x) => x >= PA3_YEARS.min && x <= PA3_YEARS.max)
}

/** A record holds t when t lies in [start, end). */
export const yearHolds = (y: Pick<CalendarYear, 'start' | 'end'>, t: number): boolean => y.start <= t && t < y.end

/**
 * The years to ask for t: the candidates, and where every one asked has answered without holding t, its neighbour (the
 * year before when t lies before the earliest start, the year after when it lies at or past the latest end), at most two
 * steps (a USER calendar ayanāṃśa can move the Caitra start out of March and April).
 */
export function yearAsks(tabId: string, place: Place, settings: CalcSettings, t: number, cache: RequestCache = ENGINE_CACHE): number[] {
  const out = yearCandidates(t)
  const base = keyBase(tabId, place, settings)
  for (let step = 0; step < 2 && out.length; step++) {
    const recs = out.map((y) => cache.entry<CalendarYear>(`${base}|PA3|${y}`))
    if (recs.some((e) => e?.status === 'done' && yearHolds(e.value, t))) break
    if (!recs.every((e) => e?.status === 'done')) break
    const done = recs.map((e) => (e as { value: CalendarYear }).value)
    const lo = Math.min(...out)
    const hi = Math.max(...out)
    const next = t < Math.min(...done.map((y) => y.start)) ? lo - 1 : hi + 1
    if (next < PA3_YEARS.min || next > PA3_YEARS.max || out.includes(next)) break
    out.push(next)
  }
  return out
}

/** The Year scope's record: the one asked that holds t (and its Caitra year); pending, failed, or outside PA3's years. */
export type YearAnswer = { status: 'done'; y: CalendarYear; year: number } | { status: 'pending' } | { status: 'failed'; error: unknown } | { status: 'out' }

/**
 * The answer for t among the years asked (`reqs`, one a year of `years`), read entry by entry from the cache: a record
 * that has answered and holds t is the answer whatever the others' state, as the records partition time (review 3:
 * from 1 March the next Caitra year is asked beside the record already holding t, and the joint state of the two blanked
 * the Year until the second computed). Else pending while one asked is unresolved, failed where one failed, and outside
 * where every one answered without holding t (`yearAsks` has already taken its neighbours).
 */
export function yearAnswer(cache: RequestCache, reqs: readonly EngineRequest<CalendarYear>[], years: readonly number[], t: number): YearAnswer {
  let pending = false
  let failure: { error: unknown } | null = null
  for (const [i, r] of reqs.entries()) {
    const e = cache.entry<CalendarYear>(r.key)
    if (e?.status === 'done') {
      if (yearHolds(e.value, t)) return { status: 'done', y: e.value, year: years[i]! }
    } else if (e?.status === 'failed') failure ??= { error: e.error }
    else pending = true
  }
  if (pending) return { status: 'pending' }
  return failure ? { status: 'failed', error: failure.error } : { status: 'out' }
}

/**
 * PA3 for the instant, through the kit's cache (the card and the companion's month table read the same keys, so the
 * record is asked once): off (`on` false) asks nothing.
 */
export function useYearRecord(api: JyotishApi, tabId: string, place: Place, settings: CalcSettings, t: number, on: boolean): YearAnswer {
  const ys = (on ? yearAsks(tabId, place, settings, t) : []).join(',')
  const asked = useMemo(() => {
    const years = ys ? ys.split(',').map(Number) : []
    return { years, reqs: years.map((y) => pa3Request(api, tabId, place, settings, y)) }
  }, [api, tabId, place, settings, ys])
  // (asks every year and renders again whenever one settles; the answer reads the entries one by one)
  useEngineRequests<CalendarYear[]>(asked.reqs, ENGINE_CACHE)
  if (!on) return { status: 'pending' }
  if (!asked.years.length) return { status: 'out' }
  return yearAnswer(ENGINE_CACHE, asked.reqs, asked.years, t)
}

/** The day record holding an instant (panchanga §15.14: the day request with the instant), as the host asks for it. */
export function dayRequest(api: ApiRef, tabId: string, place: Place, settings: CalcSettings, jd: number): EngineRequest<DayPanchanga> {
  return {
    key: `${keyBase(tabId, place, settings)}|DAY|${jd}`,
    tabId,
    label: LABEL.day,
    years: 0,
    run: async () => unwrap(await (await apiOf(api)).dayPanchanga({ date: civilDate(jd, { kind: 'iana', zone: place.tz, label: place.tz }), instant: jd, place, settings })),
  }
}

/** The instants PA2 has been asked at, per tab, place and settings (newest last; a few kept). */
const asked = new Map<string, number[]>()
const ASKED_KEPT = 4

/**
 * The instant to ask PA2 at for an askable t (`pa2Askable`). An instant asked exactly (`pa2Pin`: a new-moon key's
 * landing) is t's own answer; else one already asked whose answer is in the cache and whose three cycles hold t; else t
 * to the whole minute (a scrub inside one lunation asks once), or t itself where that minute is not askable (t from
 * `PA2_FIRST` to 01:09:30 UT or from 23:49:30 UT to `PA2_LAST`, whose minute lies beyond the limit: SCOPE C163) or once
 * that minute's answer is in and does not hold t (the minute lies before a cycle's start and t after it). Recorded as
 * asked.
 */
export function pa2At(tabId: string, place: Place, settings: CalcSettings, t: number, cache: RequestCache = ENGINE_CACHE): number {
  const base = keyBase(tabId, place, settings)
  const list = asked.get(base) ?? []
  if (list.includes(t)) return t
  for (const jd of [...list].reverse()) {
    const e = cache.entry(`${base}|PA2|${jd}`)
    if (e?.status === 'done' && cycleHolds(e.value as PanchangaCycle, t)) return jd
  }
  const minute = Math.round(t * 1440) / 1440
  const m = cache.entry(`${base}|PA2|${minute}`)
  const jd = !pa2Askable(minute) || (m?.status === 'done' && !cycleHolds(m.value as PanchangaCycle, t)) ? t : minute
  remember(base, jd)
  return jd
}

/** Records t as asked exactly, so `pa2At` answers t with PA2 at t itself (a new-moon key lands on the engine's instant). */
export function pa2Pin(tabId: string, place: Place, settings: CalcSettings, t: number): void {
  remember(keyBase(tabId, place, settings), t)
}

function remember(base: string, jd: number): void {
  asked.set(base, [...(asked.get(base) ?? []).filter((x) => x !== jd), jd].slice(-ASKED_KEPT))
}

/** `[` / `]` within this of a new moon go on to the one before or after it (days). */
const NEW_MOON_NEAR = 1 / 1440

/**
 * Where `[` (dir −1) or `]` (dir +1) lands from the cycle c read at t: c's new moon before or after t; within a minute
 * of it already, the one before or after that, read from PA2 asked a minute past it (`ask`). Null where PA2 cannot be
 * asked there. The key lands at `landing` from it, which is asked exactly (`pa2Pin`).
 */
export async function newMoonFrom(c: PanchangaCycle, t: number, dir: -1 | 1, ask: (jd: number) => Promise<PanchangaCycle>): Promise<number | null> {
  const nm = dir < 0 ? c.newMoons[0] : c.newMoons[1]
  if (dir * (nm - t) > NEW_MOON_NEAR) return nm
  const at = nm + dir * NEW_MOON_NEAR
  if (!pa2Askable(at)) return null
  const q = await ask(at)
  return dir < 0 ? q.newMoons[0] : q.newMoons[1]
}

/** How many times a landing is asked again (the two answers agree after one step or two). */
const LAND_STEPS = 4

/**
 * Where a new-moon key lands, from PA2's new moon `nm` (IN-orrery §3, §6): the first instant at or after it where PA2
 * asked there and the day record holding it both read the new lunation (tithi 1, karaṇa Kiṃstughna), so the dial,
 * lines 2, 3 and 5 and the dial's name agree. The two answers solve the same new moon separately and can put it a few
 * ms apart (review 3: at about half of the new moons of 2026–2027 at Delhi and Howrah the day record's tithi 1 began
 * after PA2's new moon, and the dial read Amāvāsyā beside line 3's new lunation), so where one still reads the
 * lunation before, at an end within a minute, the landing moves on to that end and both are asked again. Null where
 * they do not agree within LAND_STEPS askings.
 */
export async function landing(nm: number, ask: (jd: number) => Promise<PanchangaCycle>, day: (jd: number) => Promise<DayPanchanga>): Promise<number | null> {
  let at = nm
  for (let k = 0; k < LAND_STEPS; k++) {
    const [q, p] = await Promise.all([ask(at), day(at)])
    const cur = currentAt(p, at)
    let next = at
    for (const end of [q.tithi.start > at - NEW_MOON_NEAR ? at : q.tithi.end, cur.tithi?.index === 0 ? at : cur.tithi?.end, cur.karana?.index === 0 ? at : cur.karana?.end]) {
      if (end === undefined || end - at > NEW_MOON_NEAR) return null
      next = Math.max(next, end)
    }
    if (next === at) return at
    at = next
  }
  return null
}

/** The instant a tab's view reads: the bus instant, or now. */
export function instantOf(i: Instant, now: number): number {
  return i === 'now' ? now : i
}

// ---------------------------------------------------------------------------------------------- the prefetcher

/**
 * The place and settings the view last computed with in each tab. The kit's prefetch context carries the tab, its
 * chart, its bus state and the home place, but not the Pañcāṅga place a tab picked, so the view hands it here when it
 * renders. A tab whose view has not rendered resolves the place as the view does for a tab that picked none (the home
 * place, else the birthplace) on the chart's settings (the kit's rule, IK.md §13).
 */
const lastUsed = new Map<string, { place: Place; settings: CalcSettings }>()
export function setOrreryPlace(tabId: string | null, place: Place | null, settings: CalcSettings): void {
  if (tabId !== null && place !== null) lastUsed.set(tabId, { place, settings })
}

/**
 * The prefetcher's asks (the card registers them with a lazy bridge, so a view never mounted is prefetched too: R-R):
 * PA1 and PA2 for the tab's instant at that place; with the tab's scope Year, PA3 first and no PA1 (the Year draws none
 * of it).
 */
export function prefetchAsks(api: ApiRef, { tabId, chart, bus, home }: PrefetchContext): EngineRequest[] {
  const used = lastUsed.get(tabId) ?? { place: home ?? chart.input.place, settings: chart.settings }
  const t = instantOf(bus.instant, Date.now() / 86_400_000 + 2440587.5)
  const year = isYearScope(bus.views[ORRERY_ID] ?? {})
  const out: EngineRequest[] = year ? yearAsks(tabId, used.place, used.settings, t).map((y) => pa3Request(api, tabId, used.place, used.settings, y)) : [pa1Request(api, tabId, used.place, used.settings, pa1Window(t))]
  if (pa2Askable(t)) out.push(pa2Request(api, tabId, used.place, used.settings, pa2At(tabId, used.place, used.settings, t)))
  return out
}
