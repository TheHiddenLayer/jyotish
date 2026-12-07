/**
 * TypeScript side of the cross-check harness (docs/ARCHITECTURE.md "Cross-check canonical dump"): reads a cases JSON
 * array `[{ id, jd_ut, lat, lon, alt, tz_offset_hours, delta_t }]` and writes a JSON array of canonical dumps
 * (default settings) in the same order, the same shape as `oracle/dump.py`. A case that throws becomes
 * `{ id, error }` (the oracle does the same), so that one failure does not hide the others.
 *
 * `delta_t` (days, sweph 2.10.04 ΔT at the case instant, written by oracle/gen_cases.py) is fixed in SE for the whole
 * case with `withUserDeltaT` (swe_set_delta_t_userdef), exactly as the oracle does, so that ΔT-model differences
 * between the two SE builds cannot show up as diffs. A case without `delta_t` (built-in contract tests only) runs
 * with SE's own ΔT model, like the app.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  canonicalDump,
  computeChartForInstant,
  DEFAULT_CALC_SETTINGS,
  initEphemeris,
  sweDeltaTSeconds,
  type CanonicalDump,
  type InstantCase,
} from '@engine/index'
import { withUserDeltaT } from '@engine/ephemeris'

export const EPHE_DIR = resolve('resources/ephe')

/**
 * A cross-check case; `delta_t` (days) is required in case files (ARCHITECTURE contract). `dump_settings` is the
 * optional per-case dump setting of ARCHITECTURE "Extension: dashas-ext" (validated by the section itself).
 */
export type DumpCase = InstantCase & { delta_t?: number; dump_settings?: unknown }

const NUM_KEYS = ['jd_ut', 'lat', 'lon', 'alt', 'tz_offset_hours', 'delta_t'] as const

function isCase(x: unknown): x is DumpCase & { delta_t: number } {
  if (typeof x !== 'object' || x === null) return false
  const c = x as Record<string, unknown>
  return typeof c['id'] === 'string' && NUM_KEYS.every((k) => typeof c[k] === 'number' && Number.isFinite(c[k]))
}

/** Parses a case file; every case must carry `delta_t` (a file without it would compare ΔT models, not logic). */
export function parseCases(text: string): (DumpCase & { delta_t: number })[] {
  const raw: unknown = JSON.parse(text)
  if (!Array.isArray(raw)) throw new Error('cases file must hold a JSON array')
  return raw.map((c, i) => {
    if (!isCase(c)) {
      throw new Error(`case #${i} is not { id: string, jd_ut, lat, lon, alt, tz_offset_hours, delta_t: number }`)
    }
    return c
  })
}

export type DumpEntry = CanonicalDump | { id: string; error: string }

function dumpOne(c: DumpCase): CanonicalDump {
  const dt = c.delta_t
  if (dt === undefined) {
    return canonicalDump(c.id, computeChartForInstant(c, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds), c.dump_settings)
  }
  return withUserDeltaT(dt, () =>
    canonicalDump(c.id, computeChartForInstant(c, DEFAULT_CALC_SETTINGS, () => dt * 86400), c.dump_settings),
  )
}

export function dumpCases(cases: readonly DumpCase[]): DumpEntry[] {
  initEphemeris(EPHE_DIR)
  return cases.map((c) => {
    try {
      return dumpOne(c)
    } catch (e) {
      return { id: c.id, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
    }
  })
}

export function runDumpFile(casesPath: string, outPath: string): { cases: number; errors: number } {
  const out = dumpCases(parseCases(readFileSync(casesPath, 'utf8')))
  writeFileSync(outPath, JSON.stringify(out, null, 1))
  return { cases: out.length, errors: out.filter((d) => 'error' in d).length }
}
