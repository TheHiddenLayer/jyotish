/**
 * AV6 (docs/spec/redesign/IR-AV.md §6, §10.5, §11): the per-contributor unknown-time keys `ashtakavarga.prastara.<C>`.
 * The §10.5 vectors (test/fixtures/external/IR-AV.json, derived with pyswisseph); soundness and completeness on 23
 * unknown-time charts (the six vector dates, the two other date-line slivers of E15 and 15 random ones, polar included)
 * against the prastāra columns of `computeAshtakavarga` at 30-s steps over the window; `As` listed exactly when the
 * Lagna takes two signs, always in a window longer than its longest stay in one sign (§6.3 item 2); the record key
 * `ashtakavarga` listed iff some `ashtakavarga.*` key is, and a node's change of sign moving the record with no column
 * (§6.1); and §6.2's lemma by enumeration.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AvContributor, CalcSettings, ChartInput, ChartResult, PlanetId, StrengthSettings } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { AV_CONTRIBUTORS, bavTable, computeAshtakavarga, type AshtakavargaSigns } from '@engine/ashtakavarga'
import { lagnaAndMc, siderealPosition } from '@engine/ephemeris'
import { placeGeo } from '@engine/math'
import { mulberry32, S, unknownInput, vector, ZONES, type FixturePlace } from './helpers'

interface Av6Vector {
  id: string
  input: { place: FixturePlace; date: string }
  expected: { listed: AvContributor[]; lagnaSigns?: number[] }
}
const VECTORS = (JSON.parse(readFileSync(resolve('test/fixtures/external/IR-AV.json'), 'utf8')) as { vectors: { id: string }[] }).vectors.filter((v) =>
  v.id.startsWith('AV6-'),
) as Av6Vector[]

const KEY = 'ashtakavarga.prastara.'
/** §6.3 item 2: the Lagna's longest stay in one sidereal sign at any latitude, in days (13.80 h at 84.09°, rounded up). */
const LONGEST_STAY_DAYS = 13.81 / 24
const chartOf = (input: ChartInput, s: CalcSettings = S()): ChartResult => computeChart(input, s, { sensitivity: false })
/** The contributors whose `ashtakavarga.prastara.<C>` key the chart lists, in CONTRIB order. */
const listed = (c: ChartResult): AvContributor[] => AV_CONTRIBUTORS.filter((C) => (c.indeterminate ?? []).includes(`${KEY}${C}`))

/** The D1 signs of the nine grahas and the Lagna at instant t (the chart's settings, geocentric, the birthplace's Lagna). */
function signsAt(c: ChartResult, t: number): AshtakavargaSigns {
  const out = {} as AshtakavargaSigns
  for (const p of PLANET_IDS) out[p] = Math.floor(siderealPosition(t, p, c.settings, null).lon / 30) % 12
  out.As = Math.floor(lagnaAndMc(t, placeGeo(c.input.place), c.settings).lagna / 30) % 12
  return out
}

/** The window sampled at 30-s steps from U0, and U1 − 1e-9 d. */
function samples(c: ChartResult): number[] {
  const w = c.unknownTime?.window
  if (w === undefined) throw new Error('no window')
  const out: number[] = []
  for (let k = 0; w.start + (k * 30) / 86400 < w.end; k++) out.push(w.start + (k * 30) / 86400)
  out.push(w.end - 1e-9)
  return out
}

/**
 * Per contributor, the distinct 7 × 12 columns `[P[T][C] for T in SEVEN]` over the samples and the signs each took; and
 * the distinct (Rāhu, Ketu) sign pairs.
 */
function walk(c: ChartResult): { columns: Record<AvContributor, Set<string>>; signs: Record<AvContributor, Set<number>>; nodes: Set<string> } {
  const columns = Object.fromEntries(AV_CONTRIBUTORS.map((C) => [C, new Set<string>()])) as Record<AvContributor, Set<string>>
  const signs = Object.fromEntries(AV_CONTRIBUTORS.map((C) => [C, new Set<number>()])) as Record<AvContributor, Set<number>>
  const nodes = new Set<string>()
  const seen = new Set<string>()
  for (const t of samples(c)) {
    const s = signsAt(c, t)
    for (const C of AV_CONTRIBUTORS) signs[C].add(s[C])
    nodes.add(`${s.Ra} ${s.Ke}`)
    const key = JSON.stringify(s)
    if (seen.has(key)) continue
    seen.add(key)
    const av = computeAshtakavarga(s, c.settings)
    for (const C of AV_CONTRIBUTORS) columns[C].add(JSON.stringify(SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])))
  }
  return { columns, signs, nodes }
}

/** The `ashtakavarga` record key and every `ashtakavarga.*` key the chart lists. */
const family = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => k === 'ashtakavarga' || k.startsWith('ashtakavarga.'))

