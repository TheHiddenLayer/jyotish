/**
 * Swiss Ephemeris wrapper (spec astro-core §1–3, §5–7). The ONLY engine module that calls sweph.
 *
 * Contracts:
 * - `initEphemeris(path)` must be called once before anything else (idempotent for the same path).
 * - Every function is a pure function of (jdUt, geo, settings): the SE sidereal mode (and topocentric position) is
 *   set at the start of every call, never relied upon from earlier calls (astro-core §1.1).
 * - SE state is process-global; all calls here are synchronous, so they are serialised by the single JS thread.
 *   Callers must not interleave calls from worker threads.
 * - Moshier fallback is NEVER accepted: a returned flag lacking SEFLG_SWIEPH, or an SE error text mentioning a
 *   missing file / Moshier, raises EphemerisError (astro-core §1.3).
 * - Every SE call asserts jdUtMin ≤ jdUt ≤ jdUtMax of `ephemerisRange()`, the range of the files present (astro-core
 *   §1.3, §1.3.1).
 * - SE_SIDBIT_PREC_ORIG (8192) is never used (astro-core §1.1).
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  calc,
  calc_ut,
  close as sweClose,
  constants as C,
  deltat,
  fixstar2_ut,
  get_ayanamsa_ex,
  get_ayanamsa_ex_ut,
  houses_ex2,
  julday,
  pheno_ut,
  revjul,
  rise_trans,
  rise_trans_true_hor,
  set_delta_t_userdef,
  set_ephe_path,
  set_sid_mode,
  set_topo,
  sidtime,
  utc_to_jd,
  version as sweVersion,
} from 'sweph'
import type {
  BhavaHouses,
  BhavaSystem,
  BodyPosition,
  BodyPositions,
  CalcSettings,
  ChartWarning,
  CivilDate,
  CombustionInfo,
  EphemerisRange,
  GeoPosition,
  HouseNumber,
  HousesResult,
  LagnaPosition,
  MoonBodyPosition,
  MoonEvent,
  MoonEventKind,
  MoonPhase,
  PlanetId,
  PointId,
  SunriseDefinition,
  SunTimes,
} from '@shared/types'
import { AYANAMSA_SE_ID, MEAN_DAILY_MOTION } from '@shared/constants'
import { arc, findRootsInRange, mod, nakshatraOf, norm, signedDiff, splitLongitude } from './math'
import { effectiveChalitSystem } from './settings'

// ---------------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------------

export type EphemerisErrorCode = 'EPHEMERIS_FILE' | 'EPHEMERIS_ERROR' | 'DATE_OUT_OF_RANGE' | 'INTERNAL'

export class EphemerisError extends Error {
  readonly code: EphemerisErrorCode
  constructor(code: EphemerisErrorCode, message: string) {
    super(message)
    this.name = 'EphemerisError'
    this.code = code
  }
}

// ---------------------------------------------------------------------------------------------------
// Initialisation and guards (astro-core §1.1, §1.3)
// ---------------------------------------------------------------------------------------------------

/** spec astro-core §1.3: the forbidden sticky bit. */
const SIDBIT_PREC_ORIG = 8192

let ephePath: string | null = null
let range: EphemerisRange | null = null

/**
 * astro-core §1.1, §1.3.1: set the ephemeris path (a directory holding at least `sepl_18.se1` and `semo_18.se1`) and
 * derive the usable range of the files present (`ephemerisRange()`). Idempotent for the same path; a different path
 * closes SE first so no cached file handle survives. Throws `EPHEMERIS_FILE` (naming the path) when block 18 is
 * missing or unusable: the app never starts on Moshier.
 */
export function initEphemeris(path: string): void {
  if (ephePath === path && range !== null) return
  ephePath = null
  range = null
  const missing = blockFiles(18).filter((f) => !existsSync(join(path, f)))
  if (missing.length > 0) {
    throw new EphemerisError('EPHEMERIS_FILE', `Swiss Ephemeris files not usable at ${path}: ${missing.join(', ')} not found`)
  }
  seGeneration += 1 // withEphemerisMemo: results computed under an earlier path are never reused
  sweClose() // drop any file handle / state from an earlier path (sid mode is re-set before every computation)
  set_ephe_path(path)
  // Self-test (astro-core §1.3): the Sun at J2000 must come from the SE files, not Moshier.
  const r = calc_ut(2451545.0, C.SE_SUN, C.SEFLG_SWIEPH)
  if (r.flag < 0 || (r.flag & C.SEFLG_SWIEPH) === 0) {
    throw new EphemerisError('EPHEMERIS_FILE', `Swiss Ephemeris files not usable at ${path}: ${r.error}`)
  }
  const derived = deriveEphemerisRange(path)
  // The bisection made SE fall back to Moshier outside the files; start the app from a clean SE state.
  sweClose()
  set_ephe_path(path)
  ephePath = path
  range = derived
}

export function isEphemerisInitialised(): boolean {
  return ephePath !== null
}

/** Swiss Ephemeris library version (e.g. "2.10.04"). */
export function swissEphemerisVersion(): string {
  return sweVersion()
}

function requireInit(): void {
  if (ephePath === null) throw new EphemerisError('EPHEMERIS_FILE', 'initEphemeris(path) has not been called')
}

// ---------------------------------------------------------------------------------------------------
// The usable range of the files present (astro-core §1.3.1)
// ---------------------------------------------------------------------------------------------------

/** The planetary and Moon files of 600-year block NN (SE-GEN 2.1.1; the asteroid file is not required). */
function blockFiles(nn: number): string[] {
  const s = String(nn).padStart(2, '0')
  return [`sepl_${s}.se1`, `semo_${s}.se1`]
}

/** astro-core §1.3.1 item 1: block NN is present when both its files exist (existence only: no hash, no header). */
function blockPresent(dir: string, nn: number): boolean {
  return blockFiles(nn).every((f) => existsSync(join(dir, f)))
}

/** Bodies whose file coverage bounds the range (§1.3.1 item 3; the mean node is analytical and always reports SWIEPH). */
const RANGE_BODIES: readonly number[] = [C.SE_SUN, C.SE_MOON, C.SE_MERCURY, C.SE_VENUS, C.SE_MARS, C.SE_JUPITER, C.SE_SATURN, C.SE_TRUE_NODE]

/** §1.3.1 item 3: every body comes from the files at JD UT t. */
function filesCover(t: number): boolean {
  return RANGE_BODIES.every((b) => {
    const r = calc_ut(t, b, C.SEFLG_SWIEPH | C.SEFLG_SPEED)
    return r.flag >= 0 && (r.flag & C.SEFLG_SWIEPH) !== 0
  })
}

/** julday at 0h of 1 January of `year`, Gregorian from 1600 and Julian before (SE `gen_filename_range`, sweph.c). */
function blockEdgeJdTt(year: number): number {
  return julday(year, 1, 1, 0, year >= 1600 ? C.SE_GREG_CAL : C.SE_JUL_CAL)
}

/** The Gregorian date of a JD that ends in .5 (0h UT). */
function gregorianDateOf(jd0h: number): CivilDate {
  const d = revjul(jd0h, C.SE_GREG_CAL)
  return { year: d.year, month: d.month, day: d.day }
}

/** astro-core §1.3.1 items 1–5, for an SE already pointed at `dir`. */
function deriveEphemerisRange(dir: string): EphemerisRange {
  const internal = (msg: string): EphemerisError => new EphemerisError('INTERNAL', `ephemerisRange: ${msg} (astro-core §1.3.1)`)
  // Items 1–2: the maximal run of present blocks that contains 18 (two-digit NN, multiples of 6).
  let lo = 18
  while (lo - 6 >= 0 && blockPresent(dir, lo - 6)) lo -= 6
  let hi = 18
  while (hi + 6 <= 96 && blockPresent(dir, hi + 6)) hi += 6
  const blocks: number[] = []
  for (let nn = lo; nn <= hi; nn += 6) blocks.push(nn)
  const ts = blockEdgeJdTt(100 * lo)
  const te = blockEdgeJdTt(100 * hi + 600)
  // Item 3: bisect the usable UT ends; round inward to 0.001 d.
  let a = ts - 1
  let b = ts + 1
  if (filesCover(a) || !filesCover(b)) throw internal(`unexpected file coverage around the start JD TT ${ts}`)
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    if (filesCover(m)) b = m
    else a = m
  }
  const jdUtMin = Math.ceil(b * 1000) / 1000
  a = te - 1
  b = te + 1
  if (!filesCover(a) || filesCover(b)) throw internal(`unexpected file coverage around the end JD TT ${te}`)
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    if (filesCover(m)) a = m
    else b = m
  }
  const jdUtMax = Math.floor(a * 1000) / 1000
  if (!(ts < jdUtMin && jdUtMin < ts + 0.1 && te - 0.1 < jdUtMax && jdUtMax < te)) {
    throw internal(`usable bounds ${jdUtMin}..${jdUtMax} are not just inside the nominal ${ts}..${te}`)
  }
  // Item 4: civil limits keep 30 days to the usable range (0h UT dates end in .5).
  const firstDay = Math.ceil(jdUtMin + 30 - 0.5) + 0.5 // earliest J with J ≥ jdUtMin + 30
  const lastDay = Math.floor(jdUtMax - 30 - 1 - 0.5) + 0.5 // latest J with J + 1 ≤ jdUtMax − 30
  return Object.freeze({
    blocks: Object.freeze(blocks),
    nominalJdTt: Object.freeze([ts, te] as const),
    jdUtMin,
    jdUtMax,
    civilMin: Object.freeze(gregorianDateOf(firstDay)),
    civilMax: Object.freeze(gregorianDateOf(lastDay)),
  })
}

