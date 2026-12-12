/**
 * Cross-check extension "dasha-window-ext" (docs/spec/redesign/IC.md §13): DA2, DA3, rules and the ARCHITECTURE
 * "Extension: dasha-window-ext" text in docs/spec/redesign/IR-DA.md §7.2. Owner IR-DA. Oracle:
 * `oracle/py/dasha_window.py` `dasha_window_ext`, written from the same text.
 *
 * - `envelope_300`: DA2 with U = 300 s, depth 2, over the case tree's MD that contains the birth (DS §2.5 `dashaAt`);
 *   null when no MD contains it (an MD omitted under `trueSolarSidereal`, DS §1.2 R1).
 * - `envelope_21600`: DA2 with U = 21600 s, depth 1, over [jdUt − 21 × 365.25, jdUt + 99 × 365.25).
 * - `window`: DA3 over [jdUt, jdUt + 1095.75), depth 3, flattened in pre-order.
 *
 * Each boundary carries its §3.4 `pieces`. A refused envelope is `{ refused: code }` (INVALID_INPUT or
 * DATE_OUT_OF_RANGE); the oracle's TOLERANCE hook compares the instants, shifts and pieces within 1e-5 d and everything
 * else exactly (IR-DA §7.2).
 */
import type { DashaKey, DashaPeriod, DashaSystem } from '@shared/types'
import { dashaAt } from '../dasha/at'
import { dashaEnvelopeFrom, dashaWindowFrom, type EnvelopeArgs } from '../dasha/window'
import { TimeError } from '../time'
import type { DumpExtContext } from './context'

const SYSTEMS: readonly DashaSystem[] = ['vimshottari', 'yogini', 'ashtottari', 'chara']
const YEAR = 365.25

export type DumpDashaEnvelope =
  | null
  | { refused: 'INVALID_INPUT' | 'DATE_OUT_OF_RANGE' }
  | {
      start_jd: number
      end_jd: number
      depth: number
      edges_ms: number[]
      boundaries: { path: number[]; level: number; jd: number; shift_minus_days: number; shift_plus_days: number; pieces: [number, number][] }[]
      max_dev_days: number
    }

export interface DumpDashaWindowPeriod {
  path: DashaKey[]
  start_jd: number
  end_jd: number
  before_birth: boolean
  zero_length: boolean
}

/** Output shape of "dasha-window-ext" (IR-DA §7.2). */
export interface DumpDashaWindowExt {
  envelope_300: Record<DashaSystem, DumpDashaEnvelope>
  envelope_21600: Record<DashaSystem, DumpDashaEnvelope>
  window: Record<DashaSystem, DumpDashaWindowPeriod[]>
}

function envelope(ctx: DumpExtContext, args: EnvelopeArgs): DumpDashaEnvelope {
  try {
    const { envelope: e, edgesMs, pieces } = dashaEnvelopeFrom(ctx.chart, args)
    return {
      start_jd: args.startJdUt,
      end_jd: args.endJdUt,
      depth: args.depth,
      edges_ms: edgesMs,
      boundaries: e.boundaries.map((b, i) => ({
        path: b.path,
        level: b.level,
        jd: b.jdUt,
        shift_minus_days: b.shiftMinusDays,
        shift_plus_days: b.shiftPlusDays,
        pieces: pieces[i] as [number, number][], // index-aligned with the boundaries (EnvelopeResult)
      })),
      max_dev_days: e.maxDevDays,
    }
  } catch (err) {
    if (err instanceof TimeError && (err.code === 'INVALID_INPUT' || err.code === 'DATE_OUT_OF_RANGE')) return { refused: err.code }
    throw err
  }
}

function flatten(periods: readonly DashaPeriod[], out: DumpDashaWindowPeriod[] = []): DumpDashaWindowPeriod[] {
  for (const p of periods) {
    out.push({ path: [...p.path], start_jd: p.startJdUt, end_jd: p.endJdUt, before_birth: p.beforeBirth, zero_length: p.zeroLength === true })
    flatten(p.children ?? [], out)
  }
  return out
}

export function dashaWindowExtDump(ctx: DumpExtContext): DumpDashaWindowExt {
  const { chart } = ctx
  const jd = chart.time.jdUt
  const out: DumpDashaWindowExt = { envelope_300: {} as DumpDashaWindowExt['envelope_300'], envelope_21600: {} as DumpDashaWindowExt['envelope_21600'], window: {} as DumpDashaWindowExt['window'] }
  for (const system of SYSTEMS) {
    const md = dashaAt(chart.dashas[system], jd, { depth: 1, settings: chart.settings }).chain[0]
    out.envelope_300[system] = md === undefined ? null : envelope(ctx, { system, uncertaintySec: 300, depth: 2, startJdUt: md.startJdUt, endJdUt: md.endJdUt })
  }
  for (const system of SYSTEMS) {
    out.envelope_21600[system] = envelope(ctx, { system, uncertaintySec: 21600, depth: 1, startJdUt: jd - 21 * YEAR, endJdUt: jd + 99 * YEAR })
  }
  for (const system of SYSTEMS) out.window[system] = flatten(dashaWindowFrom(chart, system, jd, jd + 1095.75, 3))
  return out
}
