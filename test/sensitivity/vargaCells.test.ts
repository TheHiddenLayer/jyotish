/**
 * IR-BT VA1 (docs/spec/redesign/IR-BT.md §5, §10.2, §11 item 3): the varga cells of the grahas,
 * `SensitivityResult.vargaCells`, with BT2's names.
 * - VA1-P-01 (published, Drik Panchang): two pāda ends and a Moonsign end of 2024 as the Moon's D9 and D1 changes,
 *   within ±60 s of the published minutes, with the derived ms exactly.
 * - VA1-D-01 … D-04 (test/fixtures/external/IR-BT.json): the Ṣoḍaśavarga entries of the reference chart at U = 300 s
 *   and 3600 s, and Mars's at the 2020 station, geocentric and topocentric (D-04 with ΔT pinned to SWE's, §10.2).
 * - §5.2 step 2's bounded, accepted exception: SE's true-node artifacts reverse the speed for under 30 s and jump the
 *   node by below 6e-5°, with one speed sign at ±15 and ±30 min around each.
 * - §5.2 steps 1–2 (`stationCuts`) on synthetic speeds: a k = 0 sample inside an 18-s reversal is cut at both of the
 *   reversal's ends, one station in each adjacent step; a reversal between two samples is not cut (the exception); a
 *   step with three sign changes is cut where the bisection lands; on 2 000 seeded sign patterns the cuts run from −U
 *   to U, strictly ascending, each inner one a sample with speed 0 or a sign change.
 *   On the real node, a birth whose k = 0 sample falls inside the 2024 reversal: the two stations SE's speed gives;
 *   no edge lies on the node's arc, so no Rāhu or Ketu entry and their signs constant at a 1-s scan.
 * - On 50 seeded charts with both node types: each change re-derived from the body's longitude (Ketu as Rāhu + 180°,
 *   never through src/engine/sensitivity.ts); the sign at −U the first `from` and at +U the last `to`; completeness at
 *   10-s samples of every graha and charted varga and at each station ± 1 ms; the order; no empty entry and no 'As';
 *   the lists at U = 300 s and 3600 s the 21 600 s lists restricted; `[]` at U = 0; computed at Tromsø.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, LocalDateTime, PlanetId, SensitivityChange, SensitivityResult, VargaKey } from '@shared/types'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { computeChart } from '@engine/index'
import { siderealPosition, withUserDeltaT } from '@engine/ephemeris'
import { stationCuts } from '@engine/sensitivity'
import { norm } from '@engine/math'
import { utcMsToJd } from '@engine/time'
import { chartedVargaKeys, vargaPosition, vargaSign } from '@engine/vargas'
import { chartAtInstant, geoOf, initEphe, jdAt, prng, randomCases, sensitivityOf, settingsOf } from './helpers'
import { changeRows, irbtIds, irbtVector, type Rec } from './irbt'

beforeAll(initEphe)

const tested = new Set<string>()
type Cell = NonNullable<SensitivityResult['vargaCells']>[number]
const cellsOf = (chart: ChartResult): Cell[] => {
  const cells = sensitivityOf(chart).vargaCells
  if (cells === undefined) throw new Error(`${chart.input.name}: no vargaCells`)
  return cells
}
const SHODASHA = new Set<VargaKey>(SHODASHAVARGA_KEYS)

describe('VA1-P-01 (IR-BT §10.2): Drik Panchang\'s pāda and Moonsign ends as the Moon\'s D9 and D1 changes', () => {
  interface Edge { wall: string; padaIndexFrom: number; padaIndexTo: number; moonSignFrom?: number; moonSignTo?: number }
  interface Probe { birth: LocalDateTime; publishedWall: string; atMsRange: [number, number]; moonCells: { varga: VargaKey; changes: unknown[][] }[] }

  it('each probe\'s D1 and D9 entries of the Moon exactly; the published minutes within ±60 s', () => {
    const v = irbtVector('VA1-P-01', tested)
    const published = v['published'] as { edges: Edge[]; toleranceSec: number }
    const probes = v['probes'] as Probe[]
    expect(probes.length).toBe(4)
    const settings = settingsOf(v.settings ?? {})
    for (const p of probes) {
      const label = `VA1-P-01 birth ${JSON.stringify(p.birth)}`
      // the expected signs are the published ones: a pāda's D9 sign is its index mod 12, a Moonsign end the D1 change
      const edge = published.edges.find((e) => e.wall === p.publishedWall) as Edge
      const signs = Object.fromEntries(p.moonCells.map((c) => [c.varga, c.changes.map((x) => [x[1], x[2]])]))
      expect(signs['D9'], label).toEqual([[edge.padaIndexFrom % 12, edge.padaIndexTo % 12]])
      expect(signs['D1'], label).toEqual(edge.moonSignFrom === undefined ? undefined : [[edge.moonSignFrom, edge.moonSignTo]])
      const chart = computeChart({ ...(v.input as ChartInput), dateTime: p.birth }, settings, { sensitivity: true })
      const mine = cellsOf(chart).filter((c) => c.body === 'Mo' && (c.varga === 'D1' || c.varga === 'D9'))
      expect(mine.map((c) => c.varga), label).toEqual(p.moonCells.map((c) => c.varga))
      mine.forEach((c, i) => {
        const rows = (p.moonCells[i] as { changes: unknown[][] }).changes
        expect(changeRows(c.changes, rows), `${label} ${c.varga}`).toEqual(rows)
        for (const x of c.changes) {
          expect(x.atMs, `${label} ${c.varga} atMs`).toBeGreaterThanOrEqual(p.atMsRange[0])
          expect(x.atMs, `${label} ${c.varga} atMs`).toBeLessThanOrEqual(p.atMsRange[1])
          // the label (the wall reading truncated to the second) against the published minute
          const shown = Math.floor((x.wallMs as number) / 1000) * 1000
          expect(Math.abs(shown - Date.parse(`${p.publishedWall}:00Z`)), `${label} ${c.varga} label`).toBeLessThanOrEqual(1000 * published.toleranceSec)
        }
      })
    }
  })
})

describe('VA1-D-01 … D-04 (IR-BT §10.2)', () => {
  const expectCells = (actual: Cell[], expected: Rec[], label: string): void => {
    expect(actual.map((c) => `${c.varga} ${c.body}`), label).toEqual(expected.map((e) => `${String(e['varga'])} ${String(e['body'])}`))
    actual.forEach((c, i) => {
      const rows = (expected[i] as Rec)['changes'] as unknown[][]
      expect(changeRows(c.changes, rows), `${label} ${c.varga} ${c.body}`).toEqual(rows)
    })
  }

  for (const id of ['VA1-D-01', 'VA1-D-02', 'VA1-D-03']) {
    it(`${id}: the Ṣoḍaśavarga entries exactly`, () => {
      const v = irbtVector(id, tested)
      const ex = v.expected as Rec
      const run = (): ChartResult => computeChart(v.input as ChartInput, settingsOf(v.settings ?? {}), { sensitivity: true })
      const body = ex['body'] as PlanetId | undefined
      const check = (chart: ChartResult, label: string): void => {
        const cells = cellsOf(chart).filter((c) => SHODASHA.has(c.varga) && (body === undefined || c.body === body))
        expectCells(cells, ex['shodashavargaCells'] as Rec[], label)
      }
      // a vector with SWE's ΔT: its jdUt holds with ΔT pinned to it, its geocentric changes with either ΔT (§10.2)
      const deltaT = v['deltaTSec'] as number | undefined
      const own = run()
      if (deltaT === undefined) {
        if ('jdUt' in ex) expect(own.time.jdUt).toBe(ex['jdUt'])
      } else {
        const pinned = withUserDeltaT(deltaT / 86400, run)
        expect(pinned.time.jdUt).toBe(ex['jdUt'])
        check(pinned, `${id} pinned`)
      }
      check(own, id)
    })
  }

  it('VA1-D-04: the topocentric station with ΔT pinned to SWE\'s; the engine\'s own ΔT moves the change by at most 1 ms', () => {
    const v = irbtVector('VA1-D-04', tested)
    const ex = v.expected as Rec
    const settings = settingsOf(v.settings ?? {})
    const marsCells = (chart: ChartResult): Cell[] => cellsOf(chart).filter((c) => SHODASHA.has(c.varga) && c.body === 'Ma')
    const pinned = withUserDeltaT((v['deltaTSec'] as number) / 86400, () => computeChart(v.input as ChartInput, settings, { sensitivity: true }))
    expect(pinned.time.jdUt).toBe(ex['jdUt'])
    expectCells(marsCells(pinned), ex['shodashavargaCells'] as Rec[], 'VA1-D-04 pinned')
    // sweph 2.10.04's ΔT is 0.34 ms larger here: the grid moves by under 1 ms, so the change by at most 1 ms
    const own = marsCells(computeChart(v.input as ChartInput, settings, { sensitivity: true }))
    expect(own.map((c) => [c.varga, c.changes.length])).toEqual([['D45', 1], ['D60', 1]])
    for (const c of own) expect(Math.abs((c.changes[0]?.atMs as number) - -4_425_557)).toBeLessThanOrEqual(1)
  })
})

/** The longitude of `body` on the chart's grid (Ketu as Rāhu + 180°, IR-BT §1), memoised. */
function bodyLon(chart: ChartResult, body: PlanetId): { lon: (k: number) => number; speed: (k: number) => number } {
  const geo = geoOf(chart)
  const memo = new Map<number, { lon: number; speed: number }>()
  const at = (k: number): { lon: number; speed: number } => {
    let p = memo.get(k)
    if (p === undefined) {
      const r = siderealPosition(jdAt(chart.time.jdUt, k), body === 'Ke' ? 'Ra' : body, chart.settings, geo)
      p = body === 'Ke' ? { lon: norm(r.lon + 180), speed: r.speedLon } : { lon: r.lon, speed: r.speedLon }
      memo.set(k, p)
    }
    return p
  }
  return { lon: (k) => at(k).lon, speed: (k) => at(k).speed }
}

