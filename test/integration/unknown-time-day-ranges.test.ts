/**
 * The unknown-time keys and lists added in Port-C (INT, 2026-12-13; docs/spec/unknown-time.md):
 * - UT-5 `moonPadas` and UT-5.1 `varas` (the vāra's day ranges, turning at the sunrise), which the Sandhi day ladder's
 *   pāda row and DAY group read (IN-sandhi §10 request);
 * - UT-7.2 `vargas.<K>.<P>.signLord` (the lord of the K sign, apart from the sign; the VA2 contributions' Lord column,
 *   the S9-VA-fix3 request, W8);
 * - UT-7.2 test (c)'s combustion points (IR-SU Request 16): `dignity.combustion.<P>` listed where P's combust flag
 *   changes and returns inside one sample step, and test (d)'s yuddha keys where that flag is read (`excludeCombust`).
 * The vectors are the spec's (pyswisseph 2.10.03, Lahiri, worked by hand; E15-V22 from timeanddate.com). Each list is
 * also checked against known-time charts of the same day: an entry's value is the chart's at its span's start and
 * middle, a `signLord` key is listed where a 97-point sweep of the day sees the lord move, and a combust flag key
 * where the flag at the span's middle differs from every sample's.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, UnknownTimeAlternative, UnknownTimeResult } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { computeChart } from '@engine/index'
import { bodyPositions, combustion } from '@engine/ephemeris'
import { placeGeo } from '@engine/math'
import { utcMsToJd } from '@engine/time/civil'
import { combustFlagCuts, combustPoints, windowFacts } from '@engine/unknownTime'
import { createMockApi } from '../../src/renderer/src/mock/mockApi'
import { knownChartAt, msDiff, randomCases, S, unknownInput, vector } from '../unknown-time/helpers'

const CHENNAI = { lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata' }
const chartOf = (input: ChartInput, s: CalcSettings = S()): ChartResult => computeChart(input, s, { sensitivity: false })
const unknownOf = (c: ChartResult): UnknownTimeResult => {
  if (c.unknownTime === undefined) throw new Error('no unknownTime')
  return c.unknownTime
}

/** The list tiles the window bit for bit: the first start U0, each end the next start, the last end U1. */
function expectTiles<T>(list: readonly UnknownTimeAlternative<T>[], u: UnknownTimeResult, label: string): void {
  expect(list.length, label).toBeGreaterThan(0)
  expect(list[0]?.start, label).toBe(u.window.start)
  expect(list[list.length - 1]?.end, label).toBe(u.window.end)
  for (let j = 1; j < list.length; j++) expect(list[j]?.start, `${label} ${j}`).toBe(list[j - 1]?.end)
  for (const a of list) expect(a.start, label).toBeLessThan(a.end)
}

/** Each entry's value is the known-time chart's at its span's start and middle. */
function expectChartValues<T>(input: ChartInput, s: CalcSettings, list: readonly UnknownTimeAlternative<T>[], read: (c: ChartResult) => T, label: string): void {
  for (const a of list) {
    for (const t of [a.start, (a.start + a.end) / 2]) expect(read(knownChartAt(input, s, t)), `${label} at ${t}`).toBe(a.value)
  }
}

const vara = (c: ChartResult): number | null => c.panchanga.vara?.index ?? null
const pada = (c: ChartResult): number => c.bodies.Mo.nakshatra.padaIndex

