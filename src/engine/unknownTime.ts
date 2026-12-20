/**
 * Unknown birth time (docs/spec/unknown-time.md; plan E15; NORTH-STAR §2.17; decisions D14, D22, D24, D36).
 *
 * A chart whose birth date is known and whose birth time is not (`ChartInput.timeKnown === false`):
 * - UT-2/UT-3: the window [U0, U1), the smallest interval holding every instant at which the birthplace clock read the
 *   civil birth date D (zone rules, LMT and DST applied at both ends).
 * - UT-4: the working moment W (local noon, or the sunrise of D under `core.time.unknownAnchor = sunrise`) and its
 *   `TimeResolution` with the `TIME_UNKNOWN` warning (UT-9). `resolveUnknownTime` is the first seam of
 *   `resolveChartTime` (chart.ts), so `computeChart` and the `resolveTime` IPC channel give the same record (D35).
 * - UT-5: the Moon's signs and nakṣatras over the window; UT-6: one daśā seed candidate per Moon segment with the
 *   earliest and latest end of the first mahādaśā; UT-7: the facts of the chart that are not constant over the window
 *   (`ChartResult.indeterminate`); UT-8: the graha arcs.
 *
 * Every rule here reads the other modules' own functions (time resolution, sunrise, root finder, vargas, dignity,
 * daśā systems, pañcāṅga); nothing is restated with other numbers (D24).
 */