/**
 * A station inside (a, b] by bisection (IR-BT §5.2 step 2): a k with sign v(k − 1) = sign v(a) ≠ sign v(k), the first
 * such k when the sign changes once in the step, otherwise the change the bisection reaches.
 */
function station(speed: (k: number) => number, a: number, b: number): number {
  const s = Math.sign(speed(a))
  let lo = a
  let hi = b
  while (hi - lo > 1) {
    const m = lo + Math.floor((hi - lo) / 2)
    if (Math.sign(speed(m)) === s) lo = m
    else hi = m
  }
  return hi
}

/**
 * IR-BT §5.1 on one chart: every cell re-derived, complete at samples `stepMs` apart and at each station ± 1 ms, in
 * order; the completeness and the re-derivation for `bodies`.
 */
function cellFailures(chart: ChartResult, stepMs = 10_000, bodies: readonly PlanetId[] = PLANET_IDS): string[] {
  const settings = chart.settings
  const uMs = 1000 * sensitivityOf(chart).uncertaintySec
  const cells = cellsOf(chart)
  const vargas = chartedVargaKeys(settings.vargas)
  const bad: string[] = []
  // the order: chart order of vargas, then PLANET_IDS; no empty entry, no 'As'
  const rank = (c: Cell): number => vargas.indexOf(c.varga) * 16 + PLANET_IDS.indexOf(c.body)
  cells.forEach((c, i) => {
    if (!PLANET_IDS.includes(c.body) || !vargas.includes(c.varga)) bad.push(`an entry ${c.varga} ${c.body}`)
    if (c.changes.length === 0) bad.push(`${c.varga} ${c.body}: an empty entry`)
    if (i > 0 && rank(c) <= rank(cells[i - 1] as Cell)) bad.push(`${c.varga} ${c.body} out of order`)
  })
  const byKey = new Map(cells.map((c) => [`${c.varga} ${c.body}`, c.changes]))
  for (const body of bodies) {
    const { lon, speed } = bodyLon(chart, body)
    // the samples every stepMs, and the stations found between them (to the ms)
    const ks: number[] = []
    for (let k = -uMs; k < uMs; k += stepMs) ks.push(k)
    ks.push(uMs)
    const extra: number[] = []
    for (let j = 0; j + 1 < ks.length; j++) {
      const a = ks[j] as number
      const b = ks[j + 1] as number
      if (Math.sign(speed(a)) !== Math.sign(speed(b))) {
        const st = station(speed, a, b)
        extra.push(st - 1, st, st + 1)
      }
    }
    const probes = [...new Set([...ks, ...extra])].filter((k) => k >= -uMs && k <= uMs).sort((x, y) => x - y)
    for (const varga of vargas) {
      const name = `${varga} ${body}`
      const list = byKey.get(name) ?? []
      const c = (k: number): number => vargaSign(lon(k), varga, settings)
      for (const x of list) {
        if (!Number.isInteger(x.atMs) || x.atMs <= -uMs || x.atMs > uMs) bad.push(`${name}: change at ${x.atMs} outside (−U, U]`)
        if (x.from === x.to || c(x.atMs - 1) !== x.from || c(x.atMs) !== x.to) bad.push(`${name}: change at ${x.atMs} ${String(x.from)} → ${String(x.to)}, direct ${c(x.atMs - 1)} → ${c(x.atMs)}`)
        const before = vargaPosition(lon(x.atMs - 1), varga, settings).deity
        const after = vargaPosition(lon(x.atMs), varga, settings).deity
        const want = before === undefined || after === undefined ? undefined : { fromName: before, toName: after }
        if (JSON.stringify(x.part) !== JSON.stringify(want)) bad.push(`${name}: part at ${x.atMs} ${JSON.stringify(x.part)}, vargaPosition ${JSON.stringify(want)}`)
      }
      for (let j = 1; j < list.length; j++) {
        const a = list[j - 1] as SensitivityChange
        const b = list[j] as SensitivityChange
        if (b.atMs <= a.atMs || b.from !== a.to) bad.push(`${name}: changes at ${a.atMs} and ${b.atMs} not chained in order`)
      }
      // the sign at −U is the first `from`, at +U the last `to`, and every probe reads the list's value
      if (list.length > 0) {
        if (c(-uMs) !== list[0]?.from) bad.push(`${name}: c(−U) = ${c(-uMs)}, the first from ${String(list[0]?.from)}`)
        if (c(uMs) !== list.at(-1)?.to) bad.push(`${name}: c(U) = ${c(uMs)}, the last to ${String(list.at(-1)?.to)}`)
      }
      let i = 0
      let expected: number | null = list[0]?.from ?? c(0)
      for (const k of probes) {
        while (i < list.length && (list[i] as SensitivityChange).atMs <= k) expected = (list[i++] as SensitivityChange).to
        if (c(k) !== expected) {
          bad.push(`${name}: c(${k}) = ${c(k)}, the list gives ${String(expected)}`)
          break
        }
      }
    }
  }
  return bad
}

