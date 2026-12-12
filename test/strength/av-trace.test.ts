/**
 * AV2–AV4 (docs/spec/redesign/IR-AV.md §3–§5, §10.2–§10.4, §11): the śodhana trace, the BAV offsets and the kakṣyā
 * citation. Expected values are read from test/fixtures/external/IR-AV.json (published, text, or derived from published
 * inputs; none produced by this repository's code) and the published charts of docs/spec/strength.md §A8; the
 * properties of IR-AV §3.6 and the identity of §4 run on every chart of §A8 and on 200 random charts under every
 * setting value of strength §A2, §A4 and §A5.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AshtakavargaResult, AvContributor, CalcSettings, ChartInput, DeepPartial, SevenPlanetId, StrengthSettings } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import {
  AV_CONTRIBUTORS,
  bavOffsets,
  bavTable,
  computeAshtakavarga,
  EKADHIPATYA_PAIRS,
  ekadhipatyaPair,
  ekadhipatyaShodhana,
  KAKSHYA_SOURCE,
  occupiedSigns,
  shodhanaTraceOf,
  trikonaShodhana,
  trikonaTrine,
  type AshtakavargaSigns,
  type EkadhipatyaBranch,
  type EkadhipatyaRules,
  type ShodhanaTraceRecord,
  type TrikonaBranch,
} from '@engine/ashtakavarga'
import { computeChart, initEphemeris } from '@engine/index'
import { avTraceExtDump } from '@engine/dumpExt/avTrace'
import { nextKakshyaBindu } from '@engine/kakshyaNext'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { lineIndex, parseOccupants, rng, SPEC_LINES } from './md'

type AvSettings = StrengthSettings['ashtakavarga']

interface Vector {
  id: string
  [k: string]: unknown
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-AV.json'), 'utf8')) as { vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-AV.json has no vector ${id}`)
  tested.add(id)
  return v
}
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>

const withAv = (av: DeepPartial<AvSettings>): CalcSettings => mergeCalcSettings({ strength: { ashtakavarga: av } })
const AV = DEFAULT_CALC_SETTINGS.strength.ashtakavarga

/** strength §A8: an "Occupants:" line → D1 signs. */
function occupantsAt(heading: string): AshtakavargaSigns {
  const line = SPEC_LINES[lineIndex('Occupants:', lineIndex(heading))] ?? ''
  const o = parseOccupants(line)
  const out = {} as AshtakavargaSigns
  for (const k of [...SEVEN_PLANET_IDS, 'Ra', 'Ke', 'As'] as const) {
    const v = o[k]
    if (v === undefined) throw new Error(`occupant ${k} missing in "${line}"`)
    out[k] = v
  }
  return out
}
/** strength §A8.7: "sign numbers (Aries=1): Su 4, …, La 2" → 0-based signs. */
function signNumbersAt(heading: string): AshtakavargaSigns {
  const line = SPEC_LINES[lineIndex(heading)] ?? ''
  const m = /sign numbers \(Aries=1\): (.*)$/.exec(line)
  if (m?.[1] === undefined) throw new Error(`no sign numbers in "${line}"`)
  const out = {} as AshtakavargaSigns
  for (const part of m[1].split(',')) {
    const [id, n] = part.trim().split(/\s+/)
    out[(id === 'La' ? 'As' : id) as keyof AshtakavargaSigns] = Number(n) - 1
  }
  return out
}

/** Every chart of strength §A8 with its D1 signs. */
const A8: readonly (readonly [string, AshtakavargaSigns])[] = [
  ['PVR Chart 6', occupantsAt('### A8.1')],
  ['PVR Chart 7', occupantsAt('### A8.2')],
  ['PVR Chart 12', occupantsAt('### A8.3')],
  ['AV-V1', signNumbersAt('#### AV-V1')],
  ['AV-V2', signNumbersAt('#### AV-V2')],
]
const signsOf = (name: string): AshtakavargaSigns => {
  const c = A8.find(([n]) => n === name)
  if (c === undefined) throw new Error(name)
  return c[1]
}
const traceOf = (signs: AshtakavargaSigns, s: CalcSettings = DEFAULT_CALC_SETTINGS): Record<SevenPlanetId, ShodhanaTraceRecord[]> =>
  shodhanaTraceOf(computeAshtakavarga(signs, s).bav, signs, s.strength.ashtakavarga)

/** The trine of sign or group g: {g mod 4, +4, +8}. */
const TRINE_OF = (g: number): number[] => [g % 4, (g % 4) + 4, (g % 4) + 8]

// ---------------------------------------------------------------------------------------------------
// §10.2 AV2 vectors
// ---------------------------------------------------------------------------------------------------

