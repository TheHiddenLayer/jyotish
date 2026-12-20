/**
 * Cross-check extension "av-trace-ext" (docs/spec/redesign/IR-AV.md §9; IC §13): AV1–AV4. Owner IR-AV. The oracle side
 * is `oracle/py/strength.py` `av_trace_ext`, written from the same text.
 *
 * Per case, from the case's chart (its settings and fixed ΔT, a known time):
 * - `next_bindu`: AV1 for each of the seven bodies from the chart's instant, with the chart's prastāra, settings and
 *   observer;
 * - `trace`: AV2, the chart's own `ashtakavarga.shodhanaTrace` (a known-time chart carries it, §3.1; absent, the dump
 *   throws), §3.4's node-free column included;
 * - `bav_offsets`, `bav_offsets_hold` and `kakshya_source`: AV3, its flag (§4.1, ruling C92) and AV4, read from the
 *   chart (absent, the dump throws).
 *
 * AV6 is not repeated here: `unknown-ext` compares the `ashtakavarga.prastara.<C>` keys (IR-AV §9).
 */
import type { AshtakavargaResult, NextKakshyaBindu, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { nextKakshyaBinduOfChart } from '../kakshyaNext'
import type { DumpExtContext } from './context'

/** IR-AV §9 `next_bindu.<B>`. */
export interface DumpNextBindu {
  search_end_jd: number
  next: null | { t_jd: number; sign: number; slot: number; lord: string; motion: 'direct' | 'retrograde' }
}

/** IR-AV §9 `trace.<T>[sign]`: sign, trikoṇa branch, before, after, ekādhipatya branch, before, after, nodes column. */
export type DumpTraceRow = [
  sign: number,
  triBranch: string,
  triBefore: number,
  triAfter: number,
  ekaBranch: string,
  ekaBefore: number,
  ekaAfter: number,
  nodes: null | [counted: ('Ra' | 'Ke')[], nodeFreeBranch: string, nodeFreeAfter: number],
]

/** One record of the chart's `shodhanaTrace` (IR-AV §3.1). */
type TraceRecord = NonNullable<AshtakavargaResult['shodhanaTrace']>[string][number]

/** IR-AV §9: output shape of "av-trace-ext" (key order as in the spec). */
export interface DumpAvTraceExt {
  next_bindu: Record<SevenPlanetId, DumpNextBindu>
  trace: Record<SevenPlanetId, DumpTraceRow[]>
  bav_offsets: NonNullable<AshtakavargaResult['bavOffsets']>
  bav_offsets_hold: boolean
  kakshya_source: string
}

function nextRow(r: NextKakshyaBindu): DumpNextBindu {
  const n = r.next
  return { search_end_jd: r.searchEnd, next: n === null ? null : { t_jd: n.jdUt, sign: n.sign, slot: n.slot, lord: n.lord, motion: n.motion } }
}

function traceRow(r: TraceRecord): DumpTraceRow {
  const k = r.ekadhipatya
  const nodes: DumpTraceRow[7] = k.nodes === undefined ? null : [[...k.nodes.counted], k.nodes.branch, k.nodes.after]
  return [r.sign, r.trikona.branch, r.trikona.before, r.trikona.after, k.branch, k.before, k.after, nodes]
}

export function avTraceExtDump(ctx: DumpExtContext): DumpAvTraceExt {
  const chart = ctx.chart
  const av = chart.ashtakavarga
  if (av.bavOffsets === undefined || av.bavOffsetsHold === undefined || av.kakshyaSource === undefined) {
    throw new Error('av-trace-ext: the chart has no bavOffsets, bavOffsetsHold or kakshyaSource')
  }
  const shipped = av.shodhanaTrace
  if (shipped === undefined) throw new Error('av-trace-ext: the chart has no shodhanaTrace (every case has a known time, IR-AV §3.1)')

  const next_bindu = {} as Record<SevenPlanetId, DumpNextBindu>
  const rows = {} as Record<SevenPlanetId, DumpTraceRow[]>
  for (const B of SEVEN_PLANET_IDS) next_bindu[B] = nextRow(nextKakshyaBinduOfChart(chart, B, chart.time.jdUt))
  for (const T of SEVEN_PLANET_IDS) {
    const records = shipped[T]
    if (records?.length !== 12) throw new Error(`av-trace-ext: the chart's shodhanaTrace.${T} is not 12 records`)
    rows[T] = records.map(traceRow)
  }
  return { next_bindu, trace: rows, bav_offsets: av.bavOffsets, bav_offsets_hold: av.bavOffsetsHold, kakshya_source: av.kakshyaSource }
}