describe('§5.2 step 2: the bounded, accepted exception (IR-BT §12 Q16)', () => {
  // UT-7.1(a)'s two 17-second artifacts of SE's true node: where two segments of the Moon's ephemeris meet, the node
  // jumps and its speed, a difference across the jump, has the other sign for about 17 s
  const ARTIFACTS: [string, number][] = [
    ['2024-04-06 17:39:41 UT', Date.UTC(2024, 3, 6, 17, 39, 41)],
    ['1950-05-02 06:37:22 UT', Date.UTC(1950, 4, 2, 6, 37, 22)],
  ]
  const settings = settingsOf({ 'core.nodes.type': 'true' })
  for (const [when, utcMs] of ARTIFACTS) {
    it(`${when}: the speed reverses for under 30 s and the node moves back by below 6e-5°; one speed sign at ±15 and ±30 min`, () => {
      const jd0 = utcMsToJd(utcMs, 'utcToJd').jdUt
      const at = (sec: number): { lon: number; speedLon: number } => siderealPosition(jd0 + sec / 86400, 'Ra', settings)
      const dir = Math.sign(at(-60).speedLon)
      expect(Math.sign(at(60).speedLon)).toBe(dir)
      // 1-s samples over ±60 s: the seconds of reversed speed, and the arc the longitude goes back against its motion
      const lons: number[] = []
      let reversed = 0
      for (let sec = -60; sec <= 60; sec++) {
        const p = at(sec)
        lons.push(p.lon)
        if (Math.sign(p.speedLon) !== dir) reversed++
      }
      let back = 0
      for (let i = 0; i < lons.length; i++) for (let j = i + 1; j < lons.length; j++) back = Math.max(back, dir * (lons[i] as number) - dir * (lons[j] as number))
      expect(reversed).toBeGreaterThan(0)
      expect(reversed).toBeLessThan(30)
      expect(back).toBeGreaterThan(0)
      expect(back).toBeLessThan(6e-5)
      // samples 15 and 30 min from it see one speed sign, so a sampling with no sample inside the reversal sees no
      // station there. VA1's samples fall at −U + j·3 600 000 from the birth, so one can fall inside (below)
      for (const sec of [-1800, -900, 900, 1800]) expect(Math.sign(at(sec).speedLon), `${sec} s`).toBe(dir)
    })
  }
})

