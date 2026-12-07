/**
 * Panchanga engine (spec docs/spec/panchanga.md; sunrise/vara from astro-core §6).
 *
 * - Element functions (spec panchanga §2.2): tithi/karana from E = norm(λM − λS), nakshatra/pada/Moon rashi from λM,
 *   yoga from Y = norm(λM + λS), sankranti from λS. Sidereal, geocentric, chart ayanamsa (panchanga conventions).
 * - Transition instants (§9.1) use the bracket + bisection solver of `math.ts` (tolerance 0.01 s); they are
 *   place-independent (§2.3).
 * - Day records (§16) use the global `core.sunrise.definition` (§2.3); polar days leave every sunrise-dependent
 *   value `null` with a SUNRISE_POLAR warning (§7).
 *
 * Every rule below cites its spec section. "UNVERIFIED" items of the spec are implemented as specified and flagged
 * where the spec asks for it.
 */
import type {
  BirthPanchanga,
  CalcSettings,
  ChartWarning,
  ChoghadiyaSpan,
  DayElementSpan,
  DayPanchanga,
  ElementSpan,
  GeoPosition,
  HoraSpan,
  KaranaName,
  LocalDateTime,
  MasaInfo,
  Place,
  Ritu,
  SevenPlanetId,
  SunTimes,
  TimeSpan,
  YearInfo,
} from '@shared/types'
import { JD_UT_MIN, VARA_LORDS, VIMSHOTTARI_ORDER } from '@shared/constants'
import { dateLineShift, gregorianToJd, jdToGregorian, mod, norm, transitionAfter, transitionBefore, varaOfSunrise, weekdayAt, wrap180 } from './math'
import { EphemerisError, siderealLongitude, sunriseBefore, sunriseOnCivilDate, sunTimesFromSunrise, trueAyanamsaUt } from './ephemeris'
import { assertCivilDateInRange, civilNoonOffset, TimeError } from './time'

// ---------------------------------------------------------------------------------------------------
// Element definitions (spec panchanga §2.2, §9.1 step table)
// ---------------------------------------------------------------------------------------------------

export type PanchangaElement = 'tithi' | 'karana' | 'nakshatra' | 'pada' | 'yoga' | 'moonRashi' | 'sunRashi'

/** Which angle function an element uses (spec panchanga §2.2). */
type AngleKind = 'E' | 'Y' | 'M' | 'S'

interface ElementDef {
  /** span S in degrees */
  span: number
  count: number
  /** bracket step in days (spec panchanga §9.1 STEP table) */
  stepDays: number
  angle: AngleKind
}

/** spec panchanga §2.2 table and §9.1 STEP table. */
const ELEMENTS: Readonly<Record<PanchangaElement, ElementDef>> = {
  tithi: { span: 12, count: 30, stepDays: 0.25, angle: 'E' },
  karana: { span: 6, count: 60, stepDays: 0.25, angle: 'E' },
  nakshatra: { span: 40 / 3, count: 27, stepDays: 0.25, angle: 'M' },
  pada: { span: 10 / 3, count: 108, stepDays: 0.25, angle: 'M' },
  yoga: { span: 40 / 3, count: 27, stepDays: 0.25, angle: 'Y' },
  moonRashi: { span: 30, count: 12, stepDays: 0.25, angle: 'M' },
  sunRashi: { span: 30, count: 12, stepDays: 2, angle: 'S' },
}

function clampIndex(i: number, count: number): number {
  // spec panchanga §2.2: "Clamp the result to count−1" (guards norm returning 359.99999999999994).
  if (i > count - 1) return count - 1
  if (i < 0) return 0
  return i
}

/**
 * Element index from its angle with the exact float expressions of spec panchanga §2.2 (multiply first; never
 * `L/13.3333`), clamped to count − 1. The angle is normalised first (§2.2 "Compute norm() first").
 */
export function elementIndexFromAngle(el: PanchangaElement, angle: number): number {
  const a = norm(angle)
  switch (el) {
    case 'tithi':
      return clampIndex(Math.floor(a / 12), 30) // spec panchanga §2.2: floor(E/12)
    case 'karana':
      return clampIndex(Math.floor(a / 6), 60) // floor(E/6)
    case 'nakshatra':
      return clampIndex(Math.floor((a * 3) / 40), 27) // floor(λM·3/40)
    case 'pada':
      return clampIndex(Math.floor((a * 3) / 10), 108) // floor(λM·3/10)
    case 'yoga':
      return clampIndex(Math.floor((a * 3) / 40), 27) // floor(Y·3/40)
    case 'moonRashi':
    case 'sunRashi':
      return clampIndex(Math.floor(a / 30), 12) // floor(λ/30)
  }
}

/** Absolute angle at which element index `i` begins (i may equal `count`, meaning 360 ≡ 0; spec panchanga §9.1). */
function boundaryAngle(el: PanchangaElement, i: number): number {
  switch (el) {
    case 'tithi':
      return i * 12
    case 'karana':
      return i * 6
    case 'nakshatra':
    case 'yoga':
      return (i * 40) / 3
    case 'pada':
      return (i * 10) / 3
    case 'moonRashi':
    case 'sunRashi':
      return i * 30
  }
}

// ---------------------------------------------------------------------------------------------------
// Positions (spec panchanga conventions: calc_ut(SWIEPH|SIDEREAL|SPEED), geocentric)
// ---------------------------------------------------------------------------------------------------

/**
 * Panchanga positions are geocentric (spec panchanga conventions; §2.3 "Element transition instants do not depend
 * on sunrise or place"). If the chart uses topocentric positions, panchanga still evaluates geocentrically.
 */
function geocentricSettings(s: CalcSettings): CalcSettings {
  if (!s.core.positions.topocentric) return s
  return { ...s, core: { ...s.core, positions: { ...s.core.positions, topocentric: false } } }
}

/** Sidereal λS and λM at one instant (spec panchanga conventions). */
export function sunMoonAt(jdUt: number, settings: CalcSettings): { sun: number; moon: number } {
  const s = geocentricSettings(settings)
  return { sun: siderealLongitude(jdUt, 'Su', s), moon: siderealLongitude(jdUt, 'Mo', s) }
}

/** spec panchanga §2.2: E = norm(λM − λS) (tithi, karana). */
export function elongation(lonSun: number, lonMoon: number): number {
  return norm(norm(lonMoon) - norm(lonSun))
}

/** spec panchanga §2.2: Y = norm(λM + λS) (yoga, SS 2.65). */
export function yogaAngle(lonSun: number, lonMoon: number): number {
  return norm(norm(lonMoon) + norm(lonSun))
}

function angleFn(kind: AngleKind, settings: CalcSettings): (t: number) => number {
  const s = geocentricSettings(settings)
  switch (kind) {
    // spec panchanga §2.2: E and Y are recomputed from λM, λS at the same instant.
    case 'E':
      return (t) => elongation(siderealLongitude(t, 'Su', s), siderealLongitude(t, 'Mo', s))
    case 'Y':
      return (t) => yogaAngle(siderealLongitude(t, 'Su', s), siderealLongitude(t, 'Mo', s))
    case 'M':
      return (t) => siderealLongitude(t, 'Mo', s)
    case 'S':
      return (t) => siderealLongitude(t, 'Su', s)
  }
}

/** Angle function value f(t) of an element (spec panchanga §2.2). */
export function elementAngle(el: PanchangaElement, jdUt: number, settings: CalcSettings): number {
  return angleFn(ELEMENTS[el].angle, settings)(jdUt)
}

