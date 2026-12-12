/**
 * SU1 `synodicCycle` (docs/spec/redesign/IR-SU.md §9 items 2–8): invariance over a cycle, agreement with the transit
 * ledger's stations and with the chart's combustion flag, the structure of every cycle of 2020–2030, refusals, the
 * unknown birth time, the frames (topocentric, kālāṃśa), and the cross-check section `synodic-ext` (§8.1). The external
 * vectors (§9 item 1) are in synodic-vectors.test.ts.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, SynodicCycle, SynodicEvent } from '@shared/types'
import { computeChartForInstant } from '@engine/chart'
import { combustionOrbs } from '@engine/dignity'
import { ephemerisRange, siderealPosition, sweDeltaTSeconds } from '@engine/ephemeris'
import { placeGeo, signedDiff } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { DUMP_EXT } from '@engine/dumpExt'
import { synodicExtDump } from '@engine/dumpExt/synodic'
import { SYNODIC_BODIES, SYNODIC_SOURCE, synodicCycle, type SynodicBody } from '@engine/synodic'
import { transitLedger } from '@engine/transits'
import { prng } from '../sensitivity/helpers'
import { ANY_CHART, initEphe, iso, jdOfUtc } from '../transits/helpers'

initEphe()

type Kind = SynodicEvent['kind']
const GEO = DEFAULT_CALC_SETTINGS
const TOPO = mergeCalcSettings({ core: { positions: { topocentric: true } } })
const KALAMSHA = mergeCalcSettings({ core: { combustion: { measure: 'kalamsha' } } })
const patched = (patch: DeepPartial<CalcSettings>): CalcSettings => mergeCalcSettings(patch)

const T2020 = jdOfUtc('2020-01-01T00:00:00Z')
const T2030 = jdOfUtc('2030-01-01T00:00:00Z')
const T2026 = jdOfUtc('2026-06-01T00:00:00Z')
const ONE_SECOND = 1 / 86400

const inner = (b: SynodicBody): boolean => b === 'Me' || b === 'Ve'
const cycleOf = (body: SynodicBody, jdUt: number, settings: CalcSettings = GEO, input: ChartInput = ANY_CHART): SynodicCycle =>
  synodicCycle({ input, settings, body, jdUt })

/** The cycles that meet [t0, t1), in order. */
function cyclesOver(body: SynodicBody, t0: number, t1: number, settings: CalcSettings = GEO, input: ChartInput = ANY_CHART): SynodicCycle[] {
  const out = [cycleOf(body, t0, settings, input)]
  for (let c = out[0] as SynodicCycle; c.end < t1; ) {
    c = cycleOf(body, c.end, settings, input)
    out.push(c)
  }
  return out
}

const decades = new Map<string, SynodicCycle[]>()
/** Every cycle of 2020–2030 of a body under the default (or topocentric) settings, computed once. */
function decade(body: SynodicBody, settings: CalcSettings = GEO): SynodicCycle[] {
  const key = `${body}:${settings === GEO ? 'geo' : settings === TOPO ? 'topo' : 'other'}`
  const hit = decades.get(key)
  if (hit !== undefined) return hit
  const cycles = cyclesOver(body, T2020, T2030, settings)
  decades.set(key, cycles)
  return cycles
}

const withoutLegAt = (c: SynodicCycle): Omit<SynodicCycle, 'legAt'> => {
  const { legAt: _legAt, ...rest } = c
  return rest
}

function codeOf(f: () => unknown): string {
  try {
    f()
  } catch (e) {
    return String((e as { code?: unknown }).code)
  }
  return 'no error'
}

/** e in the chart frame (§0.3), from the ephemeris directly. */
const elongationAt = (body: SynodicBody, t: number, settings: CalcSettings = GEO, input: ChartInput = ANY_CHART): number => {
  const geo = settings.core.positions.topocentric ? placeGeo(input.place) : null
  return signedDiff(siderealPosition(t, body, settings, geo).lon, siderealPosition(t, 'Su', settings, geo).lon)
}

