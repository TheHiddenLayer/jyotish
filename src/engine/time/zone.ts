/**
 * IANA offset resolution (spec astro-core §4.2, §4.3). Split out of the former src/engine/time.ts with no change
 * (plan C2); zone rules come only through the tz seam (src/shared/tz). W1 owner E4a.
 *
 * luxon's DateTime.fromObject is never used here because it silently resolves gaps and overlaps.
 */
import type { TimeGapInfo } from '@shared/types'
import { isValidZone, tzdbVersion, zoneOffsetMinutes } from '@shared/tz'
import { HOUR_MS, MIN_MS, TimeError } from './civil'

/** A zone's rules as the engine uses them: its id and its UTC offset (minutes east) at a UTC instant (ms). */
export interface Zone {
  readonly name: string
  offset(utcMs: number): number
}

/** UTC offset in minutes east as a function of the UTC instant (ms). */
export type OffsetFn = (utcMs: number) => number

/** Runtime tz database version (astro-core §4.2: recorded in every saved chart). */
export function tzdataVersion(): string {
  return tzdbVersion()
}

/** IANA zone or TimeError (astro-core §4.2: "must be valid, else error"). */
export function ianaZone(name: string): Zone {
  if (!isValidZone(name)) throw new TimeError('INVALID_INPUT', `Unknown IANA time zone "${name}"`)
  return { name, offset: (utcMs: number) => zoneOffsetMinutes(name, utcMs) }
}

export function offsetFnOf(zone: Zone | OffsetFn): OffsetFn {
  return typeof zone === 'function' ? zone : (u: number) => zone.offset(u)
}

/**
 * spec astro-core §4.2 resolveOffsets: self-consistent offsets (minutes east of UTC) for a wall time, sorted
 * descending (earlier UTC interpretation first). 0 → nonexistent, ≥2 → ambiguous.
 */
export function resolveOffsets(zone: Zone | OffsetFn, wall: number): number[] {
  const f = offsetFnOf(zone)
  const cands = new Set<number>()
  for (let k = -36; k <= 36; k++) cands.add(f(wall + k * HOUR_MS))
  const sols = [...cands].filter((o) => f(wall - o * MIN_MS) === o)
  return sols.sort((a, b) => b - a)
}

/** Gap description (astro-core §4.3): offset before/after and the clock jump A → B nearest the wall time. */
export function gapInfo(zoneOrFn: Zone | OffsetFn, wall: number): TimeGapInfo | null {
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
