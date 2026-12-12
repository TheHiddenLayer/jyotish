/**
 * Shared helpers of the yoga tests (docs/spec/yogas.md). Charts are built from placed longitudes through the same
 * upstream engine functions a computed chart uses (dignity, combustion, natures, vargas), then the shipped yoga
 * evaluator runs on them. Nothing here produces an expected value.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { BodyPosition, CalcSettings, ChartWarning, DeepPartial, PlanetId, YogaResultItem, YogasResult } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeDignity } from '@engine/dignity'
import { combustion } from '@engine/ephemeris'
import { computeNatures } from '@engine/natures'
import { mergeCalcSettings } from '@engine/settings'
import { computeVargas } from '@engine/vargas'
import { evaluateYogas, yogaFactsFrom, type YogaFacts } from '@engine/yogas'

export const SIGN_ABBR = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const

export function signAbbr(lon: number): string {
  const a = SIGN_ABBR[Math.floor((((lon % 360) + 360) % 360) / 30)]
  if (a === undefined) throw new Error(`no sign for ${lon}`)
  return a
}

/** A sign abbreviation and degrees in the sign → sidereal longitude. */
export function at(sign: (typeof SIGN_ABBR)[number], deg = 15): number {
  return 30 * SIGN_ABBR.indexOf(sign) + deg
}

export type Lons = Record<PlanetId, number>

/** A placed chart: the Lagna longitude and the nine graha longitudes (Ke = Ra + 180 unless given). */
export interface Placed {
  lagna: number
  lon: Lons
  timeKnown?: boolean
}

/**
 * The facts of a placed chart, read through the upstream engine: combustion (astro-core §7.2, longitude measure: no
 * ephemeris call), dignity (jaimini-misc §2.4, §4.1), natures (functional §1), D9 (vargas §2).
 */
export function factsOf(p: Placed, settings: CalcSettings): YogaFacts {
  if (settings.core.combustion.measure !== 'longitude') throw new Error('factsOf: placed charts support the longitude combustion measure only')
  const warnings: ChartWarning[] = []
  const bodies = {} as Record<PlanetId, BodyPosition>
  for (const id of PLANET_IDS) {
    const lon = p.lon[id]
    if (!Number.isFinite(lon) || lon < 0 || lon >= 360) throw new Error(`factsOf: longitude of ${id} must be in [0, 360): ${lon}`)
    bodies[id] = { lon, lat: 0, retrograde: false } as BodyPosition
  }
  const geo = { lat: 0, lon: 0, elevation: 0, dateLineShift: 0 }
  const comb = combustion(0, geo, bodies, settings, warnings)
  const dignity = computeDignity({ bodies, combustion: comb, magnitudes: null, settings, warnings })
  const vargas = computeVargas({ points: { As: p.lagna, ...p.lon }, settings, warnings })
  const natures = computeNatures(p.lon, settings.strength.common).result
  return yogaFactsFrom({ lagnaLon: p.lagna, lons: p.lon, dignity, natures, vargas, settings })
}

export function settingsOf(patch: DeepPartial<CalcSettings> = {}): CalcSettings {
  return mergeCalcSettings(patch)
}

/** The shipped evaluator on a placed chart. */
export function yogasOf(p: Placed, patch: DeepPartial<CalcSettings> = {}): YogasResult {
  const s = settingsOf(patch)
  return evaluateYogas(factsOf(p, s), s.yogas, p.timeKnown !== false)
}

export function item(r: YogasResult, key: string): YogaResultItem {
  const y = r.yogas.find((x) => x.key === key)
  if (y === undefined) throw new Error(`no item "${key}" (items: ${r.yogas.map((x) => x.key).join(', ')})`)
  return y
}

export function maybeItem(r: YogasResult, key: string): YogaResultItem | undefined {
  return r.yogas.find((x) => x.key === key)
}

/** The value of a condition of an item. */
export function cond(y: YogaResultItem, id: string): YogaResultItem['conditions'][number] {
  const c = y.conditions.find((x) => x.id === id)
  if (c === undefined) throw new Error(`${y.key}: no condition "${id}"`)
  return c
}

/**
 * A neutral base chart for constructed fixtures: Aries Lagna; Su Ta, Mo Le, Ma Sg, Me Ta, Ju Vi, Ve Ge, Sa Aq,
 * Ra Pi, Ke Vi. Fixtures move single grahas from it with `place`.
 */
export const BASE: Placed = {
  lagna: at('Ar', 5),
  lon: { Su: at('Ta', 10), Mo: at('Le', 10), Ma: at('Sg', 10), Me: at('Ta', 25), Ju: at('Vi', 10), Ve: at('Ge', 10), Sa: at('Aq', 10), Ra: at('Pi', 15), Ke: at('Vi', 15) },
}

/** A copy of a placed chart with some grahas (and optionally the Lagna) moved. */
export function place(base: Placed, moves: Partial<Lons> & { La?: number; timeKnown?: boolean }): Placed {
  const { La, timeKnown, ...lons } = moves
  return { lagna: La ?? base.lagna, lon: { ...base.lon, ...lons }, ...(timeKnown === undefined ? {} : { timeKnown }) }
}

// ---------------------------------------------------------------------------------------------------
// External vectors (test/fixtures/external/E10b.json)
// ---------------------------------------------------------------------------------------------------