/** The 23 unknown-time charts of §11: the six vector dates, the E15-V25 and V26 slivers, 11 random dates at the UT test zones and 4 polar ones. */
const POLAR: readonly FixturePlace[] = [
  { lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' },
  { lat: 78.2232, lon: 15.6267, elevation: 10, tz: 'Europe/Oslo' },
  { lat: 71.2906, lon: -156.7886, elevation: 5, tz: 'America/Anchorage' },
  { lat: -77.8419, lon: 166.6863, elevation: 10, tz: 'Pacific/Auckland' },
]
const CASES: readonly { label: string; input: ChartInput }[] = (() => {
  const r = mulberry32(6_2_0_2_6)
  const date = (): string => {
    const y = 1900 + Math.floor(r() * 200)
    const m = 1 + Math.floor(r() * 12)
    const d = 1 + Math.floor(r() * 28)
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  const out = VECTORS.map((v) => ({ label: v.id, input: unknownInput(v.input.place, v.input.date, v.id) }))
  for (const id of ['E15-V25', 'E15-V26']) {
    const e = vector(id)
    if (e.input.place === undefined || e.input.date === undefined) throw new Error(`${id}: no place or date`)
    out.push({ label: `${id} sliver`, input: unknownInput(e.input.place, e.input.date, id) })
  }
  for (let i = 0; i < 11; i++) {
    const [tz, lat, lon] = ZONES[Math.floor(r() * ZONES.length)] as [string, number, number]
    const d = date()
    out.push({ label: `${tz} ${d}`, input: unknownInput({ lat, lon, elevation: 0, tz }, d, `random ${i}`) })
  }
  for (const p of POLAR) {
    const d = date()
    out.push({ label: `polar ${p.lat} ${d}`, input: unknownInput(p, d, `polar ${p.lat}`) })
  }
  return out
})()

describe('AV6 vectors (IR-AV §10.5)', () => {
  it.each(VECTORS.map((v) => [v.id, v] as const))('%s: the listed contributors', (_id, v) => {
    const c = chartOf(unknownInput(v.input.place, v.input.date, v.id))
    expect(listed(c).sort()).toEqual([...v.expected.listed].sort())
    // the record key is listed iff some ashtakavarga.* key is (§6.1)
    const keys = family(c)
    expect(keys.includes('ashtakavarga')).toBe(keys.some((k) => k.startsWith('ashtakavarga.')))
    if (v.expected.lagnaSigns !== undefined) expect([...walk(c).signs.As].sort((a, b) => a - b)).toEqual(v.expected.lagnaSigns)
  })

  it('AV6-GUAM: a 2-s date-line sliver lists no ashtakavarga key at all', () => {
    const v = VECTORS.find((x) => x.id === 'AV6-GUAM') as Av6Vector
    const c = chartOf(unknownInput(v.input.place, v.input.date, v.id))
    const w = c.unknownTime?.window
    expect(w === undefined ? null : Math.round((w.end - w.start) * 86400)).toBe(2)
    expect(family(c)).toEqual([])
    expect(walk(c).nodes.size).toBe(1)
    expect(c.indeterminate ?? []).toContain('lagna')
  })

  it('six vectors, and a known birth time lists no prastāra key', () => {
    expect(VECTORS.map((v) => v.id)).toEqual(['AV6-REF', 'AV6-CHN15', 'AV6-CHN16', 'AV6-DEL', 'AV6-TRO', 'AV6-GUAM'])
    const v = VECTORS[0] as Av6Vector
    const known = { ...unknownInput(v.input.place, v.input.date), timeKnown: true }
    expect((chartOf(known).indeterminate ?? []).filter((k) => k.startsWith(KEY))).toEqual([])
  })
})

describe('IR-AV §6.3 on 23 unknown-time charts (30-s steps over the window)', () => {
  it('23 charts, three of them date-line slivers shorter than the longest stay', () => {
    expect(CASES.length).toBe(23)
    const short = CASES.map((x) => chartOf(x.input).unknownTime?.window).filter((w) => w !== undefined && w.end - w.start < LONGEST_STAY_DAYS)
    expect(short.length).toBe(3) // AV6-GUAM, E15-V25, E15-V26
  })

  it.each(CASES.map((x) => [x.label, x] as const))('%s: sound, complete, As listed iff the Lagna takes two signs, the record key iff any key of the family', (_label, x) => {
    const c = chartOf(x.input)
    const { columns, signs, nodes } = walk(c)
    const on = listed(c)
    const flagged = new Set(c.indeterminate ?? [])
    for (const C of AV_CONTRIBUTORS) {
      // soundness: an absent key's column is one value over the window
      if (!on.includes(C)) expect(columns[C].size, `${C} absent but its column moves`).toBe(1)
      else {
        // completeness: a listed contributor's sign and column move, and a graha's sign key is listed too
        expect(signs[C].size, `${C} listed`).toBeGreaterThan(1)
        expect(columns[C].size, `${C} listed`).toBeGreaterThan(1)
      }
      if (C !== 'As') expect(on.includes(C), `prastara.${C} iff bodies.${C}.sign`).toBe(flagged.has(`bodies.${C as PlanetId}.sign`))
    }
    // item 2: As is listed iff the Lagna takes two signs, and it does in every window longer than its longest stay
    expect(on.includes('As'), 'As listed iff the Lagna takes two signs').toBe(signs.As.size > 1)
    const w = c.unknownTime?.window
    if (w === undefined) throw new Error('no window')
    if (w.end - w.start > LONGEST_STAY_DAYS) expect(on).toContain('As')
    // §6.1: the record key is listed iff some ashtakavarga.* key is; with no column moving and no node changing sign,
    // no key of the family is listed
    const keys = family(c)
    expect(keys.includes('ashtakavarga'), 'the record key iff some ashtakavarga.* key').toBe(keys.some((k) => k.startsWith('ashtakavarga.')))
    if (on.length === 0 && nodes.size === 1) expect(keys).toEqual([])
  })
})

describe('IR-AV §6.1: the nodes as occupants move the record without a prastāra column', () => {
  it("a node's change of sign alone changes an ekādhipatya row under planetsLagnaNodes and planetsNodes, never a column", () => {
    // AV-V1 (strength §A8.7): Ketu alone in Sc; then both nodes one sign back (Ra Ar, Ke Li), every other sign kept
    const before: AshtakavargaSigns = { Su: 3, Mo: 3, Ma: 2, Me: 3, Ju: 6, Ve: 3, Sa: 3, Ra: 1, Ke: 7, As: 1 }
    const after: AshtakavargaSigns = { ...before, Ra: 0, Ke: 6 }
    const moved: string[] = []
    for (const occupants of ['planetsLagnaNodes', 'planetsLagna', 'planetsNodes', 'planetsOnly'] as const) {
      const s = S({ strength: { ashtakavarga: { ekadhipatya: { occupants } } } })
      const [a, b] = [computeAshtakavarga(before, s), computeAshtakavarga(after, s)]
      expect(b.prastara, occupants).toEqual(a.prastara)
      expect([b.bav, b.sav, b.trikona], occupants).toEqual([a.bav, a.sav, a.trikona])
      if (JSON.stringify(b.ekadhipatya) !== JSON.stringify(a.ekadhipatya)) moved.push(occupants)
    }
    expect(moved).toEqual(['planetsLagnaNodes', 'planetsNodes'])
  })
})

describe('IR-AV §6.2 lemma by enumeration', () => {
  const VARIANTS: readonly StrengthSettings['ashtakavarga']['bavVariant'][] = ['bphs', 'varahamihira', 'bphsLiteralText']
  /** The set of signs offset 0..11 from the contributor that row `houses` marks, rotated by d. */
  const rotated = (houses: readonly number[], d: number): string =>
    houses
      .map((h) => (h - 1 + d) % 12)
      .sort((a, b) => a - b)
      .join()

  it('rotating a contributor by d ∈ 1..11 signs changes its 7 × 12 column: 8 contributors × 3 variants × 11 rotations', () => {
    let cases = 0
    for (const v of VARIANTS) {
      const t = bavTable(v)
      for (const C of AV_CONTRIBUTORS) {
        for (let d = 1; d < 12; d++) {
          expect(
            SEVEN_PLANET_IDS.some((T) => rotated(t[T][C], d) !== rotated(t[T][C], 0)),
            `${v} ${C} by ${d}`,
          ).toBe(true)
          cases++
        }
      }
    }
    expect(cases).toBe(264)
  })

  it('the single rows invariant under a rotation: Sa←Ju by 6 in every variant, Ve←Ma by 6 under varahamihira, no other', () => {
    const found: string[] = []
    for (const v of VARIANTS) {
      const t = bavTable(v)
      for (const T of SEVEN_PLANET_IDS) {
        for (const C of AV_CONTRIBUTORS) for (let d = 1; d < 12; d++) if (rotated(t[T][C], d) === rotated(t[T][C], 0)) found.push(`${v} ${T}←${C} ${d}`)
      }
    }
    expect(found).toEqual(['bphs Sa←Ju 6', 'varahamihira Ve←Ma 6', 'varahamihira Sa←Ju 6', 'bphsLiteralText Sa←Ju 6'])
  })

  it('so a column names its sign: the 12 columns of each contributor are distinct, in every variant', () => {
    for (const v of VARIANTS) {
      const settings = S({ strength: { ashtakavarga: { bavVariant: v } } })
      for (const C of AV_CONTRIBUTORS) {
        const cols = new Set<string>()
        for (let sign = 0; sign < 12; sign++) {
          const signs = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 6, As: 0, [C]: sign } as AshtakavargaSigns
          const av = computeAshtakavarga(signs, settings)
          cols.add(JSON.stringify(SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])))
        }
        expect(cols.size, `${v} ${C}`).toBe(12)
      }
    }
  })
})
