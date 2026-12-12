/**
 * Cross-check extension "avastha-ext" (docs/ARCHITECTURE.md "Extension registry"; spec jaimini-misc §11.3.8):
 * Dīptādi avasthās. W1 owner E7c. Oracle: oracle/py/avastha.py `avastha_ext`.
 *
 * Both schemes are emitted whatever the active `jaimini.avastha.deeptadiScheme`, so one dump sweeps the scheme; the
 * section also carries the §11.3.2 inputs so a diff points at an input or at a rule. Every field is categorical or an
 * exact multiple of ½: tolerance is equality.
 */
import type { CompoundRelation, DeeptadiScheme, PlanetId, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { splitLongitude } from '../math'
import { deeptadiBphs45, deeptadiChartInputs, deeptadiInputs, deeptadiPhaladeepika3 } from '../deeptadi'
import type { DumpExtContext } from './context'

/** §11.3.8 `inputs.<G>`. */
export interface DumpAvasthaInputs {
  sign: number
  /** Relation to the sign lord (compound, or natural in `naisargika` mode); null when the graha owns the sign. */
  rel: CompoundRelation | null
  malCo: PlanetId[]
  combust: boolean
  retro: boolean
  defeated: boolean
}

export interface DumpAvasthaState {
  key: string
  grade: number
  ruleId: string
  conditions: string[]
}

export interface DumpAvasthaPd3State extends DumpAvasthaState {
  /** Benefic-varga weight; null unless the placement reached the neutral case. */
  B: number | null
  /** jaimini-misc §11.3.1: the state rests on the UNVERIFIED varga test (false where `ChartResult` omits the flag). */
  restsOnVargaTest: boolean
}

/** Output shape of "avastha-ext" (jaimini-misc §11.3.8). */
export interface DumpAvasthaExt {
  scheme: DeeptadiScheme
  inputs: Record<SevenPlanetId, DumpAvasthaInputs>
  bphs45: Record<SevenPlanetId, DumpAvasthaState> & { Ra: null; Ke: null }
  phaladeepika3: Record<SevenPlanetId, DumpAvasthaPd3State> & { Ra: null; Ke: null }
}

export function avasthaExtDump(ctx: DumpExtContext): DumpAvasthaExt {
  const chart = ctx.chart
  const c = deeptadiChartInputs(chart)
  const inputs = {} as Record<SevenPlanetId, DumpAvasthaInputs>
  const bphs45 = {} as Record<SevenPlanetId, DumpAvasthaState>
  const pd3 = {} as Record<SevenPlanetId, DumpAvasthaPd3State>
  for (const p of SEVEN_PLANET_IDS) {
    const x = deeptadiInputs(p, c)
    inputs[p] = {
      sign: splitLongitude(x.lon).sign,
      rel: x.rel,
      malCo: [...x.malCo],
      combust: x.combust,
      retro: x.retro,
      defeated: x.defeated,
    }
    const b = deeptadiBphs45(p, x)
    bphs45[p] = { key: b.key, grade: b.grade, ruleId: b.ruleId, conditions: b.conditions }
    const d = deeptadiPhaladeepika3(p, x, c.natures)
    pd3[p] = { key: d.key, grade: d.grade, ruleId: d.ruleId, conditions: d.conditions, B: d.B, restsOnVargaTest: d.restsOnVargaTest }
  }
  return {
    scheme: chart.settings.jaimini.avastha.deeptadiScheme,
    inputs,
    bphs45: { ...bphs45, Ra: null, Ke: null },
    phaladeepika3: { ...pd3, Ra: null, Ke: null },
  }
}
