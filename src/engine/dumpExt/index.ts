/**
 * Registry of the cross-check extension sections (docs/ARCHITECTURE.md "Extension registry"), in dump key order
 * after "dashas-ext". The same keys, in the same order, are registered in oracle/dump.py `EXTERNAL` and in
 * test/integration/dump.test.ts. Frozen with dump.ts (plan C2); a unit's package edits only its `dumpExt/<unit>.ts`.
 * IC (docs/spec/redesign/IC.md §13) registered the eleven instrument keys after "panchanga-birth-ext"; each is omitted
 * from a case's dump while its unit returns undefined (not landed).
 */
import type { DumpExtContext } from './context'
import { avasthaExtDump, type DumpAvasthaExt } from './avastha'
import { avTraceExtDump, type DumpAvTraceExt } from './avTrace'
import { bhavaLinksExtDump, type DumpBhavaLinksExt } from './bhavaLinks'
import { bhaveshaExtDump, type DumpBhaveshaExt } from './bhavesha'
import { calendarYearExtDump, type DumpCalendarYearExt } from './calendarYear'
import { dashaWindowExtDump, type DumpDashaWindowExt } from './dashaWindow'
import { functionalExtDump, type DumpFunctionalExt } from './functional'
import { grahaExtDump, type DumpGrahaExt } from './graha'
import { jaimini2ExtDump, type DumpJaimini2Ext } from './jaimini'
import { karakaStabilityExtDump, type DumpKarakaStabilityExt } from './karakaStability'
import { matchingExtDump, type DumpMatchingExt } from './matching'
import { panchangaBirthExtDump, type DumpPanchangaBirthExt } from './panchangaBirth'
import { panchangaCycleExtDump, type DumpPanchangaCycleExt } from './panchangaCycle'
import { panchanga2ExtDump, type DumpPanchanga2Ext } from './panchangaPeriods'
import { pointsExtDump, type DumpPointsExt } from './points'
import { sensitivityExtDump, type DumpSensitivityExt } from './sensitivity'
import { sensitivityWindowExtDump, type DumpSensitivityWindowExt } from './sensitivityWindow'
import { seriesExtDump, type DumpSeriesExt } from './series'
import { skyExtDump, type DumpSkyExt } from './sky'
import { synodicExtDump, type DumpSynodicExt } from './synodic'
import { timeExtDump, type DumpTimeExt } from './time'
import { transitsExtDump, type DumpTransitsExt } from './transits'
import { transitSpansExtDump, type DumpTransitSpansExt } from './transitSpans'
import { unknownExtDump, type DumpUnknownExt } from './unknownTime'
import { yogasExtDump, type DumpYogasExt } from './yogas'

export type { DumpExtContext } from './context'

/**
 * Each extension key's output (`null` = not computed, or the section threw). The eleven instrument keys are optional:
 * absent while their unit returns undefined (IC §13 "Omitted until landed"); the shipped keys cannot be.
 */
export interface DumpExtSections {
  'time-ext': DumpTimeExt | null
  'sky-ext': DumpSkyExt | null
  'panchanga2-ext': DumpPanchanga2Ext | null
  'graha-ext': DumpGrahaExt | null
  'avastha-ext': DumpAvasthaExt | null
  'jaimini2-ext': DumpJaimini2Ext | null
  'points-ext': DumpPointsExt | null
  'functional-ext': DumpFunctionalExt | null
  'yogas-ext': DumpYogasExt | null
  'matching-ext': DumpMatchingExt | null
  'sensitivity-ext': DumpSensitivityExt | null
  'transits-ext': DumpTransitsExt | null
  'unknown-ext': DumpUnknownExt | null
  'panchanga-birth-ext': DumpPanchangaBirthExt | null
  'series-ext'?: DumpSeriesExt | null
  'panchanga-cycle-ext'?: DumpPanchangaCycleExt | null
  'calendar-year-ext'?: DumpCalendarYearExt | null
  'transit-spans-ext'?: DumpTransitSpansExt | null
  'synodic-ext'?: DumpSynodicExt | null
  'bhavesha-ext'?: DumpBhaveshaExt | null
  'bhava-links-ext'?: DumpBhavaLinksExt | null
  'dasha-window-ext'?: DumpDashaWindowExt | null
  'sensitivity-window-ext'?: DumpSensitivityWindowExt | null
  'karaka-stability-ext'?: DumpKarakaStabilityExt | null
  'av-trace-ext'?: DumpAvTraceExt | null
}

export type DumpExtKey = keyof DumpExtSections

/** The sections in dump key order (an instrument key's unit may return undefined: not landed). */
export const DUMP_EXT: { readonly [K in DumpExtKey]-?: (ctx: DumpExtContext) => DumpExtSections[K] } = {
  'time-ext': timeExtDump,
  'sky-ext': skyExtDump,
  'panchanga2-ext': panchanga2ExtDump,
  'graha-ext': grahaExtDump,
  'avastha-ext': avasthaExtDump,
  'jaimini2-ext': jaimini2ExtDump,
  'points-ext': pointsExtDump,
  'functional-ext': functionalExtDump,
  'yogas-ext': yogasExtDump,
  'matching-ext': matchingExtDump,
  'sensitivity-ext': sensitivityExtDump,
  'transits-ext': transitsExtDump,
  'unknown-ext': unknownExtDump,
  'panchanga-birth-ext': panchangaBirthExtDump,
  'series-ext': seriesExtDump,
  'panchanga-cycle-ext': panchangaCycleExtDump,
  'calendar-year-ext': calendarYearExtDump,
  'transit-spans-ext': transitSpansExtDump,
  'synodic-ext': synodicExtDump,
  'bhavesha-ext': bhaveshaExtDump,
  'bhava-links-ext': bhavaLinksExtDump,
  'dasha-window-ext': dashaWindowExtDump,
  'sensitivity-window-ext': sensitivityWindowExtDump,
  'karaka-stability-ext': karakaStabilityExtDump,
  'av-trace-ext': avTraceExtDump,
}

export const DUMP_EXT_KEYS = Object.keys(DUMP_EXT) as DumpExtKey[]

/**
 * Runs every section; one that throws becomes null with a note on stderr (as oracle/dump.py does). A section whose unit
 * returns undefined has not landed, and its key is left out (IC §13).
 */
export function dumpExtSections(ctx: DumpExtContext): DumpExtSections {
  const out = {} as Record<DumpExtKey, unknown>
  for (const key of DUMP_EXT_KEYS) {
    try {
      const section = DUMP_EXT[key](ctx)
      if (section !== undefined) out[key] = section
    } catch (e) {
      process.stderr.write(`[dump-ts] ${key} failed for case ${ctx.id}: ${e instanceof Error ? e.message : String(e)}\n`)
      out[key] = null
    }
  }
  return out as DumpExtSections
}
