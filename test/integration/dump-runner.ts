/**
 * TypeScript side of the cross-check harness (docs/ARCHITECTURE.md "Cross-check canonical dump"): reads a cases JSON
 * array `[{ id, jd_ut, lat, lon, alt, tz_offset_hours }]` and writes a JSON array of canonical dumps (default
 * settings) in the same order, the same shape as `oracle/dump.py`. A case that throws becomes `{ id, error }` (the
 * oracle does the same), so that one failure does not hide the others.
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

export const EPHE_DIR = resolve('resources/ephe')

function isCase(x: unknown): x is InstantCase {
  if (typeof x !== 'object' || x === null) return false
  const c = x as Record<string, unknown>
  return (
    typeof c['id'] === 'string' &&
    ['jd_ut', 'lat', 'lon', 'alt', 'tz_offset_hours'].every((k) => typeof c[k] === 'number' && Number.isFinite(c[k]))
  )
}

export function parseCases(text: string): InstantCase[] {
  const raw: unknown = JSON.parse(text)
  if (!Array.isArray(raw)) throw new Error('cases file must hold a JSON array')
  return raw.map((c, i) => {
    if (!isCase(c)) throw new Error(`case #${i} is not { id: string, jd_ut, lat, lon, alt, tz_offset_hours: number }`)
    return c
  })
}

export type DumpEntry = CanonicalDump | { id: string; error: string }

export function dumpCases(cases: readonly InstantCase[]): DumpEntry[] {
  initEphemeris(EPHE_DIR)
  return cases.map((c) => {
    try {
      return canonicalDump(c.id, computeChartForInstant(c, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds))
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