/** Element index at an instant (spec panchanga §2.2, §8). */
export function elementIndexAt(el: PanchangaElement, jdUt: number, settings: CalcSettings): number {
  return elementIndexFromAngle(el, elementAngle(el, jdUt, settings))
}

// ---------------------------------------------------------------------------------------------------
// Sunrise helpers (astro-core §6.2 algorithms with the canonical search start, Review log 7)
// ---------------------------------------------------------------------------------------------------
//
// EXPERIMENT (test/panchanga, sweph 2.10.4): with `hinduGeometric` (SE_BIT_HINDU_RISING), `rise_trans` started less
// than ~0.005 d (7 min) after a sunrise returns a wrong "next" sunrise on most days at |φ| ≳ 40° (±2 s at 40°, ±37 s
// at 55.75°N, ±18 min at Trondheim 63.4°N; e.g. 2025-06-22 Trondheim: 03:38:04 instead of the §17.4 vector
// 03:20:03 CEST). The canonical rule of astro-core §6.2 Review log 7 (implemented in ./ephemeris) starts every
// sunrise search at 18:00 local mean time before the day, ≥ 5.7 h from any sunrise, which avoids the quirk and
// makes every sunrise independent of the instant the search was made for. These wrappers keep the panchanga-facing
// names.

/** astro-core §6.2 sunriseOnCivilDate (local mean midnight), canonical search (Review log 7). */
export function panchangaSunriseOnCivilDate(
  year: number,
  month: number,
  day: number,
  geo: GeoPosition,
  settings: CalcSettings,
): number | null {
  return sunriseOnCivilDate(year, month, day, geo, settings)
}

/** astro-core §6.2 sunriseBefore(jdUt): the sunrise that starts the Hindu day containing jdUt (null if polar). */
export function panchangaSunriseBefore(jdUt: number, geo: GeoPosition, settings: CalcSettings): number | null {
  return sunriseBefore(jdUt, geo, settings)
}

/**
 * spec panchanga §7: from sr0, ss0 = first sunset after sr0 and sr1 = the next sunrise after sr0 (same definition,
 * canonical search). Null fields when circumpolar (astro-core §6.2 flag −2).
 */
export function panchangaSunTimes(sr0: number | null, geo: GeoPosition, settings: CalcSettings): SunTimes {
  return sunTimesFromSunrise(sr0, geo, settings)
}

// ---------------------------------------------------------------------------------------------------
// Pure index vectors (spec panchanga §17.1) and names
// ---------------------------------------------------------------------------------------------------

/** spec panchanga §6: MOVABLE = [Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti]. */
const MOVABLE_KARANAS: readonly KaranaName[] = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti']

/**
 * spec panchanga §6 karanaName(k), k = 0..59. k 0 = Kimstughna; 1..56 movable; 57..59 fixed in the order of
 * `panchanga.karana.fixedOrder`: DEFAULT Shakuni, Chatushpada, Naga (WP-KAR, DRIK-DP); `suryaSiddhanta` = Shakuni,
 * Naga, Chatushpada (SS 2.67).
 */
export function karanaName(k: number, fixedOrder: CalcSettings['panchanga']['karana']['fixedOrder']): KaranaName {
  if (!Number.isInteger(k) || k < 0 || k > 59) throw new RangeError(`karana index out of range: ${k}`)
  if (k === 0) return 'Kimstughna'
  if (k <= 56) {
    const n = MOVABLE_KARANAS[(k - 1) % 7] // spec panchanga §6: MOVABLE[(k − 1) mod 7]; SS 2.68
    if (n === undefined) throw new Error('unreachable: karana')
    return n
  }
  const fixed: readonly KaranaName[] =
    fixedOrder === 'suryaSiddhanta' ? ['Shakuni', 'Naga', 'Chatushpada'] : ['Shakuni', 'Chatushpada', 'Naga']
  const n = fixed[k - 57]
  if (n === undefined) throw new Error('unreachable: fixed karana')
  return n
}

/** spec panchanga §3: paksha = Shukla for idx 0..14 (E < 180°), else Krishna; number in paksha = idx mod 15 + 1. */
export function pakshaOfTithi(tithiIdx: number): { paksha: 'shukla' | 'krishna'; numberInPaksha: number } {
  return { paksha: tithiIdx < 15 ? 'shukla' : 'krishna', numberInPaksha: (tithiIdx % 15) + 1 }
}

export interface PanchangaIndices {
  /** E = norm(λM − λS) */
  elongation: number
  /** Y = norm(λM + λS) */
  yogaAngle: number
  /** 0..29 */
  tithi: number
  /** 0..59 */
  karana: number
  karanaName: KaranaName
  /** 0..26 */
  nakshatra: number
  /** 1..4 (pada-in-nak = floor(λM·3/10) mod 4 + 1) */
  pada: number
  /** 0..26 */
  yoga: number
  moonRashi: number
  sunRashi: number
}

/** Pure index computation from λS, λM (spec panchanga §2.2, §8; vectors §17.1). */
export function panchangaIndices(
  lonSun: number,
  lonMoon: number,
  fixedOrder: CalcSettings['panchanga']['karana']['fixedOrder'] = 'shakuniChatushpadaNaga',
): PanchangaIndices {
  const E = elongation(lonSun, lonMoon)
  const Y = yogaAngle(lonSun, lonMoon)
  const karana = elementIndexFromAngle('karana', E)
  return {
    elongation: E,
    yogaAngle: Y,
    tithi: elementIndexFromAngle('tithi', E),
    karana,
    karanaName: karanaName(karana, fixedOrder),
    nakshatra: elementIndexFromAngle('nakshatra', lonMoon),
    pada: (elementIndexFromAngle('pada', lonMoon) % 4) + 1, // spec panchanga §2.2: that mod 4 + 1
    yoga: elementIndexFromAngle('yoga', Y),
    moonRashi: elementIndexFromAngle('moonRashi', lonMoon),
    sunRashi: elementIndexFromAngle('sunRashi', lonSun),
  }
}

/** spec panchanga §13.2: the 60 samvatsara names, idx 0 = Prabhava (spellings as cross-checked against DRIK-DP). */
export const SAMVATSARA_NAMES: readonly string[] = [
  'Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajapati', 'Angirasa', 'Shrimukha', 'Bhava', 'Yuva', 'Dhatri',
  'Ishvara', 'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrisha', 'Chitrabhanu', 'Svabhanu', 'Tarana', 'Parthiva', 'Vyaya',
  'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikriti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi',
  'Hevilambi', 'Vilambi', 'Vikari', 'Sharvari', 'Plava', 'Shubhakrit', 'Shobhakrit', 'Krodhi', 'Vishvavasu', 'Parabhava',
  'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhikrit', 'Paridhavi', 'Pramadicha', 'Ananda', 'Rakshasa', 'Nala',
  'Pingala', 'Kalayukta', 'Siddharthi', 'Raudra', 'Durmati', 'Dundubhi', 'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Akshaya',
]

/** spec panchanga §14.2 ritu order (Vasanta first). */
export const RITU_ORDER: readonly Ritu[] = ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira']

// ---------------------------------------------------------------------------------------------------
// Transitions (spec panchanga §9.1)
// ---------------------------------------------------------------------------------------------------

/**
 * Start (first instant) of element `idx` which holds at `jdUt`: transitionBefore(f, idx·S, jdUt) (spec panchanga §8,
 * §9.1). Float guard: if the exact index formula already gives `idx` while f is (by rounding) a hair below the
 * boundary, the element begins at `jdUt` itself (§2.2 clamp rule; never search a month back).
 */
