/**
 * AV1: a body's next entry into a kakṣyā whose lord gave it a bindu in the natal prastāra (docs/spec/redesign/IR-AV.md
 * §2; INSTRUMENTS-PORT §5.3, §5.4). Owner IR-AV.
 *
 * The search is the ledger's reference algorithm (transits §3.2–§3.5) with the kakṣyā classifier of 96 classes, 3°45′
 * each: the body is sampled on a grid anchored at the request instant, a change of the geocentric motion predicate in a
 * grid interval is located by bisection and splits it, and in each piece a change of class is one crossing. A crossing
 * whose new slot's lord gave the body a bindu is refined by the reference bisection to 1 ms; one into a slot without a
 * bindu is never returned, so it is not refined (§2.4, "Refining only the candidates"). Under topocentric positions a
 * grid interval of Ma–Sa where the parallax can turn the body (a wobble interval, §2.4.1) is also split on a 22.5-min
 * sub-grid, so that a slot entered and left again inside the wobble is found. The first crossing whose new slot's lord
 * gave the body a bindu is the answer. The slot the body stands in at the request instant is its initial state, not an
 * entry (§2.2).
 */
import type { AvContributor, CalcSettings, ChartResult, GeoPosition, JdUt, NextKakshyaBindu, NextKakshyaBinduRequest, Place, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { KAKSHYA_ORDER, kakshyaOf } from '@shared/astro/kakshya'
import { computeChart } from './chart'
import { ephemerisRange, siderealPosition } from './ephemeris'
import { mod, placeGeo } from './math'
import { CANCEL_CHECK_EVALS, ONE_MS_DAYS, sampleGrid, TransitError, type CancelSignal } from './transits'

/**
 * §2.3 [IMPL]: the search horizon H_B in days, above the longest time each body takes to gain a net +360° of sidereal
 * longitude over 1800–2399 (Su 366, Mo 27.5, Me 410, Ve 411, Ma 712, Ju 4369, Sa 10 913 d). So `next` is null only when
 * the ephemeris end clipped the search.
 */
export const NEXT_BINDU_HORIZON_DAYS: Readonly<Record<SevenPlanetId, number>> = { Su: 400, Mo: 30, Ma: 800, Me: 450, Ju: 4500, Ve: 450, Sa: 11200 }

/**
 * §2.4: the grid step in days. One step moves the body less than one kakṣyā (3°45′), so a monotonic sub-interval holds
 * at most one boundary: the Moon's topocentric 21.44 °/d gives 2.68° in 0.125 d; Mercury, the fastest planet, 2.2033°
 * in 1 d.
 */
export const KAKSHYA_GRID_DAYS: Readonly<Record<SevenPlanetId, number>> = { Su: 1, Mo: 0.125, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1 }

/**
 * §2.4.1 [IMPL]: the parallax-rate bound V_B in °/d, 1.25 times the largest |d(λtopo − λgeo)/dt| measured at each body's
 * closest approaches over the bundled range (Ma 0.0395, Me 0.0280, Ve 0.0585, Ju 0.00368, Sa 0.00200). Where the
 * geocentric speed is at least V_B the topocentric longitude moves the same way.
 */
export const PARALLAX_RATE_BOUND: Readonly<Record<'Ma' | 'Me' | 'Ve' | 'Ju' | 'Sa', number>> = { Ma: 0.05, Me: 0.035, Ve: 0.075, Ju: 0.005, Sa: 0.0025 }

/** §2.4.1: the sub-grid of a wobble interval, 64 steps of δ = 1/64 d (22.5 min; a power of two, so j·δ is exact). */
const WOBBLE_SUBGRID_STEPS = 64
export const WOBBLE_SUBGRID_DAYS = 1 / WOBBLE_SUBGRID_STEPS

/** §1: the kakṣyā classes, 8 per sign. */
const CLASSES = 96

/** §1 `kc(λ) = 8·sign + index`. */
function kakshyaClass(lon: number): number {
  const k = kakshyaOf(lon)
  return 8 * k.sign + k.index
}

/** §1: the motion predicate is located for Ma, Me, Ve, Ju and Sa; the Sun and Moon never turn. */
const turns = (body: SevenPlanetId): body is keyof typeof PARALLAX_RATE_BOUND => body !== 'Su' && body !== 'Mo'

function cancelled(): TransitError {
  return new TransitError('CANCELLED', 'The next-bindu search was cancelled')
}

/** §2.1 item 3: a finite instant inside the ephemeris range. */
function checkInstant(jdUt: number): void {
  if (!Number.isFinite(jdUt)) throw new TransitError('INVALID_INPUT', 'nextKakshyaBindu: jdUt must be a finite number')
  const r = ephemerisRange()
  if (jdUt < r.jdUtMin || jdUt > r.jdUtMax) throw new TransitError('DATE_OUT_OF_RANGE', 'nextKakshyaBindu: jdUt is outside the ephemeris range')
}

/** The part of a place an observer reads (`placeGeo`): φ, λ and the elevation, null being 0 m. */
type Observer = Pick<Place, 'lat' | 'lon' | 'elevation'>

/**
 * §2.1 item 4: an observer is an object with a finite latitude in [−90, 90], a finite longitude in [−180, 180] and an
 * elevation that is null or finite, as astro-core §4.1 PL-1 … PL-3 check a chart's place.
 */
function checkObserver(o: unknown): Observer {
  if (typeof o === 'object' && o !== null) {
    const { lat, lon, elevation } = o as Record<string, unknown>
    // |NaN| ≤ 90 and |±∞| ≤ 90 are false, so the bounds also refuse a non-finite angle
    const angles = typeof lat === 'number' && Math.abs(lat) <= 90 && typeof lon === 'number' && Math.abs(lon) <= 180
    if (angles && (elevation === null || (typeof elevation === 'number' && Number.isFinite(elevation)))) return { lat, lon, elevation }
  }
  throw new TransitError('INVALID_INPUT', 'nextKakshyaBindu: the observer is not a valid place')
}

/** A point of a piece: the instant and the chart's sidereal longitude there. */
interface Point {
  t: number
  lon: number
}

/** A grid sample: a point and the geocentric sidereal speed, whose sign is the motion predicate (0 for the Sun and Moon). */
interface Sample extends Point {
  speed: number
}

/**
 * The ephemeris access of one search (§1): positions with the chart's settings and observer; the motion predicate on
 * the geocentric sidereal speed, a separate call under topocentric positions (transits §2). Every evaluation is counted
 * for the cancel flag (§2.1 item 6).
 */
function makeSky(body: SevenPlanetId, settings: CalcSettings, geo: GeoPosition | null, signal: CancelSignal | undefined) {
  let evals = 0
  const count = (): void => {
    evals += 1
    if (evals % CANCEL_CHECK_EVALS === 0 && signal?.aborted === true) throw cancelled()
  }
  const topocentric = settings.core.positions.topocentric
  const geocentric: CalcSettings = topocentric ? { ...settings, core: { ...settings.core, positions: { ...settings.core.positions, topocentric: false } } } : settings
  const lonAt = (t: number): number => {
    count()
    return siderealPosition(t, body, settings, geo).lon
  }
  const retroAt = (t: number): boolean => {
    count()
    return siderealPosition(t, body, geocentric, null).speedLon < 0
  }
  /**
   * A grid sample: for the Sun and Moon the longitude only; for Ma–Sa one call under geocentric positions (its speed is
   * the predicate's), two under topocentric ones (the chart's longitude, then the geocentric speed).
   */
  const full = (t: number): Sample => {
    if (!turns(body)) return { t, lon: lonAt(t), speed: 0 }
    if (topocentric) {
      const lon = lonAt(t)
      count()
      return { t, lon, speed: siderealPosition(t, body, geocentric, null).speedLon }
    }
    count()
    const p = siderealPosition(t, body, settings, geo)
    return { t, lon: p.lon, speed: p.speedLon }
  }
  return { lonAt, retroAt, full, topocentric }
}

/** §2.4 `bisect` (transits §3.5, the reference bisection): the right end of the last bracket, within 1 ms of the change. */
function bisect<T>(a: number, b: number, pa: T, pred: (t: number) => T): number {
  let lo = a
  let hi = b
  while (hi - lo > ONE_MS_DAYS) {
    const m = (lo + hi) / 2
    if (pred(m) === pa) lo = m
    else hi = m
  }
  return hi
}

/**
 * §2.2–§2.4 on a given prastāra: the first entry of `body` after `jdUt` into a kakṣyā whose lord gave it a bindu
 * (`prastara[lord][sign] = 1`, the lord `As` reading the Lagna contributor's row), with the chart's settings snapshot
 * and observer (`geo`, used only under `core.positions.topocentric`). The tests feed PVR Chart 6's rows; the request
 * entry and the cross-check dump feed the chart's.
 */
export function nextKakshyaBinduFor(
  body: SevenPlanetId,
  prastara: Readonly<Record<AvContributor, readonly number[]>>,
  jdUt: JdUt,
  settings: CalcSettings,
  geo: GeoPosition | null,
  opts: { signal?: CancelSignal } = {},
): NextKakshyaBindu {
  checkInstant(jdUt)
  if (opts.signal?.aborted === true) throw cancelled()
  const t0 = jdUt
  const searchEnd = Math.min(t0 + NEXT_BINDU_HORIZON_DAYS[body], ephemerisRange().jdUtMax)
  const result = (next: NextKakshyaBindu['next']): NextKakshyaBindu => ({ body, jdUt: t0, searchEnd, next })
  if (!(searchEnd > t0)) return result(null) // §2.2: t₀ = jdUtMax, no ephemeris call

  const gaveBindu = (c: number): boolean => {
    const lord = KAKSHYA_ORDER[c % 8] as AvContributor
    return prastara[lord][Math.floor(c / 8)] === 1
  }
  const sky = makeSky(body, settings, geo, opts.signal)
  const wobbleBound = sky.topocentric && turns(body) ? PARALLAX_RATE_BOUND[body] : null
  const grid = sampleGrid(t0, searchEnd, t0, searchEnd, KAKSHYA_GRID_DAYS[body])
  let a = sky.full(grid[0] as number)
  for (let i = 1; i < grid.length; i++) {
    const b = sky.full(grid[i] as number)
    const inner: number[] = []
    // §2.4: a station (transits §3.3, the geocentric predicate) splits the grid interval; it is not an event
    const station = (a.speed < 0) !== (b.speed < 0)
    if (station) {
      const s = bisect(a.t, b.t, a.speed < 0, sky.retroAt)
      if (s < b.t) inner.push(s)
    }
    // §2.4.1: a wobble interval (topocentric Ma–Sa, a station or an end slower than V_B) is split on the sub-grid
    if (wobbleBound !== null && (station || Math.abs(a.speed) < wobbleBound || Math.abs(b.speed) < wobbleBound)) {
      for (let j = 1; j < WOBBLE_SUBGRID_STEPS; j++) {
        const t = a.t + j * WOBBLE_SUBGRID_DAYS
        if (!(t < b.t)) break
        inner.push(t)
      }
      inner.sort((p, q) => p - q)
    }
    const pts: Point[] = [a]
    for (const t of inner) if (t !== (pts[pts.length - 1] as Point).t) pts.push({ t, lon: sky.lonAt(t) })
    pts.push(b)
    for (let k = 1; k < pts.length; k++) {
      const x = pts[k - 1] as Point
      const y = pts[k] as Point
      const from = kakshyaClass(x.lon)
      const to = kakshyaClass(y.lon)
      if (from === to) continue
      const step = mod(to - from, CLASSES)
      if (step !== 1 && step !== CLASSES - 1) {
        throw new TransitError('INTERNAL', `nextKakshyaBindu: ${body} kakṣyā ${from} → ${to} between ${x.t} and ${y.t}: the step bounds of IR-AV §2.4 were violated`)
      }
      // §2.4: a crossing into a slot without a bindu is never returned, so it is not refined.
      if (!gaveBindu(to)) continue
      const e = bisect(x.t, y.t, from, (t) => kakshyaClass(sky.lonAt(t)))
      if (t0 < e && e < searchEnd) {
        const slot = to % 8
        return result({ jdUt: e, sign: Math.floor(to / 8), slot, lord: KAKSHYA_ORDER[slot] as AvContributor, motion: step === 1 ? 'direct' : 'retrograde' })
      }
    }
    a = b
  }
  return result(null)
}

/**
 * §2.2, §9: the search on a computed natal chart, with its prastāra and settings snapshot, observing under topocentric
 * positions from `observer`, else from the chart's place. The request entry and the cross-check dump (at the chart's
 * place) both search through here.
 */
export function nextKakshyaBinduOfChart(
  chart: ChartResult,
  body: SevenPlanetId,
  jdUt: JdUt,
  observer: Observer | null = null,
  opts: { signal?: CancelSignal } = {},
): NextKakshyaBindu {
  const geo = chart.settings.core.positions.topocentric ? placeGeo(observer ?? chart.input.place) : null
  return nextKakshyaBinduFor(body, chart.ashtakavarga.prastara[body], jdUt, chart.settings, geo, opts)
}

/** §2.1 item 1: the seven bodies with an aṣṭakavarga of their own. */
function sevenBody(body: unknown): SevenPlanetId | null {
  return SEVEN_PLANET_IDS.find((p) => p === body) ?? null
}

/**
 * IPC `nextKakshyaBindu` (§2.1, §8): refuses Rāhu and Ketu, an unknown birth time, an instant outside the ephemeris
 * range and an observer that is not a valid place, in that order; then computes the natal chart without birth-time
 * sensitivity and searches its prastāra with its settings snapshot, observing under topocentric positions from the
 * request's observer, else (absent or null) from the natal place (§2.2).
 */
export function nextKakshyaBindu(req: NextKakshyaBinduRequest, opts: { signal?: CancelSignal } = {}): NextKakshyaBindu {
  const body = sevenBody(req.body)
  if (body === null) throw new TransitError('INVALID_INPUT', `nextKakshyaBindu: ${String(req.body)} has no aṣṭakavarga of its own`)
  if (req.input.timeKnown === false) throw new TransitError('INVALID_INPUT', 'nextKakshyaBindu: the birth time is unknown')
  checkInstant(req.jdUt)
  const given: unknown = req.observer ?? null
  const observer = given === null ? null : checkObserver(given)
  return nextKakshyaBinduOfChart(computeChart(req.input, req.settings, { sensitivity: false }), body, req.jdUt, observer, opts)
}