describe('UT-5.1 varas: the vāra of each Vedic day the window touches, from its sunrise', () => {
  it('Chennai 1980-03-16: Saturday until the 06:19:15 IST sunrise, then Sunday; panchanga.vara listed', () => {
    const s = S()
    const input = unknownInput(CHENNAI, '1980-03-16')
    const c = chartOf(input, s)
    const u = unknownOf(c)
    expect(u.varas.map((a) => a.value)).toEqual([6, 0])
    expect(msDiff(u.varas[1]?.start ?? NaN, '1980-03-16T00:49:15Z', s)).toBeLessThan(1000)
    expectTiles(u.varas, u, 'varas')
    expect(c.indeterminate).toContain('panchanga.vara')
    expectChartValues(input, s, u.varas, vara, 'vara')
  })

  it('E15-V22 Tromsø 2026-11-28 (upperLimbRefracted): Friday until its Vedic day ends 1 d after its sunrise, then no vāra', () => {
    const v = vector('E15-V22')
    const s = S(v.input.settings as Parameters<typeof S>[0])
    const { place, date } = v.input
    if (place === undefined || date === undefined) throw new Error('E15-V22 has no place or date')
    const input = unknownInput(place, date)
    const c = chartOf(input, s)
    const u = unknownOf(c)
    expect(u.varas.map((a) => a.value)).toEqual([5, null])
    const change = (v.expected['dayChange'] as { utc: string }).utc
    expect(msDiff(u.varas[1]?.start ?? NaN, change, s)).toBeLessThan(300_000) // TAD's whole minutes, upper limb
    expectTiles(u.varas, u, 'varas')
    expectChartValues(input, s, u.varas, vara, 'vara')
  })
})

describe('UT-5 moonPadas, UT-5.1 varas: properties over random unknown-time charts', () => {
  const s = S()
  const cases = randomCases(10, 513, s)
  it.each(cases.map((c, i) => [i, c.input] as const))('case %i', (_i, input) => {
    let c: ChartResult
    try {
      c = chartOf(input, s)
    } catch (e) {
      // UT-3 and UT-4.1 refusals (a skipped date; a window left before its noon)
      if (e instanceof Error && /(clocks skipped it|no working moment for an unknown birth time)$/.test(e.message)) return
      throw e
    }
    const u = unknownOf(c)
    expectTiles(u.moonPadas, u, 'moonPadas')
    expectTiles(u.varas, u, 'varas')
    // UT-5 counts: 7 pādas on an ordinary day (a window of at most 26 h), 11 on a repeated date
    expect(u.moonPadas.length).toBeLessThanOrEqual(u.window.end - u.window.start > 26 / 24 ? 11 : 7)
    for (let j = 1; j < u.moonPadas.length; j++) expect(u.moonPadas[j]?.value).toBe(((u.moonPadas[j - 1]?.value ?? 0) + 1) % 108)
    // the pādas refine the nakṣatras: merging the runs of one nakṣatra gives moonNakshatras bit for bit
    const merged: UnknownTimeAlternative<number>[] = []
    for (const a of u.moonPadas) {
      const n = Math.floor(a.value / 4)
      const last = merged[merged.length - 1]
      if (last !== undefined && last.value === n) last.end = a.end
      else merged.push({ value: n, start: a.start, end: a.end })
    }
    expect(merged).toEqual(u.moonNakshatras)
    expect((c.indeterminate ?? []).includes('panchanga.vara')).toBe(u.varas.length > 1)
    expectChartValues(input, s, u.moonPadas, pada, 'pada')
    expectChartValues(input, s, u.varas, vara, 'vara')
  })
})