/**
 * astro-core §1.3.1: the usable range of the ephemeris files found by `initEphemeris` (frozen, computed once per path).
 * Throws INTERNAL before `initEphemeris`.
 */
export function ephemerisRange(): EphemerisRange {
  if (range === null) throw new EphemerisError('INTERNAL', 'ephemerisRange() before initEphemeris(path) (astro-core §1.3.1)')
  return range
}

/** "1800-01-01 01:09 UT" for a JD UT (messages only). */
function utText(jdUt: number): string {
  const d = revjul(jdUt, C.SE_GREG_CAL)
  const min = Math.floor(d.hour * 60 + 1e-9)
  const p2 = (n: number): string => String(n).padStart(2, '0')
  return `${d.year}-${p2(d.month)}-${p2(d.day)} ${p2(Math.floor(min / 60))}:${p2(min % 60)} UT`
}

/** astro-core §1.3, §1.3.1: every internal SE call asserts jdUtMin ≤ jdUt ≤ jdUtMax of `ephemerisRange()`. */
export function assertJdUtInRange(jdUt: number, what = 'instant'): void {
  const r = ephemerisRange()
  if (!Number.isFinite(jdUt) || jdUt < r.jdUtMin || jdUt > r.jdUtMax) {
    throw new EphemerisError(
      'DATE_OUT_OF_RANGE',
      `${what} JD_UT ${jdUt} is outside the ephemeris range ${r.jdUtMin}..${r.jdUtMax} (${utText(r.jdUtMin)} .. ${utText(r.jdUtMax)})`,
    )
  }
}

/** astro-core §1.3: flag < 0 → error; flag without SEFLG_SWIEPH → Moshier fallback → error. */
function checkEphemerisFlag(flag: number, error: string, what: string): void {
  if (flag < 0) throw new EphemerisError('EPHEMERIS_ERROR', `${what}: ${error || 'Swiss Ephemeris error'}`)
  if ((flag & C.SEFLG_SWIEPH) === 0) {
    throw new EphemerisError('EPHEMERIS_FILE', `${what}: Swiss Ephemeris file not used: ${error}`)
  }
}

/** astro-core §1.3: for SE functions whose flag carries no ephemeris bits, a "not found"/"Moshier" text is fatal. */
function checkErrorText(error: string, what: string): void {
  if (error && (/not found/i.test(error) || /moshier/i.test(error))) {
    throw new EphemerisError('EPHEMERIS_FILE', `${what}: ${error}`)
  }
}

// ---------------------------------------------------------------------------------------------------
// Sidereal mode (astro-core §1.1, §2.3–2.4)
// ---------------------------------------------------------------------------------------------------

/** The last Δψ(t0) computed: a memo of a pure function of t0 (SE's nutation model needs no file and no state). */
let nutationMemo: { jdTt: number; dpsi: number } | null = null

/**
 * astro-core §2.4.1: SE's nutation in longitude Δψ (degrees) at JD TT t0, `swe_calc(t0, SE_ECL_NUT).data[2]`. It
 * equals get_ayanamsa_ex(t0, SWIEPH) − get_ayanamsa_ex(t0, SWIEPH|NONUT) under any sidereal mode (to 2e-12°) and needs
 * no sidereal mode set.
 */
export function nutationInLongitudeTt(jdTt: number): number {
  requireInit()
  if (nutationMemo !== null && nutationMemo.jdTt === jdTt) return nutationMemo.dpsi
  if (!Number.isFinite(jdTt)) throw new EphemerisError('INTERNAL', `nutation at a non-finite JD TT ${jdTt}`)
  const r = calc(jdTt, C.SE_ECL_NUT, C.SEFLG_SWIEPH)
  if (r.flag < 0) throw new EphemerisError('EPHEMERIS_ERROR', `calc(ECL_NUT): ${r.error || 'Swiss Ephemeris error'}`)
  const dpsi = at(r.data as number[], 2)
  nutationMemo = { jdTt, dpsi }
  return dpsi
}

/**
 * astro-core §1.1: set the sidereal mode at the start of every computation (global SE state). USER mode (§2.4.1; SE-PRG
 * 11.1): SE reads `ayan_t0` as the MEAN ayanāṃśa at t0, so a value of kind 'true' is passed as V − Δψ(t0).
 */
export function applySiderealMode(settings: CalcSettings): number {
  requireInit()
  const a = settings.core.ayanamsa
  const id = AYANAMSA_SE_ID[a.mode]
  if ((id & SIDBIT_PREC_ORIG) !== 0) throw new EphemerisError('INTERNAL', 'SE_SIDBIT_PREC_ORIG must never be used')
  // SE-PRG 11.1: t0/ayan_t0 are used only for SE_SIDM_USER.
  if (a.mode === 'USER') {
    const ayanT0 = a.userAyanT0Kind === 'true' ? a.userAyanT0Deg - nutationInLongitudeTt(a.userT0JdTt) : a.userAyanT0Deg
    set_sid_mode(id, a.userT0JdTt, ayanT0)
    seState.sid = `${id}|${a.userT0JdTt}|${ayanT0}`
  } else {
    set_sid_mode(id, 0, 0)
    seState.sid = `${id}|0|0`
  }
  return id
}

/** astro-core §2.1: topocentric positions only when the setting is on; returns the extra calc flag. */
function applyTopo(settings: CalcSettings, geo: GeoPosition | null): number {
  if (!settings.core.positions.topocentric) return 0
  if (geo === null) throw new EphemerisError('INTERNAL', 'topocentric positions need a geographic position')
  set_topo(geo.lon, geo.lat, geo.elevation)
  seState.topo = `${geo.lon}|${geo.lat}|${geo.elevation}`
  return C.SEFLG_TOPOCTR
}

// ---------------------------------------------------------------------------------------------------
// Result memo of the cross-check dump (withEphemerisMemo)
// ---------------------------------------------------------------------------------------------------

/**
 * The SE state this module last set, mirrored for the memo key: the sidereal mode (`set_sid_mode` arguments) and the
 * topocentric observer (`set_topo` arguments; null when unknown, i.e. after a `rise_trans` search, which sets its own).
 */
const seState: { sid: string; topo: string | null } = { sid: '', topo: null }
/** Bumped when every SE result may change: the ephemeris path (initEphemeris) and the ΔT model (withUserDeltaT). */
let seGeneration = 0

interface CalcResult {
  data: number[]
  flag: number
}

interface EphemerisMemo {
  generation: number
  /** calc_ut results: key `ipl|flags|sidereal mode|observer` → (jdUt → result). */
  calc: Map<string, Map<number, CalcResult>>
  /** rise_trans results: key of every argument but the start → (jdStartUt → event or null). */
  rise: Map<string, Map<number, number | null>>
}

let seMemo: EphemerisMemo | null = null

function memoSlot<V>(table: Map<string, Map<number, V>>, key: string): Map<number, V> {
  let slot = table.get(key)
  if (slot === undefined) {
    slot = new Map()
    table.set(key, slot)
  }
  return slot
}

/**
 * CROSS-CHECK HARNESS ONLY (test/integration/dump-runner.ts; never called on the app path).
 *
 * Runs `fn` with a memo of the `calc_ut` and `rise_trans` results it obtains, so a call repeated with the same
 * arguments under the same SE state returns the first result instead of calling SE again. A dump case evaluates the
 * same instants in several sections (the birth day's sunrises, the year start, the pañcāṅga element ends): about a third
 * of its SE calls repeat one made earlier in the case. Every function here sets the state it depends on before calling
 * SE (module contract), and the key holds that state: the sidereal mode for a sidereal call, the observer for a
 * topocentric one (unknown after a rise search, which then bypasses the memo), and the generation (ephemeris path,
 * ΔT model). Every check (range, flag, error text) runs as without the memo, before a result is stored, so results and
 * errors are those of the uncached calls. Nested calls share the outer memo; it is dropped when the outermost returns.
 */