export interface Vector {
  id: string
  rule: string
  tier: 'text-clause' | 'published-example' | 'enumeration'
  input: { lagna: number; lon: Lons; signs: Record<string, string>; timeKnown?: boolean } | string
  runs?: Record<string, DeepPartial<CalcSettings>>
  expected: Record<string, unknown>
  /** Where the expected value comes from (fixture schema "basis"), e.g. 'text', 'text+IMPL:Q11', 'published'. */
  basis: string
  agreement: 'agrees' | 'variant' | 'disagrees-by-design'
  handCheck?: boolean
  birth?: { jdUt: number; lat: number; lon: number; ayanamsa: string; time: string; printed: string }
  publishedClaim?: string
  source: string
}

export const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E10b.json'), 'utf8')) as {
  package: string
  vectors: Vector[]
  handWorked: { id: string; external: boolean; values: Record<string, number | number[]> }[]
}

export function vector(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E10b.json has no vector ${id}`)
  return v
}

export function placedOf(v: Vector): Placed {
  if (typeof v.input === 'string') throw new Error(`${v.id}: not a chart vector`)
  return { lagna: v.input.lagna, lon: v.input.lon, ...(v.input.timeKnown === undefined ? {} : { timeKnown: v.input.timeKnown }) }
}

const rec = (x: unknown, what: string): Record<string, unknown> => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error(`${what}: not an object: ${JSON.stringify(x)}`)
  return x as Record<string, unknown>
}

/** A failed field check of a vector expectation. */
export interface Mismatch {
  where: string
  want: unknown
  got: unknown
}

/**
 * Checks one run's partial expectation (E10b.json schema "expected.<run>.<key>") against a result and returns every
 * mismatch: fields present, id, participants, applicable, applicabilityReason, source, flags; conditions.<id>.value /
 * .pass; cancellations.<ruleId> = applies, or {applies, conditions: {<id>: {value, pass}}}, or a list = exactly the
 * rule ids listed (`[]`: none); counted = the item enters presentCount (§5.3: present, applicable = true, not minor,
 * no cancellation applies); `null` = no item; `$presentCount` (null when the birth time is unknown). A field the
 * fixture does not know fails.
 */
export function mismatches(expected: Record<string, unknown>, r: YogasResult, tag: string): Mismatch[] {
  const out: Mismatch[] = []
  const eq = (where: string, want: unknown, got: unknown): void => {
    if (JSON.stringify(want) !== JSON.stringify(got)) out.push({ where, want, got })
  }
  for (const [key, want] of Object.entries(expected)) {
    if (key === '$presentCount') {
      eq(`${tag} presentCount`, want, r.presentCount)
      continue
    }
    const y = maybeItem(r, key)
    if (want === null) {
      eq(`${tag} ${key} (no item)`, null, y === undefined ? null : y.key)
      continue
    }
    if (y === undefined) {
      out.push({ where: `${tag} ${key}`, want: 'an item', got: 'no item' })
      continue
    }
    for (const [field, w] of Object.entries(rec(want, `${tag} ${key}`))) {
      const where = `${tag} ${key}.${field}`
      switch (field) {
        case 'present':
        case 'id':
        case 'participants':
        case 'applicable':
          eq(where, w, y[field])
          break
        case 'applicabilityReason':
          eq(where, w, y.applicabilityReason ?? null)
          break
        case 'conditions':
          for (const [cid, cw] of Object.entries(rec(w, where))) {
            const c = y.conditions.find((x) => x.id === cid)
            if (c === undefined) {
              out.push({ where: `${where}.${cid}`, want: cw, got: 'no condition' })
              continue
            }
            for (const [k, v] of Object.entries(rec(cw, `${where}.${cid}`))) {
              if (k !== 'value' && k !== 'pass') throw new Error(`${where}.${cid}: unknown field ${k}`)
              eq(`${where}.${cid}.${k}`, v, c[k])
            }
          }
          break
        case 'counted':
          eq(where, w, y.present && y.applicable === true && !y.minor && !y.cancellations.some((c) => c.applies))
          break
        case 'cancellations':
          if (Array.isArray(w)) {
            // the list form: exactly these rule ids are listed, in this order
            eq(where, w, y.cancellations.map((c) => c.ruleId))
            break
          }
          for (const [rid, cw] of Object.entries(rec(w, where))) {
            const c = y.cancellations.find((x) => x.ruleId === rid)
            if (typeof cw === 'boolean') {
              eq(`${where}.${rid}`, cw, c === undefined ? 'no cancellation' : c.applies)
              continue
            }
            if (c === undefined) {
              out.push({ where: `${where}.${rid}`, want: cw, got: 'no cancellation' })
              continue
            }
            // the object form: {applies?, conditions?: {<id>: {value?, pass?}}}
            for (const [k, v] of Object.entries(rec(cw, `${where}.${rid}`))) {
              if (k === 'applies') {
                eq(`${where}.${rid}.applies`, v, c.applies)
                continue
              }
              if (k !== 'conditions') throw new Error(`${where}.${rid}: unknown field ${k}`)
              for (const [cid, ccw] of Object.entries(rec(v, `${where}.${rid}.conditions`))) {
                const cc = c.conditions.find((x) => x.id === cid)
                if (cc === undefined) {
                  out.push({ where: `${where}.${rid}.${cid}`, want: ccw, got: 'no condition' })
                  continue
                }
                for (const [kk, vv] of Object.entries(rec(ccw, `${where}.${rid}.${cid}`))) {
                  if (kk !== 'value' && kk !== 'pass') throw new Error(`${where}.${rid}.${cid}: unknown field ${kk}`)
                  eq(`${where}.${rid}.${cid}.${kk}`, vv, cc[kk])
                }
              }
            }
          }
          break
        case 'source':
        case 'flags':
          eq(where, w, y[field])
          break
        default:
          throw new Error(`${where}: unknown expected field`)
      }
    }
  }
  return out
}
