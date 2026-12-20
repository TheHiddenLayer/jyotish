/**
 * SU1 `synodicCycle` (docs/spec/redesign/IR-SU.md §9 items 2–8, 10): invariance over a cycle, agreement with the
 * transit ledger's stations and with the chart's combustion flag, the structure of every cycle of 2020–2030, refusals,
 * the unknown birth time, the frames (topocentric, kālāṃśa), and the cross-check section `synodic-ext` (§8.1); SU2's
 * leg sense of SU1's six grahas (§4.1, §9 item 11); the engine's side of Request 14's C days (§9 item 12); and Request
 * 14's cost (1), the Pañcāṅga day's window W at the span's ends (§9 item 13). The external vectors (§9 item 1) are in
 * synodic-vectors.test.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, ElongSense, Place, PlanetId, SynodicCycle, SynodicEvent } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, computeChartForInstant } from '@engine/chart'
import { combustionOrbs } from '@engine/dignity'
import { ephemerisRange, siderealPosition, sunriseOnCivilDate, sweDeltaTSeconds } from '@engine/ephemeris'
import { dateLineShift, placeGeo, signedDiff } from '@engine/math'
import { dayPanchanga } from '@engine/panchanga'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { DUMP_EXT } from '@engine/dumpExt'
import { synodicExtDump } from '@engine/dumpExt/synodic'
import { transitSeries } from '@engine/series'
import { legSense, SYNODIC_BODIES, SYNODIC_SOURCE, synodicCycle, type SynodicBody } from '@engine/synodic'
import { ONE_MS_DAYS, transitLedger } from '@engine/transits'
import { prng } from '../sensitivity/helpers'
import { ANY_CHART, initEphe, iso, jdOfUtc } from '../transits/helpers'

// SU2 hands legSense the points of §4.1 item 1; the range-end test of §9 item 11 reads them from this pass-through spy
vi.mock('@engine/synodic', async (importOriginal) => {
  const m = await importOriginal<typeof import('@engine/synodic')>()
  return { ...m, legSense: vi.fn(m.legSense) }
})
const legSenseCalls = vi.mocked(legSense)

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
/** Every cycle of 2020–2030 of a body under the default (geocentric) or the topocentric settings, computed once. */
function decade(body: SynodicBody, frame: 'geo' | 'topo' = 'geo'): SynodicCycle[] {
  const key = `${body}:${frame}`
  const hit = decades.get(key)
  if (hit !== undefined) return hit
  const cycles = cyclesOver(body, T2020, T2030, frame === 'geo' ? GEO : TOPO)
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

/** r(t) of §0.2: the geocentric speed of P minus the Sun's, °/day. */
const rateAt = (body: SynodicBody, t: number): number =>
  siderealPosition(t, body, GEO, null).speedLon - siderealPosition(t, 'Su', GEO, null).speedLon

const refused = (body: SynodicBody, t: number, settings: CalcSettings = GEO, input: ChartInput = ANY_CHART): boolean =>
  codeOf(() => cycleOf(body, t, settings, input)) === 'DATE_OUT_OF_RANGE'
/** The unknown-time window of a New Delhi birth on the date (IST). */
const birthDay = (year: number, month: number, day: number): { U0: number; U1: number } => {
  const input: ChartInput = { ...ANY_CHART, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }
  const w = computeChart(input, GEO).unknownTime?.window
  if (w === undefined) throw new Error(`${year}-${month}-${day}: no unknown-time window`)
  return { U0: w.start, U1: w.end }
}

/**
 * §2.5: the side of e at a conjunction or an opposition, `east` at the bracket's right end (`refine` returns it): e ≥ 0
 * at a conjSup and the Moon's conj, e < 0 at a conjInf and the conj of Ma, Ju and Sa; e ≈ −180 at the Moon's opposition
 * (e rises through +180 and wraps), e ≈ +180 at that of Ma, Ju and Sa (e falls through −180 and wraps).
 */
const eastAt = (body: SynodicBody, kind: Kind): boolean =>
  kind === 'conjSup' || (kind === 'conj' && body === 'Mo') || (kind === 'opposition' && body !== 'Mo')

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
        // §2.5: e = 0 at a conjunction and abs(e) = 180 at an opposition, to within |r|·1 ms with r at the event (plus
        // 1e-12° for the float subtraction of two longitudes), on the side `east` has at the bracket's right end
        for (const x of c.events.filter((y) => y.kind.startsWith('conj') || y.kind === 'opposition')) {
          const bound = Math.abs(rateAt(body, x.jdUt)) * ONE_MS_DAYS + 1e-12
          const off = x.kind === 'opposition' ? 180 - Math.abs(x.e) : Math.abs(x.e)
          expect(off, `${x.id}: within |r|·1 ms = ${bound}`).toBeLessThanOrEqual(bound)
          expect(x.e >= 0, `${x.id}: e = ${x.e} on the side east has after the bracket`).toBe(eastAt(body, x.kind))
        }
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

describe('IR-SU §2.8: source', () => {
  it("cites Sūrya Siddhānta 9.2–9.9 and 10.1, the Moon's orb", () => {
    expect(SYNODIC_SOURCE).toBe(
      'IR-SU §2: elongation from the Sun in the chart frame · combustion astro-core §7.2 (Sūrya Siddhānta 9.2–9.9, 10.1) · stations transits §2–§3',
    )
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

  /** §1's served-range table, read from the spec: each body's first and last served instant (UT, rounded to the minute). */
  const served = ((): { body: SynodicBody; from: number; until: number }[] => {
    const spec = readFileSync(resolve('docs/spec/redesign/IR-SU.md'), 'utf8')
    const at = spec.indexOf('| Body | Served from | Served until |')
    if (at < 0) throw new Error('IR-SU §1: the served-range table is missing')
    return spec
      .slice(at, spec.indexOf('\n\n', at))
      .split('\n')
      .slice(2)
      .map((row) => {
        const [name = '', from = '', until = ''] = row.trim().split('|').slice(1, 4).map((cell) => cell.trim())
        const body = SYNODIC_BODIES.find((b) => b === name)
        if (body === undefined) throw new Error(`IR-SU §1: not a synodic body: ${row}`)
        return { body, from: jdOfUtc(`${from.replace(' ', 'T')}:00Z`), until: jdOfUtc(`${until.replace(' ', 'T')}:00Z`) }
      })
  })()
  const servedRow = (body: SynodicBody): { from: number; until: number } => {
    const row = served.find((r) => r.body === body)
    if (row === undefined) throw new Error(`IR-SU §1: no row for ${body}`)
    return row
  }
  const ROUNDING_S = 30

  it("§1's table: a day outside either end refused; a day inside served, its start or end the printed minute ± 30 s", () => {
    expect(served.map((r) => r.body), 'one row per body, in order').toEqual([...SYNODIC_BODIES])
    for (const { body, from, until } of served) {
      expect(codeOf(() => cycleOf(body, from - 1)), `${body} a day before ${iso(from)}`).toBe('DATE_OUT_OF_RANGE')
      expect(Math.abs(cycleOf(body, from + 1).start - from) / ONE_SECOND, `${body} served from ${iso(from)}`).toBeLessThanOrEqual(ROUNDING_S)
      expect(Math.abs(cycleOf(body, until - 1).end - until) / ONE_SECOND, `${body} served until ${iso(until)}`).toBeLessThanOrEqual(ROUNDING_S)
      expect(codeOf(() => cycleOf(body, until + 1)), `${body} a day after ${iso(until)}`).toBe('DATE_OUT_OF_RANGE')
    }
  })

  it('§1: the refused sets at every UT instant of a birth dated 1800-06-01 (Ma, Ju, Ve, Sa) and 2399-06-01 (Ju, Ve)', () => {
    const refusedAt = (t: number): SynodicBody[] =>
      SYNODIC_BODIES.filter((body) => codeOf(() => cycleOf(body, t)) === 'DATE_OUT_OF_RANGE')
    const birthAt = (date: string, hour: number, minute: number, clock: Partial<ChartInput>): number => {
      const [year, month, day] = date.split('-').map(Number) as [number, number, number]
      const input: ChartInput = { ...ANY_CHART, dateTime: { year, month, day, hour, minute, second: 0 }, timeKnown: true, ...clock }
      return computeChart(input, GEO).time.jdUt
    }
    const fixed = (minutes: number): Partial<ChartInput> => ({ timeMode: 'fixedOffset', fixedOffsetMinutes: minutes })
    // LM-4's birthplace mean time, within 12 h of the zone's offset for any birthplace (§9 item 6)
    const lmt = (tz: string, lon: number): Partial<ChartInput> =>
      ({ timeMode: 'zone', place: { name: tz, lat: 10, lon, elevation: 0, tz } })
    for (const [date, refusedSet, extremes] of [
      ['1800-06-01', ['Ma', 'Ju', 'Ve', 'Sa'], [
        ['00:00 +18 h', birthAt('1800-06-01', 0, 0, fixed(18 * 60)), jdOfUtc('1800-05-31T06:00:00Z')],
        ['23:59 −18 h', birthAt('1800-06-01', 23, 59, fixed(-18 * 60)), jdOfUtc('1800-06-02T17:59:00Z')],
        ['00:00 America/Metlakatla at 0° E (+24:00)', birthAt('1800-06-01', 0, 0, lmt('America/Metlakatla', 0)), jdOfUtc('1800-05-31T00:00:00Z')],
        ['23:59 Asia/Manila at 40° W (−26:40)', birthAt('1800-06-01', 23, 59, lmt('Asia/Manila', -40)), jdOfUtc('1800-06-03T02:39:00Z')],
      ]],
      ['2399-06-01', ['Ju', 'Ve'], [
        ['00:00 +18 h', birthAt('2399-06-01', 0, 0, fixed(18 * 60)), jdOfUtc('2399-05-31T06:00:00Z')],
        ['23:59 −18 h', birthAt('2399-06-01', 23, 59, fixed(-18 * 60)), jdOfUtc('2399-06-02T17:59:00Z')],
      ]],
    ] as const) {
      // a birth dated D lies in [D − 2 d, D + 5 d) UT (a clock offset under 28 h; an iṣṭakāla under 2 d after D's
      // sunrise); no served end lies inside that span, so the refused set there is the one at either end
      const first = jdOfUtc(`${date}T00:00:00Z`) - 2
      const last = jdOfUtc(`${date}T00:00:00Z`) + 5
      for (const { body, from, until } of served) {
        expect(from <= first || from > last, `${body}'s first served instant is not inside ${date}'s span`).toBe(true)
        expect(until <= first || until > last, `${body}'s last served instant is not inside ${date}'s span`).toBe(true)
      }
      for (const t of [first, last - ONE_SECOND]) expect(refusedAt(t), `${date}: refused at ${iso(t)}`).toEqual(refusedSet)
      for (const [clock, t, ut] of extremes) {
        expect(Math.abs(t - ut) / ONE_SECOND, `${date} ${clock}: its UT instant`).toBeLessThan(0.001)
        expect(first <= t && t < last, `${date} ${clock}: inside the span`).toBe(true)
        expect(refusedAt(t), `${date} ${clock}: refused at ${iso(t)}`).toEqual(refusedSet)
      }
    }
  })

  it('§4 item 6: the mixed birth days of Mars at New Delhi with an unknown time (Request 14 test charts)', () => {
    const { from, until } = servedRow('Ma')
    // 1801-10-23 in New Delhi's local mean time: A is refused, and the cycle that begins at Mars's first served
    // conjunction begins inside the window
    const early = birthDay(1801, 10, 23)
    expect(Math.abs(early.U1 - early.U0 - 1) / ONE_SECOND, 'U1 = U0 + 1 d').toBeLessThan(0.001)
    expect(Math.abs(early.U0 - jdOfUtc('1801-10-22T18:51:09.840Z')) / ONE_SECOND, 'U0').toBeLessThan(0.001)
    expect(codeOf(() => cycleOf('Ma', early.U0)), 'A at U0').toBe('DATE_OUT_OF_RANGE')
    const atU1 = cycleOf('Ma', early.U1)
    expect(early.U0 < atU1.start && atU1.start < early.U1, 'the first served conjunction lies inside the window').toBe(true)
    expect(Math.abs(atU1.start - from) / ONE_SECOND).toBeLessThanOrEqual(ROUNDING_S)
    // 2399-10-01 in IST: A is served and ends inside the window at Mars's last served conjunction; B is refused
    const late = birthDay(2399, 10, 1)
    expect(Math.abs(late.U1 - late.U0 - 1) / ONE_SECOND, 'U1 = U0 + 1 d').toBeLessThan(0.001)
    expect(Math.abs(late.U0 - jdOfUtc('2399-09-30T18:30:00Z')) / ONE_SECOND, 'U0').toBeLessThan(0.001)
    const A = cycleOf('Ma', late.U0)
    expect(late.U0 < A.end && A.end < late.U1, 'A.end lies inside the window').toBe(true)
    expect(Math.abs(A.end - until) / ONE_SECOND).toBeLessThanOrEqual(ROUNDING_S)
    expect(codeOf(() => cycleOf('Ma', late.U1)), 'B at U1').toBe('DATE_OUT_OF_RANGE')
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
      expect(pick(decade(body, 'topo'))).toStrictEqual(geo)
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
    const refusedBodies = dump.cycles.filter((row) => 'error' in row).map((row) => row.body)
    expect(refusedBodies).toContain('Ve')
    expect(refusedBodies).not.toContain('Mo')
    for (const row of dump.cycles) {
      const code = codeOf(() => synodicCycle({ input: chart.input, settings: chart.settings, body: row.body, jdUt: chart.time.jdUt }))
      if ('error' in row) expect([row, code]).toStrictEqual([{ body: row.body, error: 'DATE_OUT_OF_RANGE' }, 'DATE_OUT_OF_RANGE'])
      else expect(code, row.body).toBe('no error')
    }
  })
})

describe('IR-SU §9 item 11: SU2 carries the leg sense of SU1’s six grahas (§4.1, SCOPE C3, C29)', () => {
  const senseOver = (body: PlanetId, S: number, E: number, settings: CalcSettings = GEO, input: ChartInput = ANY_CHART): ElongSense | null => {
    const el = transitSeries({ input, settings, bodies: [body], startJdUt: S, endJdUt: E, elongation: true }).elongation?.[0]
    if (el === undefined) throw new Error(`${body}: no elongation series`)
    return el.sense
  }
  /** SU1's answer over [S, E]: the sense of the leg that holds S, and the greatest elongations inside (S, E). */
  const fromSu1 = (cycles: SynodicCycle[], S: number, E: number): ElongSense => {
    const leg = cycles.flatMap((c) => c.legs).find((l) => l.t0 <= S && S < l.t1)
    if (leg === undefined) throw new Error(`no SU1 leg holds ${iso(S)}`)
    const turns = cycles
      .flatMap((c) => c.events)
      .filter((x) => (x.kind === 'maxElongEast' || x.kind === 'maxElongWest') && S < x.jdUt && x.jdUt < E)
      .map((x): ElongSense['turns'][number] => ({ jdUt: x.jdUt, sense: x.kind === 'maxElongEast' ? 'west' : 'east' }))
    return { atStart: leg.sense, turns }
  }

  it('an object for Mo, Ma, Me, Ju, Ve and Sa, null for Ra and Ke', () => {
    const r = transitSeries({ input: ANY_CHART, settings: GEO, bodies: [...PLANET_IDS], startJdUt: T2026, endJdUt: T2026 + 8.3, elongation: true })
    expect(r.elongation?.map((x) => [x.body, x.sense === null])).toEqual([
      ['Mo', false], ['Ma', false], ['Me', false], ['Ju', false], ['Ve', false], ['Sa', false], ['Ra', true], ['Ke', true],
    ])
  })

  for (const body of SYNODIC_BODIES) {
    it(`${body}: SU1's leg at S and greatest elongations inside (S, E), bit for bit, 2020–2030; the same under topocentric settings`, () => {
      const cycles = decade(body)
      const rand = prng(0xc3 + SYNODIC_BODIES.indexOf(body))
      const windows: [number, number][] = [[T2020, T2030]]
      for (let i = 0; i < 120; i += 1) {
        const t = T2020 + rand() * (T2030 - T2020 - 41)
        const S = i % 4 === 0 ? Math.floor(t) : t
        windows.push([S, S + (i % 3 === 0 ? 1 : i % 3 === 1 ? 8.3 : 40)])
      }
      const elongations = cycles.flatMap((c) => c.events).filter((x) => x.kind === 'maxElongEast' || x.kind === 'maxElongWest')
      for (const g of elongations.slice(1, 9)) windows.push([g.jdUt, g.jdUt + 1], [g.jdUt - 1, g.jdUt])
      for (const [S, E] of windows) expect(senseOver(body, S, E), `${iso(S)} … ${iso(E)}`).toEqual(fromSu1(cycles, S, E))
      const whole = senseOver(body, T2020, T2030)
      expect(whole?.turns.length, 'every greatest elongation of the decade').toBe(elongations.filter((x) => x.jdUt > T2020 && x.jdUt < T2030).length)
      // topocentric: 30 of the short windows (the decade under topocentric positions would take seconds)
      for (const [S, E] of windows.slice(1, 31)) expect(senseOver(body, S, E, TOPO), `topocentric ${iso(S)} … ${iso(E)}`).toEqual(senseOver(body, S, E))
    })
  }

  it('where SU1 refuses: the COMPUTED turns of §4.1 within 1 ms, SU1 refusing at each', () => {
    // §4.1, COMPUTED independently by the same bisection in pyswisseph 2.10.03 ($SCRATCH/irsu-c3/turns2399.py; for
    // Mercury's turn of 2399-12-27, which no chart reaches, by the second IR3 review; for its turn of 1800-01-17, before
    // the first accepted date, in TT: the engine's turn plus its ΔT lies inside pyswisseph's band of sign changes of r,
    // 5.7 ms wide, and in UT pyswisseph's ΔT puts its turn 0.271 s earlier, $SCRATCH/irsu-w3fix2/py/band.out)
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const expected: [SynodicBody, number, number, ElongSense['atStart'], [string, ElongSense['atStart']][]][] = [
      ['Ve', jdOfUtc('2399-01-01T00:00:00Z'), jdOfUtc('2399-11-30T00:00:00Z'), 'east', [['2399-02-16T09:22:06.839Z', 'west'], ['2399-07-08T09:19:13.194Z', 'east']]],
      ['Me', jdOfUtc('2399-10-03T00:00:00Z'), jdUtMax, 'east', [['2399-11-18T12:49:02.460Z', 'west'], ['2399-12-27T11:14:59.237Z', 'east']]],
      ['Me', jdUtMin, jdOfUtc('1800-02-01T00:00:00Z'), 'west', [['1800-01-17T09:38:05.913Z', 'east']]],
    ]
    for (const [body, S, E, atStart, turns] of expected) {
      const sense = senseOver(body, S, E)
      expect(sense?.atStart, `${body} at ${iso(S)}`).toBe(atStart)
      expect(sense?.turns.map((x) => x.sense), `${body}: the senses from each turn`).toEqual(turns.map(([, s]) => s))
      turns.forEach(([at], i) => {
        const g = sense?.turns[i]?.jdUt ?? NaN
        expect(Math.abs(g - jdOfUtc(at)), `${body} turns at ${at}`).toBeLessThanOrEqual(ONE_MS_DAYS)
        expect(refused(body, g), `${body}: SU1 refuses at ${at}`).toBe(true)
      })
      expect(refused(body, S) && refused(body, E), `${body}: SU1 refuses over the window`).toBe(true)
    }
    // Mercury stays west from 2399-11-18 to the last UT instant of a birth dated 2399-11-30 (D + 5 d, §9 item 6)
    expect(senseOver('Me', jdOfUtc('2399-11-19T00:00:00Z'), jdOfUtc('2399-12-05T00:00:00Z'))).toEqual({ atStart: 'west', turns: [] })
  })

  /** §4.1 (SCOPE C29): the one sense of the Moon (east) and of Mars, Jupiter and Saturn (west). */
  const OUTER_SENSE = { Mo: 'east', Ma: 'west', Ju: 'west', Sa: 'west' } as const

  it('Mo, Ma, Ju and Sa never turn: r keeps its sign at every point of the step-1 grid of the range, far from 0; the field at both range ends', { timeout: 120_000 }, () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const points = [jdUtMin]
    for (let k = Math.ceil(jdUtMin); k <= Math.floor(jdUtMax); k += 1) points.push(k)
    points.push(jdUtMax)
    const sun = points.map((t) => siderealPosition(t, 'Su', GEO, null).speedLon)
    for (const [body, atStart] of Object.entries(OUTER_SENSE) as [keyof typeof OUTER_SENSE, ElongSense['atStart']][]) {
      const r = points.map((t, i) => siderealPosition(t, body, GEO, null).speedLon - (sun[i] as number))
      const sign = atStart === 'east' ? 1 : -1
      const least = r.reduce((m, x) => Math.min(m, sign * x), Infinity)
      const step = r.reduce((m, x, i) => (i === 0 ? m : Math.max(m, Math.abs(x - (r[i - 1] as number)))), 0)
      // §4.1: the Moon +10.741 … +14.391 °/d, Ma −1.421 … −0.199, Ju −1.155 … −0.723, Sa −1.103 … −0.821; the largest
      // change between neighbours 0.513, 0.016, 0.023 and 0.011 °/d
      expect(least, `${body}: r's least distance from 0 on the ${atStart} side`).toBeGreaterThan(0)
      expect(least, `${body}: r stays far from 0 against its largest change between two neighbouring points`).toBeGreaterThan(10 * step)
      const rate = new Map(points.map((t, i) => [t, r[i] as number]))
      expect(legSense(jdUtMin, jdUtMax, points, (t) => rate.get(t) ?? rateAt(body, t)), `${body}: the rule over the whole range`).toEqual({ atStart, turns: [] })
      for (const [S, E] of [[jdUtMin, jdUtMin + 2], [jdUtMax - 2, jdUtMax]] as const) {
        expect(senseOver(body, S, E), `${body}: ${iso(S)} … ${iso(E)}`).toEqual({ atStart, turns: [] })
      }
    }
  })

  it('Mo, Ma, Ju and Sa where SU1 refuses them: the Moon east, the others west (Request 14 test charts and the range ends)', () => {
    const at = (year: number, month: number, day: number): number =>
      computeChart({ ...ANY_CHART, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: true }, GEO).time.jdUt
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const charts: [string, number, (keyof typeof OUTER_SENSE)[]][] = [
      ['1800-06-01', at(1800, 6, 1), ['Ma', 'Ju', 'Sa']],
      ['2399-06-01', at(2399, 6, 1), ['Ju']],
      ['Transit 1801-10-01 12:00 UT', jdOfUtc('1801-10-01T12:00:00Z'), ['Ma']],
      ['Transit 2399-11-20 12:00 UT', jdOfUtc('2399-11-20T12:00:00Z'), ['Ma', 'Ju']],
      // §1's table: the Moon is served from 1800-01-25 03:21 UT until 2399-12-27 23:54 UT, so no chart holds a refused
      // Moon, the transit chart included; a series window at either range end does (§4.1, Request 14)
      ['the range start', jdUtMin + 1, ['Mo']],
      ['the range end', jdUtMax - 1, ['Mo']],
    ]
    for (const [name, t, bodies] of charts) {
      for (const body of bodies) {
        expect(refused(body, t), `${name}: SU1 refuses ${body}`).toBe(true)
        expect(senseOver(body, t, t + 1 / 1440), `${name}: ${body}`).toEqual({ atStart: OUTER_SENSE[body], turns: [] })
      }
    }
    // unknown times at New Delhi, each graha refused all day (SCOPE C2) with one sense all day: a birth dated 1800-06-01
    // (Ma, Ju, Sa), and Mars's two mixed days of §9 item 6 (A refused on 1801-10-23, B refused on 2399-10-01)
    const days: [string, { U0: number; U1: number }, (keyof typeof OUTER_SENSE)[]][] = [
      ['1800-06-01', birthDay(1800, 6, 1), ['Ma', 'Ju', 'Sa']],
      ['1801-10-23', birthDay(1801, 10, 23), ['Ma']],
      ['2399-10-01', birthDay(2399, 10, 1), ['Ma']],
    ]
    for (const [name, { U0, U1 }, bodies] of days) {
      for (const body of bodies) {
        expect(refused(body, U0) || refused(body, U1), `${name}, unknown time: SU1 refuses ${body} at U0 or at U1`).toBe(true)
        expect(senseOver(body, U0, U1), `${name}, unknown time: ${body}`).toEqual({ atStart: OUTER_SENSE[body], turns: [] })
      }
    }
  })

  it('the Request 14 test charts: a known time on 2399-04-01 and 1800-06-01; an unknown time on 2399-02-16 and on Mercury’s mixed day 2399-10-03; Transit mode on 2399-11-20; a transit chart only from 1800-02-01 00:00:00 to 2399-11-30 23:59:59 UT; the two instants just outside that span; nothing served beyond the range', () => {
    const at = (year: number, month: number, day: number): number =>
      computeChart({ ...ANY_CHART, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: true }, GEO).time.jdUt
    // 2399-04-01: Venus (and Jupiter) refused, Venus in its near leg; Mercury served, its leg and SU2's sense agree
    const april = at(2399, 4, 1)
    expect((['Ju', 'Ve'] as const).every((b) => refused(b, april))).toBe(true)
    expect(senseOver('Ve', april, april + 1 / 1440)).toEqual({ atStart: 'west', turns: [] })
    expect(cycleOf('Me', april).legAt).toBe('near')
    expect(senseOver('Me', april, april + 1 / 1440)).toEqual({ atStart: 'west', turns: [] })
    // 1800-06-01: Venus refused, in a far leg
    const june = at(1800, 6, 1)
    expect(refused('Ve', june)).toBe(true)
    expect(senseOver('Ve', june, june + 1 / 1440)).toEqual({ atStart: 'east', turns: [] })
    // 2399-02-16, unknown time: Venus refused all day, east at U0, west from its greatest elongation inside the day
    const feb = birthDay(2399, 2, 16)
    expect(refused('Ve', feb.U0) && refused('Ve', feb.U1)).toBe(true)
    const day = senseOver('Ve', feb.U0, feb.U1)
    expect(day?.atStart).toBe('east')
    expect(day?.turns.map((x) => [iso(x.jdUt), x.sense])).toEqual([[iso(jdOfUtc('2399-02-16T09:22:06.839Z')), 'west']])
    // 2399-10-03, unknown time: A served until Mercury's last served conjunction inside the day, B refused, so the day
    // is refused whole (SCOPE C2); SU2's sense holds east all day, A's far leg at U0
    const oct = birthDay(2399, 10, 3)
    const A = cycleOf('Me', oct.U0)
    expect(oct.U0 < A.end && A.end < oct.U1 && refused('Me', oct.U1), 'a mixed day').toBe(true)
    expect(A.legAt).toBe('far')
    expect(senseOver('Me', oct.U0, oct.U1)).toEqual({ atStart: 'east', turns: [] })
    // Transit mode: the chart at the transit instant is dated in UTC (a fixed offset of 0, as Transit's request builds
    // it), so a transit chart exists only from 1800-02-01 00:00:00 to 2399-11-30 23:59:59 UT (§4.1), pinned here to the
    // second at both ends; the bus reads the instant to the millisecond (IR-SU Request 23, IK item 1), so every number the
    // tab's instant takes lies in that span (SCOPE C90, Request 14)
    const transitChart = (utc: string): ChartResult => {
      const d = new Date(utc)
      const dateTime = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() }
      return computeChart({ ...ANY_CHART, name: 'Transit', dateTime, timeMode: 'fixedOffset', fixedOffsetMinutes: 0, timeKnown: true }, GEO)
    }
    for (const utc of ['1800-01-31T23:59:59Z', '2399-12-01T00:00:00Z', '2399-12-29T12:00:00Z']) {
      expect(codeOf(() => transitChart(utc)), `the transit chart at ${utc}`).toBe('DATE_OUT_OF_RANGE')
    }
    for (const utc of ['1800-02-01T00:00:00Z', '2399-11-30T23:59:59Z']) {
      expect(Math.abs(transitChart(utc).time.jdUt - jdOfUtc(utc)) / ONE_SECOND, `the transit chart at ${utc} is served`).toBeLessThan(0.001)
    }
    const last = jdOfUtc('2399-11-30T23:59:59Z')
    expect(refused('Me', last) && senseOver('Me', last, last + 1 / 1440)?.atStart === 'west', 'Mercury refused and west at the last transit instant').toBe(true)
    // the two instants just outside that span, which birth instants reach and no number the tab's instant takes does
    // (SCOPE C90): SU1's refusals and SU2's senses (§4.1)
    const gaps: [string, SynodicBody[], Record<SynodicBody, ElongSense['atStart']>][] = [
      ['2399-12-01T00:00:00Z', ['Ma', 'Me', 'Ju', 'Ve'], { Mo: 'east', Ma: 'west', Me: 'west', Ju: 'west', Ve: 'east', Sa: 'west' }],
      ['1800-01-31T23:59:59Z', ['Ma', 'Me', 'Ju', 'Ve', 'Sa'], { Mo: 'east', Ma: 'west', Me: 'east', Ju: 'west', Ve: 'east', Sa: 'west' }],
    ]
    for (const [utc, refusedHere, senses] of gaps) {
      const t = jdOfUtc(utc)
      expect(SYNODIC_BODIES.filter((b) => refused(b, t)), `refused at ${utc}`).toEqual(refusedHere)
      for (const b of SYNODIC_BODIES) expect(senseOver(b, t, t + 1 / 1440), `${utc}: ${b}`).toEqual({ atStart: senses[b], turns: [] })
    }
    // beyond the range (§4.1): nothing serves
    for (const utc of ['1799-12-31T12:00:00Z', '2400-01-01T12:00:00Z']) {
      const t = jdOfUtc(utc)
      expect(SYNODIC_BODIES.filter((b) => refused(b, t)), `SU1 at ${utc}`).toEqual(SYNODIC_BODIES)
      expect(codeOf(() => senseOver('Me', t, t + 1 / 1440)), `SU2 at ${utc}`).toBe('DATE_OUT_OF_RANGE')
    }
    // Transit mode at 2399-11-20 12:00 UT: Mercury refused, in its near leg since its turn of 2399-11-18; Venus refused,
    // far and east; Mars and Jupiter refused (west, the test above); the Moon and Saturn served
    const transit = transitChart('2399-11-20T12:00:00Z').time.jdUt
    expect(Math.abs(transit - jdOfUtc('2399-11-20T12:00:00Z')) / ONE_SECOND).toBeLessThan(0.001)
    expect(SYNODIC_BODIES.filter((b) => refused(b, transit)), 'refused at Transit 2399-11-20').toEqual(['Ma', 'Me', 'Ju', 'Ve'])
    expect(senseOver('Me', transit, transit + 1 / 1440)).toEqual({ atStart: 'west', turns: [] })
    expect(senseOver('Ve', transit, transit + 1 / 1440)).toEqual({ atStart: 'east', turns: [] })
  })

  it('§4.1 item 1: the points; at the range ends the first pair begins at S and the last ends at E', () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const first = Math.ceil(jdUtMin)
    const final = Math.floor(jdUtMax)
    const integers = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i)
    /** The series' sense over [S, E] and the points it hands legSense (a point repeated at a patch end once). */
    const withPoints = (body: 'Me' | 'Ve', S: number, E: number): { sense: ElongSense | null; points: number[] } => {
      legSenseCalls.mockClear()
      const sense = senseOver(body, S, E)
      expect(legSenseCalls.mock.calls.length, `${body}: one legSense call`).toBe(1)
      return { sense, points: [...new Set(legSenseCalls.mock.calls[0]?.[2])] }
    }
    const senseAt = (body: 'Me' | 'Ve', t: number): ElongSense['atStart'] => (rateAt(body, t) > 0 ? 'east' : 'west')
    for (const body of ['Me', 'Ve'] as const) {
      // inside the range: the integers from floor(S) to ceil(E)
      const S = T2026 + 0.25
      const E = T2026 + 2.5
      expect(withPoints(body, S, E).points, `${body}: floor(S) … ceil(E)`).toEqual(integers(Math.floor(S), Math.ceil(E)))
      // [jdUtMin, jdUtMin + 2]: S in place of floor(S), which lies before the range; no turn there (r has one sign
      // over the points), so atStart is r's sign at S
      const low = withPoints(body, jdUtMin, jdUtMin + 2)
      expect(low.points, `${body}: S, then the integers`).toEqual([jdUtMin, ...integers(first, first + 2)])
      expect(low.points.map((t) => senseAt(body, t)), `${body}: one sign over the first points`).toEqual(low.points.map(() => senseAt(body, jdUtMin)))
      expect(low.sense, body).toEqual({ atStart: senseAt(body, jdUtMin), turns: [] })
      // [jdUtMax − 2, jdUtMax]: E in place of ceil(E), which lies after the range
      const high = withPoints(body, jdUtMax - 2, jdUtMax)
      expect(high.points, `${body}: the integers, then E`).toEqual([...integers(final - 2, final), jdUtMax])
      expect(high.points.map((t) => senseAt(body, t)), `${body}: one sign over the last points`).toEqual(high.points.map(() => senseAt(body, final - 2)))
      expect(high.sense, body).toEqual({ atStart: senseAt(body, final - 2), turns: [] })
      // a turn inside an end pair, (S, ceil(S)) or (floor(E), E), is found on those points (an r falling through 0)
      for (const [points, S0, E0, zero] of [
        [low.points, jdUtMin, jdUtMin + 2, jdUtMin + 0.2],
        [high.points, jdUtMax - 2, jdUtMax, final + 0.3],
      ] as const) {
        const turned = legSense(S0, E0, points, (t) => zero - t)
        expect(turned.atStart, `${body}: east before the turn at ${iso(zero)}`).toBe('east')
        expect(turned.turns.map((x) => x.sense)).toEqual(['west'])
        expect(Math.abs((turned.turns[0]?.jdUt ?? NaN) - zero)).toBeLessThanOrEqual(ONE_MS_DAYS)
      }
    }
    // a 120-day Mercury window that reaches a range end gives the turns of the same window cut at the nearest integer
    expect(senseOver('Me', jdUtMin, jdUtMin + 120)?.turns).toEqual(senseOver('Me', first, jdUtMin + 120)?.turns)
    expect(senseOver('Me', jdUtMax - 120, jdUtMax)?.turns).toEqual(senseOver('Me', jdUtMax - 120, final)?.turns)
  })

  it('legSense: a turn at exactly S is atStart’s, one at exactly E is left out, r = 0 is west, a repeated point counts once', () => {
    // r falls through 0 at t = 10.3, so the pair [10, 11] holds one turn, within 1 ms of it
    const rate = (t: number): number => 10.3 - t
    const g = legSense(9.5, 12, [9, 10, 11, 12], rate).turns[0]?.jdUt ?? NaN
    expect(Math.abs(g - 10.3)).toBeLessThanOrEqual(ONE_MS_DAYS)
    expect(legSense(9.5, 12, [9, 10, 10, 11, 12], rate)).toEqual({ atStart: 'east', turns: [{ jdUt: g, sense: 'west' }] })
    expect(legSense(g, 12, [10, 11, 11, 12], rate)).toEqual({ atStart: 'west', turns: [] })
    expect(legSense(9.5, g, [9, 10, 11], rate)).toEqual({ atStart: 'east', turns: [] })
    expect(legSense(10, 11, [10, 11], () => 0)).toEqual({ atStart: 'west', turns: [] })
  })
})