export function withEphemerisMemo<T>(fn: () => T): T {
  requireInit()
  if (seMemo !== null) return fn()
  seMemo = { generation: seGeneration, calc: new Map(), rise: new Map() }
  try {
    return fn()
  } finally {
    seMemo = null
  }
}

// ---------------------------------------------------------------------------------------------------
// Bodies (astro-core §2, §3, §7.1, §7.3)
// ---------------------------------------------------------------------------------------------------

/** SE body ids. Ketu has none: it is derived from Rahu (astro-core §3.1). */
const SE_BODY: Readonly<Record<Exclude<PlanetId, 'Ke'>, number>> = {
  Su: C.SE_SUN,
  Mo: C.SE_MOON,
  Ma: C.SE_MARS,
  Me: C.SE_MERCURY,
  Ju: C.SE_JUPITER,
  Ve: C.SE_VENUS,
  Sa: C.SE_SATURN,
  Ra: C.SE_MEAN_NODE, // replaced by SE_TRUE_NODE when nodes.type = true
}

function seBodyId(body: Exclude<PlanetId, 'Ke'>, settings: CalcSettings): number {
  if (body === 'Ra') return settings.core.nodes.type === 'true' ? C.SE_TRUE_NODE : C.SE_MEAN_NODE // astro-core §3.2
  return SE_BODY[body]
}

/** spec astro-core §1.2: sidereal ecliptic longitude/latitude/speed flags. */
export const FLAGS_SIDEREAL = C.SEFLG_SWIEPH | C.SEFLG_SPEED | C.SEFLG_SIDEREAL
/** spec astro-core §1.2: declination / RA (true equator of date), WITHOUT SEFLG_SIDEREAL. */
export const FLAGS_EQUATORIAL = C.SEFLG_SWIEPH | C.SEFLG_SPEED | C.SEFLG_EQUATORIAL

export interface RawEcliptic {
  lon: number
  lat: number
  distanceAu: number
  speedLon: number
  speedLat: number
  /** Rate of change of `distanceAu`, AU per day (swe_calc_ut's xx[5]); Ketu's is Rāhu's (IR-SKY.md §10 R1). */
  speedDistAu: number
  /** Flag returned by SE (contains SEFLG_SWIEPH). */
  flag: number
}

function calcChecked(jdUt: number, ipl: number, flags: number, what: string): CalcResult {
  assertJdUtInRange(jdUt, what)
  let slot: Map<number, CalcResult> | null = null
  const topo = (flags & C.SEFLG_TOPOCTR) !== 0
  if (seMemo !== null && seMemo.generation === seGeneration && !(topo && seState.topo === null)) {
    const sid = (flags & C.SEFLG_SIDEREAL) !== 0 ? seState.sid : ''
    slot = memoSlot(seMemo.calc, `${ipl}|${flags}|${sid}|${topo ? seState.topo : ''}`)
    const hit = slot.get(jdUt)
    if (hit !== undefined) return hit
  }
  const r = calc_ut(jdUt, ipl, flags)
  checkEphemerisFlag(r.flag, r.error, what)
  const out: CalcResult = { data: r.data as number[], flag: r.flag }
  slot?.set(jdUt, out)
  return out
}

function at(arr: readonly number[], i: number): number {
  const v = arr[i]
  if (v === undefined || !Number.isFinite(v)) throw new EphemerisError('INTERNAL', `SE returned no value at index ${i}`)
  return v
}

/**
 * Sidereal ecliptic position of one body (astro-core §1.2, §2.2, §2.7). Rahu and Ketu lie on the ecliptic: latitude and
 * latitude speed exactly +0 (SE returns round-off near 1e-16). Ketu = Rahu + 180°, same longitude speed and distance
 * (astro-core §3.1). Sets the sidereal mode itself.
 */
export function siderealPosition(
  jdUt: number,
  body: PlanetId,
  settings: CalcSettings,
  geo: GeoPosition | null = null,
): RawEcliptic {
  applySiderealMode(settings)
  const topo = applyTopo(settings, geo)
  return siderealPositionNoSetup(jdUt, body, settings, topo)
}

function siderealPositionNoSetup(jdUt: number, body: PlanetId, settings: CalcSettings, topoFlag: number): RawEcliptic {
  if (body === 'Ke') {
    const ra = siderealPositionNoSetup(jdUt, 'Ra', settings, topoFlag)
    // spec astro-core §3.1, §2.7: λ_Ketu = norm(λ_Rahu + 180), latitude +0, speed = Rahu's (same sign).
    return { lon: norm(ra.lon + 180), lat: 0, distanceAu: ra.distanceAu, speedLon: ra.speedLon, speedLat: 0, speedDistAu: ra.speedDistAu, flag: ra.flag }
  }
  const { data, flag } = calcChecked(jdUt, seBodyId(body, settings), FLAGS_SIDEREAL | topoFlag, `calc_ut(${body})`)
  // spec astro-core §2.7: a node is a point of the ecliptic, so its latitude and latitude speed are the literal +0.
  const node = body === 'Ra'
  return {
    lon: norm(at(data, 0)),
    lat: node ? 0 : at(data, 1),
    distanceAu: at(data, 2),
    speedLon: at(data, 3),
    speedLat: node ? 0 : at(data, 4),
    speedDistAu: at(data, 5),
    flag,
  }
}

/** Sidereal longitude only (fast path for root finders in panchanga etc.). Sets the sidereal mode itself. */
export function siderealLongitude(jdUt: number, body: PlanetId, settings: CalcSettings): number {
  return siderealPosition(jdUt, body, settings, null).lon
}

/** True obliquity of the ecliptic (deg) from SE_ECL_NUT (data[0]). */
export function trueObliquity(jdUt: number): number {
  requireInit()
  const { data } = calcChecked(jdUt, C.SE_ECL_NUT, C.SEFLG_SWIEPH, 'calc_ut(ECL_NUT)')
  return at(data, 0)
}

export interface Equatorial {
  /** Right ascension, degrees [0, 360). */
  ra: number
  /** Declination, degrees. */
  dec: number
}

/**
 * Right ascension and declination, true equator and equinox of date (astro-core §1.2, §7.3), WITHOUT the sidereal
 * flag. `declination.mode = eclipticPoint` replaces δ by asin(sin ε · sin λ_trop) (latitude ignored).
 * Ketu: RA + 180°, δ negated (it is the antipodal ecliptic point of Rahu; nodes have latitude 0).
 */
export function equatorialPosition(
  jdUt: number,
  body: PlanetId,
  settings: CalcSettings,
  geo: GeoPosition | null = null,
): Equatorial {
  requireInit()
  const topo = applyTopo(settings, geo)
  const self: Exclude<PlanetId, 'Ke'> = body === 'Ke' ? 'Ra' : body
  const { data } = calcChecked(jdUt, seBodyId(self, settings), FLAGS_EQUATORIAL | topo, `calc_ut(${body}, EQUATORIAL)`)
  let ra = norm(at(data, 0))
  let dec = at(data, 1)
  if (settings.core.declination.mode === 'eclipticPoint') {
    // spec astro-core §7.3: δ = asin(sin ε · sin λ_trop)
    const trop = calcChecked(jdUt, seBodyId(self, settings), C.SEFLG_SWIEPH | C.SEFLG_SPEED | topo, `calc_ut(${body}, tropical)`)
    const eps = trueObliquity(jdUt) * DEG
    dec = Math.asin(Math.sin(eps) * Math.sin(at(trop.data, 0) * DEG)) / DEG
  }
  if (body === 'Ke') {
    ra = norm(ra + 180)
    dec = -dec
  }
  return { ra, dec }
}

const DEG = Math.PI / 180

/**
 * The Moon's phase from the chart's own Sun and Moon positions (astro-core §2.8; MEEUS ch. 48, vector form). The
 * ayanāṃśa cancels in every difference, so sidereal inputs give the tropical result. `waxing` comes from the
 * longitude elongation (half-open [0°, 180°), the śukla pakṣa of the same frame); the fraction from the 3-D angle ψ.
 */
