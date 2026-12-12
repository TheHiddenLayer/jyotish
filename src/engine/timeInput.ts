/**
 * Birth moments given other than as a clock reading, resolved to an instant before, and instead of, `resolveTime`
 * (spec astro-core §4.1.1; plan E4c, plan-fixes E4 item 6). W1 owner E4c. The only such mode is iṣṭakāla
 * (`timeMode: 'ishtakala'`): ghaṭīs and vighaṭīs elapsed since the sunrise that begins the Vedic day of birth.
 * Julian-calendar input is deferred (SCOPE) and has no seam.
 *
 * The seam returns a `TimeResolution`, not a rewritten clock-mode input: an iṣṭakāla instant (sunrise + ghaṭīs +
 * vighaṭīs, any fraction of a vighaṭī) is not a whole second of wall time, so it could not be carried exactly through a
 * `LocalDateTime`. `resolveChartTime` (chart.ts) calls it for `computeChart` and for the `resolveTime` IPC channel.
 *
 * Rule ids IK-1 … IK-9 are those of astro-core §4.1.1; the external vectors are test/fixtures/external/E4c.json.
 */
import type {
  CalcSettings,
  ChartInput,
  ChartWarning,
  CivilDate,
  CivilDaySunrise,
  GeoPosition,
  IshtakalaGhatiUnit,
  IshtakalaResolution,
  JdUt,
  LocalDateTime,
  Place,
  TimeCandidate,
  TimeResolution,
} from '@shared/types'
import { ISHTAKALA_GHATI_MAX, ISHTAKALA_UNIT_PHRASES, SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import { formatUtcOffsetBody } from '@shared/format'
import { zoneRulesFor } from '@shared/tz'
import { sunriseOnCivilDate, sweDeltaTSeconds } from './ephemeris'
import { dateLineShift, placeGeo } from './math'
import { civilDaySunrise, vedicDayAt } from './vedicDay'
import {
  assertCivilDateInRange,
  civilDateKey,
  civilDateRangeText,
  formatCivilDate,
  HOUR_MS,
  isCivilDateInRange,
  isoOf,
  MIN_MS,
  TimeError,
  utcMsOfJdUt,
  utcMsToJd,
  validateCivilDate,
  wallPartsOfMs,
  type TimeErrorDetails,
} from './time/civil'
import { civilNoonOffset, clockSourceAt, effectiveOffsetFn, legalTerritoryAt, zoneReadingFn } from './time/lmt'
import { gapInfo, ianaZone, resolveOffsets, tzdataVersion, type OffsetFn, type Zone } from './time/zone'
import { legacyIdNotice } from './time/resolve'
import { backzoneLegalAt, backzoneOf, backzoneStandardOf, backzoneStandardOffset, historicalZoneBound } from './time/zoneTables'

const SOURCE = 'astro-core §4.1.1'
/** astro-core §4.7 ZR-2 (TIME_HISTORICAL_ZONE), extended to iṣṭakāla by §4.1.1 IK-8. */
const SOURCE_ZONE = 'astro-core §4.7'

// ---------------------------------------------------------------------------------------------------
// IK-3 … IK-5: the Vedic day of a civil date and the instant of a count (pure of zones; shared with the dump)
// ---------------------------------------------------------------------------------------------------

/** The sunrise `S` that begins the Vedic day `vedicDayDate` and the next sunrise `N` (null when missing). */
export interface IshtakalaDay {
  sunrise: JdUt | null
  /** Null when `sunrise` is null, or when that Vedic day has no next sunrise (polar). */
  nextSunrise: JdUt | null
}

/**
 * astro-core §4.1.1 IK-3: `S = sunriseOnCivilDate(date)` and `N = vedicDayAt(S).nextSunrise`, with the caller's
 * `geo` (its `dateLineShift` k is the place's, from the civil offset). Throws TimeError('INTERNAL') if
 * `vedicDayAt(S).sunrise` is not `S` bit for bit (astro-core §6.4.3 G4): that is an engine invariant, never a user
 * error.
 */
export function ishtakalaDay(date: CivilDate, geo: GeoPosition, settings: CalcSettings): IshtakalaDay {
  const sunrise = sunriseOnCivilDate(date.year, date.month, date.day, geo, settings)
  if (sunrise === null) return { sunrise: null, nextSunrise: null }
  const day = vedicDayAt(sunrise, geo, settings)
  if (day.sunrise !== sunrise) {
    throw new TimeError(
      'INTERNAL',
      `iṣṭakāla: the Vedic day at the sunrise of ${formatCivilDate(date)} (JD ${sunrise}) starts at ${String(day.sunrise)}`,
    )
  }
  return { sunrise, nextSunrise: day.nextSunrise }
}

/** An iṣṭakāla count measured against its Vedic day (astro-core §4.1.1 IK-4, IK-5). */
export interface IshtakalaCount {
  /** E = ghati·60 + vighati. */
  elapsedVighati: number
  /** L: the Vedic day in vighaṭīs of the unit ((N − S)·3600 for `mean24min`, 3600 for `dayFraction`). */
  dayVighati: number
  /** t, JD UT1. Meaningful only when `inRange`. */
  jdUt: JdUt
  /** IK-5: E < L and t < N (the half-open day [S, N)). */
  inRange: boolean
}

/**
 * astro-core §4.1.1 IK-4 and IK-5, evaluated exactly in the spec's order (IEEE doubles, JD in days). No ephemeris
 * call: the instant is not used unless `inRange`.
 */
export function ishtakalaInstant(sunrise: JdUt, nextSunrise: JdUt, ghati: number, vighati: number, unit: IshtakalaGhatiUnit): IshtakalaCount {
  const e = ghati * 60 + vighati
  let l: number
  let t: number
  switch (unit) {
    case 'mean24min':
      l = (nextSunrise - sunrise) * 3600
      t = sunrise + e / 3600
      break
    case 'dayFraction':
      l = 3600
      t = sunrise + (e / 3600) * (nextSunrise - sunrise)
      break
    default: {
      const never: never = unit
      throw new TimeError('INVALID_SETTINGS', `core.time.ishtakalaGhatiUnit: unknown unit ${String(never)}`)
    }
  }
  return { elapsedVighati: e, dayVighati: l, jdUt: t, inRange: e < l && t < nextSunrise }
}

// ---------------------------------------------------------------------------------------------------
// Formatting (astro-core §4.1.1 IK-8 message rules)
// ---------------------------------------------------------------------------------------------------

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/**
 * IK-8: a count E (vighaṭīs) as "<G> ghaṭī <V> vighaṭī": E rounded to 0.01 vighaṭī, G = floor(Er/60), V = Er − 60·G
 * printed with at most two decimals and no trailing zeros ("52 ghaṭī 11.25 vighaṭī", "60 ghaṭī 0 vighaṭī").
 */
export function formatGhatiVighati(e: number): string {
  const er = roundVighati(e)
  const g = Math.floor(er / 60)
  const v = (er - 60 * g).toFixed(2).replace(/\.?0+$/, '')
  return `${g} ghaṭī ${v} vighaṭī`
}

/** IK-8: a count of vighaṭīs rounded to 0.01 (floor(x·100 + 0.5)/100). */
function roundVighati(x: number): number {
  return Math.floor(x * 100 + 0.5) / 100
}

/**
 * IK-8 `<G> <V>` of an input count `E` in a Vedic day of `L` vighaṭīs: `formatGhatiVighati(E)` while E rounded stays
 * below L rounded; otherwise the count as entered, in plain decimal notation (`plainDecimal`), so that rounding never
 * prints a count as the length of its day or more (59 ghaṭī 59.995 vighaṭī under dayFraction is not
 * "60 ghaṭī 0 vighaṭī").
 */
export function formatCount(count: Pick<IshtakalaCount, 'elapsedVighati' | 'dayVighati'>, ghati: number, vighati: number): string {
  if (roundVighati(count.elapsedVighati) < roundVighati(count.dayVighati)) return formatGhatiVighati(count.elapsedVighati)
  return `${plainDecimal(ghati)} ghaṭī ${plainDecimal(vighati)} vighaṭī`
}

/**
 * IK-8 plain decimal notation: the shortest round-trip digits of `String(x)` (ECMAScript Number::toString), written
 * without an exponent (`1e-7` → "0.0000001", `1.5e-7` → "0.00000015", −0 → "0"). `String(x)` has no exponent for
 * 1e-6 ≤ |x| < 1e21, so only a value below 1e-6 changes (or from 1e21, which IK-7 never lets through).
 */
export function plainDecimal(x: number): string {
  const s = String(x)
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-])(\d+)$/.exec(s)
  if (m === null) return s
  const sign = m[1] ?? ''
  const digits = (m[2] ?? '') + (m[3] ?? '')
  const exponent = Number(m[5])
  if (m[4] === '-') return `${sign}0.${'0'.repeat(exponent - 1)}${digits}`
  return `${sign}${digits.padEnd(exponent + 1, '0')}`
}

