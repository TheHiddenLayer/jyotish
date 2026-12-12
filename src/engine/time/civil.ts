/**
 * Civil wall-clock fields and UTC ↔ JD (spec astro-core §1.3, §4.1, §4.1.1). Split out of the former
 * src/engine/time.ts (plan C2); W1 owner E4c. E4c added the civil-date check, the inverse of the clock path and the
 * wall-clock fields of an instant used by iṣṭakāla input (§4.1.1 IK-7, IK-8). Julian-calendar input is deferred
 * (SCOPE): every date here is proleptic Gregorian.
 *
 * The engine's civil-date range is `ephemerisRange()` (astro-core §1.3.1 item 5, E5): the files present decide it. The
 * static `CIVIL_DATE_MIN` / `CIVIL_DATE_MAX` of src/shared/constants/time.ts are the renderer's copies for the bundled
 * files (equal to it; test/core/ephemeris.test.ts asserts so) and are not read here.
 */
import type { CalcSettings, CivilDate, EngineErrorCode, EngineErrorInfo, LocalDateTime } from '@shared/types'
import { ephemerisRange, sweDeltaTSeconds, sweJulday, sweUtcToJd } from '../ephemeris'

/** Machine-readable error details (`EngineErrorInfo.details`), e.g. the iṣṭakāla day for `TIME_ISHTAKALA_RANGE`. */
export type TimeErrorDetails = NonNullable<EngineErrorInfo['details']>

export class TimeError extends Error {
  readonly code: EngineErrorCode
  /** Present when the spec defines details for the code (astro-core §4.1.1 "Errors"). */
  readonly details?: TimeErrorDetails
  constructor(code: EngineErrorCode, message: string, details?: TimeErrorDetails) {
    super(message)
    this.name = 'TimeError'
    this.code = code
    if (details !== undefined) this.details = details
  }
}

export const HOUR_MS = 3_600_000
export const MIN_MS = 60_000

// ---------------------------------------------------------------------------------------------------
// Input validation (astro-core §1.3 date range, §4.1 field ranges)
// ---------------------------------------------------------------------------------------------------

/** Proleptic Gregorian leap year. */
export function isGregorianLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

/**
 * Days in month m (1..12) of proleptic Gregorian year y. Pure arithmetic: `Date.UTC` would read the years 0..99 as
 * 1900..1999, so a year such as 0000 (a leap year) would get February wrong before the range check could refuse it.
 */
export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isGregorianLeapYear(y) ? 29 : 28
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31
}

/**
 * A civil date given as integer year, month and day that form a real proleptic Gregorian date (astro-core §4.1.1
 * IK-7 step 2), else TimeError('INVALID_INPUT') naming `path`. The supported range is checked separately
 * (`assertCivilDateInRange`).
 */
