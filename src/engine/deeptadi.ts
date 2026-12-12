/**
 * Dīptādi (mood) avasthās: spec jaimini-misc §11.3, setting `jaimini.avastha.deeptadiScheme` (plan E7 item 6,
 * VER-014). W1 owner E7c.
 *
 * Two schemes, each a graded list (grade 1 = best, the source's own order; §11.3.3):
 * - `bphs45`: BPHS 45.7–9, nine states;
 * - `phaladeepika3`: Phaladīpikā 3.18–20, eleven states (with the PD 1.7 mūlatrikoṇa portions and, in a neutral's
 *   sign, the PD 3.2–3.4 ṣaḍvarga weight B).
 * A placement clause gives the starting grade; Śakta (PD only) can only raise it to 6; each lowering condition can
 * only worsen it; combustion has the last grade of both lists, so it always decides. Rahu and Ketu get no state
 * (§11.3.6) but count as malefic co-tenants.
 *
 * Pure: the inputs are the D1 longitudes and what other modules already computed (relationships, combustion, yuddha,
 * natural natures, retrogression). No ephemeris access. Relations and natures are the profile's in both schemes
 * (§11.3.1); where a scheme's own text prefers another reading, or the sources read its words differently, the spec
 * marks it DISPUTED (§11.3.9 Q1, Q3, Q5, Q9, Q10, Q11).
 */
