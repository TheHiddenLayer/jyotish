/**
 * IR-JA JA4 (docs/spec/redesign/IR-JA.md §5, §9.4, §10 item 3): the kāraka day of an unknown birth time.
 * - The vectors JA4-D-01 (both tie precisions), JA4-D-02 (PORT §5.3's golden day, with the published Moon ingress)
 *   and JA4-D-03, field by field: the ms exact, the advancements at 1e-9. JA4-D-04 (R0163's Mercury station): §1's
 *   station bracket and the stretch's lo bit for bit. JA4-D-05 (a true-node station under topocentric positions): §1's
 *   bracket on Rāhu's geocentric speed, the BK stretch's lo bit for bit and its range against a 1-s scan.
 * - PORT §5.3 JA4's dual computation over the unknown-time chart's `unknownTime.window`: the window; the holders
 *   either side of each change (± 1 ms) and at 30-s steps; each range by direct recomputation at 30-s steps, every
 *   change ± 1 ms and §1's station brackets; the tiling; each kārakāṃśa run's D9 at its start and end − 1 ms.
 * - Consistency with the unknown-time keys (UT-7.2): under `full`, one holder all day ⟺ `karakas.<role>` not listed
 *   and one kārakāṃśa run ⟺ `karakas.karakamsha` not listed, on the three vector days and 50 seeded days; under
 *   `arcsecond`, more than one interval ⟹ listed.
 * - Refusals, the DST days, the polar night and cancellation.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, GeoPosition, KarakaDay, PlanetId } from '@shared/types'
import { computeChart } from '@engine/index'
import { siderealPosition, withUserDeltaT } from '@engine/ephemeris'
import { karakaAdvancement, karakaNames, karakaParticipants } from '@engine/jaimini'
import { KARAKA_DAY_SOURCE, karakaDay, karakaDayOver, type KarakaDayGrid } from '@engine/karakaStability'
import { mergeCalcSettings } from '@engine/settings'
import { TimeError } from '@engine/time'
import { TransitError } from '@engine/transits'
import { bracketsOf, d9Of, directOn, geoOfPlace, initEphe, inputOf, irjaIds, irjaVector, jdAt, placeOf, prng, rank, samplesOf, settingsOf } from './irja'

beforeAll(initEphe)

const tested = new Set<string>()
const DEFAULTS = settingsOf({})

type StretchRow = [PlanetId | null, number, number, number | null, number | null]
type AmshaRow = [number, number, PlanetId, number | null]
interface DayRun {
  settings: Record<string, unknown>
  changes: [number, string?][]
  ranks?: Record<string, StretchRow[]>
  karakamsha?: AmshaRow[]
  ties?: { pair: [PlanetId, PlanetId]; rank: string; vacant: string; startMs: number; endMs: number }[]
  stretchExamples?: Record<string, StretchRow[]>
  utKeysListed?: string[]
  utKeysNotListed?: string[]
  publishedChangeMs?: number
}

const num = (x: number | null | undefined): number => {
  if (x === undefined || x === null) throw new Error('a value is missing')
  return x
}

function expectRow(got: StretchRow | undefined, want: StretchRow, label: string): void {
  if (got === undefined) throw new Error(`${label}: no stretch`)
  expect(got.slice(0, 3), label).toEqual(want.slice(0, 3))
  if (want[3] === null || want[4] === null) {
    expect([got[3], got[4]], label).toEqual([null, null])
  } else {
    expect(Math.abs(num(got[3]) - want[3]), `${label} lo`).toBeLessThanOrEqual(1e-9)
    expect(Math.abs(num(got[4]) - want[4]), `${label} hi`).toBeLessThanOrEqual(1e-9)
  }
}

const rowsOf = (g: KarakaDayGrid, karaka: string): StretchRow[] =>
  (g.ranks.find((r) => r.karaka === karaka)?.stretches ?? []).map((s) => [s.planet, s.a, s.b, s.lo, s.hi])

/** The grid record's change instants: every run bound but 0 and n. */
function changesOf(g: KarakaDayGrid): number[] {
  const ks = new Set<number>()
  for (const r of g.ranks) for (const s of r.stretches) ks.add(s.a).add(s.b)
  for (const m of g.karakamsha) ks.add(m.a).add(m.b)
  ks.delete(0)
  ks.delete(g.n)
  return [...ks].sort((a, b) => a - b)
}

