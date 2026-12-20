/**
 * Transit ledger and Saturn cycle properties (docs/spec/transits.md §3, §4, §7): INV-042 (chain, motion, parity,
 * monotonic segments), INV-059 (every emitted instant is a predicate boundary to 1 ms), INV-T1–T5, INV-T9; window,
 * ordering and `bodies` rules; errors, cancellation and warnings (§1.3–§1.5). Expected values here are the spec's own
 * predicates evaluated with the ephemeris at the reported instants, never a stored engine output.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, GeoPosition, PlanetId, SaturnZone, TransitCrossing, TransitLedger } from '@shared/types'
import { bodyPositions, ephemerisRange, siderealPosition } from '@engine/ephemeris'
import { computeChart } from '@engine/chart'
import { mod, norm } from '@engine/math'
import {
  arcClass,
  compareTransitEvents,
  gochara,
  natalRefOf,
  ONE_MS_DAYS,
  sadeSatiDegreeWindow,
  SATURN_SEARCH_MARGIN_DAYS,
  saturnCycle,
  TransitError,
  transitLedger,
  transitLedgerForChart,
} from '@engine/transits'
import { CALC_SETTINGS_SCHEMA, schemaAt } from '@shared/settings'
import { ITEMS as TRANSITS_META } from '../../src/renderer/src/model/settingsMeta/transits'
import { ALL, ANY_CHART, eventLabel, initEphe, iso, jdOfUtc, nakOf, settingsOf, signOf } from './helpers'

beforeAll(initEphe)

const DEFAULTS = settingsOf({})
const TRUE_NODES = settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
const TOPO = settingsOf({ 'core.positions.topocentric': true })
const GEO: GeoPosition = { lat: ANY_CHART.place.lat, lon: ANY_CHART.place.lon, elevation: ANY_CHART.place.elevation ?? 0 }

const lonAt = (t: number, b: PlanetId, s: CalcSettings): number => siderealPosition(t, b, s, GEO).lon
const speedAt = (t: number, b: PlanetId, s: CalcSettings): number => siderealPosition(t, b, s, GEO).speedLon
/** The settings with `core.positions.topocentric` off: the frame of the motion predicate (transits §2). */
const geocentricOf = (s: CalcSettings): CalcSettings => ({ ...s, core: { ...s.core, positions: { ...s.core.positions, topocentric: false } } })
/** transits §2 motion predicate: the geocentric sidereal speed < 0, whatever `core.positions.topocentric` says. */
const motionRetro = (t: number, b: PlanetId, s: CalcSettings): boolean => siderealPosition(t, b, geocentricOf(s), null).speedLon < 0
const classAt = (kind: 'sign' | 'nakshatra', t: number, b: PlanetId, s: CalcSettings): number =>
  kind === 'sign' ? signOf(lonAt(t, b, s)) : nakOf(lonAt(t, b, s))

/** transits §3.2 grid step: Moon ½ day, true Rāhu and Ketu ¼ day, the rest 1 day (restated from the spec). */
function gridStep(b: PlanetId, s: CalcSettings): number {
  if (b === 'Mo') return 0.5
  if ((b === 'Ra' || b === 'Ke') && s.core.nodes.type === 'true') return 0.25
  return 1
}

/**
 * The grid interval (a, b] of G = {lo, hi} ∪ {t0 + k·h} ∪ {t0, t1} that holds e, for an event of the window
 * [t0, t1) (the ledger scan and the wider Saturn scan share these points inside the window; transits §3.2, §4.1).
 */
function gridBracket(e: number, t0: number, t1: number, h: number): [number, number] {
  let k = Math.floor((e - t0) / h)
  while (t0 + k * h >= e) k -= 1
  while (t0 + (k + 1) * h < e) k += 1
  return [Math.max(t0 + k * h, t0), Math.min(t0 + (k + 1) * h, t1)]
}

/** transits §3.5 reference bisection, restated: the first instant with pred = pred(b), to 1 ms. */
function bisect(a: number, b: number, pred: (t: number) => boolean): number {
  const pa = pred(a)
  let lo = a
  let hi = b
  while (hi - lo > ONE_MS_DAYS) {
    const m = (lo + hi) / 2
    if (pred(m) === pa) lo = m
    else hi = m
  }
  return hi
}

/** transits §3.1 "slow below" (°/day), restated: crossing brackets of geocentric Ma–Sa slower than this are bisected (§3.5). */
const SLOW_BELOW: Partial<Record<PlanetId, number>> = { Ma: 0.4, Me: 0.4, Ve: 0.4, Ju: 0.04, Sa: 0.04 }

/** 10 s: beyond the speed-noise band around a station (≤ 1.5 s measured for Saturn, the slowest reversal). */
const STATION_CLEAR_DAYS = 10 / 86_400

const ledgers = new Map<string, TransitLedger>()
function ledger(key: string, s: CalcSettings, start: string, end: string, bodies?: PlanetId[]): TransitLedger {
  const k = `${key}|${start}|${end}|${bodies?.join(',') ?? 'all'}`
  let L = ledgers.get(k)
  if (L === undefined) {
    L = transitLedger(ANY_CHART, s, jdOfUtc(start), jdOfUtc(end), bodies)
    ledgers.set(k, L)
  }
  return L
}

/** Windows the invariants run on: all nine grahas over two years, a true-node year, a topocentric year. */
const CASES: { name: string; s: CalcSettings; start: string; end: string }[] = [
  { name: 'defaults 2024–2026', s: DEFAULTS, start: '2024-03-01T00:00:00Z', end: '2026-03-01T00:00:00Z' },
  { name: 'true nodes 2025', s: TRUE_NODES, start: '2025-01-01T00:00:00Z', end: '2026-01-01T00:00:00Z' },
  { name: 'topocentric 2031', s: TOPO, start: '2031-01-01T00:00:00Z', end: '2032-01-01T00:00:00Z' },
]