/** §2.11: the order of the §2.2 events in every cycle. */
const ORDER: Record<SynodicBody, Kind[]> = {
  Mo: ['conj', 'opposition'],
  Ma: ['conj', 'stationRetro', 'opposition', 'stationDirect'],
  Ju: ['conj', 'stationRetro', 'opposition', 'stationDirect'],
  Sa: ['conj', 'stationRetro', 'opposition', 'stationDirect'],
  Me: ['conjSup', 'maxElongEast', 'stationRetro', 'conjInf', 'stationDirect', 'maxElongWest'],
  Ve: ['conjSup', 'maxElongEast', 'stationRetro', 'conjInf', 'stationDirect', 'maxElongWest'],
}
const isFlip = (k: Kind): boolean => k === 'asta' || k === 'udaya'
const isStation = (k: Kind): boolean => k === 'stationRetro' || k === 'stationDirect'
const isElongation = (k: Kind): boolean => k === 'maxElongEast' || k === 'maxElongWest'

describe('IR-SU §9 item 2: invariance over a cycle', () => {
  for (const body of SYNODIC_BODIES) {
    it(`${body}: 40 random request instants of one cycle get one reply, legAt aside`, () => {
      const c = cycleOf(body, T2026)
      const r = prng(0x5a1 + SYNODIC_BODIES.indexOf(body))
      const instants = [c.start, ...Array.from({ length: 39 }, () => c.start + (c.end - c.start) * r())]
      for (const t of instants) {
        const x = cycleOf(body, t)
        expect(withoutLegAt(x), `${body} at ${iso(t)}`).toStrictEqual(withoutLegAt(c))
        const leg = x.legs.find((l) => l.t0 <= t && t < l.t1)
        expect(x.legAt, `legAt at ${iso(t)}`).toBe(inner(body) ? leg?.leg : null)
      }
    })
  }
})

describe('IR-SU §9 item 3: the stations are the ledger stations, bit for bit', () => {
  // a window starting on an integer JD, so that the ledger's grid is SU1's (§2.2 item 2); 800 days hold a Mars loop
  const t0 = 2461041
  const t1 = t0 + 800
  for (const [frame, settings] of [
    ['geocentric', GEO],
    ['topocentric', TOPO],
  ] as const) {
    it(`${frame}: Ma, Me, Ju, Ve and Sa over JD_UT ${t0} … ${t1}`, () => {
      const ledger = transitLedger(ANY_CHART, settings, t0, t1, ['Ma', 'Me', 'Ju', 'Ve', 'Sa'])
      for (const body of ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
        const fromLedger = ledger.events
          .filter((x) => x.kind === 'station' && x.body === body)
          .map((x) => [x.kind === 'station' ? x.station : '', x.jdUt])
        const fromSu1 = cyclesOver(body, t0, t1, settings)
          .flatMap((c) => c.events)
          .filter((x) => isStation(x.kind) && t0 < x.jdUt && x.jdUt < t1)
          .map((x) => [x.kind === 'stationRetro' ? 'retrograde' : 'direct', x.jdUt])
        expect(fromLedger.length, `${body}: ledger stations`).toBeGreaterThan(0)
        expect(fromSu1, `${body}`).toStrictEqual(fromLedger)
      }
    })
  }
})

describe('IR-SU §9 item 4: asta and udaya against the chart (2020–2030, within 1 s)', () => {
  const place = ANY_CHART.place
  const combustAt = (body: SynodicBody, jdUt: number): boolean | undefined =>
    computeChartForInstant(
      { id: 'synodic', jd_ut: jdUt, lat: place.lat, lon: place.lon, alt: place.elevation ?? 0, tz_offset_hours: 5.5 },
      GEO,
      sweDeltaTSeconds,
      { sensitivity: false },
    ).dignity.combustion[body].combust
  for (const body of SYNODIC_BODIES) {
    it(`${body}: dignity.combustion.${body}.combust flips between t − 1 s and t + 1 s`, { timeout: 60_000 }, () => {
      const flips = decade(body)
        .flatMap((c) => c.events)
        .filter((x) => isFlip(x.kind) && x.jdUt >= T2020 && x.jdUt < T2030)
      expect(flips.length).toBeGreaterThan(0)
      for (const x of flips) {
        const before = combustAt(body, x.jdUt - ONE_SECOND)
        const after = combustAt(body, x.jdUt + ONE_SECOND)
        expect([before, after], `${x.id} at ${iso(x.jdUt)}`).toEqual(x.kind === 'asta' ? [false, true] : [true, false])
      }
    })
  }
})

