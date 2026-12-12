/**
 * Every external vector of test/fixtures/external/E12.json (astro-core §1.4.13): Drik Panchang Lagna, Moon pada and
 * sunrise instants, the JHB worked example, BPHS D10/D2 rules across a D1 edge, and the polar rule. None of the
 * expected values was produced by this repository's code. Each vector is read from the fixture and asserted with the
 * tolerance the fixture states; a last test checks that every vector of the file was asserted.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, ChartWarning, LocalDateTime, SensitivityFact, SensitivityResult } from '@shared/types'
import { computeChart } from '@engine/index'
import { wallLabeller } from '@engine/sensitivity'
import { directC, factOf, initEphe, sensitivityOf, settingsOf } from './helpers'

beforeAll(initEphe)

type Rec = Record<string, unknown>
interface Vector {
  id: string
  family: string
  published?: Rec
  input: {
    place: Rec & { note?: string }
    timeMode: ChartInput['timeMode']
    dateTime?: LocalDateTime
    offsetChoice?: ChartInput['offsetChoice']
    timeAccuracyMin?: ChartInput['timeAccuracyMin']
  }
  opts: { sensitivity: boolean }
  settings: Record<string, unknown>
  probes?: { birth: LocalDateTime; birthWall: string; expected: Rec }[]
  expected?: Rec
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E12.json'), 'utf8')) as { package: string; vectors: Vector[] }
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E12.json has no vector ${id}`)
  tested.add(id)
  return v
}
const ids = (prefix: string): string[] => FIXTURE.vectors.map((v) => v.id).filter((id) => id.startsWith(prefix))
const rec = (x: unknown): Rec => x as Rec
const num = (x: unknown, what: string): number => {
  if (typeof x !== 'number') throw new Error(`${what}: not a number`)
  return x
}
const band = (x: unknown, what: string): [number, number] => {
  if (!Array.isArray(x) || x.length !== 2) throw new Error(`${what}: not a [lo, hi] band`)
  return [num(x[0], what), num(x[1], what)]
}
/** A wall time "YYYY-MM-DDTHH:mm[:ss]" as UTC-encoded seconds (astro-core §1.4.7). */
const wallSec = (s: string): number => {
  const ms = Date.parse(`${s}Z`)
  if (!Number.isFinite(ms)) throw new Error(`bad wall time ${s}`)
  return ms / 1000
}
/** astro-core §1.4.7: the label of a fact's edge (its own `prevWallMs` / `nextWallMs`), in UTC-encoded wall seconds. */
const labelSec = (f: SensitivityFact, field: 'prevMs' | 'nextMs'): number => {
  const w = field === 'nextMs' ? f.nextWallMs : f.prevWallMs
  if (w === null) throw new Error(`${f.fact} ${field}: no wall label`)
  return Math.floor(w / 1000)
}

function chartOf(v: Vector, dateTime: LocalDateTime): { chart: ChartResult; s: SensitivityResult } {
  const place = { ...v.input.place }
  delete place.note
  const input: ChartInput = { name: v.id, dateTime, place: place as unknown as ChartInput['place'], timeMode: v.input.timeMode }
  const chart = computeChart(input, settingsOf(v.settings), v.opts)
  return { chart, s: sensitivityOf(chart) }
}
const sens = (chart: ChartResult): ChartWarning[] => chart.warnings.filter((w) => w.source === 'astro-core §1.4.8')

