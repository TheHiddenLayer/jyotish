/**
 * IR-JA's external vectors (test/fixtures/external/IR-JA.json; docs/spec/redesign/IR-JA.md §9) and the direct
 * recomputations its tests compare with (not a test file). None of the fixture's expected values was produced by this
 * repository's code. The recomputations read each position straight from `siderealPosition` (the call behind
 * `bodies.P.lon`) and rank with `karakasFromAdvancement` (jaimini-misc §6.1, the chart's own ranking), never through
 * src/engine/karakaStability.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CalcSettings, ChartInput, GeoPosition, JaiminiSettings, KarakaCode, PlanetId } from '@shared/types'
import { initEphemeris, isEphemerisInitialised } from '@engine/index'
import { siderealPosition } from '@engine/ephemeris'
import { karakaAdvancement, karakaNames, karakaParticipants, karakasFromAdvancement } from '@engine/jaimini'
import { signIndex } from '@engine/math'
import { mergeCalcSettings } from '@engine/settings'
import { vargaSign } from '@engine/vargas'

export type Rec = Record<string, unknown>
export type Scheme = JaiminiSettings['karaka']['scheme']

export interface IrjaVector {
  id: string
  provenance: 'published' | 'text' | 'derived'
  input?: Omit<ChartInput, 'place'> & { place: string }
  expected: Rec
  [field: string]: unknown
}

interface Fixture {
  package: string
  places: Record<string, ChartInput['place']>
  vectors: IrjaVector[]
}

export const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-JA.json'), 'utf8')) as Fixture

export function initEphe(): void {
  if (!isEphemerisInitialised()) initEphemeris(resolve('resources/ephe'))
}

/** The vector `id`; `tested` records that a test read it. */
export function irjaVector(id: string, tested: Set<string>): IrjaVector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-JA.json has no vector ${id}`)
  tested.add(id)
  return v
}

export function irjaIds(prefix: string): string[] {
  return FIXTURE.vectors.map((v) => v.id).filter((id) => id.startsWith(prefix))
}

export function placeOf(name: string): ChartInput['place'] {
  const p = FIXTURE.places[name]
  if (p === undefined) throw new Error(`IR-JA.json has no place ${name}`)
  return p
}

/** The vector's chart input, its place looked up in the fixture's `places`. */
export function inputOf(v: IrjaVector): ChartInput {
  if (v.input === undefined) throw new Error(`${v.id} has no input`)
  return { ...v.input, place: placeOf(v.input.place) }
}

/** A dotted-key settings patch (as in the fixture) over the defaults. */
export function settingsOf(patch: Record<string, unknown>): CalcSettings {
  const nested: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.split('.')
    let node = nested
    for (const k of keys.slice(0, -1)) node = (node[k] ??= {}) as Record<string, unknown>
    node[keys.at(-1) as string] = value
  }
  return mergeCalcSettings(nested)
}

/** astro-core §1.4.3: `jd(k) = jdUt + k / 86400000`, exactly this expression. */
export const jdAt = (jdUt: number, k: number): number => jdUt + k / 86_400_000

/** The chart's position observer (only lat, lon and elevation are read, and only for topocentric positions). */
export function geoOfPlace(place: ChartInput['place']): GeoPosition {
  return { lat: place.lat, lon: place.lon, elevation: place.elevation ?? 0 }
}

/**
 * The positions of the eight kāraka participants at one instant, recomputed directly (IR-JA §1). `speeds` are IR-JA §1's
 * speeds: Rāhu's is the geocentric call's (§1 Speeds), every other the chart's own `speedLon`.
 */
export interface Direct {
  lons: Partial<Record<PlanetId, number>>
  speeds: Partial<Record<PlanetId, number>>
  signs: Partial<Record<PlanetId, number>>
  advs: Partial<Record<PlanetId, number>>
}

/** Su Mo Ma Me Ju Ve Sa Ra: every participant of every scheme, in CANON order. */
export const CANON = karakaParticipants('eight')

/** The settings of IR-JA §1's geocentric call for Rāhu's speed: the same, without topocentric positions. */
export const geocentricOf = (settings: CalcSettings): CalcSettings => mergeCalcSettings({ core: { positions: { topocentric: false } } }, settings)

/** `direct(k)` on the grid `jd(k) = base + k/86400000`, memoised by the integer k. */
export function directOn(base: number, geo: GeoPosition, settings: CalcSettings): (k: number) => Direct {
  const memo = new Map<number, Direct>()
  const geocentric = geocentricOf(settings)
  return (k) => {
    let d = memo.get(k)
    if (d === undefined) {
      const jd = jdAt(base, k)
      d = { lons: {}, speeds: {}, signs: {}, advs: {} }
      for (const P of CANON) {
        const p = siderealPosition(jd, P, settings, geo)
        d.lons[P] = p.lon
        d.speeds[P] = P === 'Ra' ? siderealPosition(jd, P, geocentric).speedLon : p.speedLon
        d.signs[P] = signIndex(p.lon)
        d.advs[P] = karakaAdvancement(P, p.lon)
      }
      memo.set(k, d)
    }
    return d
  }
}

/** The chart's ranking of the positions (jaimini-misc §6.1) under a scheme and tie precision. */
export interface Ranked {
  /** Each participant's slot: the index of its kāraka in `karakaNames(scheme)`. */
  slots: Partial<Record<PlanetId, number>>
  /** The participants in the record's order (slot order, ties in CANON order). */
  order: PlanetId[]
  /** The assignments' [karaka, planet] pairs, vacancies included. */
  assignments: [KarakaCode, PlanetId | null][]
}

export function rank(d: Direct, scheme: Scheme, tiePrecision: JaiminiSettings['karaka']['tiePrecision']): Ranked {
  const parts = karakaParticipants(scheme)
  const names = karakaNames(scheme)
  const advs: Partial<Record<PlanetId, number>> = {}
  for (const P of parts) advs[P] = d.advs[P]
  const r = karakasFromAdvancement(advs, scheme, tiePrecision)
  const slots: Partial<Record<PlanetId, number>> = {}
  for (const P of parts) slots[P] = names.indexOf(r.byPlanet[P] as KarakaCode)
  return {
    slots,
    order: r.assignments.flatMap((a) => (a.planet === null ? [] : [a.planet])),
    assignments: r.assignments.map((a) => [a.karaka, a.planet]),
  }
}

/** The D9 sign of a participant's actual longitude (jaimini-misc §6.2). */
export const d9Of = (d: Direct, P: PlanetId, settings: CalcSettings): number => vargaSign(d.lons[P] as number, 'D9', settings)

/** mulberry32: a small deterministic PRNG, so the seeded charts are the same on every run. */
export function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** IR-JA §1's samples of the grid range [k0, k1]: k0, k0 + 600 000, … below k1, then k1. */
export function samplesOf(k0: number, k1: number): number[] {
  const out: number[] = []
  for (let k = k0; k < k1; k += 600_000) out.push(k)
  out.push(k1)
  return out
}

/**
 * IR-JA §1's brackets: wherever `pred` differs at two consecutive samples a < b, the left instant c of (c, c + 1) found
 * by integer bisection, so that pred(c) = pred(a) and pred(c + 1) = pred(b). The tests' own search for the station
 * brackets (`speed > 0`) and the pairs' equal-rate brackets (`rate_P − rate_Q > 0`).
 */
export function bracketsOf(samples: readonly number[], pred: (k: number) => boolean): number[] {
  const out: number[] = []
  for (let i = 1; i < samples.length; i++) {
    let lo = samples[i - 1] as number
    let hi = samples[i] as number
    const atLo = pred(lo)
    if (atLo === pred(hi)) continue
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2)
      if (pred(m) === atLo) lo = m
      else hi = m
    }
    out.push(lo)
  }
  return out
}

/** The advancement's rate (Rāhu's negated: `30 − d`). */
export const rateOf = (d: Direct, P: PlanetId): number => (P === 'Ra' ? -(d.speeds[P] as number) : (d.speeds[P] as number))
