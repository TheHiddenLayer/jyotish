/**
 * Cross-check extension "series-ext" (docs/spec/redesign/IR-SKY.md §8, for INT to fold into ARCHITECTURE "Extension:
 * series-ext"): GO4 (+SU2) and PA1. Owner IR-SKY. The oracle side is `oracle/py/series.py` `series_ext`, written from
 * the same text.
 *
 * Per case, with the case's calc settings and fixed ΔT (the runner applies both): `transitSeries` for all nine bodies
 * with elongations over [jd_ut, jd_ut + 8.3], each but Rāhu's and Ketu's with its leg sense (IR-SU §8.4), and
 * `sunMoonSeries` at the case place over [jd_ut, jd_ut + 2.3]. Both windows are inside the range for every generated
 * case; a throw (DATE_OUT_OF_RANGE included) makes the section null through the registry, as it does on the oracle
 * side.
 */
import type { AyanamsaMode, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { sunMoonSeries, transitSeries } from '../series'
import type { DumpExtContext } from './context'

/** IR-SKY §8.1: the window lengths in days of the two parts. */
const SERIES_EXT_TRANSIT_DAYS = 8.3
const SERIES_EXT_SUN_MOON_DAYS = 2.3

export interface DumpSeriesLonPatch { t0_jd: number; step_days: number; n: number; lon: number[]; speed: number[] }
export interface DumpSeriesElongPatch { t0_jd: number; step_days: number; n: number; e: number[]; e_rate: number[] }
/** IR-SKY §8.1, IR-SU §8.4: the leg sense of one of SU1's six grahas, its turns inside the window in time order. */
export interface DumpSeriesSense {
  at_start: 'east' | 'west'
  turns: { t_jd: number; sense: 'east' | 'west' }[]
}

export interface DumpSeriesSunMoonPatch {
  t0_jd: number
  step_days: number
  n: number
  sun_lon: number[]
  sun_speed: number[]
  moon_lon: number[]
  moon_speed: number[]
  elong: number[]
  elong_rate: number[]
  yoga_sum: number[]
  yoga_rate: number[]
  phase_k: number[]
  phase_k_rate: number[]
}

/** Output shape of "series-ext" (IR-SKY §8.1; key order as in the spec). */
export interface DumpSeriesExt {
  transit: {
    start_jd: number
    end_jd: number
    basis: { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; topocentric: boolean }
    series: { body: PlanetId; max_error_deg: number; patches: DumpSeriesLonPatch[] }[]
    elongation: { body: PlanetId; max_error_deg: number; patches: DumpSeriesElongPatch[]; sense: DumpSeriesSense | null }[]
  }
  sun_moon: {
    start_jd: number
    end_jd: number
    calendar_ayanamsa: AyanamsaMode
    topocentric: boolean
    max_error_deg: number
    max_error_phase: number
    patches: DumpSeriesSunMoonPatch[]
  }
}

export function seriesExtDump(ctx: DumpExtContext): DumpSeriesExt {
  const { chart } = ctx
  const jd = chart.time.jdUt
  const t = transitSeries({
    input: chart.input,
    settings: chart.settings,
    bodies: [...PLANET_IDS],
    startJdUt: jd,
    endJdUt: jd + SERIES_EXT_TRANSIT_DAYS,
    elongation: true,
  })
  // transitSeries returns elongations whenever the request asks for them (IR-SKY §3.5)
  if (t.elongation === null) throw new Error('series-ext: transitSeries returned no elongation for elongation: true')
  const sm = sunMoonSeries({
    place: chart.input.place,
    settings: chart.settings,
    startJdUt: jd,
    endJdUt: jd + SERIES_EXT_SUN_MOON_DAYS,
  })
  return {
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
        t0_jd: p.t0,
        step_days: p.stepDays,
        n: p.n,
        sun_lon: p.sunLon,
        sun_speed: p.sunSpeed,
        moon_lon: p.moonLon,
        moon_speed: p.moonSpeed,
        elong: p.elong,
        elong_rate: p.elongRate,
        yoga_sum: p.yogaSum,
        yoga_rate: p.yogaRate,
        phase_k: p.phaseK,
        phase_k_rate: p.phaseKRate,
      })),
    },
  }
}
