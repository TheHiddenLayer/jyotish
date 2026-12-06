/** Shared helpers for the dasha tests (not a test file itself). */
import { expect } from 'vitest'
import type { CalcSettings, DashaPeriod, DeepPartial, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { gregorianToJd, jdToGregorian } from '@engine/math'
import { mergeCalcSettings } from '@engine/settings'
import type { CharaChart, Placement } from '@engine/dasha'

/** "YYYY-MM-DD HH:MM:SS.ss" (UT unless an offset in hours is given: the string is then local time) → JD. */
export function jdOf(s: string, offsetHours = 0): number {
  const m = /^(-?\d+)-(\d\d)-(\d\d)(?: (\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?)?$/.exec(s)
  if (!m) throw new Error(`bad date ${s}`)
  const h = Number(m[4] ?? 0) + Number(m[5] ?? 0) / 60 + Number(m[6] ?? 0) / 3600 - offsetHours
  return gregorianToJd(Number(m[1]), Number(m[2]), Number(m[3]), h)
}

/** JD → "YYYY-MM-DD" date (in a fixed-offset local time). */
export function dateOf(jd: number, offsetHours = 0): string {
  const g = jdToGregorian(jd + offsetHours / 24)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${g.year}-${p(g.month)}-${p(g.day)}`
}

/** JD → "YYYY-MM-DD HH:MM" truncated (local fixed offset). */
export function dateTimeOf(jd: number, offsetHours = 0): string {
  const x = jd + offsetHours / 24
  const g = jdToGregorian(x)
  const minutes = Math.floor(g.hour * 60 + 1e-9)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${g.year}-${p(g.month)}-${p(g.day)} ${p(Math.floor(minutes / 60))}:${p(minutes % 60)}`
}

/** Seconds of tolerance for instants printed to 0.01 s in the spec (half a unit plus float slack). */
export const PRINTED_TOL_S = 0.006

/** Assert |jd − expected| ≤ tolSeconds. */
export function expectInstant(jd: number, expected: string, tolSeconds = PRINTED_TOL_S, offsetHours = 0): void {
  const diff = Math.abs(jd - jdOf(expected, offsetHours)) * 86400
  expect(diff, `instant ${expected}: off by ${diff.toFixed(4)} s`).toBeLessThanOrEqual(tolSeconds)
}

export const S = (patch: DeepPartial<CalcSettings> = {}): CalcSettings => mergeCalcSettings(patch)

export function keys(ps: readonly DashaPeriod[]): unknown[] {
  return ps.map((p) => p.key)
}

/** Chart from sign/degree placements; unspecified grahas go to `filler`. */
export function chartOf(lagnaSign: number, placed: Partial<Record<PlanetId, [number, number]>>, filler: [number, number] = [6, 10]): CharaChart {
  const planets = {} as Record<PlanetId, Placement>
  for (const p of PLANET_IDS) {
    const v = placed[p] ?? filler
    planets[p] = { sign: v[0], deg: v[1] }
  }
  return { lagnaSign, planets }
}

/** Duration of a period in years under the linear model. */
export function yearsOf(p: DashaPeriod): number {
  return p.endYearsFromBirth - p.startYearsFromBirth
}