/** Offset as in `resolveTime` messages, astro-core §4.4 LM-8 `F(m)` (`+05:30`, `−00:25:21`): shared/format. */
const formatOffset = formatUtcOffsetBody

function formatHms(w: LocalDateTime): string {
  return `${pad2(w.hour)}:${pad2(w.minute)}:${pad2(w.second)}`
}

/**
 * IK-8 wall-time echo: w = floor(utcMs + offset·60 000 + 0.5) (integer ms), then the UTC calendar fields of
 * floor(w / 1000)·1000, so the seconds are truncated (the echo never moves to the next civil date).
 */
function echoAt(utcMs: number, offsetMinutes: number): LocalDateTime {
  const w = Math.floor(utcMs + offsetMinutes * MIN_MS + 0.5)
  return wallPartsOfMs(Math.floor(w / 1000) * 1000)
}

/** The wall clock at the place at instant `jdUt`: its UTC (ms), the offset in force and the echo. */
interface ClockReading {
  utcMs: number
  offsetMinutes: number
  wall: LocalDateTime
}

function clockAt(jdUt: JdUt, conversion: CalcSettings['core']['time']['jdConversion'], offsetAt: OffsetFn): ClockReading {
  const utcMs = utcMsOfJdUt(jdUt, conversion)
  const offsetMinutes = offsetAt(utcMs)
  return { utcMs, offsetMinutes, wall: echoAt(utcMs, offsetMinutes) }
}

/** "HH:MM:SS on YYYY-MM-DD" of a clock reading (IK-6, IK-8). */
function clockText(w: LocalDateTime): string {
  return `${formatHms(w)} on ${formatCivilDate(w)}`
}

