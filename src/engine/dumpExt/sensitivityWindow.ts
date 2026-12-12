/**
 * Cross-check extension "sensitivity-window-ext" (docs/spec/redesign/IR-BT.md §9; IC §13): BT1 with BT2's names at
 * W = 3600 s, VA1 with BT2's names at the case's U, and VA2 over UT-12's window of the case. Owner IR-BT. The oracle
 * side is `oracle/py/sensitivity.py` `sensitivity_window_ext` (and `oracle/py/unknown_time.py` `vimshopaka_day_range`),
 * written from the same text.
 *
 * Per case (the runner computes the chart with `opts.sensitivity = true`): every leaf is an int, a string, null, a
 * weight (a multiple of ½) or a score bound n/40. Ints, strings and null are compared exactly; a weight that is not
 * whole and the score bounds are compared at compare.py's 1e-9 float default, far below their steps of ½ and 1/40, so
 * a different weight or n is always reported (IR-BT §9). BT5 and every `wallMs` are not dumped: a dump case's clock is
 * one fixed offset, so `wall(k) = birthWallMs + k` (IR-BT §12 Q7).
 */
import type { SensitivityChange, VimshopakaScheme } from '@shared/types'
import { sensitivityWindowOf } from '../sensitivityWindow'
import { caseWindow, vimshopakaDayRange, windowFacts } from '../unknownTime'
import { VIMSHOPAKA_SCHEMES } from '../vargas'
import type { DumpExtContext } from './context'

/** BT1's window of the section (IR-BT §9). */
const DUMP_WINDOW_SEC = 3600

/** One change: `[at_ms, from, to, from_name, to_name]`, the names null where BT2's `part` is absent. */
export type DumpWindowChange = [number, number | null, number | null, string | null, string | null]

/** One BT1 fact: the chart's fields (astro-core §1.4.10's names) and the changes over (−W, W]. */
export interface DumpWindowFact {
  fact: string
  varga: string | null
  value: number
  prev_ms: number | null
  next_ms: number | null
  horizon_ms: number | null
  status: 'stable' | 'unstable' | 'belowResolution'
  changes: DumpWindowChange[] | null
}

/** One VA2 graha: the score range, the grades taken, and `[varga, weight, vishwa_lo, vishwa_hi]` per contribution. */
export interface DumpVimshopakaDayRange {
  score: [number, number]
  grades: string[]
  contributions: [string, number, number, number][]
}

/** Output shape of "sensitivity-window-ext" (IR-BT §9), in this key order. */
export interface DumpSensitivityWindowExt {
  window: { window_sec: number; facts: DumpWindowFact[] }
  varga_cells: [string, string, DumpWindowChange[]][]
  vimshopaka_day_range: Partial<Record<VimshopakaScheme, Record<string, DumpVimshopakaDayRange>>>
}

function caseNumber(c: Readonly<Record<string, unknown>>, key: string): number {
  const v = c[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`sensitivity-window-ext: case field ${key} is not a finite number`)
  return v
}

function change(c: SensitivityChange): DumpWindowChange {
  return [c.atMs, c.from, c.to, c.part?.fromName ?? null, c.part?.toName ?? null]
}

export function sensitivityWindowExtDump(ctx: DumpExtContext): DumpSensitivityWindowExt | null {
  const s = ctx.chart.sensitivity
  const c = ctx.case
  if (s === undefined || s === null || c === null) return null
  const cells = s.vargaCells
  if (cells === undefined) throw new Error('sensitivity-window-ext: the chart has no vargaCells')
  const w = sensitivityWindowOf(ctx.chart, DUMP_WINDOW_SEC)
  const settings = ctx.chart.settings
  const cw = caseWindow(
    { jd_ut: caseNumber(c, 'jd_ut'), lat: caseNumber(c, 'lat'), lon: caseNumber(c, 'lon'), alt: caseNumber(c, 'alt'), tz_offset_hours: caseNumber(c, 'tz_offset_hours') },
    settings,
  )
  const ranges = vimshopakaDayRange(windowFacts(settings, cw.geo, cw.date, cw.U0, cw.U1), ctx.chart)
  const vimshopaka: DumpSensitivityWindowExt['vimshopaka_day_range'] = {}
  for (const scheme of VIMSHOPAKA_SCHEMES) {
    const byPlanet: Record<string, DumpVimshopakaDayRange> = {}
    for (const [P, r] of Object.entries(ranges[scheme])) {
      byPlanet[P] = {
        score: [r.score.lo, r.score.hi],
        grades: [...r.grades],
        contributions: r.contributions.map((x): [string, number, number, number] => [x.varga, x.weight, x.vishwa.lo, x.vishwa.hi]),
      }
    }
    vimshopaka[scheme] = byPlanet
  }
  return {
    window: {
      window_sec: w.windowSec,
      facts: w.facts.map((f) => ({
        fact: f.fact,
        varga: f.varga,
        value: f.value,
        prev_ms: f.prevMs,
        next_ms: f.nextMs,
        horizon_ms: f.horizonMs,
        status: f.status,
        changes: f.changes === null ? null : f.changes.map(change),
      })),
    },
    varga_cells: cells.map((x): [string, string, DumpWindowChange[]] => [x.varga, x.body, x.changes.map(change)]),
    vimshopaka_day_range: vimshopaka,
  }
}