describe('UT-7.2 vargas.<K>.<P>.signLord: the lord of the K sign, apart from the sign', () => {
  /** The signLord keys whose lord moves over a 97-point sweep of the day (96 steps and U1 − 1e-9 d). */
  function movedLords(input: ChartInput, c: ChartResult, s: CalcSettings): string[] {
    const u = unknownOf(c)
    const ts = Array.from({ length: 96 }, (_, j) => u.window.start + (j * (u.window.end - u.window.start)) / 96)
    ts.push(u.window.end - 1e-9)
    const lords = new Map<string, Set<string>>()
    for (const t of ts) {
      const k = knownChartAt(input, s, t)
      for (const [K, ch] of Object.entries(k.vargas.charts)) {
        for (const P of PLANET_IDS) {
          const sign = ch?.positions[P]?.sign
          if (sign === undefined) continue
          const key = `vargas.${K}.${P}.signLord`
          const set = lords.get(key) ?? new Set<string>()
          set.add(SIGN_LORD[sign] as string)
          lords.set(key, set)
        }
      }
    }
    return [...lords].filter(([, v]) => v.size > 1).map(([k]) => k).sort()
  }
  const listed = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => k.endsWith('.signLord')).sort()

  it('Chennai 1980-03-14: the Moon Cp → Aq, both Saturn’s: vargas.D1.Mo listed, its signLord not', () => {
    const s = S()
    const input = unknownInput(CHENNAI, '1980-03-14')
    const c = chartOf(input, s)
    expect(c.indeterminate).toContain('vargas.D1.Mo')
    expect(c.indeterminate).not.toContain('vargas.D1.Mo.signLord')
    expect(unknownOf(c).moonSigns.map((a) => a.value)).toEqual([9, 10])
    expect(listed(c)).toEqual(movedLords(input, c, s))
  })

  it('Chennai 1980-05-17: the Sun’s navāṃśa Cp → Aq at Ta 3°20′: vargas.D9.Su.sign listed, its signLord not', () => {
    const s = S()
    const input = unknownInput(CHENNAI, '1980-05-17')
    const c = chartOf(input, s)
    expect(c.indeterminate).toContain('vargas.D9.Su.sign')
    expect(c.indeterminate).not.toContain('vargas.D9.Su.signLord')
    expect(listed(c)).toEqual(movedLords(input, c, s))
  })

  it('Chennai 1980-03-16: the Moon Aq → Pi, Saturn’s sign to Jupiter’s: vargas.D1.Mo.signLord listed', () => {
    const s = S()
    const input = unknownInput(CHENNAI, '1980-03-16')
    const c = chartOf(input, s)
    expect(c.indeterminate).toContain('vargas.D1.Mo.signLord')
    expect(unknownOf(c).moonSigns.map((a) => a.value)).toEqual([10, 11])
    expect(listed(c)).toEqual(movedLords(input, c, s))
  })
})