describe('AV2 vectors (IR-AV §10.2)', () => {
  it('AV2-P40/41: Mercury of PVR Chart 6, every trine and pair as printed (Examples 40, 41)', () => {
    const v = rec(vec('AV2-P40/41')['expected'])
    const signs = signsOf('PVR Chart 6')
    const me = traceOf(signs).Me
    expect(me.map((r) => r.trikona.before)).toEqual(v['bav'])
    for (const t of v['trines'] as { signs: number[]; before: number[]; after: number[]; branch: string }[]) {
      expect(t.signs.map((s) => me[s]?.trikona.before), String(t.signs)).toEqual(t.before)
      expect(t.signs.map((s) => me[s]?.trikona.after), String(t.signs)).toEqual(t.after)
      for (const s of t.signs) expect(me[s]?.trikona.branch, `sign ${s}`).toBe(t.branch)
    }
    expect(me.map((r) => r.trikona.after)).toEqual(v['afterTrikona'])
    const ek = rec(v['ekadhipatya'])
    expect(me.map((r) => r.ekadhipatya.after)).toEqual(ek['after'])
    for (const [a, b] of EKADHIPATYA_PAIRS) for (const s of [a, b]) expect(me[s]?.ekadhipatya.branch, `sign ${s}`).toBe('zero')
    expect([me[3]?.ekadhipatya.branch, me[4]?.ekadhipatya.branch]).toEqual([ek['Cn'], ek['Le']])
    expect(computeAshtakavarga(signs, DEFAULT_CALC_SETTINGS).ekadhipatya.Me).toEqual(ek['after'])
  })

  it('AV2-P42: the pair (Ta, Li) under each occupancy (PVR Example 42)', () => {
    const v = vec('AV2-P42')
    const rules: EkadhipatyaRules = { emptyGreaterRule: 'makeEqual', equalOneOccupied: 'emptyToZero' }
    for (const c of v['cases'] as { case: string; values: [number, number]; occupied: [boolean, boolean]; expected: number[]; branches: string[]; subtractOccupied?: { expected: number[]; branches: string[] } }[]) {
      const [a, b] = ekadhipatyaPair(c.values[0], c.values[1], c.occupied[0], c.occupied[1], rules)
      expect([a.after, b.after], c.case).toEqual(c.expected)
      expect([a.branch, b.branch], c.case).toEqual(c.branches)
      if (c.subtractOccupied !== undefined) {
        const [x, y] = ekadhipatyaPair(c.values[0], c.values[1], c.occupied[0], c.occupied[1], { ...rules, emptyGreaterRule: 'subtractOccupied' })
        expect([x.after, y.after], `${c.case} subtractOccupied`).toEqual(c.subtractOccupied.expected)
        expect([x.branch, y.branch], `${c.case} subtractOccupied`).toEqual(c.subtractOccupied.branches)
      }
    }
  })

  it("AV2-S67: Santhanam's example in BPHS 67 (Ta 3, Vi 2, Cp 5 → 1, 0, 3)", () => {
    const v = vec('AV2-S67')
    const t = trikonaTrine(rec(v['request'])['before'] as number[], 'noChange')
    expect(t).toEqual(rec(v['expected']))
  })

  it('AV2-C7: PVR Chart 7, the printed SoAV, and the convention branch the printed Jupiter rasi pinda (68) needs', () => {
    const e = rec(vec('AV2-C7')['expected'])
    const signs = signsOf('PVR Chart 7')
    const tr = traceOf(signs)
    const res = computeAshtakavarga(signs, DEFAULT_CALC_SETTINGS)
    for (const T of SEVEN_PLANET_IDS) {
      expect(tr[T].every((r) => r.trikona.branch === 'subtractSmallest'), T).toBe(true)
      // the after rows are the shipped rows, which test/strength/ashtakavarga.test.ts holds to the printed SoAV
      expect(tr[T].map((r) => r.ekadhipatya.after), T).toEqual(res.ekadhipatya[T])
      expect(tr[T].some((r) => r.ekadhipatya.nodes !== undefined), T).toBe(false)
    }
    const ek = rec(e['ekadhipatya'])
    const pairBranches = (T: SevenPlanetId, [a, b]: readonly [number, number]): [string, string] => [tr[T][a]?.ekadhipatya.branch ?? '', tr[T][b]?.ekadhipatya.branch ?? '']
    for (const T of ['Su', 'Sa'] as const) {
      const want = rec(ek[T])
      for (const p of EKADHIPATYA_PAIRS) {
        const b = (want[JSON.stringify(p)] as string | undefined) ?? want['other']
        expect(pairBranches(T, p), `${T} ${String(p)}`).toEqual([b, b])
      }
    }
    for (const T of ['Ma', 'Me', 'Ve'] as const) for (const p of EKADHIPATYA_PAIRS) expect(pairBranches(T, p), `${T} ${String(p)}`).toEqual([ek[T], ek[T]])
    // the Moon and Jupiter: every pair, the listed ones with their values, the others `zero`
    for (const T of ['Mo', 'Ju'] as const) {
      expect(tr[T].map((r) => r.trikona.after), `${T} after trikoṇa`).toEqual(rec(e['afterTrikona'])[T])
      const want = rec(ek[T])
      for (const p of EKADHIPATYA_PAIRS) {
        const listed = want[JSON.stringify(p)] as { branch?: string; branches?: string[]; before: number[]; after: number[] } | undefined
        if (listed === undefined) {
          expect(pairBranches(T, p), `${T} ${String(p)}`).toEqual([want['other'], want['other']])
          continue
        }
        expect(pairBranches(T, p), `${T} ${String(p)}`).toEqual(listed.branches ?? [listed.branch, listed.branch])
        expect([tr[T][p[0]]?.ekadhipatya.before, tr[T][p[1]]?.ekadhipatya.before], `${T} ${String(p)} before`).toEqual(listed.before)
        expect([tr[T][p[0]]?.ekadhipatya.after, tr[T][p[1]]?.ekadhipatya.after], `${T} ${String(p)} after`).toEqual(listed.after)
      }
    }
    expect(Object.keys(rec(ek['Mo']))).toEqual(['[0,7]', '[2,5]', 'other'])
    expect(Object.keys(rec(ek['Ju']))).toEqual(['[8,11]', 'other'])
    // under `equalOneOccupied = noChange` Pisces keeps its 2 and Jupiter's rasi pinda is 92, not the printed 68
    const nc = rec(e['noChange'])
    const ncSettings = withAv({ ekadhipatya: { equalOneOccupied: 'noChange' } })
    const ncPi = traceOf(signs, ncSettings).Ju[11]
    expect({ branch: ncPi?.ekadhipatya.branch, after: ncPi?.ekadhipatya.after }).toEqual(nc['Pi'])
    expect(computeAshtakavarga(signs, ncSettings).pinda.Ju.rasi).toBe(nc['JuRasiPinda'])
    expect(res.pinda.Ju.rasi).toBe(nc['printedJuRasiPinda'])
  })

  it('AV2-C6: PVR Chart 6, every branch other than subtractSmallest and zero, and the after-trikoṇa rows', () => {
    const e = rec(vec('AV2-C6')['expected'])
    const tr = traceOf(signsOf('PVR Chart 6'))
    const other = rec(e['trikonaOther'])
    for (const T of SEVEN_PLANET_IDS) {
      const listed = rec(other[T] ?? {})
      for (let g = 0; g < 4; g++) {
        const key = JSON.stringify(TRINE_OF(g))
        const want = listed[key] as { branch: string; before?: number[] } | undefined
        for (const s of TRINE_OF(g)) expect(tr[T][s]?.trikona.branch, `${T} trikona ${s}`).toBe(want?.branch ?? 'subtractSmallest')
        if (want?.before !== undefined) expect(TRINE_OF(g).map((s) => tr[T][s]?.trikona.before), `${T} ${key}`).toEqual(want.before)
      }
    }
    const nonZero = rec(e['ekadhipatyaNonZero'])
    for (const T of SEVEN_PLANET_IDS) {
      const listed = nonZero[T] as { pair: [number, number]; branches: string[]; before?: number[]; after: number[] }[]
      for (const p of EKADHIPATYA_PAIRS) {
        const want = listed.find((x) => x.pair[0] === p[0] && x.pair[1] === p[1])
        const got = p.map((s) => tr[T][s]?.ekadhipatya)
        expect(got.map((r) => r?.branch), `${T} ${String(p)}`).toEqual(want?.branches ?? ['zero', 'zero'])
        if (want?.before !== undefined) expect(got.map((r) => r?.before), `${T} ${String(p)} before`).toEqual(want.before)
        if (want !== undefined) expect(got.map((r) => r?.after), `${T} ${String(p)} after`).toEqual(want.after)
      }
      expect([tr[T][3]?.ekadhipatya.branch, tr[T][4]?.ekadhipatya.branch], T).toEqual(['oneLord', 'oneLord'])
      expect(tr[T].some((r) => r.ekadhipatya.nodes !== undefined), T).toBe(false)
    }
    for (const [T, row] of Object.entries(rec(e['afterTrikona']))) expect(tr[T as SevenPlanetId].map((r) => r.trikona.after), T).toEqual(row)
  })

  it('AV2-NODES: a node alone in a sign of a pair carries the node-free branch and value; no other record does', () => {
    const v = vec('AV2-NODES')
    for (const c of v['cases'] as { chart: string; signs: AshtakavargaSigns; records: { target: SevenPlanetId; sign: number; before: number; branch: string; after: number; nodes: unknown }[] }[]) {
      expect(signsOf(c.chart), c.chart).toEqual(c.signs)
      const tr = traceOf(c.signs)
      for (const r of c.records) {
        expect(tr[r.target][r.sign]?.ekadhipatya, `${c.chart} ${r.target} ${r.sign}`).toEqual({ branch: r.branch, before: r.before, after: r.after, nodes: r.nodes })
      }
      const withNodes = SEVEN_PLANET_IDS.flatMap((T) => tr[T].filter((x) => x.ekadhipatya.nodes !== undefined).map((x) => `${T} ${x.sign}`))
      expect(withNodes.sort(), c.chart).toEqual(c.records.map((r) => `${r.target} ${r.sign}`).sort())
    }
  })

  it('AV2-TEXT: each setting value on stated inputs (strength §A4, §A8.6)', () => {
    const v = vec('AV2-TEXT')
    for (const t of v['trines'] as { before: number[]; twoZerosRule: AvSettings['trikona']['twoZerosRule']; branch: string; after: number[] }[]) {
      expect(trikonaTrine(t.before, t.twoZerosRule), `${String(t.before)} ${t.twoZerosRule}`).toEqual({ branch: t.branch, after: t.after })
    }
    for (const p of v['pairs'] as { values: [number, number]; occupied: [boolean, boolean]; rules: EkadhipatyaRules; branches: string[]; after: number[] }[]) {
      const [a, b] = ekadhipatyaPair(p.values[0], p.values[1], p.occupied[0], p.occupied[1], p.rules)
      expect([a.branch, b.branch], JSON.stringify(p)).toEqual(p.branches)
      expect([a.after, b.after], JSON.stringify(p)).toEqual(p.after)
    }
    // Cn 4, Le 2 with nothing occupied: the rest of the row is zero, so every pair holds a zero
    const one = rec(v['oneLord'])
    const row = new Array<number>(12).fill(0)
    row[3] = one['Cn'] as number
    row[4] = one['Le'] as number
    const signs: AshtakavargaSigns = { Su: 3, Mo: 3, Ma: 3, Me: 3, Ju: 3, Ve: 3, Sa: 3, Ra: 3, Ke: 9, As: 3 }
    const bav = Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, row])) as Record<SevenPlanetId, number[]>
    const su = shodhanaTraceOf(bav, signs, AV).Su
    expect([su[3]?.ekadhipatya, su[4]?.ekadhipatya]).toEqual([
      { branch: 'oneLord', before: 4, after: 4 },
      { branch: 'oneLord', before: 2, after: 2 },
    ])
  })
})

