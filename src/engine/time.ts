/**
 * Civil local time → UT1 / TT (spec astro-core §4).
 *
 * Rules enforced here:
 * - IANA offsets are resolved with the self-consistency algorithm of astro-core §4.2; luxon's
 *   DateTime.fromObject is never used for this because it silently resolves gaps and overlaps.
 * - Nonexistent (gap) and ambiguous (overlap) wall times are never resolved silently (astro-core §4.3): the result has
 *   status 'nonexistent' / 'ambiguous' and no jd unless the input carries an explicit `offsetChoice` matching one
 *   candidate, or `time.ambiguityResolution` is 'earlier' | 'later' (batch use only).
 * - Pre-standard-time (IANA LMT line): the birthplace longitude replaces the zone city's LMT by default
 *   (astro-core §4.4).
 * - UTC → (jdTt, jdUt1) via swe_utc_to_jd (leap seconds + ΔT), or legacy julday (astro-core §4.1).
 */
import { IANAZone } from 'luxon'
import type {
  CalcSettings,
  ChartInput,
  ChartWarning,
  EngineErrorCode,
  HistoricalOffsetAlternative,
  LocalDateTime,
  OffsetSource,
  Place,
  TimeCandidate,
  TimeGapInfo,
  TimeResolution,
} from '@shared/types'
import { CIVIL_DATE_MAX, CIVIL_DATE_MIN, INDIA_HISTORICAL_OFFSETS, INDIA_HISTORICAL_ZONES } from '@shared/constants'
import { sweDeltaTSeconds, sweJulday, sweUtcToJd } from './ephemeris'

export class TimeError extends Error {
  readonly code: EngineErrorCode
  constructor(code: EngineErrorCode, message: string) {
    super(message)
    this.name = 'TimeError'
    this.code = code
  }
}

const HOUR_MS = 3_600_000
const MIN_MS = 60_000

/** Runtime tz database version (astro-core §4.2: recorded in every saved chart). */
export function tzdataVersion(): string {
  return process.versions.tz ?? 'unknown'
}

// ---------------------------------------------------------------------------------------------------
// Input validation (astro-core §1.3 date range, §4.1 field ranges)
// ---------------------------------------------------------------------------------------------------

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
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

/** astro-core §1.3 (review change): civil dates 1800-02-01 .. 2399-11-30 only. */
export function assertCivilDateInRange(dt: Pick<LocalDateTime, 'year' | 'month' | 'day'>): void {
  const key = (d: { year: number; month: number; day: number }): number => d.year * 10000 + d.month * 100 + d.day
  const k = key(dt)
  if (k < key(CIVIL_DATE_MIN) || k > key(CIVIL_DATE_MAX)) {
    throw new TimeError(
      'DATE_OUT_OF_RANGE',
      `Date ${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')} is outside the supported range 1800-02-01 .. 2399-11-30`,
    )
  }
}

// ---------------------------------------------------------------------------------------------------
// IANA offset resolution (astro-core §4.2, §4.4)
// ---------------------------------------------------------------------------------------------------

/** IANA zone or TimeError (astro-core §4.2: "must be valid, else error"). */
export function ianaZone(name: string): IANAZone {
  const z = IANAZone.create(name)
  if (!z.isValid) throw new TimeError('INVALID_INPUT', `Unknown IANA time zone "${name}"`)
  return z
}

/** Wall clock read as if it were UTC, in ms (astro-core §4.2). */
export function wallMs(dt: LocalDateTime): number {
  return Date.UTC(dt.year, dt.month - 1, dt.day, dt.hour, dt.minute, dt.second)
}

/**
 * spec astro-core §4.2 resolveOffsets: self-consistent offsets (minutes east of UTC) for a wall time, sorted
 * descending (earlier UTC interpretation first). 0 → nonexistent, ≥2 → ambiguous.
 */