/** IK-7 step 7: "YYYY-MM-DD HH:MM:SS", the clock `offsetAt` at the UTC instant `utcMs` by the IK-8 echo rule. */
function readingAt(utcMs: number, offsetAt: OffsetFn): string {
  const w = echoAt(utcMs, offsetAt(utcMs))
  return `${formatCivilDate(w)} ${formatHms(w)}`
}

// ---------------------------------------------------------------------------------------------------
// IK-3 and IK-6: the place's geo for a civil date, and the clock day of a date
// ---------------------------------------------------------------------------------------------------

/** IK-3: φ, λ, elevation and k = dateLineShift(c, λ), c = civilNoonOffset of `date` (zone clock or birthplace LMT). */
function geoOn(place: Place, date: CivilDate, settings: CalcSettings): GeoPosition {
  const c = civilNoonOffset(place, date, settings).minutes
  return placeGeo(place, dateLineShift(c, place.lon))
}

/** The civil date after `d` (proleptic Gregorian). */
function nextCivilDate(d: CivilDate): CivilDate {
  const w = wallPartsOfMs(Date.UTC(d.year, d.month - 1, d.day + 1))
  return { year: w.year, month: w.month, day: w.day }
}

/**
 * IK-6 `m(X)`: the UTC instant (ms) at which the clock `offsetAt` first reads the wall time `wall` (UTC-encoded ms) or
 * later. In an overlap that is the earlier of the two readings (`resolveOffsets` lists the earlier instant first); when
 * the wall time is skipped (a clock jump over it) it is the instant of the jump.
 */
function firstReadingMs(wall: number, offsetAt: OffsetFn): number {
  const first = resolveOffsets(offsetAt, wall)[0]
  if (first !== undefined) return wall - first * MIN_MS
  const gap = gapInfo(offsetAt, wall)
  if (gap === null) throw new TimeError('INTERNAL', `iṣṭakāla: the clock never reads ${isoOf(wall).slice(0, 19).replace('T', ' ')} and no clock change is near`)
  return Date.parse(gap.transitionUtcIso)
}

/** IK-6 `m(date)`: the UTC instant (ms) at which the clock `offsetAt` first reads `date` 00:00:00 or later. */
export function clockMidnightMs(date: CivilDate, offsetAt: OffsetFn): number {
  return firstReadingMs(Date.UTC(date.year, date.month - 1, date.day), offsetAt)
}

/**
 * IK-6 `cd`: `civilDaySunrise` (E5) on the clock day `[start, end)` of `date`, a date with no sunrise of its own.
 * `civilDaySunrise` takes only a clock day of 0.9 … 1.1 d (RangeError otherwise), but a clock change of more than 2.4 h
 * on the date makes the day shorter or longer (zoneLmt: Antarctica/Davis 1957-01-13 is 17 h, Antarctica/Vostok
 * 1994-01-31 is 31 h). For such a day: its answer depends on the clock only through which of the sunrises R(n), R(n + 1)
 * lie in the clock day (astro-core §6.4.1 "The flag": kind (b) is R(n) at or after `start`, kind (a) is R(n + 1) in
 * the day), so it is asked about `[start, start + 1 d)`, a clock sunrise found there is kept only if it is before `end`,
 * and a longer day is also asked about `[end − 1 d, end)`, which can add only a kind (a) sunrise (astro-core §4.1.1 IK-6).
 */
export function clockDaySunrise(date: CivilDate, clock: { start: JdUt; end: JdUt }, geo: GeoPosition, settings: CalcSettings): CivilDaySunrise {
  const len = clock.end - clock.start
  if (len > 0.9 && len < 1.1) return civilDaySunrise(date, clock, geo, settings)
  const first = civilDaySunrise(date, { start: clock.start, end: clock.start + 1 }, geo, settings)
  if (first.clockSunrise !== null) return first.clockSunrise.at < clock.end ? first : { ...first, clockSunrise: null }
  if (len <= 1) return first
  return civilDaySunrise(date, { start: clock.end - 1, end: clock.end }, geo, settings)
}

/**
 * IK-6, missing sunrise: the `TIME_ISHTAKALA_POLAR` message and extra details for a `vedicDayDate` D with no sunrise
 * (`sunriseOnCivilDate` NONE). astro-core §6.4.1 "two frames": the Sun can still rise during D on the clock, and such a
 * date must not be reported as "no sunrise". `civilDaySunrise` (E5) says whether it does and which kind:
 * - none: "No sunrise at this place on D";
 * - 'startsNextDay' (kind a): the sunrise begins the Vedic day of D + 1. When it is the IK-3 sunrise of D + 1 (the clock
 *   runs behind local mean time), the message says to enter D + 1;
 * - 'beforeLocalMeanMidnight' (kind b), or kind a whose sunrise is not the IK-3 sunrise of D + 1: it begins a Vedic
 *   day but falls before local mean midnight, and this app dates sunrises by local mean time (astro-core §6.4.1, the PF
 *   bound), so no civil date takes it as its sunrise and no iṣṭakāla can be counted from it. That refusal is an app
 *   convention, not a classical rule (§4.1.1 "Where sources disagree" item 6).
 */
