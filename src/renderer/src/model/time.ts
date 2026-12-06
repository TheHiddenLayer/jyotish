/**
 * Instant → local wall time for display (display §3 `format.timeZone`, §8.2, §9.6; dashas §1.6). Formatting is
 * delegated to @shared/format (truncation, never rounding).
 */
import { formatClock, formatDate, jdUtToWallParts, jdUtToWallPartsFixed, type WallParts } from '@shared/format'
import type { ChartInput, DisplaySettings, TimeResolution } from '@shared/types'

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

/**
 * The chart's own time zone: the IANA zone for `zone` mode, otherwise the fixed offset actually used
 * (LMT / user offset), as recorded in the time resolution.
 */
export function chartZone(input: ChartInput, time: Pick<TimeResolution, 'offsetMinutes'>): ZoneSpec {
  if (input.timeMode === 'zone') return { kind: 'iana', zone: input.place.tz, label: input.place.tz }
  const off = time.offsetMinutes ?? input.fixedOffsetMinutes ?? 0
  return { kind: 'fixed', offsetMinutes: off, label: `${input.timeMode === 'lmt' ? 'LMT ' : ''}${formatOffset(off)}` }
}

/** display §3 `format.timeZone`: chart | system. */
export function displayZone(input: ChartInput, time: Pick<TimeResolution, 'offsetMinutes'>, d: DisplaySettings): ZoneSpec {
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