const factKey = (x: unknown): [SensitivityFact['fact'], SensitivityFact['varga']] => {
  const f = rec(x)
  return [f['fact'] as SensitivityFact['fact'], (f['varga'] ?? null) as SensitivityFact['varga']]
}
const edgeOf = (f: SensitivityFact, field: unknown): number => {
  if (field !== 'nextMs' && field !== 'prevMs') throw new Error(`unknown edge field ${String(field)}`)
  const k = f[field]
  if (k === null) throw new Error(`${f.fact} ${field} is null`)
  return k
}
/** A fixture `marginMsEquals` ("nextMs", "-prevMs", "D1.nextMs") resolved on the result. */
function marginOf(s: SensitivityResult, f: SensitivityFact, expr: unknown): number {
  if (expr === 'nextMs') return edgeOf(f, 'nextMs')
  if (expr === '-prevMs') return -edgeOf(f, 'prevMs')
  if (expr === 'D1.nextMs') return edgeOf(factOf(s, 'lagna', 'D1'), 'nextMs')
  throw new Error(`unknown marginMsEquals ${String(expr)}`)
}
function expectWarningsInclude(chart: ChartResult, s: SensitivityResult, f: SensitivityFact | null, list: unknown): void {
  for (const x of (list ?? []) as Rec[]) {
    const ws = sens(chart).filter((w) => w.code === x['code'])
    if ('severity' in x) expect(ws.map((w) => w.severity), String(x['code'])).toContain(x['severity'])
    if (!('fact' in x)) {
      expect(ws.length, String(x['code'])).toBeGreaterThan(0)
      continue
    }
    const want: Rec = { fact: x['fact'], varga: x['varga'], side: x['side'] }
    want['marginMs'] = marginOf(s, f ?? factOf(s, ...factKey(x)), x['marginMsEquals'])
    const got = ws.map((w) => ({ fact: w.data?.['fact'], varga: w.data?.['varga'], side: w.data?.['side'], marginMs: w.data?.['marginMs'] }))
    expect(got, `${String(x['code'])} ${JSON.stringify(want)}`).toContainEqual(want)
  }
}
/** A fixture `warningsExclude` entry: "CODE", "CODE with fact F" or "VARGA_LAGNA_UNSTABLE whose vargas lists V". */
function expectWarningsExclude(chart: ChartResult, list: unknown): void {
  for (const x of (list ?? []) as string[]) {
    const m = /^([A-Z_]+)(?: with fact (\w+)| whose vargas lists (D\d+))?$/.exec(x)
    if (m === null) throw new Error(`unknown warningsExclude ${x}`)
    const [, code, fact, varga] = m
    const hits = sens(chart).filter(
      (w) =>
        w.code === code &&
        (fact === undefined || w.data?.['fact'] === fact) &&
        (varga === undefined || String(w.data?.['vargas'] ?? '').split(',').includes(varga)),
    )
    expect(hits, x).toEqual([])
  }
}
/**
 * The fixture's window changes. Their wall labels are `birthWallMs + atMs` (§1.4.7): every L/M/V/P/R place is in
 * Asia/Kolkata, whose clock has not changed since 1945, so `clock(k) = o`.
 */
function expectChanges(s: SensitivityResult, f: SensitivityFact, list: unknown): void {
  if (s.birthWallMs === null) throw new Error('no birthWallMs')
  const w0 = s.birthWallMs
  const want = ((list ?? []) as Rec[]).map((c) => {
    const atMs = edgeOf(f, c['atMsEquals'])
    return { atMs, wallMs: w0 + atMs, from: c['from'], to: c['to'] }
  })
  expect(f.changes, `${f.fact} changes`).toEqual(want)
}

