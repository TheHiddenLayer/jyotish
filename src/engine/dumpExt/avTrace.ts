/**
 * Cross-check extension "av-trace-ext" (docs/spec/redesign/IR-AV.md §9; IC §13): AV1–AV4. Owner IR-AV. The oracle side
 * is `oracle/py/strength.py` `av_trace_ext`, written from the same text.
 *
 * Per case, from the case's chart (its settings and fixed ΔT, a known time):
 * - `next_bindu`: AV1 for each of the seven bodies from the chart's instant, with the chart's prastāra, settings and
 *   observer;
 * - `trace`: AV2, from the chart's BAV rows, D1 signs and settings, with §3.4's node-free column, which the dump carries
 *   whether or not `AshtakavargaResult` has the member yet (§14 item 1);
 * - `bav_offsets` and `kakshya_source`: AV3 and AV4, read from the chart.
 *
 * AV6 is not repeated here: `unknown-ext` compares the `ashtakavarga.prastara.<C>` keys (IR-AV §9).
 */
import type { AshtakavargaResult, NextKakshyaBindu, SevenPlanetId } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { shodhanaTraceOf, type AshtakavargaSigns, type EkadhipatyaBranch, type ShodhanaTraceRecord, type TrikonaBranch } from '../ashtakavarga'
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
  triBranch: TrikonaBranch,
  triBefore: number,
  triAfter: number,
  ekaBranch: EkadhipatyaBranch,
  ekaBefore: number,
  ekaAfter: number,
  nodes: null | [counted: ('Ra' | 'Ke')[], nodeFreeBranch: EkadhipatyaBranch, nodeFreeAfter: number],
]

/** IR-AV §9: output shape of "av-trace-ext" (key order as in the spec). */
export interface DumpAvTraceExt {
  next_bindu: Record<SevenPlanetId, DumpNextBindu>
  trace: Record<SevenPlanetId, DumpTraceRow[]>
  bav_offsets: NonNullable<AshtakavargaResult['bavOffsets']>
  kakshya_source: string
}

function nextRow(r: NextKakshyaBindu): DumpNextBindu {
  const n = r.next
  return { search_end_jd: r.searchEnd, next: n === null ? null : { t_jd: n.jdUt, sign: n.sign, slot: n.slot, lord: n.lord, motion: n.motion } }
}

function traceRow(r: ShodhanaTraceRecord): DumpTraceRow {
  const k = r.ekadhipatya
  const nodes: DumpTraceRow[7] = k.nodes === undefined ? null : [[...k.nodes.counted], k.nodes.branch, k.nodes.after]
  return [r.sign, r.trikona.branch, r.trikona.before, r.trikona.after, k.branch, k.before, k.after, nodes]
}

export function avTraceExtDump(ctx: DumpExtContext): DumpAvTraceExt {
  const chart = ctx.chart
  const av = chart.ashtakavarga
  if (av.bavOffsets === undefined || av.kakshyaSource === undefined) throw new Error('av-trace-ext: the chart has no bavOffsets or kakshyaSource')
  const signs = { As: chart.lagna.sign } as AshtakavargaSigns
  for (const p of PLANET_IDS) signs[p] = chart.bodies[p].sign
  const trace = shodhanaTraceOf(av.bav, signs, chart.settings.strength.ashtakavarga)

  const next_bindu = {} as Record<SevenPlanetId, DumpNextBindu>
  const rows = {} as Record<SevenPlanetId, DumpTraceRow[]>
  for (const B of SEVEN_PLANET_IDS) next_bindu[B] = nextRow(nextKakshyaBinduOfChart(chart, B, chart.time.jdUt))
  for (const T of SEVEN_PLANET_IDS) rows[T] = trace[T].map(traceRow)
  return { next_bindu, trace: rows, bav_offsets: av.bavOffsets, kakshya_source: av.kakshyaSource }
}