describe('UT-7.2 test (c): the combustion points, a combust flag that changes and returns inside one sample step', () => {
  const DELHI = { lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
  const jdOf = (iso: string, s: CalcSettings): number => utcMsToJd(Date.parse(iso), s.core.time.jdConversion).jdUt
  /**
   * The spec's three New Delhi days (IR-SU Request 16; pyswisseph 2.10.03, worked by hand): the span, in UTC, inside
   * one hourly sample step where P's flag differs from every sample's, and the tolerance of the cuts against it (the
   * Moon's 500 ms: the engine's ΔT for 2026 is Swiss Ephemeris 2.10.04's, about 0.4 s off; the 2399 days within 1 ms).
   * Under the default orbs P's flag holds all day; `dignity` is then listed on the Moon's day for other reasons only.
   */
  const DAYS = [
    { p: 'Mo', date: '2026-12-09', orb: 0.1, rule: 'A', span: ['2026-12-09T00:38:42.9Z', '2026-12-09T01:05:00.1Z'], tolMs: 500, dignityByDefault: true },
    { p: 'Ve', date: '2399-04-29', orb: 0.03, rule: 'A', span: ['2399-04-29T05:32:10.786Z', '2399-04-29T06:25:59.265Z'], tolMs: 10, dignityByDefault: false },
    { p: 'Me', date: '2399-11-18', orb: 22.738147, rule: 'B', span: ['2399-11-18T12:34:48.937Z', '2399-11-18T13:03:17.002Z'], tolMs: 10, dignityByDefault: false },
  ] as const

  it.each(DAYS)('$p $date, orbs {$orb, $orb} (rule $rule): dignity.combustion.$p and dignity listed', ({ p, date, orb, span, tolMs, dignityByDefault }) => {
    const s = S({ core: { combustion: { orbs: { [p]: { direct: orb, retrograde: orb } } } } })
    const input = unknownInput(DELHI, date)
    const c = chartOf(input, s)
    const u = unknownOf(c)
    expect(c.indeterminate).toContain(`dignity.combustion.${p}`)
    expect(c.indeterminate).toContain('dignity')
    const working = c.dignity.combustion[p].combust
    const chartFlag = (t: number): boolean => knownChartAt(input, s, t).dignity.combustion[p].combust
    // the samples t_0 … t_24 (t_24 read just before U1) all read the working chart's flag
    const samples = Array.from({ length: 24 }, (_, j) => u.window.start + (j * (u.window.end - u.window.start)) / 24)
    samples.push(u.window.end - 1e-9)
    expect(samples.map(chartFlag)).toEqual(samples.map(() => working))
    // the span the samples miss: the other flag in its middle
    const [a, b] = span.map((x) => jdOf(x, s)) as [number, number]
    expect(chartFlag((a + b) / 2)).toBe(!working)
    // yogas §4.1's combust cuts for P: the span's two ends, each a change of the engine's own flag 0.01 s either side
    const geo = placeGeo(input.place)
    const flag = (t: number): boolean => combustion(t, geo, bodyPositions(t, geo, s), s, [])[p].combust
    const cuts = combustFlagCuts(windowFacts(s, geo, u.civilDate, u.window.start, u.window.end), [p]).sort((x, y) => x - y)
    expect(cuts.length).toBe(2)
    const side = 0.01 / 86_400
    cuts.forEach((t, k) => {
      expect(msDiff(t, span[k] as string, s), `cut ${k}`).toBeLessThanOrEqual(tolMs)
      expect([flag(t - side), flag(t + side)], `cut ${k}`).toEqual(k === 0 ? [working, !working] : [!working, working])
    })
    // the default orbs: the flag holds all day, so its key is not listed
    const d = chartOf(input, S())
    expect(d.indeterminate).not.toContain(`dignity.combustion.${p}`)
    expect((d.indeterminate ?? []).includes('dignity')).toBe(dignityByDefault)
  })

  it('Chennai 1987-08-23, Venus’s orbs {0.0005, 0.0005}: under excludeCombust the Mars–Venus exclusion changes inside one step, so both yuddha keys are listed', () => {
    const at = (iso: string, s: CalcSettings, input: ChartInput): string => {
      const k = knownChartAt(input, s, jdOf(iso, s))
      return JSON.stringify([k.dignity.yuddha.map((w) => [w.a, w.b, w.winner, w.rule]), k.dignity.yuddhaExcluded.map((e) => [e.a, e.b, e.reason, e.combustA, e.combustB])])
    }
    for (const excludeCombust of [true, false]) {
      const s = S({ core: { combustion: { orbs: { Ve: { direct: 0.0005, retrograde: 0.0005 } } }, grahaYuddha: { excludeCombust } } })
      const input = unknownInput(CHENNAI, '1987-08-23')
      const c = chartOf(input, s)
      const keys = (c.indeterminate ?? []).filter((k) => /^dignity\.(combustion|yuddha)\.(Ma|Ve)$/.test(k)).sort()
      expect(keys, `excludeCombust ${excludeCombust}`).toEqual(excludeCombust ? ['dignity.combustion.Ve', 'dignity.yuddha.Ma', 'dignity.yuddha.Ve'] : ['dignity.combustion.Ve'])
      // 11:00 and 12:00 IST (samples), and Venus's superior conjunction at 11:54:36.910 IST, inside its combust span
      const records = ['1987-08-23T05:30:00Z', '1987-08-23T06:24:36.910Z', '1987-08-23T06:30:00Z'].map((iso) => at(iso, s, input))
      const ex = (combustB: boolean): string => JSON.stringify([[], [['Ma', 'Ve', 'combust', true, combustB]]])
      const war = JSON.stringify([[['Ma', 'Ve', 'Ve', 'northernLatitude']], []])
      expect(records, `excludeCombust ${excludeCombust}`).toEqual(excludeCombust ? [ex(false), ex(true), ex(false)] : [war, war, war])
    }
  })

  /**
   * A station as a combustion point (Port-C hub review 2; pyswisseph 2.10.03, worked by hand: the station is the zero
   * of Mercury's sidereal speed, the orb the direct one while the speed is ≥ 0). The station's two readings replace
   * the orb key, which listed `dignity.combustion.<P>` wherever the orb turns.
   */
  const meKeys = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => /^(dignity\.combustion|avasthas\.deeptadi)\.Me\b/.test(k)).sort()
  const knownAt = (input: ChartInput, s: CalcSettings, iso: string): ChartResult => knownChartAt(input, s, jdOf(iso, s))

  it('Chennai 2024-04-25, the default orbs: Mercury’s direct station turns its orb (12° → 14°), not its flag: the orb key alone, no flag or Dīptādi key', () => {
    const s = S()
    const input = unknownInput(CHENNAI, '2024-04-25')
    const c = chartOf(input, s)
    const stations = unknownOf(c).arcs.Me.stations
    expect(stations.length).toBe(1)
    // the station at 18:24:52.824 IST, |e| 19.8233° there (19.0520° at 00:00 IST, 20.0475° at 24:00)
    expect(msDiff(stations[0] as number, '2024-04-25T12:54:52.824Z', s)).toBeLessThanOrEqual(1000)
    expect(meKeys(c)).toEqual(['dignity.combustion.Me.orb'])
    // a minute either side of the station: the orb turns, Mercury is not combust on either side
    const sides = ['2024-04-25T12:53:52Z', '2024-04-25T12:55:53Z'].map((iso) => knownAt(input, s, iso).dignity.combustion.Me)
    expect(sides.map((x) => [x.combust, x.orbDeg])).toEqual([
      [false, 12],
      [false, 14],
    ])
  })

  it('New Delhi 2024-04-02, Mercury’s orbs {14.57, 12}: combust only from 03:17:54.907 IST to its station at 03:43:42.162, which no sample sees: dignity.combustion.Me listed; under {14, 12} not', () => {
    for (const direct of [14.57, 14]) {
      const s = S({ core: { combustion: { orbs: { Me: { direct, retrograde: 12 } } } } })
      const input = unknownInput(DELHI, '2024-04-02')
      const c = chartOf(input, s)
      const u = unknownOf(c)
      expect(u.arcs.Me.stations.length, String(direct)).toBe(1)
      expect(msDiff(u.arcs.Me.stations[0] as number, '2024-04-01T22:13:42.162Z', s), String(direct)).toBeLessThanOrEqual(1000)
      expect(meKeys(c).filter((k) => k.startsWith('dignity.')), String(direct)).toEqual(direct === 14.57 ? ['dignity.combustion.Me', 'dignity.combustion.Me.orb'] : ['dignity.combustion.Me.orb'])
      const flag = (t: number): boolean => knownChartAt(input, s, t).dignity.combustion.Me.combust
      const samples = Array.from({ length: 24 }, (_, j) => u.window.start + (j * (u.window.end - u.window.start)) / 24)
      samples.push(u.window.end - 1e-9)
      expect(samples.map(flag), String(direct)).toEqual(samples.map(() => false))
      // inside the span (03:30 IST) and a second either side of its start (|e| crosses 14.57 at 03:17:54.907 IST)
      const at = (iso: string): boolean => flag(jdOf(iso, s))
      expect(['2024-04-01T21:47:53.9Z', '2024-04-01T21:47:55.9Z', '2024-04-01T22:00:00Z', '2024-04-01T22:14:42Z'].map(at), String(direct)).toEqual(
        direct === 14.57 ? [false, true, true, false] : [false, false, false, false],
      )
    }
  })

  it('New Delhi 2024-04-02, maxSeparationDeg 21: four wars with one outcome all day, so no yuddha key though Mercury’s orb key is listed (test (d) reads no orb)', () => {
    const s = S({ core: { grahaYuddha: { maxSeparationDeg: 21 } } })
    const input = unknownInput(DELHI, '2024-04-02')
    const c = chartOf(input, s)
    expect(c.indeterminate).toContain('dignity.combustion.Me.orb')
    expect((c.indeterminate ?? []).filter((k) => k.startsWith('dignity.yuddha'))).toEqual([])
    // Ma–Ve, Ma–Sa, Me–Ju and Ve–Sa inside the orb, the first-named graha northern by at least 0.19° at every sample
    const wars = (k: ChartResult): string[][] => k.dignity.yuddha.map((w) => [w.a, w.b, w.winner, w.rule])
    const want = [
      ['Ma', 'Ve', 'Ma', 'northernLatitude'],
      ['Ma', 'Sa', 'Ma', 'northernLatitude'],
      ['Me', 'Ju', 'Me', 'northernLatitude'],
      ['Ve', 'Sa', 'Ve', 'northernLatitude'],
    ]
    expect(wars(c)).toEqual(want)
    for (const iso of ['2024-04-01T18:30:00Z', '2024-04-01T22:13:00Z', '2024-04-01T22:15:00Z', '2024-04-02T18:29:00Z']) expect(wars(knownAt(input, s, iso)), iso).toEqual(want)
  })

  it('New Delhi 2023-10-26, topocentric settings (SCOPE C68): rule B reads Venus’s r on the six sub-steps and finds its two zeros in 05:00–06:00 IST, which the samples miss', () => {
    const points = (s: CalcSettings): { t: number; combust: boolean }[] => {
      const input = unknownInput(DELHI, '2023-10-26')
      const u = unknownOf(chartOf(input, s))
      const f = windowFacts(s, placeGeo(input.place), u.civilDate, u.window.start, u.window.end)
      const atSamples = f.samples.map((x) => combustion(x.t, f.geo, x.bodies, s, []))
      const ts = new Set(f.samples.map((x) => x.t))
      return combustPoints(f, 'Ve', atSamples).filter((x) => !ts.has(x.t))
    }
    const topo = S({ core: { positions: { topocentric: true } } })
    const inner = points(topo)
    // the bands of r's sign changes from an independent pyswisseph 2.10.03 scan (0.5 s steps), 1 s wider each side
    const bands = [
      ['2023-10-26T00:06:07.5Z', '2023-10-26T00:06:22.2Z'],
      ['2023-10-26T00:24:46.6Z', '2023-10-26T00:24:57.2Z'],
    ].map(([a, b]) => [jdOf(a as string, topo), jdOf(b as string, topo)] as const)
    expect(inner.length).toBe(2)
    inner.forEach((x, k) => {
      const [a, b] = bands[k] as readonly [number, number]
      expect(x.t, `zero ${k}`).toBeGreaterThan(a)
      expect(x.t, `zero ${k}`).toBeLessThan(b)
      // 46.4° from the Sun: not combust under any orb the settings accept
      expect(x.combust, `zero ${k}`).toBe(false)
    })
    // geocentric settings: r keeps its sign all day, so Venus has no point inside a step
    expect(points(S())).toEqual([])
  })
})