import type {
  AyanamsaRange,
  BodyPosition,
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartWarning,
  CivilDate,
  CivilDaySunrise,
  CoLordResolution,
  CombustionInfo,
  CompoundRelation,
  DashaCalendarZone,
  DashaPeriod,
  DashaSeedCandidate,
  DashaTree,
  DashaUnavailable,
  GeoPosition,
  GrahaArc,
  JdUt,
  KarakasResult,
  LocalDateTime,
  NaturalNature,
  NoonResolution,
  OffsetSource,
  Place,
  PlanetId,
  PointId,
  SensitivityRange,
  SevenPlanetId,
  SignIndex,
  StarPlanetId,
  TimeCandidate,
  TimeResolution,
  UnknownTimeAlternative,
  UnknownTimeAnchor,
  UnknownTimeFallback,
  UnknownTimeResult,
  VargaDegArc,
  VargaKey,
  VedicDay,
  VimshopakaDayRange,
  VimshopakaScheme,
  WeekdayIndex,
  YoginiName,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { MEAN_DAILY_MOTION, MOOLATRIKONA, SIGN_LORD, SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import { formatUtcOffsetBody } from '@shared/format'
import { zoneRulesFor } from '@shared/tz'
import type { BaseChart, ChartContext } from './chart'
import {
  ASH_GROUP,
  ashtottari,
  ashYears,
  type DashaEphemeris,
  dashaCalendarZone,
  firstYoginiIndex,
  makeContext,
  nakshatraFraction,
  seDashaEphemeris,
  VIM_YEARS,
  vimLordOfNak,
  vimshottari,
  YOGINI,
  yogini,
} from './dasha'
import {
  deeptadiBphs45,
  deeptadiChartInputs,
  deeptadiInputs,
  deeptadiNature,
  deeptadiPhaladeepika3,
  PD3_PLACEMENTS,
  PD3_SHADVARGA,
  PD3_VARGA_SETTINGS,
  type DeeptadiGrahaInputs,
} from './deeptadi'
import {
  baladiAvastha,
  compoundRelation,
  d1Partition,
  exaltationSign,
  grahaAspects,
  grahaYuddha,
  inExaltation,
  jagradadiAvastha,
  naturalRelation,
  signLord,
  temporalRelation,
  vargaDignity,
  YUDDHA_CHAINS,
  type YuddhaBody,
} from './dignity'
import { apparentMagnitude, ayanamsaValue, bodyPositions, combustion, ephemerisRange, equatorialPosition, lagnaAndMc, siderealPosition, sunriseBefore, sunriseOnCivilDate, sweDeltaTSeconds, trueObliquity } from './ephemeris'
import { isPushkaraNavamsa } from './specialPoints'
import {
  arudhaSetFromPlaces,
  charaKarakas,
  coLordFromPlaces,
  karakaAdvancement,
  karakamshaOf,
  karakaNames,
  karakaParticipants,
  karakasFromAdvancement,
  sunUpagrahas,
  upagrahasFromDay,
  type ArudhaPlace,
} from './jaimini'
import { computeArgala } from './argala'
import { AV_CONTRIBUTORS, computeAshtakavarga } from './ashtakavarga'
import { computeNatures } from './natures'
import { dateLineShift, mod, nakshatraOf, norm, placeGeo, splitLongitude, transitionAfter, varaOfSunrise, wrap180 } from './math'
import {
  amantaMonth,
  ayanaAt,
  calendarSettings,
  chartGeoSettings,
  elementIndexAt,
  elementsInWindow,
  pakshaOfTithi,
  panchangaSunriseBefore,
  panchangaSunTimes,
  purnimantaMonth,
  rituAt,
  yearInfoAt,
} from './panchanga'
import {
  assertCivilDateInRange,
  civilDateOfJdn,
  formatCivilDate,
  isoOf,
  MIN_MS,
  TimeError,
  utcMsOfJdUt,
  validateLocalDateTime,
  wallMs,
  wallPartsOfMs,
} from './time/civil'
import { withBirthplaceClock } from './time/birthplaceClock'
import { clockSourceAt, effectiveOffsetFn } from './time/lmt'
import { resolveDerivedClockTime } from './time/resolve'
import { ianaZone, tzdataVersion } from './time/zone'
import { clockDaySunrise, territoryLegalNotice } from './timeInput'
import {
  amsaGroup,
  chartedVargaKeys,
  D30_EVEN,
  D30_ODD,
  shashtiamsa,
  VARGA_DIVISIONS,
  vargaMethod,
  vargaPosition,
  vargaSign,
  vimshopakaForPlanet,
  vimshopakaGrade,
  vimshopakaWeights,
  VIMSHOPAKA_SCHEMES,
} from './vargas'
import { vedicDayAt } from './vedicDay'
import { DEFAULT_CALC_SETTINGS } from './settings'
import { aharganaLords, drekkanaBala, ojayugmaBala, SAPTAVARGA_KEYS, saptavargaja } from './shadbala'
import { lagnaStabilityComputed } from './sensitivity'
import { COMBUST_READ, yogaFactsAt, type YogaFacts, type YogaWindow } from './yogas'

/** `ChartWarning.source` of `TIME_UNKNOWN` (UT-9). */
export const TIME_UNKNOWN_SOURCE = 'unknown-time §9'
/** Offsets of the same zone line come from the same arithmetic; the resolver's own match tolerance (astro-core §4.3). */
const OFFSET_TOL_MIN = 1e-9
/** UT-7.1(a): the window is sampled at 25 instants (24 steps). */
const ARC_STEPS = 24
/** UT-7.1(a): station bisection. */
const STATION_HALVINGS = 40
/** UT-5: step of the shared root finder for Moon functions (panchanga §9.1). */
const MOON_STEP_DAYS = 0.25

// ---------------------------------------------------------------------------------------------------
// UT-1 input
// ---------------------------------------------------------------------------------------------------

/**
 * UT-1: `timeKnown` must be absent or a boolean. Called by chart.ts `checkInput` and by `resolveUnknownTime` (so the
 * `resolveTime` IPC channel refuses it too).
 */
export function assertTimeKnownField(input: ChartInput): void {
  const v: unknown = (input as { timeKnown?: unknown }).timeKnown
  if (v === undefined || typeof v === 'boolean') return
  let text: string
  try {
    text = JSON.stringify(v) ?? String(v)
  } catch {
    text = String(v)
  }
  throw new TimeError('INVALID_INPUT', `input.timeKnown must be true, false or absent (got ${text})`)
}

function internal(message: string): TimeError {
  return new TimeError('INTERNAL', `unknown time: ${message}`)
}

// ---------------------------------------------------------------------------------------------------
// UT-2 clock operators
// ---------------------------------------------------------------------------------------------------

/** The chart's clock: the input's place and mode, with no offset choice and no pin (UT-1, UT-2). */
interface Clock {
  input: ChartInput
  settings: CalcSettings
}

function clockOf(input: ChartInput, settings: CalcSettings): Clock {
  return { input, settings }
}

/**
 * UT-2 the chart clock `f`: the offset (minutes east of UTC) the birthplace clock read at a UTC instant (ms), the clock
 * that `R` reads. `zone`: the zone's effective offset at the birthplace, `effectiveOffsetFn(zone, λ, lmtPolicy, φ)`
 * (astro-core §4.4 LM-5; φ places the LM-10 territories exactly as `resolveTime` does); `fixedOffset`: the offset;
 * `lmt`: 4λ.
 */
function chartClock(c: Clock): (utcMs: number) => number {
  const { input, settings } = c
  switch (input.timeMode) {
    case 'fixedOffset': {
      const o = input.fixedOffsetMinutes
      if (o === undefined) throw new TimeError('INVALID_INPUT', 'timeMode "fixedOffset" needs fixedOffsetMinutes within ±18 h')
      return () => o
    }
    case 'lmt': {
      const o = input.place.lon * 4
      return () => o
    }
    default:
      return effectiveOffsetFn(ianaZone(input.place.tz), input.place.lon, settings.core.time.lmtPolicy, input.place.lat)
  }
}

/**
 * R(X): `resolveTime` of the input with `dateTime := X`, `offsetChoice` and `pinnedResolution` removed, and
 * `core.time.ambiguityResolution := mode` ('ask' in UT-2). Without the §1.3 civil-date range check, which is applied
 * to D only (UT-2; `resolveDerivedClockTime`).
 */
function R(c: Clock, X: LocalDateTime, mode: 'ask' | 'earlier' = 'ask'): TimeResolution {
  const i = c.input
  const input: ChartInput = { name: i.name, dateTime: X, place: i.place, timeMode: i.timeMode }
  if (i.fixedOffsetMinutes !== undefined) input.fixedOffsetMinutes = i.fixedOffsetMinutes
  const t = c.settings.core.time
  const settings: CalcSettings = { ...c.settings, core: { ...c.settings.core, time: { ...t, ambiguityResolution: mode } } }
  return resolveDerivedClockTime(input, settings)
}

function resolvedJd(r: TimeResolution): JdUt {
  if (r.status !== 'ok' || r.jdUt === null) throw internal(`expected a resolved instant, got status ${r.status}`)
  return r.jdUt
}

function firstCandidate(r: TimeResolution): TimeCandidate {
  const c = r.candidates[0]
  if (c === undefined) throw internal(`status ${r.status} without candidates`)
  return c
}

/** "YYYY-MM-DDTHH:MM:SS" (TimeGapInfo.wallBefore / wallAfter) → wall fields. */
function parseWall(s: string): LocalDateTime {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(s)
  if (m === null) throw internal(`unreadable wall time ${s}`)
  const n = (k: number): number => Number(m[k])
  return { year: n(1), month: n(2), day: n(3), hour: n(4), minute: n(5), second: n(6) }
}

/** UT-2 `firstInstantAtOrAfter(X)` plus the record `N` whose instant it is (UT-4.2). */
interface FirstInstant {
  jd: JdUt
  /**
   * The same instant on the clock's own timeline: POSIX UTC milliseconds, reading − offset, as `resolveTime` forms it
   * before the JD conversion (every UTC day has 86 400 s there; UT-9 `windowSeconds`).
   */
  utcMs: number
  kind: NoonResolution
  /** R(X) as reported (candidates, gap). */
  at: TimeResolution
  /**
   * The `resolveTime` record whose instant is `jd`: R(X) (single); R(X) under `ambiguityResolution = earlier`, whose
   * instant is candidates[0] bit for bit and which carries that instant's LM-8 notes and mean-time line (firstOfTwo);
   * R(B) (afterGap), again under `earlier` if B itself is ambiguous.
   */
  rec: TimeResolution
  /** afterGap: the reading B whose instant `jd` is, "HH:MM:SS" (UT-9 message). */
  readingAfter?: string
  /**
   * afterGap: the gap's change instant J on the same timeline, its first ms (`gap.transitionUtcIso`). B's instant is
   * J itself or, when the new offset leaves a fractional reading at J, up to 1 s after it (UT-2); UT-9 `windowSeconds`
   * measures from and to J (changed 2026-12-08).
   */
  transitionUtcMs?: number
}

/** The POSIX UTC milliseconds at which the clock reads X with this offset (astro-core §4.2: reading − offset). */
function clockUtcMs(X: LocalDateTime, offsetMinutes: number | null): number {
  if (offsetMinutes === null) throw internal('a resolved reading without its offset')
  return wallMs(X) - offsetMinutes * MIN_MS
}

function firstInstantAtOrAfter(c: Clock, X: LocalDateTime): FirstInstant {
  const r = R(c, X)
  if (r.status === 'ok') return { jd: resolvedJd(r), utcMs: clockUtcMs(X, r.offsetMinutes), kind: 'single', at: r, rec: r }
  if (r.status === 'ambiguous') {
    const c0 = firstCandidate(r)
    const rec = R(c, X, 'earlier')
    if (resolvedJd(rec) !== c0.jdUt) throw internal('the earlier resolution is not the first candidate')
    return { jd: c0.jdUt, utcMs: clockUtcMs(X, c0.offsetMinutes), kind: 'firstOfTwo', at: r, rec }
  }
  // nonexistent: the first reading after the jump B, whose instant is the transition
  const gap = r.gap
  if (gap === null) throw internal('a nonexistent reading without its gap')
  let B = parseWall(gap.wallAfter)
  let y = R(c, B)
  if (y.status === 'nonexistent') {
    // `wallAfter` is the reading at the transition truncated to the second. When the new offset is not a whole number
    // of seconds (a birthplace mean time, astro-core §4.4 LM-4: America/Santiago 1916-07-01 under birthplaceLongitude)
    // that truncated reading still lies in the same gap; the first whole-second reading after the jump is one second on.
    if (y.gap === null || y.gap.transitionUtcIso !== gap.transitionUtcIso) {
      throw internal(`the reading ${gap.wallAfter} after a clock jump lies in another gap`)
    }
    B = wallPartsOfMs(wallMs(B) + 1000)
    y = R(c, B)
    if (y.status === 'nonexistent') throw internal(`the reading one second after ${gap.wallAfter} is itself skipped`)
  }
  const readingAfter = `${pad2(B.hour)}:${pad2(B.minute)}:${pad2(B.second)}`
  const transitionUtcMs = Date.parse(gap.transitionUtcIso)
  if (y.status === 'ok') {
    return { jd: resolvedJd(y), utcMs: clockUtcMs(B, y.offsetMinutes), kind: 'afterGap', at: r, rec: y, readingAfter, transitionUtcMs }
  }
  const y0 = firstCandidate(y)
  const rec = R(c, B, 'earlier')
  if (resolvedJd(rec) !== y0.jdUt) throw internal('the earlier resolution is not the first candidate')
  return { jd: y0.jdUt, utcMs: clockUtcMs(B, y0.offsetMinutes), kind: 'afterGap', at: r, rec, readingAfter, transitionUtcMs }
}

/**
 * UT-2 `lastExitOf(X)` for X = D+1 00:00:00: the end of the last stretch at which the clock read date D, as a JD UT,
 * and where UT-9 `windowSeconds` ends on the clock's own timeline (POSIX UTC ms): that instant, or for a skipped X the
 * gap's change instant (`transitionUtcMs`; changed 2026-12-08).
 */
function lastExitOf(c: Clock, X: LocalDateTime): { jd: JdUt; windowUtcMs: number } {
  const r = R(c, X)
  if (r.status === 'ok') return { jd: resolvedJd(r), windowUtcMs: clockUtcMs(X, r.offsetMinutes) }
  if (r.status === 'nonexistent') {
    const f = firstInstantAtOrAfter(c, X)
    return { jd: f.jd, windowUtcMs: f.transitionUtcMs ?? f.utcMs }
  }
  const c1 = firstCandidate(r)
  const c2 = r.candidates[r.candidates.length - 1]
  if (c2 === undefined || c2 === c1) throw internal('an ambiguous reading with one candidate')
  const before = chartClock(c)(Date.parse(c2.utcIso) - 1)
  const e = Math.abs(before - c2.offsetMinutes) <= OFFSET_TOL_MIN ? c2 : c1
  return { jd: e.jdUt, windowUtcMs: clockUtcMs(X, e.offsetMinutes) }
}

function addDays(d: CivilDate, n: number): CivilDate {
  const x = new Date(Date.UTC(d.year, d.month - 1, d.day + n))
  // Date.UTC reads the years 0..99 as 1900..1999; the supported dates are 1800..2399, so this never applies.
  return { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() }
}

const at = (d: CivilDate, hour: number): LocalDateTime => ({ year: d.year, month: d.month, day: d.day, hour, minute: 0, second: 0 })

// ---------------------------------------------------------------------------------------------------
// UT-3 window, UT-4 working moment
// ---------------------------------------------------------------------------------------------------

/** Everything UT-3 and UT-4 establish for a birth date at a place. */
export interface UnknownDay {
  date: CivilDate
  U0: JdUt
  U1: JdUt
  /** UT-2 kind of D 00:00:00 (`afterGap` when midnight was skipped, `firstOfTwo` in a fold). */
  startKind: NoonResolution
  /**
   * UT-9: the length of the window on the clock's own timeline, floor((u1 − u0)/1000 + 0.5) with u0, u1 the POSIX UTC
   * ms of U0 and U1, except that an end in a gap is measured at the gap's change instant: u0 when D 00:00:00 is
   * `afterGap`, u1 when D+1 00:00:00 is skipped (changed 2026-12-08: the one-second step of UT-2 after a jump to a
   * fractional reading added up to 1 s, so the eve of a per-birthplace `From` "lasted 24 h 0 min 1 s"). A UTC leap
   * second is not counted (it is not a change of the clock's offset; UT-3 "Length").
   */
  windowSeconds: number
  /** firstInstantAtOrAfter(D 12:00:00). */
  noon: FirstInstant
  anchor: UnknownTimeAnchor
  anchorUsed: UnknownTimeAnchor
  fallback: UnknownTimeFallback | null
  /** The sunrise S of UT-4 (null when not computed or none). */
  sunrise: JdUt | null
  /**
   * UT-4.1 `cs`, for the fallback `noSunrise` only: the sunrise during the clock date D although S is none, and its
   * kind (astro-core §6.4.1 "two frames": (a) `startsNextDay`, (b) `beforeLocalMeanMidnight`); null otherwise.
   */
  clockSunrise: ClockSunrise | null
  /** W */
  working: JdUt
}

/** A sunrise while the clock reads D that is not the sunrise of D (astro-core §6.4.1 "two frames"). */
type ClockSunrise = NonNullable<CivilDaySunrise['clockSunrise']>

/** The validated civil date D of an unknown-time input (UT-1). */
function birthDate(input: ChartInput): CivilDate {
  validateLocalDateTime(input.dateTime)
  const d = input.dateTime
  assertCivilDateInRange(d)
  return { year: d.year, month: d.month, day: d.day }
}

/**
 * UT-4.1 `c`: the offset at Wn, i.e. of the record N (UT-4.2), which gives the date-line shift k of the sunrise search
 * (as IK-3). On a repeated date (UT-3) that is the first noon's clock, so the sunrise is the first occurrence's, as the
 * `localNoon` anchor takes the first noon (`firstOfTwo`; Pacific/Apia 1892-07-04, E15-V27).
 */
function noonClockOffset(noon: FirstInstant): number {
  const o = noon.rec.offsetMinutes
  if (o === null) throw internal('the noon record without its offset')
  return o
}

/**
 * UT-9 sentence 2 for the `sunrise` anchor: the two offsets of D's noon when the clock read it on two clocks whose
 * date-line shifts differ (a repeated date, UT-3), else null.
 */
function repeatedDateOffsets(day: UnknownDay, lon: number): [number, number] | null {
  if (day.noon.kind !== 'firstOfTwo') return null
  const c = day.noon.at.candidates
  const o1 = c[0]
  const o2 = c[c.length - 1]
  if (o1 === undefined || o2 === undefined) throw internal('firstOfTwo without two candidates')
  return dateLineShift(o1.offsetMinutes, lon) === dateLineShift(o2.offsetMinutes, lon) ? null : [o1.offsetMinutes, o2.offsetMinutes]
}

/**
 * UT-9 sentence 4: `<H> h <M> min[ <S> s]`, without leading zero units ("11 min 52 s", "2 s"); with H > 0 as before
 * ("23 h 0 min").
 */
export function formatDayLength(windowSeconds: number): string {
  const H = Math.floor(windowSeconds / 3600)
  const M = Math.floor((windowSeconds % 3600) / 60)
  const S = windowSeconds % 60
  if (H > 0) return `${H} h ${M} min${S !== 0 ? ` ${S} s` : ''}`
  if (M > 0) return `${M} min${S !== 0 ? ` ${S} s` : ''}`
  return `${S} s`
}

/** UT-4.1 `geo` of the sunrise search: the place with k = dateLineShift(c, λ) (astro-core §6.2 Review log 10, as IK-3). */
function sunriseGeo(place: Pick<Place, 'lat' | 'lon' | 'elevation'>, clockOffsetMinutes: number): GeoPosition {
  return placeGeo(place, dateLineShift(clockOffsetMinutes, place.lon))
}

/** UT-4 anchor choice, shared by the chart (UT-4) and the dump (UT-12). */
function chooseAnchor(
  settings: CalcSettings,
  date: CivilDate,
  place: Pick<Place, 'lat' | 'lon' | 'elevation'>,
  clockOffsetMinutes: number,
  U0: JdUt,
  U1: JdUt,
  noon: JdUt,
): Pick<UnknownDay, 'anchor' | 'anchorUsed' | 'fallback' | 'sunrise' | 'working'> {
  const anchor = settings.core.time.unknownAnchor
  if (anchor === 'localNoon') return { anchor, anchorUsed: 'localNoon', fallback: null, sunrise: null, working: noon }
  const geo = sunriseGeo(place, clockOffsetMinutes)
  const S = sunriseOnCivilDate(date.year, date.month, date.day, geo, settings)
  if (S === null) return { anchor, anchorUsed: 'localNoon', fallback: 'noSunrise', sunrise: null, working: noon }
  if (!(U0 <= S && S < U1)) return { anchor, anchorUsed: 'localNoon', fallback: 'sunriseOutsideDay', sunrise: S, working: noon }
  return { anchor, anchorUsed: 'sunrise', fallback: null, sunrise: S, working: S }
}

/** UT-3 and UT-4 for an unknown-time input (`timeKnown === false`, a clock mode). */
export function unknownDay(input: ChartInput, settings: CalcSettings): UnknownDay {
  const date = birthDate(input)
  const c = clockOf(input, settings)
  const start = firstInstantAtOrAfter(c, at(date, 0))
  const U0 = start.jd
  const end = lastExitOf(c, at(addDays(date, 1), 0))
  const U1 = end.jd
  const skipped = `The date ${formatCivilDate(date)} did not occur at this place: the clocks skipped it`
  if (U1 <= U0) throw new TimeError('INVALID_INPUT', skipped)
  const noon = firstInstantAtOrAfter(c, at(date, 12))
  // UT-4.1: one gap over 12:00 of D and 00:00 of D+1: the clock left the date before its noon. Asia/Manila 1844-12-31
  // under birthplaceLongitude: the birthplace mean time (astro-core §4.4 LM-4) keeps 3.7 s of the date before the
  // date-line jump at Manila (18 min 35 s at Davao), which TZDB skips whole. A sliver after the jump has its noon there
  // and is kept (E4c-P25, Vigan).
  if (!(U0 <= noon.jd && noon.jd < U1)) throw new TimeError('INVALID_INPUT', noNoonMessage(c, date, noon))
  const offsetAtNoon = noonClockOffset(noon)
  const a = chooseAnchor(settings, date, input.place, offsetAtNoon, U0, U1, noon.jd)
  return {
    date,
    U0,
    U1,
    startKind: start.kind,
    windowSeconds: Math.floor((end.windowUtcMs - (start.transitionUtcMs ?? start.utcMs)) / 1000 + 0.5),
    noon,
    ...a,
    clockSunrise: a.fallback === 'noSunrise' ? clockSunriseOf(date, U0, U1, sunriseGeo(input.place, offsetAtNoon), settings) : null,
  }
}

/**
 * UT-4.1 refusal of a date the clock left before its noon: "The date <D> did not reach noon at this place: the clocks
 * went from <A> straight to <B>, so it has no working moment for an unknown birth time". J is the jump over D 12:00
 * (the first instant of the gap's new offset); <A> and <B> are the clock's readings at J − 1 ms and J, `YYYY-MM-DD
 * HH:MM:SS` by the astro-core §4.1.1 IK-8 echo rule (seconds truncated), as IK-7 step 7 prints them.
 */
function noNoonMessage(c: Clock, date: CivilDate, noon: FirstInstant): string {
  const gap = noon.at.status === 'nonexistent' ? noon.at.gap : null
  if (gap === null) throw internal(`the noon of ${formatCivilDate(date)} lies outside its window but in no gap`)
  const f = chartClock(c)
  const J = Date.parse(gap.transitionUtcIso)
  const reading = (utcMs: number): string => {
    const w = Math.floor(utcMs + f(utcMs) * MIN_MS + 0.5)
    const p = wallPartsOfMs(Math.floor(w / 1000) * 1000)
    return `${formatCivilDate(p)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
  }
  return (
    `The date ${formatCivilDate(date)} did not reach noon at this place: the clocks went from ${reading(J - 1)} ` +
    `straight to ${reading(J)}, so it has no working moment for an unknown birth time`
  )
}

/**
 * UT-4.1 `cs`: when D has no sunrise of its own (S none), the sunrise during the clock date `[U0, U1)` and its kind,
 * from E5's flag (`civilDaySunrise`, astro-core §6.4.1 "The flag") through E4c's `clockDaySunrise`, which also takes a
 * clock day whose length is not 0.9 … 1.1 d (astro-core §4.1.1 IK-6). Null when the Sun does not rise on the clock date.
 */
function clockSunriseOf(date: CivilDate, U0: JdUt, U1: JdUt, geo: GeoPosition, settings: CalcSettings): ClockSunrise | null {
  const cd = clockDaySunrise(date, { start: U0, end: U1 }, geo, settings)
  if (cd.sunrise !== null) throw internal(`civilDaySunrise gives a sunrise ${cd.sunrise} for ${formatCivilDate(date)}, sunriseOnCivilDate none`)
  return cd.clockSunrise
}

// ---------------------------------------------------------------------------------------------------
// UT-4.2 resolution record, UT-9 warning
// ---------------------------------------------------------------------------------------------------

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** UT-9 `<O>`: `UTC` and astro-core's `F(m)`, "UTC+05:30", "UTC−04:56:02" (U+2212), the chart header's form. */
export function formatUtcOffset(minutes: number): string {
  return `UTC${formatUtcOffsetBody(minutes)}`
}

/** IK-8 echo rule: milliseconds rounded, then seconds truncated; the wall fields. */
function echoWall(utcMs: number, offsetMinutes: number): LocalDateTime {
  const w = Math.floor(utcMs + offsetMinutes * MIN_MS + 0.5)
  return wallPartsOfMs(Math.floor(w / 1000) * 1000)
}

/** IK-8 echo rule: "HH:MM:SS". */
function wallTimeText(utcMs: number, offsetMinutes: number): string {
  const f = echoWall(utcMs, offsetMinutes)
  return `${pad2(f.hour)}:${pad2(f.minute)}:${pad2(f.second)}`
}

/** UT-9 `<r>`, `<s>`: the chart clock's reading at the instant `jd`, "HH:MM:SS on YYYY-MM-DD" (echo rule, offset f at jd). */
function clockReadingText(jd: JdUt, input: ChartInput, settings: CalcSettings): string {
  const utcMs = utcMsOfJdUt(jd, settings.core.time.jdConversion)
  const f = echoWall(utcMs, chartClock(clockOf(input, settings))(utcMs))
  return `${pad2(f.hour)}:${pad2(f.minute)}:${pad2(f.second)} on ${formatCivilDate(f)}`
}

/** UT-9 message. */
function timeUnknownMessage(input: ChartInput, day: UnknownDay, rec: TimeResolution, settings: CalcSettings): string {
  const o = rec.offsetMinutes
  if (o === null) throw internal('working moment without an offset')
  const T = wallTimeText(utcMsOfJdUt(day.working, settings.core.time.jdConversion), o)
  const O = formatUtcOffset(o)
  const D = formatCivilDate(day.date)
  const L = SUNRISE_DEFINITION_LABELS[settings.core.sunrise.definition]
  // `<N>`: "local noon" only when the clock read 12:00:00 at W. After a jump over 12:00:00 (afterGap) W is the first
  // reading of D after the jump, which can be far from noon (23:48:08 at 118° E on 1844-12-31, Asia/Manila; E15-V25).
  const afterGap = day.anchorUsed === 'localNoon' && day.noon.kind === 'afterGap'
  const N = afterGap ? `the first reading of ${D} after the jump, ${T} (${O})` : `local noon, ${T} (${O})`
  const noon = `${N}, as a working assumption.`
  const parts: string[] = []
  if (day.fallback === 'noSunrise') {
    const cs = day.clockSunrise
    if (cs === null) {
      parts.push(`Birth time unknown: there is no sunrise at this place on ${D} (sunrise: ${L}), so the chart is computed for ${noon}`)
    } else {
      // astro-core §6.4.1 "two frames": the Sun rises on the clock date, but no sunrise is counted for D (IK-6 messages 2, 3)
      const r = `Birth time unknown: the sunrise at this place at ${clockReadingText(cs.at, input, settings)} (sunrise: ${L})`
      parts.push(
        cs.kind === 'startsNextDay'
          ? `${r} begins the Vedic day of ${formatCivilDate(addDays(day.date, 1))}, and no Vedic day is named for ${D}, so the chart is computed for ${noon}`
          : `${r} begins the Vedic day of ${D}, but it falls before local mean midnight, and this app dates sunrises by local mean time, so ${D} has no sunrise of record and the chart is computed for ${noon}`,
      )
    }
  } else if (day.fallback === 'sunriseOutsideDay') {
    if (day.sunrise === null) throw internal('sunriseOutsideDay without its sunrise')
    parts.push(
      `Birth time unknown: the sunrise counted for ${D} at this place (sunrise: ${L}) is at ${clockReadingText(day.sunrise, input, settings)}, outside that civil day, so the chart is computed for ${noon}`,
    )
  } else if (day.anchorUsed === 'sunrise') {
    parts.push(`Birth time unknown: the chart is computed for sunrise, ${T} (${O}) on ${D} (sunrise: ${L}), as a working assumption.`)
  } else if (afterGap) {
    parts.push(`Birth time unknown: the chart is computed for ${noon}`)
  } else {
    parts.push(`Birth time unknown: the chart is computed for local noon, ${T} (${O}) on ${D}, as a working assumption.`)
  }
  if (day.anchorUsed === 'localNoon') {
    const r = day.noon.at
    if (day.noon.kind === 'firstOfTwo') {
      const o1 = r.candidates[0]
      const o2 = r.candidates[r.candidates.length - 1]
      if (o1 === undefined || o2 === undefined) throw internal('firstOfTwo without two candidates')
      parts.push(`12:00:00 occurred twice that day (${formatUtcOffset(o1.offsetMinutes)} and ${formatUtcOffset(o2.offsetMinutes)}); the first is used.`)
    } else if (day.noon.kind === 'afterGap') {
      const g = r.gap
      if (g === null) throw internal('afterGap without a gap')
      // `<A>`, `<B>`: the time of day alone, or "HH:MM:SS on YYYY-MM-DD" when the jump changed the date (a date-line
      // change: "from 23:48:08 on 1844-12-30 to 23:48:08 on 1844-12-31", not "from 23:48:08 to 23:48:08").
      const before = parseWall(g.wallBefore)
      const after = parseWall(g.wallAfter)
      const dated = formatCivilDate(before) !== formatCivilDate(after)
      const reading = (w: LocalDateTime): string => `${pad2(w.hour)}:${pad2(w.minute)}:${pad2(w.second)}${dated ? ` on ${formatCivilDate(w)}` : ''}`
      const A = reading(before)
      const B = reading(after)
      const used = day.noon.readingAfter ?? `${pad2(after.hour)}:${pad2(after.minute)}:${pad2(after.second)}`
      parts.push(`12:00:00 did not occur that day (the clocks jumped from ${A} to ${B}); the first reading after the jump, ${used}, is used.`)
    }
  } else {
    // the sunrise anchor on a repeated date: the sunrise of the first occurrence (UT-4.1 `c`), and the message says so
    const twice = repeatedDateOffsets(day, input.place.lon)
    if (twice !== null) {
      parts.push(`The date ${D} occurred twice at this place (${formatUtcOffset(twice[0])} and ${formatUtcOffset(twice[1])}); the sunrise of the first is used.`)
    }
  }
  if (day.windowSeconds !== 86400) parts.push(`The civil day ${D} lasted ${formatDayLength(day.windowSeconds)} at this place (clock change).`)
  parts.push('Facts that depend on the birth time are marked undetermined.')
  return parts.join(' ')
}

/** The noon resolution's offset source as a single-solution label (UT-4.2: never `iana-choice`). */
function singleSolutionSource(rec: TimeResolution, settings: CalcSettings): OffsetSource {
  const s = rec.offsetSource
  if (s === null) throw internal('noon record without an offset source')
  if (s !== 'iana-choice') return s
  return rec.lmtEra ? (settings.core.time.lmtPolicy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-zoneLmt') : 'iana'
}

const DROPPED_CODES: ReadonlySet<string> = new Set(['TIME_AMBIGUOUS', 'TIME_NONEXISTENT'])

/** UT-4.2 record for W, without the TIME_UNKNOWN warning (added by the caller once the Moon counts are known). */
function workingRecord(input: ChartInput, settings: CalcSettings, day: UnknownDay): TimeResolution {
  const N = day.noon.rec
  const notes = N.warnings.filter((w) => !DROPPED_CODES.has(w.code))
  if (day.anchorUsed === 'localNoon') {
    const out: TimeResolution = {
      ...N,
      status: 'ok',
      offsetSource: singleSolutionSource(N, settings),
      candidates: day.noon.at.candidates,
      gap: day.noon.at.gap,
      warnings: notes,
    }
    delete out.unpinned
    return out
  }
  // sunrise: the IK-8 record of the instant S (astro-core §4.1.1), without `ishtakala`
  const conv = settings.core.time.jdConversion
  const S = day.working
  const utcMs = utcMsOfJdUt(S, conv)
  // the chart clock f at S (UT-2), with the birthplace's latitude for the LM-10 territories (astro-core §4.1.1 IK-8)
  const offsetMinutes = chartClock(clockOf(input, settings))(utcMs)
  let offsetSource: OffsetSource
  let lmtEra = false
  let warnings = notes
  if (input.timeMode === 'zone') {
    // LM-7 with LM-10 "Applied legal time" (owner ruling 3): territoryLegal, birthplaceLmt, iana-zoneLmt or iana
    const zone = ianaZone(input.place.tz)
    const src = clockSourceAt(zone, utcMs, input.place, settings.core.time.lmtPolicy)
    lmtEra = src.lmtEra
    offsetSource = src.source
    // UT-4.2 (fix of 2026-12-08): N's note of an applied legal clock is about N's instant; the record carries IK-8's
    // note for S instead (Strasbourg 1918-11-11: S on German time, noon after the Armistice on France's), at ZR-5's
    // position 8, before TIME_ZONE_MEAN_TIME_ALTERNATIVE
    const kept = notes.filter((w) => !(w.code === 'TIME_TERRITORY_LEGAL_TIME' && w.data?.['legalApplied'] === true))
    const own = territoryLegalNotice(zone, input.place, utcMs, offsetMinutes, settings, 'the working moment')
    const at = kept.findIndex((w) => w.code === 'TIME_ZONE_MEAN_TIME_ALTERNATIVE')
    warnings = at < 0 ? [...kept, ...own] : [...kept.slice(0, at), ...own, ...kept.slice(at)]
  } else {
    offsetSource = input.timeMode === 'fixedOffset' ? 'fixedOffset' : 'lmt'
  }
  const jdTt = S + sweDeltaTSeconds(S) / 86400
  const utcIso = isoOf(Math.floor(utcMs + 0.5))
  const out: TimeResolution = {
    status: 'ok',
    jdUt: S,
    jdTt,
    utcIso,
    offsetMinutes,
    offsetSource,
    deltaTSeconds: (jdTt - S) * 86400,
    candidates: [{ offsetMinutes, utcIso, jdUt: S, jdTt }],
    gap: null,
    zone: N.zone,
    lmtEra,
    tzdataVersion: tzdataVersion(),
    jdConversion: conv,
    historicalAlternatives: N.historicalAlternatives,
    warnings,
  }
  if (N.zoneRules !== undefined) out.zoneRules = N.zoneRules
  else if (input.timeMode === 'zone') out.zoneRules = zoneRulesFor(input.place.tz)
  return out
}

/** UT-9 warning. */
function timeUnknownWarning(
  input: ChartInput,
  day: UnknownDay,
  rec: TimeResolution,
  settings: CalcSettings,
  moonSignCount: number,
  moonNakshatraCount: number,
): ChartWarning {
  return {
    code: 'TIME_UNKNOWN',
    severity: 'warning',
    message: timeUnknownMessage(input, day, rec, settings),
    source: TIME_UNKNOWN_SOURCE,
    data: {
      anchor: day.anchor,
      anchorUsed: day.anchorUsed,
      fallback: day.fallback,
      noonResolution: day.anchorUsed === 'localNoon' ? day.noon.kind : null,
      civilDate: formatCivilDate(day.date),
      workingJdUt: day.working,
      windowStartJdUt: day.U0,
      windowEndJdUt: day.U1,
      windowSeconds: day.windowSeconds,
      moonSignCount,
      moonNakshatraCount,
      sunriseJdUt: day.sunrise,
      clockSunriseJdUt: day.clockSunrise?.at ?? null,
      clockSunriseKind: day.clockSunrise?.kind ?? null,
    },
  }
}

/** The chart's observer for the Moon and the grahas at W (computeChartAt builds the same one from the record). */
function chartGeo(input: ChartInput, rec: TimeResolution): GeoPosition {
  return placeGeo(input.place, rec.offsetMinutes === null ? 0 : dateLineShift(rec.offsetMinutes, input.place.lon))
}

/**
 * UT-10.1: the first seam of `resolveChartTime`. Null for a known time (absent or true) and for
 * `timeMode: 'ishtakala'` (`resolveTimeInput` refuses that with the astro-core §4.1.1 IK-7 step 6 message).
 * Otherwise the UT-4.2 record of the working moment, whose first warning is TIME_UNKNOWN.
 */
export function resolveUnknownTime(input: ChartInput, settings: CalcSettings): TimeResolution | null {
  assertTimeKnownField(input)
  if (input.timeKnown !== false || input.timeMode === 'ishtakala') return null
  return resolveUnknown(input, settings).time
}

/** UT-3–UT-5 and the UT-4.2 record (TIME_UNKNOWN first) of an unknown-time input. */
function resolveUnknown(
  input: ChartInput,
  settings: CalcSettings,
): { day: UnknownDay; time: TimeResolution; geo: GeoPosition; moonSigns: UnknownTimeAlternative<SignIndex>[]; moonNakshatras: UnknownTimeAlternative<number>[] } {
  const day = unknownDay(input, settings)
  const rec = workingRecord(input, settings, day)
  const geo = chartGeo(input, rec)
  const moon = moonFunction(settings, geo)
  const moonSigns = moonSegments(moon, 'sign', day.U0, day.U1) as UnknownTimeAlternative<SignIndex>[]
  const moonNakshatras = moonSegments(moon, 'nakshatra', day.U0, day.U1)
  const time: TimeResolution = { ...rec, warnings: [timeUnknownWarning(input, day, rec, settings, moonSigns.length, moonNakshatras.length), ...rec.warnings] }
  return { day, time, geo, moonSigns, moonNakshatras }
}

// ---------------------------------------------------------------------------------------------------
// UT-5 Moon alternatives
// ---------------------------------------------------------------------------------------------------

type Fn = (t: number) => number

/** λ_Mo(t): the chart Moon (bodies.Mo.lon bit for bit: the same SE call, frame and node settings). */
function moonFunction(settings: CalcSettings, geo: GeoPosition): Fn {
  return (t) => siderealPosition(t, 'Mo', settings, geo).lon
}

/**
 * UT-5 `segments(f, span, count)` of each list: the count, the chart's own index expression and the boundary i·span
 * (multiply first, as panchanga §9.1's boundaryAngle evaluates it).
 */
const MOON_SEGMENTS: Readonly<Record<'sign' | 'nakshatra' | 'pada', { count: number; index: (lon: number) => number; boundary: (i: number) => number }>> = {
  sign: { count: 12, index: (lon) => splitLongitude(lon).sign, boundary: (i) => i * 30 },
  nakshatra: { count: 27, index: (lon) => nakshatraOf(lon).index, boundary: (i) => (i * 40) / 3 },
  pada: { count: 108, index: (lon) => nakshatraOf(lon).padaIndex, boundary: (i) => (i * 10) / 3 },
}

/** UT-5 `segments(f, span, count)`; indices by the chart's own expressions (bodies.Mo.sign / .nakshatra.index / .padaIndex). */
function moonSegments(f: Fn, kind: 'sign' | 'nakshatra' | 'pada', U0: JdUt, U1: JdUt): UnknownTimeAlternative<number>[] {
  const { count, index, boundary } = MOON_SEGMENTS[kind]
  let i = index(f(U0))
  // float guard: a Moon an ulp past the next boundary at U0 already holds the next value (exact-first)
  if (wrap180(f(U0) - boundary(i + 1)) >= 0) i = (i + 1) % count
  let start = U0
  const out: UnknownTimeAlternative<number>[] = []
  // UT-5 counts: at most 3 signs, 4 nakṣatras and 11 pādas, on a repeated date
  for (let guard = 0; guard < 12; guard++) {
    const e = transitionAfter(f, boundary(i + 1), start, MOON_STEP_DAYS)
    if (e >= U1) {
      out.push({ value: i, start, end: U1 })
      return out
    }
    out.push({ value: i, start, end: e })
    start = e
    i = (i + 1) % count
  }
  throw internal('more than 12 Moon segments in one civil day')
}

// ---------------------------------------------------------------------------------------------------
// UT-6 daśā seed candidates
// ---------------------------------------------------------------------------------------------------

type CandidateSystem = DashaSeedCandidate['system']

interface DashaEnv {
  settings: CalcSettings
  eph: DashaEphemeris
  /** dashas §1.2.2 calendar zone without a birth instant (each evaluation has its own jdBirthUt). */
  zone: DashaCalendarZone | undefined
  moon: Fn
  U0: JdUt
  U1: JdUt
}

const ZERO_SIGNS: Record<PlanetId, number> = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 0 }

/** The seed lord of a system for the Moon's nakṣatra n (dashas §2.1/§2.6, §3, §4.2). */
function seedLordOf(system: CandidateSystem, n: number, settings: CalcSettings): PlanetId | YoginiName {
  switch (system) {
    case 'vimshottari':
      return vimLordOfNak((n + settings.dasha.vimshottari.startStar - 1) % 27)
    case 'yogini': {
      const y = YOGINI[firstYoginiIndex(n)]
      if (y === undefined) throw internal('yogini index')
      return y.name
    }
    case 'ashtottari': {
      const g = ASH_GROUP[n]
      if (g === undefined) throw internal('ashtottari group index')
      return g.L
    }
  }
}

function yearsOf(system: CandidateSystem, lord: PlanetId | YoginiName): number {
  switch (system) {
    case 'vimshottari':
      return VIM_YEARS[lord as PlanetId]
    case 'yogini': {
      const y = YOGINI.find((x) => x.name === lord)
      if (y === undefined) throw internal(`unknown yogini ${lord}`)
      return y.years
    }
    case 'ashtottari':
      return ashYears(lord as PlanetId)
  }
}

/**
 * UT-6.3: the system's tree for a birth at `t` with λ_Mo(t) and the chart's daśā settings (balance method, year length,
 * Aṣṭottarī scheme), at one level, and its first mahādaśā (the one holding the birth; undefined where dashas R1 omits it).
 */
function firstMdTree(system: CandidateSystem, t: JdUt, env: DashaEnv): { tree: DashaTree; md: DashaPeriod | undefined } {
  const moonLon = env.moon(t)
  const s = env.settings
  const zone = env.zone
  const tree =
    system === 'vimshottari'
      ? vimshottari({ jdBirthUt: t, moonLon, lagnaLon: 0 /* unused under the Moon seed */, ...(zone ? { calendarZone: zone } : {}) }, s, env.eph, 1)
      : system === 'yogini'
        ? yogini({ jdBirthUt: t, moonLon, ...(zone ? { calendarZone: zone } : {}) }, s, env.eph, 1)
        : // applicability inputs are irrelevant to the timeline (dashas §4.4 is a flag only)
          ashtottari({ jdBirthUt: t, moonLon, lagnaSign: 0, signs: ZERO_SIGNS, paksha: null, dayNight: null, ...(zone ? { calendarZone: zone } : {}) }, s, env.eph, 1)
  return { tree, md: tree.periods.find((p) => p.startYearsFromBirth <= 0 && 0 < p.endYearsFromBirth) }
}

/**
 * UT-6.3 `firstMdEnd(t)`: the end of the first mahādaśā the dashas module computes for a birth at `t`, together with
 * its lord. Null end where dashas R1 omits that MD.
 */
function firstMd(system: CandidateSystem, t: JdUt, env: DashaEnv): { key: string; end: JdUt } | null {
  const { md } = firstMdTree(system, t, env)
  return md === undefined ? null : { key: String(md.key), end: md.endJdUt }
}

/** UT-6.5: the grid steps over a candidate's read span, the halvings at a balance-span change and the golden-section steps. */
const SENS_STEPS = 48
const SENS_HALVINGS = 40
const SENS_GOLDEN_STEPS = 20
const GOLDEN = (Math.sqrt(5) - 1) / 2

/** UT-6.5 one read: `sens(t)` and `key(t)` (the sensitivity's `spanDeg`, `spanDays`). */
interface SensRead {
  t: JdUt
  v: number
  key: string
}

/**
 * UT-6.5 `sensitivityRange`: the least and the greatest `daysPerMinute` of the seed sensitivity (dashas §1.8) of a birth
 * in [s, e), read on a 48-step grid of the read span, at both sides of each change of the balance span inside it, and at
 * each extreme of the reads refined by golden-section (the Moon's speed turns). Null under a year that is not linear,
 * and where a read with the seed's lord has no sensitivity (dashas R1).
 */
function sensitivityRange(system: CandidateSystem, lord: PlanetId | YoginiName, s: JdUt, e: JdUt, env: DashaEnv): SensitivityRange | null {
  if (makeContext(system, s, env.settings, env.eph, env.zone).instant !== null) return null // calendarYear, trueSolarSidereal
  let undefinedSens = false
  const read = (t: JdUt): SensRead | null => {
    const { tree, md } = firstMdTree(system, t, env)
    if (md === undefined || String(md.key) !== lord) return null // U0 within an ulp of an ingress; a boundary just before U1
    const ss = tree.seedSensitivity
    if (ss === null || ss === undefined) {
      undefinedSens = true
      return null
    }
    return { t, v: ss.daysPerMinute, key: `${ss.spanDeg}|${ss.spanDays}` }
  }
  const a = s
  const b = e < env.U1 ? e - SPAN_END_TOL_DAYS : env.U1
  const grid: (SensRead | null)[] = []
  for (let j = 0; j <= SENS_STEPS; j++) grid.push(read(j === SENS_STEPS ? b : a + (j * (b - a)) / SENS_STEPS))
  const reads: SensRead[] = grid.filter((r): r is SensRead => r !== null)
  // a change of the balance span inside a step (an Aṣṭottarī nakṣatra under the time method, an Abhijit part): the
  // reads at both ends of the bisection's final bracket end the two pieces
  for (let j = 0; j < SENS_STEPS; j++) {
    const r0 = grid[j]
    const r1 = grid[j + 1]
    if (!r0 || !r1 || r0.key === r1.key) continue
    let lo = r0.t
    let hi = r1.t
    for (let k = 0; k < SENS_HALVINGS; k++) {
      const m = (lo + hi) / 2
      if (read(m)?.key === r0.key) lo = m
      else hi = m
    }
    for (const r of [read(lo), read(hi)]) if (r !== null) reads.push(r)
  }
  if (undefinedSens || reads.length === 0) return null
  reads.sort((x, y) => x.t - y.t)
  // within each piece (one key), each extreme of the reads is refined over its two steps
  const extra: SensRead[] = []
  let p0 = 0
  for (let i = 1; i <= reads.length; i++) {
    if (i < reads.length && reads[i]!.key === reads[p0]!.key) continue
    const piece = reads.slice(p0, i)
    for (let k = 0; k < piece.length; k++) {
      const v = piece[k]!.v
      const nb = [piece[k - 1], piece[k + 1]].filter((x): x is SensRead => x !== undefined).map((x) => x.v)
      const max = nb.length > 0 && nb.every((x) => v >= x) && nb.some((x) => v > x)
      const min = nb.length > 0 && nb.every((x) => v <= x) && nb.some((x) => v < x)
      if (!max && !min) continue
      let l = (piece[k - 1] ?? piece[k]!).t
      let r = (piece[k + 1] ?? piece[k]!).t
      const at = (t: JdUt): number => read(t)?.v ?? (max ? -Infinity : Infinity)
      // each step keeps one inner point of the last (GOLDEN² = 1 − GOLDEN) and reads one new
      let c = r - GOLDEN * (r - l)
      let d = l + GOLDEN * (r - l)
      let vc = at(c)
      let vd = at(d)
      for (let n = 0; n < SENS_GOLDEN_STEPS; n++) {
        if (max ? vc > vd : vc < vd) {
          r = d
          d = c
          vd = vc
          c = r - GOLDEN * (r - l)
          vc = at(c)
        } else {
          l = c
          c = d
          vc = vd
          d = l + GOLDEN * (r - l)
          vd = at(d)
        }
      }
      const x = read((l + r) / 2)
      if (x !== null) extra.push(x)
    }
    p0 = i
  }
  if (undefinedSens) return null
  let lo = Infinity
  let hi = -Infinity
  for (const r of [...reads, ...extra]) {
    lo = Math.min(lo, r.v)
    hi = Math.max(hi, r.v)
  }
  return { lo, hi }
}

/** UT-6.3 `mdEnd(t, y)`: the dashas module's end of a period of y years that starts at t. */
function mdEnd(system: CandidateSystem, t: JdUt, years: number, env: DashaEnv): JdUt | null {
  const ctx = makeContext(system, t, env.settings, env.eph, env.zone)
  if (ctx.instant === null) return t + years * ctx.yearDays
  return ctx.instant(years)
}

/** UT-6 candidates for the Moon-nakṣatra segments, and the systems without candidates. */
function dashaCandidates(naks: UnknownTimeAlternative<number>[], env: DashaEnv): { candidates: DashaSeedCandidate[]; unavailable: DashaUnavailable[] } {
  const s = env.settings
  const systems: CandidateSystem[] = []
  const unavailable: DashaUnavailable[] = []
  if (s.dasha.vimshottari.seed === 'lagna') unavailable.push({ system: 'vimshottari', reason: 'lagnaSeed' })
  else systems.push('vimshottari')
  systems.push('yogini', 'ashtottari')
  unavailable.push({ system: 'chara', reason: 'lagnaSeed' })

  const candidates: DashaSeedCandidate[] = []
  const moonU1 = nakshatraFraction(env.moon(env.U1)).nak
  for (const system of systems) {
    // one group per segment; Aṣṭottarī merges consecutive segments with the same lord
    const groups: { lord: PlanetId | YoginiName; naks: number[]; s: JdUt; e: JdUt }[] = []
    for (const seg of naks) {
      const lord = seedLordOf(system, seg.value, s)
      const last = groups[groups.length - 1]
      if (system === 'ashtottari' && last !== undefined && last.lord === lord) {
        last.naks.push(seg.value)
        last.e = seg.end
      } else {
        groups.push({ lord, naks: [seg.value], s: seg.start, e: seg.end })
      }
    }
    for (const g of groups) {
      const years = yearsOf(system, g.lord)
      let latest: JdUt | null
      if (g.s > env.U0) {
        latest = mdEnd(system, g.s, years, env) // an ingress: elapsed = 0, the full first MD
      } else {
        const f = firstMd(system, env.U0, env)
        // float guard: the dashas module's nakṣatra at U0 can be the previous one when U0 lies within an ulp of the
        // ingress; the segment then starts at U0 itself and the full MD is the latest end
        latest = f === null ? null : f.key === g.lord ? f.end : mdEnd(system, env.U0, years, env)
      }
      let earliest: JdUt | null
      if (g.e < env.U1) {
        earliest = g.e // an egress: elapsed → 1, the first MD ends at the egress
      } else if (seedLordOf(system, moonU1, s) === g.lord) {
        const f = firstMd(system, env.U1, env)
        earliest = f === null ? null : f.end
      } else {
        earliest = env.U1 // the boundary lies within the root tolerance before U1
      }
      candidates.push({
        system,
        seedLord: g.lord,
        years,
        nakshatras: g.naks,
        utWindow: { start: g.s, end: g.e },
        md1EndEarliest: earliest,
        md1EndLatest: latest,
        sensitivityRange: sensitivityRange(system, g.lord, g.s, g.e, env),
      })
    }
  }
  return { candidates, unavailable }
}

// ---------------------------------------------------------------------------------------------------
// UT-7.1 building blocks: samples, arcs, cell walk
// ---------------------------------------------------------------------------------------------------

/** The Sun-based upagrahas, treated as bodies with λ = map(λ_Su) and speed ±v_Su (jaimini-misc §9.1). */
type SunUpagraha = 'Dh' | 'Vy' | 'Pv' | 'IC' | 'UK'
const SUN_UPAGRAHAS: readonly SunUpagraha[] = ['Dh', 'Vy', 'Pv', 'IC', 'UK']
/** Slopes of the jaimini-misc §9.1 chain: Dh = Su + 133°20′, Vy = 360 − Dh, Pv = Vy + 180, IC = 360 − Pv, UK = IC + 16°40′. */
const SUN_UPAGRAHA_SLOPE: Readonly<Record<SunUpagraha, 1 | -1>> = { Dh: 1, Vy: -1, Pv: -1, IC: 1, UK: 1 }
/** Their fields of `UpagrahasResult` (UT-7.2 `upagrahas.<name>` keys). */
const SUN_UPAGRAHA_NAME: Readonly<Record<SunUpagraha, 'dhuma' | 'vyatipata' | 'parivesha' | 'indrachapa' | 'upaketu'>> = {
  Dh: 'dhuma',
  Vy: 'vyatipata',
  Pv: 'parivesha',
  IC: 'indrachapa',
  UK: 'upaketu',
}
type ArcBody = PlanetId | SunUpagraha

function sunUpagrahaLon(x: SunUpagraha, sunLon: number): number {
  return sunUpagrahas(sunLon)[SUN_UPAGRAHA_NAME[x]]
}

/** One sample instant of the window with the chart's bodies (bodyPositions). */
interface Sample {
  t: JdUt
  bodies: Record<PlanetId, BodyPosition>
}

/** UT-7.1(a) arc in unwrapped coordinates. */
interface Arc {
  kind: 'direct' | 'retro' | 'closed'
  u0: number
  u1: number
  /** Extreme range: [lo, hi] (the arc is a subset of it). */
  lo: number
  hi: number
  stations: JdUt[]
  startLon: number
  endLon: number
}

function sign0(x: number): number {
  return x > 0 ? 1 : x < 0 ? -1 : 0
}

/** Longitude and speed of one body at any instant (the chart's SE call), for station bisection. */
interface BodyFns {
  lon: Fn
  speed: Fn
}

/** UT-7.1(a) for one body from its sampled longitudes and speeds; `fns` is null for a body that never stations. */
function arcOf(ts: readonly JdUt[], lons: readonly number[], speeds: readonly number[], fns: BodyFns | null): Arc {
  const n = ts.length - 1
  const stations: JdUt[] = []
  for (let j = 0; j < n; j++) {
    const v0 = speeds[j] as number
    const v1 = speeds[j + 1] as number
    if (v0 === 0) stations.push(ts[j] as number)
    else if (v1 !== 0 && sign0(v0) !== sign0(v1)) {
      if (fns === null) throw internal('a station of a body that cannot station')
      let a = ts[j] as number
      let b = ts[j + 1] as number
      for (let k = 0; k < STATION_HALVINGS; k++) {
        const m = (a + b) / 2
        if (sign0(fns.speed(m)) === sign0(v0)) a = m
        else b = m
      }
      stations.push((a + b) / 2)
    }
  }
  const l0 = lons[0] as number
  const ln = lons[n] as number
  const u = (lon: number): number => l0 + wrap180(lon - l0) // unwrapped against λ(U0): |motion| < 180° per window
  const u0 = l0
  const u1 = u(ln)
  if (stations.length === 0) {
    if ((speeds[0] as number) > 0) return { kind: 'direct', u0, u1, lo: u0, hi: u1, stations, startLon: l0, endLon: ln }
    return { kind: 'retro', u0, u1, lo: u1, hi: u0, stations, startLon: l0, endLon: ln }
  }
  let lo = Math.min(u0, u1)
  let hi = Math.max(u0, u1)
  for (const st of stations) {
    if (fns === null) break
    const x = u(fns.lon(st))
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  return { kind: 'closed', u0, u1, lo, hi, stations, startLon: l0, endLon: ln }
}

/** A partition of the circle (UT-7.1(b) table): uniform `g·num/den`, or per-sign offsets `30·s + off`. */
type Partition = { kind: 'uniform'; num: number; den: number } | { kind: 'sign'; offsets: (sign: number) => readonly number[] }

const SIGNS: Partition = { kind: 'uniform', num: 30, den: 1 }
const NAKSHATRAS: Partition = { kind: 'uniform', num: 40, den: 3 }
const PADAS: Partition = { kind: 'uniform', num: 10, den: 3 }
const KARANAS: Partition = { kind: 'uniform', num: 6, den: 1 }
const YOGAS: Partition = { kind: 'uniform', num: 40, den: 3 }
const BALADI_OFFSETS: readonly number[] = [0, 6, 12, 18, 24]
const BALADI: Partition = { kind: 'sign', offsets: () => BALADI_OFFSETS }
const D30_ODD_OFFSETS: readonly number[] = D30_ODD.map((x) => x.lo)
const D30_EVEN_OFFSETS: readonly number[] = D30_EVEN.map((x) => x.lo)
const EQUAL_OFFSETS = new Map<number, readonly number[]>()

function equalOffsets(N: number): readonly number[] {
  let o = EQUAL_OFFSETS.get(N)
  if (o === undefined) {
    const list: number[] = []
    for (let k = 0; k < N; k++) list.push((k * 30) / N) // (g mod N)·30/N as written
    o = list
    EQUAL_OFFSETS.set(N, o)
  }
  return o
}

/** The part partition of varga K under the configured method (vargas §1.3; §2.1 D30 table; equal parts otherwise). */
function vargaPartition(K: VargaKey, settings: CalcSettings): Partition {
  if (K === 'D30' && vargaMethod(K, settings.vargas).method === 'parashara') {
    return { kind: 'sign', offsets: (s) => (s % 2 === 0 ? D30_ODD_OFFSETS : D30_EVEN_OFFSETS) } // Aries (0) is odd
  }
  const N = VARGA_DIVISIONS[K]
  const offs = equalOffsets(N)
  return { kind: 'sign', offsets: () => offs }
}

/** jaimini-misc §2.4 inExaltation degree limits under `bphsSplit` (dignity.ts inExaltation). */
const EXALT_SPLIT: Readonly<Partial<Record<SevenPlanetId, number>>> = { Mo: 3, Me: 15 }

/** UT-7.1(b) D1 partition of a graha: sign starts plus its jaimini-misc §2.2 degree breaks. */
function d1PartitionOf(p: SevenPlanetId): Partition {
  const mt = MOOLATRIKONA[p]
  const ex = EXALT_SPLIT[p]
  return {
    kind: 'sign',
    offsets: (s) => {
      const o = new Set<number>([0])
      if (s === mt.sign) {
        if (mt.from > 0 && mt.from < 30) o.add(mt.from)
        if (mt.to > 0 && mt.to < 30) o.add(mt.to)
      }
      if (ex !== undefined && s === (p === 'Mo' ? 1 : 5)) o.add(ex) // Moon in Taurus, Mercury in Virgo
      return [...o].sort((a, b) => a - b)
    },
  }
}

function touched(lo: number, hi: number, a: Arc): boolean {
  switch (a.kind) {
    case 'direct':
      return lo < a.u1 && hi > a.u0
    case 'retro':
      return lo <= a.u0 && hi > a.u1
    case 'closed':
      return lo <= a.hi && hi > a.lo
  }
}

/** The touched cells [lo, hi) of a partition along the unwrapped line. */
function touchedCells(p: Partition, a: Arc): [number, number][] {
  const out: [number, number][] = []
  if (p.kind === 'uniform') {
    const w = p.num / p.den
    const g0 = Math.floor(a.lo / w) - 1
    const g1 = Math.floor(a.hi / w) + 1
    for (let g = g0; g <= g1; g++) {
      const lo = (g * p.num) / p.den
      const hi = ((g + 1) * p.num) / p.den
      if (touched(lo, hi, a)) out.push([lo, hi])
    }
    return out
  }
  const s0 = Math.floor(a.lo / 30) - 1
  const s1 = Math.floor(a.hi / 30) + 1
  for (let S = s0; S <= s1; S++) {
    const offs = p.offsets(mod(S, 12))
    for (let k = 0; k < offs.length; k++) {
      const lo = 30 * S + (offs[k] as number)
      const hi = k + 1 < offs.length ? 30 * S + (offs[k + 1] as number) : 30 * (S + 1)
      if (touched(lo, hi, a)) out.push([lo, hi])
    }
  }
  return out
}

/** UT-7.1(b): the distinct values (as strings) of the touched cells, each evaluated at its midpoint. */
function walk(p: Partition, a: Arc, val: (x: number) => string): Set<string> {
  const values = new Set<string>()
  for (const [lo, hi] of touchedCells(p, a)) values.add(val(norm((lo + hi) / 2)))
  return values
}

function walkFlags(p: Partition, a: Arc, val: (x: number) => string): boolean {
  return walk(p, a, val).size > 1
}

/** UT-7.2 vimśopaka walk, cells: every sign split at every part boundary of every varga in `keys` (configured methods). */
function unionPartition(keys: Iterable<VargaKey>, settings: CalcSettings): Partition {
  return unionOf([...keys].map((K) => vargaPartition(K, settings)))
}

/** The common refinement of sign-aligned partitions: each sign split at every part start of every one of them. */
function unionOf(parts: readonly Partition[]): Partition {
  if (parts.some((p) => p.kind !== 'sign')) throw internal('a union of partitions that are not sign-aligned')
  const memo = new Map<number, readonly number[]>()
  return {
    kind: 'sign',
    offsets: (sign) => {
      let o = memo.get(sign)
      if (o === undefined) {
        const all = new Set<number>()
        for (const p of parts) if (p.kind === 'sign') for (const x of p.offsets(sign)) all.add(x)
        o = [...all].sort((a, b) => a - b)
        memo.set(sign, o)
      }
      return o
    },
  }
}

/**
 * UT-7.2 vimśopaka walk, pieces: the instants in (U0, U1) at which graha G's D1 sign changes. The Moon: its `moonSigns`
 * starts. Another graha: on each piece of its arc between stations λ is monotonic, and it reaches each sign start it
 * crosses once, found by bisection (the station bisection's halvings; the new sign holds from that instant).
 */
function signChangesOf(f: WindowFacts, G: SevenPlanetId): JdUt[] {
  if (G === 'Mo') return f.moonSigns.slice(1).map((m) => m.start)
  const a = f.arcs[G]
  const lon = (t: JdUt): number => siderealPosition(t, G, f.settings, f.geo).lon
  const ends = [f.U0, ...a.stations, f.U1]
  const out: JdUt[] = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const ta = ends[i] as number
    const tb = ends[i + 1] as number
    const la = lon(ta)
    const u = (t: JdUt): number => la + wrap180(lon(t) - la)
    const ub = u(tb)
    const up = ub > la
    const [lo, hi] = up ? [la, ub] : [ub, la]
    for (let g = Math.floor(lo / 30) + 1; 30 * g < hi; g++) {
      const B = 30 * g
      let x = ta
      let y = tb
      for (let k = 0; k < STATION_HALVINGS; k++) {
        const m = (x + y) / 2
        if (up ? u(m) >= B : u(m) < B) y = m
        else x = m
      }
      out.push((x + y) / 2)
    }
  }
  return out
}

/**
 * UT-7.2 vimśopaka walk, a piece: a sub-interval [ta, tb) of the window between two cuts, with the seven grahas'
 * longitudes `lons` and D1 signs `d1` at its midpoint (whatever the cuts hold constant holds on the whole piece), and
 * the arcs over it computed so far.
 */
interface D1Piece {
  ta: JdUt
  tb: JdUt
  lons: Record<SevenPlanetId, number>
  d1: Record<SevenPlanetId, number>
  arcs: Map<PlanetId, Arc>
}

/** The pieces of [U0, U1) between the instants of `cuts` that lie inside it (UT-7.2 vimśopaka walk). */
function piecesOf(f: WindowFacts, cuts: readonly JdUt[]): D1Piece[] {
  const inner = [...new Set(cuts)].filter((t) => f.U0 < t && t < f.U1).sort((a, b) => a - b)
  const ends = [f.U0, ...inner, f.U1]
  const out: D1Piece[] = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const ta = ends[i] as number
    const tb = ends[i + 1] as number
    const lons = {} as Record<SevenPlanetId, number>
    const d1 = {} as Record<SevenPlanetId, number>
    for (const G of SEVEN_PLANET_IDS) {
      lons[G] = siderealPosition((ta + tb) / 2, G, f.settings, f.geo).lon
      d1[G] = splitLongitude(lons[G]).sign
    }
    out.push({ ta, tb, lons, d1, arcs: new Map() })
  }
  return out
}

/** UT-7.1(a) arc of body P over a piece (`arcOver`), computed once per piece. */
function pieceArc(f: WindowFacts, piece: D1Piece, P: PlanetId): Arc {
  let a = piece.arcs.get(P)
  if (a === undefined) {
    a = arcOver(f, P, piece.ta, piece.tb)
    piece.arcs.set(P, a)
  }
  return a
}

/** UT-7.1(a) arc of body P over [ta, tb] ⊆ [U0, U1]: λ at the two ends and the window's stations inside. */
function arcOver(f: WindowFacts, P: PlanetId, ta: JdUt, tb: JdUt): Arc {
  const a = f.arcs[P]
  if (ta === f.U0 && tb === f.U1) return a
  const lon = (t: JdUt): number => siderealPosition(t, P, f.settings, f.geo).lon
  const l0 = lon(ta)
  const ln = lon(tb)
  const u = (x: number): number => l0 + wrap180(x - l0)
  const u0 = l0
  const u1 = u(ln)
  const stations = a.stations.filter((st) => ta < st && st < tb)
  if (stations.length === 0 && u1 > u0) return { kind: 'direct', u0, u1, lo: u0, hi: u1, stations, startLon: l0, endLon: ln }
  if (stations.length === 0 && u1 < u0) return { kind: 'retro', u0, u1, lo: u1, hi: u0, stations, startLon: l0, endLon: ln }
  let lo = Math.min(u0, u1)
  let hi = Math.max(u0, u1)
  for (const st of stations) {
    const x = u(lon(st))
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  return { kind: 'closed', u0, u1, lo, hi, stations, startLon: l0, endLon: ln }
}

// ---------------------------------------------------------------------------------------------------
// The facts of one window
// ---------------------------------------------------------------------------------------------------

/** Everything UT-5–UT-8 read about one window. */
export interface WindowFacts {
  settings: CalcSettings
  geo: GeoPosition
  date: CivilDate
  U0: JdUt
  U1: JdUt
  samples: Sample[]
  arcs: Record<ArcBody, Arc>
  /** UT-7.1(a) latitude range [least, greatest] of each graha (UT-8 `latLo`, `latHi`). */
  latRange: Record<PlanetId, [number, number]>
  moonSigns: UnknownTimeAlternative<SignIndex>[]
  moonNakshatras: UnknownTimeAlternative<number>[]
  /**
   * UT-6.4: on a candidate span's facts, the chart's keys. The span keeps only keys the chart lists, so a family of
   * which the chart lists no key is not read on the span (`lists`). Undefined on the chart's own window.
   */
  within?: ReadonlySet<string>
}

/** UT-6.4: whether a key of `f` matching `re` can be kept (always on the chart's own window; see `within`). */
function lists(f: WindowFacts, re: RegExp): boolean {
  if (f.within === undefined) return true
  for (const k of f.within) if (re.test(k)) return true
  return false
}

/**
 * UT-7.1(a) latitude range of graha p: β at the samples and, in each step where the latitude speed has opposite nonzero
 * signs at its two ends, β at the turn bisected as a station is. The nodes: 0 and 0 (astro-core §2.7).
 */
function latRangeOf(samples: readonly Sample[], p: PlanetId, lat: (t: JdUt) => { lat: number; speedLat: number }): [number, number] {
  if (p === 'Ra' || p === 'Ke') return [0, 0]
  let lo = Infinity
  let hi = -Infinity
  const see = (b: number): void => {
    lo = Math.min(lo, b)
    hi = Math.max(hi, b)
  }
  for (let j = 0; j < samples.length; j++) {
    const s = samples[j] as Sample
    see(s.bodies[p].lat)
    const next = samples[j + 1]
    if (next === undefined) continue
    const v0 = s.bodies[p].speedLat
    const v1 = next.bodies[p].speedLat
    if (v0 === 0 || v1 === 0 || sign0(v0) === sign0(v1)) continue
    let a = s.t
    let b = next.t
    for (let k = 0; k < STATION_HALVINGS; k++) {
      const m = (a + b) / 2
      if (sign0(lat(m).speedLat) === sign0(v0)) a = m
      else b = m
    }
    see(lat((a + b) / 2).lat)
  }
  return [lo, hi]
}

/** UT-5 and UT-7.1(a) for a window. */
export function windowFacts(settings: CalcSettings, geo: GeoPosition, date: CivilDate, U0: JdUt, U1: JdUt): WindowFacts {
  const ts: JdUt[] = []
  for (let j = 0; j <= ARC_STEPS; j++) ts.push(j === ARC_STEPS ? U1 : U0 + (j * (U1 - U0)) / ARC_STEPS)
  const samples: Sample[] = ts.map((t) => ({ t, bodies: bodyPositions(t, geo, settings) }))
  const arcs = {} as Record<ArcBody, Arc>
  for (const p of PLANET_IDS) {
    const lons = samples.map((s) => s.bodies[p].lon)
    const speeds = samples.map((s) => s.bodies[p].speedLon)
    arcs[p] = arcOf(ts, lons, speeds, { lon: (t) => siderealPosition(t, p, settings, geo).lon, speed: (t) => siderealPosition(t, p, settings, geo).speedLon })
  }
  for (const x of SUN_UPAGRAHAS) {
    const lons = samples.map((s) => sunUpagrahaLon(x, s.bodies.Su.lon))
    const speeds = samples.map((s) => SUN_UPAGRAHA_SLOPE[x] * s.bodies.Su.speedLon)
    arcs[x] = arcOf(ts, lons, speeds, null) // the Sun never stations
  }
  const latRange = {} as Record<PlanetId, [number, number]>
  for (const p of PLANET_IDS) latRange[p] = latRangeOf(samples, p, (t) => siderealPosition(t, p, settings, geo))
  const moon = moonFunction(settings, geo)
  return {
    settings,
    geo,
    date,
    U0,
    U1,
    samples,
    arcs,
    latRange,
    moonSigns: moonSegments(moon, 'sign', U0, U1),
    moonNakshatras: moonSegments(moon, 'nakshatra', U0, U1),
  }
}

/** UT-5 `moonPadas` of a window (not part of `WindowFacts`: no key reads it, and a candidate span's facts need none). */
function moonPadasOf(f: WindowFacts): UnknownTimeAlternative<number>[] {
  return moonSegments(moonFunction(f.settings, f.geo), 'pada', f.U0, f.U1)
}

/** UT-8 report of an arc, with the graha's latitude range. */
function reportArc(a: Arc, lat: readonly [number, number]): GrahaArc {
  const lo = norm(a.lo)
  return { startLon: a.startLon, endLon: a.endLon, lo, hi: lo + (a.hi - a.lo), stations: [...a.stations], latLo: lat[0], latHi: lat[1] }
}

/**
 * UT-8 `vargaDegArcs[K][P]`: the range of `vargaDeg` (vargas §1.4) over arc `a`. In one cell of K's partition (UT-7.1(b))
 * vargaDeg grows with the longitude from 0 to 30 (equal parts d·N − 30p, D30 proportional); over m cells the range is
 * [vd(lo), 30) ∪ [0, 30) … ∪ [0, vd(hi)], written unwrapped (hi = 30(m − 1) + vd(hi)), and {0, 30} when that spans
 * 30 or more. The arc's extremes include its stations (UT-7.1(a)); an upper end excluded at a cell's end (a direct
 * arc's U1) gives vd = 30.
 */
function vargaDegArc(a: Arc, K: VargaKey, S: CalcSettings): VargaDegArc {
  const cells = touchedCells(vargaPartition(K, S), a)
  const last = cells[cells.length - 1]
  if (last === undefined) throw internal(`the arc touches no ${K} part`)
  const vd = (x: number): number => {
    const v = vargaPosition(norm(x), K, S).vargaDeg
    if (v === undefined) throw internal(`${K} position has no vargaDeg`)
    return v
  }
  const lo = vd(a.lo)
  const hi = 30 * (cells.length - 1) + (a.hi === last[1] ? 30 : vd(a.hi))
  return hi - lo >= 30 ? { lo: 0, hi: 30 } : { lo, hi }
}

/** UT-8 `vargaDegArcs` of a window for the vargas `keys`, every graha. */
export function vargaDegArcsOf(f: WindowFacts, keys: readonly VargaKey[]): Partial<Record<VargaKey, Record<PlanetId, VargaDegArc>>> {
  const out: Partial<Record<VargaKey, Record<PlanetId, VargaDegArc>>> = {}
  for (const K of keys) {
    const r = {} as Record<PlanetId, VargaDegArc>
    for (const p of PLANET_IDS) r[p] = vargaDegArc(f.arcs[p], K, f.settings)
    out[K] = r
  }
  return out
}

/** UT-8.1: the half-step of the central difference whose sign is the ayanāṃśa's rate's (astro-core §2.2.1 (3)). */
const AYANAMSA_RATE_HALF_STEP_DAYS = 2 ** -10

/**
 * UT-8.1 `ayanamsaRange` (C149): the least and the greatest of the displayed ayanāṃśa `A(t)` (`displayDeg`) over
 * [U0, U1], read at the UT-7.1(a) samples and, in each step whose ends' rates have opposite nonzero signs, at the turn
 * bisected as a station is (40 halvings, keeping the bracket end with the sign of `t_j`'s rate). The rate's sign is
 * that of `A(b) − A(a)`, a = max(t − h, jdUtMin), b = min(t + h, jdUtMax).
 */
export function ayanamsaRangeOf(settings: CalcSettings, U0: JdUt, U1: JdUt): AyanamsaRange {
  const A = (t: JdUt): number => ayanamsaValue(t, settings).displayDeg
  const { jdUtMin, jdUtMax } = ephemerisRange()
  const rate = (t: JdUt): number => sign0(A(Math.min(t + AYANAMSA_RATE_HALF_STEP_DAYS, jdUtMax)) - A(Math.max(t - AYANAMSA_RATE_HALF_STEP_DAYS, jdUtMin)))
  const ts: JdUt[] = []
  for (let j = 0; j <= ARC_STEPS; j++) ts.push(j === ARC_STEPS ? U1 : U0 + (j * (U1 - U0)) / ARC_STEPS)
  const reads = ts.map(A)
  const signs = ts.map(rate)
  for (let j = 0; j < ARC_STEPS; j++) {
    const s0 = signs[j] as number
    const s1 = signs[j + 1] as number
    if (s0 === 0 || s1 === 0 || s0 === s1) continue
    let a = ts[j] as JdUt
    let b = ts[j + 1] as JdUt
    for (let k = 0; k < STATION_HALVINGS; k++) {
      const m = (a + b) / 2
      if (rate(m) === s0) a = m
      else b = m
    }
    reads.push(A((a + b) / 2))
  }
  return { lo: Math.min(...reads), hi: Math.max(...reads) }
}

// ---------------------------------------------------------------------------------------------------
// UT-7.2 keys
// ---------------------------------------------------------------------------------------------------

const TIME_UPAGRAHAS = ['gulika', 'mandi', 'kaala', 'mrityu', 'ardhaprahara', 'yamaghantaka'] as const
const GRAHAS: ReadonlySet<string> = new Set(PLANET_IDS)
const SEVEN: ReadonlySet<string> = new Set(SEVEN_PLANET_IDS)
const SUN_UPA: ReadonlySet<string> = new Set(SUN_UPAGRAHAS)

function isSeven(p: string): p is SevenPlanetId {
  return SEVEN.has(p)
}

/** UT-7.2 "Always flagged" keys whose fields exist in the chart. */
function alwaysKeys(chart: BaseChart): string[] {
  // `arudhas`, `ashtakavarga` and `argala` are listed with their facts' keys (the state walk, UT-7.1(d))
  const k: string[] = ['lagna', 'houses', 'specialLagnas', 'strength']
  const d = chart.dashas as unknown as Record<string, unknown>
  for (const s of ['vimshottari', 'yogini', 'ashtottari', 'chara']) if (d[s] !== undefined) k.push(`dashas.${s}`)
  for (const [K, c] of Object.entries(chart.vargas.charts)) {
    if (c === undefined) continue
    for (const X of Object.keys(c.positions)) {
      if (GRAHAS.has(X) || SUN_UPA.has(X)) continue
      k.push(`vargas.${K}.${X}`)
      // the varga sign alone and whether it is the D1 sign (K ≠ D1): the Lagna and the special lagnas cross every sign
      // within the day (the time-based upagrahas take one value per day or night portion: timeUpagrahaKeys)
      if (K !== 'D1' && !TIME_UPAGRAHA_POINTS.has(X)) k.push(`vargas.${K}.${X}.sign`, `vargas.${K}.${X}.sameAsD1`)
    }
  }
  for (const [K, v] of Object.entries(chart.vargas.vargottama)) {
    if (v === undefined) continue
    for (const X of Object.keys(v)) if (!GRAHAS.has(X) && !SUN_UPA.has(X)) k.push(`vargas.vargottama.${K}.${X}`)
  }
  for (const X of Object.keys(chart.vargas.shashtiamsa)) {
    if (GRAHAS.has(X) || SUN_UPA.has(X)) continue
    // the nature alone too (ruling W14): the record's point here, the Lagna, crosses benefic and malefic parts
    k.push(`vargas.shashtiamsa.${X}`, `vargas.shashtiamsa.${X}.nature`)
  }
  const opt = chart as unknown as Record<string, unknown>
  for (const f of ['functional', 'yogas', 'kuja', 'points']) if (opt[f] !== undefined) k.push(f)
  // points §6: the Lagna's puṣkara navāṃśa moves with the Lagna (the nine grahas' keys are conditional)
  if (opt['points'] !== undefined) k.push('points.pushkara.As')
  // vargas §8 bphsWithArudha counts kendra lords from the Arudha Lagna, which the Lagna moves
  if (chart.settings.vargas.amsa.goodVarga === 'bphsWithArudha') {
    k.push('vargas.amsaGroups')
    for (const [scheme, r] of Object.entries(chart.vargas.amsaGroups)) for (const P of Object.keys(r)) k.push(`vargas.amsaGroups.${scheme}.${P}`)
  }
  return k
}

/** The grahas with a combustion orb setting of their own (astro-core §7.2; Saturn's is `saturnOrb`, one for both columns). */
const ORB_PLANETS = ['Mo', 'Ma', 'Me', 'Ju', 'Ve'] as const

/**
 * UT-7.2 test (c) `dignity.combustion.<P>.orb`: flagged iff `useRetrogradeOrbs` is on, P's direct and retrograde orbs
 * differ, and P's arc holds a station (`hasStation`).
 */
export function combustionOrbKeys(S: CalcSettings, hasStation: (p: PlanetId) => boolean): string[] {
  const cs = S.core.combustion
  if (!cs.useRetrogradeOrbs) return []
  return ORB_PLANETS.filter((p) => cs.orbs[p].direct !== cs.orbs[p].retrograde && hasStation(p)).map((p) => `dignity.combustion.${p}.orb`)
}

/** Discrete fields of a combustion record (UT-7.2 dignity test (c)). */
function combustionKey(c: { combust: boolean; orbDeg: number | null; measure: string; fellBackToLongitude: boolean }): string {
  return JSON.stringify([c.combust, c.orbDeg, c.measure, c.fellBackToLongitude])
}

/** The grahas that can be combust (astro-core §7.2: the Sun, Rahu and Ketu never are; their records are constant). */
const COMBUST_PLANETS = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
type CombustPlanet = (typeof COMBUST_PLANETS)[number]

/** UT-7.2 test (c): one combustion point of a graha, an instant and the graha's `combust` there. */
interface CombustPoint {
  t: JdUt
  combust: boolean
}

/**
 * UT-7.2 test (c), the longitude measure: P's combustion points in time order. The samples t_0 … t_24 (`atSamples`,
 * their records) and, inside each sample step, the zero of P's signed elongation e = wrap180(λP − λSu) where e has
 * opposite nonzero signs at the two samples with |e| < 90° at both (rule A, a conjunction: |e| = 0, so P is combust
 * iff its orb there is above 0), and the zero of its rate r = vP − vSu where r has opposite nonzero signs at the two
 * samples (rule B, a greatest elongation: P's flag read there), each bisected as a station is. Under topocentric
 * settings rule B reads Mercury's and Venus's r on the state walk's STATE_SUBSTEPS sub-steps of the step (SCOPE C68): a
 * zero in each sub-step whose ends give r opposite nonzero signs, and an inner end where r = 0 (the others' r never
 * turns). Between two consecutive points e and r keep their signs, so |e| is monotonic and, with one orb, `combust`
 * changes at most once (geocentric).
 */
export function combustPoints(f: WindowFacts, p: CombustPlanet, atSamples: readonly Record<PlanetId, Omit<CombustionInfo, 'orbs'>>[]): CombustPoint[] {
  const at = (t: JdUt): Omit<CombustionInfo, 'orbs'> => combustion(t, f.geo, bodyPositions(t, f.geo, f.settings), f.settings, [])[p]
  const er = (t: JdUt): { e: number; r: number } => {
    const body = siderealPosition(t, p, f.settings, f.geo)
    const sun = siderealPosition(t, 'Su', f.settings, f.geo)
    return { e: wrap180(body.lon - sun.lon), r: body.speedLon - sun.speedLon }
  }
  /** The zero of g in (x, y) where g(x) has the sign s0 and g(y) the other: STATION_HALVINGS, the final midpoint. */
  const zero = (x: JdUt, y: JdUt, g: (t: JdUt) => number, s0: number): JdUt => {
    for (let k = 0; k < STATION_HALVINGS; k++) {
      const m = (x + y) / 2
      if (sign0(g(m)) === s0) x = m
      else y = m
    }
    return (x + y) / 2
  }
  const out: CombustPoint[] = []
  for (let j = 0; j < f.samples.length; j++) {
    const s = f.samples[j] as Sample
    const c = atSamples[j]
    if (c === undefined) throw internal('no combustion record for a sample')
    out.push({ t: s.t, combust: c[p].combust })
    const next = f.samples[j + 1]
    if (next === undefined) continue
    const e0 = wrap180(s.bodies[p].lon - s.bodies.Su.lon)
    const e1 = wrap180(next.bodies[p].lon - next.bodies.Su.lon)
    const r0 = s.bodies[p].speedLon - s.bodies.Su.speedLon
    const r1 = next.bodies[p].speedLon - next.bodies.Su.speedLon
    const inner: CombustPoint[] = []
    if (e0 !== 0 && e1 !== 0 && sign0(e0) !== sign0(e1) && Math.abs(e0) < 90 && Math.abs(e1) < 90) {
      const t = zero(s.t, next.t, (m) => er(m).e, sign0(e0))
      inner.push({ t, combust: (at(t).orbDeg ?? 0) > 0 })
    }
    const ends = [s.t]
    if (f.settings.core.positions.topocentric && (p === 'Me' || p === 'Ve')) for (let k = 1; k < STATE_SUBSTEPS; k++) ends.push(s.t + ((next.t - s.t) * k) / STATE_SUBSTEPS)
    ends.push(next.t)
    const rs = ends.map((t, k) => (k === 0 ? r0 : k === ends.length - 1 ? r1 : er(t).r))
    for (let k = 0; k + 1 < ends.length; k++) {
      const a = ends[k] as number
      const ra = rs[k] as number
      const rb = rs[k + 1] as number
      if (k > 0 && ra === 0) inner.push({ t: a, combust: at(a).combust })
      if (ra !== 0 && rb !== 0 && sign0(ra) !== sign0(rb)) {
        const t = zero(a, ends[k + 1] as number, (m) => er(m).r, sign0(ra))
        inner.push({ t, combust: at(t).combust })
      }
    }
    out.push(...inner.sort((a, b) => a.t - b.t))
  }
  return out
}

/**
 * UT-7.2 test (c), the longitude measure: P's stations (UT-7.1(a) `ST`) as combustion points, two readings each: P's
 * `combust` there with P's retrograde flag set false and true, so with its direct and its retrograde orb (astro-core
 * §7.2). They are the flag's values on the station's two sides: |e| is continuous, and the orb turns only there.
 */
function stationPoints(f: WindowFacts, p: CombustPlanet): CombustPoint[] {
  return f.arcs[p].stations.flatMap((t) => {
    const bodies = bodyPositions(t, f.geo, f.settings)
    return [false, true].map((retrograde) => ({ t, combust: combustion(t, f.geo, { ...bodies, [p]: { ...bodies[p], retrograde } }, f.settings, [])[p].combust }))
  })
}

/**
 * UT-7.2 `dignity.combustion.<P>` (P's combustion record without its orb: `combust`, `measure`,
 * `fellBackToLongitude`), for P of COMBUST_PLANETS: flagged iff the measure is kalāṃśa (the distance moves with the
 * hour angle), or P's `combust` differs between two of P's combustion points (`pointsOf`, read only under the
 * longitude measure: `combustPoints` and `stationPoints`). Exact under the longitude measure with geocentric settings
 * (test (c)).
 */
function combustionFlagKeys(S: CalcSettings, pointsOf: (p: CombustPlanet) => readonly CombustPoint[]): string[] {
  if (S.core.combustion.measure === 'kalamsha') return COMBUST_PLANETS.map((p) => `dignity.combustion.${p}`)
  return COMBUST_PLANETS.filter((p) => new Set(pointsOf(p).map((c) => c.combust)).size > 1).map((p) => `dignity.combustion.${p}`)
}

/** UT-7.2 test (d): a pair of star-planets and its separation `|δ|`, `δ = wrap180(λa − λb)`, over the window. */
interface YuddhaPair {
  a: StarPlanetId
  b: StarPlanetId
  /** λa passes λb: `δ` has opposite nonzero signs at two consecutive points of E where `|δ| < 90°` at both. */
  meets: boolean
  /** The least separation (0 when the pair meets) and the greatest, over E. */
  min: number
  max: number
}

/**
 * UT-7.2 test (d): the separation range of pair (a, b) over the window, read at the points E in time order: the samples
 * t_0 … t_24 and, in each step whose ends have opposite nonzero signs of the relative speed `ρ = va − vb`, the zero of
 * ρ (the separation's turn), bisected as a station is. Between two consecutive points ρ keeps its sign, so δ is
 * monotonic there; a sign change of δ with |δ| < 90° at both points is a meeting (near ±180° it is the jump of wrap180).
 */
function yuddhaPairRange(f: WindowFacts, a: StarPlanetId, b: StarPlanetId): YuddhaPair {
  const at = (t: JdUt): { d: number; r: number } => {
    const A = siderealPosition(t, a, f.settings, f.geo)
    const B = siderealPosition(t, b, f.settings, f.geo)
    return { d: wrap180(A.lon - B.lon), r: A.speedLon - B.speedLon }
  }
  const ds: number[] = []
  for (let j = 0; j < f.samples.length; j++) {
    const s = f.samples[j] as Sample
    const r0 = s.bodies[a].speedLon - s.bodies[b].speedLon
    ds.push(wrap180(s.bodies[a].lon - s.bodies[b].lon))
    const next = f.samples[j + 1]
    if (next === undefined) continue
    const r1 = next.bodies[a].speedLon - next.bodies[b].speedLon
    if (r0 === 0 || r1 === 0 || sign0(r0) === sign0(r1)) continue
    let x = s.t
    let y = next.t
    for (let k = 0; k < STATION_HALVINGS; k++) {
      const m = (x + y) / 2
      if (sign0(at(m).r) === sign0(r0)) x = m
      else y = m
    }
    ds.push(at((x + y) / 2).d)
  }
  let meets = false
  for (let i = 0; i + 1 < ds.length; i++) {
    const d0 = ds[i] as number
    const d1 = ds[i + 1] as number
    if (Math.abs(d0) < 90 && Math.abs(d1) < 90 && sign0(d0) * sign0(d1) < 0) meets = true
  }
  const abs = ds.map(Math.abs)
  return { a, b, meets, min: meets ? 0 : Math.min(...abs), max: Math.max(...abs) }
}

/**
 * UT-7.2 test (d) per pair: the eligible pairs of graha yuddha (jaimini-misc §12; STAR order) whose minimum separation
 * in the window (`yuddhaPairRange`) is below `core.grahaYuddha.maxSeparationDeg`.
 */
function yuddhaPairs(f: WindowFacts): YuddhaPair[] {
  const maxSep = f.settings.core.grahaYuddha.maxSeparationDeg
  const out: YuddhaPair[] = []
  for (let i = 0; i < STAR_PLANET_IDS.length; i++) {
    for (let j = i + 1; j < STAR_PLANET_IDS.length; j++) {
      const r = yuddhaPairRange(f, STAR_PLANET_IDS[i] as StarPlanetId, STAR_PLANET_IDS[j] as StarPlanetId)
      if (r.min < maxSep) out.push(r)
    }
  }
  return out
}

/**
 * UT-7.2 test (d) per pair, closeness guard: twice the surveyed maxima of |dβ/dt| (°/d; 1800–2399 every 0.5 d) and of
 * |dm/dt| (magnitudes per day; 1900–2100 every 0.125 d) of each star-planet (pyswisseph 2.10.03, geocentric).
 */
const YUDDHA_LAT_RATE: Readonly<Record<StarPlanetId, number>> = { Ma: 0.17, Me: 0.7, Ju: 0.015, Ve: 0.53, Sa: 0.017 }
const YUDDHA_MAG_RATE: Readonly<Record<StarPlanetId, number>> = { Ma: 0.071, Me: 2.7, Ju: 0.017, Ve: 0.81, Sa: 0.083 }

/**
 * UT-7.2 `dignity.yuddha.<P>` (test (d) per pair): the members of every pair test (d) flags whose record can change.
 * A pair inside the orb all window (its greatest separation over E below the orb; not meeting, or meeting under a
 * chain that reads no longitude) is flagged iff its outcome (astro-core §7.4.5 record without the continuous fields)
 * differs between two samples t_0 … t_24, or some sample is close (a latitude or magnitude step evaluated within its
 * rate bound × step of a tie; the brightness step reached unread; a samāgama), or `excludeCombust` is on and a
 * member's `dignity.combustion.<P>` is flagged (`flagKeys`: the record then reads the members' combust flags, which
 * can change and return inside one sample step, test (c)). The record holds no orb: the orb reaches it only through
 * the combust flags. Any other pair (entering or leaving the orb, or meeting under a longitude rule) is flagged
 * (conservative).
 */
function yuddhaKeys(f: WindowFacts, wars: readonly YuddhaPair[], combustAt: () => readonly Record<PlanetId, Omit<CombustionInfo, 'orbs'>>[], flagKeys: readonly string[]): string[] {
  const gy = f.settings.core.grahaYuddha
  const h = (f.U1 - f.U0) / ARC_STEPS
  // a chain with a longitude step reads the sign of δ, which turns where the pair meets (astro-core §7.4.4)
  const longitudeChain = YUDDHA_CHAINS[gy.victorRule].some((step) => step === 'lesserLongitude' || step === 'higherLongitude')
  const out = new Set<string>()
  for (const { a, b, meets, max } of wars) {
    const inside = max < gy.maxSeparationDeg && !(meets && longitudeChain)
    const flagMoves = gy.excludeCombust && (flagKeys.includes(`dignity.combustion.${a}`) || flagKeys.includes(`dignity.combustion.${b}`))
    if (!inside || flagMoves || yuddhaOutcomeMoves(f, a, b, combustAt(), h)) out.add(`dignity.yuddha.${a}`).add(`dignity.yuddha.${b}`)
  }
  return [...out]
}

/** UT-7.2 test (d), a pair inside the orb all window: its outcome differs between two samples, or a sample is close. */
function yuddhaOutcomeMoves(f: WindowFacts, a: StarPlanetId, b: StarPlanetId, combust: readonly Record<PlanetId, Omit<CombustionInfo, 'orbs'>>[], h: number): boolean {
  const gy = f.settings.core.grahaYuddha
  const latBound = (YUDDHA_LAT_RATE[a] + YUDDHA_LAT_RATE[b]) * h
  const magBound = (YUDDHA_MAG_RATE[a] + YUDDHA_MAG_RATE[b]) * h
  const readsMagnitudes = gy.victorRule === 'brightness'
  const chain = YUDDHA_CHAINS[gy.victorRule]
  const outcomes = new Set<string>()
  for (const [j, s] of f.samples.entries()) {
    const c = combust[j]
    if (c === undefined) throw internal('no combustion record for a sample')
    const A = s.bodies[a]
    const B = s.bodies[b]
    const magA = readsMagnitudes ? apparentMagnitude(s.t, a) : null
    const magB = readsMagnitudes ? apparentMagnitude(s.t, b) : null
    // the single detector (astro-core §7.4) on the sample's five star-planets; only this pair's record is read
    const bodies = {} as Record<StarPlanetId, YuddhaBody>
    const flags = {} as Record<StarPlanetId, boolean>
    for (const p of STAR_PLANET_IDS) {
      bodies[p] = { lon: s.bodies[p].lon, lat: s.bodies[p].lat }
      flags[p] = c[p].combust
    }
    const magnitudes: Partial<Record<StarPlanetId, number>> | null = magA === null || magB === null ? null : { [a]: magA, [b]: magB }
    const r = grahaYuddha({ bodies, combust: flags, magnitudes }, gy)
    const war = r.yuddha.find((w) => w.a === a && w.b === b)
    const ex = r.excluded.find((e) => e.a === a && e.b === b)
    if (war !== undefined) {
      outcomes.add(JSON.stringify(['war', war.winner, war.loser, war.rule]))
      if (war.rule === 'venusAlwaysWins') continue
      // the steps of the chain up to the deciding one: each within its bound of a tie makes the sample close
      for (const step of chain) {
        if (step === 'northernLatitude' && Math.abs(A.lat - B.lat) <= latBound) return true
        if (step === 'brightness' && (!readsMagnitudes || Math.abs((magA as number) - (magB as number)) <= magBound)) return true
        if (step === war.rule) break
      }
    } else if (ex !== undefined) {
      if (ex.reason === 'samagama') return true
      outcomes.add(JSON.stringify(['excluded', ex.reason, ex.combustA, ex.combustB]))
    } else throw internal(`the pair ${a}-${b} is inside the orb but has no record`)
  }
  return outcomes.size > 1
}

/**
 * The D1 signs graha g can hold in the window: the working chart's when `bodies.<g>.sign` is not flagged; otherwise the
 * Moon's `moonSigns` values, and for another graha the signs its arc touches (UT-7.1(b) walk over signs).
 */
function windowSigns(f: WindowFacts, chart: BaseChart, g: PlanetId, flagged: boolean): number[] {
  if (!flagged) return [chart.bodies[g].sign]
  if (g === 'Mo') return [...new Set(f.moonSigns.map((m) => m.value))]
  const a = f.arcs[g] as Arc | undefined
  if (a === undefined) throw internal(`no arc for ${g}`)
  return [...new Set(touchedCells(SIGNS, a).map(([lo, hi]) => splitLongitude(norm((lo + hi) / 2)).sign))]
}

/**
 * UT-7.2 `avasthas.jagradadi.<P>` (jaimini-misc §11.2): `jagradadiAvastha` at the midpoint of every cell P's arc
 * touches in the walk over P's D1 partition (the signs for the nodes), with the working chart's D1 signs, except that
 * under `panchadha` the lord L ≠ P of the cell's sign takes every sign it can hold (tatkālika reads it). The grahas
 * whose state takes more than one value.
 */
function jagradadiKeys(f: WindowFacts, chart: BaseChart, signFlag: (g: PlanetId) => boolean): PlanetId[] {
  const S = f.settings
  const panchadha = S.jaimini.dignity.relationshipMode !== 'naisargika'
  const working = {} as Record<PlanetId, number>
  for (const g of PLANET_IDS) working[g] = chart.bodies[g].sign
  return PLANET_IDS.filter((p) => {
    const a = f.arcs[p] as Arc | undefined
    if (a === undefined) throw internal(`no arc for ${p}`)
    const vals = new Set<string>()
    for (const [lo, hi] of touchedCells(isSeven(p) ? d1PartitionOf(p) : SIGNS, a)) {
      const x = norm((lo + hi) / 2)
      const L = signLord(splitLongitude(x).sign)
      const lordSigns = isSeven(p) && panchadha && L !== p ? windowSigns(f, chart, L, signFlag(L)) : [working[L]]
      for (const sL of lordSigns) vals.add(jagradadiAvastha(p, x, { ...working, [L]: sL }, S))
    }
    return vals.size > 1
  })
}

/**
 * The Dīptādi `phaladeepika3` cells of graha p (jaimini-misc §11.3.5): every sign cut at p's portion bounds and at
 * every part start of the PD ṣaḍvarga under the pinned default rules, so B and the placement are constant in a cell.
 */
function pd3Partition(p: SevenPlanetId): Partition {
  const vargas = unionPartition(
    PD3_SHADVARGA.map((v) => v.varga),
    PD3_VARGA_SETTINGS,
  )
  if (vargas.kind !== 'sign') throw internal('the PD ṣaḍvarga partition is not sign-aligned')
  const t = PD3_PLACEMENTS[p]
  const portions = [...t.exalt, ...t.mt, ...t.own]
  return {
    kind: 'sign',
    offsets: (s) => {
      const o = new Set<number>(vargas.offsets(s))
      for (const q of portions) if (q.sign === s) for (const b of [q.lo, q.hi]) if (b > 0 && b < 30) o.add(b)
      return [...o].sort((a, b) => a - b)
    },
  }
}

/** One combination of the jaimini-misc §11.3.2 inputs other than P's longitude. */
interface DeeptadiAlternative {
  signs: Record<PlanetId, number>
  natures: Record<SevenPlanetId, NaturalNature>
  combust: boolean
  retro: boolean
  defeated: boolean
}

/** jaimini-misc §11.3.1 state record of p at longitude x under one combination: key, ruleId, restsOnVargaTest. */
function deeptadiStateAt(scheme: 'bphs45' | 'phaladeepika3', p: SevenPlanetId, x: number, k: DeeptadiAlternative, naisargika: boolean): string {
  const s = splitLongitude(x).sign
  const L = signLord(s)
  let rel: CompoundRelation | null = null
  if (L !== p) rel = naisargika ? naturalRelation(p, L) : compoundRelation(naturalRelation(p, L), temporalRelation(s, k.signs[L]))
  const malCo = PLANET_IDS.filter((q) => q !== p && k.signs[q] === s && deeptadiNature(q, k.natures) === 'malefic')
  const inputs: DeeptadiGrahaInputs = { lon: x, rel, malCo, combust: k.combust, retro: k.retro, defeated: k.defeated }
  if (scheme === 'bphs45') {
    const ev = deeptadiBphs45(p, inputs)
    return `${ev.key}|${ev.ruleId}|false`
  }
  const ev = deeptadiPhaladeepika3(p, inputs, k.natures)
  return `${ev.key}|${ev.ruleId}|${String(ev.restsOnVargaTest)}`
}

/**
 * UT-7.2 `avasthas.deeptadi.<P>` (P of Su … Sa) and `avasthas.deeptadi`: P's state at the midpoint of every cell its
 * arc touches (signs under `bphs45`, `pd3Partition` under `phaladeepika3`), under every combination of the values the
 * other §11.3.2 inputs can take in the window (an input whose key in `base` is flagged takes both values, `retro` both
 * where P's arc holds a station; another graha's sign, read by `rel` and `malCo`, every sign it can hold). Flagged iff
 * two evaluations differ.
 */
function deeptadiKeys(f: WindowFacts, chart: BaseChart, base: ReadonlySet<string>): string[] {
  const res = chart.avasthas.deeptadi
  if (res === undefined) return []
  const scheme = res.scheme
  const pd = scheme === 'phaladeepika3'
  const c = deeptadiChartInputs(chart)
  const naisargika = c.relationshipMode === 'naisargika'
  const both = [false, true] as const
  const signsOf = {} as Record<PlanetId, readonly number[]>
  const working = {} as Record<PlanetId, number>
  for (const g of PLANET_IDS) {
    signsOf[g] = windowSigns(f, chart, g, base.has(`bodies.${g}.sign`))
    working[g] = chart.bodies[g].sign
  }
  const natureAlts = (g: 'Mo' | 'Me'): readonly NaturalNature[] => (base.has(`natures.${g}`) ? ['benefic', 'malefic'] : [c.natures[g]])
  const out: string[] = []
  for (const p of SEVEN_PLANET_IDS) {
    const a = f.arcs[p] as Arc | undefined
    if (a === undefined) throw internal(`no arc for ${p}`)
    const cells = touchedCells(pd ? pd3Partition(p) : SIGNS, a)
    const cellSigns = new Set(cells.map(([lo, hi]) => splitLongitude(norm((lo + hi) / 2)).sign))
    const x0 = deeptadiInputs(p, c)
    let combos: DeeptadiAlternative[] = [{ signs: working, natures: { ...c.natures }, combust: x0.combust, retro: x0.retro, defeated: x0.defeated }]
    const expand = <T>(opts: readonly T[], set: (k: DeeptadiAlternative, v: T) => DeeptadiAlternative): void => {
      if (opts.length > 1) combos = combos.flatMap((k) => opts.map((v) => set(k, v)))
    }
    if (base.has(`dignity.combustion.${p}`)) expand(both, (k, v) => ({ ...k, combust: v }))
    // retrograde (speed < 0, astro-core §7.1) turns only at a station of P's arc (UT-7.1(a) ST)
    if (pd && (STAR_PLANET_IDS as readonly PlanetId[]).includes(p) && a.stations.length > 0) expand(both, (k, v) => ({ ...k, retro: v }))
    if (pd && base.has(`dignity.yuddha.${p}`)) expand(both, (k, v) => ({ ...k, defeated: v }))
    expand(natureAlts('Mo'), (k, v) => ({ ...k, natures: { ...k.natures, Mo: v } }))
    expand(natureAlts('Me'), (k, v) => ({ ...k, natures: { ...k.natures, Me: v } }))
    // another graha's sign is read for the lord of a cell's sign (rel, under panchadha) and for a co-tenant (malCo,
    // bphs45 only: Phaladīpikā reads no co-tenant)
    for (const g of PLANET_IDS) {
      const gs = signsOf[g]
      if (g === p || gs.length < 2) continue
      const lord = !naisargika && [...cellSigns].some((s) => signLord(s) === g)
      const coTenant = !pd && gs.some((s) => cellSigns.has(s))
      if (lord || coTenant) expand(gs, (k, v) => ({ ...k, signs: { ...k.signs, [g]: v } }))
    }
    const vals = new Set<string>()
    for (const [lo, hi] of cells) {
      const x = norm((lo + hi) / 2)
      for (const k of combos) vals.add(deeptadiStateAt(scheme, p, x, k, naisargika))
      if (vals.size > 1) break
    }
    if (vals.size > 1) out.push(`avasthas.deeptadi.${p}`)
  }
  if (out.length > 0) out.push('avasthas.deeptadi')
  return out
}

/**
 * The puṣkara partition (points §6): the navāṃśa `partIndex(d, 9)` of every sign, equal parts whatever the D9 method,
 * so the walk reads the same cells `isPushkaraNavamsa` does.
 */
const PUSHKARA_PARTS: Partition = { kind: 'sign', offsets: () => equalOffsets(9) }

/**
 * UT-7.2 `points.pushkara.<P>` for the nine grahas, when `chart.points` exists: a cell walk over PUSHKARA_PARTS on P's
 * arc, `val = isPushkaraNavamsa(x)` (points §6). Exact. (`points.pushkara.As` is always flagged, `alwaysKeys`.)
 */
function pushkaraKeys(f: WindowFacts, chart: BaseChart): string[] {
  if ((chart as unknown as Record<string, unknown>)['points'] === undefined) return []
  return PLANET_IDS.filter((p) => {
    const a = f.arcs[p] as Arc | undefined
    if (a === undefined) throw internal(`no arc for ${p}`)
    return walkFlags(PUSHKARA_PARTS, a, (x) => String(isPushkaraNavamsa(x)))
  }).map((p) => `points.pushkara.${p}`)
}

// ---------------------------------------------------------------------------------------------------
// yogas §4.1: the catalog's facts over the window
// ---------------------------------------------------------------------------------------------------

/** The boundaries B of a partition with lo < B < hi on the unwrapped line. */
function boundariesWithin(p: Partition, lo: number, hi: number): number[] {
  const out: number[] = []
  if (p.kind === 'uniform') {
    for (let g = Math.floor((lo * p.den) / p.num); (g * p.num) / p.den < hi; g++) {
      const B = (g * p.num) / p.den
      if (B > lo) out.push(B)
    }
    return out
  }
  for (let S = Math.floor(lo / 30); 30 * S < hi; S++) {
    for (const off of p.offsets(mod(S, 12))) {
      const B = 30 * S + off
      if (B > lo && B < hi) out.push(B)
    }
  }
  return out
}

/**
 * yogas §4.1: the instants in (U0, U1) at which body P reaches a boundary of `part`. On each piece of its arc between
 * stations λ is monotonic and reaches each boundary it crosses once, found by bisection (the station bisection's
 * halvings; the new cell holds from that instant), as `signChangesOf`.
 */
function crossingsOf(f: WindowFacts, P: PlanetId, part: Partition): JdUt[] {
  const lon = (t: JdUt): number => siderealPosition(t, P, f.settings, f.geo).lon
  const ends = [f.U0, ...f.arcs[P].stations, f.U1]
  const out: JdUt[] = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const ta = ends[i] as number
    const tb = ends[i + 1] as number
    const la = lon(ta)
    const u = (t: JdUt): number => la + wrap180(lon(t) - la)
    const ub = u(tb)
    const up = ub > la
    for (const B of boundariesWithin(part, Math.min(la, ub), Math.max(la, ub))) {
      let x = ta
      let y = tb
      for (let k = 0; k < STATION_HALVINGS; k++) {
        const m = (x + y) / 2
        if (up ? u(m) >= B : u(m) < B) y = m
        else x = m
      }
      out.push((x + y) / 2)
    }
  }
  return out
}

/** yogas §4.1: the cells of a graha's facts, its D1 partition (sign starts and dignity breaks) with its D9 parts. */
function yogaPartitionOf(p: SevenPlanetId, settings: CalcSettings): Partition {
  const d1 = d1PartitionOf(p)
  const d9 = vargaPartition('D9', settings)
  if (d1.kind !== 'sign' || d9.kind !== 'sign') throw internal('the D1 and D9 partitions are per sign')
  return { kind: 'sign', offsets: (s) => [...new Set([...d1.offsets(s), ...d9.offsets(s)])].sort((a, b) => a - b) }
}

/**
 * yogas §4.1: the instants in (U0, U1) at which the Lagna enters a sign, or null when the Lagna is not stable
 * (astro-core §1.4.4 at U0 or U1). Stable, it advances monotonically and by less than 360° between two samples, so
 * `L_j + norm(L(t) − L_j)` is increasing on [t_j, t_{j+1}] and each sign start it reaches is found by bisection.
 */
function lagnaSignCuts(f: WindowFacts): JdUt[] | null {
  if (!lagnaStabilityComputed(f.U0, f.geo.lat) || !lagnaStabilityComputed(f.U1, f.geo.lat)) return null
  const L = (t: JdUt): number => lagnaAndMc(t, f.geo, f.settings).lagna
  const out: JdUt[] = []
  for (let j = 0; j + 1 < f.samples.length; j++) {
    const ta = (f.samples[j] as Sample).t
    const tb = (f.samples[j + 1] as Sample).t
    const la = L(ta)
    const u = (t: JdUt): number => la + norm(L(t) - la)
    const ub = u(tb)
    // a sign start reached exactly at t_{j+1} is cut here (the next step starts on it and does not count it)
    for (let g = Math.floor(la / 30) + 1; 30 * g <= ub; g++) {
      const B = 30 * g
      let x = ta
      let y = tb
      for (let k = 0; k < STATION_HALVINGS; k++) {
        const m = (x + y) / 2
        if (u(m) >= B) y = m
        else x = m
      }
      out.push((x + y) / 2)
    }
  }
  return out
}

/**
 * yogas §4.1, under `measure = 'longitude'`: the instants at which the combust flag of one of `grahas` changes. For
 * each graha P, between two consecutive instants of P's combustion points (UT-7.2 test (c)) and P's stations one orb
 * holds and P's flag changes at most once (geocentric); where it differs at the two ends its change is found by
 * bisection. The stations are cuts too (the orb turns there).
 */
function combustCuts(f: WindowFacts, grahas: readonly CombustPlanet[]): JdUt[] {
  const at = (t: JdUt): Record<PlanetId, Omit<CombustionInfo, 'orbs'>> => combustion(t, f.geo, bodyPositions(t, f.geo, f.settings), f.settings, [])
  const atSamples = f.samples.map((s) => combustion(s.t, f.geo, s.bodies, f.settings, []))
  const out: JdUt[] = grahas.flatMap((p) => f.arcs[p].stations)
  for (const p of grahas) {
    const points = [...combustPoints(f, p, atSamples), ...f.arcs[p].stations.map((t) => ({ t, combust: at(t)[p].combust }))].sort((a, b) => a.t - b.t)
    for (let j = 0; j + 1 < points.length; j++) {
      const c0 = (points[j] as CombustPoint).combust
      if (c0 === (points[j + 1] as CombustPoint).combust) continue
      let x = (points[j] as CombustPoint).t
      let y = (points[j + 1] as CombustPoint).t
      for (let k = 0; k < STATION_HALVINGS; k++) {
        const m = (x + y) / 2
        if (at(m)[p].combust === c0) x = m
        else y = m
      }
      out.push((x + y) / 2)
    }
  }
  return out
}

/** yogas §4.1 steps 2–3 (kālāṃśa): the offset of a flag's reading from a regime change, on each side (0.86 ms). */
const REGIME_SIDE_DAYS = 1e-8
/** yogas §4.1 step 4 (kālāṃśa): the longest step of the slope that finds a turn (8.64 s). */
const TURN_STEP_DAYS = 1e-4

/**
 * yogas §4.1 step 4 (kālāṃśa): the instant in (a, b) at which q turns, or null where its slopes at the two ends have
 * one sign (q turns at most once on [a, b]); bisection on the slope's sign.
 */
function turnOf(q: Fn, a: JdUt, b: JdUt): JdUt | null {
  const h = Math.min(TURN_STEP_DAYS, (b - a) / 2)
  const rising = (t: JdUt): boolean => q(t + h / 2) > q(t - h / 2)
  let x = a + h / 2
  let y = b - h / 2
  const r0 = rising(x)
  if (r0 === rising(y)) return null
  for (let k = 0; k < STATION_HALVINGS; k++) {
    const m = (x + y) / 2
    if (rising(m) === r0) x = m
    else y = m
  }
  return (x + y) / 2
}

/** The instant in (a, b) at which `p` changes, where p(a) ≠ p(b) and p changes once on [a, b]: bisection. */
function changeOf(p: (t: JdUt) => boolean, a: JdUt, b: JdUt): JdUt {
  const p0 = p(a)
  let x = a
  let y = b
  for (let k = 0; k < STATION_HALVINGS; k++) {
    const m = (x + y) / 2
    if (p(m) === p0) x = m
    else y = m
  }
  return (x + y) / 2
}

/** `pts` with the turn of q inserted between each two consecutive points where q turns (yogas §4.1 step 4). */
function withTurns(q: Fn, pts: readonly JdUt[]): JdUt[] {
  const out: JdUt[] = [pts[0] as number]
  for (let i = 0; i + 1 < pts.length; i++) {
    const t = turnOf(q, pts[i] as number, pts[i + 1] as number)
    if (t !== null) out.push(t)
    out.push(pts[i + 1] as number)
  }
  return out
}

/**
 * yogas §4.1 step 1: `pts` (q monotone between consecutive points) with the zero of q inserted wherever q has
 * opposite signs at two consecutive points, so that |q| is monotone between consecutive points of the result.
 */
function withZeros(q: Fn, pts: readonly JdUt[]): JdUt[] {
  const out: JdUt[] = [pts[0] as number]
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i] as number
    const b = pts[i + 1] as number
    const positive = (t: JdUt): boolean => q(t) >= 0
    if (positive(a) !== positive(b)) out.push(changeOf(positive, a, b))
    out.push(b)
  }
  return out
}

/**
 * yogas §4.1, under `measure = 'kalamsha'`: the instants at which the combust flag of a graha P of `grahas` changes.
 * Each flag is read from astro-core §7.2's `combustion`. Step 1: the regime changes, where P or the Sun changes side
 * (hour angle 0° or 180°: oblique ascension or descension) or reaches the edge of the fallback test
 * |tan φ tan δ| ≤ 1 (on each piece where δ is monotone and of one sign, so the test changes at most once), and P's
 * stations (the orb). Step 2: a flag that differs on the two sides of a regime change is cut there. Step 3: between
 * two regime changes the distance is continuous and turns at most once between two consecutive points (the samples
 * and the ends); on each side of a turn a flag changes at most once, found by bisection where it differs at the two
 * ends.
 */
function kalamshaCombustCuts(f: WindowFacts, grahas: readonly CombustPlanet[]): JdUt[] {
  const S = f.settings
  const scratch: ChartWarning[] = []
  const memo = new Map<JdUt, Record<PlanetId, Omit<CombustionInfo, 'orbs'>>>()
  for (const s of f.samples) memo.set(s.t, combustion(s.t, f.geo, s.bodies, S, scratch))
  const at = (t: JdUt): Record<PlanetId, Omit<CombustionInfo, 'orbs'>> => {
    let r = memo.get(t)
    if (r === undefined) {
      r = combustion(t, f.geo, bodyPositions(t, f.geo, S), S, scratch)
      memo.set(t, r)
    }
    return r
  }
  const ts = f.samples.map((s) => s.t)
  const rad = Math.PI / 180
  // step 1: the regime changes of each body
  const regime: JdUt[] = []
  for (const B of ['Su', ...grahas] as const) {
    const H = (t: JdUt): number => norm(lagnaAndMc(t, f.geo, S).armc - equatorialPosition(t, B, S, f.geo).ra)
    const dec: Fn = (t) => equatorialPosition(t, B, S, f.geo).dec
    const defined = (t: JdUt): boolean => Math.abs(Math.tan(f.geo.lat * rad) * Math.tan(dec(t) * rad)) <= 1
    for (let j = 0; j + 1 < ts.length; j++) {
      const ta = ts[j] as number
      const tb = ts[j + 1] as number
      const ha = H(ta)
      const u = (t: JdUt): number => ha + norm(H(t) - ha)
      const ub = u(tb)
      for (let g = Math.floor(ha / 180) + 1; 180 * g <= ub; g++) regime.push(changeOf((t) => u(t) >= 180 * g, ta, tb))
      const pts = withZeros(dec, withTurns(dec, [ta, tb]))
      for (let i = 0; i + 1 < pts.length; i++) {
        if (defined(pts[i] as number) !== defined(pts[i + 1] as number)) regime.push(changeOf(defined, pts[i] as number, pts[i + 1] as number))
      }
    }
    if (B !== 'Su') regime.push(...f.arcs[B].stations)
  }
  const changes = [...new Set(regime)].filter((t) => t > f.U0 && t < f.U1).sort((a, b) => a - b)
  const out: JdUt[] = []
  // step 2: across each regime change
  for (const r of changes) {
    const before = at(r - REGIME_SIDE_DAYS)
    const after = at(r + REGIME_SIDE_DAYS)
    if (grahas.some((p) => before[p].combust !== after[p].combust)) out.push(r)
  }
  // step 3: between two consecutive regime changes (or U0, U1)
  const ends = [f.U0, ...changes, f.U1]
  for (let i = 0; i + 1 < ends.length; i++) {
    const a = i === 0 ? f.U0 : (ends[i] as number) + REGIME_SIDE_DAYS
    const b = i + 2 === ends.length ? f.U1 : (ends[i + 1] as number) - REGIME_SIDE_DAYS
    if (!(a < b)) continue
    const pts = [a, ...ts.filter((t) => a < t && t < b), b]
    for (const p of grahas) {
      const flag = (t: JdUt): boolean => at(t)[p].combust
      const sub = withTurns((t) => at(t)[p].distanceDeg, pts)
      for (let k = 0; k + 1 < sub.length; k++) {
        if (flag(sub[k] as number) !== flag(sub[k + 1] as number)) out.push(changeOf(flag, sub[k] as number, sub[k + 1] as number))
      }
    }
  }
  return out
}

/**
 * yogas §4.1: the instants at which the combust flag of one of `grahas` changes, under the settings' measure (the
 * window passes the grahas whose flag the catalog reads, `COMBUST_READ`).
 */
export function combustFlagCuts(f: WindowFacts, grahas: readonly CombustPlanet[]): JdUt[] {
  return f.settings.core.combustion.measure === 'kalamsha' ? kalamshaCombustCuts(f, grahas) : combustCuts(f, grahas)
}

/**
 * yogas §4.1: the ends of the window's segments, U0, every cut inside the window in time order, and U1 (the cuts:
 * Lagna sign starts; each graha's sign starts and, for the seven, D1 dignity breaks and D9 parts; the Moon's pakṣa
 * turn; the changes of the combust flags the catalog reads), and whether the Lagna is free (not stable, so it has no
 * sign starts).
 */
export function yogaWindowEnds(f: WindowFacts): { ends: JdUt[]; lagnaFree: boolean } {
  const S = f.settings
  const cuts: JdUt[] = []
  const lagna = lagnaSignCuts(f)
  if (lagna !== null) cuts.push(...lagna)
  for (const p of PLANET_IDS) cuts.push(...crossingsOf(f, p, isSeven(p) ? yogaPartitionOf(p, S) : SIGNS))
  const e: Fn = (t) => norm(siderealPosition(t, 'Mo', S, f.geo).lon - siderealPosition(t, 'Su', S, f.geo).lon)
  cuts.push(transitionAfter(e, e(f.U0) < 180 ? 180 : 360, f.U0, MOON_STEP_DAYS))
  cuts.push(...combustFlagCuts(f, COMBUST_READ))
  return { ends: [f.U0, ...[...new Set(cuts)].filter((t) => t > f.U0 && t < f.U1).sort((a, b) => a - b), f.U1], lagnaFree: lagna === null }
}

/**
 * yogas §4.1: the facts of the catalog on each segment of `yogaWindowEnds`, each read at the segment's midpoint with
 * `yogaFactsAt`; where Mercury's nature came from the nearest-tie rule, a copy with the other nature too.
 * Conservative: a Lagna that is not stable is free.
 */
export function yogaWindow(f: WindowFacts): YogaWindow {
  const S = f.settings
  const { ends, lagnaFree } = yogaWindowEnds(f)
  const facts: YogaFacts[] = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const at = yogaFactsAt(((ends[i] as number) + (ends[i + 1] as number)) / 2, f.geo, S)
    facts.push(at.facts)
    if (at.mercuryTie) {
      const other: NaturalNature = at.facts.nature.Me === 'benefic' ? 'malefic' : 'benefic'
      facts.push({ ...at.facts, nature: { ...at.facts.nature, Me: other } })
    }
  }
  return { facts, lagnaFree }
}

/**
 * UT-7.2 `bodies.<P>.motion` guard (fix round 2): from this `stationaryFraction` on, the `stationary` threshold of
 * Ma, Me or Ve can lie within one sample step of a retrograde speed peak (the survey's smallest peaks: Ma 0.5032,
 * Me 0.5675, Ve 0.6153 × meanSpeed), so `stationary` could turn and turn back between two samples.
 */
const MOTION_GUARD_FRACTION = 0.49
/**
 * UT-7.2: `accel` bounds |dv/dt| (°/d²) where |v| ≤ 1.1 × meanSpeed: twice the survey's maxima (Ma 0.0152, Me 0.1987,
 * Ve 0.0424). `mean` is the astro-core §7.1 meanSpeed of the threshold.
 */
const MOTION_GUARD: Readonly<Partial<Record<PlanetId, { accel: number; mean: number }>>> = {
  Ma: { accel: 0.04, mean: MEAN_DAILY_MOTION.Ma },
  Me: { accel: 0.4, mean: MEAN_DAILY_MOTION.Me },
  Ve: { accel: 0.1, mean: MEAN_DAILY_MOTION.Ve },
}

/**
 * UT-7.2 `bodies.<P>.motion`, called unless the pair is constant (Ra and Ke under alwaysRetrograde). Flagged: always
 * for the true node; when the window holds a station; when the (retrograde, stationary) pair differs between two of
 * the samples t_0 … t_24 (U1 included: `stationary` is a threshold on |v| and can turn without a station, also in the
 * last step; a turn exactly at U1 is the one false positive, conservative); or, for Ma, Me and Ve from
 * MOTION_GUARD_FRACTION on, when some sample's |v| lies within accel × step of the threshold (a turn and a return
 * inside one step bring both of its end samples that close).
 */
function motionFlag(f: WindowFacts, p: PlanetId, a: Arc): boolean {
  // the true node with its own direction (alwaysRetrograde off): its speed can change sign and back within seconds,
  // between two samples (UT-7.1(a) note), so no sampling sees every reversal
  if ((p === 'Ra' || p === 'Ke') && f.settings.core.nodes.type === 'true') return true
  if (a.stations.length > 0) return true
  if (new Set(f.samples.map((s) => `${s.bodies[p].retrograde}|${s.bodies[p].stationary}`)).size > 1) return true
  const guard = MOTION_GUARD[p]
  const fraction = f.settings.core.motion.stationaryFraction
  if (guard === undefined || fraction < MOTION_GUARD_FRACTION) return false
  const theta = fraction * guard.mean
  const margin = (guard.accel * (f.U1 - f.U0)) / ARC_STEPS
  return f.samples.some((s) => Math.abs(Math.abs(s.bodies[p].speedLon) - theta) <= margin)
}

/**
 * UT-7.2 conditional keys (and the ones that become always-flagged under a setting) for a window and a chart in it:
 * those of the base chart and `natures` (`baseConditionalKeys`), then those of the later seams' fields
 * (`seamConditionalKeys`).
 */
export function conditionalKeys(f: WindowFacts, chart: BaseChart): string[] {
  const base = baseConditionalKeys(f, chart)
  return [...base, ...seamConditionalKeys(f, chart, new Set(base))]
}

/**
 * UT-7.2 conditional keys of the fields of later seams: `points.pushkara.<P>` (when `chart.points` exists) and
 * `avasthas.deeptadi.<P>` (when `chart.avasthas.deeptadi` exists), the latter from the base keys `base`.
 */
export function seamConditionalKeys(f: WindowFacts, chart: BaseChart, base: ReadonlySet<string>): string[] {
  return [...pushkaraKeys(f, chart), ...deeptadiKeys(f, chart, base), ...stateKeys(f, chart)]
}

/**
 * UT-7.2 conditional keys of the base chart (bodies, vargas, dignity, karakas, avasthas, tara, panchanga) and of
 * `natures`: every field they name exists once the natures seam has run (UT-10.6), so the yogas seam can read them.
 */
export function baseConditionalKeys(f: WindowFacts, chart: BaseChart): string[] {
  return baseConditional(f, chart).keys
}

/** VA2's record: per Viṃśopaka scheme and graha with a record, the day range (IR-BT §6.1). */
type VimshopakaDayRanges = Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>>

/** UT-7.2: whether graha G's D1 sign moves in the window (the Moon: more than one `moonSigns` entry). */
function d1SignMoves(f: WindowFacts, G: PlanetId): boolean {
  return G === 'Mo' ? f.moonSigns.length > 1 : walkFlags(SIGNS, f.arcs[G], (x) => String(splitLongitude(x).sign))
}

/**
 * UT-7.2 vimśopaka walk, the pieces: [U0, U1) cut at every instant at which one of the seven grahas changes D1 sign
 * (`moves(G)`: whether G's D1 sign moves at all); on a piece the seven D1 signs are constant (read at its midpoint).
 */
function d1PiecesOf(f: WindowFacts, moves: (G: SevenPlanetId) => boolean): D1Piece[] {
  return piecesOf(f, SEVEN_PLANET_IDS.flatMap((G) => (moves(G) ? signChangesOf(f, G) : [])))
}

/** The vargas of the four Viṃśopaka schemes under `settings` (their union: the cells of the vimśopaka walk). */
function schemeVargasOf(settings: CalcSettings): Set<VargaKey> {
  const out = new Set<VargaKey>()
  for (const scheme of VIMSHOPAKA_SCHEMES) for (const K of Object.keys(vimshopakaWeights(scheme, settings.vargas.vimshopaka.saptavargaWeights)) as VargaKey[]) out.add(K)
  return out
}

/**
 * IR-BT VA2 (§6.1) from the UT-7.2 vimśopaka walk's evaluations: for each scheme S and graha P with a record in
 * `chart.vargas.vimshopaka[S]`, on each piece, at the midpoint x of every cell of `cells` that P's arc over the piece
 * touches, `vimshopakaForPlanet(P, x, S, d1x)` with the piece's D1 signs and, for a graha of the seven, its own sign
 * that of x. The score range in whole fortieths (`n` the nearest integer to 40·score, which every score is, V §7.1–§7.3:
 * so `lo = hi` exactly where the score does not move), the grades of those scores lowest band first (the grade is
 * non-decreasing in the score), and each contribution's viśva range in the record's order.
 */
function vimshopakaWalk(f: WindowFacts, chart: BaseChart, pieces: readonly D1Piece[], cells: Partition): VimshopakaDayRanges {
  const S = f.settings
  interface Acc {
    vargas: readonly VargaKey[]
    weights: readonly number[]
    n: Set<number>
    lo: number[]
    hi: number[]
  }
  const accs = new Map<VimshopakaScheme, Map<PlanetId, Acc>>()
  for (const scheme of VIMSHOPAKA_SCHEMES) {
    const byPlanet = new Map<PlanetId, Acc>()
    for (const P of PLANET_IDS) {
      const r = chart.vargas.vimshopaka[scheme][P]
      if (r === undefined) continue
      const vargas = r.contributions.map((c) => c.varga)
      byPlanet.set(P, { vargas, weights: r.contributions.map((c) => c.weight), n: new Set(), lo: vargas.map(() => Infinity), hi: vargas.map(() => -Infinity) })
    }
    accs.set(scheme, byPlanet)
  }
  const planets = PLANET_IDS.filter((P) => VIMSHOPAKA_SCHEMES.some((scheme) => accs.get(scheme)?.has(P) === true))
  for (const piece of pieces) {
    for (const P of planets) {
      for (const [lo, hi] of touchedCells(cells, pieceArc(f, piece, P))) {
        const x = norm((lo + hi) / 2)
        const d1x = isSeven(P) ? { ...piece.d1, [P]: splitLongitude(x).sign } : piece.d1
        for (const scheme of VIMSHOPAKA_SCHEMES) {
          const acc = accs.get(scheme)?.get(P)
          if (acc === undefined) continue
          const r = vimshopakaForPlanet(P, x, scheme, d1x, S)
          const n = Math.round(40 * r.score)
          if (Math.abs(40 * r.score - n) > 1e-9) throw internal(`the ${scheme} score ${r.score} of ${P} is not a whole number of fortieths`)
          acc.n.add(n)
          r.contributions.forEach((c, j) => {
            if (c.varga !== acc.vargas[j]) throw internal(`the ${scheme} contributions of ${P} are not in the record's order`)
            acc.lo[j] = Math.min(acc.lo[j] as number, c.vishwa)
            acc.hi[j] = Math.max(acc.hi[j] as number, c.vishwa)
          })
        }
      }
    }
  }
  const out = {} as VimshopakaDayRanges
  for (const scheme of VIMSHOPAKA_SCHEMES) {
    const byPlanet: Partial<Record<PlanetId, VimshopakaDayRange>> = {}
    for (const [P, acc] of accs.get(scheme) ?? []) {
      const ns = [...acc.n].sort((a, b) => a - b)
      const first = ns[0]
      const last = ns[ns.length - 1]
      if (first === undefined || last === undefined) throw internal(`no ${scheme} evaluation of ${P}`)
      const grades: string[] = []
      for (const n of ns) {
        const g = vimshopakaGrade(n / 40, S.vargas.vimshopaka.grading)
        if (grades[grades.length - 1] !== g) grades.push(g)
      }
      byPlanet[P] = {
        score: { lo: first / 40, hi: last / 40 },
        grades,
        contributions: acc.vargas.map((varga, j) => ({ varga, weight: acc.weights[j] as number, vishwa: { lo: acc.lo[j] as number, hi: acc.hi[j] as number } })),
      }
    }
    out[scheme] = byPlanet
  }
  return out
}