export function moonPhase(
  sun: Pick<BodyPosition, 'lon' | 'lat' | 'distanceAu'>,
  moon: Pick<BodyPosition, 'lon' | 'lat' | 'distanceAu'>,
  frame: MoonPhase['frame'],
): MoonPhase {
  const u = (lonDeg: number, latDeg: number): [number, number, number] => {
    const l = lonDeg * DEG
    const b = latDeg * DEG
    return [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]
  }
  const [mx, my, mz] = u(moon.lon, moon.lat)
  const [sx, sy, sz] = u(sun.lon, sun.lat)
  const R = sun.distanceAu
  const D = moon.distanceAu
  // ψ = atan2(|uM × uS|, uM · uS): elongation of the Moon from the Sun (MEEUS 48.2)
  const cx = my * sz - mz * sy
  const cy = mz * sx - mx * sz
  const cz = mx * sy - my * sx
  const psi = Math.atan2(Math.sqrt(cx * cx + cy * cy + cz * cz), mx * sx + my * sy + mz * sz)
  // i = atan2(R sin ψ, Δ − R cos ψ): phase angle Sun–Moon–observer, in [0, π] (MEEUS 48.3)
  const i = Math.atan2(R * Math.sin(psi), D - R * Math.cos(psi))
  const elongationDeg = norm(moon.lon - sun.lon)
  return {
    illuminatedFraction: (1 + Math.cos(i)) / 2, // MEEUS 48.1
    waxing: elongationDeg < 180,
    elongationDeg,
    phaseAngleDeg: i / DEG,
    frame,
  }
}

/**
 * Full BodyPosition for all nine grahas (astro-core §2, §3, §7.1, §7.3), with the planet-table fields of §2.7 and the
 * Moon's phase (§2.8). Asserts the Sun and Moon are direct (astro-core §7.1).
 */
export function bodyPositions(jdUt: number, geo: GeoPosition, settings: CalcSettings): BodyPositions {
  applySiderealMode(settings)
  const topo = applyTopo(settings, geo)
  const out = {} as Record<PlanetId, BodyPosition>
  const ids: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
  for (const id of ids) {
    const p = siderealPositionNoSetup(jdUt, id, settings, topo)
    const eq = equatorialPosition(jdUt, id, settings, geo)
    // tropical longitude for internal/debug use: sidereal + true ayanamsa (astro-core §2.2, algebraic identity)
    const tropicalLon = norm(p.lon + trueAyanamsaUt(jdUt, settings))
    const { sign, deg } = splitLongitude(p.lon)
    const motion = motionState(id, p.speedLon, settings)
    out[id] = {
      id,
      lon: p.lon,
      sign,
      degInSign: deg,
      nakshatra: nakshatraOf(p.lon),
      lat: p.lat,
      distanceAu: p.distanceAu,
      speedLon: p.speedLon,
      speedLat: p.speedLat,
      retrograde: motion.retrograde,
      stationary: motion.stationary,
      declination: eq.dec,
      rightAscension: eq.ra,
      tropicalLon,
    }
  }
  // astro-core §2.8: the Moon's phase, in the chart's frame (`positions.topocentric`).
  const mo: MoonBodyPosition = { ...out.Mo, id: 'Mo', phase: moonPhase(out.Su, out.Mo, topo !== 0 ? 'topocentric' : 'geocentric') }
  return { ...out, Mo: mo }
}

/**
 * astro-core §7.1 (retrograde, stationary) and §3.2 (nodes). Sun/Moon must have positive speed (asserted).
 */
export function motionState(body: PlanetId, speed: number, settings: CalcSettings): { retrograde: boolean; stationary: boolean } {
  if (body === 'Su' || body === 'Mo') {
    if (!(speed > 0)) throw new EphemerisError('INTERNAL', `${body} speed ${speed} is not positive (astro-core §7.1)`)
    return { retrograde: false, stationary: false }
  }
  if (body === 'Ra' || body === 'Ke') {
    // spec astro-core §3.2: nodes.alwaysRetrograde (default true) reports Rahu/Ketu vakri regardless of speed sign.
    return { retrograde: settings.core.nodes.alwaysRetrograde ? true : speed < 0, stationary: false }
  }
  // spec astro-core §7.1: retrograde = speed < 0; stationary = |speed| < fraction × meanSpeed.
  const mean = MEAN_DAILY_MOTION[body]
  return { retrograde: speed < 0, stationary: Math.abs(speed) < settings.core.motion.stationaryFraction * mean }
}

/**
 * Apparent visual magnitude of a star-planet (SE pheno_ut attr[4]); input for the graha yuddha `brightness` rule
 * (jaimini-misc §12, BS 17.10). Geocentric, SEFLG_SWIEPH; a returned flag without SEFLG_SWIEPH is fatal (astro-core §1.3).
 */
export function apparentMagnitude(jdUt: number, body: 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa'): number {
  requireInit()
  assertJdUtInRange(jdUt, `pheno_ut(${body})`)
  const r = pheno_ut(jdUt, SE_BODY[body], C.SEFLG_SWIEPH)
  checkEphemerisFlag(r.flag, r.error, `pheno_ut(${body})`)
  return at(r.data as number[], 4)
}

// ---------------------------------------------------------------------------------------------------
// Ayanamsa (astro-core §1.2, §2.2, §2.5–2.6)
// ---------------------------------------------------------------------------------------------------

/** True ayanamsa (with nutation): get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH) (astro-core §1.2). */
export function trueAyanamsaUt(jdUt: number, settings: CalcSettings): number {
  applySiderealMode(settings)
  assertJdUtInRange(jdUt, 'ayanamsa')
  const r = get_ayanamsa_ex_ut(jdUt, C.SEFLG_SWIEPH)
  checkEphemerisFlag(r.flag, r.error, 'get_ayanamsa_ex_ut')
  return r.data
}

/** Mean ayanamsa (no nutation): get_ayanamsa_ex_ut(jdUt, SEFLG_SWIEPH | SEFLG_NONUT) (astro-core §2.5). */
export function meanAyanamsaUt(jdUt: number, settings: CalcSettings): number {
  applySiderealMode(settings)
  assertJdUtInRange(jdUt, 'ayanamsa')
  const r = get_ayanamsa_ex_ut(jdUt, C.SEFLG_SWIEPH | C.SEFLG_NONUT)
  checkEphemerisFlag(r.flag, r.error, 'get_ayanamsa_ex_ut(NONUT)')
  return r.data
}

/** Ayanamsa at a TT instant (astro-core §2.6 IAE comparisons; §8 oracle export). */
export function ayanamsaTt(jdTt: number, settings: CalcSettings, kind: 'true' | 'mean'): number {
  applySiderealMode(settings)
  assertJdUtInRange(jdTt, 'ayanamsa (TT)')
  const r = get_ayanamsa_ex(jdTt, C.SEFLG_SWIEPH | (kind === 'mean' ? C.SEFLG_NONUT : 0))
  checkEphemerisFlag(r.flag, r.error, 'get_ayanamsa_ex')
  return r.data
}

/** AyanamsaValue for the chart (astro-core §2.2: display choice never affects positions). */
export function ayanamsaValue(jdUt: number, settings: CalcSettings): {
  mode: CalcSettings['core']['ayanamsa']['mode']
  seId: number
  trueDeg: number
  meanDeg: number
  displayDeg: number
} {
  const trueDeg = trueAyanamsaUt(jdUt, settings)
  const meanDeg = meanAyanamsaUt(jdUt, settings)
  const mode = settings.core.ayanamsa.mode
  return {
    mode,
    seId: AYANAMSA_SE_ID[mode],
    trueDeg,
    meanDeg,
    displayDeg: settings.core.ayanamsa.display === 'true' ? trueDeg : meanDeg,
  }
}

/** Sidereal longitude of a fixed star (astro-core §2.5 Spica table): fixstar2_ut(name, jd, SWIEPH|SIDEREAL). */
export function fixedStarSiderealLongitude(name: string, jdUt: number, settings: CalcSettings): number {
  applySiderealMode(settings)
  assertJdUtInRange(jdUt, `fixstar ${name}`)
  const r = fixstar2_ut(name, jdUt, C.SEFLG_SWIEPH | C.SEFLG_SIDEREAL)
  checkEphemerisFlag(r.flag, r.error, `fixstar2_ut(${name})`)
  return norm(at(r.data as number[], 0))
}

// ---------------------------------------------------------------------------------------------------
// Lagna and houses (astro-core §5)
// ---------------------------------------------------------------------------------------------------

interface RawHouses {
  flag: number
  error: string
  cusps: number[]
  asc: number
  mc: number
  armc: number
}