export function elementStart(el: PanchangaElement, idx: number, jdUt: number, settings: CalcSettings): number {
  const d = ELEMENTS[el]
  const f = angleFn(d.angle, settings)
  const target = boundaryAngle(el, idx)
  if (wrap180(f(jdUt) - target) < 0) return jdUt
  return transitionBefore(f, target, jdUt, d.stepDays)
}

/**
 * End (= first instant of the next element) of element `idx` holding at `jdUt`: transitionAfter(f, (idx+1)·S, jdUt)
 * (spec panchanga §8, §9.1; (idx+1)·S = 360 ≡ 0 for the last index is handled by wrap180).
 */
export function elementEnd(el: PanchangaElement, idx: number, jdUt: number, settings: CalcSettings): number {
  const d = ELEMENTS[el]
  const f = angleFn(d.angle, settings)
  const target = boundaryAngle(el, idx + 1)
  if (wrap180(f(jdUt) - target) >= 0) return jdUt // float guard (see elementStart)
  return transitionAfter(f, target, jdUt, d.stepDays)
}

/** First instant > jdUt at which f ≡ target (spec panchanga §9.1), for an element's angle function. */
export function angleCrossingAfter(el: PanchangaElement, target: number, jdUt: number, settings: CalcSettings): number {
  const d = ELEMENTS[el]
  return transitionAfter(angleFn(d.angle, settings), target, jdUt, d.stepDays)
}

/** Last crossing ≤ jdUt of f ≡ target (spec panchanga §9.1 transitionBefore). */
export function angleCrossingBefore(el: PanchangaElement, target: number, jdUt: number, settings: CalcSettings): number {
  const d = ELEMENTS[el]
  return transitionBefore(angleFn(d.angle, settings), target, jdUt, d.stepDays)
}

/** Element occurrence holding at an instant, with the angular elapsed fraction (spec panchanga §8). */
export function elementSpanAt(
  el: PanchangaElement,
  jdUt: number,
  settings: CalcSettings,
): ElementSpan & { elapsedFraction: number; angle: number } {
  const d = ELEMENTS[el]
  const angle = elementAngle(el, jdUt, settings)
  const index = elementIndexFromAngle(el, angle)
  // spec panchanga §8: elapsedFraction = (f(jdUt) − idx·S) / S (angular, the classical measure), clamped to [0, 1).
  let elapsedFraction = (norm(angle) - boundaryAngle(el, index)) / d.span
  if (elapsedFraction < 0) elapsedFraction = 0
  if (elapsedFraction >= 1) elapsedFraction = 1 - Number.EPSILON
  return {
    index,
    start: elementStart(el, index, jdUt, settings),
    end: elementEnd(el, index, jdUt, settings),
    elapsedFraction,
    angle,
  }
}

/**
 * spec panchanga §9.2 dayElements: all occurrences touching [w0, w1). The first entry is the element holding at w0;
 * every later entry is the next index (transitions are single roots of strictly increasing functions, §2.2), so the
 * index is never re-derived at a transition instant.
 */
export function elementsInWindow(el: PanchangaElement, w0: number, w1: number, settings: CalcSettings): ElementSpan[] {
  const d = ELEMENTS[el]
  let i = elementIndexAt(el, w0, settings)
  let start = elementStart(el, i, w0, settings)
  let t = w0
  const out: ElementSpan[] = []
  for (let guard = 0; guard < 200; guard++) {
    const end = elementEnd(el, i, t, settings)
    out.push({ index: i, start, end })
    if (end >= w1) return out
    start = end
    t = end
    i = (i + 1) % d.count
  }
  throw new Error(`elementsInWindow(${el}): too many elements in window`)
}

/** spec panchanga §9.2–9.3: day list with pastNextSunrise and kshaya flags. */
function dayElementList(el: PanchangaElement, sr0: number, sr1: number, settings: CalcSettings, polar: boolean): DayElementSpan[] {
  return elementsInWindow(el, sr0, sr1, settings).map((e) => ({
    ...e,
    // spec panchanga §9.2: pastNextSunrise = end >= sr1 (undefined → false when there is no sunrise, §7).
    pastNextSunrise: !polar && e.end >= sr1,
    // spec panchanga §9.3 (review log change 2): kshaya iff start > sr0 ∧ end ≤ sr1.
    kshaya: !polar && e.start > sr0 && e.end <= sr1,
  }))
}

/** spec panchanga §9.3: vriddhi iff list[0].end > sr1 (strictly). */
function isVriddhi(list: readonly ElementSpan[], sr1: number): boolean {
  const first = list[0]
  return first !== undefined && first.end > sr1
}

// ---------------------------------------------------------------------------------------------------
// New/full moon, sankranti (spec panchanga §10, §11)
// ---------------------------------------------------------------------------------------------------

/** spec panchanga §11: next new moon (Amavasya end, E = 0) strictly after jdUt. */
export function nextNewMoon(jdUt: number, settings: CalcSettings): number {
  return angleCrossingAfter('tithi', 0, jdUt, settings)
}

/** Last new moon at or before jdUt (spec panchanga §12.2 nm1). */
export function newMoonAtOrBefore(jdUt: number, settings: CalcSettings): number {
  return angleCrossingBefore('tithi', 0, jdUt, settings)
}

/** spec panchanga §11: next full moon (Purnima end, E = 180°) strictly after jdUt. */
export function nextFullMoon(jdUt: number, settings: CalcSettings): number {
  return angleCrossingAfter('tithi', 180, jdUt, settings)
}

/** Next instant E = phase (0 new, 90 first quarter, 180 full, 270 last quarter) after jdUt (spec panchanga §17.3). */
export function nextLunarPhase(phaseDeg: 0 | 90 | 180 | 270, jdUt: number, settings: CalcSettings): number {
  return angleCrossingAfter('tithi', phaseDeg, jdUt, settings)
}

/** spec panchanga §10: next sankranti (λS = 30k) after jdUt; `sign` restricts to one rashi entry. */
export function nextSankranti(jdUt: number, settings: CalcSettings, sign?: number): { sign: number; jdUt: number } {
  const target = sign === undefined ? (elementIndexAt('sunRashi', jdUt, settings) + 1) * 30 : mod(sign, 12) * 30
  const t = angleCrossingAfter('sunRashi', target, jdUt, settings)
  return { sign: mod(Math.round(target / 30), 12), jdUt: t }
}

/** All sankrantis in [t0, t1) (spec panchanga §10). */
export function sankrantisBetween(t0: number, t1: number, settings: CalcSettings): { sign: number; jdUt: number }[] {
  return elementsInWindow('sunRashi', t0, t1, settings)
    .filter((e) => e.start >= t0 && e.start < t1)
    .map((e) => ({ sign: e.index, jdUt: e.start }))
}

// ---------------------------------------------------------------------------------------------------
// Masa (spec panchanga §12)
// ---------------------------------------------------------------------------------------------------

/** Seconds within which a sankranti and a new moon count as "near boundary" (spec panchanga §12.2). */
const MASA_NEAR_BOUNDARY_SECONDS = 60

export interface AmantaMonth extends MasaInfo {
  kshayaFollows: boolean
  start: number
  end: number
  /** Sidereal Sun rashi at the starting / ending new moon. */
  sunRashiAtStart: number
  sunRashiAtEnd: number
  /** |sankranti − new moon| < 60 s at either end (spec panchanga §12.2). */
  nearBoundary: boolean
}

/** True if a sankranti lies within 60 s of the instant `jdUt` (spec panchanga §12.2 near-boundary test). */
export function sankrantiWithin60s(jdUt: number, settings: CalcSettings): boolean {
  const s = geocentricSettings(settings)
  return sankrantiNearInstant(jdUt, siderealLongitude(jdUt, 'Su', s), s)
}

