/**
 * Shared helpers of the transits tests (docs/spec/transits.md, plan E13a): the ephemeris, a chart input whose place
 * does not matter under geocentric settings, settings patches written as dotted keys, and instant conversions.
 */
import { resolve } from 'node:path'
import type { CalcSettings, ChartInput, DeepPartial, PlanetId, TransitEvent } from '@shared/types'
import { initEphemeris, sweDeltaTSeconds } from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { nakshatraOf, splitLongitude } from '@engine/math'

export const EPHE = resolve('resources/ephe')

export function initEphe(): void {
  initEphemeris(EPHE)
}

/** A chart input for vectors marked `chart: ANY` (geocentric defaults: the place does not move any position). */
export const ANY_CHART: ChartInput = {
  name: 'Transit test chart',
  dateTime: { year: 1990, month: 6, day: 15, hour: 9, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

/** `{ "core.nodes.type": "mean" }` → the defaults with that patch (validating merge). */
export function settingsOf(dotted: Record<string, unknown> | undefined): CalcSettings {
  const patch: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(dotted ?? {})) {
    const parts = key.split('.')
    let node = patch
    parts.forEach((p, i) => {
      if (i === parts.length - 1) node[p] = value
      else {
        if (typeof node[p] !== 'object' || node[p] === null) node[p] = {}
        node = node[p] as Record<string, unknown>
      }
    })
  }
  return Object.keys(patch).length === 0 ? DEFAULT_CALC_SETTINGS : mergeCalcSettings(patch as DeepPartial<CalcSettings>)
}

/** An ISO UTC instant ("2026-01-01T00:00:00Z", "2022-04-29T02:24Z") as a JD (UTC = UT1 within 1 s). */
export function jdOfUtc(s: string): number {
  const ms = Date.parse(s)
  if (!Number.isFinite(ms) || !s.endsWith('Z')) throw new Error(`bad UTC instant ${s}`)
  return ms / 86_400_000 + 2440587.5
}

/** JD TT → JD UT with the engine's ΔT (the fixture's stated conversion). */
export function utOfTt(jdTt: number): number {
  let u = jdTt
  for (let i = 0; i < 4; i += 1) u = jdTt - sweDeltaTSeconds(u) / 86400
  return u
}

/** The IST civil date (UT + 05:30) of a JD UT, "YYYY-MM-DD". */
export function istDate(jdUt: number): string {
  return new Date(Math.round((jdUt - 2440587.5) * 86_400_000) + 5.5 * 3_600_000).toISOString().slice(0, 10)
}

/** Whole days from IST date a to IST date b. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** A readable UTC rendering of a JD for failure messages. */
export function iso(jdUt: number): string {
  return new Date(Math.round((jdUt - 2440587.5) * 86_400_000)).toISOString()
}

export function signOf(lon: number): number {
  return splitLongitude(lon).sign
}

export function nakOf(lon: number): number {
  return nakshatraOf(lon).index
}

export function eventLabel(e: TransitEvent): string {
  return e.kind === 'station'
    ? `${e.body} station ${e.station} ${iso(e.jdUt)}`
    : `${e.body} ${e.kind} ${e.from}→${e.to} ${e.motion}${e.contrary ? ' contrary' : ''} ${iso(e.jdUt)}`
}

export const ALL: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