/** spec astro-core §1.2: houses_ex2(jdUt, SEFLG_SIDEREAL, lat, lon, hsys). Returns flag/error untouched. */
function housesRaw(jdUt: number, geo: GeoPosition, settings: CalcSettings, hsys: string): RawHouses {
  applySiderealMode(settings)
  assertJdUtInRange(jdUt, 'houses')
  const r = houses_ex2(jdUt, C.SEFLG_SIDEREAL, geo.lat, geo.lon, hsys)
  // houses_ex2 never reports SEFLG_SWIEPH in its flag (it returns 0 or −1), so only the error text can reveal a
  // missing ephemeris file (astro-core §1.3 "any SE function whose flag does not carry ephemeris bits").
  checkErrorText(r.error, `houses_ex2(${hsys})`)
  const cusps = (r.data.houses as number[]).slice(0, 12).map((x) => norm(x))
  const pts = r.data.points as number[]
  return { flag: r.flag, error: r.error, cusps, asc: norm(at(pts, 0)), mc: norm(at(pts, 1)), armc: norm(at(pts, 2)) }
}

/** astro-core §5.1: Lagna and MC from houses_ex2(..., 'W') points[0], points[1]. */
export function lagnaAndMc(jdUt: number, geo: GeoPosition, settings: CalcSettings): { lagna: number; mc: number; armc: number } {
  const r = housesRaw(jdUt, geo, settings, 'W')
  if (r.flag < 0) throw new EphemerisError('EPHEMERIS_ERROR', `houses_ex2(W): ${r.error}`)
  return { lagna: r.asc, mc: r.mc, armc: r.armc }
}

/** LagnaPosition record (astro-core §5.1). */
export function lagnaPosition(jdUt: number, geo: GeoPosition, settings: CalcSettings): LagnaPosition {
  const { lagna, mc, armc } = lagnaAndMc(jdUt, geo, settings)
  const { sign, deg } = splitLongitude(lagna)
  return { id: 'As', lon: lagna, sign, degInSign: deg, nakshatra: nakshatraOf(lagna), mc, armc }
}

/**
 * Sripati madhyas and sandhis, computed directly (astro-core §5.3 normative algorithm).
 * Index 0..11 = bhava 1..12.
 */
export function sripatiBhavas(lagna: number, mc: number): { madhyas: number[]; sandhis: number[] } {
  const A = lagna
  const M = mc
  const I = norm(M + 180)
  const D = norm(A + 180)
  const m = new Array<number>(13).fill(0) // 1-based madhya[1..12]
  const d1 = arc(M, A)
  m[10] = M
  m[11] = norm(M + d1 / 3)
  m[12] = norm(M + (2 * d1) / 3)
  const d2 = arc(A, I)
  m[1] = A
  m[2] = norm(A + d2 / 3)
  m[3] = norm(A + (2 * d2) / 3)
  m[4] = I
  m[5] = norm((m[11] ?? 0) + 180)
  m[6] = norm((m[12] ?? 0) + 180)
  m[7] = D
  m[8] = norm((m[2] ?? 0) + 180)
  m[9] = norm((m[3] ?? 0) + 180)
  const madhyas: number[] = []
  const sandhis: number[] = []
  for (let k = 1; k <= 12; k++) {
    const cur = m[k] ?? 0
    const prev = m[k === 1 ? 12 : k - 1] ?? 0
    madhyas.push(cur)
    // spec astro-core §5.3: sandhi[k] = norm(madhya[k−1] + arc(madhya[k−1] → madhya[k]) / 2)
    sandhis.push(norm(prev + arc(prev, cur) / 2))
  }
  return { madhyas, sandhis }
}

/** astro-core §5.3 equalMadhya: madhya_k = norm(lagna + 30(k−1)); sandhi_k = norm(madhya_k − 15). */
export function equalMadhyaBhavas(lagna: number): { madhyas: number[]; sandhis: number[] } {
  const madhyas: number[] = []
  const sandhis: number[] = []
  for (let k = 1; k <= 12; k++) {
    const md = norm(lagna + 30 * (k - 1))
    madhyas.push(md)
    sandhis.push(norm(md - 15))
  }
  return { madhyas, sandhis }
}

/** Tolerance for the Sripati self-check against SE 'S' (astro-core §5.3: "assert equality ... to 1e-9°"). */
const SRIPATI_TOL = 1e-9

/** Bhava cusps for a system (astro-core §5.3–5.4). */
export function bhavaHouses(jdUt: number, geo: GeoPosition, settings: CalcSettings, system: BhavaSystem): BhavaHouses {
  if (system === 'sripati') {
    const { lagna, mc } = lagnaAndMc(jdUt, geo, settings)
    const own = sripatiBhavas(lagna, mc)
    const se = housesRaw(jdUt, geo, settings, 'S')
    if (se.flag >= 0) {
      se.cusps.forEach((c, i) => {
        const mine = own.sandhis[i] ?? NaN
        if (!(Math.abs(signedDiff(mine, c)) <= SRIPATI_TOL)) {
          throw new EphemerisError('INTERNAL', `Sripati sandhi ${i + 1} mismatch: engine ${mine} vs SE ${c} (astro-core §5.3)`)
        }
      })
    }
    return { system, sandhis: own.sandhis, madhyas: own.madhyas, fallbackToPorphyry: false, warning: null }
  }
  if (system === 'equalMadhya') {
    const { lagna } = lagnaAndMc(jdUt, geo, settings)
    const own = equalMadhyaBhavas(lagna)
    return { system, sandhis: own.sandhis, madhyas: own.madhyas, fallbackToPorphyry: false, warning: null }
  }
  const r = housesRaw(jdUt, geo, settings, system === 'placidus' ? 'P' : 'O')
  if (r.flag < 0) {
    // spec astro-core §5.4: SE switched to Porphyry beyond the polar circle; keep its cusps, raise the warning.
    return { system, sandhis: r.cusps, madhyas: null, fallbackToPorphyry: true, warning: r.error || 'house system error' }
  }
  return { system, sandhis: r.cusps, madhyas: null, fallbackToPorphyry: false, warning: null }
}

/**
 * astro-core §5.3 bhavaOf: k such that arc(sandhi[k] → lon) < arc(sandhi[k] → sandhi[k+1]) (start inclusive).
 * Returns 1..12.
 */
export function bhavaOf(lon: number, sandhis: readonly number[]): HouseNumber {
  for (let k = 0; k < 12; k++) {
    const s = sandhis[k]
    const next = sandhis[(k + 1) % 12]
    if (s === undefined || next === undefined) throw new EphemerisError('INTERNAL', 'bhavaOf needs 12 sandhis')
    if (arc(s, lon) < arc(s, next)) return k + 1
  }
  throw new EphemerisError('INTERNAL', `bhavaOf: no bhava contains ${lon}`)
}

/** astro-core §5.2: whole-sign house = ((sign(body) − sign(lagna) + 12) mod 12) + 1. */
export function wholeSignHouse(lon: number, lagna: number): HouseNumber {
  return ((splitLongitude(lon).sign - splitLongitude(lagna).sign + 12) % 12) + 1
}

/** HousesResult (astro-core §5.2–5.4) for the given point longitudes. Adds polar-fallback warnings to `warnings`. */
export function computeHouses(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  points: Record<PointId, number>,
  warnings: ChartWarning[],
): HousesResult {
  const lagna = points.As
  const lagnaSign = splitLongitude(lagna).sign
  const cuspSigns = Array.from({ length: 12 }, (_, h) => (lagnaSign + h) % 12)
  const houseOf = {} as Record<PointId, HouseNumber>
  for (const [id, lon] of Object.entries(points) as [PointId, number][]) houseOf[id] = wholeSignHouse(lon, lagna)

  const bhava = bhavaHouses(jdUt, geo, settings, settings.core.houses.bhavaSystem)
  const chalitSystem = effectiveChalitSystem(settings)
  const chalitHouses = chalitSystem === bhava.system ? bhava : bhavaHouses(jdUt, geo, settings, chalitSystem)
  for (const h of chalitHouses === bhava ? [bhava] : [bhava, chalitHouses]) {
    if (h.fallbackToPorphyry) {
      warnings.push({
        code: 'HOUSES_POLAR_FALLBACK',
        severity: 'warning',
        // only Placidus is computed by swe_houses, the one call that can switch to Porphyry (astro-core §5.4)
        message: 'Placidus cusps are not computed beyond the polar circle — Porphyry shown',
        source: 'astro-core §5.4',
        data: { seError: h.warning },
      })
    }
  }
  const bhavaOfPoint = {} as Record<PointId, HouseNumber>
  for (const [id, lon] of Object.entries(points) as [PointId, number][]) bhavaOfPoint[id] = bhavaOf(lon, chalitHouses.sandhis)
  return {
    wholeSign: { lagnaSign, cuspSigns },
    houseOf,
    bhava,
    chalit: { system: chalitSystem, bhavaOf: bhavaOfPoint },
  }
}