/** L, M and V: two births M ∓ 600 s around a published instant M; the edge, its label, the value, status and warnings. */
function probeFamily(id: string): void {
  const v = vec(id)
  const published = rec(v.published)
  const m = wallSec(String(published['instantWall']))
  for (const p of v.probes ?? []) {
    const e = p.expected
    const { chart, s } = chartOf(v, p.birth)
    const tag = `${id} ${p.birthWall}`
    expect(s.birthWallMs, tag).toBe(1000 * wallSec(p.birthWall))
    expect(s.uncertaintySec, tag).toBe(900)
    expect(s.uncertaintySource, tag).toBe('settings')
    const f = factOf(s, ...factKey(e['fact']))
    expect(f.value, tag).toBe(e['value'])
    const k = edgeOf(f, e['edge'])
    const [lo, hi] = band(e['edgeMsRange'], 'edgeMsRange')
    expect(k, `${tag} edge`).toBeGreaterThanOrEqual(lo)
    expect(k, `${tag} edge`).toBeLessThanOrEqual(hi)
    const [blo, bhi] = band(e['labelMinusPublishedSec'], 'labelMinusPublishedSec')
    const d = labelSec(f, e['edge'] as 'prevMs' | 'nextMs') - m
    expect(labelSec(f, e['edge'] as 'prevMs' | 'nextMs'), `${tag} wall = birthWallMs + edge (Asia/Kolkata)`).toBe(Math.floor(((s.birthWallMs ?? NaN) + k) / 1000))
    expect(d, `${tag} label − M`).toBeGreaterThanOrEqual(blo)
    expect(d, `${tag} label − M`).toBeLessThanOrEqual(bhi)
    expect(f.status, tag).toBe(e['status'])
    expectChanges(s, f, e['changes'])
    expectWarningsInclude(chart, s, f, e['warningsInclude'])
    expectWarningsExclude(chart, e['warningsExclude'])
    for (const a of (e['alsoFacts'] ?? []) as Rec[]) {
      const g = factOf(s, ...factKey(a['fact']))
      expect(g.status, `${tag} ${g.fact}`).toBe(a['status'])
      if ('value' in a) expect(g.value, `${tag} ${g.fact}`).toBe(a['value'])
      if (a['edgeEqualsPadaEdge'] === true) expect(edgeOf(g, e['edge']), `${tag} ${g.fact} edge`).toBe(k)
      if ('changes' in a) expectChanges(s, g, a['changes'])
    }
  }
}

describe('E12.json L: D1 Lagna edges (DRIK-LT, New Delhi; label − M ∈ [0, +90] s)', () => {
  for (const id of ids('E12-X-L')) it(id, () => probeFamily(id))
})
describe('E12.json M: Moon pada edges (DRIK-DP; label − M ∈ [−60, +60] s)', () => {
  for (const id of ids('E12-X-M')) it(id, () => probeFamily(id))
})
describe('E12.json V: vāra edges = sunrise (DRIK-DP, upperLimbRefracted; label − M ∈ [−60, +60] s)', () => {
  for (const id of ids('E12-X-V')) it(id, () => probeFamily(id))
})

