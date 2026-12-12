/**
 * GO4 `transitSeries` (with SU2 elongation) and PA1 `sunMoonSeries` (docs/spec/redesign/IR-SKY.md §2–§4; INSTRUMENTS-PORT
 * §5.3, §5.4). Owner IR-SKY.
 *
 * Each series is a list of patches of uniform samples, a value and its rate per day at each instant, on the
 * epoch-anchored grid of §2.1, with a declared maximum error. The instrument kit draws between two samples by cubic
 * Hermite (IK §3, IR-SKY §2.4) and never extrapolates. Every sample is the chart's own position function at that
 * instant (`siderealPosition`, astro-core §2–§3), except the true node's rate, a central difference (§3.2). A series is
 * not a motion state and not a boundary source (§3.7): stations, retrograde spans and crossing instants come from the
 * transit ledger.
 */
import type {
  BodySeries,
  CalcSettings,
  ElongationSeries,
  ElongPatch,
  EphemerisRange,
  GeoPosition,
  LonPatch,
  PlanetId,
  SeriesBasis,
  SunMoonPatch,
  SunMoonSeries,
  SunMoonSeriesRequest,
  TransitSeries,
  TransitSeriesRequest,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { effectiveCalendarAyanamsa } from '@shared/settings'
import { ephemerisRange, moonPhase, siderealPosition, type RawEcliptic } from './ephemeris'
import { norm, placeGeo, signedDiff } from './math'
import { calendarSettings } from './panchanga'
import { TRANSIT_MAX_WINDOW_DAYS, type CancelSignal } from './transits'

// ---------------------------------------------------------------------------------------------------
// Errors and limits (IR-SKY §2.3, §3.1)
// ---------------------------------------------------------------------------------------------------

export type SeriesErrorCode = 'INVALID_INPUT' | 'DATE_OUT_OF_RANGE' | 'CANCELLED'

/** Errors of this module; `code` is an EngineErrorCode (the IPC layer maps it). SE's own errors stay EphemerisError. */
export class SeriesError extends Error {
  readonly code: SeriesErrorCode
  constructor(code: SeriesErrorCode, message: string) {
    super(message)
    this.name = 'SeriesError'
    this.code = code
  }
}

/** §2.3: the cancel flag is read at least once every this many ephemeris evaluations. */
const CANCEL_CHECK_EVALS = 1000
/** §3.2: half the base of the true node's central difference, in days. */
const NODE_RATE_HALF_DAYS = 0.125

/** §3.3: the sample step in days by basis; the Moon has its own under topocentric positions. Powers of two (§2.1). */
const STEP_GEOCENTRIC = 1
const STEP_TOPOCENTRIC_MOON = 1 / 16
const STEP_TOPOCENTRIC = 1 / 4
/** §4.2: the Sun–Moon series step. */
const STEP_SUN_MOON = 1 / 4

/** §3.4: the declared error M_B of Su … Sa in degrees, per basis (constants, not measurements of a request; §11 D3). */
const MAX_ERROR_GEOCENTRIC: Readonly<Record<Exclude<PlanetId, 'Ra' | 'Ke'>, number>> = {
  Su: 1e-6,
  Mo: 5e-4,
  Ma: 2e-3,
  Me: 3e-3,
  Ju: 6e-3,
  Ve: 1.5e-3,
  Sa: 6e-3,
}
const MAX_ERROR_TOPOCENTRIC: Readonly<Record<Exclude<PlanetId, 'Ra' | 'Ke'>, number>> = {
  Su: 1e-4,
  Mo: 5e-4,
  Ma: 5e-4,
  Me: 1e-3,
  Ju: 2e-3,
  Ve: 5e-4,
  Sa: 2e-3,
}
/** §3.4: Rāhu and Ketu, by node type (the same in both bases). */
const MAX_ERROR_NODE: Readonly<Record<CalcSettings['core']['nodes']['type'], number>> = { mean: 1e-6, true: 5e-4 }

/** §4.5: the Sun–Moon series' declared errors (degrees for the angles, the fraction for `phaseK`). */
const SUN_MOON_MAX_ERROR_DEG = 1e-5
const SUN_MOON_MAX_ERROR_PHASE = 1e-6

// ---------------------------------------------------------------------------------------------------
// One computation's ephemeris access: the cancel flag and the evaluation counter (§2.3)
// ---------------------------------------------------------------------------------------------------

interface Ctx {
  signal: CancelSignal | undefined
  evals: number
}

function checkCancel(ctx: Ctx): void {
  if (ctx.signal !== undefined && ctx.signal.aborted) throw new SeriesError('CANCELLED', 'The series computation was cancelled')
}

/** The chart's position function P(t, B, s, geo) (§1), counted for the cancel check. */
function position(ctx: Ctx, t: number, body: PlanetId, settings: CalcSettings, geo: GeoPosition | null): RawEcliptic {
  ctx.evals += 1
  if (ctx.evals % CANCEL_CHECK_EVALS === 0) checkCancel(ctx)
  return siderealPosition(t, body, settings, geo)
}

// ---------------------------------------------------------------------------------------------------
// Inputs (§3.1, §4.1)
// ---------------------------------------------------------------------------------------------------

/**
 * §3.1, the engine's window checks for direct callers (the dump, the tests). Over IPC the IC validator refuses the same
 * windows first, every one with INVALID_INPUT. The longest window is the transit ledger's (transits §1.3).
 */
function checkWindow(startJdUt: number, endJdUt: number, range: EphemerisRange): void {
  if (!Number.isFinite(startJdUt) || !Number.isFinite(endJdUt)) {
    throw new SeriesError('INVALID_INPUT', 'The series window needs finite start and end instants')
  }
  if (!(startJdUt < endJdUt)) throw new SeriesError('INVALID_INPUT', 'The series window must end after it starts')
  if (endJdUt - startJdUt > TRANSIT_MAX_WINDOW_DAYS) throw new SeriesError('INVALID_INPUT', 'The series window is longer than 120 years')
  if (startJdUt < range.jdUtMin || endJdUt > range.jdUtMax) {
    throw new SeriesError(
      'DATE_OUT_OF_RANGE',
      `The series window JD_UT ${startJdUt}..${endJdUt} is outside the ephemeris range ${range.jdUtMin}..${range.jdUtMax}`,
    )
  }
}

/** §3.1: 1 … 9 distinct ids of CANON; returned in CANON order (§3.2: `series` lists them so, whatever the order asked). */
function checkBodies(bodies: readonly PlanetId[]): PlanetId[] {
  if (!Array.isArray(bodies) || bodies.length === 0 || bodies.length > PLANET_IDS.length) {
    throw new SeriesError('INVALID_INPUT', `The series needs 1 to ${PLANET_IDS.length} bodies`)
  }
  const set = new Set<PlanetId>()
  for (const b of bodies) {
    if (!PLANET_IDS.includes(b)) throw new SeriesError('INVALID_INPUT', `Unknown body ${String(b)}`)
    if (set.has(b)) throw new SeriesError('INVALID_INPUT', `Body ${b} is listed twice`)
    set.add(b)
  }
  return PLANET_IDS.filter((b) => set.has(b))
}

// ---------------------------------------------------------------------------------------------------
// The sampling grid (§2.1)
// ---------------------------------------------------------------------------------------------------

/** One patch of the grid: the `n` sample instants `t0 + j·stepDays`. */
interface GridPatch {
  t0: number
  stepDays: number
  n: number
}

/**
 * §2.1: the epoch-anchored grid of step `h` (a power of two, so every k·h is exact) over [S, E]: one uniform patch of
 * whole multiples of h, and at an end of the ephemeris range a two-sample edge patch from S or to E. On the uniform
 * patch a sample depends only on its instant, never on the window asked for.
 */
function grid(S: number, E: number, h: number, range: EphemerisRange): GridPatch[] {
  const k0 = Math.floor(S / h)
  const k1 = Math.ceil(E / h)
  const a = k0 * h >= range.jdUtMin ? k0 : k0 + 1
  const b = k1 * h <= range.jdUtMax ? k1 : k1 - 1
  const out: GridPatch[] = []
  if (a * h > S) out.push({ t0: S, stepDays: a * h - S, n: 2 })
  if (b > a) out.push({ t0: a * h, stepDays: h, n: b - a + 1 })
  if (b * h < E) out.push({ t0: b * h, stepDays: E - b * h, n: 2 })
  return out
}

/** The sample instants of a patch, by the kit's own expression `t0 + j·stepDays` (§2.1). */
function instants(p: GridPatch): number[] {
  const out: number[] = []
  for (let j = 0; j < p.n; j++) out.push(p.t0 + j * p.stepDays)
  return out
}

// ---------------------------------------------------------------------------------------------------
// GO4 transitSeries and SU2 elongation (§3)
// ---------------------------------------------------------------------------------------------------

interface Sample {
  lon: number
  speed: number
}

/** §3.3: B's step in days. */
function stepOf(body: PlanetId, topocentric: boolean): number {
  if (!topocentric) return STEP_GEOCENTRIC
  return body === 'Mo' ? STEP_TOPOCENTRIC_MOON : STEP_TOPOCENTRIC
}

/** §3.4: M_B, a constant of (body, basis, node type). */
function maxErrorOf(body: PlanetId, settings: CalcSettings): number {
  if (body === 'Ra' || body === 'Ke') return MAX_ERROR_NODE[settings.core.nodes.type]
  return (settings.core.positions.topocentric ? MAX_ERROR_TOPOCENTRIC : MAX_ERROR_GEOCENTRIC)[body]
}

/**
 * IPC `transitSeries` (GO4 with SU2; IR-SKY §3): the requested grahas' sidereal longitudes and speeds over
 * [startJdUt, endJdUt] on the chart's own settings (ayanāṃśa, node type, topocentric positions with the natal place as
 * the observer; T §1.2), and with `elongation` each one's elongation from the Sun at its own instants. The birth instant
 * is not read (§3.8).
 */
export function transitSeries(req: TransitSeriesRequest, opts: { signal?: CancelSignal } = {}): TransitSeries {
  const range = ephemerisRange()
  const S = req.startJdUt
  const E = req.endJdUt
  checkWindow(S, E, range)
  const bodies = checkBodies(req.bodies)
  const ctx: Ctx = { signal: opts.signal, evals: 0 }
  checkCancel(ctx)
  const settings = req.settings
  const topocentric = settings.core.positions.topocentric
  const geo = topocentric ? placeGeo(req.input.place) : null
  const P = (t: number, body: PlanetId): RawEcliptic => position(ctx, t, body, settings, geo)

  /** §3.2 Rāhu: the chart's values; with the true node the speed is the central difference, one-sided at a range end. */
  const rahu = (t: number): Sample => {
    const p = P(t, 'Ra')
    if (settings.core.nodes.type === 'mean') return { lon: p.lon, speed: p.speedLon }
    const lo = Math.max(t - NODE_RATE_HALF_DAYS, range.jdUtMin)
    const hi = Math.min(t + NODE_RATE_HALF_DAYS, range.jdUtMax)
    return { lon: p.lon, speed: signedDiff(P(hi, 'Ra').lon, P(lo, 'Ra').lon) / (hi - lo) }
  }
  /** §3.5: the Sun at any instant of the basis, each instant evaluated once (its own series and every elongation). */
  const sunAt = new Map<number, Sample>()
  const sun = (t: number): Sample => {
    let s = sunAt.get(t)
    if (s === undefined) {
      const p = P(t, 'Su')
      s = { lon: p.lon, speed: p.speedLon }
      sunAt.set(t, s)
    }
    return s
  }
  const sampleOf = (body: Exclude<PlanetId, 'Ke'>, t: number): Sample => {
    if (body === 'Su') return sun(t)
    if (body === 'Ra') return rahu(t)
    const p = P(t, body)
    return { lon: p.lon, speed: p.speedLon }
  }
  const lonPatches = (body: Exclude<PlanetId, 'Ke'>): LonPatch[] =>
    grid(S, E, stepOf(body, topocentric), range).map((g) => {
      const samples = instants(g).map((t) => sampleOf(body, t))
      return { t0: g.t0, stepDays: g.stepDays, n: g.n, lon: samples.map((x) => x.lon), speed: samples.map((x) => x.speed) }
    })

  // §3.2 Ketu: Rāhu's samples at the same instants (one grid: the same step), λ + 180° with Rāhu's speed.
  let rahuPatches: LonPatch[] | null = null
  const patchesOf = (body: PlanetId): LonPatch[] => {
    if (body === 'Ra' || body === 'Ke') {
      rahuPatches ??= lonPatches('Ra')
      if (body === 'Ra') return rahuPatches
      return rahuPatches.map((p) => ({ ...p, lon: p.lon.map((x) => norm(x + 180)), speed: [...p.speed] }))
    }
    return lonPatches(body)
  }

  const series: BodySeries[] = []
  for (const body of bodies) {
    checkCancel(ctx)
    series.push({ body, patches: patchesOf(body), maxErrorDeg: maxErrorOf(body, settings) })
  }

  let elongation: ElongationSeries[] | null = null
  if (req.elongation === true) {
    elongation = []
    for (const s of series) {
      if (s.body === 'Su') continue
      checkCancel(ctx)
      const patches = s.patches.map((p): ElongPatch => {
        const suns = instants(p).map(sun)
        return {
          t0: p.t0,
          stepDays: p.stepDays,
          n: p.n,
          e: p.lon.map((lon, j) => signedDiff(lon, suns[j]!.lon)),
          eRate: p.speed.map((speed, j) => speed - suns[j]!.speed),
        }
      })
      elongation.push({ body: s.body, patches, maxErrorDeg: s.maxErrorDeg + maxErrorOf('Su', settings) })
    }
  }

  const basis: SeriesBasis = {
    ayanamsa: settings.core.ayanamsa.mode,
    nodes: settings.core.nodes.type,
    topocentric,
  }
  return { start: S, end: E, basis, series, elongation }
}

// ---------------------------------------------------------------------------------------------------
// PA1 sunMoonSeries (§4)
// ---------------------------------------------------------------------------------------------------

const DEG = Math.PI / 180

/**
 * §4.4: the rate per day of the illuminated fraction k = (1 + cos i)/2 of the Moon, from the geocentric positions of the
 * Sun (λ☉, β☉, R) and the Moon (λ☾, β☾, D) and their rates (degrees per day, AU per day):
 * k̇ = [R²(D·c − R)·ċ + R²(1 − c²)·Ḋ − R·D·(1 − c²)·Ṙ] / (2ρ³), c = uM·uS, ρ = √(R² + D² − 2RDc).
 */
export function phaseKRate(sun: RawEcliptic, moon: RawEcliptic): number {
  const unit = (p: RawEcliptic): [number, number, number] => {
    const l = p.lon * DEG
    const b = p.lat * DEG
    return [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]
  }
  const unitRate = (p: RawEcliptic): [number, number, number] => {
    const l = p.lon * DEG
    const b = p.lat * DEG
    const lr = p.speedLon * DEG
    const br = p.speedLat * DEG
    return [
      lr * (-Math.cos(b) * Math.sin(l)) + br * (-Math.sin(b) * Math.cos(l)),
      lr * (Math.cos(b) * Math.cos(l)) + br * (-Math.sin(b) * Math.sin(l)),
      br * Math.cos(b),
    ]
  }
  const [mx, my, mz] = unit(moon)
  const [sx, sy, sz] = unit(sun)
  const [mdx, mdy, mdz] = unitRate(moon)
  const [sdx, sdy, sdz] = unitRate(sun)
  const c = mx * sx + my * sy + mz * sz
  const cDot = mdx * sx + mdy * sy + mdz * sz + (mx * sdx + my * sdy + mz * sdz)
  const R = sun.distanceAu
  const D = moon.distanceAu
  const rho = Math.sqrt(R * R + D * D - 2 * R * D * c)
  return (R * R * (D * c - R) * cDot + R * R * (1 - c * c) * moon.speedDistAu - R * D * (1 - c * c) * sun.speedDistAu) / (2 * rho * rho * rho)
}

/**
 * IPC `sunMoonSeries` (PA1; IR-SKY §4): the Sun, the Moon, the tithi angle, the yoga angle and the illuminated fraction
 * over [startJdUt, endJdUt], every 1/4 day, in the pañcāṅga's calendar basis: geocentric, with the calendar ayanāṃśa
 * (panchanga §2.5.1 calSettings). `place` is not read: the series is the same at every place (§4.1, §11 D5).
 */
export function sunMoonSeries(req: SunMoonSeriesRequest, opts: { signal?: CancelSignal } = {}): SunMoonSeries {
  const range = ephemerisRange()
  const S = req.startJdUt
  const E = req.endJdUt
  checkWindow(S, E, range)
  const ctx: Ctx = { signal: opts.signal, evals: 0 }
  checkCancel(ctx)
  const cs = calendarSettings(req.settings)
  const patches = grid(S, E, STEP_SUN_MOON, range).map((g): SunMoonPatch => {
    const p: SunMoonPatch = {
      t0: g.t0,
      stepDays: g.stepDays,
      n: g.n,
      sunLon: [],
      sunSpeed: [],
      moonLon: [],
      moonSpeed: [],
      elong: [],
      elongRate: [],
      yogaSum: [],
      yogaRate: [],
      phaseK: [],
      phaseKRate: [],
    }
    for (const t of instants(g)) {
      const su = position(ctx, t, 'Su', cs, null)
      const mo = position(ctx, t, 'Mo', cs, null)
      p.sunLon.push(su.lon)
      p.sunSpeed.push(su.speedLon)
      p.moonLon.push(mo.lon)
      p.moonSpeed.push(mo.speedLon)
      p.elong.push(norm(mo.lon - su.lon))
      p.elongRate.push(mo.speedLon - su.speedLon)
      p.yogaSum.push(norm(su.lon + mo.lon))
      p.yogaRate.push(su.speedLon + mo.speedLon)
      p.phaseK.push(moonPhase(su, mo, 'geocentric').illuminatedFraction)
      p.phaseKRate.push(phaseKRate(su, mo))
    }
    return p
  })
  return {
    start: S,
    end: E,
    calendarAyanamsa: effectiveCalendarAyanamsa(req.settings),
    topocentric: false,
    patches,
    maxErrorDeg: SUN_MOON_MAX_ERROR_DEG,
    maxErrorPhase: SUN_MOON_MAX_ERROR_PHASE,
  }
}