function noSunrise(
  date: CivilDate,
  geo: GeoPosition,
  place: Place,
  settings: CalcSettings,
  offsetAt: OffsetFn,
  definitionLabel: string,
): { message: string; details: TimeErrorDetails } {
  const conversion = settings.core.time.jdConversion
  const dateText = formatCivilDate(date)
  const next = nextCivilDate(date)
  const clock = {
    start: utcMsToJd(clockMidnightMs(date, offsetAt), conversion).jdUt,
    end: utcMsToJd(clockMidnightMs(next, offsetAt), conversion).jdUt,
  }
  const cd = clockDaySunrise(date, clock, geo, settings)
  if (cd.sunrise !== null) {
    throw new TimeError('INTERNAL', `iṣṭakāla: civilDaySunrise gives ${cd.sunrise} for ${dateText}, sunriseOnCivilDate none`)
  }
  const at = cd.clockSunrise
  if (at === null) {
    return {
      message: `No sunrise at this place on ${dateText} (sunrise: ${definitionLabel}), so an iṣṭakāla cannot be counted from it. Enter the clock time instead.`,
      details: { missing: 'sunrise', clockSunriseJdUt: null, clockSunriseKind: null, suggestedVedicDayDate: null },
    }
  }
  const named = at.kind === 'startsNextDay' ? next : date
  const namedText = formatCivilDate(named)
  const rise = `The sunrise at this place at ${clockText(clockAt(at.at, conversion, offsetAt).wall)} (sunrise: ${definitionLabel}) begins the Vedic day of ${namedText}`
  const countable = at.kind === 'startsNextDay' && sunriseOnCivilDate(named.year, named.month, named.day, geoOn(place, named, settings), settings) === at.at
  const message = countable
    ? `${rise}: the clock here runs behind local mean time, by which that sunrise is on ${namedText}. No Vedic day is named for ${dateText}. ` +
      `To count an iṣṭakāla from that sunrise, enter ${namedText}; otherwise enter the clock time instead.`
    : `${rise}, but it falls before local mean midnight, and this app dates sunrises by local mean time, so ${namedText} has no sunrise ` +
      `of record from which to count an iṣṭakāla. Enter the clock time instead.`
  return {
    message,
    details: { missing: 'sunrise', clockSunriseJdUt: at.at, clockSunriseKind: at.kind, suggestedVedicDayDate: countable ? namedText : null },
  }
}

/**
 * IK-8 `TIME_HISTORICAL_ZONE`: astro-core §4.7 ZR-2's condition (the setting on, a backzone name, and an instant before
 * ZR-2's bound `E`: 1970, or for WET and EET the end of their runtime differences), worded for an iṣṭakāla. The instant
 * tested is the sunrise counted from, `sunriseUtcMs` (E4c fix round 6: `S < E`, which is `min(S, t) < E` as the birth
 * `utcMs` is never before it), since the message shows the sunrise's clock time as well as the birth's. The instant is
 * counted from the sunrise and depends on no zone rule; only the clock times shown for it (the echo and the sunrise) do,
 * so the notice is always `info` and offers no offset for entry. The data stay keyed on the birth `utcMs`: where
 * `BACKZONE_LEGAL` holds a legal time g at it that differs from the echo's offset `o` by 30 s or more (Stockholm SET
 * 1879–1900), it gives the birth's reading on that clock; for a `BACKZONE_STANDARD` name (fix round 5) it names the
 * standard time and, where that clock's offset at the birth differs from `o` by 30 s or more, the birth's reading on it.
 */
function historicalZoneNotice(tz: string, sunriseUtcMs: number, utcMs: number, o: number, settings: CalcSettings): ChartWarning[] {
  if (!settings.core.time.historicalZoneWarning) return []
  const bz = backzoneOf(tz)
  const st = backzoneStandardOf(tz)
  const { bound, since } = historicalZoneBound(tz) // ZR-2's E, the one definition shared with resolve.ts
  if (bz === null || !(Math.min(sunriseUtcMs, utcMs) < bound)) return []
  const version = zoneRulesFor(tz).version
  const bl = backzoneLegalAt(tz, utcMs)
  const g = bl === null ? null : bl.offsetSec / 60
  const data: Record<string, string | number> = { zone: tz, mainDataZone: bz.mainDataZone, tzdataVersion: version, source: 'runtime-icu' }
  if (g !== null) data['legalOffsetMinutes'] = g
  const backzone =
    st === null
      ? `IANA's backzone file keeps a separate, less reliable history for ${tz}.`
      : `IANA's backzone file defines ${st.name} as the fixed standard time UTC${formatOffset(st.stdSec / 60)}` +
        (st.summerText === null ? '' : ` (with ${st.summerText[0]}, UTC${formatOffset(st.stdSec / 60 + 60)}, ${st.summerText[1]})`) +
        ', extended to every date, which tzdb calls ahistorical.'
  let message =
    `Before ${since} the runtime's tz data (tzdata ${version}, ICU) gives ${tz} the history of ${bz.mainDataZone}. ${backzone} ` +
    'The iṣṭakāla instant is counted from the sunrise and does not depend on it, but the clock times shown for the birth ' +
    'and the sunrise do; check the time standard on the birth record before comparing them with it.'
  if (bl !== null && g !== null && Math.abs(o - g) >= 0.5) {
    const legal = echoAt(utcMs, g)
    message +=
      ` Its backzone history gives ${bl.name} (${bl.abbr} ${formatOffset(g)}), the legal time of ${bl.territory} from ${bl.start} ` +
      `to ${bl.end} (${bl.act}): on that clock the birth was at ${clockText(legal)}.`
    data['legalWall'] = `${formatCivilDate(legal)}T${formatHms(legal)}`
  }
  if (st !== null) {
    // the standard clock at the instant: one offset, so one reading (no gap or overlap at an instant)
    const sOff = backzoneStandardOffset(st, utcMs)
    data['standardOffsetMinutes'] = sOff
    if (Math.abs(o - sOff) >= 0.5) {
      const std = echoAt(utcMs, sOff)
      message += ` On ${st.name} (UTC${formatOffset(sOff)} at that instant) the birth was at ${clockText(std)}.`
      data['standardWall'] = `${formatCivilDate(std)}T${formatHms(std)}`
    }
  }
  return [{ code: 'TIME_HISTORICAL_ZONE', severity: 'info', message, source: SOURCE_ZONE, data }]
}

