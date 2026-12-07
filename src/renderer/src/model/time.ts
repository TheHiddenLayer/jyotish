/**
 * Instant → local wall time for display (display §3 `format.timeZone`, §8.2, §9.6; dashas §1.6). Formatting is
 * delegated to @shared/format (truncation, never rounding).
 */
import { DateTime } from 'luxon'
import { formatClock, formatDate, jdUtToWallParts, jdUtToWallPartsFixed, type WallParts } from '@shared/format'
import type { ChartInput, DayPanchanga, DisplaySettings, TimeResolution } from '@shared/types'

export type ZoneSpec = { kind: 'iana'; zone: string; label: string } | { kind: 'fixed'; offsetMinutes: number; label: string }

export const UTC_ZONE: ZoneSpec = { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }

export function systemZone(): ZoneSpec {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return { kind: 'iana', zone, label: zone }
}

export function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '−' : '+'
  const total = Math.round(Math.abs(offsetMinutes) * 60)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const base = `UTC${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  return s ? `${base}:${String(s).padStart(2, '0')}` : base
}

/** The parts of a time resolution that decide the chart's zone. */
export type ZoneTime = Pick<TimeResolution, 'offsetMinutes' | 'offsetSource'>

/** Offset sources that come from the IANA zone's own rules (astro-core §4.2–4.4); others replace the zone offset. */
const IANA_SOURCES: ReadonlySet<TimeResolution['offsetSource']> = new Set(['iana', 'iana-choice', 'iana-zoneLmt'])

/**
 * The chart's own time zone: the IANA zone when the offset actually used came from the zone's rules, otherwise the
 * fixed offset actually used (birthplace LMT under lmtPolicy = birthplaceLongitude, astro-core §4.4; LMT mode; user
 * offset), as recorded in the time resolution. An unresolved zone-mode time (offsetSource null) shows the IANA zone.
 */
export function chartZone(input: ChartInput, time: ZoneTime): ZoneSpec {
  if (input.timeMode === 'zone' && (time.offsetSource === null || IANA_SOURCES.has(time.offsetSource))) {
    return { kind: 'iana', zone: input.place.tz, label: input.place.tz }
  }
  const off = time.offsetMinutes ?? input.fixedOffsetMinutes ?? 0
  const lmt = input.timeMode === 'lmt' || time.offsetSource === 'birthplaceLmt' || time.offsetSource === 'lmt'
  return { kind: 'fixed', offsetMinutes: off, label: `${lmt ? 'LMT ' : ''}${formatOffset(off)}` }
}

/** display §3 `format.timeZone`: chart | system. */
export function displayZone(input: ChartInput, time: ZoneTime, d: DisplaySettings): ZoneSpec {
  return d.format.timeZone === 'system' ? systemZone() : chartZone(input, time)
}

export function wallParts(jdUt: number, z: ZoneSpec): WallParts {
  return z.kind === 'iana' ? jdUtToWallParts(jdUt, z.zone) : jdUtToWallPartsFixed(jdUt, z.offsetMinutes)
}

export function fmtDate(jdUt: number, z: ZoneSpec, d: DisplaySettings): string {
  return formatDate(wallParts(jdUt, z), d.format.date, d.format.numerals)
}

export function fmtTime(jdUt: number, z: ZoneSpec, d: DisplaySettings, seconds = false): string {
  return formatClock(wallParts(jdUt, z), { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })
}

export function fmtDateTime(jdUt: number, z: ZoneSpec, d: DisplaySettings, seconds = false): string {
  const p = wallParts(jdUt, z)
  return `${formatDate(p, d.format.date, d.format.numerals)} ${formatClock(p, { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })}`
}

/**
 * Wall-clock parts of the BIRTH instant in zone `z`, derived from the entered civil time and the resolved UTC offset
 * (never from `jdUt`). `jdUt` is UT1 (astro-core §4.1: swe_utc_to_jd), which differs from UTC by up to 0.9 s, so
 * re-formatting it as if it were UTC shows e.g. 01:29:59 for a birth entered as 01:30:00 (seconds are truncated, §4).
 * In the chart's own zone the entered wall time is returned unchanged; in any other zone the exact UTC instant
 * (wall − offset) is converted.
 */
export function birthWallParts(input: ChartInput, time: ZoneTime, z: ZoneSpec): WallParts {
  const dt = input.dateTime
  const own = chartZone(input, time)
  const same = own.kind === 'iana' ? z.kind === 'iana' && z.zone === own.zone : z.kind === 'fixed' && z.offsetMinutes === own.offsetMinutes
  if (same) return { year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: dt.second }
  const whole = Math.floor(dt.second)
  const wallMs = DateTime.fromObject({ year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: whole }, { zone: 'UTC' }).toMillis()
  const utcMs = wallMs + (dt.second - whole) * 1000 - (time.offsetMinutes ?? 0) * 60_000
  const shifted = z.kind === 'fixed' ? utcMs + z.offsetMinutes * 60_000 : utcMs
  const msFloor = Math.floor(shifted)
  const out = DateTime.fromMillis(msFloor, { zone: z.kind === 'iana' ? z.zone : 'UTC' })
  return { year: out.year, month: out.month, day: out.day, hour: out.hour, minute: out.minute, second: out.second + (out.millisecond + (shifted - msFloor)) / 1000 }
}

/** The birth date and time in zone `z` (see `birthWallParts`). */
export function fmtBirth(input: ChartInput, time: ZoneTime, z: ZoneSpec, d: DisplaySettings, seconds = true): string {
  const p = birthWallParts(input, time, z)
  return `${formatDate(p, d.format.date, d.format.numerals)} ${formatClock(p, { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })}`
}

/** Unix ms → JD (UT ≈ UTC; display resolution only). */
export function msToJd(ms: number): number {
  return ms / 86_400_000 + 2440587.5
}

export function jdToMs(jd: number): number {
  return (jd - 2440587.5) * 86_400_000
}

/** Civil "YYYY-MM-DD" of an instant in a zone. */
export function civilDate(jdUt: number, z: ZoneSpec): string {
  const p = wallParts(jdUt, z)
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/**
 * "YYYY-MM-DD" moved by n days (proleptic Gregorian), or null when `date` is not a complete valid date (e.g. while
 * the user is still typing it).
 */
export function shiftCivilDate(date: string, n: number): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const base = new Date(Date.UTC(2000, mo - 1, d))
  base.setUTCFullYear(y) // Date.UTC maps years 0–99 to 1900–1999
  if (!Number.isFinite(base.getTime()) || base.getUTCMonth() !== mo - 1 || base.getUTCDate() !== d) return null
  base.setUTCDate(base.getUTCDate() + n)
  const yy = base.getUTCFullYear()
  return `${String(yy).padStart(4, '0')}-${String(base.getUTCMonth() + 1).padStart(2, '0')}-${String(base.getUTCDate()).padStart(2, '0')}`
}

/**
 * The clock in which a day pañcāṅga is shown: the IANA zone, or the birthplace LMT when the engine used it for that
 * date (lmtPolicy = birthplaceLongitude in the zone's LMT era, astro-core §4.4).
 */
export function dayPanchangaZone(p: Pick<DayPanchanga, 'place' | 'civilOffset'>): ZoneSpec {
  if (!p.civilOffset.birthplaceLmt) return { kind: 'iana', zone: p.place.tz, label: p.place.tz }
  return { kind: 'fixed', offsetMinutes: p.civilOffset.minutes, label: `LMT ${formatOffset(p.civilOffset.minutes)}` }
}
