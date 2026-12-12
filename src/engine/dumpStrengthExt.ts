/**
 * ARCHITECTURE "Extension: strength-ext": the "strength-ext" section of the cross-check canonical dump (src/engine/
 * dump.ts). Every value is read from the chart's own ChartResult (computeChart) where the chart holds it. Three
 * quantities are not part of a default chart, and the engine's own exported functions supply them with the chart's
 * settings and longitudes; no rule is re-derived here:
 * - `vargas_all.D150`: computeVargas maps D150 only under `vargas.experimental` (vargas §4), so its sign comes from
 *   `vargaSign` (the same function computeVargas uses through `vargaPosition`).
 * - `drishti_virupas`: from `drishtiValue(norm(λ_aspected − λ_aspecting), aspecting, strength.drishti.specialModel)`.
 *   This is the same call that `drishtiOnPoint` makes for Drik bala and bhava drishti (strength §B0.4, §B6, §B9.2).
 * - `karakas.sevenNoPitri` / `karakas.sevenMatruPutraSame`: from `charaKarakas` with only `jaimini.karaka.scheme`
 *   changed. That is the call the chart makes when the user picks that scheme (jaimini-misc §6.1).
 *
 * Units: signs 0..11, longitudes sidereal degrees [0, 360), strengths in virupas. `null` follows the contract's null
 * rules (polar: no sunrise).
 */
import type {
  CalcSettings,
  ChartResult,
  JaiminiSettings,
  KarakasResult,
  PlanetId,
  PointId,
  SevenPlanetId,
  VargaKey,
  VimshopakaScheme,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { signLord } from './dignity'
import { charaKarakas, karakaNames } from './jaimini'
import { norm } from './math'
import { drishtiValue } from './shadbala'
import { vargaSign } from './vargas'

/** Vargas of `vargas_all`, in the contract order (vargas §2 Shodashavarga + §4 extras, D81..D150 last). */
export const STRENGTH_EXT_VARGAS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45',
  'D60', 'D81', 'D108', 'D144', 'D150',
]

const SCHEMES: readonly VimshopakaScheme[] = ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga']
const KARAKA_SCHEMES: readonly JaiminiSettings['karaka']['scheme'][] = ['eight', 'sevenNoPitri', 'sevenMatruPutraSame']
const POINTS: readonly PointId[] = [...PLANET_IDS, 'As']

export interface DumpBhavaHouse {
  madhya: number
  sign: number
  lord: SevenPlanetId
  dig_class: string
  adhipati: number
  dig: number
  drishti: number
  occupation: number
  day_night: number
  total: number
}

/** ARCHITECTURE "Extension: strength-ext" output shape (key order as in the contract and oracle/py/strength_ext.py). */
export interface DumpStrengthExt {
  vimshopaka: Record<VimshopakaScheme, Record<SevenPlanetId, number>>
  /** `null` exactly when strength §B3.0 leaves the Vedic-day context undefined (one `SUNRISE_POLAR` warning). */
  bhava_bala: { birth_period: 'day' | 'night' | 'twilight'; houses: DumpBhavaHouse[] } | null
  /** `null` exactly when Shadbala is (strength §B3.0); Ishta/Kashta are computed with it (C per §B8). */
  ishta_kashta: Record<SevenPlanetId, { ishta: number; kashta: number }> | null
  ashtakavarga_reduced: {
    trikona: Record<SevenPlanetId, number[]>
    ekadhipatya: Record<SevenPlanetId, number[]>
    pinda: Record<SevenPlanetId, { rasi: number; graha: number; shodhya: number }>
  }
  vargas_all: Record<string, Record<string, number>>
  avasthas: { baladi: Record<PlanetId, string>; jagradadi: Record<PlanetId, string | null> }
  tara: Record<PlanetId, number>
  drishti_virupas: Record<SevenPlanetId, Record<PointId, number>>
  rasi_drishti: { signs: boolean[][]; bodies: Record<PointId, Record<PointId, boolean>> }
  special_lagnas: { varnada: number | null; sree: number; pranapada: number | null }
  upapada: number
  karakas: Record<string, Record<string, string | null>>
}