/**
 * astro-core §4.1.1 IK-8 with §4.4 LM-10 "Applied legal time" (owner ruling 3, 2026-12-08): `TIME_TERRITORY_LEGAL_TIME`
 * (info) when the birthplace clock at the birth `utcMs` or, given `sunrise`, at the sunrise S the count starts from is
 * a territory's legal time (Dublin Mean Time in Ireland 1880–1916, German time in Alsace-Moselle 1893–1918), or none.
 * Like the ZR-2 notice above it offers no offset for entry (the instant is counted from the sunrise): it names the law,
 * the clock of each time shown with its offset (`sunrise.offsetMinutes` at S, `o` at the birth; fix of 2026-12-08: S and
 * the birth can be on different clocks, across the legal time's start or the end of the territory's period; when they
 * are, the note says which clock the iṣṭakāla gives each on, not how other views show them, astro-core §4.1.1 IK-8), and,
 * where the birth is on the legal clock and the zone's own reading `f₀` differs from `o` by 30 s or more, the birth's
 * reading on it. The unknown-time sunrise record (unknown-time §4.2, fix of 2026-12-08) builds the note for its working
 * moment `S` alone, with `subject` "the working moment" in place of "the birth" and no `sunrise`.
 */
export function territoryLegalNotice(
  zone: Zone,
  place: Place,
  utcMs: number,
  o: number,
  settings: CalcSettings,
  subject: 'the birth' | 'the working moment' = 'the birth',
  sunrise?: { readonly utcMs: number; readonly offsetMinutes: number },
): ChartWarning[] {
  const atBirth = legalTerritoryAt(zone.name, utcMs, place)
  const atSunrise = sunrise === undefined ? null : legalTerritoryAt(zone.name, sunrise.utcMs, place)
  const t = atBirth ?? atSunrise
  if (t === null) return []
  const policy = settings.core.time.lmtPolicy
  const z = zoneReadingFn(zone, place.lon, policy, place.lat)
  const h = z.f(utcMs)
  const data: Record<string, string | number | boolean> = {
    territory: t.id,
    position: 'inside',
    offsetMinutes: o,
    legalApplied: true,
    zoneOffsetMinutes: h,
  }
  // the clock at an instant off the legal clock: the birthplace's mean time (LM-5) or the zone's time (`<Z>`)
  const offClock = (u: number): string => (clockSourceAt(zone, u, place, policy).source === 'birthplaceLmt' ? "the birthplace's mean time" : t.zoneTimeName)
  let message: string
  if (sunrise === undefined) {
    message = `${t.legalSentence}: the clock times shown are ${t.legalTimeName} (UTC${formatOffset(o)} at ${subject}).`
  } else {
    data['sunriseOffsetMinutes'] = sunrise.offsetMinutes
    data['legalAtSunrise'] = atSunrise !== null
    data['legalAtBirth'] = atBirth !== null
    const [oS, oT] = [formatOffset(sunrise.offsetMinutes), formatOffset(o)]
    if (atSunrise !== null && atBirth !== null) {
      const at = oS === oT ? `UTC${oT} at the sunrise and ${subject}` : `UTC${oS} at the sunrise, UTC${oT} at ${subject}`
      message = `${t.legalSentence}: the clock times shown are ${t.legalTimeName} (${at}).`
    } else {
      const sClock = atSunrise !== null ? t.legalTimeName : offClock(sunrise.utcMs)
      const tClock = atBirth !== null ? t.legalTimeName : offClock(utcMs)
      message = `${t.legalSentence}: the iṣṭakāla gives the sunrise on ${sClock} (UTC${oS}) and ${subject} on ${tClock} (UTC${oT}).`
    }
  }
  if (atBirth !== null && Math.abs(o - h) >= 0.5) {
    const w = echoAt(utcMs, h)
    message += ` On ${z.lmt(utcMs) ? "the birthplace's mean time" : t.zoneTimeName} (UTC${formatOffset(h)} at that instant) ${subject} was at ${clockText(w)}.`
    data['zoneWall'] = `${formatCivilDate(w)}T${formatHms(w)}`
  }
  return [{ code: 'TIME_TERRITORY_LEGAL_TIME', severity: 'info', message, source: 'astro-core §4.4', data }]
}

// ---------------------------------------------------------------------------------------------------
// IK-7: input validation, in the spec's order, before any ephemeris call
// ---------------------------------------------------------------------------------------------------