// ---------------------------------------------------------------------------------------------------
// §3.6 properties
// ---------------------------------------------------------------------------------------------------

const TWO_ZEROS = ['noChange', 'zeroThird'] as const
const EMPTY_GREATER = ['makeEqual', 'subtractOccupied'] as const
const EQUAL_ONE = ['emptyToZero', 'noChange'] as const
const OCCUPANTS = ['planetsLagnaNodes', 'planetsLagna', 'planetsNodes', 'planetsOnly'] as const
const VARIANTS = ['bphs', 'varahamihira', 'bphsLiteralText'] as const
const NODE_FREE: Partial<Record<AvSettings['ekadhipatya']['occupants'], AvSettings['ekadhipatya']['occupants']>> = { planetsLagnaNodes: 'planetsLagna', planetsNodes: 'planetsOnly' }

/** Every combination of the §A2, §A4 and §A5 setting values (96). */
const ALL_SETTINGS: readonly CalcSettings[] = VARIANTS.flatMap((bavVariant) =>
  TWO_ZEROS.flatMap((twoZerosRule) =>
    EMPTY_GREATER.flatMap((emptyGreaterRule) =>
      EQUAL_ONE.flatMap((equalOneOccupied) => OCCUPANTS.map((occupants) => withAv({ bavVariant, trikona: { twoZerosRule }, ekadhipatya: { occupants, emptyGreaterRule, equalOneOccupied } }))),
    ),
  ),
)

