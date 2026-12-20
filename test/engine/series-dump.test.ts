/**
 * The cross-check section "series-ext" (docs/spec/redesign/IR-SKY.md §8): registered under its key, present and not
 * null in every case's dump, the §8.1 keys in order at every level, and every value the engine's own `transitSeries`
 * (all nine, elongation, [jd_ut, jd_ut + 8.3]) and `sunMoonSeries` (the case place, [jd_ut, jd_ut + 2.3]) under the
 * case's settings and ΔT, field for field. The `sense` of SU1's six grahas (IR-SU §8.4; IR-SKY §10 SU-15, SU-C29) is
 * dumped with its turns: two cases hold a greatest elongation of IR-SU §7.3, and the Moon, Mars, Jupiter and Saturn
 * never turn.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, PlanetId, SunMoonSeries, TransitSeries } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChartForInstant, sweDeltaTSeconds } from '@engine/index'
import { withEphemerisMemo, withUserDeltaT } from '@engine/ephemeris'
import { sunMoonSeries, transitSeries } from '@engine/series'
import { DUMP_EXT } from '@engine/dumpExt'
import { seriesExtDump, type DumpSeriesExt } from '@engine/dumpExt/series'
import { caseCalcSettings, dumpCases, type DumpCase } from '../integration/dump-runner'

const CHENNAI = { lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5 }
const NEW_DELHI = { lat: 28.6139, lon: 77.209, alt: 216, tz_offset_hours: 5.5 }
const CASES: DumpCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'north-66', jd_ut: 2469807.25, lat: 66, lon: 25.7, alt: 0, tz_offset_hours: 2 },
  { id: 'fixed-dt', jd_ut: 2460676.8, ...CHENNAI, delta_t: 69.2 / 86400 },
  { id: 'true-topo', jd_ut: 2447030.473605839, ...CHENNAI, dump_settings: { calc: { core: { nodes: { type: 'true' }, positions: { topocentric: true } } } } },
  { id: 'raman-chart', jd_ut: 2447030.473605839, ...CHENNAI, dump_settings: { calc: { core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: 'chart' } } } },
  // windows holding a greatest elongation (IR-SU §7.3): SU1-GE-01 (Me, 2026-02-19) and SU1-GE-07 (Ve, 2026-08-14)
  { id: 'me-turn', jd_ut: 2461087.5, ...NEW_DELHI },
  { id: 've-turn', jd_ut: 2461263.5, ...NEW_DELHI },
]

const TOP_KEYS = ['transit', 'sun_moon']
const TRANSIT_KEYS = ['start_jd', 'end_jd', 'basis', 'series', 'elongation']
const SUN_MOON_KEYS = ['start_jd', 'end_jd', 'calendar_ayanamsa', 'topocentric', 'max_error_deg', 'max_error_phase', 'patches']
const SM_PATCH_KEYS = [
  't0_jd', 'step_days', 'n', 'sun_lon', 'sun_speed', 'moon_lon', 'moon_speed', 'elong', 'elong_rate', 'yoga_sum',
  'yoga_rate', 'phase_k', 'phase_k_rate',
]
/** IR-SU §4.1 (SCOPE C3, C29): the bodies whose elongation carries a leg sense, SU1's six grahas. */
const SENSE_BODIES: readonly PlanetId[] = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