/**
 * IR-BT VA2 (§6.1, §9) of the window facts `f` and a chart with Viṃśopaka records: the UT-7.2 vimśopaka walk, run
 * whether or not a key is open (the cross-check's `vimshopaka_day_range`; the unknown-time chart reads the same walk
 * through `baseConditional`).
 */
export function vimshopakaDayRange(f: WindowFacts, chart: BaseChart): VimshopakaDayRanges {
  const S = f.settings
  return vimshopakaWalk(f, chart, d1PiecesOf(f, (G) => d1SignMoves(f, G)), unionPartition(schemeVargasOf(S), S))
}

/** `baseConditionalKeys`, and VA2's day range from the same vimśopaka walk (computed on the first call). */
function baseConditional(f: WindowFacts, chart: BaseChart): { keys: string[]; vimshopakaDayRange: () => VimshopakaDayRanges } {
  const S = f.settings
  const keys = new Set<string>()
  const memo = new Map<string, boolean>()
  const once = (id: string, fn: () => boolean): boolean => {
    let v = memo.get(id)
    if (v === undefined) {
      v = fn()
      memo.set(id, v)
    }
    return v
  }
  const arc = (x: string): Arc => {
    const a = f.arcs[x as ArcBody] as Arc | undefined
    if (a === undefined) throw internal(`no arc for ${x}`)
    return a
  }

  // --- bodies
  const signFlag = (p: PlanetId): boolean => once(`sign:${p}`, () => d1SignMoves(f, p))
  const nakFlag = (p: PlanetId): boolean =>
    once(`nak:${p}`, () => (p === 'Mo' ? f.moonNakshatras.length > 1 : walkFlags(NAKSHATRAS, arc(p), (x) => String(nakshatraOf(x).index))))
  for (const p of PLANET_IDS) {
    const a = arc(p)
    if (signFlag(p)) keys.add(`bodies.${p}.sign`)
    if (nakFlag(p)) keys.add(`bodies.${p}.nakshatra`)
    if (walkFlags(PADAS, a, (x) => String(nakshatraOf(x).padaIndex))) keys.add(`bodies.${p}.pada`)
    const nodeConstant = (p === 'Ra' || p === 'Ke') && S.core.nodes.alwaysRetrograde
    if (!nodeConstant && motionFlag(f, p, a)) keys.add(`bodies.${p}.motion`)
  }

  // --- natures.Mo and the Moon's phase: the elongation crosses 180° (waning) or 360° (waxing) in the window
  const moonPhaseFlag = once('phase', () => {
    const e: Fn = (t) => norm(siderealPosition(t, 'Mo', S, f.geo).lon - siderealPosition(t, 'Su', S, f.geo).lon)
    const k = e(f.U0) < 180 ? 1 : 2
    return transitionAfter(e, 180 * k, f.U0, MOON_STEP_DAYS) < f.U1
  })
  if (moonPhaseFlag) keys.add('bodies.Mo.phase')

  // --- vargas
  // the key covers the varga position's sign and part (vargaDeg is a continuous value; deity/lord and dignity have
  // their own keys)
  const vSignFlag = (K: VargaKey, X: string): boolean =>
    once(`vs:${K}:${X}`, () =>
      K === 'D1' && GRAHAS.has(X)
        ? signFlag(X as PlanetId)
        : walkFlags(vargaPartition(K, S), arc(X), (x) => {
            const v = vargaPosition(x, K, S)
            return `${v.sign}|${v.part}`
          }),
    )
  const d1PartFlag = (p: SevenPlanetId): boolean =>
    once(`d1p:${p}`, () =>
      walkFlags(d1PartitionOf(p), arc(p), (x) => {
        const { sign, deg } = splitLongitude(x)
        return d1Partition(p, sign, deg, S.jaimini.dignity.exaltationScope) ?? 'other'
      }),
    )
  // UT-7.2 vimśopaka walk, pieces: [U0, U1) cut at every instant at which one of the seven grahas changes D1 sign; on
  // a piece the seven D1 signs are constant (read at its midpoint), and each graha's arc over it is `arcOver`
  let pieces: D1Piece[] | undefined
  const d1Pieces = (): D1Piece[] => (pieces ??= d1PiecesOf(f, signFlag))
  // UT-7.2 `vargas.<K>.<P>.dignity`: the label shown (vargas §1.5.2 `display`), in time order: on each piece, at every
  // cell of K's parts (cut for the seven at P's D1 partition) that P's arc over the piece touches, with the piece's D1
  // signs (the K sign's lord's among them) and P's own D1 sign that of the cell
  const vDignityFlag = (K: VargaKey, P: PlanetId): boolean =>
    once(`vd:${K}:${P}`, () => {
      const cells = isSeven(P) ? unionOf([vargaPartition(K, S), d1PartitionOf(P)]) : vargaPartition(K, S)
      const labels = new Set<string>()
      for (const piece of d1Pieces()) {
        for (const [lo, hi] of touchedCells(cells, pieceArc(f, piece, P))) {
          const x = norm((lo + hi) / 2)
          const d1 = isSeven(P) ? { ...piece.d1, [P]: splitLongitude(x).sign } : piece.d1
          labels.add(vargaDignity(P, vargaSign(x, K, S), d1, S, K === 'D1' ? x : undefined).display)
        }
      }
      return labels.size > 1
    })
  for (const [K, c] of Object.entries(chart.vargas.charts) as [VargaKey, NonNullable<ChartResult['vargas']['charts'][VargaKey]>][]) {
    if (c === undefined) continue
    const part = vargaPartition(K, S)
    for (const [X, pos] of Object.entries(c.positions)) {
      if (!GRAHAS.has(X) && !SUN_UPA.has(X)) continue
      if (vSignFlag(K, X)) keys.add(`vargas.${K}.${X}`)
      // the varga sign alone (UT-7.2 `vargas.<K>.<P>.sign`, K ≠ D1): a change of part can keep the sign (D2, D24)
      if (K !== 'D1' && walkFlags(part, arc(X), (x) => String(vargaSign(x, K, S)))) keys.add(`vargas.${K}.${X}.sign`)
      // whether the K sign is the D1 sign (UT-7.2 `vargas.<K>.<P>.sameAsD1`, K ≠ D1): the vargottama walk, for every K
      if (K !== 'D1' && walkFlags(part, arc(X), (x) => String(splitLongitude(x).sign === vargaSign(x, K, S)))) keys.add(`vargas.${K}.${X}.sameAsD1`)
      // the lord of the K sign (UT-7.2 `vargas.<K>.<P>.signLord`, the nine grahas, D1 included): the sign walk's lords;
      // the Moon's D1 signs are the values of `moonSigns`
      if (GRAHAS.has(X)) {
        const lordMoves =
          K === 'D1' && X === 'Mo'
            ? new Set(f.moonSigns.map((m) => SIGN_LORD[m.value])).size > 1
            : walkFlags(part, arc(X), (x) => String(SIGN_LORD[K === 'D1' ? splitLongitude(x).sign : vargaSign(x, K, S)]))
        if (lordMoves) keys.add(`vargas.${K}.${X}.signLord`)
      }
      const amsa = walk(part, arc(X), (x) => {
        const v = vargaPosition(x, K, S)
        return v.deity === undefined && v.lord === undefined ? '' : `${v.deity ?? ''}|${v.lord ?? ''}`
      })
      if (amsa.size > 1) keys.add(`vargas.${K}.${X}.amsa`)
      if (GRAHAS.has(X) && pos?.dignity !== undefined && pos.dignity !== null && vDignityFlag(K, X as PlanetId)) keys.add(`vargas.${K}.${X}.dignity`)
    }
  }
  for (const [K, v] of Object.entries(chart.vargas.vargottama) as [VargaKey, Record<string, boolean> | undefined][]) {
    if (v === undefined) continue
    for (const X of Object.keys(v)) {
      if (!GRAHAS.has(X) && !SUN_UPA.has(X)) continue
      if (walkFlags(vargaPartition(K, S), arc(X), (x) => String(splitLongitude(x).sign === vargaSign(x, K, S)))) keys.add(`vargas.vargottama.${K}.${X}`)
    }
  }
  for (const X of Object.keys(chart.vargas.shashtiamsa)) {
    if (!GRAHAS.has(X) && !SUN_UPA.has(X)) continue
    if (walkFlags(vargaPartition('D60', S), arc(X), (x) => JSON.stringify(shashtiamsa(x, S)))) keys.add(`vargas.shashtiamsa.${X}`)
    if (walkFlags(vargaPartition('D60', S), arc(X), (x) => shashtiamsa(x, S).nature)) keys.add(`vargas.shashtiamsa.${X}.nature`)
  }
  // --- the Sun-based upagrahas (jaimini-misc §9.1): the longitude (u1 ≠ u0: the Sun never stands still) and its sign
  for (const x of SUN_UPAGRAHAS) {
    const name = SUN_UPAGRAHA_NAME[x]
    const a = arc(x)
    if (a.u1 !== a.u0) keys.add(`upagrahas.${name}`)
    if (walkFlags(SIGNS, a, (y) => String(splitLongitude(y).sign))) keys.add(`upagrahas.${name}.sign`)
  }
  // vimśopaka and amśa groups: a varga sign or varga dignity of a graha in any scheme's varga
  const schemeVargas = schemeVargasOf(S)
  const anySchemeFlag = (ps: readonly PlanetId[]): boolean => {
    for (const P of ps) for (const K of schemeVargas) if (vSignFlag(K, P) || vDignityFlag(K, P)) return true
    return false
  }
  // D2 is in every scheme and `vargas.D2.<P>` covers the D2 part, so the hora lord read under `horaSpecial` is covered
  const vimPlanets = PLANET_IDS.filter((p) => Object.values(chart.vargas.vimshopaka).some((r) => r[p] !== undefined))
  const vimOpen = anySchemeFlag(vimPlanets)
  if (vimOpen) keys.add('vargas.vimshopaka')
  const amsaPlanets = SEVEN_PLANET_IDS.filter((p) => Object.values(chart.vargas.amsaGroups).some((r) => r[p] !== undefined))
  const amsaOpen = anySchemeFlag(amsaPlanets)
  if (amsaOpen) keys.add('vargas.amsaGroups')
  // the cells of the vimśopaka walk, and its evaluations (IR-BT VA2: run on the first call, whether or not a key is open)
  let schemeCells: Partition | undefined
  const cellsOfSchemes = (): Partition => (schemeCells ??= unionPartition(schemeVargas, S))
  let dayRange: VimshopakaDayRanges | undefined
  const vimshopakaDayRange = (): VimshopakaDayRanges => (dayRange ??= vimshopakaWalk(f, chart, d1Pieces(), cellsOfSchemes()))
  // the per-graha keys (UT-7.2 vimśopaka walk): a score or grade moves only if a part under the coarse key does; read
  // off the walk's ranges (IR-BT §6.1: listed iff lo < hi, the grade iff more than one grade is taken)
  if (vimOpen) {
    for (const scheme of VIMSHOPAKA_SCHEMES) {
      for (const [P, r] of Object.entries(vimshopakaDayRange()[scheme]) as [PlanetId, VimshopakaDayRange][]) {
        if (r.score.lo < r.score.hi) keys.add(`vargas.vimshopaka.${scheme}.${P}`)
        if (r.grades.length > 1) keys.add(`vargas.vimshopaka.${scheme}.${P}.grade`)
      }
    }
  }
  // a group moves only if a part under the coarse key does
  if (amsaOpen && S.vargas.amsa.goodVarga === 'ownExaltMt') {
    const groups = new Map<string, Set<string>>()
    for (const P of amsaPlanets) {
      for (const [lo, hi] of touchedCells(cellsOfSchemes(), arc(P))) {
        const x = norm((lo + hi) / 2)
        for (const scheme of VIMSHOPAKA_SCHEMES) {
          if (chart.vargas.amsaGroups[scheme][P] === undefined) continue
          const g = amsaGroup(P, x, scheme, S)
          const key = `vargas.amsaGroups.${scheme}.${P}`
          groups.set(key, (groups.get(key) ?? new Set()).add(`${g.goodCount}|${String(g.name)}`))
        }
      }
    }
    for (const [key, v] of groups) if (v.size > 1) keys.add(key)
  }

  // --- tara (jaimini-misc §10.2): the Moon's own tara is always Janma
  for (const p of PLANET_IDS) if (p !== 'Mo' && (nakFlag('Mo') || nakFlag(p))) keys.add(`tara.${p}`)
  // --- baladi (jaimini-misc §11.1)
  for (const p of PLANET_IDS) if (walkFlags(BALADI, arc(p), (x) => baladiAvastha(x))) keys.add(`avasthas.baladi.${p}`)

  // --- dignity (jaimini-misc §1–5, §12; astro-core §7.2)
  // the combustion records at every sample t_0 … t_24 (test (c) and the per-graha keys), computed once
  let combustSamples: Record<PlanetId, Omit<CombustionInfo, 'orbs'>>[] | undefined
  const combustAt = (): Record<PlanetId, Omit<CombustionInfo, 'orbs'>>[] => {
    if (combustSamples === undefined) {
      const scratch: ChartWarning[] = []
      combustSamples = f.samples.map((smp) => combustion(smp.t, f.geo, smp.bodies, S, scratch))
    }
    return combustSamples
  }
  // (d) graha yuddha: the eligible pairs whose minimum separation in the window is below the orb
  const wars = yuddhaPairs(f)
  // --- dignity.combustion.<P>.orb (UT-7.2 test (c)): the orb follows P's retrograde flag under useRetrogradeOrbs, which
  // turns only at a station; exact, and never where P's two orbs are equal (Saturn's one saturnOrb serves both)
  for (const k of combustionOrbKeys(S, (x) => arc(x).stations.length > 0)) keys.add(k)
  // --- dignity.combustion.<P> (UT-7.2 test (c)): P's combust flag, measure and fallback, without the orb, compared at
  // P's combustion points (the samples; a conjunction or a greatest elongation inside a sample step; P's stations,
  // read with both orbs)
  const flagKeys = combustionFlagKeys(S, (p) => [...combustPoints(f, p, combustAt()), ...stationPoints(f, p)])
  for (const k of flagKeys) keys.add(k)
  const dignityFlag = once('dignity', () => {
    if (S.core.combustion.measure === 'kalamsha') return true // the kalāṃśa distance moves with the hour angle
    if (PLANET_IDS.some((p) => signFlag(p))) return true // (a)
    if (SEVEN_PLANET_IDS.some((p) => d1PartFlag(p))) return true // (b)
    // (c) the combustion records at the samples t_0 … t_24; a Mercury or Venus station moves its orb under
    // useRetrogradeOrbs; a combust flag that changes and returns inside one sample step flags its graha's key
    const [c0, ...rest] = combustAt()
    if (c0 !== undefined && rest.some((c) => PLANET_IDS.some((p) => combustionKey(c0[p]) !== combustionKey(c[p])))) return true
    if (S.core.combustion.useRetrogradeOrbs && (arc('Me').stations.length > 0 || arc('Ve').stations.length > 0)) return true
    if (flagKeys.length > 0) return true
    return wars.length > 0 // (d)
  })
  if (dignityFlag) keys.add('dignity')
  // --- dignity.<P>.exalted (UT-7.2; IR-BT §6.3, SCOPE C98): whether P's D1 label is `exalted`, the fact of the D1 arrow.
  // `exalted` heads the label's precedence and reads P's longitude alone: the seven walk their D1 partition (the Moon's
  // 3° and Mercury's 15° among its cuts), the nodes the signs; a node has no exaltation under nodeScheme 'none'
  const exaltScope = S.jaimini.dignity.exaltationScope
  for (const p of PLANET_IDS) {
    const exSign = exaltationSign(p, S)
    if (exSign === null) continue
    const moves = isSeven(p)
      ? walkFlags(d1PartitionOf(p), arc(p), (x) => {
          const { sign, deg } = splitLongitude(x)
          return String(inExaltation(p, sign, deg, exaltScope))
        })
      : walkFlags(SIGNS, arc(p), (x) => String(splitLongitude(x).sign === exSign))
    if (moves) keys.add(`dignity.${p}.exalted`)
  }
  // --- avasthas.jagradadi.<P> (jaimini-misc §11.2): the state at every cell of P's D1 partition its arc touches, with
  // every sign the lord of the cell's sign can hold where tatkālika reads it; the record when some graha's state moves
  const jagradadi = jagradadiKeys(f, chart, (g) => signFlag(g))
  for (const p of jagradadi) keys.add(`avasthas.jagradadi.${p}`)
  if (jagradadi.length > 0) keys.add('avasthas.jagradadi')
  // --- dignity.yuddha.<P> (UT-7.2 test (d) per pair): P's wars and exclusions, for each member of a pair whose record
  // can change (a pair inside the orb all window by its outcome at the samples; one entering or leaving it always)
  for (const k of yuddhaKeys(f, wars, combustAt, flagKeys)) keys.add(k)

  // --- karakas (jaimini-misc §6): per fact, by the state walk (karakaKeys)

  // --- natures (functional §1.2–1.3)
  if (chart.natures !== undefined) {
    if (moonPhaseFlag) keys.add('natures.Mo')
    const common = S.strength.common
    const meTie = chart.natures.byPlanet.Me.ruleId === 'mercury-tie-nearest' || chart.natures.byPlanet.Me.ruleId === 'mercury-tie-nearest-equidistant'
    // (i) Mercury's own sign moves, or a graha that counts as its co-tenant (functional §1.3 step 1) crosses into or out
    // of Mercury's constant sign: only then can its co-tenants change
    const meSign = chart.bodies.Me.sign
    const counts = (g: PlanetId): boolean => g !== 'Me' && (common.nodesCountForMercury || (g !== 'Ra' && g !== 'Ke'))
    const touchesMeSign = (g: PlanetId): boolean =>
      g === 'Mo' ? f.moonSigns.some((m) => m.value === meSign) : touchedCells(SIGNS, arc(g)).some(([lo, hi]) => splitLongitude(norm((lo + hi) / 2)).sign === meSign)
    const meFlag =
      signFlag('Me') ||
      PLANET_IDS.some((g) => counts(g) && signFlag(g) && touchesMeSign(g)) || // (i)
      (chart.bodies.Mo.sign === chart.bodies.Me.sign && moonPhaseFlag) || // (ii)
      (common.mercuryRule === 'majority' && common.mercuryTieRule === 'nearest' && meTie) // (iii)
    if (meFlag) keys.add('natures.Me')
  }

  // --- panchanga (panchanga §8)
  const day = dayWalk(f)
  for (const k of panchangaKeys(f, chart, signFlag('Mo'), day)) keys.add(k)

  // --- strength (strength §B1–§B8; the strength keys paragraph)
  const cd = chartDaysOf(f, chart, day.points)
  if (lists(f, /^strength\./)) for (const k of strengthKeys(f, chart, cd, d1Pieces, wars)) keys.add(k)

  // --- the time-based upagrahas (jaimini-misc §9.2–§9.4): their records, varga signs and "same as D1"
  if (lists(f, /^(upagrahas\.(gulika|mandi|kaala|mrityu|ardhaprahara|yamaghantaka)|vargas\.D\d+\.(Gk|Md|Kl|Mr|Ap|Yg)\.)/)) {
    for (const k of timeUpagrahaKeys(f, chart, cd)) keys.add(k)
  }
  return { keys: [...keys], vimshopakaDayRange }
}

