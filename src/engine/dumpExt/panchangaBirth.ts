/**
 * Cross-check extension "panchanga-birth-ext" (spec panchanga §8.4): the fields plan E6a added
 * to the birth panchanga, which no other dump key covers. W1 owner E6a. The oracle side is
 * `oracle/py/panchanga_ext.py` `panchanga_birth_ext`, written from the same spec text.
 *
 * Registered in `dumpExt/index.ts` and `oracle/py/dump_registry.py` (the last key of the extension registry).
 *
 * Per case: the case chart's birth panchanga (default settings with the case's `dump_settings.calc` patch):
 * - the echoes of §2.5.4 and §14.3 (`calendar_ayanamsa`, `basis`, `ayana_system`, `ritu_system`);
 * - the ayanamsa-dependent limbs with their §2.5.3 basis (`nakshatra`, `yoga` with its span, `moon_sign`, `sun_sign`);
 * - the calendar-basis masa, year, ayana and ṛtu at the birth instant (§2.5.3; the `panchanga-ext` key has them only
 *   at the sunrise of the civil day);
 * - the §8.2 topocentric dual, the §8.3 `pakshaForDashas`;
 * - the two E6a notes in chart-warning order (§2.5.5, §8.2): code, severity, source, message and data.
 * Instants are `*_jd` (compare.py: 1e-5 d); everything else is exact.
 */
import type { BirthPanchanga, ChartWarning, TopocentricPanchanga } from '@shared/types'
import { pakshaForDashas } from '../panchanga'
import type { DumpExtContext } from './context'

/** The E6a birth-panchanga notes this key compares, in the chart's warning order (spec panchanga §2.5.5, §8.2). */
export const PANCHANGA_BIRTH_NOTE_CODES = ['PANCHANGA_CALENDAR_AYANAMSA', 'PANCHANGA_TOPOCENTRIC_DIFFERS'] as const

export interface DumpPanchangaBirthNote {
  code: string
  severity: ChartWarning['severity']
  source: string
  message: string
  data: Record<string, string | number | boolean | null> | null
}

export interface DumpPanchangaBirthTopo {
  nakshatra: number
  pada: number
  moon_sign: number
  tithi: number
  karana: number
  yoga: number
  paksha: 'shukla' | 'krishna'
}

export interface DumpPanchangaBirthExt {
  calendar_ayanamsa: string
  basis: { nakshatra: string; yoga: string; moon_sign: string; sun_sign: string }
  ayana_system: string
  ritu_system: string
  nakshatra: { index: number; pada: number }
  yoga: { index: number; start_jd: number; end_jd: number }
  moon_sign: number
  sun_sign: number
  paksha: 'shukla' | 'krishna'
  masa: {
    amanta: number
    amanta_adhika: boolean
    kshaya_follows: boolean
    amanta_start_jd: number
    amanta_end_jd: number
    purnimanta: number
    purnimanta_adhika: boolean
  }
  year: {
    shaka: number
    vs_chaitradi: number
    vs_kartikadi: number
    kali: number
    samvatsara_south: number
    samvatsara_north: number
    samvatsara_kartikadi: number
    jovian_running: number
  }
  ayana: 'uttarayana' | 'dakshinayana'
  ritu: string
  topocentric: DumpPanchangaBirthTopo | null
  paksha_for_dashas: 'shukla' | 'krishna'
  notes: DumpPanchangaBirthNote[]
}

function required<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`panchanga-birth-ext: the engine emitted no ${what} (spec panchanga §2.5.4)`)
  return v
}

function topo(t: TopocentricPanchanga | null): DumpPanchangaBirthTopo | null {
  if (t === null) return null
  return { nakshatra: t.nakshatra, pada: t.pada, moon_sign: t.moonSign, tithi: t.tithi, karana: t.karana, yoga: t.yoga, paksha: t.paksha }
}

/** The section for one birth panchanga and the chart's warnings (exported for the test; the key uses the context). */
export function panchangaBirthRecord(b: BirthPanchanga, warnings: readonly ChartWarning[]): DumpPanchangaBirthExt {
  const basis = required(b.basis, 'basis')
  const codes: readonly string[] = PANCHANGA_BIRTH_NOTE_CODES
  const am = b.masa.amanta
  return {
    calendar_ayanamsa: required(b.calendarAyanamsa, 'calendarAyanamsa'),
    basis: { nakshatra: basis.nakshatra, yoga: basis.yoga, moon_sign: basis.moonSign, sun_sign: basis.sunSign },
    ayana_system: required(b.ayanaSystem, 'ayanaSystem'),
    ritu_system: required(b.rituSystem, 'rituSystem'),
    nakshatra: { index: b.nakshatra.index, pada: b.nakshatra.pada },
    yoga: { index: b.yoga.index, start_jd: b.yoga.start, end_jd: b.yoga.end },
    moon_sign: b.moonSign,
    sun_sign: b.sunSign,
    paksha: b.paksha,
    masa: {
      amanta: am.name,
      amanta_adhika: am.adhika,
      kshaya_follows: required(am.kshayaFollows, 'masa.amanta.kshayaFollows'),
      amanta_start_jd: required(am.start, 'masa.amanta.start'),
      amanta_end_jd: required(am.end, 'masa.amanta.end'),
      purnimanta: b.masa.purnimanta.name,
      purnimanta_adhika: b.masa.purnimanta.adhika,
    },
    year: {
      shaka: b.year.shaka,
      vs_chaitradi: b.year.vsChaitradi,
      vs_kartikadi: b.year.vsKartikadi,
      kali: b.year.kali,
      samvatsara_south: b.year.samvatsaraSouth,
      samvatsara_north: b.year.samvatsaraNorth,
      samvatsara_kartikadi: b.year.samvatsaraKartikadi,
      jovian_running: b.year.jovianRunning,
    },
    ayana: b.ayana,
    ritu: b.ritu,
    topocentric: topo(required(b.topocentric, 'topocentric')),
    paksha_for_dashas: pakshaForDashas(b),
    notes: warnings
      .filter((w) => codes.includes(w.code))
      .map((w) => ({ code: w.code, severity: w.severity, source: w.source, message: w.message, data: w.data ?? null })),
  }
}

/** Extension entry point (key "panchanga-birth-ext"). */
export function panchangaBirthExtDump(ctx: DumpExtContext): DumpPanchangaBirthExt {
  return panchangaBirthRecord(ctx.chart.panchanga, ctx.chart.warnings)
}
