/**
 * Cross-check extension "bhavesha-ext" (docs/spec/redesign/IC.md §13): OV1 + OV2, rules and the ARCHITECTURE
 * "Extension: bhavesha-ext" text in docs/spec/redesign/IR-OV.md §7. Owner IR-OV. Oracle: `oracle/py/bhavesha.py`
 * `bhavesha_ext`, written from the same text.
 *
 * - `lagna`: the case chart's own `bhavesha` (a dump case has a known time, so its reference is the Lagna); a chart
 *   without the field is an error of the section.
 * - `moon`: the record of the same chart counted from its Moon's sign, so the Candra-lagna path is cross-checked on
 *   every case.
 *
 * Every value is an integer, a boolean, a string, null or a list of these, compared exactly: no TOLERANCE hook.
 */
import type { BhaveshaResult, PlanetId } from '@shared/types'
import { bhaveshaFrom, chartYogaKeys } from '../bhavesha'
import type { DumpExtContext } from './context'

export interface DumpBhaveshaHouse {
  h: number
  sign: number
  lord: PlanetId
  lord_house: number
  count_from_house: number
  own_house: boolean
  dusthana_from: 6 | 8 | 12 | null
  occupants: PlanetId[]
}

/** One record of the section (IR-OV §7), keys in this order. */
export interface DumpBhaveshaRecord {
  reference: BhaveshaResult['reference']
  houses: DumpBhaveshaHouse[]
  terminals: { members: number[]; kind: 'own' | 'exchange' | 'cycle'; basin: number[] }[]
  terminal_of: number[]
  paths: number[][]
  exchanges: { a: number; b: number; yoga_key: string | null }[]
  source: string
}

/** Output shape of "bhavesha-ext" (IR-OV §7). */
export interface DumpBhaveshaExt {
  lagna: DumpBhaveshaRecord
  moon: DumpBhaveshaRecord
}

function dumpRecord(r: BhaveshaResult): DumpBhaveshaRecord {
  return {
    reference: r.reference,
    houses: r.houses.map((x) => ({
      h: x.h,
      sign: x.sign,
      lord: x.lord,
      lord_house: x.lordHouse,
      count_from_house: x.countFromHouse,
      own_house: x.ownHouse,
      dusthana_from: x.dusthanaFrom,
      occupants: [...x.occupants],
    })),
    terminals: r.cycles.terminals.map((t) => ({ members: [...t.members], kind: t.kind, basin: [...t.basin] })),
    terminal_of: [...r.cycles.terminalOf],
    paths: r.cycles.paths.map((p) => [...p]),
    exchanges: r.exchanges.map((e) => ({ a: e.a, b: e.b, yoga_key: e.yogaKey })),
    source: r.source,
  }
}

export function bhaveshaExtDump(ctx: DumpExtContext): DumpBhaveshaExt {
  const { chart } = ctx
  if (chart.bhavesha === undefined) throw new Error('bhavesha-ext: ChartResult.bhavesha was not computed')
  return {
    lagna: dumpRecord(chart.bhavesha),
    moon: dumpRecord(bhaveshaFrom('moon', chart.bodies.Mo.sign, chart.bodies, chartYogaKeys(chart))),
  }
}