interface ValidIshtakala {
  vedicDayDate: CivilDate
  ghati: number
  vighati: number
  zone: Zone
  /** IK-8 `f`: the birthplace clock (astro-core §4.4 LM-5; φ places it for the LM-10 territories). */
  offsetAt: OffsetFn
}

function invalid(message: string): TimeError {
  return new TimeError('INVALID_INPUT', message)
}

function validate(input: ChartInput, settings: CalcSettings): ValidIshtakala {
  // 1. the iṣṭakāla object
  const ik: unknown = input.ishtakala
  if (typeof ik !== 'object' || ik === null) throw invalid('timeMode "ishtakala" needs input.ishtakala')
  const r = ik as Record<string, unknown>
  // 2. vedicDayDate: a real Gregorian date in the supported range (astro-core §1.3)
  const d: unknown = r['vedicDayDate']
  validateCivilDate(d, 'ishtakala.vedicDayDate')
  assertCivilDateInRange(d)
  // 3. ghati: a whole number from 0 to 999. Every valid count is below 120 ghaṭī (N − S < 2 d), so 120 … 999 reaches
  // IK-5, whose text names the day's length; the bound keeps E below 60 000 and E·100 far below 2^53, so the message
  // values and details stay finite (E carries vighati's fraction, so it is not an exact integer; spec IK-7 step 3).
  const ghati = r['ghati']
  if (typeof ghati !== 'number' || !Number.isInteger(ghati) || ghati < 0 || ghati > ISHTAKALA_GHATI_MAX) {
    throw invalid(`ishtakala.ghati must be a whole number of ghaṭīs from 0 to ${ISHTAKALA_GHATI_MAX} (got ${String(ghati)})`)
  }
  // 4. vighati: 0 ≤ vighati < 60, never rounded (a full 60 carries into ghati)
  const vighati = r['vighati']
  if (typeof vighati !== 'number' || !Number.isFinite(vighati) || vighati < 0 || vighati >= 60) {
    throw invalid(`ishtakala.vighati must be at least 0 and below 60 (got ${String(vighati)}); 60 vighaṭī make 1 ghaṭī`)
  }
  // 5. the place (astro-core §4.1 PL-1 … PL-3): as resolveTime checks it, plus a finite elevation or null, not known
  //    and read as 0 m (sunrise with core.sunrise.useElevation)
  const place: unknown = input.place
  if (typeof place !== 'object' || place === null) throw invalid('input.place must be an object')
  const p = place as Record<string, unknown>
  const lat = p['lat']
  const lon = p['lon']
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) throw invalid(`latitude ${String(lat)} out of range`)
  if (typeof lon !== 'number' || !Number.isFinite(lon) || lon < -180 || lon > 180) throw invalid(`longitude ${String(lon)} out of range`)
  const elevation = p['elevation']
  if (elevation !== null && (typeof elevation !== 'number' || !Number.isFinite(elevation))) {
    throw invalid(`elevation ${String(elevation)} must be a finite number (metres) or null`)
  }
  const tz = p['tz']
  if (typeof tz !== 'string') throw invalid('input.place.tz must be an IANA zone id string')
  const zone = ianaZone(tz)
  // 6. an iṣṭakāla is a known birth time
  if (input.timeKnown === false) {
    throw invalid('an iṣṭakāla is a known birth time (timeKnown: false cannot be used with timeMode "ishtakala")')
  }
  // 7. the birthplace clock reads vedicDayDate before its noon and reaches that noon (or the jump over it) on the date,
  // m(D) < m12 < m(D1), and the date names one Vedic day. IK-3 takes c from the clock at that noon. A date the clock
  // skips, leaves before noon, or enters only at or after noon would take c from the clock of a neighbouring date and
  // share its sunrise (§6.4.1 G2); a date read twice would name two Vedic days (the fourth case below).
  const vedicDayDate: CivilDate = { year: d.year, month: d.month, day: d.day }
  const offsetAt = effectiveOffsetFn(zone, lon, settings.core.time.lmtPolicy, lat)
  const noonWall = Date.UTC(d.year, d.month - 1, d.day, 12)
  const start = clockMidnightMs(vedicDayDate, offsetAt)
  const noon = firstReadingMs(noonWall, offsetAt)
  const end = clockMidnightMs(nextCivilDate(vedicDayDate), offsetAt)
  if (!(start < noon && noon < end)) {
    // the jump J: m(D1) when the clock skips the date or leaves it before noon, m(D) when it enters the date at or after noon
    const [what, jump] = start >= end ? ['did not occur', end] : noon >= end ? ['did not reach noon', end] : ['did not begin before noon', start]
    throw invalid(
      `ishtakala.vedicDayDate ${formatCivilDate(vedicDayDate)} ${what} at this place: ` +
        `the clocks went from ${readingAt(jump - 1, offsetAt)} straight to ${readingAt(jump, offsetAt)}`,
    )
  }
  // The fourth case: D's noon is read on two clocks whose date-line shifts differ (astro-core §6.2 Review log 10), so
  // their civil dates D name two local-mean-time dates and D names two Vedic days, one on each clock (a setback of the
  // clocks by about a day: Alaska 1867-10-19, Samoa 1892-07-04, Rarotonga 1899-12-25, Kwajalein 1969-09-30). IK-3 could
  // count from only one of them, and a birth in the other would resolve a day off; the clock path asks which reading.
  const noonOffsets = resolveOffsets(offsetAt, noonWall)
  if (new Set(noonOffsets.map((o) => dateLineShift(o, lon))).size > 1) {
    const lastReading = noonWall - (noonOffsets[noonOffsets.length - 1] as number) * MIN_MS
    const jump = firstOffsetChange(noon, lastReading, offsetAt)
    const dateText = formatCivilDate(vedicDayDate)
    throw invalid(
      `ishtakala.vedicDayDate ${dateText} occurred twice at this place: the clocks went back from ${readingAt(jump - 1, offsetAt)} ` +
        `to ${readingAt(jump, offsetAt)}, so ${dateText} names two Vedic days, one on each clock ` +
        `(${noonOffsets.map((o) => `UTC${formatOffset(o)}`).join(' and ')}). Enter the clock time instead`,
    )
  }
  return { vedicDayDate, ghati, vighati, zone, offsetAt }
}