/** 200 random charts: random signs for the grahas and the Lagna, Ketu opposite Rāhu. */
const RANDOM: readonly AshtakavargaSigns[] = (() => {
  const r = rng(20261211)
  const sign = (): number => Math.floor(r() * 12)
  return Array.from({ length: 200 }, () => {
    const ra = sign()
    return { Su: sign(), Mo: sign(), Ma: sign(), Me: sign(), Ju: sign(), Ve: sign(), Sa: sign(), Ra: ra, Ke: (ra + 6) % 12, As: sign() }
  })
})()

/** strength §A5 occupancy, recounted here from the signs (the test's own reading of the setting). */
function occupiedOf(signs: AshtakavargaSigns, occupants: AvSettings['ekadhipatya']['occupants']): boolean[] {
  const who: (keyof AshtakavargaSigns)[] = [...SEVEN_PLANET_IDS]
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsLagna') who.push('As')
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsNodes') who.push('Ra', 'Ke')
  return Array.from({ length: 12 }, (_, s) => who.some((k) => signs[k] === s))
}

const BOTH: ReadonlySet<EkadhipatyaBranch> = new Set(['zero', 'bothOccupied', 'bothEmptyEqual', 'bothEmptyUnequal'])

/** IR-AV §3.6 item 2: the trine's branch and effect checked from its three records alone. */
function trineOk(r: readonly ShodhanaTraceRecord[], av: AvSettings): string | null {
  const b = r[0]?.trikona.branch as TrikonaBranch
  const before = r.map((x) => x.trikona.before)
  const after = r.map((x) => x.trikona.after)
  const z = before.filter((x) => x === 0).length
  const same = after.every((x, i) => x === before[i])
  const allZero = after.every((x) => x === 0)
  const ok: Record<TrikonaBranch, boolean> = {
    subtractSmallest: z === 0 && after.some((x) => x === 0) && new Set(before.map((x, i) => x - (after[i] ?? NaN))).size === 1 && !before.every((x) => x === before[0]),
    allEqual: z === 0 && before.every((x) => x === before[0]) && allZero,
    zero: (z === 1 || z === 3) && same,
    twoZerosKept: z === 2 && av.trikona.twoZerosRule === 'noChange' && same,
    twoZerosToZero: z === 2 && av.trikona.twoZerosRule === 'zeroThird' && allZero,
  }
  return ok[b] ? null : `${b}: ${String(before)} → ${String(after)}`
}

/** IR-AV §3.6 item 2: the pair's branches and effects from its two records, the occupancy and the two settings. */
function pairOk(ra: ShodhanaTraceRecord, rb: ShodhanaTraceRecord, oa: boolean, ob: boolean, av: AvSettings): string | null {
  const [x, y] = [ra.ekadhipatya, rb.ekadhipatya]
  const label = `${x.branch}/${y.branch}: ${x.before},${y.before} → ${x.after},${y.after} (occupied ${String(oa)},${String(ob)})`
  if (x.before === 0 || y.before === 0) return x.branch === 'zero' && y.branch === 'zero' && x.after === x.before && y.after === y.before ? null : label
  if (oa && ob) return x.branch === 'bothOccupied' && y.branch === 'bothOccupied' && x.after === x.before && y.after === y.before ? null : label
  if (!oa && !ob) {
    if (x.before === y.before) return x.branch === 'bothEmptyEqual' && y.branch === 'bothEmptyEqual' && x.after === 0 && y.after === 0 ? null : label
    const m = Math.min(x.before, y.before)
    return x.branch === 'bothEmptyUnequal' && y.branch === 'bothEmptyUnequal' && x.after === m && y.after === m ? null : label
  }
  const [o, e] = oa ? [x, y] : [y, x]
  if (o.branch !== 'occupiedKept' || o.after !== o.before) return label
  const eg = av.ekadhipatya
  if (e.before < o.before) return e.branch === 'emptySmaller' && e.after === 0 ? null : label
  if (e.before === o.before) {
    if (eg.equalOneOccupied === 'emptyToZero') return e.branch === 'emptyEqualToZero' && e.after === 0 ? null : label
    return e.branch === 'emptyEqualKept' && e.after === e.before ? null : label
  }
  if (eg.emptyGreaterRule === 'makeEqual') return e.branch === 'emptyGreaterMadeEqual' && e.after === o.before ? null : label
  return e.branch === 'emptyGreaterReduced' && e.after === e.before - o.before ? null : label
}

/**
 * IR-AV §3.6 items 1–3 and §3.4 on one chart under one setting: the failures, and the full trace (with `nodes`).
 * Failures are collected as text (one `expect` per test), so 19 200 chart-settings pairs stay cheap.
 */
