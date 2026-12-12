/**
 * Cross-check extension "matching-ext" (docs/ARCHITECTURE.md "Extension registry"; spec compatibility §8.1): the natal
 * Kuja dosha and the Moon profile of the case's chart. W1 owner E11. Oracle: oracle/py/matching.py `matching_ext`.
 *
 * Read from the case's chart, computed under its `dump_settings.calc` patch: `kuja` is `ChartResult.kuja` (§4.5) and
 * `moon` is the §1 profile of the chart's Moon. Everything is compared exactly except `moon.lon` (contract longitude
 * tolerance, 1e-9°); no TOLERANCE hook.
 */
import type { KujaResult, MoonProfile } from '@shared/types'
import { kujaOfChart } from '../kuja'
import { moonProfile } from '../matching'
import type { DumpExtContext } from './context'

/** compatibility §8.1. */
export interface DumpMatchingExt {
  kuja: KujaResult
  moon: MoonProfile
}

export function matchingExtDump(ctx: DumpExtContext): DumpMatchingExt | null {
  const c = ctx.chart
  return { kuja: c.kuja ?? kujaOfChart(c, c.settings), moon: moonProfile(c.bodies.Mo.lon) }
}
