/**
 * Cross-check extension "sensitivity-ext" (docs/ARCHITECTURE.md "Extension registry"; spec astro-core §1.4.10). W1
 * owner E12. The oracle side is `oracle/py/sensitivity.py` `sensitivity_ext`, written from the same spec text.
 *
 * Per case (the runner computes the chart with `opts.sensitivity = true`; U is `core.birthTimeUncertaintySec`): the
 * uncertainty in ms, the polar flag, every fact in §1.4.1 order and the §1.4.8 warnings in order. Every leaf is an int,
 * bool, string or null, so the section is compared exactly. Messages, `birthWallMs` and the §1.4.7 wall labels
 * (`prevWallMs`, `nextWallMs`, `wallMs`) are not dumped: the dump input has no wall time and no zone (unit tests on both
 * sides check §1.4.7, E12-X-C).
 */
import { SENSITIVITY_WARNING_SOURCE } from '../sensitivity'
import type { DumpExtContext } from './context'

/** One fact (astro-core §1.4.10); `changes` rows are `[at_ms, from, to]`. */
export interface DumpSensitivityFact {
  fact: string
  varga: string | null
  value: number
  prev_ms: number | null
  next_ms: number | null
  horizon_ms: number | null
  status: 'stable' | 'unstable' | 'belowResolution'
  changes: [number, number | null, number | null][] | null
}

/** One §1.4.8 warning; for SENSITIVITY_LAGNA_POLAR every field but `code` is null. */
export interface DumpSensitivityWarning {
  code: string
  fact: string | null
  varga: string | null
  vargas: string | null
  margin_ms: number | null
  side: string | null
}

/** Output shape of "sensitivity-ext" (astro-core §1.4.10; key order as in the spec and the oracle). */
export interface DumpSensitivityExt {
  uncertainty_ms: number
  lagna_computed: boolean
  facts: DumpSensitivityFact[]
  warnings: DumpSensitivityWarning[]
}

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const int = (v: unknown): number | null => (typeof v === 'number' ? v : null)

export function sensitivityExtDump(ctx: DumpExtContext): DumpSensitivityExt | null {
  const s = ctx.chart.sensitivity
  if (s === undefined || s === null) return null
  return {
    uncertainty_ms: 1000 * s.uncertaintySec,
    lagna_computed: s.lagnaComputed,
    facts: s.facts.map((f) => ({
      fact: f.fact,
      varga: f.varga,
      value: f.value,
      prev_ms: f.prevMs,
      next_ms: f.nextMs,
      horizon_ms: f.horizonMs,
      status: f.status,
      changes: f.changes === null ? null : f.changes.map((c): [number, number | null, number | null] => [c.atMs, c.from, c.to]),
    })),
    warnings: ctx.chart.warnings
      .filter((w) => w.source === SENSITIVITY_WARNING_SOURCE)
      .map((w) => {
        const d = w.data ?? {}
        return {
          code: w.code,
          fact: str(d['fact']),
          varga: str(d['varga']),
          vargas: str(d['vargas']),
          margin_ms: int(d['marginMs']),
          side: str(d['side']),
        }
      }),
  }
}