function checkChart(name: string, signs: AshtakavargaSigns, s: CalcSettings): { bad: string[]; full: Record<SevenPlanetId, ShodhanaTraceRecord[]> } {
  const res = computeAshtakavarga(signs, s, [], { trace: true })
  const full = shodhanaTraceOf(res.bav, signs, s.strength.ashtakavarga)
  const trace = res.shodhanaTrace
  if (trace === undefined) return { bad: [`${name}: no shodhanaTrace with { trace: true }`], full }
  const bad = checkRecords(name, res, full, signs, s.strength.ashtakavarga)
  if (Object.keys(trace).join() !== SEVEN_PLANET_IDS.join()) bad.push(`${name}: trace keys ${Object.keys(trace).join()}`)
  for (const T of SEVEN_PLANET_IDS) {
    // the result's records are the full ones without the `nodes` member (IR-AV §14 item 1)
    const stripped = full[T].map((x) => ({ sign: x.sign, trikona: x.trikona, ekadhipatya: { branch: x.ekadhipatya.branch, before: x.ekadhipatya.before, after: x.ekadhipatya.after } }))
    if (JSON.stringify(trace[T]) !== JSON.stringify(stripped)) bad.push(`${name} ${T}: the result trace is not the full one without nodes`)
  }
  return { bad, full }
}

/** IR-AV §3.6 items 1–3 and §3.4 on the full trace `full` of the rows `rows` (BAV, trikoṇa, ekādhipatya). */
function checkRecords(
  name: string,
  rows: Pick<AshtakavargaResult, 'bav' | 'trikona' | 'ekadhipatya'>,
  full: Record<SevenPlanetId, ShodhanaTraceRecord[]>,
  signs: AshtakavargaSigns,
  av: AvSettings,
): string[] {
  const bad: string[] = []
  const at = (T: SevenPlanetId, what: string): string => `${name} ${av.bavVariant}/${av.trikona.twoZerosRule}/${av.ekadhipatya.occupants}/${av.ekadhipatya.emptyGreaterRule}/${av.ekadhipatya.equalOneOccupied} ${T} ${what}`
  const occ = occupiedOf(signs, av.ekadhipatya.occupants)
  const nodeFree = NODE_FREE[av.ekadhipatya.occupants]
  const free = nodeFree === undefined ? null : shodhanaTraceOf(rows.bav, signs, { ...av, ekadhipatya: { ...av.ekadhipatya, occupants: nodeFree } })
  for (const T of SEVEN_PLANET_IDS) {
    const r = full[T]
    if (r.length !== 12) bad.push(at(T, `${r.length} records`))
    // item 1: before and after are the rows'
    r.forEach((x, s) => {
      if (x.sign !== s) bad.push(at(T, `record ${s} has sign ${x.sign}`))
      if (x.trikona.before !== rows.bav[T][s] || x.trikona.after !== rows.trikona[T][s]) bad.push(at(T, `trikona ${s}`))
      if (x.ekadhipatya.before !== x.trikona.after || x.ekadhipatya.after !== rows.ekadhipatya[T][s]) bad.push(at(T, `ekadhipatya ${s}`))
    })
    // items 2 and 3: each trine carries one branch, and its effect is the branch's
    for (let g = 0; g < 4; g++) {
      const tri = TRINE_OF(g).map((s) => r[s] as ShodhanaTraceRecord)
      if (new Set(tri.map((x) => x.trikona.branch)).size !== 1) bad.push(at(T, `trine ${g} carries more than one branch`))
      const e = trineOk(tri, av)
      if (e !== null) bad.push(at(T, `trine ${g} ${e}`))
    }
    for (const [a, b] of EKADHIPATYA_PAIRS) {
      const ra = r[a] as ShodhanaTraceRecord
      const rb = r[b] as ShodhanaTraceRecord
      const both = BOTH.has(ra.ekadhipatya.branch)
      const oneEach = [ra, rb].filter((x) => x.ekadhipatya.branch === 'occupiedKept').length === 1 && [ra, rb].filter((x) => x.ekadhipatya.branch.startsWith('empty')).length === 1
      if (!((both && ra.ekadhipatya.branch === rb.ekadhipatya.branch) || oneEach)) bad.push(at(T, `pair ${a},${b} branches ${ra.ekadhipatya.branch}/${rb.ekadhipatya.branch}`))
      const e = pairOk(ra, rb, occ[a] === true, occ[b] === true, av)
      if (e !== null) bad.push(at(T, `pair ${a},${b} ${e}`))
      // §3.4: the node-free alternative, on both records iff the branch or the value differs on either sign
      const fa = free?.[T][a]
      const fb = free?.[T][b]
      const differs = fa !== undefined && fb !== undefined && [[ra, fa], [rb, fb]].some(([x, y]) => x?.ekadhipatya.branch !== y?.ekadhipatya.branch || x?.ekadhipatya.after !== y?.ekadhipatya.after)
      for (const [x, y, s] of [[ra, fa, a], [rb, fb, b]] as const) {
        if (!differs) {
          if (x.ekadhipatya.nodes !== undefined) bad.push(at(T, `sign ${s} carries nodes`))
          continue
        }
        const counted = (['Ra', 'Ke'] as const).filter((n) => signs[n] === a || signs[n] === b)
        const want = { counted, branch: y?.ekadhipatya.branch, after: y?.ekadhipatya.after }
        if (JSON.stringify(x.ekadhipatya.nodes) !== JSON.stringify(want)) bad.push(at(T, `sign ${s} nodes ${JSON.stringify(x.ekadhipatya.nodes)} ≠ ${JSON.stringify(want)}`))
        if (counted.length !== 1) bad.push(at(T, `sign ${s} counts ${counted.length} nodes`))
        const node = counted[0]
        if (node !== undefined) {
          const others: (keyof AshtakavargaSigns)[] = [...SEVEN_PLANET_IDS, ...(av.ekadhipatya.occupants === 'planetsLagnaNodes' ? (['As'] as const) : [])]
          if (others.some((k) => signs[k] === signs[node])) bad.push(at(T, `sign ${s}: the counted node shares its sign`))
        }
      }
    }
    for (const s of [3, 4]) if (r[s]?.ekadhipatya.branch !== 'oneLord' || r[s]?.ekadhipatya.after !== r[s]?.ekadhipatya.before) bad.push(at(T, `sign ${s} is not oneLord`))
  }
  return bad
}