// ---------------------------------------------------------------------------------------------------
// Sunrise / sunset (astro-core §6)
// ---------------------------------------------------------------------------------------------------

/** astro-core §6.2 riseFlags: the Sun's `rsmi` bits per definition. */
function riseBits(def: SunriseDefinition): number {
  switch (def) {
    case 'hinduGeometric':
      return C.SE_BIT_HINDU_RISING
    case 'discCentreRefracted':
      return C.SE_BIT_DISC_CENTER
    case 'upperLimbRefracted':
      return 0
  }
}

/**
 * astro-core §6.5: the Moon's `rsmi` bits per definition. `hinduGeometric` keeps the Sun's family (disc centre, no
 * refraction) but not `SE_BIT_GEOCTR_NO_ECL_LAT`, which would drop the Moon's 54′–61′ parallax and its latitude.
 */
function moonRiseBits(def: SunriseDefinition): number {
  switch (def) {
    case 'hinduGeometric':
      return C.SE_BIT_DISC_CENTER | C.SE_BIT_NO_REFRACTION
    case 'discCentreRefracted':
      return C.SE_BIT_DISC_CENTER
    case 'upperLimbRefracted':
      return 0
  }
}

/** swe_rise_trans_true_hor horhgt sentinel: "use the dip of the horizon for geopos[2]" (SE swecl.c). */
const SE_HORIZON_DIP = -100

/**
 * One SE rise/set search for `ipl` from jdStartUt (astro-core §6.2, §6.5): the event JD UT, or null for flag −2 (no
 * event: circumpolar, or none within SE's search horizon). Flag −1 throws; flag 0 with a "not found"/"Moshier" text is a
 * silent Moshier fallback and throws (§1.3); the start and the result must lie in the ephemeris range.
 */
function riseSetEvent(
  jdStartUt: number,
  ipl: number,
  bits: number,
  geo: GeoPosition,
  settings: CalcSettings,
  event: 'rise' | 'set',
  what: string,
): number | null {
  requireInit()
  assertJdUtInRange(jdStartUt, `${what} ${event} search start`)
  const sr = settings.core.sunrise
  const rsmi = (event === 'rise' ? C.SE_CALC_RISE : C.SE_CALC_SET) | bits
  const alt = sr.useElevation ? geo.elevation : 0
  // astro-core §6.1 Review log 11 (and §6.5 for the Moon): with sunrise.useElevation, the refracted (apparent,
  // topocentric) definitions use a horizon lowered by SE's dip of the horizon for the elevation:
  // swe_rise_trans_true_hor with horhgt = −100 (SE swecl.c calc_dip, after Thom 1973). hinduGeometric never is.
  const dip = sr.useElevation && sr.definition !== 'hinduGeometric' && geo.elevation > 0
  const pos: [number, number, number] = [geo.lon, geo.lat, alt]
  let slot: Map<number, number | null> | null = null
  if (seMemo !== null && seMemo.generation === seGeneration) {
    slot = memoSlot(seMemo.rise, `${ipl}|${rsmi}|${pos.join('|')}|${sr.pressureHPa}|${sr.temperatureC}|${dip ? 1 : 0}`)
    const hit = slot.get(jdStartUt)
    if (hit !== undefined) return hit
  }
  seState.topo = null // rise_trans sets SE's observer to `pos` itself
  const r = dip
    ? rise_trans_true_hor(jdStartUt, ipl, null, C.SEFLG_SWIEPH, rsmi, pos, sr.pressureHPa, sr.temperatureC, SE_HORIZON_DIP)
    : rise_trans(jdStartUt, ipl, null, C.SEFLG_SWIEPH, rsmi, pos, sr.pressureHPa, sr.temperatureC)
  if (r.flag === -2) {
    slot?.set(jdStartUt, null)
    return null // no event (circumpolar)
  }
  if (r.flag < 0) throw new EphemerisError('EPHEMERIS_ERROR', `rise_trans(${what}): ${r.error || 'error'}`)
  checkErrorText(r.error, `rise_trans(${what})`) // flag 0 + "not found"/"Moshier" = silent Moshier (astro-core §1.3)
  assertJdUtInRange(r.data, `${what} ${event} result`)
  slot?.set(jdStartUt, r.data)
  return r.data
}

/**
 * astro-core §6.2 nextRise/nextSet: the first Sun rise (or set) after jdStartUt, or null when circumpolar (flag −2).
 */
export function nextSunEvent(jdStartUt: number, geo: GeoPosition, settings: CalcSettings, event: 'rise' | 'set'): number | null {
  return riseSetEvent(jdStartUt, C.SE_SUN, riseBits(settings.core.sunrise.definition), geo, settings, event, 'sun')
}

// Canonical sunrise windows (astro-core §6.2 Review log 7, §6.4).
//
// SE `rise_trans` is not start-independent: the same sunrise found from two different search starts differs by up
// to ~0.17 s (even a 1e-9 d change of the start can change the result), and with SE_BIT_HINDU_RISING a search that
// starts < ~10 min after a sunrise can return a wrong "next" sunrise (minutes off at high latitude). Every sunrise
// the engine uses is therefore the result of ONE canonical search per local-mean day:
//
//   window index   w(t) = floor(t + 0.75 + lon/360)          (instants from 18:00 LMT of day w−1 to 18:00 LMT of day w)
//   search start   A(n) = (n − 0.75) − lon/360               (18:00 local mean time of the civil day before LMT day n)
//   sunrise(n)     R(n) = nextRise(A(n)); NONE if that is NONE or ≥ A(n) + 1
//
// A sunrise is at local apparent time 0h..12h, i.e. LMT −16.5 min .. 12h16.5 min (|equation of time| < 16.5 min),
// so A(n) is ≥ 5.7 h from every sunrise: never in the post-sunrise quirk window, and each window holds at most one
// sunrise. The search start depends only on (n, lon), so every caller (and the Python oracle, which applies the
// same rule) gets bit-identical sunrises for the same day, whatever instant it starts from. Which windows a date or
// an instant uses, and which events a day has, is the polar predicate of astro-core §6.4.

/** astro-core §6.2 (Review log 7): canonical sunrise window index of an instant, floor(t + 0.75 + lon/360). */
export function sunriseWindowOf(jdUt: number, lon: number): number {
  return Math.floor(jdUt + 0.75 + lon / 360)
}

/** astro-core §6.2 (Review log 7): canonical search start A(n) = (n − 0.75) − lon/360 (18:00 LMT before day n). */
export function sunriseSearchStart(n: number, lon: number): number {
  return n - 0.75 - lon / 360
}

/** astro-core §6.2 (Review log 7), §6.4: R(n), the sunrise of window n, or null when the window has none (polar). */
export function canonicalSunrise(n: number, geo: GeoPosition, settings: CalcSettings): number | null {
  const a = sunriseSearchStart(n, geo.lon)
  const r = nextSunEvent(a, geo, settings, 'rise')
  return r !== null && r < a + 1 ? r : null
}

/** R(n) memoised for one query, so no window is searched twice (astro-core §6.4.3 "Search range"). */
type WindowSunrise = (n: number) => number | null

function windowSunrises(geo: GeoPosition, settings: CalcSettings): WindowSunrise {
  const memo = new Map<number, number | null>()
  return (n) => {
    const hit = memo.get(n)
    if (hit !== undefined) return hit
    const r = canonicalSunrise(n, geo, settings)
    memo.set(n, r)
    return r
  }
}

/**
 * astro-core §6.4.1: the window n of civil date (Y, M, D) and the local mean midnight jd0 that starts it, reading
 * (Y, M, D) − k (k = `geo.dateLineShift`, Review log 10) as an LMT date.
 */
export function civilDateWindow(year: number, month: number, day: number, geo: GeoPosition): { n: number; jd0: number } {
  const J = julday(year, month, day, 0, C.SE_GREG_CAL) - (geo.dateLineShift ?? 0)
  const n = J + 0.5 // exact in IEEE: J ends in .5
  if (!Number.isInteger(n)) throw new EphemerisError('INTERNAL', `civilDateWindow: JD ${J} of a 0h date does not end in .5`)
  return { n, jd0: J - geo.lon / 360 }
}

/**
 * astro-core §6.4.1 sunriseOnCivilDate: R(n) of the civil date's own window n, accepted only when it is at or after
 * the local mean midnight jd0 that starts LMT date (Y, M, D) − k (k = `geo.dateLineShift`, Review log 10); otherwise
 * null. Window n + 1 is never consulted, so two civil dates never share a sunrise and the vara of a non-null result is
 * the civil weekday of (Y, M, D).
 */
