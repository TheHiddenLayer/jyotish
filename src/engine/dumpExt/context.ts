/**
 * Input of every cross-check extension section (docs/ARCHITECTURE.md "Extension registry"). Frozen with dump.ts
 * (plan C2); each `dumpExt/<unit>.ts` belongs to its unit's package.
 */
import type { ChartResult } from '@shared/types'

export interface DumpExtContext {
  /** Case id. */
  id: string
  /** The chart computed for the case (default settings with the case's `dump_settings.calc` patch applied). */
  chart: ChartResult
  /** The case's `dump_settings` object (or undefined). */
  dumpSettings: unknown
  /** The whole case object, for sections whose cases carry extra fields (e.g. `ishtakala`, `timeKnown`). */
  case: Readonly<Record<string, unknown>> | null
}