/**
 * IK-7 step 7, fourth case: J, the first whole millisecond after `from` at which the clock's offset is not its offset at
 * `from`. Hourly steps bracket it (the offset at `to` already differs), then bisection to 1 ms.
 */
function firstOffsetChange(from: number, to: number, offsetAt: OffsetFn): number {
  const start = Math.floor(from)
  const end = Math.ceil(to)
  const o = offsetAt(start)
  let lo = start
  let hi = Math.min(start + HOUR_MS, end)
  while (offsetAt(hi) === o) {
    if (hi >= end) throw new TimeError('INTERNAL', `iṣṭakāla: the clock keeps the offset ${o} from ${isoOf(start)} to ${isoOf(end)}`)
    lo = hi
    hi = Math.min(hi + HOUR_MS, end)
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (offsetAt(mid) === o) lo = mid
    else hi = mid
  }
  return hi
}

// ---------------------------------------------------------------------------------------------------
// The resolver
// ---------------------------------------------------------------------------------------------------

/**
 * The resolution of a non-clock time input, or null for a clock-mode input (zone, fixedOffset, lmt), which
 * `resolveTime` resolves from its wall time. For `timeMode: 'ishtakala'` see `resolveIshtakala`.
 */
export function resolveTimeInput(input: ChartInput, settings: CalcSettings): TimeResolution | null {
  if (input.timeMode !== 'ishtakala') return null
  return resolveIshtakala(input, settings)
}

/**
 * astro-core §4.1.1: an iṣṭakāla `{vedicDayDate, ghati, vighati}` → the instant
 * `S + E·(24 s | (N − S)/3600)` and its full `TimeResolution` (IK-8). Throws TimeError:
 * `INVALID_INPUT` / `DATE_OUT_OF_RANGE` (IK-7), `TIME_ISHTAKALA_POLAR` (IK-6: no sunrise, or no next sunrise),
 * `TIME_ISHTAKALA_RANGE` (IK-5: not in [S, N)); the last two carry `details`.
 */