/** The geocentric chart-basis and calendar-basis settings of panchanga §2.5.1. */
function panchangaBases(S: CalcSettings): { G: CalcSettings; C: CalcSettings } {
  return { G: chartGeoSettings(S), C: calendarSettings(S) }
}

/** Discrete masa fields; the month's bounds are compared within 1e-3 d (two roots of the same new moon differ by noise). */
function masaOf(t: JdUt, C: CalcSettings): { key: string; start: number } {
  const a = amantaMonth(t, C)
  const p = purnimantaMonth(t, C, a)
  return { key: JSON.stringify([a.name, a.adhika, a.kshayaFollows, p.name, p.adhika]), start: a.start }
}

function yearKey(t: JdUt, C: CalcSettings): string {
  const a = amantaMonth(t, C)
  const y = yearInfoAt(t, C, a)
  return JSON.stringify([y.shaka, y.vsChaitradi, y.vsKartikadi, y.kali, y.samvatsaraSouth, y.samvatsaraNorth, y.samvatsaraKartikadi, y.jovianRunning])
}

/** UT-7.2 pañcāṅga rows. */
function panchangaKeys(f: WindowFacts, chart: BaseChart, moonSignFlag: boolean, day: DayWalk): string[] {
  const S = f.settings
  const { G, C } = panchangaBases(S)
  const out: string[] = []
  const many = (el: Parameters<typeof elementsInWindow>[0], s: CalcSettings): boolean => elementsInWindow(el, f.U0, f.U1, s).length > 1
  // a row the chart does not list is not read on a candidate span (UT-6.4, `within`)
  const may = (k: string): boolean => f.within === undefined || f.within.has(k)
  if (may('panchanga.tithi') && many('tithi', G)) out.push('panchanga.tithi')
  if (may('panchanga.karana') && many('karana', G)) out.push('panchanga.karana')
  if (may('panchanga.yoga') && many('yoga', C)) out.push('panchanga.yoga')
  if (may('panchanga.nakshatra') && many('pada', G)) out.push('panchanga.nakshatra')
  if (S.core.positions.topocentric ? many('moonRashi', G) : moonSignFlag) out.push('panchanga.moonSign')
  if (elementIndexAt('sunRashi', f.U0, G) !== elementIndexAt('sunRashi', f.U1, G)) out.push('panchanga.sunSign')
  if (pakshaOfTithi(elementIndexAt('tithi', f.U0, G)).paksha !== pakshaOfTithi(elementIndexAt('tithi', f.U1, G)).paksha) out.push('panchanga.paksha')
  if (may('panchanga.masa')) {
    const m0 = masaOf(f.U0, C)
    const m1 = masaOf(f.U1, C)
    if (m0.key !== m1.key || Math.abs(m0.start - m1.start) > 1e-3) out.push('panchanga.masa')
  }
  if (may('panchanga.year') && yearKey(f.U0, C) !== yearKey(f.U1, C)) out.push('panchanga.year')
  if (may('panchanga.ayana') && ayanaAt(f.U0, C) !== ayanaAt(f.U1, C)) out.push('panchanga.ayana')
  if (may('panchanga.ritu') && rituAt(f.U0, C, amantaMonth(f.U0, C)) !== rituAt(f.U1, C, amantaMonth(f.U1, C))) out.push('panchanga.ritu')
  if (day.vara) out.push('panchanga.vara')
  if (day.sun) out.push('panchanga.sun')
  if (day.dayNight) out.push('panchanga.dayNight')
  const topo = chart.panchanga.topocentric
  if (topo !== undefined && topo !== null && topocentricFlag(f)) out.push('panchanga.topocentric')
  return out
}