export function resolveOffsets(zone: IANAZone | OffsetFn, wall: number): number[] {
  const f = offsetFnOf(zone)
  const cands = new Set<number>()
  for (let k = -36; k <= 36; k++) cands.add(f(wall + k * HOUR_MS))
  const sols = [...cands].filter((o) => f(wall - o * MIN_MS) === o)
  return sols.sort((a, b) => b - a)
}

/** UTC offset in minutes east as a function of the UTC instant (ms). */
export type OffsetFn = (utcMs: number) => number

function offsetFnOf(zone: IANAZone | OffsetFn): OffsetFn {
  return typeof zone === 'function' ? zone : (u: number) => zone.offset(u)
}

const LMT_LINE_CACHE = new Map<string, boolean>()

/**
 * astro-core §4.4 (Review log 8): true iff the zone's history starts with an LMT line, i.e. its offset differs from
 * the 1600 offset at some later instant (sampled on Jan 1 and Jul 1 of every year 1600–2400, memoised per zone).
 * Fixed-offset zones (UTC, Etc/UTC, Etc/GMT±n) have none.
 */
export function hasLmtLine(zone: IANAZone): boolean {
  const hit = LMT_LINE_CACHE.get(zone.name)
  if (hit !== undefined) return hit
  const o1600 = zone.offset(Date.UTC(1600, 0, 1))
  let found = false
  for (let y = 1600; y <= 2400 && !found; y++) {
    found = zone.offset(Date.UTC(y, 0, 1)) !== o1600 || zone.offset(Date.UTC(y, 6, 1)) !== o1600
  }
  LMT_LINE_CACHE.set(zone.name, found)
  return found
}

/**
 * spec astro-core §4.4 (Review log 8): isLmtEra(z, utcMs) = hasLmtLine(z) ∧ (z.offset(utcMs) == z.offset(1600-01-01)).
 */
export function isLmtEra(zone: IANAZone, utcMs: number): boolean {
  return hasLmtLine(zone) && zone.offset(utcMs) === zone.offset(Date.UTC(1600, 0, 1))
}

/**
 * spec astro-core §4.4 (Review log 9): the offset the wall clock showed at a UTC instant under `time.lmtPolicy`.
 * `birthplaceLongitude`: lon × 4 min while the zone is in its LMT era, else the zone offset (so gaps and overlaps at
 * the LMT → standard transition are those of the birthplace clock). `zoneLmt`: the zone offset.
 */
export function effectiveOffsetFn(zone: IANAZone, lon: number, policy: CalcSettings['core']['time']['lmtPolicy']): OffsetFn {
  if (policy !== 'birthplaceLongitude' || !hasLmtLine(zone)) return (u) => zone.offset(u)
  const lmt = lon * 4
  return (u) => (isLmtEra(zone, u) ? lmt : zone.offset(u))
}

/**
 * Wall-clock UTC offset (minutes east) at 12:00 of a civil date in the place's zone, under `time.lmtPolicy`
 * (astro-core §4.4). Used for the date-line shift of a day panchanga (astro-core §6.2 Review log 10); a noon inside a
 * gap or overlap takes the offset in force just after it.
 */
export function civilNoonOffset(
  place: Place,
  date: { year: number; month: number; day: number },
  settings: CalcSettings,
): { minutes: number; birthplaceLmt: boolean } {
  const zone = ianaZone(place.tz)
  const policy = settings.core.time.lmtPolicy
  const f = effectiveOffsetFn(zone, place.lon, policy)
  const wall = Date.UTC(date.year, date.month - 1, date.day, 12)
  const utc = wall - f(wall) * MIN_MS
  return { minutes: f(utc), birthplaceLmt: policy === 'birthplaceLongitude' && isLmtEra(zone, utc) }
}

