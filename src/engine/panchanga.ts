/**
 * Panchanga engine (spec docs/spec/panchanga.md; sunrise/vara from astro-core §6).
 *
 * - Element functions (spec panchanga §2.2): tithi/karana from E = norm(λM − λS), nakshatra/pada/Moon rashi from λM,
 *   yoga from Y = norm(λM + λS), sankranti from λS. Sidereal and geocentric (panchanga conventions).
 * - Two ayanamsa bases (spec panchanga §2.5): `chartGeoSettings` (the chart ayanamsa) and `calendarSettings` (the
 *   calendar ayanamsa `panchanga.calendarAyanamsa`). The named calendar functions (§10 `nextSankranti`,
 *   `sankrantisBetween`, `sankrantiWithin60s`; §12 masa; §13 years; §14 ayana and ṛtu) resolve `calendarSettings`
 *   themselves, whoever calls them (§2.5.3). The generic element functions (`elementIndexAt`, `elementSpanAt`,
 *   `elementsInWindow`, `angleCrossingAfter/Before`, …) use the ayanamsa of the settings they are given, the
 *   `sunRashi` element included: pass `calendarSettings(s)` for the calendar basis. The birth record mixes the two
 *   bases per limb and says so in `basis` (D5′); the day record is wholly on the calendar basis.
 * - The topocentric dual of the birth limbs (§8.2) is the only topocentric output.
 * - Transition instants (§9.1) use the bracket + bisection solver of `math.ts` (tolerance 0.01 s); they are
 *   place-independent (§2.3).
 * - Day records (§16) use the global `core.sunrise.definition` (§2.3); a polar or partly polar day is assembled from
 *   the §15 divisions, where each value is `null` exactly when the events it needs are missing, with one SUNRISE_POLAR
 *   warning that names them (§7, §15.0.2, §16.2).
 *
 * Every rule below cites its spec section. "UNVERIFIED" items of the spec are implemented as specified and flagged
 * where the spec asks for it.
 */
import type {
  AyanamsaBasis,
  AyanamsaMode,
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
  TopocentricPanchanga,
  YearInfo,
} from '@shared/types'
import {
  CHATUSHPADA_NAME,
  JD_UT_MIN,
  KIMSTUGHNA_NAME,
  MOVABLE_KARANA_NAMES,
  NAGA_NAME,
  NAKSHATRA_NAMES,
  PAKSHA_NAMES,
  SHAKUNI_NAME,
  SIGN_NAMES,
  tithiName,
  VARA_LORDS,
  VIMSHOTTARI_ORDER,
  YOGA_NAMES,
} from '@shared/constants'
import { effectiveCalendarAyanamsa } from '@shared/settings'
import { dateLineShift, gregorianToJd, jdToGregorian, mod, norm, placeGeo, transitionAfter, transitionBefore, varaOfSunrise, weekdayAt, wrap180 } from './math'
import { EphemerisError, siderealLongitude, siderealPosition, sunriseBefore, sunriseOnCivilDate, sunTimesFromSunrise, trueAyanamsaUt } from './ephemeris'
import { assertCivilDateInRange, civilNoonOffset, TimeError } from './time'
import {
  choghadiyaSlot,
  clockDay,
  dayDivisions,
  dayMoonEvents,
  dayRecordFromDivisions,
  localMeanMidnight,
  panchangaPeriods,
  type DayRecordBase,
  type PanchangaDayContext,
} from './panchangaPeriods'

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
 * spec panchanga §2.5.1 chartGeo(s): `s` with `core.positions.topocentric := false`. Panchanga positions are
 * geocentric (conventions; §2.3 "Element transition instants do not depend on sunrise or place"); the only
 * topocentric values are the birth dual of §8.2.
 */
export function chartGeoSettings(s: CalcSettings): CalcSettings {
  if (!s.core.positions.topocentric) return s
  return { ...s, core: { ...s.core, positions: { ...s.core.positions, topocentric: false } } }
}

/**
 * spec panchanga §2.5.1 calSettings(s): chartGeo(s) with `core.ayanamsa.mode := calA(s)`, calA =
 * `effectiveCalendarAyanamsa(s)` ('chart' resolved to the chart's mode). Every other key, the USER-mode parameters
 * included, is the one in `s` (one set of USER parameters). When calA equals the chart mode this is chartGeo(s)
 * itself, so 'chart' and the chart's mode named explicitly compute bit-identical values (§2.5.3 P1). Idempotent:
 * calendarSettings(calendarSettings(s)) computes what calendarSettings(s) does.
 */
export function calendarSettings(s: CalcSettings): CalcSettings {
  const g = chartGeoSettings(s)
  const calA = effectiveCalendarAyanamsa(s)
  if (calA === g.core.ayanamsa.mode) return g
  return { ...g, core: { ...g.core, ayanamsa: { ...g.core.ayanamsa, mode: calA } } }
}