function pointLon(r: ChartResult, p: PointId): number {
  return p === 'As' ? r.lagna.lon : r.bodies[p].lon
}

function pointSign(r: ChartResult, p: PointId): number {
  return p === 'As' ? r.lagna.sign : r.bodies[p].sign
}

function vimshopaka(r: ChartResult): DumpStrengthExt['vimshopaka'] {
  const out = {} as DumpStrengthExt['vimshopaka']
  for (const sc of SCHEMES) {
    const row = {} as Record<SevenPlanetId, number>
    for (const p of SEVEN_PLANET_IDS) {
      const v = r.vargas.vimshopaka[sc][p]
      if (v === undefined) throw new Error(`dump: vimshopaka ${sc} has no ${p}`)
      row[p] = v.score
    }
    out[sc] = row
  }
  return out
}

function bhavaBala(r: ChartResult): DumpStrengthExt['bhava_bala'] {
  const rows = r.strength.bhavaBala
  if (rows === null) return null
  const period = r.strength.context?.birthTimeClass ?? null
  if (period === null) throw new Error('dump: bhava bala present without a birth-time class')
  if (rows.length !== 12) throw new Error(`dump: bhava bala has ${rows.length} rows`)
  const houses = rows.map((row, i) => {
    if (row.bhava !== i + 1) throw new Error(`dump: bhava bala row ${i} is bhava ${row.bhava}`)
    return {
      madhya: row.madhya,
      sign: row.sign,
      lord: signLord(row.sign), // the lord whose shadbala total is `adhipati` (strength §B9.2)
      dig_class: row.digClass,
      adhipati: row.adhipati,
      dig: row.dig,
      drishti: row.drishti,
      occupation: row.occupation,
      day_night: row.dayNight,
      total: row.total,
    }
  })
  return { birth_period: period, houses }
}

function ishtaKashta(r: ChartResult): DumpStrengthExt['ishta_kashta'] {
  const sb = r.strength.shadbala
  if (sb === null) return null
  const out = {} as NonNullable<DumpStrengthExt['ishta_kashta']>
  for (const p of SEVEN_PLANET_IDS) out[p] = { ishta: sb[p].ishta, kashta: sb[p].kashta }
  return out
}

function ashtakavargaReduced(r: ChartResult): DumpStrengthExt['ashtakavarga_reduced'] {
  const av = r.ashtakavarga
  const trikona = {} as Record<SevenPlanetId, number[]>
  const ekadhipatya = {} as Record<SevenPlanetId, number[]>
  const pinda = {} as Record<SevenPlanetId, { rasi: number; graha: number; shodhya: number }>
  for (const p of SEVEN_PLANET_IDS) {
    trikona[p] = [...av.trikona[p]]
    ekadhipatya[p] = [...av.ekadhipatya[p]]
    const pd = av.pinda[p]
    pinda[p] = { rasi: pd.rasi, graha: pd.graha, shodhya: pd.shodhya }
  }
  return { trikona, ekadhipatya, pinda }
}

function vargasAll(r: ChartResult): DumpStrengthExt['vargas_all'] {
  const out: DumpStrengthExt['vargas_all'] = {}
  for (const k of STRENGTH_EXT_VARGAS) {
    const chart = r.vargas.charts[k]
    if (chart === undefined && k !== 'D150') throw new Error(`dump: varga ${k} was not computed`)
    const row: Record<string, number> = {}
    for (const p of POINTS) {
      if (chart === undefined) {
        row[p] = vargaSign(pointLon(r, p), k, r.settings) // D150 is charted only under vargas.experimental
        continue
      }
      const pos = chart.positions[p]
      if (pos === undefined) throw new Error(`dump: ${p} missing in ${k}`)
      row[p] = pos.sign
    }
    out[k] = row
  }
  return out
}