describe('IR-SU §9 item 5: the structure of every cycle of 2020–2030', () => {
  for (const body of SYNODIC_BODIES) {
    it(`${body}: events, ids, legs and arcs`, () => {
      const cycles = decade(body)
      const orbs = combustionOrbs(body, GEO)
      const ids = new Set<string>()
      cycles.forEach((c, i) => {
        const at = `${body} cycle from ${iso(c.start)}`
        expect(c.body).toBe(body)
        expect(c.source).toBe(SYNODIC_SOURCE)
        if (i > 0) expect(c.start, `${at}: starts where the previous ends`).toBe(cycles[i - 1]?.end)
        // events: the §2.11 order, within [start, end), sorted, the start conjunction first
        expect(c.events.filter((x) => !isFlip(x.kind)).map((x) => x.kind), at).toEqual(ORDER[body])
        expect(c.events[0]?.jdUt).toBe(c.start)
        for (const [j, x] of c.events.entries()) {
          expect(x.jdUt >= c.start && x.jdUt < c.end, `${x.id} in [start, end)`).toBe(true)
          if (j > 0) expect(x.jdUt, `${x.id} sorted`).toBeGreaterThanOrEqual(c.events[j - 1]?.jdUt ?? NaN)
          expect(x.e, `${x.id}: e in the chart frame`).toBe(elongationAt(body, x.jdUt))
          expect(ids.has(x.id), `${x.id} unique`).toBe(false)
          ids.add(x.id)
        }
        // ids: P.K.kind.n, K the left grid point of the start's grid interval, n the count of earlier same-kind events
        const K = Math.ceil(c.start) - 1
        const seen = new Map<Kind, number>()
        for (const x of c.events) {
          const n = seen.get(x.kind) ?? 0
          seen.set(x.kind, n + 1)
          expect(x.id).toBe(`${body}.${K}.${x.kind}.${n}`)
        }
        // §2.5: e = 0 at a conjunction and ±180 at an opposition, to within |r|·1 ms
        for (const x of c.events.filter((y) => y.kind.startsWith('conj'))) expect(Math.abs(x.e), x.id).toBeLessThan(1.7e-7)
        for (const x of c.events.filter((y) => y.kind === 'opposition')) expect(180 - Math.abs(x.e), x.id).toBeLessThan(1e-7)
        // legs tile [start, end); sweeps
        expect(c.legs[0]?.t0).toBe(c.start)
        expect(c.legs.at(-1)?.t1).toBe(c.end)
        c.legs.forEach((l, j) => {
          if (j > 0) expect(l.t0).toBe(c.legs[j - 1]?.t1)
          expect([l.e0, l.e1]).toStrictEqual([elongationAt(body, l.t0), elongationAt(body, l.t1)])
        })
        if (inner(body)) {
          expect(c.legs.map((l) => [l.leg, l.sense])).toEqual([
            ['far', 'east'],
            ['near', 'west'],
            ['far', 'east'],
          ])
          expect(c.legs[0]?.t1).toBe(c.events.find((x) => x.kind === 'maxElongEast')?.jdUt)
          expect(c.legs[1]?.t1).toBe(c.events.find((x) => x.kind === 'maxElongWest')?.jdUt)
          expect(Math.abs(c.legs.reduce((s, l) => s + l.sweep, 0)), `${at}: the sweeps add to about 0`).toBeLessThan(1e-6)
          for (const a of c.arcs) expect(c.legs.some((l) => l.t0 <= a.t0 && a.t1 <= l.t1), `${at}: ${a.kind} arc in one leg`).toBe(true)
        } else {
          expect(c.legs.map((l) => [l.leg, l.sense])).toEqual([[null, body === 'Mo' ? 'east' : 'west']])
          expect(Math.abs((c.legs[0]?.sweep ?? NaN) - (body === 'Mo' ? 360 : -360)), `${at}: sweep`).toBeLessThan(1e-6)
          expect(c.legAt).toBeNull()
        }
        // asta and udaya alternate from C(start) (combust: §2.4 item 7), with |e| the orb of the motion
        const flips = c.events.filter((x) => isFlip(x.kind))
        flips.forEach((x, j) => expect(x.kind, `${x.id}`).toBe(j % 2 === 0 ? 'udaya' : 'asta'))
        const vakra = c.arcs.filter((a) => a.kind === 'vakra')
        for (const x of flips) {
          const retro = vakra.some((a) => a.t0 <= x.jdUt && x.jdUt < a.t1)
          expect(Math.abs(Math.abs(x.e) - (retro ? orbs.retrograde : orbs.direct)), `${x.id}: |e| = orb`).toBeLessThan(1e-6)
        }
        // asta arcs: from start (clipped) and each asta to the next udaya, the last to end (clipped)
        const asta = c.arcs.filter((a) => a.kind === 'asta')
        const bounds = [c.start, ...flips.map((x) => x.jdUt), c.end]
        const expectedAsta: { t0: number | undefined; t1: number | undefined; clipStart: boolean; clipEnd: boolean }[] = []
        for (let j = 0; j + 1 < bounds.length; j += 2) {
          expectedAsta.push({ t0: bounds[j], t1: bounds[j + 1], clipStart: j === 0, clipEnd: j + 2 === bounds.length })
        }
        expect(asta.map((a) => ({ t0: a.t0, t1: a.t1, clipStart: a.clipStart, clipEnd: a.clipEnd })), `${at}: asta arcs`).toEqual(expectedAsta)
        // vakra arcs: from each stationRetro to the next stationDirect, inside the cycle (§2.11)
        const stations = c.events.filter((x) => isStation(x.kind))
        const expectedVakra = body === 'Mo' ? [] : [{ t0: stations[0]?.jdUt, t1: stations[1]?.jdUt, clipStart: false, clipEnd: false }]
        expect(vakra.map((a) => ({ t0: a.t0, t1: a.t1, clipStart: a.clipStart, clipEnd: a.clipEnd })), `${at}: vakra arcs`).toEqual(expectedVakra)
        for (const a of c.arcs) expect([a.e0, a.e1]).toStrictEqual([elongationAt(body, a.t0), elongationAt(body, a.t1)])
        const sorted = [...c.arcs].sort((x, y) => x.t0 - y.t0 || (x.kind === y.kind ? 0 : x.kind === 'asta' ? -1 : 1))
        expect(c.arcs, `${at}: arcs by t0, asta first`).toStrictEqual(sorted)
      })
    })
  }

  it('§2.7 pairing: with orbs that switch at a station (§8.3 patch 3) the events still alternate, 2020–2030', () => {
    const settings = patched({ core: { combustion: { orbs: { Me: { direct: 15, retrograde: 12 }, Ve: { direct: 29, retrograde: 8 } } } } })
    for (const body of ['Me', 'Ve'] as const) {
      let switches = 0
      for (const c of cyclesOver(body, T2020, T2030, settings)) {
        const at = `${body} cycle from ${iso(c.start)}`
        // combust at start (|e(start)| < 2e-7, §2.4 item 7), so the flips run udaya, asta, udaya, …
        const flips = c.events.filter((x) => isFlip(x.kind))
        flips.forEach((x, j) => expect(x.kind, `${at}: ${x.id}`).toBe(j % 2 === 0 ? 'udaya' : 'asta'))
        // direct at start (the superior conjunction), so the stations run stationRetro, stationDirect
        const stations = c.events.filter((x) => isStation(x.kind))
        expect(stations.map((x) => x.kind), at).toEqual(['stationRetro', 'stationDirect'])
        switches += flips.filter((x) => stations.some((s) => s.jdUt === x.jdUt)).length
        // each asta arc from start or an asta to the next udaya or end (both orbs below every greatest elongation of
        // the decade: no cut at a leg end)
        const bounds = [c.start, ...flips.map((x) => x.jdUt), c.end]
        const expected: [number | undefined, number | undefined][] = []
        for (let j = 0; j + 1 < bounds.length; j += 2) expected.push([bounds[j], bounds[j + 1]])
        expect(c.arcs.filter((a) => a.kind === 'asta').map((a) => [a.t0, a.t1]), `${at}: asta arcs`).toEqual(expected)
        expect(c.arcs.filter((a) => a.kind === 'vakra').map((a) => [a.t0, a.t1]), `${at}: vakra arc`).toEqual([[stations[0]?.jdUt, stations[1]?.jdUt]])
      }
      expect(switches, `${body}: the decade has orb switches at a station`).toBeGreaterThan(0)
    }
  })

  it('§2.4 item 5: orb 0 gives no asta, udaya or asta arc', () => {
    const c = cycleOf('Me', T2026, patched({ core: { combustion: { orbs: { Me: { direct: 0, retrograde: 0 } } } } }))
    expect(c.events.filter((x) => isFlip(x.kind))).toEqual([])
    expect(c.arcs.filter((a) => a.kind === 'asta')).toEqual([])
  })

  it('§2.7: an orb above both greatest elongations gives one asta arc per leg, cut at the leg ends without clips', () => {
    const c = cycleOf('Me', T2026, patched({ core: { combustion: { orbs: { Me: { direct: 30, retrograde: 30 } } } } }))
    expect(c.events.filter((x) => isFlip(x.kind))).toEqual([])
    const asta = c.arcs.filter((a) => a.kind === 'asta')
    expect(asta.map((a) => [a.t0, a.t1, a.clipStart, a.clipEnd])).toEqual(c.legs.map((l, j) => [l.t0, l.t1, j === 0, j === 2]))
  })
})