describe.each(CASES)('ledger invariants: $name', ({ name, s, start, end }) => {
  const L = (): TransitLedger => ledger(name, s, start, end)

  it('window membership, order and basis (transits §1.2, §3.6)', () => {
    const l = L()
    expect(l.bodies).toEqual(ALL)
    expect(l.initial.map((x) => x.body)).toEqual(ALL)
    for (const e of l.events) {
      expect(e.jdUt > l.start && e.jdUt < l.end, eventLabel(e)).toBe(true)
    }
    const sorted = [...l.events].sort(compareTransitEvents)
    expect(l.events).toEqual(sorted)
    expect(l.basis).toEqual({
      ayanamsa: s.core.ayanamsa.mode,
      nodes: s.core.nodes.type,
      nodesAlwaysRetrograde: s.core.nodes.alwaysRetrograde,
      topocentric: s.core.positions.topocentric,
    })
  })

  it('INV-059: every emitted instant is the boundary of its predicate to 1 ms', () => {
    const l = L()
    for (const e of l.events) {
      const before = e.jdUt - ONE_MS_DAYS
      if (e.kind === 'station') {
        const retro = (t: number): boolean => motionRetro(t, e.body, s)
        expect(retro(e.jdUt), eventLabel(e)).toBe(e.station === 'retrograde')
        expect(e.lon).toBe(lonAt(e.jdUt, e.body, s))
        // §3.5: a station is the reference bisection of `retro` on its grid interval (the speed carries ~3e-8 °/day of
        // noise near zero, so the sign 1 ms before need not be the old one; the evaluated bracket is the contract)
        const [a, b] = gridBracket(e.jdUt, l.start, l.end, gridStep(e.body, s))
        expect(retro(a), `${eventLabel(e)} grid start`).toBe(e.station !== 'retrograde')
        expect(retro(b), `${eventLabel(e)} grid end`).toBe(e.station === 'retrograde')
        expect(iso(bisect(a, b, retro)), eventLabel(e)).toBe(iso(e.jdUt))
        expect(bisect(a, b, retro), eventLabel(e)).toBe(e.jdUt)
        // and a real reversal, not a flip of that noise: the old motion 10 s before, the new one 10 s after. INV-059 states
        // this for Ma–Sa (the predicate is geocentric also under topocentric positions, §2); the true node's short runs
        // allow no fixed clearance
        if (e.body !== 'Ra' && e.body !== 'Ke') {
          expect(retro(e.jdUt - STATION_CLEAR_DAYS), `${eventLabel(e)} − 10 s`).toBe(e.station !== 'retrograde')
          expect(retro(e.jdUt + STATION_CLEAR_DAYS), `${eventLabel(e)} + 10 s`).toBe(e.station === 'retrograde')
        }
      } else {
        expect(classAt(e.kind, e.jdUt, e.body, s), eventLabel(e)).toBe(e.to)
        const slow = s.core.positions.topocentric ? undefined : SLOW_BELOW[e.body]
        const [a, c] = slow === undefined ? [0, 0] : subInterval(e.jdUt, l, e.body, s)
        if (slow !== undefined && Math.min(Math.abs(speedAt(a, e.body, s)), Math.abs(speedAt(c, e.body, s))) < slow) {
          // §3.5 slow bracket: the class may change more than once; the instant is the bisection of the sub-interval
          const ca = classAt(e.kind, a, e.body, s)
          expect(bisect(a, c, (t) => classAt(e.kind, t, e.body, s) === ca), `${eventLabel(e)} (slow bracket)`).toBe(e.jdUt)
        } else expect(classAt(e.kind, before, e.body, s), `${eventLabel(e)} − 1 ms`).toBe(e.from)
      }
    }
  })

  it('INV-042 (a, b): chains from the initial class to the class at the window end; each step ±1 with its motion', () => {
    const l = L()
    for (const b of ALL) {
      for (const [kind, n] of [['sign', 12], ['nakshatra', 27]] as const) {
        const xs = l.events.filter((e): e is TransitCrossing => e.body === b && e.kind === kind)
        const init = l.initial.find((x) => x.body === b)
        let cur = kind === 'sign' ? init?.sign : init?.nakshatra
        for (const e of xs) {
          expect(e.from, `${b} ${kind} chain at ${eventLabel(e)}`).toBe(cur)
          const step = mod(e.to - e.from, n)
          expect(step === 1 || step === n - 1, eventLabel(e)).toBe(true)
          expect(e.motion).toBe(step === 1 ? 'direct' : 'retrograde')
          expect(e.contrary).toBe(b === 'Ra' || b === 'Ke' ? e.motion === 'direct' : e.motion === 'retrograde')
          cur = e.to
        }
        const last = xs[xs.length - 1]
        if (last === undefined || last.jdUt < l.end - ONE_MS_DAYS) expect(cur, `${b} ${kind} at the end`).toBe(classAt(kind, l.end - ONE_MS_DAYS, b, s))
      }
    }
  })

  it('INV-042 (c): crossing-count parity per boundary equals the net path', () => {
    const l = L()
    for (const b of ALL) {
      for (const [kind, n] of [['sign', 12], ['nakshatra', 27]] as const) {
        const xs = l.events.filter((e): e is TransitCrossing => e.body === b && e.kind === kind)
        const init = l.initial.find((x) => x.body === b)
        const c0 = (kind === 'sign' ? init?.sign : init?.nakshatra) ?? -1
        const U = xs.filter((e) => e.motion === 'direct').length - xs.filter((e) => e.motion === 'retrograde').length
        const crossed = new Map<number, number>()
        const bump = (m: Map<number, number>, k: number): void => {
          m.set(k, (m.get(k) ?? 0) + 1)
        }
        for (const e of xs) bump(crossed, e.motion === 'direct' ? e.to : e.from) // boundary k lies between class k−1 and k
        const path = new Map<number, number>()
        if (U > 0) for (let i = 1; i <= U; i += 1) bump(path, mod(c0 + i, n))
        else for (let i = 0; i < -U; i += 1) bump(path, mod(c0 - i, n))
        for (let k = 0; k < n; k += 1) expect((crossed.get(k) ?? 0) % 2, `${b} ${kind} boundary ${k}`).toBe((path.get(k) ?? 0) % 2)
      }
    }
  })

  it('INV-042 (d), INV-T5: between stations every crossing goes one way; stations alternate', () => {
    const l = L()
    for (const b of ALL) {
      const stations = l.events.filter((e) => e.body === b && e.kind === 'station')
      for (let i = 1; i < stations.length; i += 1) {
        const p = stations[i - 1]
        const q = stations[i]
        if (p?.kind === 'station' && q?.kind === 'station') expect(q.station, `${b} at ${iso(q.jdUt)}`).not.toBe(p.station)
      }
      const nodeFixed = (b === 'Ra' || b === 'Ke') && s.core.nodes.alwaysRetrograde
      if (nodeFixed) {
        expect(stations).toEqual([])
        continue
      }
      // the motion of a crossing is the body's motion at that instant (sidereal speed sign)
      for (const e of l.events) {
        if (e.body !== b || e.kind === 'station') continue
        expect(e.motion === 'retrograde', eventLabel(e)).toBe(speedAt(e.jdUt, b, s) < 0)
      }
      // between consecutive stations every crossing has one motion: the motion the earlier station turns to. INV-T5 states
      // this for geocentric Ma–Sa (and the mean nodes, which never reverse); a true-node crossing made during an unlisted
      // reversal (two speed sign changes inside one grid interval, §3.1), or a topocentric crossing of a boundary inside
      // the parallax wobble next to a station, can have the other motion
      const unlisted = s.core.positions.topocentric || ((b === 'Ra' || b === 'Ke') && s.core.nodes.type === 'true')
      let segStart = l.start
      let segMotion: 'direct' | 'retrograde' | null = null
      for (const st of unlisted ? [] : [...stations, null]) {
        const segEnd = st === null ? l.end : st.jdUt
        const seg = l.events.filter((e): e is TransitCrossing => e.body === b && e.kind !== 'station' && e.jdUt >= segStart && e.jdUt < segEnd)
        const motions = new Set(seg.map((e) => e.motion))
        expect(motions.size, `${b} ${iso(segStart)}…${iso(segEnd)}`).toBeLessThanOrEqual(1)
        if (segMotion !== null && seg.length > 0) expect(seg[0]?.motion, `${b} after ${iso(segStart)}`).toBe(segMotion)
        if (st !== null && st.kind === 'station') {
          segStart = st.jdUt
          segMotion = st.station
        }
      }
      // (d) literally: within each monotonic sub-interval (a grid interval, split at a station inside it) a boundary is
      // crossed at most once, i.e. one crossing per kind
      const h = gridStep(b, s)
      for (const kind of ['sign', 'nakshatra'] as const) {
        const seen = new Set<string>()
        for (const e of l.events) {
          if (e.body !== b || e.kind !== kind) continue
          const [a] = gridBracket(e.jdUt, l.start, l.end, h)
          const split = stations.find((x) => x.jdUt > a && x.jdUt <= a + h)
          const key = `${a}|${split !== undefined && e.jdUt > split.jdUt ? 'after' : 'before'}`
          expect(seen.has(key), `${eventLabel(e)}: second ${kind} crossing in one monotonic sub-interval`).toBe(false)
          seen.add(key)
        }
      }
    }
  })

  it('INV-T4: the initial state is the chart classification at the window start (motion on the predicate of §2)', () => {
    const l = L()
    const bp = bodyPositions(l.start, GEO, s)
    // the chart's R flag of the same bodies under geocentric settings: the §2 motion predicate, with the chart rule for
    // the Sun, the Moon and the nodes (astro-core §7.1, §3.2)
    const motion = bodyPositions(l.start, GEO, geocentricOf(s))
    for (const x of l.initial) {
      const p = bp[x.body]
      expect({ sign: x.sign, nakshatra: x.nakshatra, retrograde: x.retrograde, lon: x.lon }, x.body).toEqual({
        sign: p.sign,
        nakshatra: p.nakshatra.index,
        retrograde: motion[x.body].retrograde,
        lon: p.lon,
      })
      if (!s.core.positions.topocentric) expect(x.retrograde, x.body).toBe(p.retrograde)
    }
  })

  it('INV-T5: the first emitted station of a body turns away from its initial motion', () => {
    const l = L()
    for (const x of l.initial) {
      const first = l.events.find((e) => e.body === x.body && e.kind === 'station')
      if (first?.kind === 'station') expect(first.station === 'retrograde', eventLabel(first)).toBe(!x.retrograde)
    }
  })

  it('INV-T9: Ketu sign events are Rāhu sign events (6 signs on), within 1 ms, same motion and contrary', () => {
    const l = L()
    const ra = l.events.filter((e): e is TransitCrossing => e.body === 'Ra' && e.kind === 'sign')
    const ke = l.events.filter((e): e is TransitCrossing => e.body === 'Ke' && e.kind === 'sign')
    expect(ke.length).toBe(ra.length)
    ra.forEach((r, i) => {
      const k = ke[i] as TransitCrossing
      expect(Math.abs(k.jdUt - r.jdUt)).toBeLessThanOrEqual(ONE_MS_DAYS)
      expect({ from: k.from, to: k.to, motion: k.motion, contrary: k.contrary }).toEqual({
        from: mod(r.from + 6, 12),
        to: mod(r.to + 6, 12),
        motion: r.motion,
        contrary: r.contrary,
      })
    })
    // node stations (true nodes, not always retrograde) are the same instants for both
    const st = (b: PlanetId): number[] => l.events.filter((e) => e.body === b && e.kind === 'station').map((e) => e.jdUt)
    expect(st('Ke')).toEqual(st('Ra'))
  })

  it('INV-T1: Saturn crossings inside the window are the Saturn-cycle raw edges, bit for bit', () => {
    const l = L()
    const satSign = new Set(l.events.filter((e) => e.body === 'Sa' && e.kind === 'sign').map((e) => e.jdUt))
    const zones: SaturnZone[] = [l.saturn.sadeSati, l.saturn.ashtama, l.saturn.kantaka, l.saturn.dhaiya]
    for (const z of zones) {
      for (const r of z.raw) {
        for (const t of [r.start, r.end]) if (t > l.start && t < l.end) expect(satSign.has(t), iso(t)).toBe(true)
      }
    }
    // the standalone Saturn cycle with the chart's natal facts is the ledger's
    const natal = computeChart(ANY_CHART, s, { sensitivity: false })
    expect(saturnCycle(natalRefOf(natal), l.start, l.end, s, { geo: GEO })).toEqual(l.saturn)
  })
})

// ---------------------------------------------------------------------------------------------------
// Loops, nodes, bodies filter
// ---------------------------------------------------------------------------------------------------