describe('§5.2 steps 1–2: the cuts of [−U, U] on synthetic speeds (stationCuts)', () => {
  const U = 3_600_000
  /** A speed of one sign except on the reversal [r0, r1), where it has the other. */
  const reversal = (r0: number, r1: number) => (k: number): number => (k >= r0 && k < r1 ? -0.5 : 0.5)
  /** Every piece between consecutive cuts holds one speed sign: checked at each ms of the pieces near the reversal. */
  const oneSignPerPiece = (speed: (k: number) => number, cuts: number[], from: number, to: number): string[] => {
    const bad: string[] = []
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i] as number
      const b = cuts[i + 1] as number
      const s = Math.sign(speed(a))
      for (let k = Math.max(a, from); k < Math.min(b, to); k++) {
        if (Math.sign(speed(k)) !== s) {
          bad.push(`the piece [${a}, ${b}] turns at ${k}`)
          break
        }
      }
    }
    return bad
  }

  it('a k = 0 sample inside an 18-s reversal: one station in each adjacent hourly step, at the reversal\'s ends', () => {
    // U = 3600 s samples k = −3 600 000, 0 and 3 600 000; only k = 0 sees the reversed speed
    const speed = reversal(-8_000, 10_000)
    const cuts = stationCuts(speed, U)
    expect(cuts).toEqual([-U, -8_000, 10_000, U])
    expect(oneSignPerPiece(speed, cuts, -60_000, 60_000)).toEqual([])
    // at U = 21 600 s the k = 0 sample is one of thirteen: the same two stations
    expect(stationCuts(speed, 6 * U)).toEqual([-6 * U, -8_000, 10_000, 6 * U])
  })

  it('a reversal that begins and ends between two samples gives no cut (§5.2 step 2\'s bounded exception)', () => {
    expect(stationCuts(reversal(1_000, 19_000), U)).toEqual([-U, U])
  })

  it('a sample with speed exactly 0 is a cut; −U and U are never repeated', () => {
    expect(stationCuts((k) => (k < 0 ? 0.5 : k === 0 ? 0 : -0.5), U)).toEqual([-U, 0, U])
    expect(stationCuts((k) => (k === -U || k === U ? 0 : 0.5), U)).toEqual([-U, U])
    // the speed's sign first differs at U itself: the bisection's station is U, the last cut already
    expect(stationCuts((k) => (k < U ? 0.5 : -0.5), U)).toEqual([-U, U])
    expect(stationCuts((k) => (k < 6 * U ? 0.5 : -0.5), 6 * U)).toEqual([-6 * U, 6 * U])
    // and one ms earlier it is a station
    expect(stationCuts((k) => (k < U - 1 ? 0.5 : -0.5), U)).toEqual([-U, U - 1, U])
    // one sign change between samples (a planet's station, VA1-D-03's shape): one cut, to the ms
    expect(stationCuts((k) => (k < 5_586 ? 0.5 : -0.5), 6 * U)).toEqual([-6 * U, 5_586, 6 * U])
  })

  it('a step with three sign changes is cut at the change the bisection reaches, not the first', () => {
    // the samples −U, 0 and U; the step (−U, 0] changes sign at −3 000 000, −2 999 000 and −1 000. The bisection's
    // first midpoint, −1 800 000, has the sign of −U, so it never sees the first reversal (the bounded exception)
    const speed = (k: number): number => ((k >= -3_000_000 && k < -2_999_000) || (k >= -1_000 && k < 3_000_000) ? -0.5 : 0.5)
    expect(stationCuts(speed, U)).toEqual([-U, -1_000, 3_000_000, U])
  })

  it('2 000 seeded sign patterns: the cuts run from −U to U, strictly ascending; each inner cut is a sample with speed 0 or a sign change', () => {
    const rand = prng(52)
    const int = (n: number): number => Math.floor(rand() * n)
    const bad: string[] = []
    for (let t = 0; t < 2_000; t++) {
      const u = [300_000, U, 6 * U][int(3)] as number
      const samples: number[] = []
      for (let k = -u; k < u; k += U) samples.push(k)
      samples.push(u)
      // the instants where the sign flips: anywhere, at a sample, 1 ms either side of one, or at U
      const flips = Array.from({ length: int(7) }, () => {
        const at = samples[int(samples.length)] as number
        return [-u + 1 + int(2 * u), at, at - 1, at + 1, u][int(5)] as number
      })
      const zeros = new Set(samples.filter(() => rand() < 0.15))
      const s0 = rand() < 0.5 ? 1 : -1
      const speed = (k: number): number => (zeros.has(k) ? 0 : (flips.filter((f) => f <= k).length % 2 === 0 ? s0 : -s0) * 0.5)
      const cuts = stationCuts(speed, u)
      const name = `pattern ${t} (U ${u}, flips ${JSON.stringify(flips)}, zeros ${JSON.stringify([...zeros])}): ${JSON.stringify(cuts)}`
      if (cuts[0] !== -u || cuts[cuts.length - 1] !== u) bad.push(`${name} does not run from −U to U`)
      cuts.forEach((k, i) => {
        if (i > 0 && !(k > (cuts[i - 1] as number))) bad.push(`${name} is not strictly ascending at ${k}`)
        if (i === 0 || i === cuts.length - 1) return
        const zeroSample = zeros.has(k) && samples.includes(k)
        if (!zeroSample && Math.sign(speed(k - 1)) === Math.sign(speed(k))) bad.push(`${name}: ${k} is no sign change`)
      })
    }
    expect(bad).toEqual([])
  })
})