/** The public record is the grid record with each bound as its instant τ(k) (U0 at 0, U1 at n). */
function expectPublic(d: KarakaDay, g: KarakaDayGrid): void {
  const tau = (k: number): number => (k === 0 ? g.U0 : k === g.n ? g.U1 : jdAt(g.U0, k))
  expect(d.scheme).toBe(g.scheme)
  expect(d.window).toEqual({ start: g.U0, end: g.U1 })
  expect(d.epsMs).toBe(1)
  expect(d.source).toBe('jaimini-misc §6.1, §6.2; IR-JA §5')
  expect(d.source).toBe(KARAKA_DAY_SOURCE)
  expect(d.ranks).toEqual(
    g.ranks.map((r) => ({
      karaka: r.karaka,
      stretches: r.stretches.map((s) => ({ planet: s.planet, start: tau(s.a), end: tau(s.b), advancement: s.lo === null || s.hi === null ? null : { lo: s.lo, hi: s.hi } })),
    })),
  )
  expect(d.karakamsha).toEqual(g.karakamsha.map((m) => ({ start: tau(m.a), end: tau(m.b), atmakaraka: m.atmakaraka, d9Sign: m.d9Sign })))
}

/** Each rank's distinct intervals, in time order. */
const intervalsOf = (g: KarakaDayGrid, karaka: string): [number, number][] => {
  const seen = new Map<string, [number, number]>()
  for (const s of g.ranks.find((r) => r.karaka === karaka)?.stretches ?? []) seen.set(`${s.a},${s.b}`, [s.a, s.b])
  return [...seen.values()]
}

/**
 * PORT §5.3 JA4 over [0, n): the holders and kārakāṃśa recomputed directly either side of each change and at 30-s
 * steps; each stretch's range from the 30-s steps, each change ± 1 ms and each station bracket of §1 (integer bisection
 * on §1's samples of [0, n − 1]), leaving out the 30-s steps within ±60 s of a bracket, where SE's sawtooth can pass
 * the bracket's value by up to about 1.2e-9° (IR-JA §3.3); an extreme that a bracket instant gives is compared bit for
 * bit, the others at 1e-9; the tiling; the D9 at each run's start and end − 1 ms. Returns the failures.
 */
