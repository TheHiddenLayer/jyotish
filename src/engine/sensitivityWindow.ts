/**
 * BT1 and BT5: the sensitivity facts over a window, and the birthplace clock's reading at offsets from the birth
 * (docs/spec/redesign/IR-BT.md §2, §4; INSTRUMENTS-PORT §5.3, §5.4). Owner IR-BT.
 *
 * - `sensitivityWindow` computes the chart with `sensitivity: true` and keeps every field of each fact but `changes`,
 *   which lists the changes over (−W, W] (at most 64, null beyond). The status stays relative to the chart's U.
 * - `wallAt` resolves the birth time only and reads the clock with the chart's own labeller (astro-core §1.4.7) in its
 *   form for a resolved time, so a reading at any change's `atMs` equals that change's `wallMs`.
 */
import type { ChartResult, SensitivityWindow, SensitivityWindowRequest, WallAt, WallAtRequest } from '@shared/types'
import { LADDER_WINDOW_SEC_MAX } from '@shared/types'
import { computeChart, resolveChartTime } from './chart'
import { resolvedWallLabeller, sensitivityWindowFacts } from './sensitivity'
import { assertCalcSettings } from './settings'
import { requireResolved, TimeError } from './time'
import { TransitError, type CancelSignal } from './transits'

/** IR-BT §2.2: a fact with more changes than this inside (−W, W] lists `changes: null`. */
export const MAX_BT1_CHANGES = 64

function cancelled(what: string): TransitError {
  return new TransitError('CANCELLED', `${what} was cancelled`)
}

/**
 * BT1 (IR-BT §2): INVALID_INPUT for an unknown birth time or a `windowSec` that is not an integer from 1 to 7200; the
 * chart's own errors unchanged; CANCELLED when `opts.signal` is aborted before a fact.
 */
export function sensitivityWindow(req: SensitivityWindowRequest, opts: { signal?: CancelSignal } = {}): SensitivityWindow {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', 'sensitivityWindow: the birth time is unknown')
  const w = req.windowSec
  // IR-BT §2.1: IC §6's validator bound (7200 s), checked again for an in-process caller
  if (!Number.isInteger(w) || w < 1 || w > LADDER_WINDOW_SEC_MAX) {
    throw new TimeError('INVALID_INPUT', `sensitivityWindow: windowSec must be an integer from 1 to ${LADDER_WINDOW_SEC_MAX}`)
  }
  return sensitivityWindowOf(computeChart(req.input, req.settings, { sensitivity: true }), w, opts.signal)
}

/**
 * IR-BT §2.2 for a chart computed with `sensitivity: true` (the request's chart, or a dump case's): the chart's facts
 * with their changes over (−W, W].
 */
export function sensitivityWindowOf(chart: ChartResult, windowSec: number, signal?: CancelSignal): SensitivityWindow {
  const beforeFact = (): void => {
    if (signal?.aborted === true) throw cancelled('The sensitivity window')
  }
  return { windowSec, facts: sensitivityWindowFacts(chart, 1000 * windowSec, MAX_BT1_CHANGES, beforeFact) }
}

/**
 * BT5 (IR-BT §4): `wall(ms[i])` for each offset, in the request's order. INVALID_INPUT for an unknown birth time; the
 * time resolution's own errors unchanged (a resolved time always has an offset, so every reading is a number);
 * CANCELLED when `opts.signal` is aborted before the time is resolved. No position is computed.
 */
export function wallAt(req: WallAtRequest, opts: { signal?: CancelSignal } = {}): WallAt {
  if (req.input.timeKnown === false) throw new TimeError('INVALID_INPUT', 'wallAt: the birth time is unknown')
  if (opts.signal?.aborted === true) throw cancelled('The wall-clock reading')
  assertCalcSettings(req.settings)
  const wall = resolvedWallLabeller(req.input, requireResolved(resolveChartTime(req.input, req.settings)), req.settings)
  return { wallMs: req.ms.map((k) => wall(k)) }
}
