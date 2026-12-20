/**
 * Shared helpers of the bhāveśa tests (docs/spec/redesign/IR-OV.md §9): the external vectors of
 * test/fixtures/external/IR-OV.json, the spec's text and its §5 source strings, the instrument-state inputs, seeded
 * random charts, and the field checks of the fixture schema. Nothing here produces an expected value.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect } from 'vitest'
import type { BhaveshaResult, ChartInput, ChartResult, PlanetId, SignIndex } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { CIVIL_DATE_MAX, CIVIL_DATE_MIN } from '@shared/constants'
import { computeChartForInstant, DEFAULT_CALC_SETTINGS, initEphemeris, sweDeltaTSeconds } from '@engine/index'

initEphemeris(resolve('resources/ephe'))

export type Reference = BhaveshaResult['reference']
export type Lons = Record<PlanetId, number>

/** One expected record of IR-OV.json (its "schema"); each field is checked only when present. */
export interface ExpectedRecord {
  lords?: PlanetId[]
  lordsOf?: Record<string, PlanetId>
  lordHouse?: number[]
  lordHouseOf?: Record<string, number>
  countFromHouse?: number[]
  rows?: Record<string, Partial<Record<'lordHouse' | 'countFromHouse' | 'dusthanaFrom', number | null>>>
  ownHouse?: number[]
  dusthanaFrom?: Record<string, 6 | 8 | 12>
  occupants?: Record<string, PlanetId[]>
  occupantsIn?: Record<string, PlanetId[]>
  terminals?: BhaveshaResult['cycles']['terminals']
  terminalOf?: number[]
  paths?: Record<string, number[]>
  exchanges?: BhaveshaResult['exchanges']
  yogaIds?: Record<string, string>
}

export interface OvVector {
  id: string
  provenance: 'published' | 'text' | 'derived'
  source: string
  publishedClaim?: string
  working?: string
  input?: { lagna: number; lon: Lons; positionsFrom?: string; positions?: string }
  chart?: string
  chartInput?: ChartInput
  /** Longitudes §8 quotes at instants other than the vector's chart (SWE), with those instants (OV-D-08). */
  quotedLongitudes?: { body: PlanetId; jdUt: number; lon: number; at: string }[]
  expectedFromChart?: Reference | 'absent'
  expectedIndeterminate?: { includes?: string[]; excludes?: string[]; moonSigns?: number }
  expected: Partial<Record<Reference, ExpectedRecord>>
  published: string[]
}

export const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-OV.json'), 'utf8')) as { vectors: OvVector[] }

/** docs/spec/redesign/IR-OV.md, read at test time: the tests compare with its text and never restate it. */
export const SPEC = readFileSync(resolve('docs/spec/redesign/IR-OV.md'), 'utf8')

