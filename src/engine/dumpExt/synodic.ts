/**
 * Cross-check extension "synodic-ext" (docs/spec/redesign/IR-SU.md §8.1; IC §13): SU1. Owner IR-SU. The oracle side is
 * `oracle/py/synodic.py` `synodic_ext`, written from the same text.
 *
 * Per case, with the case's calc settings and fixed ΔT (the runner applies both): the synodic cycle of the Moon, Mars,
 * Mercury, Jupiter, Venus and Saturn, each asked at the case's instant with the case's place as the observer. A cycle
 * that needs a grid point outside the ephemeris range is the error code alone (`DATE_OUT_OF_RANGE`), on both sides; any
 * other error fails the whole section (§8.1 Errors), which `dumpExtSections` writes as null.
 */
import type { SynodicCycle } from '@shared/types'
import { SYNODIC_BODIES, synodicCycle, type SynodicBody } from '../synodic'
import { TransitError } from '../transits'
import type { DumpExtContext } from './context'

export interface DumpSynodicLeg {
  leg: SynodicCycle['legs'][number]['leg']
  t0_jd: number
  t1_jd: number
  e0: number
  e1: number
  sweep: number
  sense: 'east' | 'west'
}

export interface DumpSynodicEvent {
  id: string
  kind: SynodicCycle['events'][number]['kind']
  t_jd: number
  e: number
  lon: number
}

export interface DumpSynodicArc {
  kind: 'asta' | 'vakra'
  t0_jd: number
  t1_jd: number
  e0: number
  e1: number
  clip_start: boolean
  clip_end: boolean
}

export interface DumpSynodicCycle {
  body: SynodicBody
  start_jd: number
  end_jd: number
  leg_at: SynodicCycle['legAt']
  legs: DumpSynodicLeg[]
  events: DumpSynodicEvent[]
  arcs: DumpSynodicArc[]
}

/** IR-SU §8.1: output shape of "synodic-ext" (key order as in the spec). */
export interface DumpSynodicExt {
  jd_ut: number
  cycles: (DumpSynodicCycle | { body: SynodicBody; error: 'DATE_OUT_OF_RANGE' })[]
}

function cycleRow(c: SynodicCycle, body: SynodicBody): DumpSynodicCycle {
  return {
    body,
    start_jd: c.start,
    end_jd: c.end,
    leg_at: c.legAt,
    legs: c.legs.map((l) => ({ leg: l.leg, t0_jd: l.t0, t1_jd: l.t1, e0: l.e0, e1: l.e1, sweep: l.sweep, sense: l.sense })),
    events: c.events.map((x) => ({ id: x.id, kind: x.kind, t_jd: x.jdUt, e: x.e, lon: x.lon })),
    arcs: c.arcs.map((a) => ({ kind: a.kind, t0_jd: a.t0, t1_jd: a.t1, e0: a.e0, e1: a.e1, clip_start: a.clipStart, clip_end: a.clipEnd })),
  }
}

export function synodicExtDump(ctx: DumpExtContext): DumpSynodicExt {
  const chart = ctx.chart
  const jdUt = chart.time.jdUt
  return {
    jd_ut: jdUt,
    cycles: SYNODIC_BODIES.map((body) => {
      try {
        return cycleRow(synodicCycle({ input: chart.input, settings: chart.settings, body, jdUt }), body)
      } catch (e) {
        if (e instanceof TransitError && e.code === 'DATE_OUT_OF_RANGE') return { body, error: e.code }
        throw e
      }
    }),
  }
}