describe('the renderer mock fills moonPadas and varas (IC §7.3)', () => {
  it('tiling lists, the pādas refining its nakṣatras, panchanga.vara listed iff two vāras', async () => {
    const api = createMockApi()
    const settings = S()
    let two = 0
    for (let k = 0; k < 24; k++) {
      const d = new Date(Date.UTC(1990, 0, 1 + 53 * k))
      const input: ChartInput = { ...unknownInput(CHENNAI, d.toISOString().slice(0, 10), 'mock day'), place: { name: 'Chennai', ...CHENNAI, lat: CHENNAI.lat + 3 * (k % 20) } }
      const r = await api.computeChart({ input, settings })
      if (!r.ok) throw new Error(r.error.message)
      const u = unknownOf(r.value)
      expectTiles(u.moonPadas, u, `mock ${k} moonPadas`)
      expectTiles(u.varas, u, `mock ${k} varas`)
      expect([...new Set(u.moonPadas.map((a) => Math.floor(a.value / 4)))], `mock ${k}`).toEqual(u.moonNakshatras.map((a) => a.value))
      expect((r.value.indeterminate ?? []).includes('panchanga.vara'), `mock ${k}`).toBe(u.varas.length > 1)
      if (u.varas.length > 1) two++
    }
    expect(two).toBeGreaterThan(0)
  })
})