function avasthas(r: ChartResult): DumpStrengthExt['avasthas'] {
  const baladi = {} as Record<PlanetId, string>
  const jagradadi = {} as Record<PlanetId, string | null>
  for (const p of PLANET_IDS) {
    baladi[p] = r.avasthas.baladi[p]
    const j = r.avasthas.jagradadi[p]
    jagradadi[p] = j === 'UNDEFINED' ? null : j // contract: null for a node label NONE
  }
  return { baladi, jagradadi }
}

function tara(r: ChartResult): DumpStrengthExt['tara'] {
  const out = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) out[p] = r.tara[p].tara
  return out
}

function drishtiVirupas(r: ChartResult): DumpStrengthExt['drishti_virupas'] {
  const model = r.settings.strength.drishti.specialModel
  const out = {} as DumpStrengthExt['drishti_virupas']
  for (const y of SEVEN_PLANET_IDS) {
    const row = {} as Record<PointId, number>
    for (const x of POINTS) row[x] = drishtiValue(norm(pointLon(r, x) - pointLon(r, y)), y, model)
    out[y] = row
  }
  return out
}

function rasiDrishti(r: ChartResult): DumpStrengthExt['rasi_drishti'] {
  const table = r.dignity.rasiAspects
  const signs = Array.from({ length: 12 }, (_, a) => {
    const row = table[a]
    if (row === undefined) throw new Error(`dump: rasi drishti row ${a} missing`)
    return Array.from({ length: 12 }, (_, b) => row.includes(b))
  })
  const bodies = {} as DumpStrengthExt['rasi_drishti']['bodies']
  for (const a of POINTS) {
    const row = {} as Record<PointId, boolean>
    const sa = signs[pointSign(r, a)] as boolean[]
    for (const b of POINTS) row[b] = sa[pointSign(r, b)] as boolean
    bodies[a] = row
  }
  return { signs, bodies }
}

function specialLagnas(r: ChartResult): DumpStrengthExt['special_lagnas'] {
  const s = r.specialLagnas
  if (s.sree === null) throw new Error('dump: sree lagna is null')
  return { varnada: s.varnadaSign, sree: s.sree, pranapada: s.pranapada }
}

/** Karaka names of the scheme → planet code, a tie group joined with '/' in assignment order, vacant → null. */
export function karakaDump(k: KarakasResult): Record<string, string | null> {
  const out: Record<string, string | null> = {}
  for (const name of karakaNames(k.scheme)) {
    const ps = k.assignments.filter((a) => a.karaka === name && a.planet !== null).map((a) => a.planet as PlanetId)
    out[name] = ps.length === 0 ? null : ps.join('/')
  }
  return out
}

function withKarakaScheme(s: CalcSettings, scheme: JaiminiSettings['karaka']['scheme']): CalcSettings {
  return { ...s, jaimini: { ...s.jaimini, karaka: { ...s.jaimini.karaka, scheme } } }
}

function karakas(r: ChartResult): DumpStrengthExt['karakas'] {
  const lons = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) lons[p] = r.bodies[p].lon
  const out: DumpStrengthExt['karakas'] = {}
  for (const sc of KARAKA_SCHEMES) {
    const res = r.karakas.scheme === sc ? r.karakas : charaKarakas(lons, withKarakaScheme(r.settings, sc))
    out[sc] = karakaDump(res)
  }
  return out
}

/** The "strength-ext" section (ARCHITECTURE "Extension: strength-ext") of a chart computed with default settings. */
export function strengthExtDump(r: ChartResult): DumpStrengthExt {
  return {
    vimshopaka: vimshopaka(r),
    bhava_bala: bhavaBala(r),
    ishta_kashta: ishtaKashta(r),
    ashtakavarga_reduced: ashtakavargaReduced(r),
    vargas_all: vargasAll(r),
    avasthas: avasthas(r),
    tara: tara(r),
    drishti_virupas: drishtiVirupas(r),
    rasi_drishti: rasiDrishti(r),
    special_lagnas: specialLagnas(r),
    upapada: r.arudhas.ul,
    karakas: karakas(r),
  }
}