/** Gap description (astro-core §4.3): offset before/after and the clock jump A → B nearest the wall time. */
function gapInfo(zoneOrFn: IANAZone | OffsetFn, wall: number): TimeGapInfo | null {
  const zone = { offset: offsetFnOf(zoneOrFn) }
  // Scan hourly around the wall time for the offset change nearest to it, then bisect to 1 ms.
  let best: { lo: number; hi: number } | null = null
  for (let k = -36; k < 36; k++) {
    const a = wall + k * HOUR_MS
    const b = a + HOUR_MS
    if (zone.offset(a) !== zone.offset(b)) {
      if (best === null || Math.abs(a - wall) < Math.abs(best.lo - wall)) best = { lo: a, hi: b }
    }
  }
  if (best === null) return null
  let { lo, hi } = best
  const oBefore = zone.offset(lo)
  while (hi - lo > 1) {
    const m = Math.floor((lo + hi) / 2)
    if (zone.offset(m) === oBefore) lo = m
    else hi = m
  }
  const oAfter = zone.offset(hi)
  const fmtWall = (ms: number): string => new Date(Math.round(ms)).toISOString().slice(0, 19)
  return {
    offsetBefore: oBefore,
    offsetAfter: oAfter,
    transitionUtcIso: new Date(hi).toISOString(),
    wallBefore: fmtWall(hi + oBefore * MIN_MS), // clock reading at the jump, old offset (e.g. 02:00)
    wallAfter: fmtWall(hi + oAfter * MIN_MS),
  }
}

// ---------------------------------------------------------------------------------------------------
// UTC → JD (astro-core §4.1 step 3)
// ---------------------------------------------------------------------------------------------------