/** UT-7.1(c) day walk: whether the vāra, the sun triple and the day/night class move, and the walk's points. */
interface DayWalk {
  vara: boolean
  sun: boolean
  dayNight: boolean
  /** U0 and the breakpoints inside (U0, U1), closed under each point's sunset and next sunrise; sorted. */
  points: JdUt[]
  /** `panchangaSunriseBefore` of each point, in the order of `points` (null at an instant in no Vedic day). */
  sunrises: (JdUt | null)[]
}

/** UT-7.1(c) day walk: vāra (the day's sunrise), the sunrise/sunset/next-sunrise triple and the day/night class. */
function dayWalk(f: WindowFacts): DayWalk {
  const S = f.settings
  const inside = (t: number | null): t is number => t !== null && f.U0 < t && t < f.U1
  const points = new Set<number>([f.U0])
  for (let n = -2; n <= 2; n++) {
    const d = addDays(f.date, n)
    const r = sunriseOnCivilDate(d.year, d.month, d.day, f.geo, S)
    if (r === null) continue
    const v = vedicDayAt(r, f.geo, S)
    for (const t of [r, v.sunset, v.nextSunrise === null ? r + 1 : null]) if (inside(t)) points.add(t)
  }
  const vara = new Set<string>()
  const sun = new Set<string>()
  const dn = new Set<string>()
  const done = new Map<number, number | null>()
  // closure: each point's own sunset and next sunrise (the panchanga's sunrise-before chain) are breakpoints too
  for (let guard = 0; guard < 64; guard++) {
    const todo = [...points].filter((p) => !done.has(p))
    if (todo.length === 0) break
    for (const p of todo) {
      const sr = panchangaSunriseBefore(p, f.geo, S)
      done.set(p, sr)
      const st = panchangaSunTimes(sr, f.geo, S)
      vara.add(String(sr))
      sun.add(JSON.stringify([st.sunrise, st.sunset, st.nextSunrise]))
      dn.add(sr === null || st.sunset === null ? 'null' : p < st.sunset ? 'day' : 'night')
      for (const t of [st.sunset, st.nextSunrise, sr !== null && st.nextSunrise === null ? sr + 1 : null]) if (inside(t)) points.add(t)
    }
  }
  const sorted = [...points].sort((a, b) => a - b)
  return { vara: vara.size > 1, sun: sun.size > 1, dayNight: dn.size > 1, points: sorted, sunrises: sorted.map((p) => done.get(p) ?? null) }
}