export function resolveIshtakala(input: ChartInput, settings: CalcSettings): TimeResolution {
  const { vedicDayDate, ghati, vighati, zone, offsetAt } = validate(input, settings)
  const place = input.place
  const unit = settings.core.time.ishtakalaGhatiUnit
  const definition = settings.core.sunrise.definition
  const conversion = settings.core.time.jdConversion
  const dateText = formatCivilDate(vedicDayDate)
  const definitionLabel = SUNRISE_DEFINITION_LABELS[definition]
  const details: TimeErrorDetails = { vedicDayDate: dateText, ghati, vighati, ghatiUnit: unit, sunriseDefinition: definition }

  // IK-3: the sunrise the day pañcāṅga shows for vedicDayDate (zone clock or birthplace LMT at noon → k)
  const geo = geoOn(place, vedicDayDate, settings)
  const day = ishtakalaDay(vedicDayDate, geo, settings)

  // IK-6: polar
  if (day.sunrise === null) {
    const none = noSunrise(vedicDayDate, geo, place, settings, offsetAt, definitionLabel)
    throw new TimeError('TIME_ISHTAKALA_POLAR', none.message, { ...details, ...none.details })
  }
  if (day.nextSunrise === null) {
    throw new TimeError(
      'TIME_ISHTAKALA_POLAR',
      `No next sunrise after the sunrise of ${dateText} at this place (sunrise: ${definitionLabel}), so that Vedic day has no length to check an iṣṭakāla against. Enter the clock time instead.`,
      { ...details, missing: 'nextSunrise' },
    )
  }
  const sunrise = day.sunrise
  const nextSunrise = day.nextSunrise

  // IK-4, IK-5
  const count = ishtakalaInstant(sunrise, nextSunrise, ghati, vighati, unit)
  const atSunrise = clockAt(sunrise, conversion, offsetAt)
  // IK-3 polar note: S is dated by local mean time (astro-core §6.4.1, "two frames"), so on the clock it can fall on
  // the previous civil date (`civilDaySunrise`'s sunriseClockDate 'previous'); the messages then name its own date,
  // read from the echo so that the printed date and time never disagree.
  const sunriseOtherDate = civilDateKey(atSunrise.wall) !== civilDateKey(vedicDayDate)
  if (!count.inRange) {
    const atNext = clockAt(nextSunrise, conversion, offsetAt)
    // Errors, TIME_ISHTAKALA_RANGE <R>: why a count below the day length as entered was refused. E < L: IK-5's second
    // test (its instant rounds to N). E ≥ L with vighati < L − 60·ghati: only the double sum reached L. The test is exact:
    // 60·ghati ≤ 2L makes the subtraction exact (Sterbenz; E ≥ L puts 60·ghati above L/2 since L > 1800), and beyond it
    // L − 60·ghati < −L is negative however it rounds while vighati ≥ 0.
    const reason =
      count.elapsedVighati < count.dayVighati
        ? ', and the instant of this count rounds to the next sunrise'
        : vighati < count.dayVighati - 60 * ghati
          ? ", and this count rounds to the day's length in the arithmetic"
          : ''
    throw new TimeError(
      'TIME_ISHTAKALA_RANGE',
      `Iṣṭakāla ${formatCount(count, ghati, vighati)} does not fall in the Vedic day that began at sunrise on ${dateText}: ` +
        `that day is ${formatGhatiVighati(count.dayVighati)} long (sunrise ${sunriseOtherDate ? `${formatCivilDate(atSunrise.wall)} ` : ''}` +
        `${formatHms(atSunrise.wall)}, next sunrise ` +
        `${formatCivilDate(atNext.wall)} ${formatHms(atNext.wall)})${reason}. A birth at or after the next sunrise belongs to the next Vedic day.`,
      { ...details, elapsedVighati: count.elapsedVighati, dayVighati: count.dayVighati, sunriseJdUt: sunrise, nextSunriseJdUt: nextSunrise },
    )
  }
  const jdUt = count.jdUt

  // IK-8: the clock at the instant (labels only; the instant depends on no clock offset)
  const birth = clockAt(jdUt, conversion, offsetAt)
  const wall = birth.wall
  // IK-7 step 8: the birth's civil date must be supported too
  if (!isCivilDateInRange(wall)) {
    throw new TimeError(
      'DATE_OUT_OF_RANGE',
      `The birth falls on ${formatCivilDate(wall)} at this place, outside the supported range ${civilDateRangeText()}`,
    )
  }
  const jdTt = jdUt + sweDeltaTSeconds(jdUt) / 86400
  // LM-7 with LM-10 "Applied legal time" (owner ruling 3): territoryLegal, birthplaceLmt, iana-zoneLmt or iana
  const { source: offsetSource, lmtEra } = clockSourceAt(zone, birth.utcMs, place, settings.core.time.lmtPolicy)
  const utcIso = isoOf(Math.floor(birth.utcMs + 0.5))

  const birthDateText = formatCivilDate(wall)
  // IK-8: the birth is on a later civil date than vedicDayDate, i.e. before its own date's sunrise. Judged against
  // vedicDayDate, not the civil date of S: in the IK-3 polar note S lies on the previous civil date, which the first
  // sentence already says, and the birth's own date can have no sunrise at all.
  const previousDate = civilDateKey(wall) > civilDateKey(vedicDayDate)
  let message =
    `Birth time from iṣṭakāla ${formatCount(count, ghati, vighati)} after the sunrise of ${dateText} at ` +
    `${sunriseOtherDate ? clockText(atSunrise.wall) : formatHms(atSunrise.wall)} ` +
    `(UTC${formatOffset(atSunrise.offsetMinutes)}); ${ISHTAKALA_UNIT_PHRASES[unit]}; sunrise: ${definitionLabel}.`
  if (previousDate) {
    message += ` Counted from the previous civil date's sunrise: the birth on ${birthDateText} is before that day's sunrise.`
  }
  const warning: ChartWarning = {
    code: 'TIME_ISHTAKALA_RESOLVED',
    severity: 'info',
    message,
    source: SOURCE,
    data: {
      ...details,
      sunriseJdUt: sunrise,
      nextSunriseJdUt: nextSunrise,
      elapsedVighati: count.elapsedVighati,
      dayVighati: count.dayVighati,
      birthCivilDate: birthDateText,
      countedFromPreviousCivilDate: previousDate,
    },
  }
  const ishtakala: IshtakalaResolution = {
    input: { vedicDayDate: { ...vedicDayDate }, ghati, vighati },
    ghatiUnit: unit,
    sunriseDefinition: definition,
    sunriseJdUt: sunrise,
    nextSunriseJdUt: nextSunrise,
    wall,
  }
  const candidate: TimeCandidate = { offsetMinutes: birth.offsetMinutes, utcIso, jdUt, jdTt }
  const legacy = legacyIdNotice(place.tz) // astro-core §4.7 ZR-6, the one builder shared with resolveTime
  return {
    status: 'ok',
    jdUt,
    jdTt,
    utcIso,
    offsetMinutes: birth.offsetMinutes,
    offsetSource,
    deltaTSeconds: (jdTt - jdUt) * 86400,
    candidates: [candidate],
    gap: null,
    zone: place.tz,
    lmtEra,
    tzdataVersion: tzdataVersion(),
    jdConversion: conversion,
    historicalAlternatives: [],
    // IK-8 order (fix round 5): the resolution note, then ZR-5's codes 2 and 4 that apply to this mode
    warnings: [
      warning,
      ...(legacy === null ? [] : [legacy]),
      ...historicalZoneNotice(place.tz, atSunrise.utcMs, birth.utcMs, birth.offsetMinutes, settings),
      ...territoryLegalNotice(zone, place, birth.utcMs, birth.offsetMinutes, settings, 'the birth', atSunrise),
    ],
    zoneRules: zoneRulesFor(place.tz),
    ishtakala,
  }
}