export function validateCivilDate(d: unknown, path: string): asserts d is CivilDate {
  if (typeof d !== 'object' || d === null) throw new TimeError('INVALID_INPUT', `${path} must be a date {year, month, day}`)
  const r = d as Record<string, unknown>
  for (const k of ['year', 'month', 'day'] as const) {
    const v = r[k]
    if (typeof v !== 'number' || !Number.isInteger(v)) throw new TimeError('INVALID_INPUT', `${path}.${k} must be an integer (got ${String(v)})`)
  }
  const { year, month, day } = r as unknown as CivilDate
  if (month < 1 || month > 12) throw new TimeError('INVALID_INPUT', `${path}.month ${month} out of range 1..12`)
  const length = daysInMonth(year, month)
  if (day < 1 || day > length) throw new TimeError('INVALID_INPUT', `${path}.day ${day} out of range 1..${length}`)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** "YYYY-MM-DD" (four-digit year) of a civil date. */
export function formatCivilDate(d: CivilDate): string {
  return `${String(d.year).padStart(4, '0')}-${pad2(d.month)}-${pad2(d.day)}`
}

/** Validate wall-clock fields: integer seconds 0..59 (astro-core §4.1) and a real Gregorian date. */
export function validateLocalDateTime(dt: LocalDateTime): void {
  const { year, month, day, hour, minute, second } = dt
  const ints: [string, number][] = [
    ['year', year],
    ['month', month],
    ['day', day],
    ['hour', hour],
    ['minute', minute],
    ['second', second],
  ]
  for (const [k, v] of ints) {
    if (!Number.isInteger(v)) throw new TimeError('INVALID_INPUT', `${k} must be an integer (got ${v})`)
  }
  if (month < 1 || month > 12) throw new TimeError('INVALID_INPUT', `month ${month} out of range 1..12`)
  if (day < 1 || day > daysInMonth(year, month)) throw new TimeError('INVALID_INPUT', `day ${day} does not exist in ${year}-${month}`)
  if (hour < 0 || hour > 23) throw new TimeError('INVALID_INPUT', `hour ${hour} out of range 0..23`)
  if (minute < 0 || minute > 59) throw new TimeError('INVALID_INPUT', `minute ${minute} out of range 0..59`)
  if (second < 0 || second > 59) throw new TimeError('INVALID_INPUT', `second ${second} out of range 0..59`)
}

/** Sort key of a civil date (valid month and day): later dates have larger keys. */
export function civilDateKey(d: CivilDate): number {
  return d.year * 10000 + d.month * 100 + d.day
}

/**
 * True iff the civil date lies in `ephemerisRange().civilMin .. civilMax` (astro-core §1.3.1 item 4), both inclusive:
 * 1800-02-01 .. 2399-11-30 with the bundled files. Throws INTERNAL before `initEphemeris` (no fallback range).
 */
export function isCivilDateInRange(d: CivilDate): boolean {
  const { civilMin, civilMax } = ephemerisRange()
  const k = civilDateKey(d)
  return k >= civilDateKey(civilMin) && k <= civilDateKey(civilMax)
}

/** The supported civil-date range as printed in messages, "1800-02-01 .. 2399-11-30" for the bundled files (§1.3). */
export function civilDateRangeText(): string {
  const { civilMin, civilMax } = ephemerisRange()
  return `${formatCivilDate(civilMin)} .. ${formatCivilDate(civilMax)}`
}

/** astro-core §1.3, §1.3.1: the civil date must lie in the range of the ephemeris files present (DATE_OUT_OF_RANGE). */
export function assertCivilDateInRange(dt: Pick<LocalDateTime, 'year' | 'month' | 'day'>): void {
  if (!isCivilDateInRange(dt)) {
    throw new TimeError(
      'DATE_OUT_OF_RANGE',
      `Date ${dt.year}-${pad2(dt.month)}-${pad2(dt.day)} is outside the supported range ${civilDateRangeText()}`,
    )
  }
}

/** Wall clock read as if it were UTC, in ms (astro-core §4.2). */
export function wallMs(dt: LocalDateTime): number {
  return Date.UTC(dt.year, dt.month - 1, dt.day, dt.hour, dt.minute, dt.second)
}

// ---------------------------------------------------------------------------------------------------
// UTC → JD (astro-core §4.1 step 3)
// ---------------------------------------------------------------------------------------------------

export function utcParts(utcMs: number): { y: number; mo: number; d: number; h: number; mi: number; s: number } {
  const msFloor = Math.floor(utcMs)
  const dd = new Date(msFloor)
  return {
    y: dd.getUTCFullYear(),
    mo: dd.getUTCMonth() + 1,
    d: dd.getUTCDate(),
    h: dd.getUTCHours(),
    mi: dd.getUTCMinutes(),
    s: dd.getUTCSeconds() + (dd.getUTCMilliseconds() + (utcMs - msFloor)) / 1000,
  }
}

/**
 * UTC instant (ms, may be fractional) → {jdTt, jdUt}. `utcToJd` (default): swe_utc_to_jd (leap seconds, ΔT).
 * `julday` (legacy): civil UTC treated as UT1, jdTt = jdUt + ΔT(jdUt).
 */
export function utcMsToJd(utcMs: number, conversion: CalcSettings['core']['time']['jdConversion']): { jdTt: number; jdUt: number } {
  const p = utcParts(utcMs)
  if (conversion === 'utcToJd') return sweUtcToJd(p.y, p.mo, p.d, p.h, p.mi, p.s)
  const jdUt = sweJulday(p.y, p.mo, p.d, p.h + p.mi / 60 + p.s / 3600)
  return { jdUt, jdTt: jdUt + sweDeltaTSeconds(jdUt) / 86400 }
}

export function isoOf(utcMs: number): string {
  // Date clips to whole milliseconds (truncation toward zero), adequate for display/storage.
  return new Date(utcMs).toISOString()
}

// ---------------------------------------------------------------------------------------------------
// JD UT1 → UTC (astro-core §4.1.1 IK-8: the inverse of the clock path)
// ---------------------------------------------------------------------------------------------------

/** JD of the Unix epoch 1970-01-01T00:00:00Z. */
const JD_UNIX_EPOCH = 2440587.5
const MS_PER_DAY = 86_400_000
/** Fixed number of correction steps of `utcMsOfJdUt` (astro-core §4.1.1 IK-8). */
const UTC_INVERSE_STEPS = 3

/**
 * astro-core §4.1.1 IK-8: the UTC instant (ms since the Unix epoch, fractional) that the clock path `utcMsToJd` maps
 * to `jdUt` under `conversion`.
 * - `julday`: the closed form u = (jdUt − 2440587.5)·86 400 000.
 * - `utcToJd`: from that closed form, exactly three steps u ← u + (jdUt − utcMsToJd(u).jdUt)·86 400 000. The clock
 *   path differs from the closed form only by the slowly varying UT1 − UTC (about 1 s at most, none before 1972; spec
 *   astro-core §4.1), so each step shrinks the error by a factor below 1e-6 and the result is limited by the JD's own
 *   resolution (~40 µs).
 *   An instant inside an inserted leap second (23:59:60 UTC) has no preimage on this millisecond time line; the
 *   result is then within 1 s of it.
 */
export function utcMsOfJdUt(jdUt: number, conversion: CalcSettings['core']['time']['jdConversion']): number {
  let u = (jdUt - JD_UNIX_EPOCH) * MS_PER_DAY
  if (conversion === 'julday') return u
  for (let i = 0; i < UTC_INVERSE_STEPS; i++) u += (jdUt - utcMsToJd(u, 'utcToJd').jdUt) * MS_PER_DAY
  return u
}

/** The UTC calendar fields of an instant in whole milliseconds, read as a wall-clock LocalDateTime (ms dropped). */
export function wallPartsOfMs(ms: number): LocalDateTime {
  const d = new Date(ms)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  }
}

/** The proleptic Gregorian civil date whose 12:00 UT is the integer JD `jdn` (astro-core §4.1.1 IK-9). */
export function civilDateOfJdn(jdn: number): CivilDate {
  const d = new Date((jdn - JD_UNIX_EPOCH) * MS_PER_DAY)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}
