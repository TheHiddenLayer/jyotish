/**
 * IR-JA §8 and §10 item 5 (docs/spec/redesign/IR-JA.md; IC §13: each IR's own tests assert that its key is present):
 * the cross-check section "karaka-stability-ext". Through `dumpCases`, on built-in cases (the defaults, `arcsecond`,
 * `sevenNoPitri`, the true node with topocentric positions, a BT6 trial offset, and cross-check case R0163 with its
 * pinned ΔT and a Mercury station inside the windows):
 * - the key is present and not null in every case, with §8's keys in order at every level;
 * - `alternates` is `karakaAlternates` of the case chart's longitudes;
 * - `order_stability` is `orderStabilityAt` at W = 7200 s, `advancement_range` is `advancementRangeAt` at U = 21 600 s,
 *   both on the case's instant, and `karaka_day` is `karakaDayOver` over the case's window (UT-12).
 */
import { describe, expect, it } from 'vitest'
import type { PlanetId } from '@shared/types'
import { withUserDeltaT } from '@engine/ephemeris'
import { karakaAlternates, karakaParticipants } from '@engine/jaimini'
import { advancementRangeAt, karakaDayOver, orderStabilityAt } from '@engine/karakaStability'
import { jdAtMs } from '@engine/sensitivity'
import { caseWindow } from '@engine/unknownTime'
import type { DumpKarakaStabilityExt } from '@engine/dumpExt/karakaStability'
import { caseCalcSettings, caseTrialOffset, dumpCases, type DumpCase } from '../integration/dump-runner'

const CASES: DumpCase[] = [
  { id: 'defaults', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5 },
  {
    id: 'arcsecond',
    jd_ut: 2444313.552088737,
    lat: 13.0878,
    lon: 80.2785,
    alt: 6,
    tz_offset_hours: 5.5,
    dump_settings: { calc: { jaimini: { karaka: { tiePrecision: 'arcsecond' } } } },
  },
  { id: 'sevenNoPitri', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5, dump_settings: { calc: { jaimini: { karaka: { scheme: 'sevenNoPitri' } } } } },
  {
    id: 'true-node-topocentric',
    jd_ut: 2433282.75,
    lat: -33.87,
    lon: -70.65,
    alt: 500,
    tz_offset_hours: -4.5,
    dump_settings: { calc: { core: { nodes: { type: 'true' }, positions: { topocentric: true } } } },
  },
  { id: 'trial', jd_ut: 2447030.473605839, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5, dump_settings: { trial_offset_ms: 3_600_000 } },
  { id: 'R0163', jd_ut: 2465649.8735357085, lat: 56.52435802991505, lon: -0.7709408978145973, alt: 0, tz_offset_hours: 0, delta_t: 0.000837406315828946 },
]

const TOP_KEYS = ['alternates', 'order_stability', 'advancement_range', 'karaka_day']
const DAY_KEYS = ['window_start_jd', 'window_end_jd', 'window_ms', 'eps_ms', 'source', 'ranks', 'karakamsha']