export function sunriseOnCivilDate(year: number, month: number, day: number, geo: GeoPosition, settings: CalcSettings): number | null {
  const { n, jd0 } = civilDateWindow(year, month, day, geo)
  const r = canonicalSunrise(n, geo, settings)
  return r !== null && r >= jd0 ? r : null
}

/**
 * astro-core §6.4.2 vedicDayIndex: the window n whose Vedic day contains t, or null. No w − 2 look-back; when window
 * w has no sunrise, day w − 1 lasts at most 1 d (the same 1-day fallback as the iṣṭakāla flag).
 */
function vedicDayIndexWith(t: number, lon: number, R: WindowSunrise): number | null {
  const w = sunriseWindowOf(t, lon)
  const rw = R(w)
  if (rw !== null && rw <= t) return w
  const rp = R(w - 1)
  if (rp === null) return null
  if (rw !== null) return w - 1 // t is before this window's sunrise
  if (t < rp + 1) return w - 1 // window w has no sunrise: day w − 1 lasts at most 1 d
  return null
}

/** astro-core §6.4.2: the index n of the Vedic day containing t (window of its sunrise), or null (polar). */
export function vedicDayIndex(t: number, geo: GeoPosition, settings: CalcSettings): number | null {
  return vedicDayIndexWith(t, geo.lon, windowSunrises(geo, settings))
}

/** The events of Vedic day n (astro-core §6.4.2); every instant of the day gives them bit for bit. */
export interface VedicDayEvents {
  /** The day index n (the window of its sunrise). */
  index: number
  /** R(n). */
  sunrise: number
  /** The first sunset after the sunrise, if it comes before the day's end; else null. */
  sunset: number | null
  /** R(n + 1), or null (no further look-ahead). */
  nextSunrise: number | null
}

/** astro-core §6.4.2 "Events of day n", for a day whose sunrise R(n) exists. */
function dayEventsWith(n: number, sunrise: number, geo: GeoPosition, settings: CalcSettings, R: WindowSunrise): VedicDayEvents {
  const nextSunrise = R(n + 1)
  const end = nextSunrise ?? sunrise + 1
  const s = nextSunEvent(sunrise, geo, settings, 'set') // searched from the canonical sunrise itself (Review log 7)
  const sunset = s !== null && sunrise < s && s < end ? s : null
  return { index: n, sunrise, sunset, nextSunrise }
}

/**
 * astro-core §6.4.2: the Vedic day containing t, as its index and events, or null when t lies in no Vedic day. One
 * query searches windows w − 1, w and w + 1 and one sunset, all within [t − 2, t + 2].
 */
export function vedicDayEventsAt(t: number, geo: GeoPosition, settings: CalcSettings): VedicDayEvents | null {
  const R = windowSunrises(geo, settings)
  const n = vedicDayIndexWith(t, geo.lon, R)
  if (n === null) return null
  const sunrise = R(n)
  if (sunrise === null) throw new EphemerisError('INTERNAL', `vedicDayEventsAt: window ${n} lost its sunrise`)
  return dayEventsWith(n, sunrise, geo, settings, R)
}

/** astro-core §6.4.2 sunriseBefore(t) = R(vedicDayIndex(t)): the sunrise that starts the Vedic day of t, or null. */
export function sunriseBefore(jdUt: number, geo: GeoPosition, settings: CalcSettings): number | null {
  const R = windowSunrises(geo, settings)
  const n = vedicDayIndexWith(jdUt, geo.lon, R)
  return n === null ? null : R(n)
}

/**
 * astro-core §6.4.2: the next sunrise of the day that `sunrise` starts, R(n + 1) with n = w(sunrise), or null. No
 * further look-ahead (Review log 7's w + 2 is gone).
 */
export function nextSunriseAfter(sunrise: number, geo: GeoPosition, settings: CalcSettings): number | null {
  return canonicalSunrise(sunriseWindowOf(sunrise, geo.lon) + 1, geo, settings)
}

/**
 * The events of the Vedic day a canonical sunrise starts (astro-core §6.4.2): the first sunset after it, kept only when
 * it comes before the day's end (`nextSunrise ?? sunrise + 1`), and R(n + 1). Null fields when polar.
 */
export function sunTimesFromSunrise(sunrise: number | null, geo: GeoPosition, settings: CalcSettings): SunTimes {
  const definition = settings.core.sunrise.definition
  if (sunrise === null) return { sunrise: null, sunset: null, nextSunrise: null, definition }
  const R = windowSunrises(geo, settings)
  const d = dayEventsWith(sunriseWindowOf(sunrise, geo.lon), sunrise, geo, settings, R)
  return { sunrise, sunset: d.sunset, nextSunrise: d.nextSunrise, definition }
}

/** SunTimes for a civil date at a place (astro-core §6.4.1 sunriseOnCivilDate, §6.4.2 events). */
export function sunTimesOnCivilDate(year: number, month: number, day: number, geo: GeoPosition, settings: CalcSettings): SunTimes {
  return sunTimesFromSunrise(sunriseOnCivilDate(year, month, day, geo, settings), geo, settings)
}

/**
 * The Vedic day containing jdUt (astro-core §6.4.2): its sunrise, sunset, next sunrise and vara (n + 1 + k) mod 7,
 * 0 = Sunday. All null when jdUt lies in no Vedic day. The contract with flags is `vedicDayAt` (src/engine/vedicDay.ts).
 */
export function hinduDayAt(jdUt: number, geo: GeoPosition, settings: CalcSettings): SunTimes & { vara: number | null } {
  const definition = settings.core.sunrise.definition
  const d = vedicDayEventsAt(jdUt, geo, settings)
  if (d === null) return { sunrise: null, sunset: null, nextSunrise: null, definition, vara: null }
  return { sunrise: d.sunrise, sunset: d.sunset, nextSunrise: d.nextSunrise, definition, vara: varaOfDay(d.index, geo) }
}

/** astro-core §6.4.3: the vara of Vedic day n, (n + 1 + k) mod 7 with k = `geo.dateLineShift` (0 = Sunday). */
export function varaOfDay(n: number, geo: GeoPosition): number {
  return mod(n + 1 + (geo.dateLineShift ?? 0), 7)
}

// ---------------------------------------------------------------------------------------------------
// Moonrise and moonset (astro-core §6.5)
// ---------------------------------------------------------------------------------------------------

/** astro-core §6.5 moonSearch: one SE Moon rise/set search from t, the Sun's definition family (Moon bits). */
function moonSearch(t: number, geo: GeoPosition, settings: CalcSettings, kind: MoonEventKind): number | null {
  return riseSetEvent(t, C.SE_MOON, moonRiseBits(settings.core.sunrise.definition), geo, settings, kind, 'moon')
}

/** Restart 10 minutes after an event: a Moon event never follows another of its kind that soon (astro-core §6.5). */
const MOON_RESTART_DAYS = 10 / 1440

/** astro-core §6.5 E(n, kind): the events of one kind in canonical window n, ascending (one chained search). */
function moonWindowEvents(n: number, geo: GeoPosition, settings: CalcSettings, kind: MoonEventKind): number[] {
  const list: number[] = []
  const end = sunriseSearchStart(n + 1, geo.lon)
  let e = moonSearch(sunriseSearchStart(n, geo.lon), geo, settings, kind)
  while (e !== null && e < end) {
    list.push(e)
    e = moonSearch(e + MOON_RESTART_DAYS, geo, settings, kind)
  }
  return list
}

/**
 * astro-core §6.5 nextMoonEvent: the first moonrise (or moonset) at or after t among the canonical windows w(t) and
 * w(t) + 1, or null: "no event of this kind in at least the next 24 h", not "never". Independent of the query instant
 * (every event comes from its window's chained search). For later events use `moonEventsBetween`.
 */
export function nextMoonEvent(t: number, geo: GeoPosition, settings: CalcSettings, kind: MoonEventKind): number | null {
  const w = sunriseWindowOf(t, geo.lon)
  for (const n of [w, w + 1]) {
    for (const e of moonWindowEvents(n, geo, settings, kind)) if (e >= t) return e
  }
  return null
}

/** The longest span `moonEventsBetween` accepts, in days (astro-core §6.5). */
export const MOON_EVENTS_MAX_SPAN_DAYS = 32

/**
 * astro-core §6.5 moonEventsBetween: every moonrise and moonset e with t0 ≤ e < t1, from the canonical windows
 * w(t0) … w(t1), sorted by time (a rise before a set at an identical instant). Requires t0 < t1 and t1 − t0 ≤ 32 d.
 */