describe('IR-SU §9 item 12: Request 14’s C days, where no sample of UT-7.1(a) sees the change (Request 16)', () => {
  const place = ANY_CHART.place
  /** UT-7.1(a)'s samples t_0 … t_24 of the window [U0, U1]. */
  const samplesOf = (U0: number, U1: number): number[] => Array.from({ length: 25 }, (_, j) => (j === 24 ? U1 : U0 + (j * (U1 - U0)) / 24))
  const combustAt = (body: SynodicBody, jdUt: number, settings: CalcSettings): boolean | undefined =>
    computeChartForInstant(
      { id: 'synodic', jd_ut: jdUt, lat: place.lat, lon: place.lon, alt: place.elevation ?? 0, tz_offset_hours: 5.5 },
      settings,
      sweDeltaTSeconds,
      { sensitivity: false },
    ).dignity.combustion[body].combust
  // Request 14, COMPUTED with the engine and pyswisseph 2.10.03 ($SCRATCH/irsu-ts-ir3r1/): New Delhi, an unknown time;
  // the graha's combust at every sample, and the instants (UT) at which it changes and returns inside one step
  const days: [SynodicBody, [number, number, number], number, boolean, [string, string]][] = [
    ['Ve', [2399, 4, 29], 0.03, false, ['2399-04-29T05:32:10.786Z', '2399-04-29T06:25:59.264Z']],
    ['Me', [2399, 11, 18], 22.738147, true, ['2399-11-18T12:34:48.936Z', '2399-11-18T13:03:17.002Z']],
  ]
  for (const [body, [year, month, day], orb, atSamples, [out, back]] of days) {
    it(`${body} on ${out.slice(0, 10)}, orbs {${orb}, ${orb}}: refused all day, C the same at every sample, changing and returning within 1 s of the stated instants, the key listed`, () => {
      const settings = patched({ core: { combustion: { orbs: { [body]: { direct: orb, retrograde: orb } } } } })
      const { U0, U1 } = birthDay(year, month, day)
      expect(refused(body, U0) && refused(body, U1), `${body}: SU1 refuses at U0 and at U1`).toBe(true)
      // Request 16's geocentric half (UT-7.2 test (c), rules A and B): the key is listed, so Request 14's C reads varying
      const unknown = computeChart({ ...ANY_CHART, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, timeKnown: false }, settings)
      expect(unknown.indeterminate, `dignity.combustion.${body} listed`).toContain(`dignity.combustion.${body}`)
      const samples = samplesOf(U0, U1)
      expect(samples.map((t) => combustAt(body, t, settings)), 'combust at t_0 … t_24').toEqual(samples.map(() => atSamples))
      const [t0, t1] = [jdOfUtc(out), jdOfUtc(back)]
      const j = samples.findIndex((t, i) => i < 24 && t < t0 && t0 < t1 && t1 < (samples[i + 1] as number))
      expect(j, 'both instants inside one sample step, t_j < t0 < t1 < t_(j+1)').toBeGreaterThanOrEqual(0)
      expect([t0 - ONE_SECOND, t0 + ONE_SECOND, t1 - ONE_SECOND, t1 + ONE_SECOND].map((t) => combustAt(body, t, settings))).toEqual([
        atSamples,
        !atSamples,
        !atSamples,
        atSamples,
      ])
    })
  }

  it('Ve on 2399-04-06 at 40° S 140° E (UTC−6:15), topocentric, orbs {29.5, 30}: the orb switches and returns inside the last step (Request 16, third case; waits on Request 7)', () => {
    const south = { name: '40° S 140° E', lat: -40, lon: 140, elevation: 0, tz: 'Etc/UTC' }
    const input: ChartInput = {
      ...ANY_CHART,
      place: south,
      timeMode: 'fixedOffset',
      fixedOffsetMinutes: -375,
      dateTime: { year: 2399, month: 4, day: 6, hour: 12, minute: 0, second: 0 },
      timeKnown: false,
    }
    const settings = patched({ core: { positions: { topocentric: true }, combustion: { orbs: { Ve: { direct: 29.5, retrograde: 30 } } } } })
    const chart = computeChart(input, settings)
    const w = chart.unknownTime?.window
    if (w === undefined) throw new Error('2399-04-06: no unknown-time window')
    const { start: U0, end: U1 } = w
    // ST reads the topocentric speed's sign at the samples and misses both turns, so the key stays unlisted (with
    // Request 7 it stays unlisted, rightly: Venus is then not combust all day)
    expect(chart.unknownTime?.arcs.Ve.stations, 'no station in the window').toEqual([])
    expect(chart.indeterminate ?? [], 'dignity.combustion.Ve not listed').not.toContain('dignity.combustion.Ve')
    expect(Math.abs(U0 - jdOfUtc('2399-04-06T06:15:00Z')) / ONE_SECOND, 'U0 is 00:00 at UTC−6:15').toBeLessThan(0.001)
    expect(refused('Ve', U0, settings, input) && refused('Ve', U1, settings, input), 'SU1 refuses Venus at U0 and at U1').toBe(true)
    /** Venus's [retrograde, orbDeg, combust] in the known-time chart at t. */
    const stateAt = (t: number): [boolean, number | null, boolean] => {
      const c = computeChartForInstant(
        { id: 'synodic', jd_ut: t, lat: south.lat, lon: south.lon, alt: south.elevation, tz_offset_hours: -6.25 },
        settings,
        sweDeltaTSeconds,
        { sensitivity: false },
      )
      return [c.bodies.Ve.retrograde, c.dignity.combustion.Ve.orbDeg, c.dignity.combustion.Ve.combust]
    }
    const samples = samplesOf(U0, U1)
    expect(samples.map(stateAt), 'direct, the orb 29.5, not combust at t_0 … t_24').toEqual(samples.map(() => [false, 29.5, false]))
    // 23:30 local time, inside the topocentric retrograde run of about 05:31 to 05:58 UT (Request 16)
    const inside = jdOfUtc('2399-04-07T05:45:00Z')
    expect((samples[23] as number) < inside && inside < (samples[24] as number), 'inside the last step').toBe(true)
    expect(stateAt(inside), 'retrograde, the orb 30, combust').toEqual([true, 30, true])
    // the geocentric speed is direct there and at every sample: once Request 7 gives the chart's R flag from it,
    // Venus is not combust all day, and this case asserts that instead
    expect([...samples, inside].every((t) => siderealPosition(t, 'Ve', GEO, null).speedLon > 0), 'geocentric speed direct').toBe(true)
  })
})