function dualFailures(g: KarakaDayGrid, geo: GeoPosition, settings: CalcSettings): string[] {
  const failures: string[] = []
  const { scheme, tiePrecision } = settings.jaimini.karaka
  const names = karakaNames(scheme)
  const parts = karakaParticipants(scheme)
  const direct = directOn(g.U0, geo, settings)
  const ranked = (k: number): ReturnType<typeof rank> => rank(direct(k), scheme, tiePrecision)
  const holdersDirect = (k: number, r: number): PlanetId[] => parts.filter((P) => ranked(k).slots[P] === r)
  const holdersRecord = (k: number, karaka: string): PlanetId[] =>
    (g.ranks.find((x) => x.karaka === karaka)?.stretches ?? []).filter((s) => s.a <= k && k < s.b && s.planet !== null).map((s) => s.planet as PlanetId)
  const amshaDirect = (k: number): [PlanetId, number | null][] => {
    const ak = holdersDirect(k, 0)
    return ak.length === 1 ? [[ak[0] as PlanetId, d9Of(direct(k), ak[0] as PlanetId, settings)]] : ak.map((P) => [P, null])
  }
  const amshaRecord = (k: number): [PlanetId, number | null][] => g.karakamsha.filter((m) => m.a <= k && k < m.b).map((m) => [m.atmakaraka, m.d9Sign])

  // tiling: every rank's distinct intervals and the kārakāṃśa runs are consecutive and cover [0, n)
  for (const karaka of names) {
    const iv = intervalsOf(g, karaka)
    if (iv[0]?.[0] !== 0 || iv.at(-1)?.[1] !== g.n || iv.some(([, b], i) => i + 1 < iv.length && iv[i + 1]?.[0] !== b)) failures.push(`${karaka}: not a tiling`)
  }
  const runs = [...new Map(g.karakamsha.map((m) => [`${m.a},${m.b}`, [m.a, m.b] as const])).values()]
  if (runs[0]?.[0] !== 0 || runs.at(-1)?.[1] !== g.n || runs.some(([, b], i) => i + 1 < runs.length && runs[i + 1]?.[0] !== b)) failures.push('karakamsha: not a tiling')

  const changes = changesOf(g)
  const samples: number[] = []
  for (let k = 0; k < g.n; k += 30_000) samples.push(k)
  samples.push(g.n - 1)
  // the instants other than the 30-s steps: each change ± 1 ms, each station bracket's two instants, each sign cut
  const extra = new Set<number>()
  for (const k of changes) extra.add(k - 1).add(k)
  const coarse = samplesOf(0, g.n - 1)
  const brackets = new Map<PlanetId, number[]>()
  for (const P of parts) {
    const cs = bracketsOf(coarse, (k) => num(direct(k).speeds[P]) > 0)
    brackets.set(P, cs)
    for (const c of cs) extra.add(c).add(c + 1)
  }
  // the D1 sign cuts of each participant, by integer bisection between the 30-s samples
  for (const P of parts) {
    for (let i = 1; i < samples.length; i++) {
      let lo = samples[i - 1] as number
      let hi = samples[i] as number
      const sign = (k: number): number => num(direct(k).signs[P])
      if (sign(lo) === sign(hi)) continue
      while (hi - lo > 1) {
        const m = Math.floor((lo + hi) / 2)
        if (sign(m) === sign(lo)) lo = m
        else hi = m
      }
      extra.add(lo).add(hi)
    }
  }
  const probes = new Set([...samples, ...extra])
  for (const k of changes) {
    const differs = names.some((_, r) => JSON.stringify(holdersDirect(k - 1, r)) !== JSON.stringify(holdersDirect(k, r)))
    if (!differs && JSON.stringify(amshaDirect(k - 1)) === JSON.stringify(amshaDirect(k))) failures.push(`no change at ${k}`)
  }
  const sorted = [...probes].sort((a, b) => a - b)
  for (const k of sorted) {
    names.forEach((karaka, r) => {
      if (JSON.stringify(holdersDirect(k, r)) !== JSON.stringify(holdersRecord(k, karaka))) failures.push(`${karaka} holders at ${k}`)
    })
    if (JSON.stringify(amshaDirect(k)) !== JSON.stringify(amshaRecord(k))) failures.push(`kārakāṃśa at ${k}`)
  }
  for (const r of g.ranks) {
    for (const s of r.stretches) {
      if (s.planet === null) continue
      const P = s.planet
      const cs = brackets.get(P) ?? []
      const atBracket = new Set(cs.flatMap((c) => [c, c + 1]))
      const far = (k: number): boolean => extra.has(k) || k === 0 || k === g.n - 1 || cs.every((c) => Math.abs(k - c) > 60_000)
      let lo = { v: Infinity, exact: false }
      let hi = { v: -Infinity, exact: false }
      for (const k of sorted) {
        if (k < s.a || k >= s.b || !far(k)) continue
        const e = { v: num(direct(k).advs[P]), exact: atBracket.has(k) }
        if (e.v < lo.v || (e.v === lo.v && e.exact)) lo = e
        if (e.v > hi.v || (e.v === hi.v && e.exact)) hi = e
      }
      const off = (want: { v: number; exact: boolean }, got: number | null): boolean => (want.exact ? got !== want.v : Math.abs(want.v - num(got)) > 1e-9)
      if (off(lo, s.lo) || off(hi, s.hi)) failures.push(`${r.karaka} ${P} [${s.a}, ${s.b}): ${s.lo}–${s.hi} vs ${lo.v}–${hi.v}`)
    }
  }
  for (const m of g.karakamsha) {
    for (const k of [m.a, m.b - 1]) {
      const want = m.d9Sign === null ? null : d9Of(direct(k), m.atmakaraka, settings)
      if (want !== m.d9Sign) failures.push(`kārakāṃśa ${m.atmakaraka} at ${k}`)
    }
  }
  return failures
}