export function moonEventsBetween(t0: number, t1: number, geo: GeoPosition, settings: CalcSettings): MoonEvent[] {
  if (!(Number.isFinite(t0) && Number.isFinite(t1) && t0 < t1 && t1 - t0 <= MOON_EVENTS_MAX_SPAN_DAYS)) {
    throw new RangeError(`moonEventsBetween: need t0 < t1 and t1 − t0 ≤ ${MOON_EVENTS_MAX_SPAN_DAYS} d (got ${t0}, ${t1})`)
  }
  const out: MoonEvent[] = []
  for (let n = sunriseWindowOf(t0, geo.lon); n <= sunriseWindowOf(t1, geo.lon); n++) {
    for (const kind of ['rise', 'set'] as const) {
      for (const e of moonWindowEvents(n, geo, settings, kind)) if (t0 <= e && e < t1) out.push({ kind, jdUt: e })
    }
  }
  return out.sort((a, b) => a.jdUt - b.jdUt || (a.kind === b.kind ? 0 : a.kind === 'rise' ? -1 : 1))
}

// ---------------------------------------------------------------------------------------------------
// Combustion (astro-core §7.2)
// ---------------------------------------------------------------------------------------------------

/** Local apparent sidereal time in degrees: sidtime(jdUt)·15 + lon. */
function localSiderealDeg(jdUt: number, lon: number): number {
  return norm(sidtime(jdUt) * 15 + lon)
}

/** Ascensional difference asin(tan φ tan δ) in degrees, or null when |tan φ tan δ| > 1 (astro-core §7.2). */
function ascensionalDifference(latDeg: number, decDeg: number): number | null {
  const x = Math.tan(latDeg * DEG) * Math.tan(decDeg * DEG)
  if (!(Math.abs(x) <= 1)) return null
  return Math.asin(x) / DEG
}

/**
 * Combustion of every graha (astro-core §7.2). `d = |signedDiff(λ_planet, λ_Sun)|`, combust = d < orb (strict).
 * Sun, Rahu, Ketu are never combust. `kalamsha` uses oblique ascension (descension when both bodies are on the
 * western side [IMPL]); when undefined it falls back to longitude and appends a warning. The records carry no `orbs`:
 * `computeDignity` adds them (SU3, IR-SU §3).
 */
export function combustion(
  jdUt: number,
  geo: GeoPosition,
  bodies: Record<PlanetId, Pick<BodyPosition, 'lon' | 'retrograde'>>,
  settings: CalcSettings,
  warnings: ChartWarning[],
): Record<PlanetId, Omit<CombustionInfo, 'orbs'>> {
  const cs = settings.core.combustion
  const out = {} as Record<PlanetId, Omit<CombustionInfo, 'orbs'>>
  const sun = bodies.Su
  let sunEq: Equatorial | null = null
  let lst = 0
  if (cs.measure === 'kalamsha') {
    sunEq = equatorialPosition(jdUt, 'Su', settings, geo)
    lst = localSiderealDeg(jdUt, geo.lon)
  }
  for (const id of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as PlanetId[]) {
    const b = bodies[id]
    if (id === 'Su' || id === 'Ra' || id === 'Ke') {
      out[id] = { combust: false, distanceDeg: Math.abs(signedDiff(b.lon, sun.lon)), orbDeg: null, measure: cs.measure, fellBackToLongitude: false }
      continue
    }
    let orb: number
    if (id === 'Sa') orb = cs.saturnOrb // spec astro-core §7.2: Saturn 15 (SS 9.6) or 16
    else {
      const o = cs.orbs[id]
      orb = cs.useRetrogradeOrbs && b.retrograde ? o.retrograde : o.direct
    }
    let d = Math.abs(signedDiff(b.lon, sun.lon))
    let measure: 'longitude' | 'kalamsha' = 'longitude'
    let fellBack = false
    if (cs.measure === 'kalamsha' && sunEq !== null) {
      const pEq = equatorialPosition(jdUt, id, settings, geo)
      const adP = ascensionalDifference(geo.lat, pEq.dec)
      const adS = ascensionalDifference(geo.lat, sunEq.dec)
      if (adP === null || adS === null) {
        fellBack = true
        warnings.push({
          code: 'COMBUSTION_KALAMSHA_FALLBACK',
          severity: 'info',
          message: `No kālāṃśa distance for ${id} at this latitude (it or the Sun does not rise and set here); ecliptic longitude used`,
          source: 'astro-core §7.2',
          data: { body: id },
        })
      } else {
        // western side: hour angle in (0°, 180°)
        const westP = norm(lst - pEq.ra) > 0 && norm(lst - pEq.ra) < 180
        const westS = norm(lst - sunEq.ra) > 0 && norm(lst - sunEq.ra) < 180
        const both = westP && westS
        const oaP = both ? pEq.ra + adP : pEq.ra - adP
        const oaS = both ? sunEq.ra + adS : sunEq.ra - adS
        d = Math.abs(signedDiff(oaP, oaS))
        measure = 'kalamsha'
      }
    }
    out[id] = { combust: d < orb, distanceDeg: d, orbDeg: orb, measure, fellBackToLongitude: fellBack }
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Event finders (astro-core §7.1 stations, §7.4 conjunctions)
// ---------------------------------------------------------------------------------------------------

/** Instants in [t0, t1] where the body's sidereal speed changes sign (stations, astro-core §7.1; tolerance ≤ 1 s). */
export function findStations(body: PlanetId, t0: number, t1: number, settings: CalcSettings, stepDays = 1): number[] {
  return findRootsInRange((t) => siderealPosition(t, body, settings).speedLon, t0, t1, stepDays, 0.5 / 86400)
}

/** Instants in [t0, t1] where two bodies have equal sidereal longitude (astro-core §7.4). */
export function findConjunctions(a: PlanetId, b: PlanetId, t0: number, t1: number, settings: CalcSettings, stepDays = 0.5): number[] {
  const g = (t: number): number => signedDiff(siderealLongitude(t, a, settings), siderealLongitude(t, b, settings))
  // Discard the ±180° wrap discontinuity: a true root has |g| small on both sides.
  return findRootsInRange(g, t0, t1, stepDays, 0.5 / 86400).filter((t) => Math.abs(g(t)) < 1e-3)
}

// ---------------------------------------------------------------------------------------------------
// Time conversions used by time/civil.ts (astro-core §4.1)
// ---------------------------------------------------------------------------------------------------

/**
 * astro-core §4.1 step 3: [jdTt, jdUt1] = utc_to_jd(y, m, d, h, mi, sec, SE_GREG_CAL); flag must be 0 (OK).
 */
export function sweUtcToJd(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): { jdTt: number; jdUt: number } {
  requireInit()
  const r = utc_to_jd(year, month, day, hour, minute, second, C.SE_GREG_CAL)
  if (r.flag !== C.OK) throw new EphemerisError('EPHEMERIS_ERROR', `utc_to_jd: ${r.error || 'error'}`)
  const [jdTt, jdUt] = r.data
  assertJdUtInRange(jdUt, 'utc_to_jd result')
  return { jdTt, jdUt }
}

/** swe_julday (Gregorian) — legacy conversion for `time.jdConversion = julday` (astro-core §4.1). */
export function sweJulday(year: number, month: number, day: number, hourDecimal: number): number {
  return julday(year, month, day, hourDecimal, C.SE_GREG_CAL)
}

/** ΔT in seconds from SE's internal model: deltat(jdUt)·86400 (astro-core §4.6 table). */
export function sweDeltaTSeconds(jdUt: number): number {
  requireInit()
  return deltat(jdUt) * 86400
}

/**
 * CROSS-CHECK HARNESS ONLY (docs/ARCHITECTURE.md "Cross-check canonical dump"; never called on the app path).
 *
 * Runs `fn` with SE's ΔT fixed to `deltaTDays` (swe_set_delta_t_userdef), then restores SE's own model
 * (SE_DELTAT_AUTOMATIC) even if `fn` throws. The case file carries ΔT (sweph 2.10.04 model at the case instant) and
 * the Python oracle (pyswisseph 2.10.03, whose ΔT table differs) fixes the same value, so that both implementations
 * see identical TT for every SE call (positions, ayanamsa, rise_trans, root finders) and only rule logic can differ.
 */
export function withUserDeltaT<T>(deltaTDays: number, fn: () => T): T {
  requireInit()
  if (!Number.isFinite(deltaTDays) || Math.abs(deltaTDays) > 1) {
    throw new EphemerisError('INTERNAL', `withUserDeltaT: implausible ΔT ${deltaTDays} days`)
  }
  set_delta_t_userdef(deltaTDays)
  seGeneration += 1 // withEphemerisMemo: no result computed under another ΔT is reused
  try {
    return fn()
  } finally {
    set_delta_t_userdef(C.SE_DELTAT_AUTOMATIC)
    seGeneration += 1
  }
}