/** Records every branch (and whether a `nodes` member occurs) of a full trace. */
function collect(seen: Set<string>, full: Record<SevenPlanetId, ShodhanaTraceRecord[]>): void {
  for (const T of SEVEN_PLANET_IDS) {
    for (const r of full[T]) {
      seen.add(`t:${r.trikona.branch}`)
      seen.add(`e:${r.ekadhipatya.branch}`)
      if (r.ekadhipatya.nodes !== undefined) seen.add('nodes')
    }
  }
}

const ALL_BRANCHES = [
  ...(['twoZerosToZero', 'twoZerosKept', 'zero', 'allEqual', 'subtractSmallest'] satisfies TrikonaBranch[]).map((b) => `t:${b}`),
  ...(
    [
      'oneLord',
      'zero',
      'bothOccupied',
      'bothEmptyEqual',
      'bothEmptyUnequal',
      'occupiedKept',
      'emptySmaller',
      'emptyEqualToZero',
      'emptyEqualKept',
      'emptyGreaterMadeEqual',
      'emptyGreaterReduced',
    ] satisfies EkadhipatyaBranch[]
  ).map((b) => `e:${b}`),
  'nodes',
]

describe('IR-AV §3.6 properties and §3.4 on every chart of strength §A8 and 200 random charts, under every setting value', () => {
  it('the §A8 charts under all 96 setting combinations', () => {
    const bad = A8.flatMap(([name, signs]) => ALL_SETTINGS.flatMap((s) => checkChart(name, signs, s).bad))
    expect(bad.slice(0, 20)).toEqual([])
  })

  it('200 random charts under all 96 setting combinations: every branch but the two-zero ones is taken', () => {
    const seen = new Set<string>()
    const bad: string[] = []
    RANDOM.forEach((signs, i) => {
      for (const s of ALL_SETTINGS) {
        const c = checkChart(`random ${i}`, signs, s)
        bad.push(...c.bad)
        collect(seen, c.full)
      }
    })
    expect(bad.slice(0, 20)).toEqual([])
    // a chart's BAV row rarely holds two zeros in one trine (39 bindus at least in a row): the next test takes those
    expect(ALL_BRANCHES.filter((b) => !seen.has(b) && !b.startsWith('t:twoZeros'))).toEqual([])
  })

  it('200 random BAV rows of 0…3 (zeros frequent) with random signs, under every setting value: every branch is taken', () => {
    const r = rng(1211)
    const seen = new Set<string>()
    const bad: string[] = []
    RANDOM.forEach((signs, i) => {
      const bav = Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, Array.from({ length: 12 }, () => Math.floor(r() * 4))])) as Record<SevenPlanetId, number[]>
      for (const s of ALL_SETTINGS) {
        const av = s.strength.ashtakavarga
        const occ = occupiedSigns(signs, av.ekadhipatya.occupants)
        const trikona = Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, trikonaShodhana(bav[T], av.trikona.twoZerosRule)])) as Record<SevenPlanetId, number[]>
        const ekadhipatya = Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, ekadhipatyaShodhana(trikona[T], occ, av.ekadhipatya)])) as Record<SevenPlanetId, number[]>
        const full = shodhanaTraceOf(bav, signs, av)
        bad.push(...checkRecords(`rows ${i}`, { bav, trikona, ekadhipatya }, full, signs, av))
        collect(seen, full)
      }
    })
    expect(bad.slice(0, 20)).toEqual([])
    expect(ALL_BRANCHES.filter((b) => !seen.has(b))).toEqual([])
  })

  it('bphsLiteralText (Jupiter 54): the trace has the same form; without { trace } there is none', () => {
    const signs = signsOf('PVR Chart 6')
    const s = withAv({ bavVariant: 'bphsLiteralText' })
    const res = computeAshtakavarga(signs, s, [], { trace: true })
    expect(res.expectedTotals.bav.Ju).toBe(54)
    expect(Object.values(res.shodhanaTrace ?? {}).map((r) => r.length)).toEqual([12, 12, 12, 12, 12, 12, 12])
    expect(checkChart('Chart 6 literal', signs, s).bad).toEqual([])
    expect('shodhanaTrace' in computeAshtakavarga(signs, s)).toBe(false)
  })
})

// ---------------------------------------------------------------------------------------------------
// §10.3 AV3, §10.4 AV4
// ---------------------------------------------------------------------------------------------------