/** True if a sankranti lies within 60 s of the new moon `nm` (spec panchanga §12.2 near-boundary flag). */
function sankrantiNearInstant(nm: number, lonSunAtNm: number, settings: CalcSettings): boolean {
  const r = elementIndexFromAngle('sunRashi', lonSunAtNm)
  const past = norm(lonSunAtNm) - r * 30 // degrees since the last sankranti
  const ahead = (r + 1) * 30 - norm(lonSunAtNm) // degrees to the next sankranti
  // Sun speed ≤ 1.02°/day (§2.2) ⇒ 60 s ≈ 7.1e-4°; only then refine the instant exactly.
  const coarse = 0.002
  if (past < coarse) {
    const t = angleCrossingBefore('sunRashi', r * 30, nm, settings)
    if (Math.abs(nm - t) * 86400 < MASA_NEAR_BOUNDARY_SECONDS) return true
  }
  if (ahead < coarse) {
    const t = angleCrossingAfter('sunRashi', (r + 1) * 30, nm, settings)
    if (Math.abs(t - nm) * 86400 < MASA_NEAR_BOUNDARY_SECONDS) return true
  }
  return false
}

/**
 * spec panchanga §12.2 amantaMonth(t): new moon to new moon. name = (r1 + 1) mod 12 where r1 = sidereal Sun rashi
 * at the starting new moon (CC formulation); adhika iff no sankranti inside (nm1, nm2]; kshayaFollows iff two.
 * The rashi is evaluated at the exact new-moon instant with the half-open rule.
 */
export function amantaMonth(jdUt: number, settings: CalcSettings): AmantaMonth {
  const s = geocentricSettings(settings)
  const nm1 = newMoonAtOrBefore(jdUt, s)
  const nm2 = nextNewMoon(jdUt, s)
  const l1 = siderealLongitude(nm1, 'Su', s)
  const l2 = siderealLongitude(nm2, 'Su', s)
  const r1 = elementIndexFromAngle('sunRashi', l1)
  const r2 = elementIndexFromAngle('sunRashi', l2)
  const sankrantis = mod(r2 - r1, 12) // number of sankrantis inside (nm1, nm2]
  return {
    name: mod(r1 + 1, 12), // Sun in Meena (11) at the starting new moon → Chaitra (0)
    adhika: sankrantis === 0, // no sankranti in the lunar month → intercalary (SD; CC)
    kshayaFollows: sankrantis === 2, // month name (r1 + 2) mod 12 is skipped
    start: nm1,
    end: nm2,
    sunRashiAtStart: r1,
    sunRashiAtEnd: r2,
    nearBoundary: sankrantiNearInstant(nm1, l1, s) || sankrantiNearInstant(nm2, l2, s),
  }
}

/**
 * spec panchanga §12.3 purnimantaMonth(t): an adhika amanta month keeps its (adhika) label in both pakshas; Shukla
 * paksha has the amanta name; Krishna paksha takes the name of the next amanta month, without "adhika".
 * Purnimanta handling around a kshaya masa is UNVERIFIED (§12.3); start/end are not reported because the purnimanta
 * month around an adhika month has no single full-moon-to-full-moon extent.
 */
export function purnimantaMonth(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): MasaInfo {
  const A = amanta ?? amantaMonth(jdUt, settings)
  if (A.adhika) return { name: A.name, adhika: true }
  const E = elementAngle('tithi', jdUt, settings)
  if (E < 180) return { name: A.name, adhika: false } // Shukla paksha: same as amanta
  const N = amantaMonth(A.end + 1e-6, settings) // the next amanta month
  return { name: N.name, adhika: false }
}

// ---------------------------------------------------------------------------------------------------
// Years and samvatsara (spec panchanga §13)
// ---------------------------------------------------------------------------------------------------

/**
 * Starts of the amanta months named Chaitra in Gregorian year G: the new moons at which the sidereal Sun is in Meena
 * (r1 = 11 ⇒ name Chaitra, §12.2). Two such new moons ⇔ the first starts Adhika Chaitra.
 */
export function chaitraStarts(gregorianYear: number, settings: CalcSettings): number[] {
  const s = geocentricSettings(settings)
  // The search starts at Jan 1 0h UT, but never before the usable ephemeris start (astro-core §1.3): 1800-01-01 0h UT
  // is JD 2378496.5 < JD_UT_MIN. The Meena sankranti is in March, so the 1 h 8 min later start finds the same one.
  const from = Math.max(gregorianToJd(gregorianYear, 1, 1), JD_UT_MIN + 1e-3)
  const tMeena = angleCrossingAfter('sunRashi', 330, from, s) // Meena sankranti
  let nm = newMoonAtOrBefore(tMeena, s)
  const found: number[] = []
  for (let k = 0; k < 5; k++) {
    if (elementIndexAt('sunRashi', nm, s) === 11) found.push(nm)
    else if (found.length > 0) break
    nm = nextNewMoon(nm, s)
  }
  if (found.length === 0) throw new Error(`no Chaitra new moon found in ${gregorianYear}`)
  return found
}

/**
 * spec panchanga §13.1 year start ("Chaitradi") in Gregorian year G: start of the first amanta month named Chaitra;
 * with `panchanga.year.startsAtAdhikaChaitra = true` (DEFAULT) an Adhika Chaitra starts the year, else the nija
 * Chaitra does.
 */
export function yearStart(gregorianYear: number, settings: CalcSettings): number {
  const starts = chaitraStarts(gregorianYear, settings)
  const v = settings.panchanga.year.startsAtAdhikaChaitra ? starts[0] : starts[starts.length - 1]
  if (v === undefined) throw new Error('unreachable: year start')
  return v
}

/** spec panchanga §13.4 constants. */
export const KALI_EPOCH_UT = 588465.5 - 75.7683 / 360 // midnight at Ujjain beginning Kali Yuga (3102 BCE Feb 17/18 Jul.)
export const CIVIL_DAYS_MAHAYUGA = 1577917828 // SS 1.37 (verse number UNVERIFIED)
export const JUPITER_REVS_MAHAYUGA = 364212 // SS 364220 with bija −8 (fitted, UNVERIFIED; spec §13.4 note)

/** spec panchanga §13.4: jovianSigns(t) = (t − KALI_EPOCH_UT) × JUP_REVS_MY × 12 / CIVIL_DAYS_MY (count from Kali only). */
export function jovianSigns(jdUt: number): number {
  return ((jdUt - KALI_EPOCH_UT) * JUPITER_REVS_MAHAYUGA * 12) / CIVIL_DAYS_MAHAYUGA
}

/** spec panchanga §13.4: jovianIdx(t) = (floor(jovianSigns(t)) + 26) mod 60 (26 = Vijaya, SS 1.55). */
export function jovianIndex(jdUt: number): number {
  return mod(Math.floor(jovianSigns(jdUt)) + 26, 60)
}

/** spec panchanga §13.4: jovianYearChange(n) = KALI_EPOCH_UT + n × CIVIL_DAYS_MY / (12 × JUP_REVS_MY). */
export function jovianYearChange(n: number): number {
  return KALI_EPOCH_UT + (n * CIVIL_DAYS_MAHAYUGA) / (12 * JUPITER_REVS_MAHAYUGA)
}

/**
 * The running Jovian (Barhaspatya) year at an instant with its model start/end (spec panchanga §13.4). The instants
 * are approximate (model 2–3.5 h late vs DRIK 2024–2030): display to the hour only, marked "approximate".
 */