describe('E12.json P, R, W', () => {
  it('E12-X-P01: JHB worked example, Pune 1991-03-14 06:22 IST, U = 180 s: D1 and D9 values, edges, stable', () => {
    const v = vec('E12-X-P01')
    const e = rec(v.expected)
    const dt = v.input.dateTime as LocalDateTime
    const { chart, s } = chartOf(v, dt)
    expect(s.uncertaintySec).toBe(e['uncertaintySec'])
    expect(s.uncertaintySource).toBe(e['uncertaintySource'])
    const date = `${String(dt.year)}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`
    for (const x of e['facts'] as Rec[]) {
      const f = factOf(s, ...factKey(x['fact']))
      expect(f.value, f.varga ?? '').toBe(x['value'])
      expect(f.status, f.varga ?? '').toBe(x['status'])
      expectChanges(s, f, x['changes'])
      const [lo, hi] = band(x['labelMinusPublishedSec'], 'labelMinusPublishedSec')
      for (const [field, key] of [
        ['nextMs', 'nextMsLabelWall'],
        ['prevMs', 'prevMsLabelWall'],
      ] as const) {
        if (!(key in x)) continue
        const d = labelSec(f, field) - wallSec(`${date}T${String(x[key])}`)
        expect(d, `${f.varga ?? ''} ${field}`).toBeGreaterThanOrEqual(lo)
        expect(d, `${f.varga ?? ''} ${field}`).toBeLessThanOrEqual(hi)
      }
    }
    expectWarningsExclude(chart, e['warningsExclude'])
  })

  it('E12-X-R01: no D10 or D2 change at the Ar→Ta D1 edge (BPHS); their intervals are not inside D1', () => {
    const v = vec('E12-X-R01')
    const e = rec(v.expected)
    const dt = v.input.dateTime as LocalDateTime
    const settings = settingsOf(v.settings)
    const { chart, s } = chartOf(v, dt)
    const d1 = factOf(s, 'lagna', 'D1')
    const d1Next = edgeOf(d1, 'nextMs')
    const date = `${String(dt.year)}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`
    for (const x of e['facts'] as Rec[]) {
      const f = factOf(s, ...factKey(x['fact']))
      const c = directC(chart, settings, f)
      expect(f.value, f.varga ?? '').toBe(x['value'])
      expect(c(edgeOf(f, 'nextMs')), `${f.varga ?? ''} value after next`).toBe(x['valueAfterNext'])
      if ('status' in x) expect(f.status, f.varga ?? '').toBe(x['status'])
      if ('nextMsLabelWall' in x) {
        const [lo, hi] = band(x['labelMinusPublishedSec'], 'labelMinusPublishedSec')
        const d = labelSec(f, 'nextMs') - wallSec(`${date}T${String(x['nextMsLabelWall'])}`)
        expect(d).toBeGreaterThanOrEqual(lo)
        expect(d).toBeLessThanOrEqual(hi)
      }
      if ('nextMsMinusD1NextMsAtLeast' in x) {
        expect(edgeOf(f, 'nextMs') - d1Next, f.varga ?? '').toBeGreaterThanOrEqual(num(x['nextMsMinusD1NextMsAtLeast'], 'bound'))
        // relations: c_V(D1.nextMs − 1) = c_V(D1.nextMs) = value, and [prevMs, nextMs) ⊄ the D1 interval.
        expect([c(d1Next - 1), c(d1Next)], f.varga ?? '').toEqual([x['value'], x['value']])
        const inside = (f.prevMs ?? -Infinity) >= (d1.prevMs ?? -Infinity) && (f.nextMs ?? Infinity) <= (d1.nextMs ?? Infinity)
        expect(inside, f.varga ?? '').toBe(false)
      }
    }
    expect((e['relations'] as unknown[]).length).toBe(3)
    expectWarningsInclude(chart, s, null, e['warningsInclude'])
  })

  it('E12-X-W01: Tromsø 69.65° N: no Lagna facts, SENSITIVITY_LAGNA_POLAR (info), Moon and vāra facts present', () => {
    const v = vec('E12-X-W01')
    const e = rec(v.expected)
    const { chart, s } = chartOf(v, v.input.dateTime as LocalDateTime)
    expect(s.lagnaComputed).toBe(e['lagnaComputed'])
    expect(s.facts[0]?.fact).toBe(e['factsStartWith'])
    expect(s.facts.filter((f) => f.fact === rec(e['noFactWith'])['fact'])).toEqual([])
    expectWarningsInclude(chart, s, null, e['warningsInclude'])
    const want = ['moonSign', 'moonNakshatra', 'moonPada', ...(chart.panchanga.vara === null ? [] : ['vara'])]
    expect((e['alsoFacts'] as unknown[]).length).toBe(4)
    expect(s.facts.map((f) => f.fact)).toEqual(want)
  })

  it('E12-X-W02: Rovaniemi 66.50° N: Lagna facts computed, no polar warning', () => {
    const v = vec('E12-X-W02')
    const e = rec(v.expected)
    const { chart, s } = chartOf(v, v.input.dateTime as LocalDateTime)
    expect(s.lagnaComputed).toBe(e['lagnaComputed'])
    for (const x of e['factsInclude'] as Rec[]) expect(() => factOf(s, ...factKey(x))).not.toThrow()
    expectWarningsExclude(chart, e['warningsExclude'])
  })
})

/**
 * C: the clock labels of §1.4.7 across a US clock change. The expected reading of every reported edge comes from the
 * statutes (USC-260A, USC-261-263) as a step function of the UTC instant, never from the engine's zone data.
 */