/** IR-OV §5: the two source strings, as the spec writes them. */
export const SPEC_SOURCE: Readonly<Record<Reference, string>> = (() => {
  const found = new Map<string, string>()
  for (const m of SPEC.matchAll(/^- `reference = '(lagna|moon)'`: `([^`]+)`$/gm)) found.set(m[1] ?? '', m[2] ?? '')
  const lagna = found.get('lagna')
  const moon = found.get('moon')
  if (found.size !== 2 || lagna === undefined || moon === undefined) throw new Error('IR-OV §5: expected the two source strings')
  return { lagna, moon }
})()

/** IR-OV §1: `LORD[s]`, Aries = 0, read from the spec's text, so that no test takes a lord from the engine's tables. */
export const SPEC_LORD: readonly PlanetId[] = (() => {
  const m = /`LORD\[s\]` \(JM §1, Y §1\.2\): ([^.]+)\./.exec(SPEC)
  const pairs = (m?.[1] ?? '').split(', ').map((x) => x.split(' '))
  const lords = pairs.map(([, p]) => p ?? '')
  const seven: readonly string[] = PLANET_IDS.slice(0, 7)
  if (pairs.map(([s]) => s).join(' ') !== 'Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi' || !lords.every((p) => seven.includes(p))) {
    throw new Error('IR-OV §1: expected LORD of the twelve signs from Aries, each lord one of the seven')
  }
  return lords as PlanetId[]
})()

export const STATES = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput } | null>

export function stateInput(key: string): ChartInput {
  const s = STATES[key]
  if (s === undefined || s === null) throw new Error(`instrument-states.json has no input "${key}"`)
  return s.input
}

/** The chart input of a vector: its instrument-state key, or its own ChartInput. */
export function vectorChartInput(v: OvVector): ChartInput {
  if (v.chart !== undefined) return stateInput(v.chart)
  if (v.chartInput !== undefined) return v.chartInput
  throw new Error(`${v.id}: no chart input`)
}

/** The bodies of placed longitudes: sign = floor(lon / 30) (half-open signs, AC §5.2). */
export function placedBodies(lon: Lons): Record<PlanetId, { sign: SignIndex; lon: number }> {
  const out = {} as Record<PlanetId, { sign: SignIndex; lon: number }>
  for (const p of PLANET_IDS) out[p] = { sign: Math.floor(lon[p] / 30), lon: lon[p] }
  return out
}

const row = (r: BhaveshaResult, h: number | string): BhaveshaResult['houses'][number] => {
  const x = r.houses[Number(h) - 1]
  if (x === undefined) throw new Error(`no row ${h}`)
  return x
}

/** Every field of `e` that is present, against the record `r` (IR-OV.json "schema"). */
export function expectRecord(r: BhaveshaResult, e: ExpectedRecord, label: string): void {
  expect(r.houses.map((x) => x.h), `${label} h`).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  if (e.lords) expect(r.houses.map((x) => x.lord), `${label} lords`).toEqual(e.lords)
  for (const [h, p] of Object.entries(e.lordsOf ?? {})) expect(row(r, h).lord, `${label} lord of ${h}`).toBe(p)
  if (e.lordHouse) expect(r.houses.map((x) => x.lordHouse), `${label} lordHouse`).toEqual(e.lordHouse)
  for (const [h, n] of Object.entries(e.lordHouseOf ?? {})) expect(row(r, h).lordHouse, `${label} lordHouse of ${h}`).toBe(n)
  if (e.countFromHouse) expect(r.houses.map((x) => x.countFromHouse), `${label} countFromHouse`).toEqual(e.countFromHouse)
  for (const [h, fields] of Object.entries(e.rows ?? {})) {
    for (const [k, v] of Object.entries(fields)) expect(row(r, h)[k as keyof typeof fields], `${label} row ${h} ${k}`).toBe(v)
  }
  if (e.ownHouse) expect(r.houses.filter((x) => x.ownHouse).map((x) => x.h), `${label} ownHouse`).toEqual(e.ownHouse)
  if (e.dusthanaFrom) {
    const want = r.houses.map((x) => e.dusthanaFrom?.[String(x.h)] ?? null)
    expect(r.houses.map((x) => x.dusthanaFrom), `${label} dusthanaFrom`).toEqual(want)
  }
  if (e.occupants) {
    const want = r.houses.map((x) => e.occupants?.[String(x.h)] ?? [])
    expect(r.houses.map((x) => x.occupants), `${label} occupants`).toEqual(want)
  }
  for (const [h, ps] of Object.entries(e.occupantsIn ?? {})) expect(row(r, h).occupants, `${label} occupants of ${h}`).toEqual(ps)
  if (e.terminals) expect(r.cycles.terminals, `${label} terminals`).toEqual(e.terminals)
  if (e.terminalOf) expect(r.cycles.terminalOf, `${label} terminalOf`).toEqual(e.terminalOf)
  for (const [h, p] of Object.entries(e.paths ?? {})) expect(r.cycles.paths[Number(h) - 1], `${label} path ${h}`).toEqual(p)
  if (e.exchanges) expect(r.exchanges, `${label} exchanges`).toEqual(e.exchanges)
}

/** Seeded PRNG (mulberry32), so every property run sees the same charts. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** JD UT of 12:00 UT on a civil date: the local date at any offset of ±12 h is that date (00:00 to 24:00). */
const jdNoonUt = (d: { year: number; month: number; day: number }): number => Date.UTC(d.year, d.month - 1, d.day, 12) / 86_400_000 + 2440587.5

/**
 * IR-OV §9 item 2: the span of the random instants, the app's accepted civil dates (astro-core §1.3), 12:00 UT of
 * 1800-02-01 to 12:00 UT of 2399-11-30, so that the zone date of every random chart is inside the range.
 */
export const RANDOM_JD_SPAN = { start: jdNoonUt(CIVIL_DATE_MIN), end: jdNoonUt(CIVIL_DATE_MAX) } as const

/**
 * `n` known-time charts at seeded random instants over the app's date range (`RANDOM_JD_SPAN`) and places
 * (latitudes −60° to 66°), default settings, without sensitivity windows (IR-OV §9 item 2).
 */
export function randomCharts(n: number, seed: number): ChartResult[] {
  const rnd = mulberry32(seed)
  const out: ChartResult[] = []
  for (let i = 0; i < n; i++) {
    const jd = RANDOM_JD_SPAN.start + rnd() * (RANDOM_JD_SPAN.end - RANDOM_JD_SPAN.start)
    const lat = -60 + rnd() * 126
    const lon = -180 + rnd() * 360
    const c = { id: `r${i}`, jd_ut: jd, lat, lon, alt: 0, tz_offset_hours: Math.round(lon / 15) }
    out.push(computeChartForInstant(c, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds, { sensitivity: false }))
  }
  return out
}

/** The chart's `bhavesha`; a chart without it fails the test that reads it. */
export function bhaveshaOf(chart: ChartResult, label: string): BhaveshaResult {
  if (chart.bhavesha === undefined) throw new Error(`${label}: the chart has no bhavesha`)
  return chart.bhavesha
}