/**
 * UT-5.1 `varas`: one entry per run of the day walk's points with the same sunrise, from the run's first point to the
 * next run's (U1 for the last); the value is the vāra of that sunrise with the date-line shift of the chart's clock
 * there (UT-10.7, `kAt`), null at an instant in no Vedic day.
 */
function varaRuns(f: WindowFacts, day: DayWalk, kAt: (t: JdUt) => number): UnknownTimeAlternative<WeekdayIndex | null>[] {
  const out: UnknownTimeAlternative<WeekdayIndex | null>[] = []
  for (const [j, p] of day.points.entries()) {
    const sr = day.sunrises[j] ?? null
    if (j > 0 && sr === day.sunrises[j - 1]) continue
    const prev = out[out.length - 1]
    if (prev !== undefined) prev.end = p
    out.push({ value: sr === null ? null : varaOfSunrise(sr, f.geo.lon, kAt(sr)), start: p, end: f.U1 })
  }
  return out
}

/** The `ShadbalaPlanet` values with a key of their own (UT-7.2 `strength.shadbala.<C>.<P>`). */
const SHADBALA_KEYS = [
  'uchcha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana', 'sthana', 'dig', 'natonnata', 'paksha', 'tribhaga', 'abda', 'masa', 'vara',
  'hora', 'ayana', 'yuddha', 'kala', 'cheshta', 'naisargika', 'drik', 'total', 'required',
] as const
type ShadbalaKey = (typeof SHADBALA_KEYS)[number]
/** The values the birth time always moves while the record exists (the strength keys paragraph, "Always"). */
const SHADBALA_ALWAYS: readonly ShadbalaKey[] = ['uchcha', 'kendradi', 'sthana', 'dig', 'natonnata', 'paksha', 'tribhaga', 'hora', 'ayana', 'kala', 'cheshta', 'drik', 'total']
/** strength §B1.5: the three equal parts of a sign. */
const DREKKANA_PARTS: Partition = { kind: 'sign', offsets: () => equalOffsets(3) }

/** strength §B3.0: whether the Ṣaḍbala record exists at instant t of Vedic day d. */
function shadbalaDefined(t: JdUt, d: VedicDay): boolean {
  if (!d.flags.dayParts || d.sunrise === null || d.sunset === null || d.vara === null) return false
  return t < d.sunset || (d.flags.night && d.nextSunrise !== null)
}

/** The Vedic days of the window as the chart reads them (UT-10.7), at the day walk's points closed. */
interface ChartDays {
  /** The date-line shift k of the chart's clock at instant t (the one k of a fixed offset or LMT). */
  kAt: (t: JdUt) => number
  /**
   * The day walk's points, closed under each point's own sunset and next sunrise, each with its Vedic day: the day is
   * constant from each point to the next, and so is the day/night portion (the sunsets are points).
   */
  days: ReadonlyMap<JdUt, VedicDay>
}

/** UT-10.7: the date-line shift k of the chart's clock at instant t: the birthplace clock's in zone mode; the one k of a fixed offset or LMT. */
function clockShiftAt(f: WindowFacts, input: ChartInput): (t: JdUt) => number {
  if (input.timeMode !== 'zone') return () => f.geo.dateLineShift ?? 0
  const clock = chartClock(clockOf(input, f.settings))
  const conv = f.settings.core.time.jdConversion
  return (t) => dateLineShift(clock(utcMsOfJdUt(t, conv)), f.geo.lon)
}

/**
 * Each instant's Vedic day as the chart at that instant reads it (UT-10.7): k of the clock at the sunrise that began it
 * in zone mode (at the instant when there is none); the one k of a fixed offset or LMT. `dayPoints`: the day walk's.
 */
function chartDaysOf(f: WindowFacts, chart: BaseChart, dayPoints: readonly JdUt[]): ChartDays {
  const S = f.settings
  const zone = chart.input.timeMode === 'zone'
  const kAt = clockShiftAt(f, chart.input)
  const dayAt = (t: JdUt): VedicDay => {
    if (!zone) return vedicDayAt(t, f.geo, S)
    const sr = sunriseBefore(t, f.geo, S)
    return vedicDayAt(t, { ...f.geo, dateLineShift: kAt(sr ?? t) }, S)
  }
  const inside = (t: number | null): t is number => t !== null && f.U0 < t && t < f.U1
  const points = new Set<number>(dayPoints)
  const days = new Map<number, VedicDay>()
  for (let guard = 0; guard < 64; guard++) {
    const todo = [...points].filter((p) => !days.has(p))
    if (todo.length === 0) break
    for (const p of todo) {
      const d = dayAt(p)
      days.set(p, d)
      for (const t of [d.sunset, d.nextSunrise]) if (inside(t)) points.add(t)
    }
  }
  return { kAt, days }
}

/** The varga point ids of the six time-based upagrahas (chart.ts). */
const TIME_UPAGRAHA_POINT: Readonly<Record<(typeof TIME_UPAGRAHAS)[number], string>> = {
  gulika: 'Gk',
  mandi: 'Md',
  kaala: 'Kl',
  mrityu: 'Mr',
  ardhaprahara: 'Ap',
  yamaghantaka: 'Yg',
}
const TIME_UPAGRAHA_POINTS: ReadonlySet<string> = new Set(Object.values(TIME_UPAGRAHA_POINT))

/**
 * UT-7.2 the six time-based upagrahas (jaimini-misc §9.2–§9.4): `upagrahas.<u>` and, for K ≠ D1, `vargas.<K>.<X>.sign`
 * and `vargas.<K>.<X>.sameAsD1`, decided over the records at the closed day-walk points, one per day or night portion
 * the window touches (a record reads only the Vedic day and whether the birth is before its sunset), computed as
 * chart.ts computes the record. A record that is null at some point (a polar day, §9.4) is the value null. Each key
 * only when the working chart has its field.
 */