export function jovianYearSpan(jdUt: number): { index: number; start: number; end: number } {
  const n = Math.floor(jovianSigns(jdUt))
  return { index: mod(n + 26, 60), start: jovianYearChange(n), end: jovianYearChange(n + 1) }
}

/** Mesha sankranti (λS = 0°) in April of Gregorian year G (spec panchanga §13.4). */
export function meshaSankranti(gregorianYear: number, settings: CalcSettings): number {
  return angleCrossingAfter('sunRashi', 0, gregorianToJd(gregorianYear, 3, 1), geocentricSettings(settings))
}

/**
 * spec panchanga §13.4 VS year name jovianIdx(MeshaSankranti(G)). When March 1 of G precedes the usable ephemeris
 * (only G = 1799, for instants 1800-02-01 .. the 1800 year start), MeshaSankranti(G) cannot be evaluated. It is then
 * bracketed from MeshaSankranti(G + 1) (Review log R2): the sidereal Sun moves 0.952–1.020 °/day, so the previous
 * 0° crossing lies in [MS(G+1) − 379, MS(G+1) − 351] d; if that bracket reaches before March 1 of G, MS(G) can also be
 * MS(G+1) itself. The name is returned only when it is the same for every possible instant.
 */
export function jovianAtMeshaSankranti(gregorianYear: number, settings: CalcSettings): number {
  const march1 = gregorianToJd(gregorianYear, 3, 1)
  if (march1 >= JD_UT_MIN) return jovianIndex(meshaSankranti(gregorianYear, settings))
  const next = meshaSankranti(gregorianYear + 1, settings)
  const lo = next - 379
  const hi = next - 351
  const candidates = new Set<number>()
  if (hi >= march1) {
    candidates.add(jovianIndex(Math.max(lo, march1)))
    candidates.add(jovianIndex(hi))
  }
  if (lo < march1) candidates.add(jovianIndex(next))
  const [only] = candidates
  if (candidates.size !== 1 || only === undefined) {
    throw new EphemerisError(
      'DATE_OUT_OF_RANGE',
      `North samvatsara of ${gregorianYear}: Mesha sankranti is before the ephemeris range and its Jovian year is ambiguous`,
    )
  }
  return only
}

export interface YearDetail extends YearInfo {
  /** Gregorian year in which the current VS/Shaka year began. */
  startGregorianYear: number
}

/**
 * spec panchanga §13.1–13.4 year numbers and samvatsaras at an instant.
 * - Shaka = G − 78 from the year start in Gregorian year G, else G − 79; VS = Shaka + 135; Kali = Shaka + 3179.
 * - VS Kartikadi = Shaka + 135 from the start of amanta Kartika to the next year start, else Shaka + 134.
 * - South samvatsara = (Shaka + 11) mod 60; Kartikadi name = (VS_Kartikadi + 8) mod 60 (§13.3).
 * - North: `jovianAtMeshaSankranti` = jovianIdx(MeshaSankranti(G)) with G the Gregorian year the VS year begins
 *   (DEFAULT); `fixedOffset` = (VS + 9) mod 60 (§13.4).
 */
export function yearInfoAt(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): YearDetail {
  const G = jdToGregorian(jdUt).year // year starts fall in March/April, so the UT calendar year is unambiguous
  // The previous year's start itself is never needed (and for G = 1800 lies outside the ephemeris, astro-core §1.3).
  const startG = jdUt >= yearStart(G, settings) ? G : G - 1
  const shaka = startG - 78
  const vsChaitradi = shaka + 135
  const kali = shaka + 3179
  const A = amanta ?? amantaMonth(jdUt, settings)
  // §13.1 Kartikadi: months Kartika (7) .. Phalguna (11) lie after the amanta Kartika start. An Adhika Chaitra that
  // does not start the year (startsAtAdhikaChaitra = false) is the last month of the previous year, also after
  // Kartika. Behaviour around an adhika/kshaya Kartika is UNVERIFIED.
  const afterKartika = A.name >= 7 || (A.name === 0 && A.adhika && !settings.panchanga.year.startsAtAdhikaChaitra)
  const vsKartikadi = afterKartika ? shaka + 135 : shaka + 134
  const north =
    settings.panchanga.samvatsara.north === 'fixedOffset'
      ? mod(vsChaitradi + 9, 60)
      : jovianAtMeshaSankranti(startG, settings)
  return {
    shaka,
    vsChaitradi,
    vsKartikadi,
    kali,
    samvatsaraSouth: mod(shaka + 11, 60),
    samvatsaraNorth: north,
    samvatsaraKartikadi: mod(vsKartikadi + 8, 60),
    jovianRunning: jovianIndex(jdUt),
    startGregorianYear: startG,
  }
}

function toYearInfo(d: YearDetail): YearInfo {
  return {
    shaka: d.shaka,
    vsChaitradi: d.vsChaitradi,
    vsKartikadi: d.vsKartikadi,
    kali: d.kali,
    samvatsaraSouth: d.samvatsaraSouth,
    samvatsaraNorth: d.samvatsaraNorth,
    samvatsaraKartikadi: d.samvatsaraKartikadi,
    jovianRunning: d.jovianRunning,
  }
}

// ---------------------------------------------------------------------------------------------------
// Ayana and ritu (spec panchanga §14)
// ---------------------------------------------------------------------------------------------------

/** Tropical Sun = sidereal + true ayanamsa (astro-core §2.2). Internal only (GOALS: no tropical output). */
function tropicalSunLongitude(jdUt: number, settings: CalcSettings): number {
  const s = geocentricSettings(settings)
  return norm(siderealLongitude(jdUt, 'Su', s) + trueAyanamsaUt(jdUt, s))
}

/** spec panchanga §14.1: Uttarayana while λ ∈ [270°, 360°) ∪ [0°, 90°), else Dakshinayana (SS 14.9). */
export function ayanaOfLongitude(lonSun: number): 'uttarayana' | 'dakshinayana' {
  const l = norm(lonSun)
  return l >= 270 || l < 90 ? 'uttarayana' : 'dakshinayana'
}

/** spec panchanga §14.1 with `panchanga.ayana.system` (sidereal DEFAULT; tropical = Drik "Drik Ayana"). */
export function ayanaAt(jdUt: number, settings: CalcSettings): 'uttarayana' | 'dakshinayana' {
  const lon =
    settings.panchanga.ayana.system === 'tropical'
      ? tropicalSunLongitude(jdUt, settings)
      : siderealLongitude(jdUt, 'Su', geocentricSettings(settings))
  return ayanaOfLongitude(lon)
}

/** spec panchanga §14.2 lunar ritu: Chaitra+Vaishakha = Vasanta, …, Magha+Phalguna = Shishira (adhika keeps its name). */
export function rituOfMasa(masaName: number): Ritu {
  const r = RITU_ORDER[Math.floor(mod(masaName, 12) / 2)]
  if (r === undefined) throw new Error('unreachable: ritu')
  return r
}

/** spec panchanga §14.2 solar ritu (SS 14.10): Meena+Mesha = Vasanta, …, Makara+Kumbha = Shishira. */
export function rituOfSunSign(sign: number): Ritu {
  const r = RITU_ORDER[Math.floor(mod(sign + 1, 12) / 2)]
  if (r === undefined) throw new Error('unreachable: ritu')
  return r
}

/** spec panchanga §14.2 with `panchanga.ritu.system`. */
export function rituAt(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): Ritu {
  switch (settings.panchanga.ritu.system) {
    case 'lunar':
      return rituOfMasa((amanta ?? amantaMonth(jdUt, settings)).name)
    case 'solarSidereal':
      return rituOfSunSign(elementIndexAt('sunRashi', jdUt, settings))
    case 'solarTropical':
      return rituOfSunSign(elementIndexFromAngle('sunRashi', tropicalSunLongitude(jdUt, settings)))
  }
}

