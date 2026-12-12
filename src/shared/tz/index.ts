/**
 * Time-zone seam (plan C2, PF E0 item 6): every zone-rule lookup in the engine (src/engine/time/*) and the shared
 * formatter (format.ts `zoneOffsetMs`, read by `wallPartsAt`) goes through this module, so the zone-rule source can be replaced in one
 * place (W1 owner E4a: pinned tzdb). Today it is the runtime's ICU data through luxon's IANAZone, with exactly the
 * arithmetic the callers used before (behaviour-neutral).
 *
 * DOM-safe: used by the renderer too (no `process` reference except through globalThis).
 */
import { IANAZone } from 'luxon'
import type { ZoneRulesProvenance } from '../types/time'

const ZONES = new Map<string, IANAZone | null>()

function zoneOf(name: string): IANAZone | null {
  let z = ZONES.get(name)
  if (z === undefined) {
    const c = IANAZone.create(name)
    z = c.isValid ? c : null
    ZONES.set(name, z)
  }
  return z
}

/** True iff `name` is an IANA zone id known to the current zone rules. */
export function isValidZone(name: string): boolean {
  return zoneOf(name) !== null
}

/**
 * UTC offset of zone `name` at the UTC instant `utcMs`, in minutes east of UTC (may be fractional for LMT-style
 * offsets). Throws RangeError for an unknown zone.
 */
export function zoneOffsetMinutes(name: string, utcMs: number): number {
  const z = zoneOf(name)
  if (z === null) throw new RangeError(`invalid zone ${name}`)
  return z.offset(utcMs)
}

/**
 * Abbreviation of zone `name` at `utcMs` (e.g. "IST"), or null when the zone rules give none. The runtime ICU source
 * reports none (its short names are locale-dependent), so this is always null until a pinned tzdb ships (E4a).
 */
export function zoneAbbreviation(_name: string, _utcMs: number): string | null {
  return null
}

/** Version of the zone rules in use: the runtime's tzdata version (`process.versions.tz`), or 'unknown'. */
export function tzdbVersion(): string {
  const proc = (globalThis as { process?: { versions?: { tz?: string } } }).process
  return proc?.versions?.tz ?? 'unknown'
}

/** Provenance of the zone rules used for zone `name` (SCOPE: the runtime ICU data until a pinned tzdb ships). */
export function zoneRulesFor(_name: string): ZoneRulesProvenance {
  return { source: 'runtime-icu', version: tzdbVersion() }
}
