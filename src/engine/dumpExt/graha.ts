/**
 * Cross-check extension "graha-ext" (docs/ARCHITECTURE.md "Extension registry"; spec vargas §1.5.5). W1 owner E7a.
 * Oracle: oracle/py/dignity.py `graha_ext`.
 *
 * - `vargaDignity`: the vargas §1.5 record of every graha (Su … Ke) in each of the 16 Shodashavarga charts, as
 *   `computeVargas` attached it to `VargaPosition.dignity`, with the varga sign.
 * - `yuddha` / `yuddhaExcluded`: `DignityResult.yuddha` and `.yuddhaExcluded` (astro-core §7.4.5), in their order.
 * - `combustionOrbs` (field owner IR-SU, docs/spec/redesign/IR-SU.md §8.2): `dignity.combustion[P].orbs` (SU3) of the
 *   nine grahas Su … Ke, `{direct, retrograde}`, or null for Su, Ra and Ke, which have no orb; compared exactly (the
 *   numbers are settings).
 *
 * Every field is categorical except `separationDeg`, the latitudes and the magnitudes, compared at 1e-9 by the default
 * rules of the canonical dump; no TOLERANCE hook. The magnitudes are SE `pheno_ut` of the app's build on both sides (the
 * oracle calls this build too, because pyswisseph 2.10.03's `swe_pheno` differs; vargas §1.5.5, §12 item 15).
 */
import type {
  CombustionInfo,
  DignityKey,
  NaturalRelation,
  PlanetId,
  SevenPlanetId,
  StarPlanetId,
  TemporalRelation,
  CompoundRelation,
  VargaDignity,
  VargaKey,
  YuddhaDecidingRule,
  YuddhaExclusion,
} from '@shared/types'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import type { DumpExtContext } from './context'

/** vargas §1.5.5: one graha in one varga. */
export interface DumpVargaDignity {
  sign: number
  lord: SevenPlanetId
  inExaltSign: boolean
  inDebilSign: boolean
  inMtSign: boolean
  inOwnSign: boolean
  naisargika: NaturalRelation | null
  tatkalika: TemporalRelation | null
  compound: CompoundRelation | null
  partition: VargaDignity['partition']
  display: DignityKey
}

export interface DumpYuddhaPair {
  a: StarPlanetId
  b: StarPlanetId
  separationDeg: number
  latA: number
  latB: number
  magA: number | null
  magB: number | null
  winner: StarPlanetId
  loser: StarPlanetId
  rule: YuddhaDecidingRule
}

/** Output shape of "graha-ext" (vargas §1.5.5). */
export interface DumpGrahaExt {
  /** graha (Su … Ke) → Shodashavarga key (D1 … D60) → record. */
  vargaDignity: Record<PlanetId, Record<VargaKey, DumpVargaDignity>>
  yuddha: DumpYuddhaPair[]
  yuddhaExcluded: Pick<YuddhaExclusion, 'a' | 'b' | 'separationDeg' | 'reason' | 'combustA' | 'combustB'>[]
  /** IR-SU §8.2: graha (Su … Ke) → its two combustion orbs, or null when it has none (never combust). */
  combustionOrbs: Record<PlanetId, CombustionInfo['orbs']>
}

export function grahaExtDump(ctx: DumpExtContext): DumpGrahaExt {
  const chart = ctx.chart
  const vargaDignity = {} as Record<PlanetId, Record<VargaKey, DumpVargaDignity>>
  for (const p of PLANET_IDS) {
    const row = {} as Record<VargaKey, DumpVargaDignity>
    for (const v of SHODASHAVARGA_KEYS) {
      const pos = chart.vargas.charts[v]?.positions[p]
      const d = pos?.dignity
      if (pos === undefined || d === undefined || d === null) throw new Error(`graha-ext: no varga dignity for ${p} in ${v}`)
      row[v] = {
        sign: pos.sign,
        lord: d.lord,
        inExaltSign: d.inExaltSign,
        inDebilSign: d.inDebilSign,
        inMtSign: d.inMtSign,
        inOwnSign: d.inOwnSign,
        naisargika: d.naisargika,
        tatkalika: d.tatkalika,
        compound: d.compound,
        partition: d.partition,
        display: d.display,
      }
    }
    vargaDignity[p] = row
  }
  const combustionOrbs = {} as DumpGrahaExt['combustionOrbs']
  for (const p of PLANET_IDS) combustionOrbs[p] = chart.dignity.combustion[p].orbs
  return {
    vargaDignity,
    yuddha: chart.dignity.yuddha.map((y) => ({
      a: y.a,
      b: y.b,
      separationDeg: y.separationDeg,
      latA: y.latA,
      latB: y.latB,
      magA: y.magA,
      magB: y.magB,
      winner: y.winner,
      loser: y.loser,
      rule: y.rule,
    })),
    yuddhaExcluded: chart.dignity.yuddhaExcluded.map((x) => ({
      a: x.a,
      b: x.b,
      separationDeg: x.separationDeg,
      reason: x.reason,
      combustA: x.combustA,
      combustB: x.combustB,
    })),
    combustionOrbs,
  }
}
