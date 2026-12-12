/**
 * Cross-check extension "jaimini2-ext" (docs/ARCHITECTURE.md "Extension registry"; spec jaimini-misc §17): kārakāṃśa
 * and karaka ties (§6.1–§6.2), the sunrise-dependent special lagnas and time-based upagrahas with their availability
 * (§8.7, §9.3–§9.4), the Gulika/Māndi convention (§9.3.3) and the ārūḍhas of every charted varga (§7.4). W1 owner E8.
 * Oracle: oracle/py/jaimini.py `jaimini2_ext`.
 *
 * Everything is read from the case's chart (computed under its `dump_settings.calc` patch) and nothing is recomputed,
 * so the cross-check also covers the chart pipeline's wiring: `karaka_ties` are the chart's own `KARAKA_TIE` warnings
 * (emitted by `computeKarakas` in chart.ts), so a pipeline that drops them shows as a diff against the oracle, and
 * `by_varga` is `chart.arudhas.byVarga` (set by chart.ts); a chart without it fails the section instead of being
 * patched here. Numbers compare at the dump tolerance; everything else by equality. Sign indices 0..11; planet ids
 * Su..Ke.
 */
import type { ArudhaSet, ChartWarning, CoLordResolution, PlanetId, SignIndex, TimeUpagraha, UpagrahaPreset, VargaKey } from '@shared/types'
import { TIME_UPAGRAHA_KEYS, type TimeUpagrahaKey } from '../jaimini'
import type { DumpExtContext } from './context'

/** §17 `co_lords.*`: [lord, deciding rule] with rule 0..5, "fallback" or "parashariSingle". */
export type DumpCoLord = [PlanetId, CoLordResolution['rule']]

/** §17 `by_varga.<V>`. */
export interface DumpVargaArudhas {
  lagna: SignIndex
  /** A1..A12. */
  padas: SignIndex[]
  ul: SignIndex
  ul_house: 2 | 12
  co_lords: { scorpio: DumpCoLord; aquarius: DumpCoLord }
}

/** §17 `time_upagrahas.<name>`. */
export interface DumpTimeUpagraha {
  lon: number
  instant_jd: number
  portion: number
  night: boolean
}

/** Output shape of "jaimini2-ext" (jaimini-misc §17). */
export interface DumpJaimini2Ext {
  karakamsha: { candidates: [PlanetId, SignIndex][]; ambiguous: boolean; rule_id: string }
  karaka_ties: { karaka: string; planets: string[]; vacant: string[]; severity: ChartWarning['severity'] }[]
  special_lagnas: {
    sunrise_jd: number | null
    elapsed_minutes: number | null
    ghatis: number | null
    varnada: SignIndex | null
    sree: number
    pranapada: number | null
  }
  time_upagrahas: Record<TimeUpagrahaKey, DumpTimeUpagraha | null>
  gulika_equals_mandi: boolean
  polar: { special_lagnas: boolean; upagrahas: boolean }
  convention: { gulika: string; mandi: string; preset: UpagrahaPreset | null } | null
  by_varga: Partial<Record<VargaKey, DumpVargaArudhas>>
}

function str(w: ChartWarning, key: string): string {
  const v = w.data?.[key]
  if (typeof v !== 'string') throw new Error(`jaimini2-ext: ${w.code} data.${key} is not a string`)
  return v
}

function list(csv: string): string[] {
  return csv === '' ? [] : csv.split(',')
}

function arudhaDump(set: ArudhaSet, lagna: SignIndex): DumpVargaArudhas {
  return {
    lagna,
    padas: [...set.padas].sort((a, b) => a.house - b.house).map((p) => p.sign),
    ul: set.ul,
    ul_house: set.ulHouse,
    co_lords: {
      scorpio: [set.coLords.scorpio.lord, set.coLords.scorpio.rule],
      aquarius: [set.coLords.aquarius.lord, set.coLords.aquarius.rule],
    },
  }
}

function timeUpagraha(u: TimeUpagraha | null): DumpTimeUpagraha | null {
  return u === null ? null : { lon: u.lon, instant_jd: u.instantJdUt, portion: u.portion, night: u.night }
}

/** True when the chart carries the `SUNRISE_POLAR` of `scope` (§8.7 'specialLagnas', §9.4 'upagrahas'). */
function polar(warnings: readonly ChartWarning[], scope: 'specialLagnas' | 'upagrahas'): boolean {
  return warnings.some((w) => w.code === 'SUNRISE_POLAR' && w.data?.['scope'] === scope)
}

export function jaimini2ExtDump(ctx: DumpExtContext): DumpJaimini2Ext {
  const chart = ctx.chart
  const kk = chart.karakas.karakamsha
  if (kk === undefined) throw new Error('jaimini2-ext: the chart has no kārakāṃśa')
  // §17: the chart's own KARAKA_TIE warnings, in emission order (§6.1 group order; chart dedupe keeps order)
  const ties = chart.warnings.filter((w) => w.code === 'KARAKA_TIE')

  const sl = chart.specialLagnas
  if (sl.sree === null) throw new Error('jaimini2-ext: Sree lagna is null')
  const up = chart.upagrahas
  if (up.gulikaEqualsMandi === undefined) throw new Error('jaimini2-ext: upagrahas.gulikaEqualsMandi is not reported')
  const time = {} as Record<TimeUpagrahaKey, DumpTimeUpagraha | null>
  for (const k of TIME_UPAGRAHA_KEYS) time[k] = timeUpagraha(up[k])

  const conv = chart.warnings.filter((w) => w.code === 'UPAGRAHA_CONVENTION')
  if (conv.length > 1) throw new Error('jaimini2-ext: more than one UPAGRAHA_CONVENTION')
  const c = conv[0]
  const preset = c?.data?.['preset']
  if (c !== undefined && preset !== null && typeof preset !== 'string') throw new Error('jaimini2-ext: UPAGRAHA_CONVENTION preset')

  const byVarga = chart.arudhas.byVarga
  if (byVarga === undefined) throw new Error('jaimini2-ext: the chart has no arudhas.byVarga')
  const by: Partial<Record<VargaKey, DumpVargaArudhas>> = {}
  for (const key of Object.keys(chart.vargas.charts) as VargaKey[]) {
    const set = byVarga[key]
    const vc = chart.vargas.charts[key]
    if (set === undefined || vc === undefined) throw new Error(`jaimini2-ext: no ārūḍhas for charted varga ${key}`)
    by[key] = arudhaDump(set, vc.lagnaSign)
  }

  return {
    karakamsha: { candidates: kk.candidates.map((x) => [x.planet, x.d9Sign]), ambiguous: kk.ambiguous, rule_id: kk.ruleId },
    karaka_ties: ties.map((w) => ({ karaka: str(w, 'karaka'), planets: list(str(w, 'planets')), vacant: list(str(w, 'vacant')), severity: w.severity })),
    special_lagnas: {
      sunrise_jd: sl.sunriseJdUt,
      elapsed_minutes: sl.elapsedMinutes,
      ghatis: sl.ghatis,
      varnada: sl.varnadaSign,
      sree: sl.sree,
      pranapada: sl.pranapada,
    },
    time_upagrahas: time,
    gulika_equals_mandi: up.gulikaEqualsMandi,
    polar: { special_lagnas: polar(chart.warnings, 'specialLagnas'), upagrahas: polar(chart.warnings, 'upagrahas') },
    convention: c === undefined ? null : { gulika: str(c, 'gulikaPoint'), mandi: str(c, 'mandiPoint'), preset: (preset ?? null) as UpagrahaPreset | null },
    by_varga: by,
  }
}