// ---------------------------------------------------------------------------------------------------
// Day divisions (spec panchanga §15)
// ---------------------------------------------------------------------------------------------------

/** spec panchanga §15.1 (1-based eighth of the day), index = vara 0 = Sunday. Verified cell-by-cell vs DRIK-DP. */
const RAHU_PART = [8, 2, 7, 5, 6, 4, 3] as const
const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6] as const
const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1] as const

function eighth(sr0: number, ss0: number, part: number): TimeSpan {
  const D = ss0 - sr0
  // spec panchanga §15.1: part p = [sr0 + (p−1)·D/8, sr0 + p·D/8)
  return { start: sr0 + ((part - 1) * D) / 8, end: sr0 + (part * D) / 8 }
}

function partFor(table: readonly number[], vara: number): number {
  const p = table[vara]
  if (p === undefined) throw new RangeError(`vara out of range: ${vara}`)
  return p
}

/** spec panchanga §15.1 Rahu kalam, Yamaganda, Gulika kalam for a vara and day [sr0, ss0). */
export function kalams(vara: number, sr0: number, ss0: number): { rahuKalam: TimeSpan; yamaganda: TimeSpan; gulikaKalam: TimeSpan } {
  return {
    rahuKalam: eighth(sr0, ss0, partFor(RAHU_PART, vara)),
    yamaganda: eighth(sr0, ss0, partFor(YAMAGANDA_PART, vara)),
    gulikaKalam: eighth(sr0, ss0, partFor(GULIKA_PART, vara)),
  }
}

/** spec panchanga §15.2: 15 day muhurtas of D/15 and 15 night muhurtas of N/15. */
export function muhurtas(sr0: number, ss0: number, sr1: number): { day: TimeSpan[]; night: TimeSpan[] } {
  const D = ss0 - sr0
  const N = sr1 - ss0
  const day: TimeSpan[] = []
  const night: TimeSpan[] = []
  for (let i = 0; i < 15; i++) {
    day.push({ start: sr0 + (i * D) / 15, end: sr0 + ((i + 1) * D) / 15 })
    night.push({ start: ss0 + (i * N) / 15, end: ss0 + ((i + 1) * N) / 15 })
  }
  return { day, night }
}

/** spec panchanga §15.3: Abhijit = [sr0 + 7·D/15, sr0 + 8·D/15) (8th day muhurta; length D/15, not 48 min). */
export function abhijitSpan(sr0: number, ss0: number): TimeSpan {
  const D = ss0 - sr0
  return { start: sr0 + (7 * D) / 15, end: sr0 + (8 * D) / 15 }
}