describe('IR-SU §9 item 6: refusals', () => {
  const req = (patch: Partial<Parameters<typeof synodicCycle>[0]>): Parameters<typeof synodicCycle>[0] => ({
    input: ANY_CHART,
    settings: GEO,
    body: 'Me',
    jdUt: T2026,
    ...patch,
  })

  it('Su, Ra and Ke: INVALID_INPUT', () => {
    for (const body of ['Su', 'Ra', 'Ke'] as const) expect(codeOf(() => synodicCycle(req({ body }))), body).toBe('INVALID_INPUT')
  })

  it('a non-finite instant: INVALID_INPUT', () => {
    for (const jdUt of [NaN, Infinity, -Infinity]) expect(codeOf(() => synodicCycle(req({ jdUt }))), String(jdUt)).toBe('INVALID_INPUT')
  })

  it('invalid settings: INVALID_SETTINGS', () => {
    const bad = { ...GEO, core: { ...GEO.core, combustion: { ...GEO.core.combustion, saturnOrb: 17 } } } as unknown as CalcSettings
    expect(codeOf(() => synodicCycle(req({ settings: bad })))).toBe('INVALID_SETTINGS')
  })

  it('a raised signal: CANCELLED, before the first evaluation and during the scan', () => {
    expect(codeOf(() => synodicCycle(req({}), { signal: { aborted: true } }))).toBe('CANCELLED')
    let polls = 0
    const raisedAfterStart = {
      get aborted(): boolean {
        polls += 1
        return polls > 1
      },
    }
    expect(codeOf(() => synodicCycle(req({ body: 'Ve' }), { signal: raisedAfterStart }))).toBe('CANCELLED')
    expect(polls).toBe(2)
  })

  it('the ephemeris range: Mars near either end is DATE_OUT_OF_RANGE; 2379200 and 2597500 are served', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    for (const jdUt of [jdUtMin + 100, jdUtMax - 10]) {
      let message = ''
      try {
        synodicCycle(req({ body: 'Ma', jdUt }))
      } catch (e) {
        expect((e as { code?: unknown }).code, `Ma at ${jdUt}`).toBe('DATE_OUT_OF_RANGE')
        message = (e as Error).message
      }
      expect(message).toBe(`The synodic cycle of Ma at JD_UT ${jdUt} reaches beyond the ephemeris range JD_UT ${jdUtMin}..${jdUtMax}`)
    }
    for (const jdUt of [2379200, 2597500]) {
      const c = synodicCycle(req({ body: 'Ma', jdUt }))
      expect(c.start <= jdUt && jdUt < c.end, `Ma at ${jdUt}`).toBe(true)
      expect(c.start).toBeGreaterThan(jdUtMin)
      expect(c.end).toBeLessThan(jdUtMax)
    }
  })
})