function utcParts(utcMs: number): { y: number; mo: number; d: number; h: number; mi: number; s: number } {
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

function isoOf(utcMs: number): string {
  // Date clips to whole milliseconds (truncation toward zero), adequate for display/storage.
  return new Date(utcMs).toISOString()
}

function candidate(wall: number, offsetMinutes: number, conv: CalcSettings['core']['time']['jdConversion']): TimeCandidate {
  const utc = wall - offsetMinutes * MIN_MS
  const { jdTt, jdUt } = utcMsToJd(utc, conv)
  return { offsetMinutes, utcIso: isoOf(utc), jdUt, jdTt }
}

function fmtOffset(min: number): string {
  const sign = min < 0 ? '−' : '+'
  const totalSec = Math.round(Math.abs(min) * 60)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return `${sign}${h}:${String(m).padStart(2, '0')}${s ? `:${String(s).padStart(2, '0')}` : ''}`
}

/** astro-core §4.5: Indian-subcontinent places before 1956-01-01. */
function indiaHistorical(input: ChartInput, settings: CalcSettings): HistoricalOffsetAlternative[] {
  const dt = input.dateTime
  const before1956 = dt.year < 1956
  if (!settings.core.time.indiaHistoricalWarning || !before1956 || !INDIA_HISTORICAL_ZONES.includes(input.place.tz)) return []
  return [
    ...INDIA_HISTORICAL_OFFSETS.map((o) => ({ label: o.label, offsetMinutes: o.offsetMinutes })),
    { label: 'LMT' as const, offsetMinutes: input.place.lon * 4 },
  ]
}

const OFFSET_MATCH_TOL = 1e-9

/**
 * Resolve the input's wall time to UT1/TT (astro-core §4.1–4.5). Never throws for gaps/overlaps: it returns
 * status 'nonexistent' | 'ambiguous' with the candidates. Throws TimeError for invalid input / out-of-range dates.
 */
export function resolveTime(input: ChartInput, settings: CalcSettings): TimeResolution {
  const dt = input.dateTime
  validateLocalDateTime(dt)
  assertCivilDateInRange(dt)
  const place = input.place
  if (!Number.isFinite(place.lat) || place.lat < -90 || place.lat > 90) throw new TimeError('INVALID_INPUT', `latitude ${place.lat} out of range`)
  if (!Number.isFinite(place.lon) || place.lon < -180 || place.lon > 180) throw new TimeError('INVALID_INPUT', `longitude ${place.lon} out of range`)

  const conv = settings.core.time.jdConversion
  const wall = wallMs(dt)
  const warnings: ChartWarning[] = []
  const historicalAlternatives = indiaHistorical(input, settings)
  const base = {
    tzdataVersion: tzdataVersion(),
    jdConversion: conv,
    historicalAlternatives,
  }
  if (conv === 'julday') {
    warnings.push({
      code: 'TIME_JULDAY_LEGACY',
      severity: 'info',
      message: 'Legacy julday conversion: civil UTC treated as UT1 (difference < 0.9 s)',
      source: 'astro-core §4.1',
    })
  }

  const resolved = (
    offsetMinutes: number,
    offsetSource: OffsetSource,
    zone: string | null,
    lmtEra: boolean,
    candidates: TimeCandidate[],
    gap: TimeGapInfo | null,
  ): TimeResolution => {
    const c = candidate(wall, offsetMinutes, conv)
    return {
      status: 'ok',
      jdUt: c.jdUt,
      jdTt: c.jdTt,
      utcIso: c.utcIso,
      offsetMinutes,
      offsetSource,
      deltaTSeconds: (c.jdTt - c.jdUt) * 86400, // spec astro-core §4.1 step 5
      candidates,
      gap,
      zone,
      lmtEra,
      warnings,
      ...base,
    }
  }

  if (input.timeMode === 'fixedOffset') {
    const o = input.fixedOffsetMinutes
    if (o === undefined || !Number.isFinite(o) || Math.abs(o) > 18 * 60) {
      throw new TimeError('INVALID_INPUT', 'timeMode "fixedOffset" needs fixedOffsetMinutes within ±18 h')
    }
    warnings.push({
      code: 'TIME_FIXED_OFFSET',
      severity: 'info',
      message: `User-supplied UTC offset ${fmtOffset(o)} used`,
      source: 'astro-core §4.1',
      data: { offsetMinutes: o },
    })
    return resolved(o, 'fixedOffset', null, false, [], null)
  }

  if (input.timeMode === 'lmt') {
    // spec astro-core §4.1: offset = lon × 4 minutes (east positive)
    const o = place.lon * 4
    warnings.push({
      code: 'TIME_LMT_BIRTHPLACE',
      severity: 'info',
      message: `Local Mean Time of birthplace used (${fmtOffset(o)})`,
      source: 'astro-core §4.1',
      data: { offsetMinutes: o },
    })
    return resolved(o, 'lmt', null, false, [], null)
  }

  // timeMode = zone (IANA)
  const zone = ianaZone(place.tz)
  if (historicalAlternatives.length > 0) {
    warnings.push({
      code: 'TIME_INDIA_HISTORICAL',
      severity: 'warning',
      message:
        'Indian civil time before 1956 is not fully covered by the IANA database (Calcutta/Bombay local times, war time). Check the recorded time standard.',
      source: 'astro-core §4.5',
    })
  }
  // spec astro-core §4.4 (Review log 9): the wall clock's offset function under lmtPolicy. Under the DEFAULT
  // birthplaceLongitude it is lon × 4 min during the zone's LMT era, so the single/gap/overlap analysis below is
  // that of the birthplace clock (never the zone city's LMT followed by a substitution).
  const policy = settings.core.time.lmtPolicy
  const offsetAt = effectiveOffsetFn(zone, place.lon, policy)
  const lmtNote = (o: number): void => {
    const zoneLmt = zone.offset(Date.UTC(1600, 0, 1))
    if (policy === 'birthplaceLongitude') {
      warnings.push({
        code: 'TIME_LMT_BIRTHPLACE',
        severity: 'info',
        message: `Local Mean Time of birthplace used (${fmtOffset(o)}) instead of the zone's LMT (${fmtOffset(zoneLmt)})`,
        source: 'astro-core §4.4',
        data: { offsetMinutes: o, zoneLmtMinutes: zoneLmt },
      })
    } else {
      warnings.push({
        code: 'TIME_LMT_ZONE',
        severity: 'info',
        message: `Zone Local Mean Time ${fmtOffset(o)} used (reference city of ${place.tz}, not the birthplace)`,
        source: 'astro-core §4.4',
        data: { offsetMinutes: o },
      })
    }
  }
  const sols = resolveOffsets(offsetAt, wall)

  if (sols.length === 1) {
    const o = sols[0] as number
    const lmtEra = isLmtEra(zone, wall - o * MIN_MS)
    const cands = [candidate(wall, o, conv)]
    if (lmtEra) {
      lmtNote(o)
      return resolved(o, policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-zoneLmt', place.tz, true, cands, null)
    }
    return resolved(o, 'iana', place.tz, false, cands, null)
  }

  // Gap or overlap (astro-core §4.3): never resolved silently.
  const gap = sols.length === 0 ? gapInfo(offsetAt, wall) : null
  let offsets: number[]
  if (sols.length === 0) {
    if (gap === null) throw new TimeError('INTERNAL', `no offset found for ${place.tz} and no transition nearby`)
    offsets = [gap.offsetBefore, gap.offsetAfter].sort((a, b) => b - a) // earlier UTC first
  } else {
    offsets = sols
  }
  const candidates = offsets.map((o) => candidate(wall, o, conv))
  const status = sols.length === 0 ? 'nonexistent' : 'ambiguous'
  const date = `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`
  const message =
    status === 'nonexistent' && gap
      ? `This local time did not occur in ${place.tz} on ${date} (clocks jumped from ${gap.wallBefore.slice(11)} to ${gap.wallAfter.slice(11)})`
      : `This local time occurred twice in ${place.tz} on ${date}: ${candidates.map((c) => `${fmtOffset(c.offsetMinutes)} (${c.utcIso})`).join(' or ')}`
  warnings.push({
    code: status === 'nonexistent' ? 'TIME_NONEXISTENT' : 'TIME_AMBIGUOUS',
    severity: 'warning',
    message,
    source: 'astro-core §4.3',
  })

  let chosen: number | null = null
  const choice = input.offsetChoice
  if (choice) {
    const match = offsets.find((o) => Math.abs(o - choice.offsetMinutes) <= OFFSET_MATCH_TOL)
    if (match === undefined) {
      throw new TimeError(
        'TIME_UNRESOLVED',
        `offsetChoice ${choice.offsetMinutes} is not one of the candidate offsets ${offsets.join(', ')}`,
      )
    }
    chosen = match
  } else if (settings.core.time.ambiguityResolution === 'earlier') {
    chosen = offsets[0] ?? null
  } else if (settings.core.time.ambiguityResolution === 'later') {
    chosen = offsets[offsets.length - 1] ?? null
  }

  if (chosen !== null) {
    // A chosen candidate in the zone's LMT era is reported like a single solution (astro-core §4.4, Review log 9);
    // a substituted birthplace LMT is never labelled as an IANA offset.
    const lmtEra = isLmtEra(zone, wall - chosen * MIN_MS)
    if (lmtEra) lmtNote(chosen)
    const source: OffsetSource = lmtEra && policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-choice'
    return resolved(chosen, source, place.tz, lmtEra, candidates, gap)
  }
  return {
    status,
    jdUt: null,
    jdTt: null,
    utcIso: null,
    offsetMinutes: null,
    offsetSource: null,
    deltaTSeconds: null,
    candidates,
    gap,
    zone: place.tz,
    lmtEra: false,
    warnings,
    ...base,
  }
}

/** Narrowing helper: throws TimeError('TIME_UNRESOLVED') unless the resolution has a JD. */
export function requireResolved(
  r: TimeResolution,
): TimeResolution & { status: 'ok'; jdUt: number; jdTt: number; offsetMinutes: number; utcIso: string } {
  if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null || r.utcIso === null) {
    throw new TimeError('TIME_UNRESOLVED', `Local time is ${r.status}; choose one of the offered UTC offsets`)
  }
  return r as TimeResolution & { status: 'ok'; jdUt: number; jdTt: number; offsetMinutes: number; utcIso: string }
}