/** spec panchanga §15.4 CHALDEAN = [Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon] (SS 12.31, 12.79). */
export const CHALDEAN_ORDER: readonly SevenPlanetId[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo']

function varaLord(vara: number): SevenPlanetId {
  const l = VARA_LORDS[mod(vara, 7)]
  if (l === undefined) throw new Error('unreachable: vara lord')
  return l
}

/**
 * spec panchanga §15.4 horas: lord of hora i = CHALDEAN[(k0 + i) mod 7], k0 = position of the vara lord (first hora
 * = vara lord, BPHS-G ch. 27). `unequal` (DEFAULT): 12 day horas of D/12 then 12 night horas of N/12; `equal60`:
 * 24 one-hour horas from sr0 (UNVERIFIED as a tradition; hora 24 may end before or after sr1, shown as is).
 */
export function horas(vara: number, sr0: number, ss0: number, sr1: number, system: 'unequal' | 'equal60'): HoraSpan[] {
  const k0 = CHALDEAN_ORDER.indexOf(varaLord(vara))
  const D = ss0 - sr0
  const N = sr1 - ss0
  const out: HoraSpan[] = []
  for (let i = 0; i < 24; i++) {
    const lord = CHALDEAN_ORDER[(k0 + i) % 7]
    if (lord === undefined) throw new Error('unreachable: hora lord')
    let start: number
    let end: number
    if (system === 'equal60') {
      start = sr0 + i / 24
      end = sr0 + (i + 1) / 24
    } else if (i < 12) {
      start = sr0 + (i * D) / 12
      end = sr0 + ((i + 1) * D) / 12
    } else {
      start = ss0 + ((i - 12) * N) / 12
      end = ss0 + ((i - 11) * N) / 12
    }
    out.push({ lord, start, end })
  }
  return out
}

/** spec panchanga §15.5 choghadiya names by planet. */
const CHOGHADIYA_NAME: Readonly<Record<SevenPlanetId, ChoghadiyaSpan['name']>> = {
  Su: 'Udveg',
  Mo: 'Amrit',
  Ma: 'Rog',
  Me: 'Labh',
  Ju: 'Shubh',
  Ve: 'Chal',
  Sa: 'Kaal',
}

/**
 * spec panchanga §15.5 choghadiya: day part j lord = WEEKDAY_LORD[(vara + 5j) mod 7], night part j lord =
 * WEEKDAY_LORD[(vara + 4 + 4j) mod 7]; day and night each in 8 equal parts.
 */
export function choghadiya(vara: number, sr0: number, ss0: number, sr1: number): { day: ChoghadiyaSpan[]; night: ChoghadiyaSpan[] } {
  const D = ss0 - sr0
  const N = sr1 - ss0
  const day: ChoghadiyaSpan[] = []
  const night: ChoghadiyaSpan[] = []
  for (let j = 0; j < 8; j++) {
    const dl = varaLord(vara + 5 * j)
    const nl = varaLord(vara + 4 + 4 * j)
    day.push({ lord: dl, name: CHOGHADIYA_NAME[dl], start: sr0 + (j * D) / 8, end: sr0 + ((j + 1) * D) / 8 })
    night.push({ lord: nl, name: CHOGHADIYA_NAME[nl], start: ss0 + (j * N) / 8, end: ss0 + ((j + 1) * N) / 8 })
  }
  return { day, night }
}

// ---------------------------------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------------------------------

function polarWarning(what: string): ChartWarning {
  return {
    code: 'SUNRISE_POLAR',
    severity: 'warning',
    message: `No sunrise/sunset at this place (${what}): vara, udaya elements, kshaya/vriddhi, Rahu kalam, hora, choghadiya and Abhijit are undefined.`,
    source: 'panchanga §7; astro-core §6.2',
  }
}

function masaNearWarning(): ChartWarning {
  return {
    code: 'MASA_NEAR_BOUNDARY',
    severity: 'warning',
    message: 'A sankranti falls within 60 s of a new moon bounding this lunar month; the month name/adhika status may differ between ephemerides.',
    source: 'panchanga §12.2',
  }
}

function unverifiedWarning(message: string, source: string): ChartWarning {
  return { code: 'UNVERIFIED_RULE', severity: 'info', message, source }
}

/** Warnings for active non-default UNVERIFIED panchanga settings (spec panchanga §13.4, §15.3, §15.4). */
function settingWarnings(settings: CalcSettings, vara: number | null): ChartWarning[] {
  const w: ChartWarning[] = []
  const p = settings.panchanga
  if (p.hora.system === 'equal60') {
    w.push(unverifiedWarning('Hora system "equal60" (24 one-hour horas) is UNVERIFIED as a tradition.', 'panchanga §15.4'))
  }
  if (p.samvatsara.north === 'fixedOffset') {
    w.push(unverifiedWarning('Northern samvatsara "fixedOffset" ((VS + 9) mod 60) ignores Jovian expunction and is correct only until 2027.', 'panchanga §13.4'))
  }
  if (p.abhijit.wednesday === 'show' && vara === 3) {
    w.push(unverifiedWarning('Abhijit muhurta shown on Wednesday; mainstream almanacs print "None" (classical source UNVERIFIED).', 'panchanga §15.3'))
  }
  return w
}

// ---------------------------------------------------------------------------------------------------
// Birth panchanga (spec panchanga §8)
// ---------------------------------------------------------------------------------------------------

/** Weekday (0 = Sunday) of a Gregorian civil date: (JDN + 1) mod 7 (astro-core §6.2 weekday formula with lon = 0). */
export function civilWeekday(date: Pick<LocalDateTime, 'year' | 'month' | 'day'>): number {
  return weekdayAt(gregorianToJd(date.year, date.month, date.day), 0)
}

/**
 * spec panchanga §8 panchangaAt(jdUt, place): the five limbs at an instant with start/end and angular elapsed
 * fraction, plus vara (weekday of sunriseBefore, astro-core §6.2), masa, year, ayana and ritu at the instant.
 * `civilDate` is the civil (wall-clock) date of the instant, used only to report whether the vara differs from the
 * civil weekday (display §8.3). Polar: vara/dayNight are null and a SUNRISE_POLAR warning is pushed.
 */
export function birthPanchanga(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  civilDate: Pick<LocalDateTime, 'year' | 'month' | 'day'>,
  warnings: ChartWarning[] = [],
): BirthPanchanga {
  const sr = panchangaSunriseBefore(jdUt, geo, settings)
  const sun: SunTimes = panchangaSunTimes(sr, geo, settings)
  const cw = civilWeekday(civilDate)
  let vara: BirthPanchanga['vara'] = null
  let dayNight: BirthPanchanga['dayNight'] = null
  if (sr === null) {
    warnings.push(polarWarning('birth day'))
  } else {
    const idx = varaOfSunrise(sr, geo.lon, geo.dateLineShift) // spec panchanga §7 / astro-core §6.2 Review log 10
    vara = { index: idx, lord: varaLord(idx), civilWeekday: cw, differsFromCivil: idx !== cw }
    // Day birth: sunrise ≤ t < sunset of the same Hindu day (astro-core §6.2 day = sunrise to sunrise).
    if (sun.sunset !== null) dayNight = jdUt < sun.sunset ? 'day' : 'night'
  }

  const t = elementSpanAt('tithi', jdUt, settings)
  const n = elementSpanAt('nakshatra', jdUt, settings)
  const y = elementSpanAt('yoga', jdUt, settings)
  const k = elementSpanAt('karana', jdUt, settings)
  const { sun: lS, moon: lM } = sunMoonAt(jdUt, settings)
  const idx = panchangaIndices(lS, lM, settings.panchanga.karana.fixedOrder)
  const lord = VIMSHOTTARI_ORDER[n.index % 9] // spec panchanga §4: BPHS 46.12, Ashwini → Ketu
  if (lord === undefined) throw new Error('unreachable: nakshatra lord')

  const amanta = amantaMonth(jdUt, settings)
  if (amanta.nearBoundary) warnings.push(masaNearWarning())
  const purnimanta = purnimantaMonth(jdUt, settings, amanta)
  const year = toYearInfo(yearInfoAt(jdUt, settings, amanta))

  return {
    sun,
    vara,
    tithi: { index: t.index, start: t.start, end: t.end, ...pakshaOfTithi(t.index), elapsedFraction: t.elapsedFraction },
    nakshatra: { index: n.index, start: n.start, end: n.end, pada: idx.pada, lord, elapsedFraction: n.elapsedFraction },
    yoga: { index: y.index, start: y.start, end: y.end, elapsedFraction: y.elapsedFraction },
    karana: {
      index: k.index,
      start: k.start,
      end: k.end,
      name: karanaName(k.index, settings.panchanga.karana.fixedOrder),
      elapsedFraction: k.elapsedFraction,
    },
    moonSign: idx.moonRashi,
    sunSign: idx.sunRashi,
    paksha: pakshaOfTithi(t.index).paksha, // spec panchanga §11: Shukla iff E < 180°
    masa: { amanta: stripAmanta(amanta), purnimanta },
    year,
    ayana: ayanaAt(jdUt, settings),
    ritu: rituAt(jdUt, settings, amanta),
    dayNight,
  }
}

function stripAmanta(a: AmantaMonth): MasaInfo {
  return { name: a.name, adhika: a.adhika, kshayaFollows: a.kshayaFollows, start: a.start, end: a.end }
}

// ---------------------------------------------------------------------------------------------------
// Day panchanga (spec panchanga §16)
// ---------------------------------------------------------------------------------------------------

/** Parse "YYYY-MM-DD" into a validated in-range civil date (astro-core §1.3). */
export function parseCivilDate(date: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) throw new TimeError('INVALID_INPUT', `Invalid civil date "${date}" (expected YYYY-MM-DD)`)
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (month < 1 || month > 12 || day < 1 || day > dim) {
    throw new TimeError('INVALID_INPUT', `Invalid civil date "${date}"`)
  }
  assertCivilDateInRange({ year, month, day })
  return { year, month, day }
}

/**
 * spec panchanga §16 DayPanchanga for a civil date and place.
 * - sr0 = sunriseOnCivilDate(D, P), ss0 = first sunset after sr0, sr1 = next sunrise (§7, astro-core §6.2), all with
 *   the global `core.sunrise.definition` (§2.3).
 * - Element lists touch [sr0, sr1) (§9.2); udaya = element at sr0; kshaya/vriddhi per §9.3; near-boundary per §9.4
 *   (checked at sr0 and, for the kshaya/vriddhi status, at sr1).
 * - Masa/paksha/year/ayana/ritu are evaluated at sr0 (§12.4, §13.1, §14.2).
 * - Polar (no sunrise/sunset, §7): element lists cover the local-mean civil day [jd0, jd0 + 1) (astro-core §6.2
 *   jd0 = julday(Y,M,D,0) − lon/360) and every sunrise-dependent value is null.
 * - `date` is a civil date of the clock in use at the place. By default that is the place's zone at local noon
 *   (time.lmtPolicy applied, astro-core §4.4); a caller whose clock is a fixed UTC offset (a fixed-offset chart, a
 *   cross-check case) passes it as `fixedOffsetMinutes`. The offset gives the date-line shift (astro-core §6.2
 *   Review log 10).
 */