/**
 * UT-7.2 consistency (IR-JA §5.2): under `full`, `karakas.<role>` is listed iff the rank has more than one distinct
 * interval, and `karakas.karakamsha` iff the kārakāṃśa has more than one run; under `arcsecond`, more than one interval
 * implies listed. Returns the failures.
 */
function utKeyFailures(g: KarakaDayGrid, chart: ChartResult, settings: CalcSettings): string[] {
  const listed = new Set(chart.indeterminate ?? [])
  const full = settings.jaimini.karaka.tiePrecision === 'full'
  const failures: string[] = []
  const check = (key: string, varies: boolean): void => {
    if (varies && !listed.has(key)) failures.push(`${key} varies but is not listed`)
    if (full && !varies && listed.has(key)) failures.push(`${key} is listed but has one holder all day`)
  }
  for (const r of g.ranks) check(`karakas.${r.karaka}`, intervalsOf(g, r.karaka).length > 1)
  check('karakas.karakamsha', new Set(g.karakamsha.map((m) => `${m.a},${m.b}`)).size > 1)
  return failures
}

describe('JA4: the external vectors (IR-JA §9.4)', () => {
  it.each(['JA4-D-01', 'JA4-D-02', 'JA4-D-03'])('%s field by field, the dual computation and the UT keys', (id) => {
    const v = irjaVector(id, tested)
    const input = inputOf(v)
    const x = v.expected
    const geo = geoOfPlace(input.place)
    for (const run of x['runs'] as DayRun[]) {
      const s = settingsOf(run.settings)
      const label = `${id} ${JSON.stringify(run.settings)}`
      const d = karakaDay({ input, settings: s })
      const g = karakaDayOver(x['U0'] as number, x['U1'] as number, geo, s)
      expect(d.window, label).toEqual({ start: x['U0'], end: x['U1'] })
      expect(g.n, label).toBe(x['n'])
      expect(d.scheme).toBe('eight')
      expectPublic(d, g)
      expect(changesOf(g), label).toEqual(run.changes.map(([k]) => k))
      for (const [karaka, rows] of Object.entries(run.ranks ?? {})) {
        const got = rowsOf(g, karaka)
        expect(got.length, `${label} ${karaka}`).toBe(rows.length)
        rows.forEach((row, i) => expectRow(got[i], row, `${label} ${karaka} ${i}`))
      }
      if (run.karakamsha !== undefined) expect(g.karakamsha.map((m) => [m.a, m.b, m.atmakaraka, m.d9Sign]), label).toEqual(run.karakamsha)
      for (const t of run.ties ?? []) {
        const at = (r: StretchRow): boolean => r[1] === t.startMs && r[2] === t.endMs
        expect(rowsOf(g, t.rank).filter(at).map((r) => r[0]), `${label} ${t.rank}`).toEqual(t.pair)
        expect(rowsOf(g, t.vacant).filter(at).map((r) => r[0]), `${label} ${t.vacant}`).toEqual([null])
      }
      for (const [karaka, rows] of Object.entries(run.stretchExamples ?? {})) {
        for (const row of rows) expectRow(rowsOf(g, karaka).find((r) => r[0] === row[0] && r[1] === row[1]), row, `${label} ${karaka} example`)
      }
      if (run.publishedChangeMs !== undefined) {
        // the window starts at 00:00 IST of the date (UT-3); IST has no clock change and 1980-03-16 no leap second
        const wall = Date.UTC(input.dateTime.year, input.dateTime.month - 1, input.dateTime.day) + run.publishedChangeMs
        expect(Math.abs(wall - Date.UTC(1980, 2, 16, 20, 5, 0)), `${label}: AM-MOON 20:05`).toBeLessThanOrEqual(60_000)
        expect(rowsOf(g, 'DK').find((r) => r[1] === run.publishedChangeMs)?.[0], label).toBe('Mo')
      }
      // PORT §5.3 JA4 over the unknown-time chart's window, and the UT-7.2 keys
      const chart = computeChart(input, s)
      expect(chart.unknownTime?.window, label).toEqual(d.window)
      expect(dualFailures(g, geo, s), label).toEqual([])
      expect(utKeyFailures(g, chart, s), label).toEqual([])
      const listed = new Set(chart.indeterminate ?? [])
      for (const k of run.utKeysListed ?? []) expect(listed.has(`karakas.${k}`), `${label} karakas.${k}`).toBe(true)
      for (const k of run.utKeysNotListed ?? []) expect(listed.has(`karakas.${k}`), `${label} karakas.${k}`).toBe(false)
    }
  })

  it('JA4-D-04: R0163\'s Mercury station on the τ grid; the stretch\'s lo is §1\'s bracket value, bit for bit', () => {
    const v = irjaVector('JA4-D-04', tested)
    const seam = v['seam'] as { U0: number; U1: number; deltaTDays: number; place: string }
    const x = v.expected
    const st = x['station'] as { planet: PlanetId; samplesMs: [number, number]; ks: number; advAtKs: number; advAtKsPlus1: number }
    const dense = x['denseMinNearKs'] as { halfWidthMs: number; min: number }
    const geo = geoOfPlace(placeOf(seam.place))
    withUserDeltaT(seam.deltaTDays, () => {
      const g = karakaDayOver(seam.U0, seam.U1, geo, DEFAULTS)
      expect(g.n).toBe(x['n'])
      const direct = directOn(seam.U0, geo, DEFAULTS)
      const samples = samplesOf(0, g.n - 1)
      const [s0, s1] = st.samplesMs
      expect(samples.indexOf(s1)).toBe(samples.indexOf(s0) + 1)
      expect(num(direct(s0).speeds.Me)).toBeLessThanOrEqual(0)
      expect(num(direct(s1).speeds.Me)).toBeGreaterThan(0)
      expect(bracketsOf(samples, (k) => num(direct(k).speeds.Me) > 0)).toEqual([st.ks])
      expect(direct(st.ks).advs.Me).toBe(st.advAtKs)
      expect(direct(st.ks + 1).advs.Me).toBe(st.advAtKsPlus1)
      const me = g.ranks.flatMap((r) => r.stretches).filter((s) => s.planet === 'Me' && s.a <= st.ks && st.ks < s.b)
      expect(me.map((s) => s.lo)).toEqual([x['stretchLo']])
      expect(x['stretchLo']).toBe(st.advAtKsPlus1)
      // for comparison only: a 1-ms scan around k_s reaches lower, on another tooth of SE's sawtooth (§3.3)
      let min = Infinity
      for (let k = st.ks - dense.halfWidthMs; k <= st.ks + dense.halfWidthMs; k++) {
        min = Math.min(min, karakaAdvancement('Me', siderealPosition(jdAt(seam.U0, k), 'Me', DEFAULTS, geo).lon))
      }
      expect(min).toBe(dense.min)
      expect(st.advAtKsPlus1 - min).toBeGreaterThan(4e-10)
      expect(dualFailures(g, geo, DEFAULTS)).toEqual([])
    })
  })

  it('JA4-D-05: a true-node station under topocentric positions on the τ grid, bracketed by Rāhu\'s geocentric speed (§1 Speeds)', () => {
    const v = irjaVector('JA4-D-05', tested)
    const input = inputOf(v)
    const x = v.expected
    const s = settingsOf(v['settings'] as Record<string, unknown>)
    const geo = geoOfPlace(input.place)
    const st = x['station'] as { planet: PlanetId; samplesMs: [number, number]; ks: number; advAtKs: number; advAtKsPlus1: number }
    const d = karakaDay({ input, settings: s })
    expect(d.window).toEqual({ start: x['U0'], end: x['U1'] })
    const g = karakaDayOver(x['U0'] as number, x['U1'] as number, geo, s)
    expect(g.n).toBe(x['n'])
    expectPublic(d, g)
    const direct = directOn(g.U0, geo, s)
    const samples = samplesOf(0, g.n - 1)
    const [s0, s1] = st.samplesMs
    expect(samples.indexOf(s1)).toBe(samples.indexOf(s0) + 1)
    expect(num(direct(s0).speeds.Ra)).toBeGreaterThan(0)
    expect(num(direct(s1).speeds.Ra)).toBeLessThanOrEqual(0)
    expect(bracketsOf(samples, (k) => num(direct(k).speeds.Ra) > 0)).toEqual([st.ks])
    expect(direct(st.ks).advs.Ra).toBe(st.advAtKs)
    expect(direct(st.ks + 1).advs.Ra).toBe(st.advAtKsPlus1)
    const rahu = g.ranks.flatMap((r) =>
      r.stretches.filter((t) => t.planet === 'Ra').map((t): [string, number, number, number | null, number | null] => [r.karaka, t.a, t.b, t.lo, t.hi]),
    )
    const want = x['rahuStretches'] as [string, number, number, number, number][]
    expect(rahu.map((r) => r.slice(0, 3))).toEqual(want.map((r) => r.slice(0, 3)))
    rahu.forEach((r, i) => {
      const w = want[i] as [string, number, number, number, number]
      expect(Math.abs(num(r[3]) - w[3]), `${r[0]} lo`).toBeLessThanOrEqual(1e-9)
      expect(Math.abs(num(r[4]) - w[4]), `${r[0]} hi`).toBeLessThanOrEqual(1e-9)
    })
    const bk = rahu[0] as [string, number, number, number, number]
    expect(bk[3], 'the BK stretch\'s lo is the bracket\'s value').toBe(st.advAtKsPlus1)
    // independent of the bracket rule: a 1-s scan of the BK stretch
    const advAt = (k: number): number => karakaAdvancement('Ra', siderealPosition(jdAt(g.U0, k), 'Ra', s, geo).lon)
    let min = Infinity
    let max = -Infinity
    for (let k = bk[1]; k < bk[2]; k += 1000) {
      min = Math.min(min, advAt(k))
      max = Math.max(max, advAt(k))
    }
    max = Math.max(max, advAt(bk[2] - 1))
    expect({ min, max }).toEqual(x['scanOneSecondBK'])
    expect(Math.abs(bk[3] - min)).toBeLessThanOrEqual(1e-9)
    expect(Math.abs(bk[4] - max)).toBeLessThanOrEqual(1e-9)
    // the rule this vector tests: with the FLG_TOPOCTR speed the lower end lies 0.109″ above the scan's minimum
    const kt = bracketsOf(samples, (k) => siderealPosition(jdAt(g.U0, k), 'Ra', s, geo).speedLon > 0)
    const topoLo = Math.min(...[bk[1], bk[2] - 1, ...kt.flatMap((c) => [c, c + 1])].map(advAt))
    expect(topoLo).toBe(x['topocentricSpeedLo'])
    expect((topoLo - min) * 3600).toBeGreaterThan(0.1)
    expect(dualFailures(g, geo, s)).toEqual([])
    expect(utKeyFailures(g, computeChart(input, s), s)).toEqual([])
  })

  it('JA4-D-03: the day\'s first change is JA1-D-03\'s event, on the window\'s grid', () => {
    const v = irjaVector('JA4-D-03', tested)
    const run = (v.expected['runs'] as (DayRun & { firstChangeIsJa1: { vector: string; atMs: number } })[])[0]
    if (run === undefined) throw new Error('no run')
    const ja1 = inputOf(irjaVector(run.firstChangeIsJa1.vector, tested))
    const t0 = computeChart(ja1, DEFAULTS, { sensitivity: false }).time.jdUt
    const U0 = v.expected['U0'] as number
    const first = run.changes[0]?.[0] as number
    // the same change seen on both grids: at most 1 ms apart
    expect(Math.abs(jdAt(U0, first) - jdAt(t0, run.firstChangeIsJa1.atMs)) * 86_400_000).toBeLessThanOrEqual(1)
  })

})