describe('IR-SU §9 item 7: the birth time does not matter (§4)', () => {
  const unknown: ChartInput = { ...ANY_CHART, timeKnown: false }
  const otherTime: ChartInput = { ...ANY_CHART, dateTime: { ...ANY_CHART.dateTime, hour: 23, minute: 59, second: 59 } }
  for (const [frame, settings] of [
    ['geocentric', GEO],
    ['topocentric', TOPO],
  ] as const) {
    it(`${frame}: the same reply with timeKnown false and with any birth time`, () => {
      for (const body of SYNODIC_BODIES) {
        const known = cycleOf(body, T2026, settings)
        expect(cycleOf(body, T2026, settings, unknown), body).toStrictEqual(known)
        expect(cycleOf(body, T2026, settings, otherTime), body).toStrictEqual(known)
      }
    })
  }
})

describe('IR-SU §9 item 8: frames', () => {
  for (const body of ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
    it(`${body}: under topocentric settings the stations and greatest elongations are the geocentric ones, bit for bit (2020–2030)`, () => {
      const pick = (cycles: SynodicCycle[]): [Kind, number][] =>
        cycles
          .flatMap((c) => c.events)
          .filter((x) => (isStation(x.kind) || isElongation(x.kind)) && x.jdUt >= T2020 && x.jdUt < T2030)
          .map((x) => [x.kind, x.jdUt])
      const geo = pick(decade(body))
      expect(geo.length).toBeGreaterThan(0)
      expect(pick(decade(body, TOPO))).toStrictEqual(geo)
    })
  }

  // §2.11: the five observers of the first survey, and the observers where the global grid of 2 664 found each maximum
  // (Me 0° N 20° E, Ve 0° N 30° E, the Moon 5° N 65° W); elevation 0
  const observers: ChartInput[] = [
    [0, 0],
    [28.6, 77.2],
    [60, 18.95],
    [-45, -70],
    [78.2, 15.6],
    [0, 20],
    [0, 30],
    [5, -65],
  ].map(([lat = 0, lon = 0]) => ({ ...ANY_CHART, place: { name: `${lat} ${lon}`, lat, lon, elevation: 0, tz: 'UTC' } }))
  // §2.11: the bound, the grid's maximum (each test must reach 98 % of it, so that a bound that holds only at a few
  // observers cannot pass) and, for the overshoot, the window ±days around the greatest elongation, where the
  // geocentric fall of |e| exceeds the parallax ceiling, so that no overshoot lies outside it
  for (const [body, bound, gridMax, days] of [
    ['Me', 0.0007, 0.00065, 1],
    ['Ve', 0.005, 0.0045, 2.5],
  ] as const) {
    it(`${body}: the topocentric e near a greatest elongation exceeds the lane end by at most ${bound}° (2020–2030)`, { timeout: 180_000 }, () => {
      let worst = 0
      for (const input of observers) {
        for (const c of cyclesOver(body, T2020, T2030, TOPO, input)) {
          for (const l of c.legs.slice(0, 2)) {
            // the lane end: e at the greatest elongation; sampled every 15 min around it
            const end = Math.abs(l.e1)
            for (let k = -96 * days; k <= 96 * days; k += 1) worst = Math.max(worst, Math.abs(elongationAt(body, l.t1 + k / 96, TOPO, input)) - end)
          }
        }
      }
      expect(worst, 'the grid maximum, reproduced').toBeGreaterThanOrEqual(0.98 * gridMax)
      expect(worst).toBeLessThanOrEqual(bound)
    })
  }

  it('Mo: the topocentric conjunction lies within 2.0 h of the geocentric one (2020–2030)', { timeout: 180_000 }, () => {
    const geo = decade('Mo').map((c) => c.start)
    let worst = 0
    for (const input of observers) {
      for (const c of cyclesOver('Mo', T2020, T2030, TOPO, input)) {
        const hours = Math.min(...geo.map((g) => Math.abs(c.start - g))) * 24
        worst = Math.max(worst, hours)
      }
    }
    expect(worst, 'the grid maximum, 1.993 h, reproduced').toBeGreaterThanOrEqual(0.98 * 1.993)
    expect(worst).toBeLessThanOrEqual(2.0)
  })

  for (const body of SYNODIC_BODIES) {
    it(`${body}: under kālāṃśa no asta, udaya or asta arc; everything else as under the longitude measure`, () => {
      for (const t of [T2020, T2026]) {
        const lon = cycleOf(body, t)
        const kal = cycleOf(body, t, KALAMSHA)
        expect(kal.events.filter((x) => isFlip(x.kind))).toEqual([])
        expect(kal.arcs.filter((a) => a.kind === 'asta')).toEqual([])
        expect(kal).toStrictEqual({
          ...lon,
          events: lon.events.filter((x) => !isFlip(x.kind)),
          arcs: lon.arcs.filter((a) => a.kind === 'vakra'),
        })
      }
    })
  }
})