function timeUpagrahaKeys(f: WindowFacts, chart: BaseChart, cd: ChartDays): string[] {
  const S = f.settings
  const up = chart.upagrahas as unknown as Record<string, unknown>
  // per upagraha: its record (JSON) and its longitude at each point
  const records = new Map<string, Set<string>>(TIME_UPAGRAHAS.map((u) => [u, new Set<string>()]))
  const lons = new Map<string, (number | null)[]>(TIME_UPAGRAHAS.map((u) => [TIME_UPAGRAHA_POINT[u], []]))
  for (const [t, d] of cd.days) {
    const r = upagrahasFromDay(t, d, (jd) => lagnaAndMc(jd, f.geo, S).lagna, chart.bodies.Su.lon, S, [])
    for (const u of TIME_UPAGRAHAS) {
      const v = r[u]
      records.get(u)?.add(JSON.stringify(v))
      lons.get(TIME_UPAGRAHA_POINT[u])?.push(v === null ? null : v.lon)
    }
  }
  const out: string[] = []
  for (const u of TIME_UPAGRAHAS) if (u in up && (records.get(u)?.size ?? 0) > 1) out.push(`upagrahas.${u}`)
  for (const [K, c] of Object.entries(chart.vargas.charts) as [VargaKey, NonNullable<ChartResult['vargas']['charts'][VargaKey]>][]) {
    if (c === undefined || K === 'D1') continue
    for (const [X, xs] of lons) {
      if (!(X in c.positions)) continue
      const sign = new Set(xs.map((x) => (x === null ? null : vargaSign(x, K, S))))
      const same = new Set(xs.map((x) => (x === null ? null : splitLongitude(x).sign === vargaSign(x, K, S))))
      if (sign.size > 1) out.push(`vargas.${K}.${X}.sign`)
      if (same.size > 1) out.push(`vargas.${K}.${X}.sameAsD1`)
    }
  }
  return out
}

/**
 * UT-7.2 strength keys (the strength keys paragraph after the Conditional table): `strength.shadbala.<C>.<P>`,
 * `strength.shadbala.saptavargaja.<V>.<P>`, `strength.ishtaKashta.<P>` and each row's key without `.<P>`. None when the
 * working chart has no Ṣaḍbala (the `strength` key covers the record). `cd`: the Vedic days at the closed day-walk
 * points; `d1Pieces`: the vimśopaka walk's pieces (the seven D1 signs constant on each); `wars`: the pairs test (d) of
 * `dignity` flags.
 */
function strengthKeys(
  f: WindowFacts,
  chart: BaseChart,
  cd: ChartDays,
  d1Pieces: () => D1Piece[],
  wars: readonly YuddhaPair[],
): string[] {
  if (chart.strength.shadbala === null) return []
  const S = f.settings
  const sb = S.strength.shadbala
  const out = new Set<string>()
  const flag = (c: string, p: SevenPlanetId): void => {
    out.add(`strength.shadbala.${c}.${p}`)
    out.add(`strength.shadbala.${c}`)
  }
  const ishta = (p: SevenPlanetId): void => {
    out.add(`strength.ishtaKashta.${p}`)
    out.add('strength.ishtaKashta')
  }
  const arc = (x: PlanetId): Arc => f.arcs[x]
  const { kAt, days } = cd
  const inside = (t: number | null): t is number => t !== null && f.U0 < t && t < f.U1
  if (![...days].every(([t, d]) => shadbalaDefined(t, d))) {
    // the record exists at some birth times only: every value moves with it, the constants included
    for (const p of SEVEN_PLANET_IDS) {
      for (const c of SHADBALA_KEYS) flag(c, p)
      for (const V of SAPTAVARGA_KEYS) flag(`saptavargaja.${V}`, p)
      ishta(p)
    }
    out.add('strength.ahargana')
    out.add('strength.moonPakshaBenefic')
    return [...out]
  }

  const raman = sb.sunMoonCheshta === 'raman'
  for (const p of SEVEN_PLANET_IDS) {
    for (const c of SHADBALA_ALWAYS) {
      if (c === 'natonnata' && p === 'Me') continue // 60 at every hour (strength §B3.1)
      if (c === 'tribhaga' && p === 'Ju') continue // 60 at every hour (strength §B3.3)
      if (c === 'cheshta' && raman && (p === 'Su' || p === 'Mo')) continue // 0 (strength §B4)
      flag(c, p)
    }
    ishta(p)
    // Ojayugma (§B1.3): the D1 and D9 parities on the Parashari D9 parts; Drekkana (§B1.5) on the three parts
    if (walkFlags(vargaPartition('D9', DEFAULT_CALC_SETTINGS), arc(p), (x) => String(ojayugmaBala(p, x)))) flag('ojayugma', p)
    if (walkFlags(DREKKANA_PARTS, arc(p), (x) => String(drekkanaBala(p, x, sb.drekkanaOrder)))) flag('drekkana', p)
  }

  // Saptavargaja (§B1.2), in time order: the seven vargas' Parashari parts, cut at the moolatrikoṇa degrees under
  // d1Degrees, on each piece of the window on which every graha's sign the score reads is constant (its D1 sign under
  // temporalBasis d1: the vimśopaka pieces; its V sign under eachVarga: the window cut at every V part each graha
  // reaches), with the piece's longitudes for the lord of the cell's V sign. The total (the sum of the seven scores) on
  // pieces on which every score's signs hold at once (d1: the same pieces; eachVarga: the window cut at every part of
  // any of the seven vargas), so a day on which two parts change at one instant and cancel leaves it unlisted
  const sv = sb.saptavargaja
  const parts = SAPTAVARGA_KEYS.map((V) => vargaPartition(V, DEFAULT_CALC_SETTINGS))
  const vPieces = new Map<VargaKey | 'all', D1Piece[]>()
  const piecesFor = (V: VargaKey | 'all'): D1Piece[] => {
    if (sv.temporalBasis === 'd1') return d1Pieces()
    let o = vPieces.get(V)
    if (o === undefined) {
      const part = V === 'all' ? unionOf(parts) : vargaPartition(V, DEFAULT_CALC_SETTINGS)
      o = piecesOf(f, SEVEN_PLANET_IDS.flatMap((G) => crossingsOf(f, G, part)))
      vPieces.set(V, o)
    }
    return o
  }
  for (const p of SEVEN_PLANET_IDS) {
    const mt = MOOLATRIKONA[p]
    const mtCuts: Partition = { kind: 'sign', offsets: (s) => (s === mt.sign ? [0, mt.from, mt.to].filter((x, i) => i === 0 || (x > 0 && x < 30)) : [0]) }
    const cells = unionOf(sv.moolatrikonaScope === 'd1Degrees' ? [...parts, mtCuts] : parts)
    const scoresOn = (V: VargaKey | 'all', read: (r: { total: number; byVarga: number[] }) => number): Set<number> => {
      const values = new Set<number>()
      for (const piece of piecesFor(V)) {
        for (const [lo, hi] of touchedCells(cells, pieceArc(f, piece, p))) values.add(read(saptavargaja(p, { ...piece.lons, [p]: norm((lo + hi) / 2) }, sv)))
      }
      return values
    }
    SAPTAVARGA_KEYS.forEach((V, i) => {
      if (scoresOn(V, (r) => r.byVarga[i] as number).size > 1) flag(`saptavargaja.${V}`, p)
    })
    if (scoresOn('all', (r) => r.total).size > 1) flag('saptavargaja', p)
  }

  // Abda and Māsa (§B3.4): the lords on each piece of the window between the turns of the local mean date
  // floor(t + 0.5 + λ/360) + k (k's turns: bisected between samples where it differs)
  const cuts = new Set<number>()
  const lam = f.geo.lon
  for (let n = Math.floor(f.U0 + 0.5 + lam / 360); n - 0.5 - lam / 360 < f.U1; n++) if (inside(n - 0.5 - lam / 360)) cuts.add(n - 0.5 - lam / 360)
  for (let j = 0; j + 1 < f.samples.length; j++) {
    let a = (f.samples[j] as Sample).t
    let b = (f.samples[j + 1] as Sample).t
    const ka = kAt(a)
    if (kAt(b) === ka) continue
    for (let h = 0; h < STATION_HALVINGS; h++) {
      const m = (a + b) / 2
      if (kAt(m) === ka) a = m
      else b = m
    }
    cuts.add(b)
  }
  const ends = [f.U0, ...[...cuts].sort((a, b) => a - b), f.U1]
  const abda = new Set<SevenPlanetId>()
  const masa = new Set<SevenPlanetId>()
  const ahargana = new Set<number>()
  for (let i = 0; i + 1 < ends.length; i++) {
    const tm = ((ends[i] as number) + (ends[i + 1] as number)) / 2
    const l = aharganaLords(tm, lam, sb.abdaMasa.aharganaCount, kAt(tm))
    abda.add(l.abda)
    masa.add(l.masa)
    ahargana.add(l.ahargana)
  }
  if (abda.size > 1) for (const p of abda) flag('abda', p)
  if (masa.size > 1) for (const p of masa) flag('masa', p)
  // the Ahargaṇa itself (the context's `ahargana`): one count per piece, so it moves at every turn inside the window
  if (ahargana.size > 1) out.add('strength.ahargana')
  // the Moon's own Pakṣa value (§B3.2, the context's `moonPakshaBenefic`): the elongation e increases through the
  // window; it turns at 84° and 264° under ramanAshtami, at 180° and 360° under byNature, never under alwaysBenefic
  const moonMode = sb.paksha.moonMode
  if (moonMode !== 'alwaysBenefic') {
    const e: Fn = (t) => norm(siderealPosition(t, 'Mo', S, f.geo).lon - siderealPosition(t, 'Su', S, f.geo).lon)
    const e0 = e(f.U0)
    const turns = moonMode === 'ramanAshtami' ? [84, 264] : [180, 360]
    const next = turns.find((b) => e0 < b) ?? (turns[0] as number)
    if (transitionAfter(e, next, f.U0, MOON_STEP_DAYS) < f.U1) out.add('strength.moonPakshaBenefic')
  }
  // Vāra (§B3.4): the lords of the days of the walk's points
  const vara = new Set<SevenPlanetId>()
  for (const d of days.values()) if (d.vara !== null) vara.add(d.vara.lord)
  if (vara.size > 1) for (const p of vara) flag('vara', p)
  // Yuddha (§B3.6): the members of a pair that comes within the orb
  for (const { a, b } of wars) for (const p of [a, b]) flag('yuddha', p)
  return [...out]
}

// ---------------------------------------------------------------------------------------------------
// UT-7.1(d) State walk: the per-fact keys of karakas, arudhas, argala, ashtakavarga, dṛṣṭi and varga occupancy
// ---------------------------------------------------------------------------------------------------

/** UT-7.1(d) the grid's sub-steps per step of the samples (ten minutes on a 24-hour window). */
const STATE_SUBSTEPS = 6
/** UT-7.1(d) halvings of a cut's bisection on the interpolant. */
const STATE_HALVINGS = 50
/** UT-7.1(d) a piece's ends, read just inside it. */
const STATE_EPS = 1e-9

const INTERPOLANTS = new WeakMap<WindowFacts, Map<PlanetId, (t: JdUt) => number>>()

/** UT-7.1(d) `u_P`: the cubic Hermite interpolant of graha P's unwrapped longitude through the samples (λ and speed). */
function lonInterp(f: WindowFacts, P: PlanetId): (t: JdUt) => number {
  let m = INTERPOLANTS.get(f)
  if (m === undefined) {
    m = new Map()
    INTERPOLANTS.set(f, m)
  }
  const known = m.get(P)
  if (known !== undefined) return known
  const ts = f.samples.map((s) => s.t)
  const v = f.samples.map((s) => s.bodies[P].speedLon)
  const u: number[] = []
  for (const s of f.samples) {
    const prev = u[u.length - 1]
    u.push(prev === undefined ? s.bodies[P].lon : prev + wrap180(s.bodies[P].lon - prev))
  }
  const g = (t: JdUt): number => {
    let lo = 0
    let hi = ts.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if ((ts[mid] as number) <= t) lo = mid
      else hi = mid
    }
    const t0 = ts[lo] as number
    const h = (ts[hi] as number) - t0
    const x = (t - t0) / h
    const x2 = x * x
    const x3 = x2 * x
    return (
      (2 * x3 - 3 * x2 + 1) * (u[lo] as number) +
      (x3 - 2 * x2 + x) * h * (v[lo] as number) +
      (3 * x2 - 2 * x3) * (u[hi] as number) +
      (x3 - x2) * h * (v[hi] as number)
    )
  }
  m.set(P, g)
  return g
}

/** UT-7.1(d) the nine grahas' longitudes at t, from their interpolants. */
function lonsAt(f: WindowFacts, t: JdUt): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const P of PLANET_IDS) out[P] = norm(lonInterp(f, P)(t))
  return out
}

/** UT-7.1(d) grid: the samples, each step cut in STATE_SUBSTEPS equal sub-steps, and the stations of `bodies`. */
function stateGrid(f: WindowFacts, bodies: readonly PlanetId[]): JdUt[] {
  const out: JdUt[] = []
  for (let j = 0; j + 1 < f.samples.length; j++) {
    const a = (f.samples[j] as Sample).t
    const b = (f.samples[j + 1] as Sample).t
    for (let k = 0; k < STATE_SUBSTEPS; k++) out.push(a + ((b - a) * k) / STATE_SUBSTEPS)
  }
  out.push((f.samples[f.samples.length - 1] as Sample).t)
  for (const P of bodies) for (const st of f.arcs[P].stations) if (f.U0 < st && st < f.U1) out.push(st)
  return [...new Set(out)].sort((a, b) => a - b)
}

/** UT-7.1(d) the instants in (U0, U1) at which g reaches a boundary of `part`: g is monotonic between grid points. */
function gridCrossings(f: WindowFacts, g: (t: JdUt) => number, grid: readonly JdUt[], part: Partition): JdUt[] {
  const out: JdUt[] = []
  for (let i = 0; i + 1 < grid.length; i++) {
    const ta = grid[i] as number
    const tb = grid[i + 1] as number
    const ua = g(ta)
    const ub = g(tb)
    const up = ub > ua
    for (const B of boundariesWithin(part, Math.min(ua, ub), Math.max(ua, ub))) {
      let x = ta
      let y = tb
      for (let k = 0; k < STATE_HALVINGS; k++) {
        const m = (x + y) / 2
        if (up ? g(m) >= B : g(m) < B) y = m
        else x = m
      }
      const t = (x + y) / 2
      if (f.U0 < t && t < f.U1) out.push(t)
    }
  }
  return out
}

/** UT-7.1(d) the instants in [a, b] at which h changes sign, on the grid points inside (h monotonic between them). */
function gridRoots(h: (t: JdUt) => number, a: JdUt, b: JdUt, grid: readonly JdUt[]): JdUt[] {
  const pts = [a, ...grid.filter((t) => a < t && t < b), b]
  const out: JdUt[] = []
  for (let i = 0; i + 1 < pts.length; i++) {
    let x = pts[i] as number
    let y = pts[i + 1] as number
    const hx = h(x)
    if (sign0(hx) === sign0(h(y)) || hx === 0) continue
    for (let k = 0; k < STATE_HALVINGS; k++) {
      const m = (x + y) / 2
      if (sign0(h(m)) === sign0(hx)) x = m
      else y = m
    }
    out.push((x + y) / 2)
  }
  return out
}

const LAGNA_AT = new WeakMap<WindowFacts, Map<JdUt, { lagna: number; mc: number; armc: number }>>()

/** The Lagna, MC and ARMC at t (the chart's call), once per instant. */
function lagnaRecAt(f: WindowFacts, t: JdUt): { lagna: number; mc: number; armc: number } {
  let m = LAGNA_AT.get(f)
  if (m === undefined) {
    m = new Map()
    LAGNA_AT.set(f, m)
  }
  let r = m.get(t)
  if (r === undefined) {
    r = lagnaAndMc(t, f.geo, f.settings)
    m.set(t, r)
  }
  return r
}

/** The Lagna's longitude at t (the chart's call), once per instant. */
function lagnaLonAt(f: WindowFacts, t: JdUt): number {
  return lagnaRecAt(f, t).lagna
}

/**
 * UT-7.1(d) Lagna walk: the flips in (U0, U1), sorted, and the Lagna's direction (+1 increasing, −1 decreasing) on each
 * interval between [U0, the flips, U1]: `dirs[i]` holds from the i-th point to the next.
 */
interface LagnaFlips {
  flips: JdUt[]
  dirs: number[]
}

const LAGNA_FLIPS = new WeakMap<WindowFacts, LagnaFlips>()

/**
 * UT-7.1(d) the flips: the instants at which the ARMC θ reaches a root of `sin θ = −cos ε·cos φ / (sin φ·sin ε)` (ε SE's
 * true obliquity at the window's midpoint), found on the step of the samples over which θ, unwrapped increasing from
 * the step's start, passes it (50 halvings); none where |φ| < 90° − ε. The direction on each interval between them is
 * the sign of `h(θ) = cos ε·cos φ + sin φ·sin ε·sin θ` at its midpoint.
 */
function lagnaFlips(f: WindowFacts): LagnaFlips {
  const known = LAGNA_FLIPS.get(f)
  if (known !== undefined) return known
  const rad = Math.PI / 180
  const phi = f.geo.lat * rad
  const eps = trueObliquity((f.U0 + f.U1) / 2) * rad
  const ratio = -(Math.cos(eps) * Math.cos(phi)) / (Math.sin(phi) * Math.sin(eps))
  const flips: JdUt[] = []
  if (Math.abs(ratio) < 1) {
    const r = Math.asin(ratio) / rad
    const roots = [norm(r), norm(180 - r)]
    for (let j = 0; j + 1 < f.samples.length; j++) {
      const a = (f.samples[j] as Sample).t
      const b = (f.samples[j + 1] as Sample).t
      const th0 = lagnaRecAt(f, a).armc
      const up = (t: JdUt): number => th0 + norm(lagnaRecAt(f, t).armc - th0)
      const thb = up(b)
      for (const root of roots) {
        for (let target = th0 + norm(root - th0); target <= thb; target += 360) {
          if (target === th0) continue
          let x = a
          let y = b
          for (let k = 0; k < STATE_HALVINGS; k++) {
            const m = (x + y) / 2
            if (up(m) >= target) y = m
            else x = m
          }
          const t = (x + y) / 2
          if (f.U0 < t && t < f.U1) flips.push(t)
        }
      }
    }
    flips.sort((p, q) => p - q)
  }
  const ends = [f.U0, ...flips, f.U1]
  const dirs: number[] = flips.length === 0 ? [1] : []
  for (let i = 0; flips.length > 0 && i + 1 < ends.length; i++) {
    const th = lagnaRecAt(f, ((ends[i] as number) + (ends[i + 1] as number)) / 2).armc * rad
    dirs.push(Math.cos(eps) * Math.cos(phi) + Math.sin(phi) * Math.sin(eps) * Math.sin(th) < 0 ? -1 : 1)
  }
  const out = { flips, dirs }
  LAGNA_FLIPS.set(f, out)
  return out
}

/**
 * UT-7.1(d) Λ: the signs of varga K the Lagna takes in [ta, tb). The walk's points are ta, the samples and the flips
 * between, and tb; on each step the Lagna moves from its value at the start (the MC + 180° at a flip) to its value at
 * the end (the MC at a flip) in the direction of its interval, by the travel in [0°, 360°) that way. With no flip (the
 * Lagna always increases) this is the arc [λ(ta), λ(tb)) unwrapped increasing step by step.
 */
function lagnaSignsOver(f: WindowFacts, K: VargaKey, ta: JdUt, tb: JdUt): number[] {
  const part = vargaPartition(K, f.settings)
  const out = new Set<number>()
  const add = (arc: Arc): void => {
    for (const [lo, hi] of touchedCells(part, arc)) out.add(vargaSign(norm((lo + hi) / 2), K, f.settings))
  }
  const { flips, dirs } = lagnaFlips(f)
  if (flips.length === 0) {
    const pts = [ta, ...f.samples.map((s) => s.t).filter((t) => ta < t && t < tb), tb]
    const l0 = lagnaLonAt(f, ta)
    let u = l0
    for (let i = 0; i + 1 < pts.length; i++) u += norm(lagnaLonAt(f, pts[i + 1] as number) - lagnaLonAt(f, pts[i] as number))
    add({ kind: 'direct', u0: l0, u1: u, lo: l0, hi: u, stations: [], startLon: l0, endLon: norm(u) })
    return [...out]
  }
  const inside = flips.filter((t) => ta < t && t < tb)
  const pts = [...new Set([ta, ...f.samples.map((s) => s.t).filter((t) => ta < t && t < tb), ...inside, tb])].sort((p, q) => p - q)
  const isFlip = new Set(flips)
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i] as number
    const b = pts[i + 1] as number
    const va = isFlip.has(a) ? norm(lagnaRecAt(f, a).mc + 180) : lagnaLonAt(f, a)
    const vb = isFlip.has(b) ? lagnaRecAt(f, b).mc : lagnaLonAt(f, b)
    const mid = (a + b) / 2
    let k = 0
    while (k < flips.length && (flips[k] as number) <= mid) k++
    if (dirs[k] === -1) {
      const u1 = va - norm(va - vb)
      add({ kind: 'retro', u0: va, u1, lo: u1, hi: va, stations: [], startLon: va, endLon: vb })
    } else {
      const u1 = va + norm(vb - va)
      add({ kind: 'direct', u0: va, u1, lo: va, hi: u1, stations: [], startLon: va, endLon: vb })
    }
  }
  return [...out]
}

/** UT-7.1(d) a state: a piece [ta, tb) between two cuts, with the nine grahas' longitudes at its midpoint. */
interface SignState {
  ta: JdUt
  tb: JdUt
  lons: Record<PlanetId, number>
}

const STATES = new WeakMap<WindowFacts, Map<string, SignState[]>>()

/**
 * UT-7.1(d) the states of varga K: [U0, U1) cut where some graha reaches a part boundary of K (so every graha's K sign
 * holds on each piece), and at the `extra` instants (`tag` names them for the memo).
 */
function statesOf(f: WindowFacts, K: VargaKey, extra: readonly JdUt[] = [], tag = ''): SignState[] {
  let m = STATES.get(f)
  if (m === undefined) {
    m = new Map()
    STATES.set(f, m)
  }
  const id = `${K}|${tag}`
  const known = m.get(id)
  if (known !== undefined) return known
  const part = vargaPartition(K, f.settings)
  const grid = stateGrid(f, PLANET_IDS)
  const cuts = new Set<number>(extra.filter((t) => f.U0 < t && t < f.U1))
  for (const P of PLANET_IDS) for (const t of gridCrossings(f, lonInterp(f, P), grid, part)) cuts.add(t)
  const ends = [f.U0, ...[...cuts].sort((a, b) => a - b), f.U1]
  const out: SignState[] = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const ta = ends[i] as number
    const tb = ends[i + 1] as number
    out.push({ ta, tb, lons: lonsAt(f, (ta + tb) / 2) })
  }
  m.set(id, out)
  return out
}

/** A graha's place in varga K for the ārūḍhas (jaimini-misc §7.4): its K sign and `vargaDeg` (D1: sign and degrees). */
function placesIn(lons: Record<PlanetId, number>, K: VargaKey, S: CalcSettings): Record<PlanetId, ArudhaPlace> {
  const out = {} as Record<PlanetId, ArudhaPlace>
  for (const P of PLANET_IDS) {
    if (K === 'D1') {
      const { sign, deg } = splitLongitude(lons[P])
      out[P] = { sign, deg }
      continue
    }
    const v = vargaPosition(lons[P], K, S)
    if (v.vargaDeg === undefined) throw internal(`${K} position of ${P} has no vargaDeg`)
    out[P] = { sign: v.sign, deg: v.vargaDeg }
  }
  return out
}

/** The values each key takes over the walk; a key is flagged when it takes more than one. */
class KeyValues {
  private readonly m = new Map<string, Set<string>>()
  add(key: string, value: string): void {
    let s = this.m.get(key)
    if (s === undefined) {
      s = new Set()
      this.m.set(key, s)
    }
    s.add(value)
  }
  varies(key: string): boolean {
    return (this.m.get(key)?.size ?? 0) > 1
  }
  flagged(): string[] {
    return [...this.m].filter(([, s]) => s.size > 1).map(([k]) => k)
  }
}

/** Co-lord rule 5 (or its fallback) decided: the resolution reads the continuous `vargaDeg` (jaimini-misc §7.3). */
function byDegrees(c: CoLordResolution): boolean {
  return c.rule === 5 || c.rule === 'fallback'
}

/**
 * UT-7.1(d) the place variants of a state: its midpoint's; when a co-lord is decided by the degrees there, also those at
 * the piece's ends and at the grid points inside it (rule 5 reads `vargaDeg`, which moves on the piece). `colords`: the
 * two resolutions of every variant; `places`: one variant per distinct pair of lords (the signs hold on the piece, so
 * the padas differ only by the lords). On a candidate span whose chart lists neither co-lord key of K, the midpoint's
 * alone: the co-lords then hold all day (UT-6.4 `within`), so every variant has the midpoint's lords and rules.
 */
function placeVariants(
  f: WindowFacts,
  st: SignState,
  K: VargaKey,
  grid: readonly JdUt[],
): { colords: [CoLordResolution, CoLordResolution][]; places: Record<PlanetId, ArudhaPlace>[] } {
  const S = f.settings
  const mid = placesIn(st.lons, K, S)
  const atMid: [CoLordResolution, CoLordResolution] = [coLordFromPlaces(7, mid, S), coLordFromPlaces(10, mid, S)]
  const colords: [CoLordResolution, CoLordResolution][] = [atMid]
  const byLords = new Map<string, Record<PlanetId, ArudhaPlace>>([[`${atMid[0].lord}|${atMid[1].lord}`, mid]])
  const coLordsMove = f.within === undefined || f.within.has(`arudhas.${K}.colord.scorpio`) || f.within.has(`arudhas.${K}.colord.aquarius`)
  if (coLordsMove && (byDegrees(atMid[0]) || byDegrees(atMid[1]))) {
    for (const t of [st.ta + STATE_EPS, ...grid.filter((x) => st.ta < x && x < st.tb), st.tb - STATE_EPS]) {
      const pl = placesIn(lonsAt(f, t), K, S)
      const c: [CoLordResolution, CoLordResolution] = [coLordFromPlaces(7, pl, S), coLordFromPlaces(10, pl, S)]
      colords.push(c)
      const id = `${c[0].lord}|${c[1].lord}`
      if (!byLords.has(id)) byLords.set(id, pl)
    }
  }
  return { colords, places: [...byLords.values()] }
}

/**
 * UT-7.2 `karakas.<role>`, `karakas.<P>.advancement`, `karakas.karakamsha` and the record key `karakas` (jaimini-misc
 * §6). The pieces: [U0, U1) cut where a participant changes sign or navāṃśa part, or two participants' advancements
 * cross (h = adv_p − adv_q reaches 0; ±1″ too under `arcsecond`), each assignment read at the piece's midpoint.
 */
