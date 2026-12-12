// Shared helpers of the points tests (spec docs/spec/points.md).
import { resolve } from 'node:path'
import type { CalcSettings, ChartResult, DeepPartial } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { initEphemeris, sweDeltaTSeconds } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'

export function initEphe(): void {
  initEphemeris(resolve('resources/ephe'))
}

/** Deterministic PRNG (mulberry32) for reproducible sweeps. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Chart at a UT instant (ISO) and place; geocentric positions, so the offset only labels the civil date. */
export function chartAtUt(iso: string, lat: number, lon: number, patch: DeepPartial<CalcSettings> = {}, tzHours = 5.5): ChartResult {
  const jdUt = Date.parse(iso) / 86_400_000 + 2440587.5
  return computeChartForInstant({ id: iso, jd_ut: jdUt, lat, lon, alt: 0, tz_offset_hours: tzHours }, mergeCalcSettings(patch), sweDeltaTSeconds)
}

/**
 * The fixture chart of the argalā and dump tests: 1996-12-07 10:34 IST, Chennai 13.0878 N 80.2785 E (the birth of
 * E9.json E9-BB-03, whose JHora Bhṛgu Bindu that test checks). Mean nodes, Lahiri (defaults).
 */
export const CHENNAI_1996 = { iso: '1996-12-07T05:04:00Z', lat: 13.0878, lon: 80.2785 } as const

export function chennai1996(patch: DeepPartial<CalcSettings> = {}): ChartResult {
  return chartAtUt(CHENNAI_1996.iso, CHENNAI_1996.lat, CHENNAI_1996.lon, patch)
}