function clockFamily(id: string): void {
  const v = vec(id)
  const p = rec(v.published)
  const e = rec(v.expected)
  const steps = (p['clock'] as Rec[]).map((x) => ({ from: x['fromUtc'] === null ? -Infinity : Date.parse(String(x['fromUtc'])), offset: num(x['offsetMinutes'], 'offset') }))
  const offsetAt = (u: number): number => {
    let o = Number.NaN
    for (const st of steps) if (u >= st.from) o = st.offset
    return o
  }
  const birthUtc = Date.parse(String(p['birthUtc']))
  const place = { ...v.input.place }
  delete place.note
  const dt = v.input.dateTime as LocalDateTime
  const input: ChartInput = {
    name: v.id,
    dateTime: dt,
    place: place as unknown as ChartInput['place'],
    timeMode: v.input.timeMode,
    offsetChoice: v.input.offsetChoice ?? null,
    ...(v.input.timeAccuracyMin === undefined ? {} : { timeAccuracyMin: v.input.timeAccuracyMin }),
  }
  const settings = settingsOf(v.settings)
  const chart = computeChart(input, settings, v.opts)
  const s = sensitivityOf(chart)
  expect(Date.parse(String(chart.time.utcIso)), 'birth instant').toBe(birthUtc)
  expect(s.birthWallMs, 'birthWallMs').toBe(1000 * wallSec(String(e['birthWallMs'])))
  // Every reported edge of every fact: wall(k) = u + 60000·offset(u), u = birthUtc + k.
  const expected = (k: number): number => birthUtc + k + 60000 * offsetAt(birthUtc + k)
  const sides = new Set<boolean>()
  const change = Date.parse(String((p['clock'] as Rec[])[1]?.['fromUtc']))
  let n = 0
  for (const f of s.facts) {
    const tag = `${f.fact} ${f.varga ?? ''}`
    for (const [k, w] of [
      [f.prevMs, f.prevWallMs],
      [f.nextMs, f.nextWallMs],
      ...(f.changes ?? []).map((c) => [c.atMs, c.wallMs] as const),
    ] as const) {
      if (k === null) {
        expect(w, `${tag} null edge`).toBeNull()
        continue
      }
      expect(w, `${tag} wall(${k})`).toBe(expected(k))
      sides.add(birthUtc + k >= change)
      n++
    }
  }
  expect(n).toBeGreaterThan(40)
  expect(sides.size === 2, 'edges on both sides of the clock change').toBe(e['edgesOnBothSidesOfTheChange'])
  const ex = e['specExample'] as Rec | undefined
  if (ex !== undefined) {
    const f = factOf(s, ...factKey(ex))
    const field = ex['edge'] as 'prevMs' | 'nextMs'
    expect(labelSec(f, field), 'spec example label').toBe(wallSec(String(ex['label'])))
    const w = field === 'nextMs' ? f.nextWallMs : f.prevWallMs
    expect((w ?? NaN) - (s.birthWallMs ?? NaN) - edgeOf(f, field), 'spec example clock change').toBe(ex['changeMs'])
  }
  for (const pr of (e['probes'] ?? []) as Rec[]) {
    const k = num(pr['edgeMs'], 'edgeMs')
    const w = wallLabeller(input, chart.time, settings)(k)
    expect(w, `wall(${k})`).toBe(expected(k))
    expect(Math.floor((w ?? NaN) / 1000), `label(${k})`).toBe(wallSec(String(pr['label'])))
  }
}

describe('E12.json C: clock labels across a US clock change (15 U.S.C. §§ 260a, 261, 263)', () => {
  for (const id of ids('E12-X-C')) it(id, () => clockFamily(id))
})

describe('E12.json coverage', () => {
  it('every vector of E12.json was asserted', () => {
    expect(FIXTURE.package).toBe('E12')
    expect([...tested].sort()).toEqual(FIXTURE.vectors.map((v) => v.id).sort())
  })
})