function karakaKeys(f: WindowFacts): string[] {
  const S = f.settings
  const { scheme, tiePrecision } = S.jaimini.karaka
  const parts = karakaParticipants(scheme)
  const names = karakaNames(scheme)
  const out = new Set<string>()
  for (const p of parts) if (f.arcs[p].hi !== f.arcs[p].lo) out.add(`karakas.${p}.advancement`)
  const grid = stateGrid(f, parts)
  const d9 = vargaPartition('D9', S)
  const signCuts = new Set<number>()
  const cuts = new Set<number>()
  for (const p of parts) {
    for (const t of gridCrossings(f, lonInterp(f, p), grid, SIGNS)) signCuts.add(t)
    for (const t of gridCrossings(f, lonInterp(f, p), grid, d9)) cuts.add(t)
  }
  const adv = (p: PlanetId, t: JdUt): number => karakaAdvancement(p, norm(lonInterp(f, p)(t)))
  const levels = tiePrecision === 'arcsecond' ? [-1 / 3600, 0, 1 / 3600] : [0]
  const ends = [f.U0, ...[...signCuts].sort((a, b) => a - b), f.U1]
  for (let i = 0; i + 1 < ends.length; i++) {
    const a = (ends[i] as number) + STATE_EPS
    const b = (ends[i + 1] as number) - STATE_EPS
    for (let x = 0; x < parts.length; x++) {
      for (let y = x + 1; y < parts.length; y++) {
        const p = parts[x] as PlanetId
        const q = parts[y] as PlanetId
        for (const c of levels) for (const t of gridRoots((tt) => adv(p, tt) - adv(q, tt) - c, a, b, grid)) cuts.add(t)
      }
    }
  }
  for (const t of signCuts) cuts.add(t)
  const all = [f.U0, ...[...cuts].filter((t) => f.U0 < t && t < f.U1).sort((a, b) => a - b), f.U1]
  const kv = new KeyValues()
  const record = (r: KarakasResult, lons: Record<PlanetId, number>): void => {
    for (const name of names) {
      const ps = r.assignments.filter((x) => x.karaka === name && x.planet !== null).map((x) => x.planet as PlanetId)
      kv.add(`karakas.${name}`, PLANET_IDS.filter((p) => ps.includes(p)).join(','))
    }
    kv.add('karakas.karakamsha', JSON.stringify(karakamshaOf(r, lons, S).candidates))
  }
  for (let i = 0; i + 1 < all.length; i++) {
    const lons = lonsAt(f, ((all[i] as number) + (all[i + 1] as number)) / 2)
    record(charaKarakas(lons, S), lons)
    if (tiePrecision !== 'arcsecond') continue
    // within 1″ of a tie at the midpoint: the pair tied, and in either order (conservative)
    const a0: Partial<Record<PlanetId, number>> = {}
    for (const p of parts) a0[p] = karakaAdvancement(p, lons[p])
    for (let x = 0; x < parts.length; x++) {
      for (let y = x + 1; y < parts.length; y++) {
        const p = parts[x] as PlanetId
        const q = parts[y] as PlanetId
        const ap = a0[p] as number
        if (Math.abs(ap - (a0[q] as number)) >= 1 / 3600) continue
        for (const aq of [ap, ap - 2 / 3600, ap + 2 / 3600]) record(karakasFromAdvancement({ ...a0, [q]: aq }, scheme, tiePrecision), lons)
      }
    }
  }
  for (const k of kv.flagged()) out.add(k)
  if (out.size > 0) out.add('karakas')
  return [...out]
}

/**
 * UT-7.2 `arudhas.<K>.A<n>` (the pada's sign and whether the 10th was taken), `.A<n>.lord`, `arudhas.<K>.UL`,
 * `arudhas.<K>.colord.scorpio` / `.aquarius` for every K of `arudhas.byVarga`, and the record key `arudhas`: the
 * state walk of K, each place variant with each sign of Λ.
 */
function arudhaKeys(f: WindowFacts, chart: BaseChart): string[] {
  const S = f.settings
  const out = new Set<string>()
  const by = chart.arudhas.byVarga ?? { D1: chart.arudhas }
  const grid = stateGrid(f, PLANET_IDS)
  for (const K of Object.keys(by) as VargaKey[]) {
    const kv = new KeyValues()
    const lagnaKeys = [`arudhas.${K}.UL`]
    for (let n = 1; n <= 12; n++) lagnaKeys.push(`arudhas.${K}.A${n}`, `arudhas.${K}.A${n}.lord`)
    // on a candidate span, only the keys of K the chart lists (UT-6.4 `within`): none, no walk; all moved, the walk ends
    const kept = f.within === undefined ? undefined : [...f.within].filter((k) => k.startsWith(`arudhas.${K}.`))
    if (kept !== undefined && kept.length === 0) continue
    let lagnaDone = false
    for (const st of statesOf(f, K)) {
      if (kept !== undefined && kept.every((k) => kv.varies(k))) break
      const signs = lagnaDone ? [] : lagnaSignsOver(f, K, st.ta, st.tb)
      const v = placeVariants(f, st, K, grid)
      for (const [sc, aq] of v.colords) {
        kv.add(`arudhas.${K}.colord.scorpio`, `${sc.lord}:${sc.rule}`)
        kv.add(`arudhas.${K}.colord.aquarius`, `${aq.lord}:${aq.rule}`)
      }
      for (const pl of v.places) {
        for (const L of signs) {
          const set = arudhaSetFromPlaces(L, pl, S)
          for (const p of set.padas) {
            kv.add(`arudhas.${K}.A${p.house}`, `${p.sign}:${p.exceptionApplied}`)
            kv.add(`arudhas.${K}.A${p.house}.lord`, p.lordUsed)
          }
          kv.add(`arudhas.${K}.UL`, `${set.ul}:${set.ulHouse}`)
        }
      }
      lagnaDone = lagnaKeys.every((k) => kv.varies(k))
    }
    for (const k of kv.flagged()) out.add(k)
  }
  if (out.size > 0) out.add('arudhas')
  return [...out]
}

/**
 * UT-7.2 the D1 state keys: `argala.<R>`, `argala.<R>.<a>/<b>` and `argala` (when the chart has `argala`); the
 * Aṣṭakavarga's values (`ashtakavarga.*`, never a raw BAV total) and `ashtakavarga`; `dignity.aspects.<X>.full` and
 * `.partial`. The D1 state walk, cut also where the elongation reaches 180°·k (the Moon's nature).
 */
function d1StateKeys(f: WindowFacts, chart: BaseChart): string[] {
  const S = f.settings
  const uMo = lonInterp(f, 'Mo')
  const uSu = lonInterp(f, 'Su')
  const grid = stateGrid(f, PLANET_IDS)
  const phase = gridCrossings(f, (t) => uMo(t) - uSu(t), grid, { kind: 'uniform', num: 180, den: 1 })
  const withArgala = (chart as { argala?: unknown }).argala !== undefined
  const kv = new KeyValues()
  // each contributor's distinct prastāra columns over the states, for the cell keys of IR-AV §6.5
  const columns = Object.fromEntries(AV_CONTRIBUTORS.map((C) => [C, new Map<string, readonly (readonly number[])[]>()])) as Record<
    (typeof AV_CONTRIBUTORS)[number],
    Map<string, readonly (readonly number[])[]>
  >
  for (const st of statesOf(f, 'D1', phase, 'phase')) {
    const signs = {} as Record<PlanetId, number>
    for (const P of PLANET_IDS) signs[P] = splitLongitude(st.lons[P]).sign
    const lagnas = lagnaSignsOver(f, 'D1', st.ta, st.tb)
    // dṛṣṭi on each graha's sign and on the Lagna's
    const asp = grahaAspects(signs, S)
    const onSign = (X: PointId, to: number): void => {
      const recs = asp.filter((a) => a.toSign === to && a.from !== X)
      kv.add(`dignity.aspects.${X}.full`, recs.filter((a) => a.grade === 1).map((a) => a.from).join(','))
      kv.add(`dignity.aspects.${X}.partial`, recs.filter((a) => a.grade < 1).map((a) => `${a.from}:${a.grade}`).join(','))
    }
    for (const P of PLANET_IDS) onSign(P, signs[P])
    for (const L of lagnas) onSign('As', L)
    // the Aṣṭakavarga from the D1 signs and the Lagna's
    for (const L of lagnas) {
      const av = computeAshtakavarga({ ...signs, As: L }, S, [])
      for (const T of SEVEN_PLANET_IDS) {
        for (let s = 0; s < 12; s++) {
          kv.add(`ashtakavarga.bav.${T}.${s}`, String(av.bav[T][s]))
          kv.add(`ashtakavarga.trikona.${T}.${s}`, String(av.trikona[T][s]))
          kv.add(`ashtakavarga.ekadhipatya.${T}.${s}`, String(av.ekadhipatya[T][s]))
        }
        kv.add(`ashtakavarga.trikona.${T}.total`, String(av.trikona[T].reduce((x, y) => x + y, 0)))
        kv.add(`ashtakavarga.ekadhipatya.${T}.total`, String(av.ekadhipatya[T].reduce((x, y) => x + y, 0)))
        const pi = av.pinda[T]
        kv.add(`ashtakavarga.pinda.${T}.rasi`, String(pi.rasi))
        kv.add(`ashtakavarga.pinda.${T}.graha`, String(pi.graha))
        kv.add(`ashtakavarga.pinda.${T}.shodhya`, String(pi.shodhya))
      }
      for (let s = 0; s < 12; s++) kv.add(`ashtakavarga.sav.${s}`, String(av.sav[s]))
      for (const C of AV_CONTRIBUTORS) {
        const column = SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])
        const json = JSON.stringify(column)
        kv.add(`ashtakavarga.prastara.${C}`, json)
        columns[C].set(json, column)
      }
    }
    if (!withArgala) continue
    // argalā: the natures at the midpoint (the Moon's holds on the piece); Mercury's both ways when the nearest
    // co-tenant decided it (that distance moves on the piece: conservative)
    const nat = computeNatures(st.lons, S.strength.common).result.byPlanet
    const malefic = {} as Record<PlanetId, boolean>
    for (const P of PLANET_IDS) malefic[P] = P === 'Ra' || P === 'Ke' ? true : nat[P].nature === 'malefic'
    const tie = nat.Me.ruleId === 'mercury-tie-nearest' || nat.Me.ruleId === 'mercury-tie-nearest-equidistant'
    const natures = tie ? [malefic, { ...malefic, Me: !malefic.Me }] : [malefic]
    const reps = placeVariants(f, st, 'D1', grid).places
    for (const L of lagnas) {
      const als = new Set(reps.map((pl) => arudhaSetFromPlaces(L, pl, S).al))
      for (const al of als) {
        for (const m of natures) {
          const r = computeArgala({ lagnaSign: L, alSign: al, signs, malefic: m, settings: S.points.argala })
          for (const at of r.byReference) {
            kv.add(`argala.${at.reference}`, JSON.stringify(at))
            for (const e of at.entries) kv.add(`argala.${at.reference}.${e.houses.join('/')}`, JSON.stringify(e))
          }
        }
      }
    }
  }
  const out = kv.flagged()
  // IR-AV §6.5 (ruling C9): `ashtakavarga.prastara.<T>.<C>.<s>` iff that bindu differs between two of C's columns, so
  // a cell the tables fix for the whole day is not listed; `prastara.<C>` is their union
  for (const C of AV_CONTRIBUTORS) {
    const [first, ...rest] = columns[C].values()
    if (first === undefined) continue
    SEVEN_PLANET_IDS.forEach((T, i) => {
      for (let s = 0; s < 12; s++) if (rest.some((col) => col[i]?.[s] !== first[i]?.[s])) out.push(`ashtakavarga.prastara.${T}.${C}.${s}`)
    })
  }
  if (out.some((k) => k.startsWith('ashtakavarga.'))) out.push('ashtakavarga')
  if (out.some((k) => k.startsWith('argala.'))) out.push('argala')
  return out
}

/** UT-7.2 `vargas.<K>.occupants.<s>`: the nine grahas whose K sign is s (s = 0..11), for every K of `vargas.charts`. */
function occupancyKeys(f: WindowFacts, chart: BaseChart): string[] {
  const S = f.settings
  const out: string[] = []
  for (const K of Object.keys(chart.vargas.charts) as VargaKey[]) {
    if (!lists(f, new RegExp(`^vargas\\.${K}\\.occupants\\.`))) continue // UT-6.4 `within`
    const kv = new KeyValues()
    for (const st of statesOf(f, K)) {
      const signOf = {} as Record<PlanetId, number>
      for (const P of PLANET_IDS) signOf[P] = K === 'D1' ? splitLongitude(st.lons[P]).sign : vargaSign(st.lons[P], K, S)
      for (let s = 0; s < 12; s++) kv.add(`vargas.${K}.occupants.${s}`, PLANET_IDS.filter((P) => signOf[P] === s).join(','))
    }
    out.push(...kv.flagged())
  }
  return out
}

/** UT-7.2 the keys of the state walk (UT-7.1(d)). */
function stateKeys(f: WindowFacts, chart: BaseChart): string[] {
  return [
    ...(lists(f, /^karakas\./) ? karakaKeys(f) : []),
    ...(lists(f, /^arudhas\./) ? arudhaKeys(f, chart) : []),
    ...(lists(f, /^(argala|ashtakavarga|dignity\.aspects)\./) ? d1StateKeys(f, chart) : []),
    ...(lists(f, /^vargas\.D\d+\.occupants\./) ? occupancyKeys(f, chart) : []),
  ]
}

/** UT-7.2 `panchanga.topocentric`: pada, karaṇa and yoga walks on the chart's topocentric Sun and Moon. */
function topocentricFlag(f: WindowFacts): boolean {
  const S = f.settings
  if (walkFlags(PADAS, f.arcs.Mo, (x) => String(nakshatraOf(x).padaIndex))) return true
  const first = f.samples[0] as Sample
  const last = f.samples[f.samples.length - 1] as Sample
  const increasing = (a: number, b: number): Arc => {
    const u1 = a + norm(b - a)
    return { kind: 'direct', u0: a, u1, lo: a, hi: u1, stations: [], startLon: a, endLon: b }
  }
  const E0 = norm(first.bodies.Mo.lon - first.bodies.Su.lon)
  const E1 = norm(last.bodies.Mo.lon - last.bodies.Su.lon)
  if (walk(KARANAS, increasing(E0, E1), (x) => String(Math.floor(x / 6))).size > 1) return true
  // the yoga keeps the calendar basis (panchanga §8.2): topocentric bodies under the calendar ayanamsa
  const cal = calendarSettings(S)
  const topoCal: CalcSettings = { ...cal, core: { ...cal.core, positions: S.core.positions } }
  const Y = (t: number): number => norm(siderealPosition(t, 'Mo', topoCal, f.geo).lon + siderealPosition(t, 'Su', topoCal, f.geo).lon)
  return walk(YOGAS, increasing(Y(f.U0), Y(f.U1)), (x) => String(Math.floor((x * 3) / 40))).size > 1
}

/** UT-7: the sorted, de-duplicated indeterminate keys of a chart computed in the window. */
export function indeterminateKeys(f: WindowFacts, chart: BaseChart): string[] {
  const all = new Set<string>([...alwaysKeys(chart), ...conditionalKeys(f, chart)])
  return [...all].sort()
}

// ---------------------------------------------------------------------------------------------------
// UT-10.6 seam
// ---------------------------------------------------------------------------------------------------

/** The parts of the unknown-time seam (UT-10.6), from one window computation. */
export interface UnknownTimeExtension {
  /**
   * UT-11, set before every other extension seam so that they can read it. Its `vimshopakaDayRange` (IR-BT VA2) is set
   * by the first `varying` or `indeterminate` call, with the base keys.
   */
  unknownTime: UnknownTimeResult
  /**
   * UT-10.6 step 2: the UT-7 keys of the fields the yogas facts read (yogas §4), from the base chart and `natures`:
   * `alwaysKeys` of the chart so far (the Lagna's `lagna` among them) and `baseConditionalKeys`. Call after the natures
   * seam; the base keys are computed once and reused by `indeterminate`.
   */
  varying: (chart: BaseChart) => ReadonlySet<string>
  /** UT-7 keys of the finished chart: call after every other seam (the always-flagged list names the seam fields). */
  indeterminate: (chart: BaseChart) => string[]
  /**
   * UT-6.4: sets `indeterminate` and `arcs` of every candidate of `unknownTime.dashaCandidates`, the window narrowed to
   * its `utWindow` (one evaluation per distinct span; the whole window reuses `keys`, the chart's). Call after
   * `indeterminate`.
   */
  candidateFacts: (chart: BaseChart, keys: readonly string[]) => void
  /** yogas §4.1: the catalog's facts over the window (`yogaWindow`), computed on the first call. */
  yogaWindow: () => YogaWindow
}

/** UT-6.4: a candidate span's end before U1 is read this much earlier (panchanga §9.1 root bracket, 10 ms). */
const SPAN_END_TOL_DAYS = 0.01 / 86400

/** The daśā environment of a window: the chart's settings, the SE daśā ephemeris and the calendar zone. */
function dashaEnv(settings: CalcSettings, geo: GeoPosition, zone: DashaCalendarZone | undefined, U0: JdUt, U1: JdUt): DashaEnv {
  return { settings, eph: seDashaEphemeris(settings, geo), zone, moon: moonFunction(settings, geo), U0, U1 }
}

/** dashas §1.2.2 zone of the chart without the birth instant (`birthUtcMs` belongs to one birth only). */
function zoneWithoutBirth(z: DashaCalendarZone): DashaCalendarZone {
  if (z.kind === 'clock') return { kind: 'clock', segments: z.segments }
  return z.kind === 'iana' ? { kind: 'iana', zone: z.zone } : { kind: 'fixed', offsetMinutes: z.offsetMinutes }
}

/** UT-3–UT-6 without a chart: the window, the working moment's record, the Moon lists and the daśā candidates. */
export interface UnknownTimeAlternatives {
  day: UnknownDay
  /**
   * The UT-4.2 record (`resolveUnknownTime`), TIME_UNKNOWN first, with the birthplace clock by its presence rule
   * (`withBirthplaceClock`, astro-core §4.4 LM-10 "Which charts"): the record `resolveChartTime` returns, so the same
   * as the chart's `time` and the `resolveTime` channel's.
   */
  time: TimeResolution
  moonSigns: UnknownTimeAlternative<SignIndex>[]
  moonNakshatras: UnknownTimeAlternative<number>[]
  dashaCandidates: DashaSeedCandidate[]
  unavailable: DashaUnavailable[]
}

/**
 * UT-3–UT-6 for an unknown-time input (`timeKnown === false`, a clock mode), without computing the chart. The record is
 * the one the chart and the `resolveTime` channel carry (`resolveChartTime`: the seam's record, then
 * `withBirthplaceClock`), so the UT-6.3 calendar zone, built from it as `chartUnknownTime` builds it from the chart's,
 * is the birthplace clock wherever the chart's is (SCOPE ruling 11: "The daśā calendar-year boundaries of such charts
 * follow the same clock"), and the candidates equal the chart's `unknownTime.dashaCandidates`.
 */
export function unknownTimeAlternatives(input: ChartInput, settings: CalcSettings): UnknownTimeAlternatives {
  assertTimeKnownField(input)
  if (input.timeKnown !== false || input.timeMode === 'ishtakala') {
    throw new TimeError('INVALID_INPUT', 'unknown-time alternatives need timeKnown: false and a clock time mode')
  }
  const { day, time: seamRecord, geo, moonSigns, moonNakshatras } = resolveUnknown(input, settings)
  const time = withBirthplaceClock(seamRecord, input, settings)
  const zone = zoneWithoutBirth(dashaCalendarZone(input, time))
  const { candidates, unavailable } = dashaCandidates(moonNakshatras, dashaEnv(settings, geo, zone, day.U0, day.U1))
  return { day, time, moonSigns, moonNakshatras, dashaCandidates: candidates, unavailable }
}

/**
 * UT-10.6: the unknown-time seam, run before every other seam. Undefined for a known time (the chart then has neither
 * `indeterminate` nor `unknownTime`, UT-10.4). For an unknown time: the UT-11 record, and the UT-7 keys as a function of
 * the finished chart, from the same window and working moment as `resolveUnknownTime`. Reads only the context (the base
 * chart's quantities), never another seam's result.
 */
export function chartUnknownTime(ctx: ChartContext): UnknownTimeExtension | undefined {
  if (ctx.input.timeKnown !== false) return undefined
  const { input, settings, geo } = ctx
  const day = unknownDay(input, settings)
  const facts = windowFacts(settings, geo, day.date, day.U0, day.U1)
  const zone = zoneWithoutBirth(dashaCalendarZone(input, ctx.time))
  const { candidates, unavailable } = dashaCandidates(facts.moonNakshatras, dashaEnv(settings, geo, zone, day.U0, day.U1))
  const arcs = {} as Record<PlanetId, GrahaArc>
  for (const p of PLANET_IDS) arcs[p] = reportArc(facts.arcs[p], facts.latRange[p])
  const vargaDegArcs = vargaDegArcsOf(facts, chartedVargaKeys(settings.vargas))
  const record: UnknownTimeResult = {
    anchor: day.anchor,
    anchorUsed: day.anchorUsed,
    fallback: day.fallback,
    noonResolution: day.anchorUsed === 'localNoon' ? day.noon.kind : null,
    civilDate: { ...day.date },
    workingJdUt: day.working,
    window: { start: day.U0, end: day.U1 },
    moonSigns: facts.moonSigns,
    moonNakshatras: facts.moonNakshatras,
    moonPadas: moonPadasOf(facts),
    varas: varaRuns(facts, dayWalk(facts), clockShiftAt(facts, input)),
    dashaCandidates: candidates,
    unavailable,
    arcs,
    vargaDegArcs,
    ayanamsaRange: ayanamsaRangeOf(settings, day.U0, day.U1),
  }
  // the base conditional keys, once per chart: they read only the base chart and `natures` (UT-10.6); VA2's day range
  // (IR-BT §6.1) comes from the same vimśopaka walk and joins the record then
  let base: { keys: readonly string[]; natures: boolean } | undefined
  const baseOf = (chart: BaseChart): readonly string[] => {
    const natures = chart.natures !== undefined
    if (base === undefined) {
      const b = baseConditional(facts, chart)
      base = { keys: b.keys, natures }
      record.vimshopakaDayRange = b.vimshopakaDayRange()
    } else if (base.natures !== natures) throw internal('the base keys were computed before the natures seam')
    return base.keys
  }
  let window: YogaWindow | undefined
  return {
    varying: (chart) => new Set([...alwaysKeys(chart), ...baseOf(chart)]),
    yogaWindow: () => (window ??= yogaWindow(facts)),
    indeterminate: (chart) => {
      const base = baseOf(chart)
      return [...new Set([...alwaysKeys(chart), ...base, ...seamConditionalKeys(facts, chart, new Set(base))])].sort()
    },
    candidateFacts: (chart, keys) => {
      const within: ReadonlySet<string> = new Set(keys)
      const bySpan = new Map<string, { indeterminate: readonly string[]; arcs: Record<PlanetId, GrahaArc> }>()
      for (const c of candidates) {
        const { start, end } = c.utWindow
        const id = `${start}|${end}`
        let v = bySpan.get(id)
        if (v === undefined) {
          if (start === day.U0 && end === day.U1) v = { indeterminate: keys, arcs }
          else {
            // an end before U1 is a computed transition, which holds the next segment's element (panchanga §9.1: the
            // crossing lies in [end − 10 ms, end]): the span is read to end − 10 ms
            // only what the chart lists: a fact it leaves unlisted holds all day, so on the span (UT-6.4)
            const g: WindowFacts = { ...windowFacts(settings, geo, day.date, start, end < day.U1 ? end - SPAN_END_TOL_DAYS : end), within }
            const b = baseConditionalKeys(g, chart)
            const a = {} as Record<PlanetId, GrahaArc>
            for (const p of PLANET_IDS) a[p] = reportArc(g.arcs[p], g.latRange[p])
            const span = new Set([...alwaysKeys(chart), ...b, ...seamConditionalKeys(g, chart, new Set(b))])
            v = { indeterminate: [...span].filter((k) => within.has(k)).sort(), arcs: a }
          }
          bySpan.set(id, v)
        }
        c.indeterminate = [...v.indeterminate]
        c.arcs = {} as Record<PlanetId, GrahaArc>
        for (const p of PLANET_IDS) c.arcs[p] = { ...v.arcs[p], stations: [...v.arcs[p].stations] }
      }
    },
    unknownTime: record,
  }
}

// ---------------------------------------------------------------------------------------------------
// UT-12 cross-check window of a dump case
// ---------------------------------------------------------------------------------------------------

/** The UT-12 case window: the case's civil date at its fixed offset, a 1-day window and its anchor. */
export interface CaseWindow {
  date: CivilDate
  U0: JdUt
  U1: JdUt
  anchor: UnknownTimeAnchor
  anchorUsed: UnknownTimeAnchor
  fallback: UnknownTimeFallback | null
  working: JdUt
  geo: GeoPosition
}

/** UT-12: o = tz_offset_hours; D = date of floor(jd_ut + 0.5 + o/24); U0 = JDN − 0.5 − o/24; U1 = U0 + 1. */
export function caseWindow(c: { jd_ut: number; lat: number; lon: number; alt: number; tz_offset_hours: number }, settings: CalcSettings): CaseWindow {
  const o = c.tz_offset_hours
  const x = c.jd_ut + 0.5 + o / 24
  const jdn = Math.floor(x)
  const date = civilDateOfJdn(jdn)
  const U0 = jdn - 0.5 - o / 24
  const U1 = U0 + 1
  const noon = U0 + 0.5
  const geo: GeoPosition = { lat: c.lat, lon: c.lon, elevation: c.alt, dateLineShift: dateLineShift(o * 60, c.lon) }
  const a = chooseAnchor(settings, date, { lat: c.lat, lon: c.lon, elevation: c.alt }, o * 60, U0, U1, noon)
  return { date, U0, U1, anchor: a.anchor, anchorUsed: a.anchorUsed, fallback: a.fallback, working: a.working, geo }
}

/**
 * UT-12 facts of a case: Moon lists, daśā candidates, the conditional keys of the case chart (in the window), and the
 * UT-5.1 vāras on the case's clock (the fixed offset: one date-line shift, `w.geo`'s, all window).
 */
export function caseUnknownFacts(
  w: CaseWindow,
  chart: BaseChart,
  offsetMinutes: number,
): {
  facts: WindowFacts
  moonPadas: UnknownTimeAlternative<number>[]
  varas: UnknownTimeAlternative<WeekdayIndex | null>[]
  candidates: DashaSeedCandidate[]
  unavailable: DashaUnavailable[]
  conditional: string[]
} {
  const s = chart.settings
  const facts = windowFacts(s, w.geo, w.date, w.U0, w.U1)
  const { candidates, unavailable } = dashaCandidates(facts.moonNakshatras, dashaEnv(s, w.geo, { kind: 'fixed', offsetMinutes }, w.U0, w.U1))
  const varas = varaRuns(facts, dayWalk(facts), () => w.geo.dateLineShift ?? 0)
  return { facts, moonPadas: moonPadasOf(facts), varas, candidates, unavailable, conditional: conditionalKeys(facts, chart).sort() }
}