/** Seeded unknown-time days: |lat| ≤ 66°, 1900–2100, a fixed offset of round(lon/15) h. */
function seededDays(n: number, seed: number): ChartInput[] {
  const r = prng(seed)
  return Array.from({ length: n }, (_, i) => {
    const lon = -180 + 360 * r()
    const jd = 2415020.5 + 73049 * r()
    const date = new Date((jd - 2440587.5) * 86_400_000)
    return {
      name: `ja4-${seed}-${i}`,
      dateTime: { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: 12, minute: 0, second: 0 },
      place: { name: `p${i}`, lat: -66 + 132 * r(), lon, elevation: 0, tz: 'UTC' },
      timeMode: 'fixedOffset' as const,
      fixedOffsetMinutes: 60 * Math.round(lon / 15),
      timeKnown: false,
    }
  })
}

describe('JA4: consistency with the unknown-time keys on seeded days (IR-JA §5.2, §10 item 3)', () => {
  const days = seededDays(50, 1211)
  it.each(days.map((d, i) => [d.name, d, i] as const))('%s', (_name, input, i) => {
    const s = i % 2 === 1 ? mergeCalcSettings({ core: { nodes: { type: 'true' } } }) : DEFAULTS
    const d = karakaDay({ input, settings: s })
    const g = karakaDayOver(d.window.start, d.window.end, geoOfPlace(input.place), s)
    const chart = computeChart(input, s)
    expect(chart.unknownTime?.window).toEqual(d.window)
    expect(utKeyFailures(g, chart, s)).toEqual([])
    if (i < 10) {
      expect(dualFailures(g, geoOfPlace(input.place), s)).toEqual([])
      const sa = mergeCalcSettings({ jaimini: { karaka: { tiePrecision: 'arcsecond' } } }, s)
      const ga = karakaDayOver(d.window.start, d.window.end, geoOfPlace(input.place), sa)
      expect(utKeyFailures(ga, computeChart(input, sa), sa)).toEqual([])
      expect(dualFailures(ga, geoOfPlace(input.place), sa)).toEqual([])
    }
  })
})