describe('IR-SU §8.1: the cross-check section synodic-ext', () => {
  const dumpAt = (jdUt: number, settings: CalcSettings = GEO) => {
    const place = ANY_CHART.place
    const chart = computeChartForInstant(
      { id: 'synodic-ext', jd_ut: jdUt, lat: place.lat, lon: place.lon, alt: place.elevation ?? 0, tz_offset_hours: 5.5 },
      settings,
      sweDeltaTSeconds,
      { sensitivity: false },
    )
    return { chart, dump: synodicExtDump({ id: 'synodic-ext', chart, dumpSettings: undefined, case: null }) }
  }

  it('is registered under its key', () => {
    expect(DUMP_EXT['synodic-ext']).toBe(synodicExtDump)
  })

  for (const [frame, settings] of [
    ['geocentric', GEO],
    ['topocentric', TOPO],
  ] as const) {
    it(`${frame}: the six cycles at the case's instant, in the spec's order and key order, as SU1 replies`, () => {
      const { chart, dump } = dumpAt(T2026 + 0.37, settings)
      expect(Object.keys(dump)).toEqual(['jd_ut', 'cycles'])
      expect(dump.jd_ut).toBe(chart.time.jdUt)
      expect(dump.cycles.map((c) => c.body)).toEqual([...SYNODIC_BODIES])
      for (const row of dump.cycles) {
        if ('error' in row) throw new Error(`${row.body}: ${row.error}`)
        const c = synodicCycle({ input: chart.input, settings: chart.settings, body: row.body, jdUt: chart.time.jdUt })
        expect(Object.keys(row)).toEqual(['body', 'start_jd', 'end_jd', 'leg_at', 'legs', 'events', 'arcs'])
        expect([row.start_jd, row.end_jd, row.leg_at]).toStrictEqual([c.start, c.end, c.legAt])
        expect(row.legs).toStrictEqual(c.legs.map((l) => ({ leg: l.leg, t0_jd: l.t0, t1_jd: l.t1, e0: l.e0, e1: l.e1, sweep: l.sweep, sense: l.sense })))
        expect(row.events).toStrictEqual(c.events.map((x) => ({ id: x.id, kind: x.kind, t_jd: x.jdUt, e: x.e, lon: x.lon })))
        expect(row.arcs).toStrictEqual(
          c.arcs.map((a) => ({ kind: a.kind, t0_jd: a.t0, t1_jd: a.t1, e0: a.e0, e1: a.e1, clip_start: a.clipStart, clip_end: a.clipEnd })),
        )
      }
      expect(JSON.parse(JSON.stringify(dump))).toStrictEqual(dump)
    })
  }

  it('§8.1 Errors: an error other than DATE_OUT_OF_RANGE fails the section instead of becoming a row', () => {
    const { chart } = dumpAt(T2026)
    const combustion = { ...chart.settings.core.combustion, saturnOrb: 17 }
    const invalid = { ...chart, settings: { ...chart.settings, core: { ...chart.settings.core, combustion } } } as unknown as ChartResult
    expect(codeOf(() => synodicExtDump({ id: 'synodic-ext', chart: invalid, dumpSettings: undefined, case: null }))).toBe('INVALID_SETTINGS')
  })

  it('a cycle beyond the ephemeris range is the error code alone, the others are served', () => {
    // 400 days before the range ends: a lunation fits, the Venus cycle around it (576–592 days, §2.11) does not
    const { chart, dump } = dumpAt(ephemerisRange().jdUtMax - 400)
    const refused = dump.cycles.filter((row) => 'error' in row).map((row) => row.body)
    expect(refused).toContain('Ve')
    expect(refused).not.toContain('Mo')
    for (const row of dump.cycles) {
      const code = codeOf(() => synodicCycle({ input: chart.input, settings: chart.settings, body: row.body, jdUt: chart.time.jdUt }))
      if ('error' in row) expect([row, code]).toStrictEqual([{ body: row.body, error: 'DATE_OUT_OF_RANGE' }, 'DATE_OUT_OF_RANGE'])
      else expect(code, row.body).toBe('no error')
    }
  })
})