describe('§5.2 step 2: a sample inside a real reversal of the true node (2024-04-06 17:39:41 UT)', () => {
  // With U = 3600 s VA1 samples k = −3 600 000, 0 and 3 600 000, and k = 0 is the birth. A birth inside the reversal
  // puts that sample's speed against the other two, so each hourly step holds one station and the arc is cut at both.
  // The node moves only 2.0e-4° over ±1 h here (SWE: 351.42913° to 351.42933°) and no sign-change edge of a charted
  // varga lies on that arc: the cuts change no list, and the cells are checked to be empty and the signs constant
  const settings = settingsOf({ 'core.birthTimeUncertaintySec': 3600, 'core.nodes.type': 'true', 'vargas.experimental': true })
  for (const second of [45, 50]) {
    it(`a birth at 2024-04-06 17:39:${second} UT: SE's speed gives one station in each adjacent step; no Rāhu or Ketu entry, their signs constant at a 1-s scan`, () => {
      const chart = computeChart(
        {
          name: `true-node reversal ${second}`,
          dateTime: { year: 2024, month: 4, day: 6, hour: 17, minute: 39, second },
          place: { name: 'Greenwich', lat: 51.4769, lon: -0.0005, elevation: 46, tz: 'Europe/London' },
          timeMode: 'fixedOffset',
          fixedOffsetMinutes: 0,
        },
        settings,
        { sensitivity: true },
      )
      const U = 3_600_000
      const { speed } = bodyLon(chart, 'Ra')
      const dir = Math.sign(speed(-U))
      expect(dir).not.toBe(0)
      expect(Math.sign(speed(U))).toBe(dir)
      expect(Math.sign(speed(0)), 'the k = 0 sample inside the reversal').toBe(-dir)
      const cuts = stationCuts(speed, U)
      expect(cuts.length, `cuts ${JSON.stringify(cuts)}`).toBe(4)
      const [, enter, leave] = cuts as [number, number, number, number]
      expect(enter).toBeGreaterThan(-U)
      expect(enter).toBeLessThanOrEqual(0)
      expect(leave).toBeGreaterThan(0)
      expect(leave - enter).toBeLessThan(30_000)
      expect([speed(enter - 1), speed(enter), speed(leave - 1), speed(leave)].map(Math.sign)).toEqual([dir, -dir, -dir, dir])
      expect(cellsOf(chart).filter((c) => c.body === 'Ra' || c.body === 'Ke')).toEqual([])
      expect(cellFailures(chart, 1000, ['Ra', 'Ke'])).toEqual([])
    })
  }
})