/** The section recomputed from the engine's functions on the case (IR-JA §8), under the case's pinned ΔT if any. */
function expected(c: DumpCase, bodies: Record<string, { lon: number }>): DumpKarakaStabilityExt {
  const settings = caseCalcSettings(c)
  const offset = caseTrialOffset(c)
  const t0 = offset === null ? c.jd_ut : jdAtMs(c.jd_ut, offset)
  const geo = { lat: c.lat, lon: c.lon, elevation: c.alt }
  const run = (): DumpKarakaStabilityExt => {
    const lons: Partial<Record<PlanetId, number>> = {}
    for (const P of karakaParticipants('eight')) lons[P] = bodies[P]?.lon
    const stability = orderStabilityAt(t0, geo, settings, 7_200_000)
    const range = advancementRangeAt(t0, geo, settings, 21_600_000)
    const w = caseWindow({ ...c, jd_ut: t0 }, settings)
    const day = karakaDayOver(w.U0, w.U1, w.geo, settings)
    return {
      alternates: karakaAlternates(lons, settings).map((a) => [a.scheme, a.assignments.map((x) => [x.karaka, x.planet, x.advancement])]),
      order_stability: {
        window_sec: 7200,
        eps_ms: 1,
        events: stability.events.map((e) => [e.atMs, e.kind, e.grahas, e.moves.map((m) => [m.graha, m.fromRank, m.toRank]), e.tiesStarted, e.tiesEnded, e.before, e.after]),
      },
      advancement_range: {
        uncertainty_sec: 21_600,
        by_planet: karakaParticipants(settings.jaimini.karaka.scheme).map((P) => {
          const r = range.byPlanet[P]
          if (r === undefined) throw new Error(`no range for ${P}`)
          return [P, r.intervals, r.ends, r.wraps]
        }),
      },
      karaka_day: {
        window_start_jd: w.U0,
        window_end_jd: w.U1,
        window_ms: day.n,
        eps_ms: 1,
        source: 'jaimini-misc §6.1, §6.2; IR-JA §5',
        ranks: day.ranks.map((r) => [r.karaka, r.stretches.map((s) => [s.planet, s.a, s.b, s.lo, s.hi])]),
        karakamsha: day.karakamsha.map((m) => [m.a, m.b, m.atmakaraka, m.d9Sign]),
      },
    }
  }
  return c.delta_t === undefined ? run() : withUserDeltaT(c.delta_t, run)
}

describe('karaka-stability-ext (IR-JA §8, §10 item 5)', () => {
  const entries = dumpCases(CASES)
  const sections = entries.map((e) => {
    if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
    const x = e['karaka-stability-ext']
    if (x === undefined || x === null) throw new Error(`${e.id}: karaka-stability-ext is ${String(x)}`)
    return { id: e.id, x, bodies: e.bodies as Record<string, { lon: number }> }
  })

  it('is present and not null in every case, with §8\'s keys in order at every level', () => {
    expect(sections.map((s) => s.id)).toEqual(CASES.map((c) => c.id))
    for (const { id, x } of sections) {
      expect(Object.keys(x), id).toEqual(TOP_KEYS)
      expect(Object.keys(x.order_stability), id).toEqual(['window_sec', 'eps_ms', 'events'])
      expect(Object.keys(x.advancement_range), id).toEqual(['uncertainty_sec', 'by_planet'])
      expect(Object.keys(x.karaka_day), id).toEqual(DAY_KEYS)
      expect(x.order_stability.window_sec, id).toBe(7200)
      expect(x.advancement_range.uncertainty_sec, id).toBe(21_600)
    }
  })

  it('equals the engine\'s JA3, JA1, JA2 and JA4 on each case', () => {
    sections.forEach(({ id, x, bodies }, i) => {
      const c = CASES[i] as DumpCase
      const want = expected(c, bodies)
      expect(x.alternates, `${id} alternates`).toEqual(want.alternates)
      expect(x.order_stability, `${id} order_stability`).toEqual(want.order_stability)
      expect(x.advancement_range, `${id} advancement_range`).toEqual(want.advancement_range)
      expect(x.karaka_day, `${id} karaka_day`).toEqual(want.karaka_day)
    })
  })

  it('the cases exercise the schemes, both precisions, events and a station', () => {
    const byId = new Map(sections.map((s) => [s.id, s.x]))
    // sevenNoPitri: the alternates are eight and sevenMatruPutraSame, and Rāhu has no range
    expect(byId.get('sevenNoPitri')?.alternates.map(([s]) => s)).toEqual(['eight', 'sevenMatruPutraSame'])
    expect(byId.get('sevenNoPitri')?.advancement_range.by_planet.map(([P]) => P)).not.toContain('Ra')
    // the bench chart under arcsecond: JA1-D-01's wrap and tie (IR-JA §9.1)
    expect(byId.get('arcsecond')?.order_stability.events.map((e) => e[0])).toEqual([-5_840_710, -5_687_280, -5_685_672])
    // R0163: Mercury's range ends at JA2-D-03's station bracket value (IR-JA §9.2)
    expect(byId.get('R0163')?.advancement_range.by_planet.find(([P]) => P === 'Me')?.[1][0]?.[0]).toBe(12.656950242856553)
  })
})
