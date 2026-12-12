/**
 * Cross-check extension "karaka-stability-ext" (docs/spec/redesign/IR-JA.md §8; IC §13): JA3's alternates, JA1 at
 * W = 7200 s and JA2 at U = 21600 s on the case's instant, and JA4 over UT-12's window of the case. Owner IR-JA. The
 * oracle side is `oracle/py/karaka_stability.py` `karaka_stability_ext`, written from the same text.
 *
 * Every leaf is an integer (ms, ranks, D9 signs), a string, a boolean, null, a window JD or an advancement. Integers,
 * strings, booleans and null are compared exactly; the window JDs at compare.py's `_jd` tolerance; the advancements at
 * its 1e-9 float default. Both sides evaluate the same SE values (the pinned-ΔT contract), so a 1-ms difference is
 * reported, never absorbed (IR-JA §8). JA1's `jdUt` and the stretches' JDs are not dumped: both sides compute them from
 * the ms on the grid.
 */
import type { PlanetId } from '@shared/types'
import { karakaAlternates, karakaParticipants } from '../jaimini'
import { advancementRangeAt, karakaDayOver, KARAKA_DAY_SOURCE, KARAKA_EPS_MS, orderStabilityAt } from '../karakaStability'
import { placeGeo } from '../math'
import { caseWindow } from '../unknownTime'
import type { DumpExtContext } from './context'

/** IR-JA §8: JA1's window and JA2's bound, the validators' maxima. */
const DUMP_WINDOW_SEC = 7200
const DUMP_UNCERTAINTY_SEC = 21_600

/** `[at_ms, kind, grahas, [[graha, from_rank, to_rank], …], ties_started, ties_ended, before, after]`. */
export type DumpKarakaEvent = [number, 'cross' | 'wrap', PlanetId[], [PlanetId, number, number][], PlanetId[][], PlanetId[][], PlanetId[], PlanetId[]]

/** Output shape of "karaka-stability-ext" (IR-JA §8), in this key order. */
export interface DumpKarakaStabilityExt {
  /** `[scheme, [[karaka, planet | null, advancement | null], …]]` per alternate scheme. */
  alternates: [string, [string, PlanetId | null, number | null][]][]
  order_stability: { window_sec: number; eps_ms: number; events: DumpKarakaEvent[] }
  /** `[planet, intervals, [end_minus, end_plus], wraps]` per participant in CANON order. */
  advancement_range: { uncertainty_sec: number; by_planet: [PlanetId, [number, number][], [number, number], boolean][] }
  karaka_day: {
    window_start_jd: number
    window_end_jd: number
    window_ms: number
    eps_ms: number
    source: string
    /** `[karaka, [[planet | null, start_ms, end_ms, lo | null, hi | null], …]]` per rank in scheme order. */
    ranks: [string, [PlanetId | null, number, number, number | null, number | null][]][]
    /** `[start_ms, end_ms, atmakaraka, d9_sign | null]` in time order. */
    karakamsha: [number, number, PlanetId, number | null][]
  }
}

function caseNumber(c: Readonly<Record<string, unknown>>, key: string): number {
  const v = c[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`karaka-stability-ext: case field ${key} is not a finite number`)
  return v
}

export function karakaStabilityExtDump(ctx: DumpExtContext): DumpKarakaStabilityExt | null {
  const c = ctx.case
  if (c === null) return null
  const chart = ctx.chart
  const settings = chart.settings
  const t0 = chart.time.jdUt
  const geo = placeGeo(chart.input.place)
  const lons: Partial<Record<PlanetId, number>> = {}
  for (const [P, b] of Object.entries(chart.bodies) as [PlanetId, { lon: number }][]) lons[P] = b.lon

  const stability = orderStabilityAt(t0, geo, settings, 1000 * DUMP_WINDOW_SEC)
  const range = advancementRangeAt(t0, geo, settings, 1000 * DUMP_UNCERTAINTY_SEC)
  const w = caseWindow(
    { jd_ut: caseNumber(c, 'jd_ut'), lat: caseNumber(c, 'lat'), lon: caseNumber(c, 'lon'), alt: caseNumber(c, 'alt'), tz_offset_hours: caseNumber(c, 'tz_offset_hours') },
    settings,
  )
  const day = karakaDayOver(w.U0, w.U1, w.geo, settings)
  return {
    alternates: karakaAlternates(lons, settings).map((a) => [a.scheme, a.assignments.map((x) => [x.karaka, x.planet, x.advancement])]),
    order_stability: {
      window_sec: stability.windowSec,
      eps_ms: stability.epsMs,
      events: stability.events.map((e) => [
        e.atMs,
        e.kind,
        e.grahas,
        e.moves.map((m) => [m.graha, m.fromRank, m.toRank]),
        e.tiesStarted,
        e.tiesEnded,
        e.before,
        e.after,
      ]),
    },
    advancement_range: {
      uncertainty_sec: range.uncertaintySec,
      by_planet: karakaParticipants(settings.jaimini.karaka.scheme).map((P) => {
        const r = range.byPlanet[P]
        if (r === undefined) throw new Error(`karaka-stability-ext: no advancement range for ${P}`)
        return [P, r.intervals, r.ends, r.wraps]
      }),
    },
    karaka_day: {
      window_start_jd: day.U0,
      window_end_jd: day.U1,
      window_ms: day.n,
      eps_ms: KARAKA_EPS_MS,
      source: KARAKA_DAY_SOURCE,
      ranks: day.ranks.map((r) => [r.karaka, r.stretches.map((s) => [s.planet, s.a, s.b, s.lo, s.hi])]),
      karakamsha: day.karakamsha.map((m) => [m.a, m.b, m.atmakaraka, m.d9Sign]),
    },
  }
}
