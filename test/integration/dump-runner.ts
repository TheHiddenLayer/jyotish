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
 *
 * `dump_settings.calc` (optional) is a CalcSettings patch merged onto the defaults with the engine's validating merge
 * before the chart is computed (variant sweeps, oracle/variants/run.py); an invalid patch makes the case an error.
 * The oracle applies the same patch (oracle/py/dump_settings.py).
 *
 * `dump_settings.trial_offset_ms` (optional; BT6, docs/spec/redesign/IC.md §11) dumps the case exactly as the case with
 * `jd_ut′ = jdAtMs(jd_ut, v)`, every other field unchanged (`caseTrialOffset`). The oracle does the same in
 * oracle/dump.py.
 *
 * Each case also runs under `withEphemerisMemo` (one memo per case): an SE call that repeats one made earlier in the
 * case returns the earlier result instead of calling SE again (about a third of a case's calls), so the dump is faster
 * and byte-identical. `scripts/dump-ts.mjs` writes the entries with `dumpEntryText`, case by case, so a large sweep
 * never builds the whole file as one string (V8's string limit is reached near 1700 cases).
 */
import { resolve } from 'node:path'
import type { CalcSettings, DeepPartial } from '@shared/types'
import {
  canonicalDump,
  computeChartForInstant,
  DEFAULT_CALC_SETTINGS,
  initEphemeris,
  mergeCalcSettings,
  sweDeltaTSeconds,
  type CanonicalDump,
  type InstantCase,
} from '@engine/index'
import { withEphemerisMemo, withUserDeltaT } from '@engine/ephemeris'
import { jdAtMs } from '@engine/sensitivity'
import { TRIAL_OFFSET_MAX_MS } from '@shared/types'

export const EPHE_DIR = resolve('resources/ephe')

/**
 * A cross-check case; `delta_t` (days) is required in case files (ARCHITECTURE contract). `dump_settings` is the
 * optional per-case dump setting object: `ashtottari_force` (ARCHITECTURE "Extension: dashas-ext", validated by the
 * section itself), `calc` (a CalcSettings patch, see `caseCalcSettings`) and `trial_offset_ms` (see `caseTrialOffset`).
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

/**
 * The calculation settings of a case: the defaults, with `dump_settings.calc` merged on when present (validating
 * merge: an unknown key or invalid value throws SettingsError, so the case is reported as an error, never run with a
 * silently dropped patch). A `dump_settings` that is not an object leaves the defaults (as before `calc` existed).
 */
export function caseCalcSettings(c: Pick<DumpCase, 'dump_settings'>): CalcSettings {
  const ds = c.dump_settings
  if (typeof ds !== 'object' || ds === null || Array.isArray(ds)) return DEFAULT_CALC_SETTINGS
  const calc = (ds as Record<string, unknown>)['calc']
  if (calc === undefined) return DEFAULT_CALC_SETTINGS
  if (typeof calc !== 'object' || calc === null || Array.isArray(calc)) throw new Error('dump_settings.calc must be an object')
  return mergeCalcSettings(calc as DeepPartial<CalcSettings>, DEFAULT_CALC_SETTINGS)
}

/**
 * IC §11: the case's `dump_settings.trial_offset_ms`, or null without one. It must be an integer-valued number with
 * |v| ≤ TRIAL_OFFSET_MAX_MS (−0 read as 0); anything else throws, so the case is reported as an error.
 */
export function caseTrialOffset(c: Pick<DumpCase, 'dump_settings'>): number | null {
  const ds = c.dump_settings
  if (typeof ds !== 'object' || ds === null || Array.isArray(ds)) return null
  const v = (ds as Record<string, unknown>)['trial_offset_ms']
  if (v === undefined) return null
  if (!Number.isInteger(v) || Math.abs(v as number) > TRIAL_OFFSET_MAX_MS) {
    throw new Error(`dump_settings.trial_offset_ms must be an integer within ±${TRIAL_OFFSET_MAX_MS}`)
  }
  return v === 0 ? 0 : (v as number)
}

function dumpOne(recorded: DumpCase): CanonicalDump {
  const settings = caseCalcSettings(recorded)
  // IC §11: a trial case is dumped as the shifted case, as both the chart's case and the sections' `case`
  const offset = caseTrialOffset(recorded)
  const c: DumpCase = offset === null ? recorded : { ...recorded, jd_ut: jdAtMs(recorded.jd_ut, offset) }
  const kase = c as unknown as Readonly<Record<string, unknown>>
  const dt = c.delta_t
  if (dt === undefined) {
    return withEphemerisMemo(() => canonicalDump(c.id, computeChartForInstant(c, settings, sweDeltaTSeconds), c.dump_settings, kase))
  }
  return withUserDeltaT(dt, () =>
    withEphemerisMemo(() => canonicalDump(c.id, computeChartForInstant(c, settings, () => dt * 86400), c.dump_settings, kase)),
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

/**
 * The text of one entry as it appears inside the dump file's array: `JSON.stringify(entry, null, 1)` with every line
 * indented by one more space. The entries of a file joined by ",\n" between "[\n" and "\n]" are exactly
 * `JSON.stringify(entries, null, 1)` (JSON escapes a newline inside a string, so every line break is layout).
 */
export function dumpEntryText(entry: DumpEntry): string {
  return ` ${JSON.stringify(entry, null, 1).replaceAll('\n', '\n ')}`
}