import type {
  CalcSettings,
  CompoundRelation,
  DeeptadiBphs45Key,
  DeeptadiResult,
  DeeptadiScheme,
  DeeptadiState,
  NaturalNature,
  PlanetId,
  RelationshipsResult,
  SevenPlanetId,
  VargaKey,
  YuddhaPair,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { EXALTATION, OWN_SIGNS, SIGN_LORD } from '@shared/constants'
import type { BaseChart, ChartContext } from './chart'
import { splitLongitude } from './math'
import { planetNatures } from './natures'
import { DEFAULT_CALC_SETTINGS } from './settings'
import { vargaSign } from './vargas'

// ---------------------------------------------------------------------------------------------------
// State tables (§11.3.4, §11.3.5): grade, key, names, ruleId, kind. Names are looked up by key, never by position.
// ---------------------------------------------------------------------------------------------------

/** How a clause acts in the resolution rule (§11.3.3). */
export type DeeptadiClauseKind = 'placement' | 'raising' | 'lowering'

export type DeeptadiPd3StateKey =
  | 'pradipta'
  | 'sukhita'
  | 'svastha'
  | 'mudita'
  | 'shanta'
  | 'shakta'
  | 'nipidita'
  | 'khala'
  | 'suduhkhita'
  | 'atibhita'
  | 'vikala'

export interface DeeptadiStateDef<K extends string = string> {
  /** 1 = best; unique within a scheme (§11.3.3). */
  grade: number
  key: K
  iast: string
  devanagari: string
  ruleId: string
  kind: DeeptadiClauseKind
}

/** §11.3.4: BPHS 45.7–9 (BPHS-Skt), in the order of v. 7. */
export const BPHS45_STATES: readonly DeeptadiStateDef<DeeptadiBphs45Key>[] = [
  { grade: 1, key: 'dipta', iast: 'Dīpta', devanagari: 'दीप्त', ruleId: 'BPHS45.8/svocca', kind: 'placement' },
  { grade: 2, key: 'svastha', iast: 'Svastha', devanagari: 'स्वस्थ', ruleId: 'BPHS45.8/svarksha', kind: 'placement' },
  { grade: 3, key: 'pramudita', iast: 'Pramudita', devanagari: 'प्रमुदित', ruleId: 'BPHS45.8/adhimitra', kind: 'placement' },
  { grade: 4, key: 'shanta', iast: 'Śānta', devanagari: 'शान्त', ruleId: 'BPHS45.8/mitra', kind: 'placement' },
  { grade: 5, key: 'dina', iast: 'Dīna', devanagari: 'दीन', ruleId: 'BPHS45.8/sama', kind: 'placement' },
  { grade: 6, key: 'duhkhita', iast: 'Duḥkhita', devanagari: 'दुःखित', ruleId: 'BPHS45.9/shatru', kind: 'placement' },
  { grade: 7, key: 'vikala', iast: 'Vikala', devanagari: 'विकल', ruleId: 'BPHS45.9/papa-samyuta', kind: 'lowering' },
  { grade: 8, key: 'khala', iast: 'Khala', devanagari: 'खल', ruleId: 'BPHS45.9/khala-griha', kind: 'placement' },
  { grade: 9, key: 'kopa', iast: 'Kopa', devanagari: 'कोप', ruleId: 'BPHS45.9/arka-samyuta', kind: 'lowering' },
]

/** §11.3.5: Phaladīpikā 3.18–19 (PD-Skt), in the order of the verses (PD 3.20: the order is the grade). */
export const PHALADEEPIKA3_STATES: readonly DeeptadiStateDef<DeeptadiPd3StateKey>[] = [
  { grade: 1, key: 'pradipta', iast: 'Pradīpta', devanagari: 'प्रदीप्त', ruleId: 'PD3.18/svocca', kind: 'placement' },
  { grade: 2, key: 'sukhita', iast: 'Sukhita', devanagari: 'सुखित', ruleId: 'PD3.18/trikona', kind: 'placement' },
  { grade: 3, key: 'svastha', iast: 'Svastha', devanagari: 'स्वस्थ', ruleId: 'PD3.18/svagriha', kind: 'placement' },
  { grade: 4, key: 'mudita', iast: 'Mudita', devanagari: 'मुदित', ruleId: 'PD3.18/suhrid', kind: 'placement' },
  { grade: 5, key: 'shanta', iast: 'Śānta', devanagari: 'शान्त', ruleId: 'PD3.18/saumya-varga', kind: 'placement' },
  { grade: 6, key: 'shakta', iast: 'Śakta', devanagari: 'शक्त', ruleId: 'PD3.18/sphuta-rashmi', kind: 'raising' },
  { grade: 7, key: 'nipidita', iast: 'Nipīḍita', devanagari: 'निपीडित', ruleId: 'PD3.19/graha-abhibhuta', kind: 'lowering' },
  { grade: 8, key: 'khala', iast: 'Khala', devanagari: 'खल', ruleId: 'PD3.19/papa-varga', kind: 'placement' },
  { grade: 9, key: 'suduhkhita', iast: 'Suduḥkhita', devanagari: 'सुदुःखित', ruleId: 'PD3.19/shatru-griha', kind: 'placement' },
  { grade: 10, key: 'atibhita', iast: 'Atibhīta', devanagari: 'अतिभीत', ruleId: 'PD3.19/nicha', kind: 'placement' },
  { grade: 11, key: 'vikala', iast: 'Vikala', devanagari: 'विकल', ruleId: 'PD3.19/asta', kind: 'lowering' },
]

/**
 * Both schemes' tables (§11.3.7: a key is read together with its scheme: `vikala`, `khala` and `shanta` mean different
 * things in the two, and `svastha` covers different degrees).
 */
export const DEEPTADI_STATES: Readonly<Record<DeeptadiScheme, readonly DeeptadiStateDef[]>> = {
  bphs45: BPHS45_STATES,
  phaladeepika3: PHALADEEPIKA3_STATES,
}

/** Grade of each state key of one scheme (the resolution rule names states by key, the grades come from the table). */
function gradesOf<K extends string>(table: readonly DeeptadiStateDef<K>[]): Readonly<Record<K, number>> {
  const out = {} as Record<K, number>
  for (const d of table) out[d.key] = d.grade
  return out
}
const GB = gradesOf(BPHS45_STATES)
const GP = gradesOf(PHALADEEPIKA3_STATES)

function byGrade(scheme: DeeptadiScheme, grade: number): DeeptadiStateDef {
  const def = DEEPTADI_STATES[scheme].find((d) => d.grade === grade)
  if (def === undefined) throw new RangeError(`deeptadi: ${scheme} has no grade ${grade}`)
  return def
}

/** The state of `scheme` with value `key` (value-keyed lookup, §11.3.7); throws for an unknown key. */
export function deeptadiStateDef(scheme: DeeptadiScheme, key: string): DeeptadiStateDef {
  const def = DEEPTADI_STATES[scheme].find((d) => d.key === key)
  if (def === undefined) throw new RangeError(`deeptadi: ${scheme} has no state '${key}'`)
  return def
}

// ---------------------------------------------------------------------------------------------------
// Inputs (§11.3.2)
// ---------------------------------------------------------------------------------------------------

/** The §11.3.2 inputs of one graha `p ∈ {Su … Sa}`. */
export interface DeeptadiGrahaInputs {
  /** D1 sidereal longitude (sign and degree by vargas §1.2 splitLongitude). */
  lon: number
  /**
   * p's relation to the lord L of its D1 sign under `jaimini.dignity.relationshipMode` (compound grade, or the
   * natural relation in `naisargika` mode); null when L = p. Read only when a relation clause is reached.
   */
  rel: CompoundRelation | null
  /** Natural malefics (Rahu and Ketu always) in p's D1 sign, other than p, in the order Su … Ke. */
  malCo: readonly PlanetId[]
  /** astro-core §7.2 (`DignityResult.combustion[p].combust`). */
  combust: boolean
  /** astro-core §7.1 speed < 0; Ma, Me, Ju, Ve, Sa only. */
  retro: boolean
  /**
   * The `loser` of at least one war in `DignityResult.yuddha` (astro-core §7.4.5, the single detector). A qualifying
   * pair that is not a war (`yuddhaExcluded`: `excludeCombust` or samāgama) defeats nobody.
   */
  defeated: boolean
}

/** What a chart supplies to build every graha's inputs (all of it computed elsewhere). */
export interface DeeptadiChartInputs {
  /** D1 sidereal longitudes of the nine grahas. */
  lons: Readonly<Record<PlanetId, number>>
  /** Natural natures (strength §B0.3) of the seven grahas; Rahu and Ketu are always malefic here (§11.3.2). */
  natures: Readonly<Record<SevenPlanetId, NaturalNature>>
  relationshipMode: CalcSettings['jaimini']['dignity']['relationshipMode']
  /** jaimini-misc §3 relationship matrices from the D1 signs (`DignityResult.relationships`). */
  relationships: Pick<RelationshipsResult, 'natural' | 'compound'>
  combust: Readonly<Record<PlanetId, boolean>>
  /** `BodyPosition.retrograde` per graha (only Ma … Sa are read). */
  retrograde: Readonly<Record<PlanetId, boolean>>
  /** The wars of `DignityResult.yuddha` (astro-core §7.4.5); only `loser` is read. */
  yuddha: readonly Pick<YuddhaPair, 'loser'>[]
}

/** §11.3.2 nature of any of the nine grahas: Rahu and Ketu always malefic. */
export function deeptadiNature(q: PlanetId, natures: Readonly<Record<SevenPlanetId, NaturalNature>>): NaturalNature {
  return q === 'Ra' || q === 'Ke' ? 'malefic' : natures[q]
}

const isStar = (p: PlanetId): boolean => (STAR_PLANET_IDS as readonly PlanetId[]).includes(p)

/** §11.3.2: the inputs of graha `p` from the chart's quantities. */
export function deeptadiInputs(p: SevenPlanetId, c: DeeptadiChartInputs): DeeptadiGrahaInputs {
  const s = splitLongitude(c.lons[p]).sign
  const L = SIGN_LORD[s]
  if (L === undefined) throw new RangeError(`deeptadi: no lord for sign ${s}`)
  let rel: CompoundRelation | null = null
  if (L !== p) {
    const r = c.relationshipMode === 'naisargika' ? c.relationships.natural[p][L] : c.relationships.compound[p][L]
    if (r === undefined) throw new Error(`deeptadi: relation of ${p} to ${L} is missing`)
    rel = r
  }
  const malCo = PLANET_IDS.filter((q) => q !== p && splitLongitude(c.lons[q]).sign === s && deeptadiNature(q, c.natures) === 'malefic')
  return {
    lon: c.lons[p],
    rel,
    malCo,
    combust: c.combust[p],
    retro: isStar(p) && c.retrograde[p],
    defeated: c.yuddha.some((w) => w.loser === p),
  }
}

// ---------------------------------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------------------------------

/** One graha's state under one scheme, with the grade and every clause that held (§11.3.3 rule 4). */
export interface DeeptadiEvaluation {
  key: string
  grade: number
  ruleId: string
  /** ruleIds of the placement clause and of every condition clause that held, by grade ascending. */
  conditions: string[]
}

/** Phaladīpikā evaluation: also the benefic-varga weight, null unless the placement reached the neutral case. */
export interface DeeptadiPd3Evaluation extends DeeptadiEvaluation {
  B: number | null
  /**
   * §11.3.1: the neutral case was reached and the resolved grade would differ under the other verdict of the
   * UNVERIFIED varga test (Khala for Śānta and back, the same raising and lowering conditions; §11.3.9 Q6).
   */
  restsOnVargaTest: boolean
}

function resolve(scheme: DeeptadiScheme, placement: number, raising: number | null, lowering: readonly number[]): DeeptadiEvaluation {
  let g = placement
  if (raising !== null) g = Math.min(g, raising) // rule 2: can only improve
  for (const l of lowering) g = Math.max(g, l) // rule 3: each can only worsen
  const state = byGrade(scheme, g)
  const held = [placement, ...(raising === null ? [] : [raising]), ...lowering].sort((a, b) => a - b)
  return { key: state.key, grade: g, ruleId: state.ruleId, conditions: held.map((h) => byGrade(scheme, h).ruleId) }
}

function requireRel(p: SevenPlanetId, x: DeeptadiGrahaInputs): CompoundRelation {
  if (x.rel === null) throw new Error(`deeptadi: ${p} reaches a relation clause but its relation is null (§11.3.2)`)
  return x.rel
}

/** BPHS 45.8–9: adhimitra → Pramudita, mitra → Śānta, sama → Dīna, śatru → Duḥkhita, great enemy → Khala (Q1, DISPUTED). */
const BPHS45_BY_RELATION: Readonly<Record<CompoundRelation, number>> = {
  greatFriend: GB.pramudita,
  friend: GB.shanta,
  neutral: GB.dina,
  enemy: GB.duhkhita,
  greatEnemy: GB.khala,
}

/**
 * §11.3.4 `bphs45`: exaltation is whole-sign; own sign; else the relation to the sign lord. Readings chosen where the
 * sources disagree (§11.3.9): Khala = great enemy's sign (Q1, BPHS-G; DISPUTED: Santhanam reads an enemy's sign, PVR a
 * malefic's sign); the debilitation sign has no clause, so the
 * relation to its lord decides (Q2); Kopa = combust (Q3, DISPUTED: the Sanskrit arkasaṃyuta also reads "in the Sun's
 * sign", which no setting offers). Vikala (malefic co-tenant) lowers to 7 and Kopa is 9 by the grade rule, which BPHS
 * does not state [IMPL] (Q7). DISPUTED: Mercury counts as a malefic co-tenant by the profile's Mercury rule (majority
 * by default), while BPHS 3.11 makes it malefic whenever joined with a malefic (Q10); the Moon counts as one while
 * waning by the pakṣa split, while the Aṣṭamī reading (Raman §53), which no setting offers, moves the boundaries (Q11).
 */
export function deeptadiBphs45(p: SevenPlanetId, x: DeeptadiGrahaInputs): DeeptadiEvaluation {
  const s = splitLongitude(x.lon).sign
  let g0: number
  if (s === EXALTATION[p].sign) g0 = GB.dipta
  else if (OWN_SIGNS[p].includes(s)) g0 = GB.svastha
  else g0 = BPHS45_BY_RELATION[requireRel(p, x)]
  const lowering: number[] = []
  if (x.malCo.length > 0) lowering.push(GB.vikala)
  if (x.combust) lowering.push(GB.kopa)
  return resolve('bphs45', g0, null, lowering)
}

/** A half-open portion [lo, hi) of one sign, in degrees (§11.3.5). */
export interface SignPortion {
  sign: number
  lo: number
  hi: number
}

export interface Pd3Placements {
  /** Pradīpta. */
  exalt: readonly SignPortion[]
  /** Sukhita: PD 1.7 mūlatrikoṇa portion. */
  mt: readonly SignPortion[]
  /** Svastha. */
  own: readonly SignPortion[]
  /** Atibhīta: the whole debilitation sign. */
  debil: number
}

const whole = (sign: number): SignPortion => ({ sign, lo: 0, hi: 30 })

/** §11.3.5 portion table (PD 1.6–1.7; Mercury's Vi [20, 30) as own is [IMPL], BPHS 3.53). */
export const PD3_PLACEMENTS: Readonly<Record<SevenPlanetId, Pd3Placements>> = {
  Su: { exalt: [whole(0)], mt: [{ sign: 4, lo: 0, hi: 20 }], own: [{ sign: 4, lo: 20, hi: 30 }], debil: 6 },
  Mo: { exalt: [{ sign: 1, lo: 0, hi: 3 }], mt: [{ sign: 1, lo: 3, hi: 30 }], own: [whole(3)], debil: 7 },
  Ma: { exalt: [whole(9)], mt: [{ sign: 0, lo: 0, hi: 12 }], own: [{ sign: 0, lo: 12, hi: 30 }, whole(7)], debil: 3 },
  Me: { exalt: [{ sign: 5, lo: 0, hi: 15 }], mt: [{ sign: 5, lo: 15, hi: 20 }], own: [{ sign: 5, lo: 20, hi: 30 }, whole(2)], debil: 11 },
  Ju: { exalt: [whole(3)], mt: [{ sign: 8, lo: 0, hi: 10 }], own: [{ sign: 8, lo: 10, hi: 30 }, whole(11)], debil: 9 },
  Ve: { exalt: [whole(11)], mt: [{ sign: 6, lo: 0, hi: 5 }], own: [{ sign: 6, lo: 5, hi: 30 }, whole(1)], debil: 5 },
  Sa: { exalt: [whole(6)], mt: [{ sign: 10, lo: 0, hi: 20 }], own: [{ sign: 10, lo: 20, hi: 30 }, whole(9)], debil: 0 },
}

const inPortion = (list: readonly SignPortion[], s: number, d: number): boolean => list.some((q) => q.sign === s && q.lo <= d && d < q.hi)

/** The PD 3.2 ṣaḍvarga: Rāśi, Horā, Drekkāṇa, Navāṃśa, Dvādaśāṃśa, Triṃśāṃśa. */
export type Pd3Varga = Extract<VargaKey, 'D1' | 'D2' | 'D3' | 'D9' | 'D12' | 'D30'>

/** PD 3.2 ṣaḍvarga with the PD 3.3 weights: full in the Rāśi, half in the others (§11.3.5). */
export const PD3_SHADVARGA: readonly { varga: Pd3Varga; weight: number }[] = [
  { varga: 'D1', weight: 1 },
  { varga: 'D2', weight: 0.5 },
  { varga: 'D3', weight: 0.5 },
  { varga: 'D9', weight: 0.5 },
  { varga: 'D12', weight: 0.5 },
  { varga: 'D30', weight: 0.5 },
]

/**
 * The vargas.md §2 default rules, pinned (PD 3.4 defines exactly these), whatever the profile's vargas settings say:
 * D2 Leo/Cancer hora, D3 1st/5th/9th, no parivritti override (D9, D12 and the unequal D30 have no other method).
 */
export const PD3_VARGA_SETTINGS: CalcSettings = {
  ...DEFAULT_CALC_SETTINGS,
  vargas: { ...DEFAULT_CALC_SETTINGS.vargas, d2: { method: 'parashara' }, d3: { method: 'parashara' }, parivrittiOverride: [] },
}

/** Lord of p's sign in each PD ṣaḍvarga (D2: Leo → Su, Cancer → Mo; D30: the segment lord = lord of the D30 sign). */
export function pd3VargaLords(lon: number): Record<Pd3Varga, SevenPlanetId> {
  const out = {} as Record<Pd3Varga, SevenPlanetId>
  for (const { varga } of PD3_SHADVARGA) {
    const lord = SIGN_LORD[vargaSign(lon, varga, PD3_VARGA_SETTINGS)]
    if (lord === undefined) throw new RangeError(`deeptadi: no lord for the ${varga} sign of ${lon}`)
    out[varga] = lord
  }
  return out
}

/** §11.3.5 benefic-varga weight B = Σ w_v·[nature(lord_v) = benefic]; an exact multiple of ½ in [0, 3.5]. */
export function pd3BeneficVargaWeight(lon: number, natures: Readonly<Record<SevenPlanetId, NaturalNature>>): number {
  const lords = pd3VargaLords(lon)
  let B = 0
  for (const { varga, weight } of PD3_SHADVARGA) {
    if (natures[lords[varga]] === 'benefic') B += weight
  }
  return B
}

/** The B threshold; B is a multiple of ½, so it is never equal to it (§11.3.5). */
export const PD3_B_THRESHOLD = 1.75

/**
 * §11.3.5 `phaladeepika3`: exaltation portion → MT portion → own portion → debilitation sign → relation (friend or
 * great friend: Mudita; enemy or great enemy: Suduḥkhita; neutral: Śānta if B > 1.75, Khala if B < 1.75). Śakta
 * (retrograde) raises to 6, Nipīḍita (defeated in war) lowers to 7, Vikala (combust) is 11.
 * DISPUTED (§11.3.9): Śakta read as retrograde, while PD 3.18 defines it by bright rays (Q5; for Mercury retrogression
 * falls near its faintest); the compound relation against PD 4.10's natural one (Q9); the profile's Mercury rule in B
 * against PD 2.27's any-malefic one (Q10); the Moon's nature in B by the pakṣa split against the Aṣṭamī reading
 * (Q11). UNVERIFIED, held by no source: the weighted ṣaḍvarga test for a neutral's sign (Q6).
 */
export function deeptadiPhaladeepika3(
  p: SevenPlanetId,
  x: DeeptadiGrahaInputs,
  natures: Readonly<Record<SevenPlanetId, NaturalNature>>,
): DeeptadiPd3Evaluation {
  const { sign: s, deg: d } = splitLongitude(x.lon)
  const t = PD3_PLACEMENTS[p]
  let g0: number
  let B: number | null = null
  if (inPortion(t.exalt, s, d)) g0 = GP.pradipta
  else if (inPortion(t.mt, s, d)) g0 = GP.sukhita
  else if (inPortion(t.own, s, d)) g0 = GP.svastha
  else if (s === t.debil) g0 = GP.atibhita
  else {
    const rel = requireRel(p, x)
    if (rel === 'greatFriend' || rel === 'friend') g0 = GP.mudita // suhṛd
    else if (rel === 'enemy' || rel === 'greatEnemy') g0 = GP.suduhkhita // śatru
    else {
      B = pd3BeneficVargaWeight(x.lon, natures)
      if (B === PD3_B_THRESHOLD) throw new Error('deeptadi: B equals 1.75, which a multiple of ½ cannot (§11.3.5)')
      g0 = B > PD3_B_THRESHOLD ? GP.shanta : GP.khala
    }
  }
  const lowering: number[] = []
  if (x.defeated) lowering.push(GP.nipidita)
  if (x.combust) lowering.push(GP.vikala)
  const raising = x.retro ? GP.shakta : null
  const ev = resolve('phaladeepika3', g0, raising, lowering)
  // §11.3.1: would the other verdict of the Q6 varga test resolve to another grade?
  const otherVerdict = g0 === GP.shanta ? GP.khala : GP.shanta
  const restsOnVargaTest = B !== null && resolve('phaladeepika3', otherVerdict, raising, lowering).grade !== ev.grade
  return { ...ev, B, restsOnVargaTest }
}

/** One graha under one scheme; null for Rahu and Ketu (§11.3.6). */
export function evaluateDeeptadi(
  scheme: DeeptadiScheme,
  p: PlanetId,
  c: DeeptadiChartInputs,
): DeeptadiEvaluation | DeeptadiPd3Evaluation | null {
  if (p === 'Ra' || p === 'Ke') return null
  const x = deeptadiInputs(p, c)
  return scheme === 'bphs45' ? deeptadiBphs45(p, x) : deeptadiPhaladeepika3(p, x, c.natures)
}

// ---------------------------------------------------------------------------------------------------
// Chart
// ---------------------------------------------------------------------------------------------------

/**
 * The natural natures the chart already computed (`ChartResult.natures`, strength §B0.3 under the profile settings).
 * While that seam is not computed, the same §B0.3 rule (`planetNatures`) is applied to the chart's longitudes.
 */
function chartNaturesOf(chart: BaseChart): Record<SevenPlanetId, NaturalNature> {
  const out = {} as Record<SevenPlanetId, NaturalNature>
  const computed = chart.natures?.byPlanet
  if (computed !== undefined) {
    for (const p of SEVEN_PLANET_IDS) out[p] = computed[p].nature
    return out
  }
  const lons = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) lons[p] = chart.bodies[p].lon
  const n = planetNatures(lons, chart.settings.strength.common)
  for (const p of SEVEN_PLANET_IDS) out[p] = n[p] === 1 ? 'benefic' : 'malefic'
  return out
}