export function dayPanchanga(date: string, place: Place, settings: CalcSettings, fixedOffsetMinutes?: number): DayPanchanga {
  const { year, month, day } = parseCivilDate(date)
  const civilOffset =
    fixedOffsetMinutes === undefined
      ? civilNoonOffset(place, { year, month, day }, settings)
      : { minutes: fixedOffsetMinutes, birthplaceLmt: false }
  const shift = dateLineShift(civilOffset.minutes, place.lon)
  const geo: GeoPosition = { lat: place.lat, lon: place.lon, elevation: place.elevation, dateLineShift: shift }
  const sr0 = panchangaSunriseOnCivilDate(year, month, day, geo, settings)
  const sun = panchangaSunTimes(sr0, geo, settings)
  const warnings: ChartWarning[] = []
  const nearBoundary: string[] = []
  const ss0 = sun.sunset
  const sr1 = sun.nextSunrise
  const polar = sr0 === null || ss0 === null || sr1 === null || !(sr0 < ss0 && ss0 < sr1)

  let w0: number
  let w1: number
  if (polar || sr0 === null || sr1 === null || ss0 === null) {
    warnings.push(polarWarning(date))
    w0 = gregorianToJd(year, month, day) - shift - place.lon / 360
    w1 = w0 + 1
  } else {
    w0 = sr0
    w1 = sr1
  }

  const fixedOrder = settings.panchanga.karana.fixedOrder
  const tithi = dayElementList('tithi', w0, w1, settings, polar).map((e) => ({ ...e, ...pakshaOfTithi(e.index) }))
  const nakshatra = dayElementList('nakshatra', w0, w1, settings, polar).map((e) => {
    const lord = VIMSHOTTARI_ORDER[e.index % 9] // spec panchanga §4 (BPHS 46.12)
    if (lord === undefined) throw new Error('unreachable: nakshatra lord')
    return { ...e, lord, padaEnds: padaEnds(e, settings) }
  })
  const yoga = dayElementList('yoga', w0, w1, settings, polar)
  const karana = dayElementList('karana', w0, w1, settings, polar).map((e) => ({ ...e, name: karanaName(e.index, fixedOrder) }))
  const moonRashiList = elementsInWindow('moonRashi', w0, w1, settings)
  const moonRashi = moonRashiList.map((e) => ({ index: e.index, end: e.end }))
  const sunRashiList = elementsInWindow('sunRashi', w0, w1, settings)
  const firstSun = sunRashiList[0]
  if (firstSun === undefined) throw new Error('unreachable: sun rashi list')
  const secondSun = sunRashiList[1]
  // spec panchanga §16 sunRashi {idx, sankrantiInstantIfToday}: idx at the day start, sankranti inside [w0, w1).
  const sunRashi = { index: firstSun.index, sankrantiToday: secondSun !== undefined ? secondSun.start : null }

  const firstOf = <T extends ElementSpan>(l: readonly T[]): T => {
    const f = l[0]
    if (f === undefined) throw new Error('unreachable: empty element list')
    return f
  }

  if (polar || sr0 === null || sr1 === null || ss0 === null) {
    warnings.push(...settingWarnings(settings, null))
    return {
      date,
      place,
      civilOffset,
      sunriseDefinition: settings.core.sunrise.definition,
      ayanamsaMode: settings.core.ayanamsa.mode,
      sun,
      moonSignAtSunrise: null,
      sunSignAtSunrise: null,
      vara: null,
      tithi,
      udayaTithi: null,
      tithiVriddhi: false,
      nakshatra,
      udayaNakshatra: null,
      nakshatraVriddhi: false,
      yoga,
      udayaYoga: null,
      karana,
      moonRashi,
      sunRashi,
      masa: null,
      paksha: null,
      year: null,
      ayana: null,
      ritu: null,
      rahuKalam: null,
      yamaganda: null,
      gulikaKalam: null,
      abhijit: null,
      muhurtas: null,
      horas: [],
      choghadiya: null,
      flags: { nearBoundary, polarUndefined: true },
      warnings,
    }
  }

  // spec panchanga §9.4: near-boundary if any transition is within nearBoundarySeconds of sr0 (udaya value) or of
  // sr1 (kshaya/vriddhi status; e.g. §17.4 2025-12-19 under hinduGeometric, margin 1.7 s at the next sunrise).
  const thr = settings.panchanga.nearBoundarySeconds
  const checkNear = (name: string, list: readonly ElementSpan[]): void => {
    const instants = list.flatMap((e) => [e.start, e.end])
    if (instants.some((x) => Math.abs(x - sr0) * 86400 < thr)) nearBoundary.push(`${name}:sunrise`)
    if (instants.some((x) => Math.abs(x - sr1) * 86400 < thr)) nearBoundary.push(`${name}:nextSunrise`)
  }
  checkNear('tithi', tithi)
  checkNear('nakshatra', nakshatra)
  checkNear('yoga', yoga)
  checkNear('karana', karana)
  checkNear('moonRashi', moonRashiList)
  checkNear('sunRashi', sunRashiList)

  const varaIdx = varaOfSunrise(sr0, place.lon, shift) // spec panchanga §7 / astro-core §6.2 Review log 10
  const amanta = amantaMonth(sr0, settings) // spec panchanga §12.4: day-level masa at sr0
  if (amanta.nearBoundary) {
    nearBoundary.push('masa')
    warnings.push(masaNearWarning())
  }
  if (nearBoundary.length > 0) {
    warnings.push({
      code: 'PANCHANGA_NEAR_BOUNDARY',
      severity: 'warning',
      message: `An element transition is within ${thr} s of sunrise (${nearBoundary.join(', ')}); a different sunrise definition, coordinates or ephemeris can change the udaya value or kshaya/vriddhi status.`,
      source: 'panchanga §9.4',
    })
  }
  warnings.push(...settingWarnings(settings, varaIdx))

  const sunrise = sunMoonAt(sr0, settings)
  const k = kalams(varaIdx, sr0, ss0)
  // spec panchanga §15.3: Abhijit on Wednesday is "None" under the DEFAULT `abhijit.wednesday = none`.
  const abhijit = varaIdx === 3 && settings.panchanga.abhijit.wednesday === 'none' ? null : abhijitSpan(sr0, ss0)

  return {
    date,
    place,
    civilOffset,
    sunriseDefinition: settings.core.sunrise.definition,
    ayanamsaMode: settings.core.ayanamsa.mode,
    sun,
    moonSignAtSunrise: elementIndexFromAngle('moonRashi', sunrise.moon),
    sunSignAtSunrise: elementIndexFromAngle('sunRashi', sunrise.sun),
    vara: { index: varaIdx, lord: varaLord(varaIdx) },
    tithi,
    udayaTithi: firstOf(tithi).index, // spec panchanga §9.3: element prevailing at sr0
    tithiVriddhi: isVriddhi(tithi, sr1),
    nakshatra,
    udayaNakshatra: firstOf(nakshatra).index,
    nakshatraVriddhi: isVriddhi(nakshatra, sr1),
    yoga,
    udayaYoga: firstOf(yoga).index,
    karana,
    moonRashi,
    sunRashi,
    masa: { amanta: stripAmanta(amanta), purnimanta: purnimantaMonth(sr0, settings, amanta) },
    paksha: pakshaOfTithi(firstOf(tithi).index).paksha,
    year: toYearInfo(yearInfoAt(sr0, settings, amanta)),
    ayana: ayanaAt(sr0, settings),
    ritu: rituAt(sr0, settings, amanta),
    rahuKalam: k.rahuKalam,
    yamaganda: k.yamaganda,
    gulikaKalam: k.gulikaKalam,
    abhijit,
    muhurtas: muhurtas(sr0, ss0, sr1),
    horas: horas(varaIdx, sr0, ss0, sr1, settings.panchanga.hora.system),
    choghadiya: settings.panchanga.choghadiya.enabled ? choghadiya(varaIdx, sr0, ss0, sr1) : null,
    flags: { nearBoundary, polarUndefined: false },
    warnings,
  }
}

/**
 * End instants of the 4 padas of a nakshatra occurrence (spec panchanga §16 padaEnds[4]; pada boundaries at
 * multiples of 10/3°, §2.2). The 4th pada ends with the nakshatra.
 */
function padaEnds(nak: ElementSpan, settings: CalcSettings): number[] {
  const out: number[] = []
  for (let p = 1; p <= 3; p++) {
    const target = boundaryAngle('pada', nak.index * 4 + p)
    out.push(angleCrossingAfter('pada', target, nak.start, settings))
  }
  out.push(nak.end)
  return out
}