describe('JA4: refusals, edge days and cancellation (IR-JA §5.1, §5.4)', () => {
  const chennai = placeOf('Chennai')
  const day = (place: ChartInput['place'], y: number, m: number, d: number): ChartInput => ({
    name: 'x',
    dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
    place,
    timeMode: 'zone',
    timeKnown: false,
  })
  const thrown = (f: () => unknown): unknown => {
    try {
      f()
    } catch (e) {
      return e
    }
    throw new Error('no error')
  }

  it('a known birth time is refused, an iṣṭakāla with timeKnown true included', () => {
    const known = { ...day(chennai, 1987, 8, 23), timeKnown: true }
    const message = new TimeError('INVALID_INPUT', 'karakaDay needs an unknown birth time')
    expect(() => karakaDay({ input: known, settings: DEFAULTS })).toThrow(message)
    const { timeKnown: _t, ...absent } = known
    expect(() => karakaDay({ input: absent, settings: DEFAULTS })).toThrow(message)
    const ik: ChartInput = { ...known, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1987, month: 8, day: 23 }, ghati: 10, vighati: 0 } }
    expect(() => karakaDay({ input: ik, settings: DEFAULTS })).toThrow(message)
  })

  it('an iṣṭakāla with timeKnown false and a skipped date raise computeChart\'s own errors (IK-7 step 6; UT-3)', () => {
    const ik: ChartInput = { ...day(chennai, 1987, 8, 23), timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1987, month: 8, day: 23 }, ghati: 10, vighati: 0 } }
    const apia = day({ name: 'Apia', lat: -13.83333, lon: -171.76667, elevation: 0, tz: 'Pacific/Apia' }, 2011, 12, 30)
    for (const input of [ik, apia]) {
      const want = thrown(() => computeChart(input, DEFAULTS))
      expect(want).toBeInstanceOf(TimeError)
      expect(thrown(() => karakaDay({ input, settings: DEFAULTS }))).toEqual(want)
    }
    expect((thrown(() => karakaDay({ input: apia, settings: DEFAULTS })) as Error).message).toBe('The date 2011-12-30 did not occur at this place: the clocks skipped it')
    expect((thrown(() => karakaDay({ input: ik, settings: DEFAULTS })) as Error).message).toBe(
      'an iṣṭakāla is a known birth time (timeKnown: false cannot be used with timeMode "ishtakala")',
    )
  })

  it.each([
    ['2024-03-10 (23 h)', 2024, 3, 10, 23],
    ['2024-11-03 (25 h)', 2024, 11, 3, 25],
  ] as const)('America/New_York %s: the window of UT-3, of its own length, on the UT grid', (_l, y, m, d, hours) => {
    const ny = { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 10, tz: 'America/New_York' }
    const input = day(ny, y, m, d)
    const r = karakaDay({ input, settings: DEFAULTS })
    const chart = computeChart(input, DEFAULTS)
    expect(r.window).toEqual(chart.unknownTime?.window)
    const g = karakaDayOver(r.window.start, r.window.end, geoOfPlace(ny), DEFAULTS)
    expect(Math.abs(g.n - hours * 3_600_000)).toBeLessThanOrEqual(2)
    expect(dualFailures(g, geoOfPlace(ny), DEFAULTS)).toEqual([])
    expect(utKeyFailures(g, chart, DEFAULTS)).toEqual([])
  })

  it('a polar-night date at Tromsø under the sunrise anchor is computed: the window is clock-based (UT-3, UT-4)', () => {
    const tromso = { name: 'Tromsø', lat: 69.6489, lon: 18.95508, elevation: null, tz: 'Europe/Oslo' }
    const input = day(tromso, 1995, 12, 21)
    const s = settingsOf({ 'core.time.unknownAnchor': 'sunrise' })
    const r = karakaDay({ input, settings: s })
    const chart = computeChart(input, s)
    expect(chart.unknownTime?.fallback).toBe('noSunrise')
    expect(r.window).toEqual(chart.unknownTime?.window)
    const g = karakaDayOver(r.window.start, r.window.end, geoOfPlace(tromso), s)
    expect(dualFailures(g, geoOfPlace(tromso), s)).toEqual([])
    expect(utKeyFailures(g, chart, s)).toEqual([])
  })

  it('a cancelled signal aborts with its message', () => {
    expect(() => karakaDay({ input: day(chennai, 1987, 8, 23), settings: DEFAULTS }, { signal: { aborted: true } })).toThrow(
      new TransitError('CANCELLED', 'The kāraka day was cancelled'),
    )
  })

  it('every JA4 vector was read', () => {
    expect(irjaIds('JA4-').filter((id) => !tested.has(id))).toEqual([])
  })
})