/** §11.3.2 chart inputs from a computed chart. */
export function deeptadiChartInputs(chart: BaseChart): DeeptadiChartInputs {
  const lons = {} as Record<PlanetId, number>
  const combust = {} as Record<PlanetId, boolean>
  const retrograde = {} as Record<PlanetId, boolean>
  for (const p of PLANET_IDS) {
    lons[p] = chart.bodies[p].lon
    combust[p] = chart.dignity.combustion[p].combust
    retrograde[p] = chart.bodies[p].retrograde
  }
  return {
    lons,
    natures: chartNaturesOf(chart),
    relationshipMode: chart.settings.jaimini.dignity.relationshipMode,
    relationships: chart.dignity.relationships,
    combust,
    retrograde,
    yuddha: chart.dignity.yuddha,
  }
}

/** §11.3.1 output for the active scheme: `{key, iast, devanagari, ruleId}` per graha, null for the nodes. */
export function deeptadiResult(scheme: DeeptadiScheme, c: DeeptadiChartInputs): DeeptadiResult {
  const byPlanet = {} as Record<PlanetId, DeeptadiState | null>
  for (const p of PLANET_IDS) {
    const ev = evaluateDeeptadi(scheme, p, c)
    if (ev === null) {
      byPlanet[p] = null
      continue
    }
    const def = deeptadiStateDef(scheme, ev.key)
    byPlanet[p] = { key: def.key, iast: def.iast, devanagari: def.devanagari, ruleId: def.ruleId }
    if ('restsOnVargaTest' in ev && ev.restsOnVargaTest) byPlanet[p] = { ...byPlanet[p], restsOnVargaTest: true }
  }
  return { scheme, byPlanet }
}

/** `ChartResult.avasthas.deeptadi` (jaimini-misc §11.3.1), for `jaimini.avastha.deeptadiScheme`. */
export function chartDeeptadi(ctx: ChartContext, chart: BaseChart): DeeptadiResult {
  return deeptadiResult(ctx.settings.jaimini.avastha.deeptadiScheme, deeptadiChartInputs(chart))
}