describe('AV3 bavOffsets (IR-AV §4, §10.3)', () => {
  const cells = (variant: AvSettings['bavVariant'], v: Vector): void => {
    const t = bavOffsets(variant).table
    for (const [k, houses] of Object.entries(rec(rec(v['expected'])['cells']))) {
      const [T, C] = k.split('.') as [string, string]
      expect(t[T]?.[C], `${variant} ${k}`).toEqual(houses)
    }
  }
  const counts = (variant: AvSettings['bavVariant']): Record<string, number> =>
    Object.fromEntries(SEVEN_PLANET_IDS.map((T) => [T, AV_CONTRIBUTORS.reduce((a, C) => a + (bavOffsets(variant).table[T]?.[C]?.length ?? 0), 0)]))

  it('AV3-BPHS: published cells and the counts 48 49 39 54 56 52 39', () => {
    const v = vec('AV3-BPHS')
    cells('bphs', v)
    expect(counts('bphs')).toEqual(rec(v['expected'])['counts'])
  })

  it('AV3-BJ: varahamihira changes exactly the four cells and keeps every count', () => {
    const v = vec('AV3-BJ')
    cells('varahamihira', v)
    const a = bavOffsets('bphs').table
    const b = bavOffsets('varahamihira').table
    const differ = SEVEN_PLANET_IDS.flatMap((T) => AV_CONTRIBUTORS.filter((C) => JSON.stringify(a[T]?.[C]) !== JSON.stringify(b[T]?.[C])).map((C) => `${T}.${C}`))
    expect(differ.sort()).toEqual(Object.keys(rec(rec(v['expected'])['cells'])).sort())
    expect(counts('varahamihira')).toEqual(counts('bphs'))
  })

  it('AV3-LIT: bphsLiteralText changes three cells; Mercury 54, Jupiter 54', () => {
    const v = vec('AV3-LIT')
    cells('bphsLiteralText', v)
    const c = counts('bphsLiteralText')
    for (const [T, n] of Object.entries(rec(rec(v['expected'])['counts']))) expect(c[T], T).toBe(n)
  })

  it('shape: SEVEN × CONTRIB keys in order, houses ascending without repeats, As never La, the variant echoed, a fresh copy each time', () => {
    for (const variant of VARIANTS) {
      const o = bavOffsets(variant)
      expect(o.variant).toBe(variant)
      expect(Object.keys(o.table)).toEqual([...SEVEN_PLANET_IDS])
      for (const T of SEVEN_PLANET_IDS) {
        expect(Object.keys(o.table[T] ?? {}), T).toEqual([...AV_CONTRIBUTORS])
        for (const C of AV_CONTRIBUTORS) {
          const h = o.table[T]?.[C] ?? []
          expect(h.every((x, i) => Number.isInteger(x) && x >= 1 && x <= 12 && (i === 0 || x > (h[i - 1] ?? 0))), `${variant} ${T}.${C}`).toBe(true)
          expect(h).toEqual([...bavTable(variant)[T][C]])
        }
      }
      o.table['Su']?.['Su']?.push(13)
      expect(bavOffsets(variant).table['Su']?.['Su']).not.toContain(13)
    }
  })

  it('AV3-IDENT: rotated by PVR Chart 6\'s signs, the BPHS offsets give the printed rows', () => {
    const v = vec('AV3-IDENT')
    const signs = rec(rec(v['request'])['contributorSigns']) as Record<AvContributor, number>
    const t = bavOffsets('bphs').table
    const rotated = (T: SevenPlanetId, C: AvContributor): number[] => {
      const row = new Array<number>(12).fill(0)
      for (const n of t[T]?.[C] ?? []) row[(signs[C] + n - 1) % 12] = 1
      return row
    }
    const e = rec(v['expected'])
    expect(rotated('Su', 'Su')).toEqual(e['Su.Su'])
    expect(rotated('Me', 'As')).toEqual(e['Me.As'])
  })

  it('the identity prastara[T][C][s] = 1 ⇔ ((s − sign_C) mod 12) + 1 ∈ table[T][C], on every §A8 and random chart under all three variants', () => {
    let checked = 0
    const bad: string[] = []
    A8.map(([, s]) => s)
      .concat(RANDOM)
      .forEach((signs, i) => {
        for (const variant of VARIANTS) {
          const res = computeAshtakavarga(signs, withAv({ bavVariant: variant }))
          const o = res.bavOffsets
          if (o === undefined) throw new Error('no bavOffsets')
          if (JSON.stringify(o) !== JSON.stringify(bavOffsets(variant))) bad.push(`${i} ${variant}: bavOffsets`)
          for (const T of SEVEN_PLANET_IDS) {
            for (const C of AV_CONTRIBUTORS) {
              const houses = o.table[T]?.[C] ?? []
              for (let s = 0; s < 12; s++) {
                if ((res.prastara[T][C][s] === 1) !== houses.includes(((((s - signs[C]) % 12) + 12) % 12) + 1)) bad.push(`${i} ${variant} ${T}.${C} ${s}`)
                checked++
              }
            }
            if (AV_CONTRIBUTORS.reduce((a, C) => a + (o.table[T]?.[C]?.length ?? 0), 0) !== res.expectedTotals.bav[T]) bad.push(`${i} ${variant} ${T} count`)
          }
        }
      })
    expect(bad.slice(0, 20)).toEqual([])
    expect(checked).toBe(205 * 3 * 7 * 8 * 12)
  })
})

describe('AV4 kakshyaSource (IR-AV §5, §10.4)', () => {
  it('AV4-SRC: the classical sources, letter for letter the fixture string, on every §A8 and random chart under all three variants', () => {
    const e = rec(vec('AV4-SRC')['expected'])
    expect(KAKSHYA_SOURCE).toBe(e['kakshyaSource'])
    expect(KAKSHYA_SOURCE.includes('16–19')).toBe(true) // U+2013
    const sources = new Set<string | undefined>()
    let charts = 0
    for (const signs of A8.map(([, s]) => s).concat(RANDOM)) {
      for (const variant of VARIANTS) {
        sources.add(computeAshtakavarga(signs, withAv({ bavVariant: variant })).kakshyaSource)
        charts++
      }
    }
    expect(charts).toBe(205 * 3)
    expect([...sources]).toEqual([KAKSHYA_SOURCE])
  })
})

describe('AV2–AV4 on computed charts (IR-AV §3.5)', () => {
  initEphemeris(resolve('resources/ephe'))
  const input: ChartInput = {
    name: 'Chennai',
    dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
    place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  }

  it('an unknown birth time: no shodhanaTrace; bavOffsets and kakshyaSource present', () => {
    const av = computeChart({ ...input, timeKnown: false }, DEFAULT_CALC_SETTINGS, { sensitivity: false }).ashtakavarga
    expect('shodhanaTrace' in av).toBe(false)
    expect(av.bavOffsets).toEqual(bavOffsets('bphs'))
    expect(av.kakshyaSource).toBe(KAKSHYA_SOURCE)
  })

  it('a known birth time: bavOffsets of the variant in force and kakshyaSource', () => {
    const av = computeChart(input, withAv({ bavVariant: 'varahamihira' }), { sensitivity: false }).ashtakavarga
    expect(av.bavOffsets).toEqual(bavOffsets('varahamihira'))
    expect(av.kakshyaSource).toBe(KAKSHYA_SOURCE)
  })
})