/** A greatest elongation of IR-SU §7.3 (derived from PAC-NL26) in `test/fixtures/external/IR-SU.json`. */
interface GreatestElongation {
  id: string
  body: PlanetId
  kind: 'maxElongEast' | 'maxElongWest'
  expected: { ut: string }
  tolerance: { seconds: number }
}
const IR_SU = JSON.parse(readFileSync(resolve('test/fixtures/external/IR-SU.json'), 'utf8')) as { vectors: { id: string }[] }
function greatestElongation(id: string): GreatestElongation {
  const v = IR_SU.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-SU.json has no vector ${id}`)
  return v as GreatestElongation
}
/** JD UT of an ISO UT instant without a zone ("2026-02-19T14:35:21.0"). */
const jdOfUt = (iso: string): number => Date.parse(`${iso}Z`) / 86400000 + 2440587.5

/** The engine's two replies for a case, computed outside the dump with the runner's settings and ΔT. */
function engineReplies(c: DumpCase): { t: TransitSeries; sm: SunMoonSeries } {
  const settings: CalcSettings = caseCalcSettings(c)
  const run = (): { t: TransitSeries; sm: SunMoonSeries } => {
    const dt = c.delta_t
    const chart = computeChartForInstant(c, settings, dt === undefined ? sweDeltaTSeconds : () => dt * 86400)
    const jd = chart.time.jdUt
    return {
      t: transitSeries({ input: chart.input, settings, bodies: [...PLANET_IDS], startJdUt: jd, endJdUt: jd + 8.3, elongation: true }),
      sm: sunMoonSeries({ place: chart.input.place, settings, startJdUt: jd, endJdUt: jd + 2.3 }),
    }
  }
  return c.delta_t === undefined ? withEphemerisMemo(run) : withUserDeltaT(c.delta_t, () => withEphemerisMemo(run))
}

describe('series-ext (IR-SKY §8)', () => {
  const entries = dumpCases(CASES)

  it('is registered under its key', () => {
    expect(DUMP_EXT['series-ext']).toBe(seriesExtDump)
  })

  it.each(CASES.map((c, i) => [c.id, i] as const))('%s: present, the §8.1 keys in order, the engine values field for field', (id, i) => {
    const e = entries[i]
    if (e === undefined || 'error' in e) throw new Error(`${id}: ${e === undefined ? 'missing' : e.error}`)
    const x: DumpSeriesExt | null | undefined = e['series-ext']
    if (x === undefined || x === null) throw new Error(`${id}: series-ext is ${String(x)}`)
    expect(Object.keys(x)).toEqual(TOP_KEYS)
    expect(Object.keys(x.transit)).toEqual(TRANSIT_KEYS)
    expect(Object.keys(x.transit.basis)).toEqual(['ayanamsa', 'nodes', 'topocentric'])
    expect(Object.keys(x.sun_moon)).toEqual(SUN_MOON_KEYS)
    for (const s of x.transit.series) {
      expect(Object.keys(s)).toEqual(['body', 'max_error_deg', 'patches'])
      for (const p of s.patches) expect(Object.keys(p)).toEqual(['t0_jd', 'step_days', 'n', 'lon', 'speed'])
    }
    for (const s of x.transit.elongation) {
      expect(Object.keys(s)).toEqual(['body', 'max_error_deg', 'patches', 'sense'])
      for (const p of s.patches) expect(Object.keys(p)).toEqual(['t0_jd', 'step_days', 'n', 'e', 'e_rate'])
      // IR-SU §8.4: null for Ra and Ke; { at_start, turns: [{ t_jd, sense }] } for SU1's six grahas
      if (!SENSE_BODIES.includes(s.body)) expect(s.sense, s.body).toBeNull()
      else {
        if (s.sense === null) throw new Error(`${id}: ${s.body} has no sense`)
        expect(Object.keys(s.sense)).toEqual(['at_start', 'turns'])
        for (const u of s.sense.turns) expect(Object.keys(u)).toEqual(['t_jd', 'sense'])
      }
    }
    for (const p of x.sun_moon.patches) expect(Object.keys(p)).toEqual(SM_PATCH_KEYS)
    // nine series and eight elongations, CANON order
    expect(x.transit.series.map((s) => s.body)).toEqual([...PLANET_IDS])
    expect(x.transit.elongation.map((s) => s.body)).toEqual(PLANET_IDS.filter((b: PlanetId) => b !== 'Su'))

    const { t, sm } = engineReplies(CASES[i]!)
    if (t.elongation === null) throw new Error(`${id}: no elongation`)
    expect(x).toStrictEqual({
      transit: {
        start_jd: t.start,
        end_jd: t.end,
        basis: { ayanamsa: t.basis.ayanamsa, nodes: t.basis.nodes, topocentric: t.basis.topocentric },
        series: t.series.map((s) => ({
          body: s.body,
          max_error_deg: s.maxErrorDeg,
          patches: s.patches.map((p) => ({ t0_jd: p.t0, step_days: p.stepDays, n: p.n, lon: p.lon, speed: p.speed })),
        })),
        elongation: t.elongation.map((s) => ({
          body: s.body,
          max_error_deg: s.maxErrorDeg,
          patches: s.patches.map((p) => ({ t0_jd: p.t0, step_days: p.stepDays, n: p.n, e: p.e, e_rate: p.eRate })),
          sense: s.sense === null
            ? null
            : { at_start: s.sense.atStart, turns: s.sense.turns.map((u) => ({ t_jd: u.jdUt, sense: u.sense })) },
        })),
      },
      sun_moon: {
        start_jd: sm.start,
        end_jd: sm.end,
        calendar_ayanamsa: sm.calendarAyanamsa,
        topocentric: sm.topocentric,
        max_error_deg: sm.maxErrorDeg,
        max_error_phase: sm.maxErrorPhase,
        patches: sm.patches.map((p) => ({
          t0_jd: p.t0, step_days: p.stepDays, n: p.n, sun_lon: p.sunLon, sun_speed: p.sunSpeed, moon_lon: p.moonLon,
          moon_speed: p.moonSpeed, elong: p.elong, elong_rate: p.elongRate, yoga_sum: p.yogaSum, yoga_rate: p.yogaRate,
          phase_k: p.phaseK, phase_k_rate: p.phaseKRate,
        })),
      },
    })
  })

  it('the windows are [jd_ut, jd_ut + 8.3] and [jd_ut, jd_ut + 2.3]; the case settings reach the basis', () => {
    const at = (id: string): DumpSeriesExt => {
      const e = entries[CASES.findIndex((c) => c.id === id)]
      if (e === undefined || 'error' in e) throw new Error(id)
      const x = e['series-ext']
      if (x === undefined || x === null) throw new Error(id)
      return x
    }
    for (const c of CASES) {
      const x = at(c.id)
      // the dumped case instant: jd_ut (the built-in cases carry no trial offset)
      expect([x.transit.start_jd, x.transit.end_jd], c.id).toEqual([c.jd_ut, c.jd_ut + 8.3])
      expect([x.sun_moon.start_jd, x.sun_moon.end_jd], c.id).toEqual([c.jd_ut, c.jd_ut + 2.3])
      expect(x.sun_moon.topocentric, c.id).toBe(false)
      // every list carries n samples
      for (const s of x.transit.series) for (const p of s.patches) expect([p.lon.length, p.speed.length], c.id).toEqual([p.n, p.n])
      for (const s of x.transit.elongation) for (const p of s.patches) expect([p.e.length, p.e_rate.length], c.id).toEqual([p.n, p.n])
      for (const p of x.sun_moon.patches) {
        for (const k of SM_PATCH_KEYS.slice(3)) expect((p as unknown as Record<string, number[]>)[k]!.length, `${c.id} ${k}`).toBe(p.n)
      }
    }
    expect(at('J2000-Ujjain').transit.basis).toEqual({ ayanamsa: 'LAHIRI', nodes: 'mean', topocentric: false })
    expect(at('true-topo').transit.basis).toEqual({ ayanamsa: 'LAHIRI', nodes: 'true', topocentric: true })
    // the calendar basis is geocentric and follows panchanga.calendarAyanamsa (IR-SKY §4.1)
    expect(at('true-topo').sun_moon.calendar_ayanamsa).toBe('LAHIRI')
    expect(at('raman-chart').transit.basis.ayanamsa).toBe('RAMAN')
    expect(at('raman-chart').sun_moon.calendar_ayanamsa).toBe('RAMAN')
    // under topocentric positions the Moon is sampled every 1/16 d and the others every 1/4 d (IR-SKY §3.3)
    const topo = at('true-topo').transit.series
    expect(topo.find((s) => s.body === 'Mo')!.patches.map((p) => p.step_days)).toEqual([1 / 16])
    expect(topo.find((s) => s.body === 'Sa')!.patches.map((p) => p.step_days)).toEqual([1 / 4])
  })

  /**
   * IR-SU §8.4 through the dump: each window holds one greatest elongation east of IR-SU §7.3 (derived from PAC-NL26),
   * so the body's `sense` starts `east`, turns once to `west` (the sense from a maxElongEast on), at the vector's
   * instant within its tolerance (±30 s Me, ±60 s Ve), and the other body of the pair does not turn.
   */
  it.each([
    ['me-turn', 'SU1-GE-01', 'Ve'],
    ['ve-turn', 'SU1-GE-07', 'Me'],
  ] as const)('%s: the turn of %s is dumped with its instant and sense', (caseId, vectorId, other) => {
    const v = greatestElongation(vectorId)
    expect(v.kind).toBe('maxElongEast')
    const e = entries[CASES.findIndex((c) => c.id === caseId)]
    if (e === undefined || 'error' in e) throw new Error(caseId)
    const x = e['series-ext']
    if (x === undefined || x === null) throw new Error(caseId)
    const sense = (b: PlanetId) => x.transit.elongation.find((s) => s.body === b)!.sense
    const turned = sense(v.body)
    if (turned === null) throw new Error(`${caseId}: ${v.body} has no sense`)
    expect(turned.at_start).toBe('east')
    expect(turned.turns.map((u) => u.sense)).toEqual(['west'])
    const tJd = turned.turns[0]!.t_jd
    expect(tJd).toBeGreaterThan(x.transit.start_jd)
    expect(tJd).toBeLessThan(x.transit.end_jd)
    expect(Math.abs(tJd - jdOfUt(v.expected.ut)) * 86400).toBeLessThanOrEqual(v.tolerance.seconds)
    expect(sense(other)?.turns).toEqual([])
  })

  /**
   * IR-SU §4.1 (SCOPE C29): the Moon's r is positive and that of Mars, Jupiter and Saturn negative over the whole range,
   * so in every case, under every setting of the list, the Moon's sense is `east` and theirs `west`, with no turn.
   */
  it('Mo, Ma, Ju and Sa: one sense in every case, east for the Moon and west for the others, never a turn', () => {
    const expected = { Mo: 'east', Ma: 'west', Ju: 'west', Sa: 'west' } as const
    CASES.forEach((c, i) => {
      const e = entries[i]
      if (e === undefined || 'error' in e) throw new Error(c.id)
      const x = e['series-ext']
      if (x === undefined || x === null) throw new Error(c.id)
      for (const [body, atStart] of Object.entries(expected)) {
        const sense = x.transit.elongation.find((s) => s.body === body)?.sense
        expect(sense, `${c.id}: ${body}`).toEqual({ at_start: atStart, turns: [] })
      }
    })
  })
})