describe('IR-SU §9 item 13: Request 14’s cost (1), the Pañcāṅga day at the ends of the transit chart’s span', () => {
  const SPAN_START = jdOfUtc('1800-02-01T00:00:00Z')
  const SPAN_END = jdOfUtc('2399-12-01T00:00:00Z')
  const at = (name: string, lat: number, lon: number, tz: string): Place => ({ name, lat, lon, elevation: 0, tz })
  // Request 14, COMPUTED with the engine ($SCRATCH/irsu-w5/eng/w5.out; the two southern places $SCRATCH/irsu-cw/eng/rows.out):
  // W.end of the day dated 2399-11-30; whether sr0 (that date's sunrise) and sr1 (R(n + 1), the sunrise that starts the
  // next Vedic day, panchanga §15.0.1) exist and whether 2399-12-01 has a sunrise of its own (`sunriseOnCivilDate` on the
  // record's k); and whether W.end falls after the span's end (the day's last hours lost)
  const last: [Place, string, boolean, boolean, boolean, boolean][] = [
    [at('Greenwich', 51.4769, 0, 'Europe/London'), '2399-12-01T07:48:07.818Z', true, true, true, true],
    [at('New Delhi', 28.6139, 77.209, 'Asia/Kolkata'), '2399-12-01T01:29:17.695Z', true, true, true, true],
    [at('New York', 40.7128, -74.006, 'America/New_York'), '2399-12-01T12:04:28.919Z', true, true, true, true],
    [at('Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'), '2399-11-30T21:35:35.558Z', true, true, true, false],
    // sr0 + 1 d: window n + 1 has no sunrise
    [at('68.29° N 15° E', 68.29, 15, 'Europe/Oslo'), '2399-12-01T10:18:53.591Z', true, false, false, true],
    // sr1 before the local-mean midnight that starts 2399-12-01 (astro-core §6.4.1), so 2399-12-01 has no sunrise of its
    // own and W still ends at sr1, not at sr0 + 1 d (2399-12-01 08:17:10.854 and 00:17:32.854 UT)
    [at('68.30° S 120° W', -68.3, -120, 'Etc/GMT+8'), '2399-12-01T07:52:21.993Z', true, true, false, true],
    [at('68.35° S 0°', -68.35, 0, 'Etc/UTC'), '2399-11-30T23:53:42.863Z', true, true, false, false],
    // the local-mean midnight: 2399-11-30 has no sunrise; west of Greenwich, after the span where the clock keeps local
    // mean time's date (k = 0), not where it runs a day ahead (k = 1)
    [at('Utqiaġvik', 71.2906, -156.7886, 'America/Anchorage'), '2399-12-01T10:27:09.264Z', false, false, false, true],
    [at('71° N 178.5° W', 71, -178.5, 'Asia/Anadyr'), '2399-11-30T11:54:00.000Z', false, false, false, false],
  ]
  for (const [place, end, rises, nextDayRises, dec1Rises, lost] of last) {
    it(`${place.name}, the day dated 2399-11-30: W ends at ${end}, ${lost ? 'after' : 'not after'} 2399-12-01 00:00 UT`, () => {
      const p = dayPanchanga('2399-11-30', place, GEO)
      const dec1 = sunriseOnCivilDate(2399, 12, 1, placeGeo(place, dateLineShift(p.civilOffset.minutes, place.lon)), GEO)
      expect([p.sun.sunrise !== null, p.sun.nextSunrise !== null, dec1 !== null], 'sr0, sr1, a sunrise of 2399-12-01’s own').toEqual([rises, nextDayRises, dec1Rises])
      expect(Math.abs(p.window.end - jdOfUtc(end)) / ONE_SECOND, 'W.end').toBeLessThan(0.001)
      expect(p.window.end > SPAN_END, 'W.end after 2399-12-01 00:00 UT').toBe(lost)
    })
  }
  // W.start of the day dated 1800-02-01, whether it has a sunrise, and whether W.start falls before the span's start (the
  // day's first hours lost): Utqiaġvik and Sitka keep, in 1800, their local mean time on the Russian date (k = 1)
  const first: [Place, string, boolean, boolean][] = [
    [at('Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'), '1800-01-31T21:46:51.698Z', true, true],
    [at('Utqiaġvik', 71.2906, -156.7886, 'America/Anchorage'), '1800-01-31T21:07:07.683Z', true, true],
    [at('Sitka', 57.0531, -135.33, 'America/Sitka'), '1800-01-31T17:10:08.666Z', true, true],
    // the local-mean midnight: 1800-02-01 has no sunrise
    [at('Longyearbyen', 78.2232, 15.6267, 'Arctic/Longyearbyen'), '1800-01-31T22:57:29.592Z', false, true],
    [at('Greenwich', 51.4769, 0, 'Europe/London'), '1800-02-01T07:45:06.585Z', true, false],
    [at('New Delhi', 28.6139, 77.209, 'Asia/Kolkata'), '1800-02-01T01:44:01.504Z', true, false],
    [at('New York', 40.7128, -74.006, 'America/New_York'), '1800-02-01T12:11:21.895Z', true, false],
  ]
  for (const [place, start, rises, lost] of first) {
    it(`${place.name}, the day dated 1800-02-01: W starts at ${start}, ${lost ? 'before' : 'not before'} 1800-02-01 00:00 UT`, () => {
      const p = dayPanchanga('1800-02-01', place, GEO)
      expect(p.sun.sunrise !== null, 'a sunrise on 1800-02-01').toBe(rises)
      expect(Math.abs(p.window.start - jdOfUtc(start)) / ONE_SECOND, 'W.start').toBeLessThan(0.001)
      expect(p.window.start < SPAN_START, 'W.start before 1800-02-01 00:00 UT').toBe(lost)
    })
  }
})