describe('the av-trace-ext dump unit (IR-AV §9)', () => {
  initEphemeris(resolve('resources/ephe'))
  const at = (year: number, month: number, day: number, hour: number, lat: number, lon: number, tz: string): ChartInput => ({
    name: `dump ${year}`,
    dateTime: { year, month, day, hour, minute: 17, second: 0 },
    place: { name: 'p', lat, lon, elevation: 0, tz },
    timeMode: 'zone',
  })
  const INPUTS: readonly ChartInput[] = [
    at(1980, 3, 15, 6, 13.08784, 80.27847, 'Asia/Kolkata'),
    at(1947, 8, 15, 0, 28.6139, 77.209, 'Asia/Kolkata'),
    at(2003, 11, 2, 21, 51.5074, -0.1278, 'Europe/London'),
    at(2024, 6, 5, 4, -33.8688, 151.2093, 'Australia/Sydney'),
  ]
  const SETTINGS: readonly [string, CalcSettings][] = [
    ['defaults', DEFAULT_CALC_SETTINGS],
    ['topocentric, planetsNodes, varahamihira', mergeCalcSettings({ core: { positions: { topocentric: true } }, strength: { ashtakavarga: { bavVariant: 'varahamihira', ekadhipatya: { occupants: 'planetsNodes' } } } })],
  ]

  it('key order, AV1 through the request entry, the rows of the chart, the node-free column against the node-free chart', () => {
    let nodeColumns = 0
    for (const [label, settings] of SETTINGS) {
      const nodeFree = settings.strength.ashtakavarga.ekadhipatya.occupants === 'planetsNodes' ? 'planetsOnly' : 'planetsLagna'
      for (const input of INPUTS) {
        const chart = computeChart(input, settings, { sensitivity: false })
        const av0 = settings.strength.ashtakavarga
        const freeSettings: CalcSettings = { ...settings, strength: { ...settings.strength, ashtakavarga: { ...av0, ekadhipatya: { ...av0.ekadhipatya, occupants: nodeFree } } } }
        const free = computeChart(input, freeSettings, { sensitivity: false }).ashtakavarga
        // the node-free branches: the same BAV rows, D1 signs and Lagna, with the node-free occupants (IR-AV §3.4)
        const signs = { As: chart.lagna.sign } as AshtakavargaSigns
        for (const p of PLANET_IDS) signs[p] = chart.bodies[p].sign
        const freeTrace = shodhanaTraceOf(chart.ashtakavarga.bav, signs, freeSettings.strength.ashtakavarga)
        const d = avTraceExtDump({ id: label, chart, dumpSettings: undefined, case: null })
        expect(JSON.parse(JSON.stringify(d))).toEqual(d)
        expect(Object.keys(d)).toEqual(['next_bindu', 'trace', 'bav_offsets', 'kakshya_source'])
        expect(Object.keys(d.next_bindu)).toEqual(SEVEN_PLANET_IDS)
        expect(Object.keys(d.trace)).toEqual(SEVEN_PLANET_IDS)
        for (const B of SEVEN_PLANET_IDS) {
          const r = nextKakshyaBindu({ input, settings, body: B, jdUt: chart.time.jdUt })
          const n = r.next
          expect(d.next_bindu[B], `${label} ${B}`).toEqual({ search_end_jd: r.searchEnd, next: n === null ? null : { t_jd: n.jdUt, sign: n.sign, slot: n.slot, lord: n.lord, motion: n.motion } })
        }
        const av = chart.ashtakavarga
        for (const T of SEVEN_PLANET_IDS) {
          expect(d.trace[T].map((row) => row.length)).toEqual(new Array<number>(12).fill(8))
          expect(d.trace[T].map((row) => row[0])).toEqual([...Array(12).keys()])
          expect(d.trace[T].map((row) => [row[2], row[3], row[5], row[6]])).toEqual(av.bav[T].map((b, s) => [b, av.trikona[T][s], av.trikona[T][s], av.ekadhipatya[T][s]]))
          for (const [s, row] of d.trace[T].entries()) {
            const col = row[7]
            const at = `${label} ${input.dateTime.year} ${T} sign ${s}`
            // the column is present iff the pair holding s takes another branch or value without the nodes (§3.4)
            const pair = EKADHIPATYA_PAIRS.find(([a, b]) => a === s || b === s)
            const differs =
              pair !== undefined &&
              pair.some((x) => {
                const f = freeTrace[T][x]?.ekadhipatya
                const r = d.trace[T][x]
                return f?.branch !== r?.[4] || f?.after !== r?.[6]
              })
            expect(col !== null, at).toBe(differs)
            if (col === null || pair === undefined) continue
            nodeColumns++
            expect(col[0], `${at} counted`).toEqual((['Ra', 'Ke'] as const).filter((n) => signs[n] === pair[0] || signs[n] === pair[1]))
            expect(col[0].length, `${at} counted`).toBe(1)
            expect(col[1], `${at} node-free branch`).toBe(freeTrace[T][s]?.ekadhipatya.branch)
            expect(col[2], `${at} node-free value`).toBe(free.ekadhipatya[T][s])
          }
        }
        expect(d.bav_offsets).toEqual(bavOffsets(settings.strength.ashtakavarga.bavVariant))
        expect(d.kakshya_source).toBe(KAKSHYA_SOURCE)
      }
    }
    expect(nodeColumns).toBeGreaterThan(0)
  })
})

it('every AV2–AV4 vector of IR-AV.json is asserted above', () => {
  const ids = FIXTURE.vectors.map((v) => v.id).filter((id) => /^AV[234]-/.test(id))
  expect(ids.filter((id) => !tested.has(id))).toEqual([])
  expect(ids.length).toBe(12)
})