describe('§5.1 on 50 seeded charts, both node types', () => {
  const U = [300, 3600, 21600] as const
  for (const kase of randomCases(50, 9113, 60)) {
    it(`${kase.id}: every cell re-derived and complete at ±6 h; the narrower windows the ±6 h lists restricted`, () => {
      for (const nodes of ['mean', 'true'] as const) {
        const charts = U.map((u) => chartAtInstant(kase, settingsOf({ 'core.birthTimeUncertaintySec': u, 'core.nodes.type': nodes })))
        const wide = charts[2] as ChartResult
        expect(cellFailures(wide), nodes).toEqual([])
        for (const chart of charts.slice(0, 2)) {
          const uMs = 1000 * sensitivityOf(chart).uncertaintySec
          const restricted = cellsOf(wide)
            .map((c) => ({ ...c, changes: c.changes.filter((x) => x.atMs > -uMs && x.atMs <= uMs) }))
            .filter((c) => c.changes.length > 0)
          expect(cellsOf(chart), `${nodes} U ${uMs}`).toEqual(restricted)
        }
      }
    }, 300_000)
  }

  it('U = 0 gives []', () => {
    for (const kase of randomCases(5, 9113, 60)) expect(cellsOf(chartAtInstant(kase, settingsOf({ 'core.birthTimeUncertaintySec': 0 })))).toEqual([])
  })

  it('computed at Tromsø (polar: only the lagna facts are dropped)', () => {
    const chart = computeChart(
      { name: 'Tromsø', dateTime: { year: 2024, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, place: { name: 'Tromsø', lat: 69.6496, lon: 18.956, elevation: 0, tz: 'Europe/Oslo' }, timeMode: 'zone' },
      settingsOf({ 'core.birthTimeUncertaintySec': 21600 }),
      { sensitivity: true },
    )
    expect(sensitivityOf(chart).lagnaComputed).toBe(false)
    expect(cellsOf(chart).length).toBeGreaterThan(0)
    expect(cellFailures(chart)).toEqual([])
  }, 300_000)
})

it('every VA1 vector of IR-BT.json was asserted', () => {
  expect([...tested].sort()).toEqual(irbtIds('VA1-').sort())
})