describe('ledger rules', () => {
  it('a retrograde loop gives three crossings of one boundary; a window that cuts it gives two (INV-042 fixtures)', () => {
    const full = ledger('loop', DEFAULTS, '2026-06-20T00:00:00Z', '2026-08-10T00:00:00Z', ['Me'])
    const cut = ledger('loop', DEFAULTS, '2026-07-01T00:00:00Z', '2026-08-10T00:00:00Z', ['Me'])
    const signs = (l: TransitLedger): TransitCrossing[] => l.events.filter((e): e is TransitCrossing => e.kind === 'sign')
    expect(signs(full).map((e) => [e.from, e.to, e.contrary])).toEqual([
      [2, 3, false],
      [3, 2, true],
      [2, 3, false],
    ])
    expect(signs(cut).map((e) => [e.from, e.to, e.contrary])).toEqual([
      [3, 2, true],
      [2, 3, false],
    ])
    expect(cut.initial[0]?.retrograde).toBe(true)
  })

  it('bodies filter: events and initial follow the filter in graha order; the Saturn cycle is always there', () => {
    const l = transitLedger(ANY_CHART, DEFAULTS, jdOfUtc('2026-01-01T00:00:00Z'), jdOfUtc('2026-03-01T00:00:00Z'), ['Ke', 'Mo', 'Su'])
    expect(l.bodies).toEqual(['Su', 'Mo', 'Ke'])
    expect(l.initial.map((x) => x.body)).toEqual(['Su', 'Mo', 'Ke'])
    // Ketu (mean node, ~3° in two months) need not cross anything here; the Sun and the Moon do
    const seen = new Set(l.events.map((e) => e.body))
    expect([...seen].every((b) => b === 'Su' || b === 'Mo' || b === 'Ke')).toBe(true)
    expect(seen.has('Su') && seen.has('Mo')).toBe(true)
    expect(l.saturn.search.hi - l.saturn.search.lo).toBe(jdOfUtc('2026-03-01T00:00:00Z') - jdOfUtc('2026-01-01T00:00:00Z') + 2 * SATURN_SEARCH_MARGIN_DAYS)
    // Ketu computed on its own equals Ketu derived from Rāhu
    const all = ledger('defaults 2024–2026', DEFAULTS, '2024-03-01T00:00:00Z', '2026-03-01T00:00:00Z')
    const keOnly = transitLedger(ANY_CHART, DEFAULTS, all.start, all.end, ['Ke'])
    expect(keOnly.events).toEqual(all.events.filter((e) => e.body === 'Ke'))
    expect(keOnly.initial).toEqual(all.initial.filter((x) => x.body === 'Ke'))
  })

  it('mean nodes: no stations, every crossing retrograde and not contrary; Sun and Moon never contrary', () => {
    const l = ledger('defaults 2024–2026', DEFAULTS, '2024-03-01T00:00:00Z', '2026-03-01T00:00:00Z')
    for (const e of l.events) {
      if (e.body === 'Ra' || e.body === 'Ke') {
        expect(e.kind).not.toBe('station')
        if (e.kind !== 'station') expect([e.motion, e.contrary]).toEqual(['retrograde', false])
      }
      if (e.body === 'Su' || e.body === 'Mo') {
        expect(e.kind).not.toBe('station')
        if (e.kind !== 'station') expect([e.motion, e.contrary]).toEqual(['direct', false])
      }
    }
    expect(l.initial.find((x) => x.body === 'Ra')?.retrograde).toBe(true)
  })

  it('true nodes: stations are listed unless alwaysRetrograde; direct node crossings are contrary', () => {
    const l = ledger('true nodes 2025', TRUE_NODES, '2025-01-01T00:00:00Z', '2026-01-01T00:00:00Z')
    const st = l.events.filter((e) => e.body === 'Ra' && e.kind === 'station')
    expect(st.length).toBeGreaterThan(20) // the true node reverses about 54 times a year (transits §3.1)
    const always = transitLedger(ANY_CHART, settingsOf({ 'core.nodes.type': 'true' }), l.start, l.end, ['Ra', 'Ke'])
    expect(always.events.filter((e) => e.kind === 'station')).toEqual([])
    // the crossings do not depend on alwaysRetrograde
    expect(always.events).toEqual(l.events.filter((e) => (e.body === 'Ra' || e.body === 'Ke') && e.kind !== 'station'))
    expect(always.initial.every((x) => x.retrograde)).toBe(true)
    expect(always.warnings.map((w) => w.code)).toContain('TRANSIT_TRUE_NODE_GRID')
  })

  it('true nodes: a contrary node crossing is a direct (mārgī) one, so the vakra mark must read `motion`, not `contrary` (§3.4, §12.6)', () => {
    // Vectors (COMPUTED with bare pyswisseph 2.10.03 calc_ut, Lahiri, TRUE_NODE, SE default ΔT, bisection of the 30°
    // boundary, fix round 3, $SCRATCH/e13a-fix3/tools/indep.py; not this code): in December 2040 the true Rāhu crosses
    // Aries/Taurus three times: back into Aries 2040-12-09 14:59:05.2 UT (speed −0.0260 °/d), forward into Taurus
    // 2040-12-12 10:02:55.8 UT (+0.0225 °/d, against the nodes' mean direction) and back into Aries 2040-12-18 05:39:41.5 UT
    // (−0.0653 °/d). Tolerance 3 s: pyswisseph 2.10.03 and the engine's SE differ by about 1 s of ΔT extrapolation there.
    const want = [
      { at: '2040-12-09T14:59:05.169Z', from: 1, to: 0, motion: 'retrograde', contrary: false },
      { at: '2040-12-12T10:02:55.820Z', from: 0, to: 1, motion: 'direct', contrary: true },
      { at: '2040-12-18T05:39:41.463Z', from: 1, to: 0, motion: 'retrograde', contrary: false },
    ]
    const l = transitLedger(ANY_CHART, TRUE_NODES, jdOfUtc('2040-12-01T00:00:00Z'), jdOfUtc('2040-12-25T00:00:00Z'), ['Ra', 'Ke'])
    const signs = l.events.filter((e): e is TransitCrossing => e.kind === 'sign')
    const ra = signs.filter((e) => e.body === 'Ra')
    expect(ra.map((e) => ({ from: e.from, to: e.to, motion: e.motion, contrary: e.contrary }))).toEqual(
      want.map(({ at: _at, ...rest }) => rest),
    )
    ra.forEach((e, i) => expect(Math.abs(e.jdUt - jdOfUtc(want[i]?.at ?? '')) * 86_400, eventLabel(e)).toBeLessThanOrEqual(3))
    // for the nodes `contrary` is exactly the direct crossings; the retrograde (vakra) ones are never contrary
    for (const e of signs) expect(e.contrary, eventLabel(e)).toBe(e.motion === 'direct')
    for (const e of l.events) if (e.kind !== 'station' && e.contrary) expect(e.motion, eventLabel(e)).not.toBe('retrograde')
  })

  it('a sign boundary that is also a nakṣatra boundary (0°, 120°, 240°) gives one event of each kind', () => {
    const l = ledger('defaults 2024–2026', DEFAULTS, '2024-03-01T00:00:00Z', '2026-03-01T00:00:00Z')
    const su = l.events.filter((e): e is TransitCrossing => e.body === 'Su' && e.kind !== 'station')
    for (const [sign, nak] of [[0, 0], [4, 9], [8, 18]]) {
      const a = su.filter((e) => e.kind === 'sign' && e.to === sign)
      const b = su.filter((e) => e.kind === 'nakshatra' && e.to === nak)
      expect(a.length).toBe(b.length)
      a.forEach((e, i) => expect(Math.abs(e.jdUt - (b[i]?.jdUt ?? 0))).toBeLessThanOrEqual(ONE_MS_DAYS))
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Bisection-only refinement (transits §3.5: the true node; Ma–Sa under topocentric positions)
// ---------------------------------------------------------------------------------------------------

/** The monotonic sub-interval (transits §3.3) that holds instant e: its grid interval, split at a station inside it. */
function subInterval(e: number, l: TransitLedger, b: PlanetId, s: CalcSettings): [number, number] {
  const [a, c] = gridBracket(e, l.start, l.end, gridStep(b, s))
  const st = l.events.find((x) => x.body === b && x.kind === 'station' && x.jdUt > a && x.jdUt <= c)
  if (st === undefined) return [a, c]
  return e <= st.jdUt ? [a, st.jdUt] : [st.jdUt, c]
}

describe('coarse pass (transits §3.2): the events are those of the full grid', () => {
  const PLANETS: PlanetId[] = ['Ma', 'Me', 'Ve', 'Ju', 'Sa']
  // Restated from §3.2–§3.4 without the coarse pass: every grid point t0 + k (h = 1 d) and t1 is sampled; each grid
  // interval (a, c] holds one station exactly when the motion predicate differs at its ends, and per kind as many
  // crossings as its monotonic sub-intervals ([a, s] and [s, c] around a listed station s, else [a, c]) have classes that
  // differ at their ends.
  it.each([
    { name: 'defaults 2000–2024', s: DEFAULTS, start: '2000-01-01T00:00:00Z', end: '2024-01-01T00:00:00Z' },
    {
      name: 'Raman, degree-window Sāṛhe Sātī 1801–1821 (search cut at the ephemeris start)',
      s: settingsOf({ 'core.ayanamsa.mode': 'RAMAN', 'transits.sadeSati.basis': 'degreeWindow' }),
      start: '1801-01-01T00:00:00Z',
      end: '1821-01-01T00:00:00Z',
    },
  ])('$name', ({ s, start, end }) => {
    const t0 = jdOfUtc(start)
    const t1 = jdOfUtc(end)
    const l = transitLedger(ANY_CHART, s, t0, t1, PLANETS)
    const grid: number[] = []
    for (let k = 0; t0 + k < t1; k += 1) grid.push(t0 + k)
    grid.push(t1)
    let stations = 0
    for (const b of PLANETS) {
      const at = grid.map((t) => siderealPosition(t, b, s, null))
      const evs = l.events.filter((e) => e.body === b)
      let matched = 0
      for (let i = 0; i + 1 < grid.length; i += 1) {
        const a = grid[i] as number
        const c = grid[i + 1] as number
        const pa = at[i] as { lon: number; speedLon: number }
        const pc = at[i + 1] as { lon: number; speedLon: number }
        const inside = evs.filter((e) => e.jdUt > a && e.jdUt <= c)
        matched += inside.length
        const st = inside.filter((e) => e.kind === 'station')
        const label = `${b} (${iso(a)}, ${iso(c)}]`
        expect(st.length, `${label} stations`).toBe(pa.speedLon < 0 !== pc.speedLon < 0 ? 1 : 0)
        stations += st.length
        const s0 = st[0]
        for (const kind of ['sign', 'nakshatra'] as const) {
          const cls = kind === 'sign' ? signOf : nakOf
          const ca = cls(pa.lon)
          const cc = cls(pc.lon)
          let want = ca !== cc ? 1 : 0
          if (s0 !== undefined && s0.jdUt < c) {
            const cs = cls(s0.lon)
            want = (ca !== cs ? 1 : 0) + (cs !== cc ? 1 : 0)
          }
          expect(inside.filter((e) => e.kind === kind).length, `${label} ${kind}`).toBe(want)
        }
      }
      expect(matched, `${b}: every event lies in a grid interval`).toBe(evs.length)
    }
    // Ma–Sa reverse 30–40 times in 20 years: the windows do exercise stretches with stations
    expect(stations).toBeGreaterThan(100)
  })

  it('Saturn over a 10-year window and its ±3653-d search: far fewer evaluations than the full grid', () => {
    // reads of the cancel flag = 3 entry checks (transitLedger, the ledger, the Saturn scan) + one per 1 000 evaluations
    let reads = 0
    const counting = {
      get aborted(): boolean {
        reads += 1
        return false
      },
    }
    const t0 = jdOfUtc('2030-01-01T00:00:00Z')
    const fullGrid = 10 * 365.25 + 2 * SATURN_SEARCH_MARGIN_DAYS
    transitLedger(ANY_CHART, DEFAULTS, t0, t0 + 10 * 365.25, ['Sa'], { signal: counting })
    // the full grid alone would read the flag 3 + 10 times; the coarse pass evaluates about every 8th grid point plus
    // the stretches with a station or a crossing (and about 27 bisection steps per station)
    expect(reads).toBeLessThanOrEqual(3 + Math.floor((0.6 * fullGrid) / 1000))
  })
})

describe('bisection-only refinement (transits §3.5)', () => {
  // min: crossings checked (the node moves about 19° a year: 2 nakṣatra and 0–1 sign crossings each for Rāhu and Ketu)
  const MULTI: { name: string; s: CalcSettings; start: string; end: string; bodies: PlanetId[]; min: number }[] = [
    { name: 'true nodes 2025', s: TRUE_NODES, start: '2025-01-01T00:00:00Z', end: '2026-01-01T00:00:00Z', bodies: ['Ra', 'Ke'], min: 4 },
    { name: 'topocentric 2031', s: TOPO, start: '2031-01-01T00:00:00Z', end: '2032-01-01T00:00:00Z', bodies: ['Ma', 'Me', 'Ve', 'Ju', 'Sa'], min: 40 },
  ]

  it.each(MULTI)('$name: every crossing is the reference bisection of its class on its sub-interval, bit for bit', ({ name, s, start, end, bodies, min }) => {
    const l = ledger(name, s, start, end)
    let n = 0
    for (const e of l.events) {
      if (e.kind === 'station' || !bodies.includes(e.body)) continue
      const [a, c] = subInterval(e.jdUt, l, e.body, s)
      const ca = classAt(e.kind, a, e.body, s)
      expect(bisect(a, c, (t) => classAt(e.kind, t, e.body, s) === ca), eventLabel(e)).toBe(e.jdUt)
      n += 1
    }
    expect(n).toBeGreaterThanOrEqual(min)
  })

  it('geocentric Ma–Sa: every crossing in a slow sub-interval (§3.1 “slow below”) is the reference bisection, bit for bit', () => {
    const n: Record<string, number> = {}
    const check = (l: TransitLedger): void => {
      for (const e of l.events) {
        const v = SLOW_BELOW[e.body]
        if (e.kind === 'station' || v === undefined) continue
        const [a, c] = subInterval(e.jdUt, l, e.body, DEFAULTS)
        if (Math.min(Math.abs(speedAt(a, e.body, DEFAULTS)), Math.abs(speedAt(c, e.body, DEFAULTS))) >= v) continue
        const ca = classAt(e.kind, a, e.body, DEFAULTS)
        expect(bisect(a, c, (t) => classAt(e.kind, t, e.body, DEFAULTS) === ca), eventLabel(e)).toBe(e.jdUt)
        n[e.body] = (n[e.body] ?? 0) + 1
      }
    }
    check(ledger('defaults 2000–2020 Ma Me Ve', DEFAULTS, '2000-01-01T00:00:00Z', '2020-01-01T00:00:00Z', ['Ma', 'Me', 'Ve']))
    check(ledger('defaults 1980–2060 Ju Sa', DEFAULTS, '1980-01-01T00:00:00Z', '2060-01-01T00:00:00Z', ['Ju', 'Sa']))
    // measured when written: Ma 30, Me 29, Ve 9 (2000–2020); Ju 14, Sa 14 (1980–2060)
    for (const b of ['Ma', 'Me', 'Ve', 'Ju', 'Sa']) expect(n[b] ?? 0, b).toBeGreaterThanOrEqual(5)
  })

  it('Saturn: an arc boundary on a station longitude flips within the noise band; each raw edge is the bisection of its sub-interval', () => {
    // Verifier probe (fix round 3): a degree-window boundary b0 + 30° placed at Saturn's longitude at a station. The SE
    // longitude carries noise of about 1e-11° there while Saturn hardly moves, so the class changes back and forth for
    // seconds around the station (the verifier saw the guided refine and the oracle's bisection 5.79 s apart). §3.5 makes
    // the bisection mandatory in such slow brackets, so the edge is fixed by the algorithm. Here the boundary is 1e-12°
    // inside the turn, so that both sub-intervals next to the station hold a crossing.
    const S = settingsOf({ 'transits.sadeSati.basis': 'degreeWindow' })
    const retro = (t: number): boolean => motionRetro(t, 'Sa', S)
    const SEC = 1 / 86_400
    const approx: number[] = []
    for (let t = jdOfUtc('2000-01-01T00:00:00Z'); approx.length < 6; t += 1) if (retro(t) !== retro(t + 1)) approx.push(bisect(t, t + 1, retro))
    let flipsMax = 0
    approx.forEach((near, i) => {
      const w0 = near - 100.25 - i * 0.37 // window start: the grid is w0 + k (§3.2), the station inside [ga, gb]
      const ga = w0 + Math.floor(near - w0)
      const gb = ga + 1
      expect(retro(ga)).not.toBe(retro(gb))
      const st = bisect(ga, gb, retro)
      expect(st < gb).toBe(true)
      const turnsBack = retro(gb) ? 1 : -1 // a direct→retrograde station is a maximum of λ: the boundary goes below it
      const boundary = lonAt(st, 'Sa', S) - turnsBack * 1e-12
      const moonLon = boundary - 30 + 45 // b0 = λMo − 45° (§4.3), so b0 + 30° = boundary
      const { b0 } = sadeSatiDegreeWindow(moonLon)
      const arc = (t: number): number => arcClass(lonAt(t, 'Sa', S), b0)
      const ca = arc(ga)
      const cs = arc(st)
      expect(cs, `station ${i}: the station sample lies past the boundary`).not.toBe(ca)
      expect(arc(gb), `station ${i}`).toBe(ca)
      let flips = 0
      for (let k = -3000; k < 3000; k += 1) if (arc(st + k * 0.01 * SEC) !== arc(st + (k + 1) * 0.01 * SEC)) flips += 1
      flipsMax = Math.max(flipsMax, flips)
      const want = [bisect(ga, st, (t) => arc(t) === ca), bisect(st, gb, (t) => arc(t) === cs)]
      const cyc = saturnCycle({ moonSign: Math.floor(norm(moonLon) / 30), moonLon: norm(moonLon), lagnaSign: 0 }, w0, w0 + 200, S)
      const edges = [...new Set(cyc.sadeSati.raw.flatMap((r) => [r.start, r.end]))].filter((t) => t > ga && t <= gb).sort((x, y) => x - y)
      expect(edges.map(iso), `station ${i} ${iso(st)}`).toEqual(want.map(iso))
      expect(edges, `station ${i} ${iso(st)}`).toEqual(want)
    })
    // the case is the ambiguous one: the class changed many times within ±30 s of at least one station
    expect(flipsMax).toBeGreaterThan(2)
  })

  it('topocentric Saturn: an arc boundary inside the parallax wobble is crossed 3 times in one sub-interval; the raw edge is the bisection', () => {
    // Reconcile probe (transits §3.5): with the natal Moon at 152.96369100729248°, b0 = λMo − 45° lies inside topocentric
    // Saturn's daily wobble (New Delhi) just before the station of 2036-04-12. Grid anchored at w0 = JD 2464695.5.
    const S = settingsOf({ 'core.positions.topocentric': true, 'transits.sadeSati.basis': 'degreeWindow' })
    const moonLon = 152.96369100729248
    const w0 = 2464695.5
    const cyc = saturnCycle({ moonSign: 5, moonLon, lagnaSign: 0 }, w0, w0 + 200, S, { geo: GEO })
    const a = w0 + 100
    const b = w0 + 101
    const retro = (t: number): boolean => motionRetro(t, 'Sa', S)
    expect(retro(a)).not.toBe(retro(b))
    const st = bisect(a, b, retro)
    const { b0 } = sadeSatiDegreeWindow(moonLon)
    const arc = (t: number): number => arcClass(lonAt(t, 'Sa', S), b0)
    const n = Math.round((st - a) * 288) // 5-min samples
    let changes = 0
    let prev = arc(a)
    for (let i = 1; i <= n; i += 1) {
      const x = arc(a + ((st - a) * i) / n)
      if (x !== prev) changes += 1
      prev = x
    }
    expect(changes).toBe(3)
    const want = bisect(a, st, (t) => arc(t) === arc(a))
    const edges = [...new Set(cyc.sadeSati.raw.flatMap((r) => [r.start, r.end]))].filter((t) => t > a && t <= st)
    expect(edges).toEqual([want])
  })
})

// ---------------------------------------------------------------------------------------------------
// Topocentric positions: stations on the geocentric motion (transits §2, §3.1)
// ---------------------------------------------------------------------------------------------------

describe('topocentric positions: stations are the geocentric vakra (transits §2, §3.1)', () => {
  const EQUATOR: ChartInput = { ...ANY_CHART, place: { name: '0° N 0° E', lat: 0, lon: 0, elevation: 0, tz: 'UTC' } }
  const PLACES: ChartInput[] = [ANY_CHART, EQUATOR]
  /** 2 s: the vectors are given to 0.1 s; the geocentric speed-noise band is ≤ 1.5 s (transits §3.5). */
  const TOL_DAYS = 2 / 86_400

  // astro-core §7.1 station vectors (COMPUTED there with pyswisseph, Lahiri, geocentric sidereal speed; not this code)
  const AC71: { body: PlanetId; station: 'retrograde' | 'direct'; jdUt: number; at: string }[] = [
    { body: 'Me', station: 'retrograde', jdUt: 2460402.42618, at: '2024-04-01 22:13:42.2' },
    { body: 'Me', station: 'direct', jdUt: 2460426.03811, at: '2024-04-25 12:54:52.8' },
    { body: 'Ve', station: 'retrograde', jdUt: 2460736.52509, at: '2025-03-02 00:36:07.7' },
    { body: 'Ve', station: 'direct', jdUt: 2460778.54353, at: '2025-04-13 01:02:40.9' },
    { body: 'Ma', station: 'retrograde', jdUt: 2460651.47796, at: '2024-12-06 23:28:15.5' },
    { body: 'Ma', station: 'direct', jdUt: 2460730.58839, at: '2025-02-24 02:07:17.1' },
    { body: 'Ju', station: 'retrograde', jdUt: 2460592.77631, at: '2024-10-09 06:37:53.2' },
    { body: 'Ju', station: 'direct', jdUt: 2460710.91242, at: '2025-02-04 09:53:53.3' },
  ]

  it.each(AC71)('$body $station $at UT (astro-core §7.1): the topocentric ledger lists it, at every window offset', ({ body, station, jdUt }) => {
    for (const place of PLACES) {
      for (const offset of [0, 0.25, 0.5, 0.75]) {
        const t0 = Math.floor(jdUt) - 20.5 + offset
        const L = transitLedger(place, TOPO, t0, t0 + 40, [body])
        const st = L.events.filter((e) => e.kind === 'station')
        expect(st.length, `${place.place.name} +${offset} d`).toBe(1)
        const e = st[0]
        if (e?.kind !== 'station') continue
        expect(e.station).toBe(station)
        expect(Math.abs(e.jdUt - jdUt), `${place.place.name} +${offset} d: ${iso(e.jdUt)}`).toBeLessThanOrEqual(TOL_DAYS)
        // the station's longitude is the topocentric position at the station instant (transits §3.3)
        const observer: GeoPosition = { lat: place.place.lat, lon: place.place.lon, elevation: place.place.elevation ?? 0 }
        expect(e.lon).toBe(siderealPosition(e.jdUt, body, TOPO, observer).lon)
      }
    }
  })

  it('Mars 2018 at 0° N 0° E: the topocentric speed reverses for days around the station; one station is listed, window-independent', () => {
    // the 2018 retrograde station (geocentric sidereal speed), restated by bisection here
    const geoRetro = (t: number): boolean => motionRetro(t, 'Ma', TOPO)
    const s0 = bisect(jdOfUtc('2018-06-20T00:00:00Z'), jdOfUtc('2018-07-01T00:00:00Z'), geoRetro)
    const geo: GeoPosition = { lat: 0, lon: 0, elevation: 0 }
    const topoRetro = (t: number): boolean => siderealPosition(t, 'Ma', TOPO, geo).speedLon < 0
    // the parallax: the topocentric speed changes sign several times within ±2 days of the station (transits §3.1)
    let flips = 0
    for (let i = 1; i <= 4 * 96; i += 1) if (topoRetro(s0 - 2 + (i - 1) / 96) !== topoRetro(s0 - 2 + i / 96)) flips += 1
    expect(flips).toBeGreaterThan(1)
    const base = jdOfUtc('2018-06-01T00:00:00Z')
    const seen: number[] = []
    for (const off of [0, 0.25, 0.5, 0.75, 0.3, 0.6]) {
      const L = transitLedger(EQUATOR, TOPO, base + off, base + 60, ['Ma'])
      const st = L.events.filter((e) => e.kind === 'station')
      expect(st.map((e) => (e.kind === 'station' ? e.station : '')), `+${off} d`).toEqual(['retrograde'])
      seen.push(st[0]?.jdUt ?? Number.NaN)
      // and nothing else: the DEFAULT node rule 'asSun' (PD 26.2) raises no note (§1.5)
      expect(L.warnings.map((w) => w.code)).toEqual(['TRANSIT_TOPOCENTRIC_STATIONS'])
    }
    for (const t of seen) expect(Math.abs(t - s0), iso(t)).toBeLessThanOrEqual(TOL_DAYS)
    expect(iso(s0).slice(0, 16)).toBe('2018-06-26T20:57')
  })

  it('a window that starts inside the parallax swing: the initial motion is the geocentric one and the first station turns from it', () => {
    const geo: GeoPosition = { lat: 0, lon: 0, elevation: 0 }
    const s0 = bisect(jdOfUtc('2018-06-20T00:00:00Z'), jdOfUtc('2018-07-01T00:00:00Z'), (t) => motionRetro(t, 'Ma', TOPO))
    // an instant before the station at which the topocentric speed is already negative (the geocentric one is not)
    let t0 = Number.NaN
    for (let i = 1; i <= 2 * 288 && Number.isNaN(t0); i += 1) {
      const t = s0 - i / 288
      if (siderealPosition(t, 'Ma', TOPO, geo).speedLon < 0 && !motionRetro(t, 'Ma', TOPO)) t0 = t
    }
    expect(Number.isNaN(t0)).toBe(false)
    const L = transitLedger(EQUATOR, TOPO, t0, t0 + 10, ['Ma'])
    expect(L.initial[0]?.retrograde).toBe(false)
    const st = L.events.filter((e) => e.kind === 'station')
    expect(st.map((e) => (e.kind === 'station' ? e.station : ''))).toEqual(['retrograde'])
    expect(Math.abs((st[0]?.jdUt ?? 0) - s0)).toBeLessThanOrEqual(TOL_DAYS)
  })

  it('true nodes: the station predicate is the geocentric speed (SE’s topocentric node speed differs, its longitude does not)', () => {
    const S = settingsOf({ 'core.positions.topocentric': true, 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
    const G = settingsOf({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
    const t0 = jdOfUtc('2025-01-01T00:00:00Z')
    const topo = transitLedger(ANY_CHART, S, t0, t0 + 365.25, ['Ra', 'Ke'])
    const geoL = transitLedger(ANY_CHART, G, t0, t0 + 365.25, ['Ra', 'Ke'])
    expect(topo.events).toEqual(geoL.events)
    expect(topo.initial).toEqual(geoL.initial)
    let maxDiff = 0
    for (let i = 0; i < 400; i += 1) {
      const t = t0 + i * 0.91
      expect(lonAt(t, 'Ra', S)).toBe(lonAt(t, 'Ra', G))
      maxDiff = Math.max(maxDiff, Math.abs(speedAt(t, 'Ra', S) - speedAt(t, 'Ra', G)))
    }
    expect(maxDiff).toBeGreaterThan(1e-4)
  })

  it('true nodes only: where SE’s topocentric node speed has the other sign, the ledger keeps the geocentric motion and notes it (§1.5)', () => {
    // Vector (COMPUTED with bare pyswisseph 2.10.03 calc_ut, Lahiri, TRUE_NODE, New Delhi at 216 m, fix round 3,
    // $SCRATCH/e13a-fix3/tools/indep.py; not this code): at JD 2462871.7083 (2031-01-05 05:00 UT) the geocentric node speed
    // is +0.001706 °/d and the topocentric one −0.000829 °/d (the longitude is the same, 222.6517613°).
    const S = settingsOf({ 'core.positions.topocentric': true, 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false })
    const jd = 2462871.7083
    expect(Math.abs(speedAt(jd, 'Ra', geocentricOf(S)) - 0.001706)).toBeLessThan(2e-6)
    expect(Math.abs(speedAt(jd, 'Ra', S) + 0.000829)).toBeLessThan(2e-6)
    expect(Math.abs(lonAt(jd, 'Ra', S) - 222.6517613)).toBeLessThan(1e-6)
    const L = transitLedger(ANY_CHART, S, jd, jd + 2, ['Ra', 'Ke'])
    expect(L.initial.map((x) => [x.body, x.retrograde])).toEqual([
      ['Ra', false],
      ['Ke', false],
    ])
    // and nothing else: the DEFAULT node rule 'asSun' (PD 26.2) raises no note (§1.5)
    expect(L.warnings.map((x) => x.code)).toEqual(['TRANSIT_TRUE_NODE_GRID', 'TRANSIT_TOPOCENTRIC_STATIONS'])
  })
})

// ---------------------------------------------------------------------------------------------------
// Saturn cycle structure (transits §4)
// ---------------------------------------------------------------------------------------------------

function checkZoneStructure(z: SaturnZone, what: string): void {
  for (let i = 1; i < z.raw.length; i += 1) {
    const p = z.raw[i - 1]
    const q = z.raw[i]
    if (p !== undefined && q !== undefined) expect(q.start >= p.end, `${what} raw ${i} overlaps`).toBe(true)
  }
  for (const r of z.raw) {
    expect(r.start < r.end, `${what} raw ${iso(r.start)}`).toBe(true)
    const m = z.merged.filter((x) => x.start <= r.start && r.end <= x.end)
    expect(m.length, `${what} raw ${iso(r.start)} lies in one merged span`).toBe(1)
  }
  for (const m of z.merged) {
    if (m.phases.length === 0) continue
    expect(m.phases[0]?.start).toBe(m.start)
    expect(m.phases[m.phases.length - 1]?.end).toBe(m.end)
    for (let i = 1; i < m.phases.length; i += 1) expect(m.phases[i]?.start).toBe(m.phases[i - 1]?.end)
    for (const p of m.phases) expect(p.start < p.end, `${what} phase ${p.phase}`).toBe(true)
  }
}

describe('Saturn cycle structure (INV-T2, INV-T3, INV-059 on raw edges)', () => {
  const MOONS = [0, 3, 6, 9, 11]
  const satLon = (t: number): number => lonAt(t, 'Sa', DEFAULTS)
  for (const moonSign of MOONS) {
    it(`Moon in sign ${moonSign}, 1990–2050`, () => {
      const t0 = jdOfUtc('1990-01-01T00:00:00Z')
      const t1 = jdOfUtc('2050-01-01T00:00:00Z')
      const c = saturnCycle({ moonSign, moonLon: moonSign * 30 + 10, lagnaSign: mod(moonSign + 5, 12) }, t0, t1, DEFAULTS)
      expect(c.search).toEqual({ lo: t0 - SATURN_SEARCH_MARGIN_DAYS, hi: t1 + SATURN_SEARCH_MARGIN_DAYS, clippedLo: false, clippedHi: false })
      for (const [name, z] of Object.entries({ sadeSati: c.sadeSati, ashtama: c.ashtama, kantaka: c.kantaka, dhaiya: c.dhaiya })) {
        checkZoneStructure(z, name)
        for (const r of z.raw) {
          // INV-059 on the raw edges: Saturn's sign is the raw sign from start to end − 1 ms, and not at the ends' outsides
          if (!r.openStart) {
            expect(signOf(satLon(r.start)), `${name} start ${iso(r.start)}`).toBe(r.sign)
            expect(signOf(satLon(r.start - ONE_MS_DAYS)), `${name} start − 1 ms`).not.toBe(r.sign)
          }
          if (!r.openEnd) {
            expect(signOf(satLon(r.end - ONE_MS_DAYS)), `${name} end − 1 ms`).toBe(r.sign)
            expect(signOf(satLon(r.end)), `${name} end ${iso(r.end)}`).not.toBe(r.sign)
          }
          expect(r.house).toBe(mod((r.sign ?? 0) - z.referenceSign, 12) + 1)
        }
        for (const m of z.merged) expect([m.openStart, m.openEnd]).toEqual([false, false])
      }
      // INV-T3
      for (const r of c.sadeSati.raw) {
        const i = [mod(moonSign - 1, 12), moonSign, mod(moonSign + 1, 12)].indexOf(r.sign ?? -1)
        expect(i, iso(r.start)).toBeGreaterThanOrEqual(0)
        expect(r.phase).toBe(i + 1)
        expect(r.house).toBe([12, 1, 2][i])
      }
      expect(c.ashtama.raw.every((r) => r.house === 8 && r.phase === null)).toBe(true)
      expect(c.kantaka.raw.every((r) => [4, 7, 10].includes(r.house ?? 0))).toBe(true)
      expect(c.dhaiya.raw.every((r) => [4, 8].includes(r.house ?? 0))).toBe(true)
      // two full Sāṛhe Sātīs fall in a 60-year window (Saturn's period is 29.5 years)
      expect(c.sadeSati.merged.length).toBeGreaterThanOrEqual(2)
      for (const m of c.sadeSati.merged) expect(m.phases.map((p) => p.phase)).toEqual([1, 2, 3])
    })
  }

  it('Kaṇṭaka from the Lagna lists the 1st, 4th, 7th and 10th (§4.4); its 1st-house raws are Saturn’s stays in the Lagna sign', () => {
    const t0 = jdOfUtc('1990-01-01T00:00:00Z')
    const t1 = jdOfUtc('2050-01-01T00:00:00Z')
    const L = settingsOf({ 'transits.kantaka.reference': 'lagna' })
    // Lagna sign = Moon sign: the 1st from the Lagna is then the Sāṛhe Sātī peak sign, so those raws must coincide
    const same = saturnCycle({ moonSign: 4, moonLon: 130, lagnaSign: 4 }, t0, t1, L)
    expect(same.kantaka.reference).toBe('lagna')
    expect([...new Set(same.kantaka.raw.map((r) => r.house))].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([1, 4, 7, 10])
    const first = same.kantaka.raw.filter((r) => r.house === 1).map((r) => ({ start: r.start, end: r.end, sign: r.sign }))
    const peak = same.sadeSati.raw.filter((r) => r.phase === 2).map((r) => ({ start: r.start, end: r.end, sign: r.sign }))
    expect(first.length).toBeGreaterThanOrEqual(2)
    expect(first).toEqual(peak)
    checkZoneStructure(same.kantaka, 'kantaka lagna')
    // from the Moon (DEFAULT) the 1st is not a kaṇṭaka zone
    const moon = saturnCycle({ moonSign: 4, moonLon: 130, lagnaSign: 4 }, t0, t1, DEFAULTS)
    expect(moon.kantaka.raw.some((r) => r.house === 1)).toBe(false)
    expect(moon.kantaka.raw.filter((r) => r.house !== 1)).toEqual(same.kantaka.raw.filter((r) => r.house !== 1))
  })

  it('degree window: arcs of natal Moon − 45°, phases by thirds; edges at the window and third boundaries', () => {
    const moonLon = 33
    const S = settingsOf({ 'transits.sadeSati.basis': 'degreeWindow' })
    const t0 = jdOfUtc('1995-01-01T00:00:00Z')
    const t1 = jdOfUtc('2035-01-01T00:00:00Z')
    const c = saturnCycle({ moonSign: 1, moonLon, lagnaSign: 0 }, t0, t1, S)
    expect(c.sadeSati.basis).toBe('degreeWindow')
    checkZoneStructure(c.sadeSati, 'degree window')
    const { b0 } = sadeSatiDegreeWindow(moonLon)
    const satLon = (t: number): number => lonAt(t, 'Sa', S)
    expect(c.sadeSati.raw.length).toBeGreaterThan(0)
    for (const r of c.sadeSati.raw) {
      expect([r.sign, r.house]).toEqual([null, null])
      expect(arcClass(satLon(r.start), b0) + 1).toBe(r.phase)
      expect(arcClass(satLon(r.end - ONE_MS_DAYS), b0) + 1).toBe(r.phase)
      expect(arcClass(satLon(r.end), b0) + 1).not.toBe(r.phase)
      // each edge sits on a boundary b0 + 30k (Saturn moves < 2e-6° in 1 ms)
      const off = mod(satLon(r.start) - b0 + 1e-3, 30) - 1e-3
      expect(Math.abs(off), iso(r.start)).toBeLessThan(1e-5)
    }
    // the sign basis and the degree window share Aṣṭama/Kaṇṭaka/Ḍhaiyā
    const sign = saturnCycle({ moonSign: 1, moonLon, lagnaSign: 0 }, t0, t1, DEFAULTS)
    expect(c.ashtama).toEqual(sign.ashtama)
    expect(c.kantaka).toEqual(sign.kantaka)
  })

  it('search range cut at the ephemeris start: clippedLo, open merged spans and TRANSIT_SEARCH_CLIPPED', () => {
    const r = ephemerisRange()
    const t0 = r.jdUtMin + 10
    const t1 = t0 + 365.25
    const L = transitLedger(ANY_CHART, DEFAULTS, t0, t1, ['Sa'])
    expect(L.saturn.search.lo).toBe(r.jdUtMin)
    expect(L.saturn.search.clippedLo).toBe(true)
    expect(L.saturn.search.clippedHi).toBe(false)
    // and nothing else: the DEFAULT node rule 'asSun' (PD 26.2) raises no note (§1.5)
    expect(L.warnings.map((w) => w.code)).toEqual(['TRANSIT_SEARCH_CLIPPED'])
    for (const z of [L.saturn.sadeSati, L.saturn.ashtama, L.saturn.kantaka, L.saturn.dhaiya]) {
      for (const m of z.merged) {
        const head = z.raw.find((x) => x.start === m.start)
        expect(m.openStart).toBe(head?.openStart === true || m.start - L.saturn.search.lo < 400)
        expect(m.openEnd).toBe(false)
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Errors, cancellation, warnings (transits §1.3–§1.5)
// ---------------------------------------------------------------------------------------------------

function code(f: () => unknown): string {
  try {
    f()
  } catch (e) {
    return e instanceof TransitError ? e.code : `other: ${String(e)}`
  }
  return 'none'
}

describe('inputs, cancellation and warnings', () => {
  const t0 = jdOfUtc('2026-01-01T00:00:00Z')

  it('window and bodies errors', () => {
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0))).toBe('INVALID_INPUT')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 - 1))).toBe('INVALID_INPUT')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, Number.NaN, t0))).toBe('INVALID_INPUT')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 + 120 * 365.25 + 1))).toBe('DATE_OUT_OF_RANGE')
    const r = ephemerisRange()
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, r.jdUtMin - 1, r.jdUtMin + 10))).toBe('DATE_OUT_OF_RANGE')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, r.jdUtMax - 10, r.jdUtMax + 1))).toBe('DATE_OUT_OF_RANGE')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 + 1, ['Su', 'Su']))).toBe('INVALID_INPUT')
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 + 1, ['Xx' as PlanetId]))).toBe('INVALID_INPUT')
    expect(code(() => saturnCycle({ moonSign: 12, moonLon: 0, lagnaSign: 0 }, t0, t0 + 1, DEFAULTS))).toBe('INVALID_INPUT')
    expect(code(() => saturnCycle({ moonSign: 1, moonLon: 0, lagnaSign: 0 }, t0, t0 + 1, DEFAULTS))).toBe('INVALID_INPUT')
    expect(code(() => saturnCycle({ moonSign: 0, moonLon: 1, lagnaSign: 0 }, t0, t0 + 1, TOPO))).toBe('INVALID_INPUT')
    // a 120-year window is allowed
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0 - 100 * 365.25, t0 + 20 * 365.25, ['Sa']))).toBe('none')
  })

  it('cancellation: an aborted flag throws CANCELLED; the flag is read at least once per 1 000 evaluations', () => {
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 + 10, undefined, { signal: { aborted: true } }))).toBe('CANCELLED')
    let reads = 0
    const counting = {
      get aborted(): boolean {
        reads += 1
        return false
      },
    }
    const years = 10
    transitLedger(ANY_CHART, DEFAULTS, t0, t0 + years * 365.25, undefined, { signal: counting })
    // grid evaluations that the coarse pass (transits §3.2) never skips: Su and Ra 1/day, Mo 2/day (Ke derives from Ra);
    // Ma–Sa are not counted, since the pass leaves out most of their grid
    const gridEvals = years * 365.25 * (2 + 2)
    expect(reads).toBeGreaterThanOrEqual(Math.floor(gridEvals / 1000))
    // flipping mid-way stops the computation
    let n = 0
    const later = {
      get aborted(): boolean {
        n += 1
        return n > 20
      },
    }
    expect(code(() => transitLedger(ANY_CHART, DEFAULTS, t0, t0 + years * 365.25, undefined, { signal: later }))).toBe('CANCELLED')
    expect(code(() => saturnCycle({ moonSign: 0, moonLon: 1, lagnaSign: 0 }, t0, t0 + 1, DEFAULTS, { signal: { aborted: true } }))).toBe('CANCELLED')
  })

  it('warnings: UNVERIFIED_RULE for each chosen rule without a verified source (none under the DEFAULTS); true-node grid; topocentric stations', () => {
    const w = (s: CalcSettings, bodies?: PlanetId[]): string[] =>
      transitLedger(ANY_CHART, s, t0, t0 + 5, bodies).warnings.map((x) => `${x.code}:${String(x.data?.['setting'] ?? '')}`)
    const NODES_NOTE = 'UNVERIFIED_RULE:transits.gochara.nodes'
    // §1.5, §11.4 (SCOPE.md ruling 1, 2026-12-08): the DEFAULT `transits.gochara.nodes = 'asSun'` has a verse
    // (Phaladīpikā 26.2, tigmāṃśuvad bhoginau) and raises nothing; the DISPUTED `asSaturn` has none located and raises
    // its note when chosen, and only then
    expect(DEFAULTS.transits.gochara.nodes).toBe('asSun')
    expect(w(DEFAULTS)).toEqual([])
    expect(w(settingsOf({ 'transits.gochara.nodes': 'asSun' }))).toEqual([])
    const SATURN = { 'transits.gochara.nodes': 'asSaturn' } // the node rule without a located verse
    expect(w(settingsOf(SATURN))).toEqual([NODES_NOTE])
    // the note is about the setting, not about the bodies followed (as the other UNVERIFIED_RULE notes)
    expect(w(settingsOf(SATURN), ['Su'])).toEqual([NODES_NOTE])
    expect(w(DEFAULTS, ['Su'])).toEqual([])
    expect(w(settingsOf({ 'transits.sadeSati.basis': 'degreeWindow' }))).toEqual(['UNVERIFIED_RULE:transits.sadeSati.basis'])
    expect(w(settingsOf({ 'transits.kantaka.reference': 'lagna' }))).toEqual(['UNVERIFIED_RULE:transits.kantaka.reference'])
    expect(w(settingsOf({ 'transits.vedha.nodes': 'included' }))).toEqual(['UNVERIFIED_RULE:transits.vedha.nodes'])
    // §1.5 order: the table's, and one UNVERIFIED_RULE per rule in the order sadeSati, kantaka, gochara.nodes, vedha
    expect(
      w(
        settingsOf({
          'transits.sadeSati.basis': 'degreeWindow',
          'transits.kantaka.reference': 'lagna',
          'transits.gochara.nodes': 'asSaturn',
          'transits.vedha.nodes': 'included',
          'core.nodes.type': 'true',
          'core.positions.topocentric': true,
        }),
      ),
    ).toEqual([
      'TRANSIT_TRUE_NODE_GRID:',
      'TRANSIT_TOPOCENTRIC_STATIONS:',
      'UNVERIFIED_RULE:transits.sadeSati.basis',
      'UNVERIFIED_RULE:transits.kantaka.reference',
      NODES_NOTE,
      'UNVERIFIED_RULE:transits.vedha.nodes',
    ])
    const nodesNote = transitLedger(ANY_CHART, settingsOf(SATURN), t0, t0 + 5).warnings[0]
    expect(nodesNote?.code).toBe('UNVERIFIED_RULE')
    expect(nodesNote?.severity).toBe('info')
    expect(nodesNote?.source).toBe('transits §5.2')
    // the message names the rule, the missing verse and the verse it is disputed against (§5.2)
    expect(nodesNote?.message).toMatch(/Rāhu and Ketu as Saturn \(3rd, 6th, 11th/)
    // gocara in IAST (गोचर), as the Transits panel titles it, never the ASCII "Gochara" (strings pass, 2026-12-08)
    expect(nodesNote?.message).toMatch(/^Gocara of Rāhu and Ketu /)
    expect(nodesNote?.message).toContain('no verse for it located')
    expect(nodesNote?.message).toContain('Phaladīpikā 26.2')
    // the whole text transits §1.5 fixes for `asSaturn` (its quoted sentence)
    expect(nodesNote?.message).toBe(
      'Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 judges the nodes like the Sun (3rd, 6th, 10th, 11th).',
    )
    const saturn =(x: Record<string, unknown>): CalcSettings => settingsOf({ ...SATURN, ...x })
    expect(w(TRUE_NODES)).toEqual(['TRANSIT_TRUE_NODE_GRID:'])
    expect(w(saturn({ 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': false }))).toEqual(['TRANSIT_TRUE_NODE_GRID:', NODES_NOTE])
    expect(w(settingsOf({ 'core.nodes.type': 'true' }), ['Su', 'Sa'])).toEqual([])
    // §1.5: stations of Ma–Sa follow the geocentric motion under topocentric positions; the Sun, Moon and nodes have no
    // topocentric stations to explain
    const topo = settingsOf({ 'core.positions.topocentric': true })
    expect(w(TOPO)).toEqual(['TRANSIT_TOPOCENTRIC_STATIONS:'])
    expect(w(saturn({ 'core.positions.topocentric': true }))).toEqual(['TRANSIT_TOPOCENTRIC_STATIONS:', NODES_NOTE])
    expect(w(topo, ['Ve'])).toEqual(['TRANSIT_TOPOCENTRIC_STATIONS:'])
    expect(w(topo, ['Su', 'Mo', 'Ra', 'Ke'])).toEqual([])
    // …and the true nodes when they may turn (fix round 3): their R flag is then the geocentric one too (§2, §3.6)
    const topoTrue = (always: boolean): CalcSettings =>
      settingsOf({ 'core.positions.topocentric': true, 'core.nodes.type': 'true', 'core.nodes.alwaysRetrograde': always })
    expect(w(topoTrue(false), ['Ra', 'Ke'])).toEqual(['TRANSIT_TRUE_NODE_GRID:', 'TRANSIT_TOPOCENTRIC_STATIONS:'])
    expect(w(topoTrue(false), ['Ke'])).toEqual(['TRANSIT_TRUE_NODE_GRID:', 'TRANSIT_TOPOCENTRIC_STATIONS:'])
    expect(w(topoTrue(true), ['Ra', 'Ke'])).toEqual(['TRANSIT_TRUE_NODE_GRID:'])
    expect(w(settingsOf({ 'core.positions.topocentric': true, 'core.nodes.alwaysRetrograde': false }), ['Ra', 'Ke'])).toEqual([])
    expect(w(topoTrue(false), ['Su', 'Mo'])).toEqual([])
    const topoMessage = transitLedger(ANY_CHART, topoTrue(false), t0, t0 + 5, ['Ra']).warnings[1]?.message ?? ''
    // the full text of transits §1.5: IAST nakṣatra and the spec's ASCII apostrophe in "body's" (strings pass, 2026-12-08)
    expect(topoMessage).toBe(
      "Topocentric positions: stations (vakra) and the retrograde state follow each body's geocentric motion, not its topocentric speed, which can change sign near a station; sign and nakṣatra changes use the topocentric longitude.",
    )
    expect(transitLedger(ANY_CHART, TOPO, t0, t0 + 5, ['Ma']).warnings.find((x) => x.code === 'TRANSIT_TOPOCENTRIC_STATIONS')?.message).toBe(topoMessage)
    const trueNodeMessage = transitLedger(ANY_CHART, TRUE_NODES, t0, t0 + 5).warnings[0]?.message ?? ''
    // §3.1: the grid hides a reversal that starts and ends between two samples; a short one that spans a sample is listed
    expect(trueNodeMessage).toContain('begins and ends between two samples is not listed')
    expect(trueNodeMessage).not.toMatch(/shorter than 6 hours are not listed/)
    const all = transitLedger(
      ANY_CHART,
      saturn({ 'transits.sadeSati.basis': 'degreeWindow', 'core.nodes.type': 'true', 'core.positions.topocentric': true }),
      t0,
      t0 + 5,
    ).warnings
    expect(all.map((x) => x.code)).toEqual(['TRANSIT_TRUE_NODE_GRID', 'TRANSIT_TOPOCENTRIC_STATIONS', 'UNVERIFIED_RULE', 'UNVERIFIED_RULE'])
    for (const x of all) {
      expect(x.severity).toBe('info')
      expect(x.source).toMatch(/^transits §/)
      expect(x.message.length).toBeGreaterThan(20)
    }
  })

  it('the nodes take the Sun’s row by default (PD 26.2); Saturn’s only when chosen, and its vedha only with node vedha, as the catalogue says (§5.2, §5.4, §9)', () => {
    // DEFAULT `transits.gochara.nodes = 'asSun'`: Phaladīpikā 26.2, tigmāṃśuvad bhoginau ("Rahu and Ketu are similar to
    // the Sun", Sastri tr., Adhyāya XXVI śloka 2), per SCOPE.md ruling 1 (2026-12-08). `asSaturn` (plan-fixes E13 item 3,
    // NORTH-STAR §2.23 ★; no verse located) is the DISPUTED variant.
    expect(DEFAULTS.transits.gochara.nodes).toBe('asSun')
    // Hand-derived from Phaladīpikā 26.2 (the Sun favourable in the 3rd, 6th, 10th, 11th; Saturn in the 3rd, 6th, 11th),
    // 26.3 (the Sun's pair 11→5; the Sun not obstructed by Saturn), 26.5 (Saturn's pair 11→5; Saturn not obstructed by
    // the Sun; Mars has no exemption) and 26.3–26.8 (vedha for the seven grahas only, so the nodes have none under the
    // DEFAULT `transits.vedha.nodes = 'excluded'`); with node vedha a node takes T(node)'s pairs and exemptions and never
    // obstructs the other node (§5.4). Natal Moon in Aries (0): Rāhu in Aquarius (10) is in the 11th; Leo (4), the 5th,
    // holds the Sun, Mars and Ketu.
    const natal = { moonSign: 0, lagnaSign: 0 }
    const signs = { Su: 4, Mo: 1, Ma: 4, Me: 1, Ju: 1, Ve: 1, Sa: 1, Ra: 10, Ke: 4 }
    const saturn = settingsOf({ 'transits.gochara.nodes': 'asSaturn' })
    const sunIncluded = settingsOf({ 'transits.vedha.nodes': 'included' })
    const saturnIncluded = settingsOf({ 'transits.gochara.nodes': 'asSaturn', 'transits.vedha.nodes': 'included' })
    const rahu = (s: CalcSettings, at = signs): unknown => gochara(natal, at, s).find((r) => r.body === 'Ra')
    // without node vedha Rāhu in the 11th is favourable under either row (every graha is good there) and has no vedha
    // house, Mars there or not
    const plain = { houseFromMoon: 11, favourable: true, vedhaHouse: null, vedhaBy: [], obstructed: false }
    expect(rahu(DEFAULTS)).toMatchObject(plain)
    expect(rahu(saturn)).toMatchObject(plain)
    // with node vedha, as the Sun: the Sun's pair 11→5, exempt from Saturn only, so the Sun and Mars obstruct; Ketu never
    expect(rahu(sunIncluded)).toMatchObject({ houseFromMoon: 11, favourable: true, vedhaHouse: 5, vedhaBy: ['Su', 'Ma'], obstructed: true })
    // as Saturn: Saturn's pair 11→5 and its exemption from the Sun; Mars obstructs, Ketu never
    expect(rahu(saturnIncluded)).toMatchObject({ houseFromMoon: 11, favourable: true, vedhaHouse: 5, vedhaBy: ['Ma'], obstructed: true })
    // the 10th tells the two rules apart: the Sun's row has a 10th, Saturn's has not (PD 26.2); Rāhu in Capricorn (9)
    const tenth = { ...signs, Ra: 9, Ke: 3 }
    expect(rahu(DEFAULTS, tenth)).toMatchObject({ houseFromMoon: 10, favourable: true })
    expect(rahu(saturn, tenth)).toMatchObject({ houseFromMoon: 10, favourable: false })
    // the ledger marks the node rule when `asSaturn` is chosen, and only then (§1.5; SCOPE.md ruling 1): no verse for it
    // located; the DEFAULT `asSun` has one (PD 26.2) and no note
    const nodeNotes = (s: CalcSettings): number =>
      transitLedger(ANY_CHART, s, t0, t0 + 5).warnings.filter((x) => x.code === 'UNVERIFIED_RULE' && x.data?.['setting'] === 'transits.gochara.nodes').length
    expect([DEFAULTS, sunIncluded, saturn, saturnIncluded].map(nodeNotes)).toEqual([0, 0, 1, 1])
    // the settings SCHEMA lists the DEFAULT first (§9 "Values (DEFAULT first)"; SCOPE.md ruling 1: `asSun`, then the
    // DISPUTED `asSaturn`), and so does the settings catalogue, which also states the same vedha condition for `asSaturn`
    expect(schemaAt(CALC_SETTINGS_SCHEMA, 'transits.gochara.nodes')).toEqual({ kind: 'enum', values: ['asSun', 'asSaturn'] })
    const meta = TRANSITS_META.find((m) => m.technical.key === 'transits.gochara.nodes')
    expect(meta?.options?.map((o) => o.value)).toEqual(['asSun', 'asSaturn'])
    const opt = meta?.options?.find((o) => o.value === 'asSaturn')
    expect(opt?.note).toContain('with node vedha, Saturn’s vedha pairs and its exemption from the Sun')
  })

  it('the ledger of a computed chart equals transitLedger on its input (same settings snapshot)', () => {
    const chart = computeChart(ANY_CHART, TOPO, { sensitivity: false })
    const a = transitLedgerForChart(chart, t0, t0 + 20)
    const b = transitLedger(ANY_CHART, TOPO, t0, t0 + 20)
    expect(a).toEqual(b)
    expect(a.natal).toEqual({ moonSign: chart.bodies.Mo.sign, moonLon: chart.bodies.Mo.lon, lagnaSign: chart.lagna.sign })
  })
})