/** Sidereal geocentric λS and λM at one instant under the ayanamsa of `settings` (spec panchanga conventions). */
export function sunMoonAt(jdUt: number, settings: CalcSettings): { sun: number; moon: number } {
  const s = chartGeoSettings(settings)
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

/**
 * The angle function f(t) of an element kind under `settings`, geocentric (chartGeo). Basis: every kind (E, Y, λM and
 * λS) uses the ayanamsa of `settings` as given; the caller picks chartGeo or calSettings (spec panchanga §2.5.3). So
 * `elementIndexAt('sunRashi', t, chartGeoSettings(s))` is the chart-basis Sun sign (unknown-time §7.2 relies on it),
 * and the saṃkrānti functions of §10 pass calSettings themselves (`nextSankranti`, `sankrantisBetween`).
 */
function angleFn(kind: AngleKind, settings: CalcSettings): (t: number) => number {
  const s = chartGeoSettings(settings)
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

/** Angle function value f(t) of an element (spec panchanga §2.2), under the ayanamsa of `settings` (§2.5.3). */
export function elementAngle(el: PanchangaElement, jdUt: number, settings: CalcSettings): number {
  return angleFn(ELEMENTS[el].angle, settings)(jdUt)
}

/**
 * Element index at an instant (spec panchanga §2.2, §8), under the ayanamsa of `settings` as given (geocentric), for
 * every element, `sunRashi` included (§2.5.3): pass `chartGeoSettings(s)` for the chart basis and
 * `calendarSettings(s)` for the calendar basis.
 */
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

/**
 * spec panchanga §9.2–9.3: the list of an ordinary day (sr0 < ss0 < sr1) with its pastNextSunrise and kshaya flags. A
 * day that is not ordinary takes its lists and tags from the §15 divisions (§15.0.3, `dayRecordFromDivisions`).
 */
function dayElementList(el: PanchangaElement, sr0: number, sr1: number, settings: CalcSettings): DayElementSpan[] {
  return elementsInWindow(el, sr0, sr1, settings).map((e) => ({
    ...e,
    // spec panchanga §9.2: pastNextSunrise = end >= sr1.
    pastNextSunrise: e.end >= sr1,
    // spec panchanga §9.3 (review log change 2): kshaya iff start > sr0 ∧ end ≤ sr1.
    kshaya: e.start > sr0 && e.end <= sr1,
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

/**
 * spec panchanga §10: next sankranti (λS = 30k) after jdUt; `sign` restricts to one rashi entry. Calendar basis
 * (§2.5.3): it resolves calSettings(settings) itself, whoever calls it.
 */
export function nextSankranti(jdUt: number, settings: CalcSettings, sign?: number): { sign: number; jdUt: number } {
  const s = calendarSettings(settings)
  const target = sign === undefined ? (elementIndexAt('sunRashi', jdUt, s) + 1) * 30 : mod(sign, 12) * 30
  const t = angleCrossingAfter('sunRashi', target, jdUt, s)
  return { sign: mod(Math.round(target / 30), 12), jdUt: t }
}

/**
 * All sankrantis in [t0, t1) (spec panchanga §10). Calendar basis (§2.5.3): it resolves calSettings(settings)
 * itself, whoever calls it.
 */
export function sankrantisBetween(t0: number, t1: number, settings: CalcSettings): { sign: number; jdUt: number }[] {
  return elementsInWindow('sunRashi', t0, t1, calendarSettings(settings))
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

/**
 * True if a sankranti lies within 60 s of the instant `jdUt` (spec panchanga §12.2 near-boundary test), on the
 * calendar basis (§2.5.3).
 */
export function sankrantiWithin60s(jdUt: number, settings: CalcSettings): boolean {
  const s = calendarSettings(settings)
  return sankrantiNearInstant(jdUt, siderealLongitude(jdUt, 'Su', s), s)
}

/**
 * True if a sankranti lies within 60 s of the new moon `nm` (spec panchanga §12.2 near-boundary flag). `settings`
 * must be calSettings: the caller's λS is on the calendar basis, and the `sunRashi` crossings below are evaluated
 * under the settings given (§2.5.3).
 */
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
 * The rashi is evaluated at the exact new-moon instant with the half-open rule. Calendar basis (§2.5.3, §12.2): E,
 * λS and the new moons are evaluated under calSettings, whoever calls it.
 */
export function amantaMonth(jdUt: number, settings: CalcSettings): AmantaMonth {
  const s = calendarSettings(settings)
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
 * month around an adhika month has no single full-moon-to-full-moon extent. Calendar basis (§2.5.3); `amanta`, when
 * given, must be `amantaMonth(jdUt, settings)`.
 */
export function purnimantaMonth(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): MasaInfo {
  const s = calendarSettings(settings)
  const A = amanta ?? amantaMonth(jdUt, s)
  if (A.adhika) return { name: A.name, adhika: true }
  const E = elementAngle('tithi', jdUt, s)
  if (E < 180) return { name: A.name, adhika: false } // Shukla paksha: same as amanta
  const N = amantaMonth(A.end + 1e-6, s) // the next amanta month
  return { name: N.name, adhika: false }
}

// ---------------------------------------------------------------------------------------------------
// Years and samvatsara (spec panchanga §13)
// ---------------------------------------------------------------------------------------------------

/**
 * Starts of the amanta months named Chaitra in Gregorian year G: the new moons at which the sidereal Sun is in Meena
 * (r1 = 11 ⇒ name Chaitra, §12.2). Two such new moons ⇔ the first starts Adhika Chaitra. Calendar basis (§2.5.3,
 * §13.1).
 */
export function chaitraStarts(gregorianYear: number, settings: CalcSettings): number[] {
  const s = calendarSettings(settings)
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
  // IR-PA3 §1 (a): a valid USER calendar ayanāṃśa can drop Caitra (IR-PA3 §4.7), so this is a refusal, not a fault
  if (found.length === 0) {
    throw new TimeError('INVALID_INPUT',
      `no amānta month of ${gregorianYear} is named Caitra under the calendar ayanāṃśa ${effectiveCalendarAyanamsa(settings)} (Caitra is the dropped name of a kṣaya month)`)
  }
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

/** Mesha sankranti (λS = 0°) in April of Gregorian year G (spec panchanga §13.4), on the calendar basis (§13.1). */
export function meshaSankranti(gregorianYear: number, settings: CalcSettings): number {
  return angleCrossingAfter('sunRashi', 0, gregorianToJd(gregorianYear, 3, 1), calendarSettings(settings))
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
      `North saṃvatsara of ${gregorianYear}: Meṣa saṃkrānti is before the ephemeris range and its Jovian year is ambiguous`,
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
 * - Calendar basis (§2.5.3, §13.1): the year start, the amanta month and MeshaSankranti(G) use calSettings. `amanta`,
 *   when given, must be `amantaMonth(jdUt, settings)`.
 */
export function yearInfoAt(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): YearDetail {
  const s = calendarSettings(settings)
  const G = jdToGregorian(jdUt).year // year starts fall in March/April, so the UT calendar year is unambiguous
  // The previous year's start itself is never needed (and for G = 1800 lies outside the ephemeris, astro-core §1.3).
  const startG = jdUt >= yearStart(G, s) ? G : G - 1
  const shaka = startG - 78
  const vsChaitradi = shaka + 135
  const kali = shaka + 3179
  const A = amanta ?? amantaMonth(jdUt, s)
  // §13.1 Kartikadi: months Kartika (7) .. Phalguna (11) lie after the amanta Kartika start. An Adhika Chaitra that
  // does not start the year (startsAtAdhikaChaitra = false) is the last month of the previous year, also after
  // Kartika. Behaviour around an adhika/kshaya Kartika is UNVERIFIED.
  const afterKartika = A.name >= 7 || (A.name === 0 && A.adhika && !s.panchanga.year.startsAtAdhikaChaitra)
  const vsKartikadi = afterKartika ? shaka + 135 : shaka + 134
  const north =
    s.panchanga.samvatsara.north === 'fixedOffset'
      ? mod(vsChaitradi + 9, 60)
      : jovianAtMeshaSankranti(startG, s)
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

/**
 * Tropical Sun = sidereal + true ayanamsa (astro-core §2.2) under calSettings (spec panchanga §14.3; mathematically
 * independent of the ayanamsa). Internal only (GOALS: no tropical output).
 */
function tropicalSunLongitude(jdUt: number, settings: CalcSettings): number {
  const s = calendarSettings(settings)
  return norm(siderealLongitude(jdUt, 'Su', s) + trueAyanamsaUt(jdUt, s))
}

/** spec panchanga §14.1: Uttarayana while λ ∈ [270°, 360°) ∪ [0°, 90°), else Dakshinayana (SS 14.9). */
export function ayanaOfLongitude(lonSun: number): 'uttarayana' | 'dakshinayana' {
  const l = norm(lonSun)
  return l >= 270 || l < 90 ? 'uttarayana' : 'dakshinayana'
}

/**
 * spec panchanga §14.1 with `panchanga.ayana.system` (sidereal DEFAULT; tropical = Drik "Drik Ayana"). Calendar
 * basis (§14.3): the sidereal λS is the calSettings one.
 */
export function ayanaAt(jdUt: number, settings: CalcSettings): 'uttarayana' | 'dakshinayana' {
  const s = calendarSettings(settings)
  const lon = s.panchanga.ayana.system === 'tropical' ? tropicalSunLongitude(jdUt, s) : siderealLongitude(jdUt, 'Su', s)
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

/**
 * spec panchanga §14.2 with `panchanga.ritu.system`. Calendar basis (§14.3): the lunar ṛtu uses the calendar-basis
 * amanta month (`amanta`, when given, must be `amantaMonth(jdUt, settings)`), the solar sidereal ṛtu the calendar λS.
 */
export function rituAt(jdUt: number, settings: CalcSettings, amanta?: AmantaMonth): Ritu {
  const s = calendarSettings(settings)
  switch (s.panchanga.ritu.system) {
    case 'lunar':
      return rituOfMasa((amanta ?? amantaMonth(jdUt, s)).name)
    case 'solarSidereal':
      return rituOfSunSign(elementIndexAt('sunRashi', jdUt, s))
    case 'solarTropical':
      return rituOfSunSign(elementIndexFromAngle('sunRashi', tropicalSunLongitude(jdUt, s)))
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

/**
 * spec panchanga §15.5 choghadiya: day part j lord = WEEKDAY_LORD[(vara + 5j) mod 7], night part j lord =
 * WEEKDAY_LORD[(vara + 4 + 4j) mod 7]; day and night each in 8 equal parts. Each span carries its name and quality
 * from the one table of panchangaPeriods.ts (`choghadiyaSlot`, `CHOGHADIYA`).
 */
export function choghadiya(vara: number, sr0: number, ss0: number, sr1: number): { day: ChoghadiyaSpan[]; night: ChoghadiyaSpan[] } {
  const D = ss0 - sr0
  const N = sr1 - ss0
  const day: ChoghadiyaSpan[] = []
  const night: ChoghadiyaSpan[] = []
  for (let j = 0; j < 8; j++) {
    day.push(choghadiyaSlot(varaLord(vara + 5 * j), sr0 + (j * D) / 8, sr0 + ((j + 1) * D) / 8))
    night.push(choghadiyaSlot(varaLord(vara + 4 + 4 * j), ss0 + (j * N) / 8, ss0 + ((j + 1) * N) / 8))
  }
  return { day, night }
}

// ---------------------------------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------------------------------

/**
 * spec panchanga §7 `<L>`: what a Vedic day without its sunrise does not compute, in the names of the §15.0.2 table (the
 * IAST of the display labels: `the vāra`, `the values at sunrise`, `the kṣaya/vṛddhi tags`, `Abhijit`; `the kālas`,
 * `horās` and `Choghaḍiyā` group its kāla, horā and Choghaḍiyā rows). No name contains "and".
 */
const POLAR_NOT_COMPUTED = 'the vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit'

/**
 * spec panchanga §7: the birth chart's `SUNRISE_POLAR` (the birth instant lies in no Vedic day, so only the sunrise is
 * missing, astro-core §6.4.3), in the form of the chart's other polar notes (jaimini-misc §8.7, §9.4, strength §B3.0).
 */
function birthPolarWarning(): ChartWarning {
  return {
    code: 'SUNRISE_POLAR',
    severity: 'warning',
    message: `${POLAR_NOT_COMPUTED.charAt(0).toUpperCase()}${POLAR_NOT_COMPUTED.slice(1)} are not computed: this Vedic day has no sunrise at this place.`,
    source: 'panchanga §7; astro-core §6.2',
    data: { missing: 'sunrise' },
  }
}

function masaNearWarning(): ChartWarning {
  return {
    code: 'MASA_NEAR_BOUNDARY',
    severity: 'warning',
    message: 'A saṃkrānti falls within 60 s of a new moon bounding this lunar month; the month name/adhika status may differ between ephemerides.',
    source: 'panchanga §12.2',
  }
}

/**
 * The Settings display names of the ayanamsa modes (spec panchanga §2.5.5 table): the labels of the chart-ayanāṃśa
 * list in Settings (astro-core §2.4, §2.4.2: Fagan-Bradley carries "(Western sidereal)"), without the calendar-role
 * suffix " (approximation)" of §2.5.6. test/panchanga/calendar-ayanamsa.test.ts keeps them equal to the Settings
 * option labels (the engine cannot import the renderer).
 */
export const AYANAMSA_DISPLAY_NAMES: Readonly<Record<AyanamsaMode, string>> = {
  LAHIRI: 'Lahiri',
  LAHIRI_ICRC: 'Lahiri (ICRC)',
  LAHIRI_1940: 'Lahiri (1940)',
  LAHIRI_VP285: 'Lahiri (VP285)',
  TRUE_CITRA: 'True Citrā',
  KRISHNAMURTI: 'Krishnamurti',
  KRISHNAMURTI_VP291: 'Krishnamurti (VP291)',
  RAMAN: 'Raman',
  YUKTESHWAR: 'Yukteshwar',
  TRUE_PUSHYA: 'True Puṣya',
  TRUE_REVATI: 'True Revatī',
  SURYASIDDHANTA: 'Sūrya Siddhānta',
  SS_CITRA: 'Sūrya Siddhānta (Citrā)',
  FAGAN_BRADLEY: 'Fagan-Bradley (Western sidereal)',
  USHA_SHASHI: 'Usha-Shashi',
  USER: 'User-defined',
}

/**
 * spec panchanga §2.5.5 note PANCHANGA_CALENDAR_AYANAMSA (info): emitted iff calA ≠ chartA or calA ≠ LAHIRI, else
 * null. `record` picks the wording of item 1: the birth record mixes the two bases (and its yoga need not be the one
 * the chart's Yogī point implies, §2.5.2), the day record is wholly on the calendar basis (§2.5.3).
 */
export function calendarAyanamsaNote(settings: CalcSettings, record: 'birth' | 'day'): ChartWarning | null {
  const chartA = settings.core.ayanamsa.mode
  const calA = effectiveCalendarAyanamsa(settings)
  const setting = settings.panchanga.calendarAyanamsa
  if (calA === chartA && calA === 'LAHIRI') return null
  const cal = AYANAMSA_DISPLAY_NAMES[calA]
  const chart = AYANAMSA_DISPLAY_NAMES[chartA]
  const sentences: string[] = []
  if (calA !== chartA) {
    sentences.push(
      record === 'birth'
        ? `The calendar elements (lunar month, year, saṃvatsara, saṃkrāntis, sidereal ayana and ṛtu, and the yoga) use ${cal}; the nakṣatra, pāda and the Sun and Moon signs use the chart's ${chart}. The Yogī and Avayogī also use the chart's ${chart}, so they can differ from those of the yoga shown.`
        : `This day's nakṣatra, yoga, Sun and Moon signs, saṃkrānti, lunar month, year, saṃvatsara, sidereal ayana and ṛtu use ${cal}, not the chart's ${chart}.`,
    )
  }
  if (setting === 'chart' && calA !== 'LAHIRI') sentences.push(`The calendar follows the chart ayanāṃśa ${chart} (setting "Same as the chart").`)
  if (calA !== 'LAHIRI') sentences.push('The Rāṣṭrīya Pañcāṅga and Drik Panchang use Lahiri, so the lunar month, year and saṃvatsara can differ from theirs.')
  if (calA === 'SURYASIDDHANTA') {
    sentences.push(
      'Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the Sūrya Siddhānta zero point (499 CE), not the Sūrya Siddhānta\'s own calendar.',
    )
  }
  return {
    code: 'PANCHANGA_CALENDAR_AYANAMSA',
    severity: 'info',
    message: sentences.join(' '),
    source: 'panchanga §2.5',
    data: { calendar: calA, chart: chartA, setting },
  }
}

/** The limbs of the topocentric dual in the fixed order of spec panchanga §8.2 (the `data.limbs` order). */
export const TOPOCENTRIC_LIMBS = ['nakshatra', 'pada', 'moonSign', 'tithi', 'karana', 'yoga', 'paksha'] as const

/** Display name of karana k (display §2.4 IAST) under `panchanga.karana.fixedOrder` (spec panchanga §6). */
function karanaIast(k: number, fixedOrder: CalcSettings['panchanga']['karana']['fixedOrder']): string {
  const n = karanaName(k, fixedOrder)
  if (n === 'Kimstughna') return KIMSTUGHNA_NAME.iast
  if (n === 'Shakuni') return SHAKUNI_NAME.iast
  if (n === 'Chatushpada') return CHATUSHPADA_NAME.iast
  if (n === 'Naga') return NAGA_NAME.iast
  const m = MOVABLE_KARANA_NAMES[MOVABLE_KARANAS.indexOf(n)]
  if (m === undefined) throw new Error(`unreachable: karana name ${n}`)
  return m.iast
}

/** Tithi 0..29 by name (display §2.4): "Pūrṇimā", "Amāvāsyā", else "<paksha> <name>" (e.g. "Kṛṣṇa Pratipadā"). */
function tithiIast(idx: number): string {
  const number = idx + 1
  if (number === 15 || number === 30) return tithiName(number).iast
  return `${PAKSHA_NAMES[pakshaOfTithi(idx).paksha].iast} ${tithiName(number).iast}`
}

function nameAt(list: readonly { iast: string }[], i: number, what: string): string {
  const n = list[i]
  if (n === undefined) throw new Error(`unreachable: ${what} ${i}`)
  return n.iast
}

/**
 * spec panchanga §8.2 warning PANCHANGA_TOPOCENTRIC_DIFFERS (CAN-058 `topo.momentFactDiffers`): the limbs, in the
 * fixed order, whose topocentric value differs from the geocentric birth value, each named "<label> geocentric <g>,
 * topocentric <t>" (no U+2192 arrow: it is in no bundled font, display §11.5); null when none differs.
 */
function topocentricWarning(
  geo: TopocentricPanchanga,
  topo: TopocentricPanchanga,
  fixedOrder: CalcSettings['panchanga']['karana']['fixedOrder'],
): ChartWarning | null {
  const differs = TOPOCENTRIC_LIMBS.filter((l) => geo[l] !== topo[l])
  if (differs.length === 0) return null
  const pair = (a: string, b: string): string => `geocentric ${a}, topocentric ${b}`
  const parts = differs.map((l) => {
    switch (l) {
      case 'nakshatra':
        return `nakṣatra ${pair(nameAt(NAKSHATRA_NAMES, geo.nakshatra, l), nameAt(NAKSHATRA_NAMES, topo.nakshatra, l))}`
      case 'pada':
        return `pāda ${pair(String(geo.pada), String(topo.pada))}`
      case 'moonSign':
        return `Moon sign ${pair(nameAt(SIGN_NAMES, geo.moonSign, l), nameAt(SIGN_NAMES, topo.moonSign, l))}`
      case 'tithi':
        return `tithi ${pair(tithiIast(geo.tithi), tithiIast(topo.tithi))}`
      case 'karana':
        return `karaṇa ${pair(karanaIast(geo.karana, fixedOrder), karanaIast(topo.karana, fixedOrder))}`
      case 'yoga':
        return `yoga ${pair(nameAt(YOGA_NAMES, geo.yoga, l), nameAt(YOGA_NAMES, topo.yoga, l))}`
      case 'paksha':
        return `pakṣa ${pair(PAKSHA_NAMES[geo.paksha].iast, PAKSHA_NAMES[topo.paksha].iast)}`
    }
  })
  let message =
    `With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: ${parts.join('; ')}. ` +
    'The pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the daśā pakṣa and the tārās use the topocentric Moon.'
  if (differs.includes('nakshatra')) {
    message += ' The janma nakṣatra, and with it the Viṃśottarī lord and the tārā count, differ from a geocentric reading.'
  }
  return {
    code: 'PANCHANGA_TOPOCENTRIC_DIFFERS',
    severity: 'warning',
    message,
    source: 'panchanga §8.2; astro-core §2.1',
    data: { limbs: differs.join(',') },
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
    w.push(unverifiedWarning('Horā system "equal60" (24 one-hour horās) is UNVERIFIED as a tradition.', 'panchanga §15.4'))
  }
  if (p.samvatsara.north === 'fixedOffset') {
    w.push(unverifiedWarning('Northern saṃvatsara "fixedOffset" ((VS + 9) mod 60) ignores Jovian expunction and is correct only until 2027.', 'panchanga §13.4'))
  }
  if (p.abhijit.wednesday === 'show' && vara === 3) {
    w.push(unverifiedWarning('Abhijit muhūrta shown on Wednesday; mainstream almanacs print "None" (classical source UNVERIFIED).', 'panchanga §15.3'))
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
 *
 * Bases (spec panchanga §2.5.3, §8): tithi, karana, paksha, nakshatra (with pada and lord), moonSign and sunSign use
 * chartGeo; the yoga, masa, year, ayana and ritu use calSettings. Echoes (§2.5.4, §8.1): `calendarAyanamsa`, the
 * constant `basis`, `ayanaSystem`, `rituSystem`; `topocentric` is the §8.2 dual (null when positions are geocentric).
 * Warnings, in this order after any SUNRISE_POLAR: MASA_NEAR_BOUNDARY, PANCHANGA_CALENDAR_AYANAMSA (§2.5.5),
 * PANCHANGA_TOPOCENTRIC_DIFFERS (§8.2). `geo` must be the chart's observer (its topocentric bodies are the dual's).
 */
export function birthPanchanga(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  civilDate: Pick<LocalDateTime, 'year' | 'month' | 'day'>,
  warnings: ChartWarning[] = [],
): BirthPanchanga {
  const G = chartGeoSettings(settings) // spec panchanga §2.5.1: chart basis, geocentric
  const C = calendarSettings(settings) // calendar basis, geocentric
  const sr = panchangaSunriseBefore(jdUt, geo, settings)
  const sun: SunTimes = panchangaSunTimes(sr, geo, settings)
  const cw = civilWeekday(civilDate)
  let vara: BirthPanchanga['vara'] = null
  let dayNight: BirthPanchanga['dayNight'] = null
  if (sr === null) {
    warnings.push(birthPolarWarning())
  } else {
    const idx = varaOfSunrise(sr, geo.lon, geo.dateLineShift) // spec panchanga §7 / astro-core §6.2 Review log 10
    vara = { index: idx, lord: varaLord(idx), civilWeekday: cw, differsFromCivil: idx !== cw }
    // Day birth: sunrise ≤ t < sunset of the same Hindu day (astro-core §6.2 day = sunrise to sunrise).
    if (sun.sunset !== null) dayNight = jdUt < sun.sunset ? 'day' : 'night'
  }

  const fixedOrder = settings.panchanga.karana.fixedOrder
  const t = elementSpanAt('tithi', jdUt, G)
  const n = elementSpanAt('nakshatra', jdUt, G)
  const y = elementSpanAt('yoga', jdUt, C) // spec panchanga §2.5.2 (D5): the birth yoga is a calendar limb
  const k = elementSpanAt('karana', jdUt, G)
  const { sun: lS, moon: lM } = sunMoonAt(jdUt, G)
  const idx = panchangaIndices(lS, lM, fixedOrder) // chart basis: pada, moonSign, sunSign
  const lord = VIMSHOTTARI_ORDER[n.index % 9] // spec panchanga §4: BPHS 46.12, Ashwini → Ketu
  if (lord === undefined) throw new Error('unreachable: nakshatra lord')
  const paksha = pakshaOfTithi(t.index).paksha // spec panchanga §11: Shukla iff E < 180°

  const amanta = amantaMonth(jdUt, C)
  if (amanta.nearBoundary) warnings.push(masaNearWarning())
  const purnimanta = purnimantaMonth(jdUt, C, amanta)
  const year = toYearInfo(yearInfoAt(jdUt, C, amanta))

  const note = calendarAyanamsaNote(settings, 'birth')
  if (note !== null) warnings.push(note)
  const geocentricLimbs: TopocentricPanchanga = {
    nakshatra: n.index,
    pada: idx.pada,
    moonSign: idx.moonRashi,
    tithi: t.index,
    karana: k.index,
    yoga: y.index,
    paksha,
  }
  const topocentric = topocentricDual(jdUt, geo, settings)
  if (topocentric !== null) {
    const w = topocentricWarning(geocentricLimbs, topocentric, fixedOrder)
    if (w !== null) warnings.push(w)
  }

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
      name: karanaName(k.index, fixedOrder),
      elapsedFraction: k.elapsedFraction,
    },
    moonSign: idx.moonRashi,
    sunSign: idx.sunRashi,
    paksha,
    masa: { amanta: stripAmanta(amanta), purnimanta },
    year,
    ayana: ayanaAt(jdUt, C),
    ritu: rituAt(jdUt, C, amanta),
    dayNight,
    calendarAyanamsa: effectiveCalendarAyanamsa(settings),
    basis: { ...BIRTH_PANCHANGA_BASIS },
    topocentric,
    ayanaSystem: settings.panchanga.ayana.system,
    rituSystem: settings.panchanga.ritu.system,
  }
}

/**
 * spec panchanga §2.5.4 (D5′): the basis of each ayanamsa-dependent birth limb. Constant: it states which setting a
 * limb follows, not whether the two settings currently differ; `nakshatra` covers the pada and the lord.
 */
export const BIRTH_PANCHANGA_BASIS: Readonly<Record<'nakshatra' | 'yoga' | 'moonSign' | 'sunSign', AyanamsaBasis>> = {
  nakshatra: 'chart',
  yoga: 'calendar',
  moonSign: 'chart',
  sunSign: 'chart',
}

/**
 * spec panchanga §8.2 topocentric dual: the birth limbs from the chart's own topocentric Sun and Moon (SEFLG_TOPOCTR
 * with set_topo at the chart's observer `geo`, astro-core §2.1), so λS′ and λM′ are the chart's bodies Su and Mo bit
 * for bit. Each limb keeps the basis of its geocentric counterpart: the yoga uses the topocentric Sun and Moon under
 * the calendar ayanamsa (re-evaluated only when calA ≠ chartA), the others the chart ayanamsa. Indices only (§2.2
 * expressions and clamps); null when `core.positions.topocentric` is off.
 */
export function topocentricDual(jdUt: number, geo: GeoPosition, settings: CalcSettings): TopocentricPanchanga | null {
  if (!settings.core.positions.topocentric) return null
  const fixedOrder = settings.panchanga.karana.fixedOrder
  const lS = siderealPosition(jdUt, 'Su', settings, geo).lon
  const lM = siderealPosition(jdUt, 'Mo', settings, geo).lon
  const chart = panchangaIndices(lS, lM, fixedOrder)
  const calA = effectiveCalendarAyanamsa(settings)
  let yoga = chart.yoga
  if (calA !== settings.core.ayanamsa.mode) {
    const topoCal: CalcSettings = { ...settings, core: { ...settings.core, ayanamsa: { ...settings.core.ayanamsa, mode: calA } } }
    yoga = panchangaIndices(siderealPosition(jdUt, 'Su', topoCal, geo).lon, siderealPosition(jdUt, 'Mo', topoCal, geo).lon, fixedOrder).yoga
  }
  return {
    nakshatra: chart.nakshatra,
    pada: chart.pada,
    moonSign: chart.moonRashi,
    tithi: chart.tithi,
    karana: chart.karana,
    yoga,
    paksha: pakshaOfTithi(chart.tithi).paksha, // E′ < 180° (§8.2), the same test as the geocentric paksha (§11)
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
 * - A day that is not ordinary (sr0, ss0 or sr1 NONE, or not in that order: polar and partly polar days, §7, §16.2) is
 *   the §16.1 record assembled from the §15 divisions on the date's own clock (`dayRecordFromDivisions`, §15.0.5
 *   `clockDay`): one rule, §15.0.2, so each item is null exactly when its events are missing (astro-core §6.4.3: the
 *   vāra needs only the sunrise, the day parts the sunrise and the sunset), and its one SUNRISE_POLAR names what is
 *   missing. It is the record `dayPanchangaFull` gives for the date.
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
  const geo: GeoPosition = placeGeo(place, shift)
  const sr0 = panchangaSunriseOnCivilDate(year, month, day, geo, settings)
  const sun = panchangaSunTimes(sr0, geo, settings)
  const ss0 = sun.sunset
  const sr1 = sun.nextSunrise
  const echo = {
    calendarAyanamsa: effectiveCalendarAyanamsa(settings),
    ayanaSystem: settings.panchanga.ayana.system,
    rituSystem: settings.panchanga.ritu.system,
  }
  // spec panchanga §2.5.5: the calendar-ayanamsa note is the last entry of the day's warnings, polar days included.
  const calendarNote = (): ChartWarning[] => {
    const note = calendarAyanamsaNote(settings, 'day')
    return note === null ? [] : [note]
  }

  if (sr0 === null || ss0 === null || sr1 === null || !(sr0 < ss0 && ss0 < sr1)) {
    // spec panchanga §7, §16.1 "Assembly", §16.2: a day that is not ordinary is assembled from the §15 divisions of
    // the date on its own clock. The base carries what does not depend on the sunrise: the setting notes (the
    // Wednesday Abhijit note is the assembly's, with the vāra) and the calendar note last.
    const base: DayRecordBase = {
      date,
      place,
      civilOffset,
      sunriseDefinition: settings.core.sunrise.definition,
      ayanamsaMode: settings.core.ayanamsa.mode,
      sun: { definition: sun.definition },
      warnings: [...settingWarnings(settings, null), ...calendarNote()],
      ...echo,
    }
    const dd = dayDivisions({
      date,
      geo,
      settings,
      sunrise: sr0,
      jd0: localMeanMidnight(date, geo),
      clock: clockDay(date, place, settings, fixedOffsetMinutes),
    })
    return dayRecordFromDivisions(base, dd, settings)
  }

  const warnings: ChartWarning[] = []
  const nearBoundary: string[] = []
  // spec panchanga §2.5.3: every ayanamsa-dependent field of the day record is on the calendar basis (calSettings);
  // sunrise, sunset, vara, kalams, muhurtas, horas and choghadiya do not depend on an ayanamsa.
  const C = calendarSettings(settings)
  const fixedOrder = settings.panchanga.karana.fixedOrder
  const tithi = dayElementList('tithi', sr0, sr1, C).map((e) => ({ ...e, ...pakshaOfTithi(e.index) }))
  const nakshatra = dayElementList('nakshatra', sr0, sr1, C).map((e) => {
    const lord = VIMSHOTTARI_ORDER[e.index % 9] // spec panchanga §4 (BPHS 46.12)
    if (lord === undefined) throw new Error('unreachable: nakshatra lord')
    return { ...e, lord, padaEnds: padaEnds(e, C) }
  })
  const yoga = dayElementList('yoga', sr0, sr1, C)
  const karana = dayElementList('karana', sr0, sr1, C).map((e) => ({ ...e, name: karanaName(e.index, fixedOrder) }))
  const moonRashiList = elementsInWindow('moonRashi', sr0, sr1, C)
  // spec panchanga §16.1 / §15.13: each Moon sign with its start (the first entry's is its true ingress before sr0, the
  // others the previous entry's end), so a reader can say since when the Moon is in it.
  const moonRashi = moonRashiList.map((e) => ({ index: e.index, start: e.start, end: e.end }))
  const sunRashiList = elementsInWindow('sunRashi', sr0, sr1, C)
  const firstSun = sunRashiList[0]
  if (firstSun === undefined) throw new Error('unreachable: sun rashi list')
  const secondSun = sunRashiList[1]
  // spec panchanga §16 sunRashi {idx, sankrantiInstantIfToday}: idx at the day start, sankranti inside [sr0, sr1).
  const sunRashi = { index: firstSun.index, sankrantiToday: secondSun !== undefined ? secondSun.start : null }

  const firstOf = <T extends ElementSpan>(l: readonly T[]): T => {
    const f = l[0]
    if (f === undefined) throw new Error('unreachable: empty element list')
    return f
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
  const amanta = amantaMonth(sr0, C) // spec panchanga §12.4: day-level masa at sr0
  if (amanta.nearBoundary) {
    nearBoundary.push('masa')
    warnings.push(masaNearWarning())
  }
  if (nearBoundary.length > 0) {
    warnings.push({
      code: 'PANCHANGA_NEAR_BOUNDARY',
      severity: 'warning',
      message: `An element transition is within ${thr} s of sunrise (${nearBoundary.join(', ')}); a different sunrise definition, coordinates or ephemeris can change the udaya value or kṣaya/vṛddhi status.`,
      source: 'panchanga §9.4',
    })
  }
  warnings.push(...settingWarnings(settings, varaIdx))

  const sunrise = sunMoonAt(sr0, C)
  const k = kalams(varaIdx, sr0, ss0)
  // spec panchanga §15.3: Abhijit on Wednesday is "None" under the DEFAULT `abhijit.wednesday = none`.
  const abhijit = varaIdx === 3 && settings.panchanga.abhijit.wednesday === 'none' ? null : abhijitSpan(sr0, ss0)

  const out: DayPanchanga = {
    date,
    place,
    civilOffset,
    sunriseDefinition: settings.core.sunrise.definition,
    ayanamsaMode: settings.core.ayanamsa.mode,
    window: { start: sr0, end: sr1 }, // spec panchanga §15.0.3: W = [sr0, sr1) on an ordinary day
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
    yogaVriddhi: isVriddhi(yoga, sr1), // IR-PA §4 (PA5): the yoga at sr0 still holds at sr1
    karana,
    moonRashi,
    sunRashi,
    masa: { amanta: stripAmanta(amanta), purnimanta: purnimantaMonth(sr0, C, amanta) },
    paksha: pakshaOfTithi(firstOf(tithi).index).paksha,
    year: toYearInfo(yearInfoAt(sr0, C, amanta)),
    ayana: ayanaAt(sr0, C),
    ritu: rituAt(sr0, C, amanta),
    rahuKalam: k.rahuKalam,
    yamaganda: k.yamaganda,
    gulikaKalam: k.gulikaKalam,
    abhijit,
    muhurtas: muhurtas(sr0, ss0, sr1),
    horas: horas(varaIdx, sr0, ss0, sr1, settings.panchanga.hora.system),
    choghadiya: settings.panchanga.choghadiya.enabled ? choghadiya(varaIdx, sr0, ss0, sr1) : null,
    flags: { nearBoundary, polarUndefined: false },
    warnings,
    ...echo,
  }
  // plan E6 item 6 seams (panchangaPeriods.ts): absent until their package lands.
  const periodsDay: PanchangaDayContext = { date, geo, settings, sunrise: sr0, sunset: ss0, nextSunrise: sr1, vara: varaIdx, nakshatra }
  const periods = panchangaPeriods(periodsDay)
  if (periods !== undefined) out.periods = periods
  const moonEvents = dayMoonEvents(periodsDay)
  if (moonEvents !== undefined) out.moonEvents = moonEvents
  warnings.push(...calendarNote()) // last (spec panchanga §2.5.5)
  return out
}

/**
 * spec panchanga §8.3: the paksha the dashas use (Ashtottari `pakshaDayNight`, dashas §4.4) follows the same Moon as
 * the dasha seed (D6): the topocentric dual's paksha when positions are topocentric, else the birth paksha.
 */
export function pakshaForDashas(p: Pick<BirthPanchanga, 'paksha' | 'topocentric'>): BirthPanchanga['paksha'] {
  return p.topocentric != null ? p.topocentric.paksha : p.paksha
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
