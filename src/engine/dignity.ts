/**
 * Sign lords, dignities, relationships (naisargika / tatkalika / panchadha), varga dignity, graha drishti (whole-sign
 * with BPHS quarter grades), rasi drishti, avasthas (baladi, jagradadi) and graha yuddha.
 * Spec: docs/spec/jaimini-misc.md §1–§5, §11; vargas §1.5 (varga dignity); astro-core §7.4 (graha yuddha, the single
 * definition and the only detector). Combustion (astro-core §7.2) is computed in ephemeris.ts (`combustion`) and is
 * passed in; `computeDignity` adds the two orbs of every graha that has them (SU3, `combustionOrbs`,
 * docs/spec/redesign/IR-SU.md §3).
 * Sputa (virupa) drishti lives in one place only: strength §B0.4, `drishtiValue` in shadbala.ts (jaimini-misc §4.2).
 *
 * Pure: no ephemeris access. Inputs are sidereal longitudes / latitudes (and optional visual magnitudes).
 */
import type {
  BaladiAvastha,
  BodyPosition,
  CalcSettings,
  ChartWarning,
  CombustionInfo,
  CompoundRelation,
  DignityKey,
  DignityResult,
  GrahaAspect,
  GrahaYuddhaSettings,
  JagradadiAvastha,
  AvasthasResult,
  JaiminiSettings,
  NaturalRelation,
  PlanetId,
  RelationshipsResult,
  SevenPlanetId,
  StarPlanetId,
  TemporalRelation,
  Twelve,
  VargaDignity,
  YuddhaDecidingRule,
  YuddhaExclusion,
  YuddhaPair,
} from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { EXALTATION, MOOLATRIKONA, OWN_SIGNS, POINT_NAMES, SIGN_CO_LORD, SIGN_LORD } from '@shared/constants'
import { countSigns, mod, signedDiff, splitLongitude } from './math'

function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i]
  if (v === undefined) throw new RangeError(`dignity: index ${i} out of range`)
  return v
}

function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Ra' && p !== 'Ke'
}

// ---------------------------------------------------------------------------------------------------
// §1 Sign lords
// ---------------------------------------------------------------------------------------------------

/** spec jaimini-misc §1 (BPHS 4.6–24): single Parashari lord of a sign. */
export function signLord(sign: number): SevenPlanetId {
  return at(SIGN_LORD, mod(sign, 12))
}

/** spec jaimini-misc §1: co-lord (Ke for Scorpio, Ra for Aquarius; PVR §9.2, BPHS 47.34–39½), else null. */
export function signCoLord(sign: number): PlanetId | null {
  return SIGN_CO_LORD[mod(sign, 12)] ?? null
}

// ---------------------------------------------------------------------------------------------------
// §2 Dignities
// ---------------------------------------------------------------------------------------------------

export interface NodeDignitySigns {
  exalt: number
  debil: number
  mt: number
  own: readonly number[]
}

/**
 * spec jaimini-misc §2.3 Rahu/Ketu dignity signs by `dignity.nodeScheme` (whole-sign only; MT counts over the whole
 * sign [IMPL]). Debilitation = 7th from exaltation (BPHS 3.49–50 by analogy [IMPL]). `none` → null.
 */
export function nodeDignitySigns(node: 'Ra' | 'Ke', scheme: JaiminiSettings['dignity']['nodeScheme']): NodeDignitySigns | null {
  switch (scheme) {
    case 'bphs47': // BPHS 47.34–39½
      return node === 'Ra' ? { exalt: 1, debil: 7, mt: 2, own: [10] } : { exalt: 7, debil: 1, mt: 8, own: [7] }
    case 'bphs47AltOwn': // BPHS 47.34–39½ "some sages": Rahu owns Kanya, Ketu owns Meen
      return node === 'Ra' ? { exalt: 1, debil: 7, mt: 2, own: [5] } : { exalt: 7, debil: 1, mt: 8, own: [11] }
    case 'pvr': // PVR Table 6
      return node === 'Ra' ? { exalt: 2, debil: 8, mt: 5, own: [10] } : { exalt: 8, debil: 2, mt: 11, own: [7] }
    case 'none':
      return null
  }
}

/** Exaltation sign of a graha (seven: BPHS 3.49–50; nodes: per node scheme), or null. */
export function exaltationSign(p: PlanetId, settings: CalcSettings): number | null {
  if (isSeven(p)) return EXALTATION[p].sign
  return nodeDignitySigns(p, settings.jaimini.dignity.nodeScheme)?.exalt ?? null
}

/**
 * spec jaimini-misc §2.4 inExaltation. `bphsSplit` (default, BPHS 3.51–54): Moon only Ta [0,3), Mercury only Vi [0,15),
 * others the whole sign. `wholeSign` (UNVERIFIED): the whole exaltation sign.
 */
export function inExaltation(p: SevenPlanetId, sign: number, deg: number, scope: JaiminiSettings['dignity']['exaltationScope']): boolean {
  if (sign !== EXALTATION[p].sign) return false
  if (scope === 'wholeSign') return true
  if (p === 'Mo') return deg < 3
  if (p === 'Me') return deg < 15
  return true
}

/**
 * spec jaimini-misc §2.4, first three branches (BPHS 3.51–54 degree ranges, `exaltationScope` honoured): 'exalted',
 * 'moolatrikona' or 'own' for one of the seven grahas at (sign, deg), else null. This is `VargaDignity.partition` in D1
 * (vargas §1.5.1) and the start of `dignityOf`.
 */
export function d1Partition(
  p: SevenPlanetId,
  sign: number,
  deg: number,
  scope: JaiminiSettings['dignity']['exaltationScope'],
): 'exalted' | 'moolatrikona' | 'own' | null {
  if (inExaltation(p, sign, deg, scope)) return 'exalted'
  const mt = MOOLATRIKONA[p]
  if (sign === mt.sign && mt.from <= deg && deg < mt.to) return 'moolatrikona' // half-open [lo, hi)
  if (OWN_SIGNS[p].includes(sign)) return 'own'
  return null
}

/** vargas §1.5.1 sign membership: the four sign-level booleans of `VargaDignity`. */
export interface SignDignityFlags {
  inExaltSign: boolean
  inDebilSign: boolean
  inMtSign: boolean
  inOwnSign: boolean
}

/** vargas §1.5.1 sign table of the seven grahas (jaimini-misc §2.1–2.2; BPHS 3.49–54): whole signs, no degree ranges. */
export function grahaSignFlags(p: SevenPlanetId, sign: number): SignDignityFlags {
  const s = mod(sign, 12)
  return {
    inExaltSign: s === EXALTATION[p].sign,
    inDebilSign: s === EXALTATION[p].debilSign,
    inMtSign: s === MOOLATRIKONA[p].sign,
    inOwnSign: OWN_SIGNS[p].includes(s),
  }
}

/** vargas §1.5.1 sign membership of any graha; nodes use `jaimini.dignity.nodeScheme` (all false under `none`). */
export function signDignityFlags(p: PlanetId, sign: number, settings: CalcSettings): SignDignityFlags {
  if (isSeven(p)) return grahaSignFlags(p, sign)
  const s = mod(sign, 12)
  const nd = nodeDignitySigns(p, settings.jaimini.dignity.nodeScheme)
  if (nd === null) return { inExaltSign: false, inDebilSign: false, inMtSign: false, inOwnSign: false }
  return { inExaltSign: s === nd.exalt, inDebilSign: s === nd.debil, inMtSign: s === nd.mt, inOwnSign: nd.own.includes(s) }
}

// ---------------------------------------------------------------------------------------------------
// §3 Relationships
// ---------------------------------------------------------------------------------------------------

const F: NaturalRelation = 'friend'
const N: NaturalRelation = 'neutral'
const E: NaturalRelation = 'enemy'

/**
 * spec jaimini-misc §3.1 naisargika table (BPHS 3.55; PVR Table 7), shipped as data. natural[p][q] = p's view of q.
 * `deriveNaturalRelationships()` reproduces it from the rule (unit-tested).
 */
export const NATURAL_RELATIONSHIPS: Readonly<Record<SevenPlanetId, Readonly<Record<SevenPlanetId, NaturalRelation | null>>>> = {
  Su: { Su: null, Mo: F, Ma: F, Me: N, Ju: F, Ve: E, Sa: E },
  Mo: { Su: F, Mo: null, Ma: N, Me: F, Ju: N, Ve: N, Sa: N },
  Ma: { Su: F, Mo: F, Ma: null, Me: E, Ju: F, Ve: N, Sa: N },
  Me: { Su: F, Mo: E, Ma: N, Me: null, Ju: N, Ve: F, Sa: N },
  Ju: { Su: F, Mo: F, Ma: F, Me: E, Ju: null, Ve: E, Sa: N },
  Ve: { Su: E, Mo: E, Ma: N, Me: F, Ju: N, Ve: null, Sa: F },
  Sa: { Su: E, Mo: E, Ma: E, Me: F, Ju: N, Ve: F, Sa: null },
}

/**
 * spec jaimini-misc §3.1 rule (BPHS 3.55): friends = lords of the 2,4,5,8,9,12th from the MT sign plus the exaltation
 * lord; enemies = lords of the 1,3,6,7,10,11th; both → neutral; neither → neutral.
 */
export function deriveNaturalRelationships(): Record<SevenPlanetId, Partial<Record<SevenPlanetId, NaturalRelation>>> {
  const out = {} as Record<SevenPlanetId, Partial<Record<SevenPlanetId, NaturalRelation>>>
  for (const p of SEVEN_PLANET_IDS) {
    const mt = MOOLATRIKONA[p].sign
    const fr = new Set<SevenPlanetId>([2, 4, 5, 8, 9, 12].map((k) => signLord(mt + k - 1)))
    fr.add(signLord(EXALTATION[p].sign))
    const en = new Set<SevenPlanetId>([1, 3, 6, 7, 10, 11].map((k) => signLord(mt + k - 1)))
    const row: Partial<Record<SevenPlanetId, NaturalRelation>> = {}
    for (const q of SEVEN_PLANET_IDS) {
      if (q === p) continue
      row[q] = fr.has(q) && en.has(q) ? 'neutral' : fr.has(q) ? 'friend' : en.has(q) ? 'enemy' : 'neutral'
    }
    out[p] = row
  }
  return out
}

/** p's natural view of q (BPHS 3.55). Throws for p == q (no relation defined). */
export function naturalRelation(p: SevenPlanetId, q: SevenPlanetId): NaturalRelation {
  const r = NATURAL_RELATIONSHIPS[p][q]
  if (r === null) throw new Error(`naturalRelation: ${p} with itself is undefined`)
  return r
}

/**
 * spec jaimini-misc §3.2 tatkalika (BPHS 3.56): q in the 2,3,4,10,11,12th from p → friend, otherwise enemy
 * (same sign = enemy). Symmetric.
 */
export function temporalRelation(signP: number, signQ: number): TemporalRelation {
  const c = countSigns(signP, signQ)
  return c === 2 || c === 3 || c === 4 || c === 10 || c === 11 || c === 12 ? 'friend' : 'enemy'
}

/** spec jaimini-misc §3.3 panchadha (BPHS 3.57–58; PVR Table 8). */
export function compoundRelation(natural: NaturalRelation, temporal: TemporalRelation): CompoundRelation {
  if (natural === 'friend') return temporal === 'friend' ? 'greatFriend' : 'neutral'
  if (natural === 'neutral') return temporal === 'friend' ? 'friend' : 'enemy'
  return temporal === 'friend' ? 'neutral' : 'greatEnemy'
}

/** All three relationship matrices from whole-sign positions of the seven grahas (spec jaimini-misc §3). */
export function computeRelationships(signs: Record<SevenPlanetId, number>): RelationshipsResult {
  const natural = {} as RelationshipsResult['natural']
  const temporal = {} as RelationshipsResult['temporal']
  const compound = {} as RelationshipsResult['compound']
  for (const p of SEVEN_PLANET_IDS) {
    natural[p] = {}
    temporal[p] = {}
    compound[p] = {}
    for (const q of SEVEN_PLANET_IDS) {
      if (q === p) continue
      const n = naturalRelation(p, q)
      const t = temporalRelation(signs[p], signs[q])
      natural[p][q] = n
      temporal[p][q] = t
      compound[p][q] = compoundRelation(n, t)
    }
  }
  return { natural, temporal, compound }
}

const COMPOUND_TO_DIGNITY: Readonly<Record<CompoundRelation, DignityKey>> = {
  greatFriend: 'greatFriend',
  friend: 'friend',
  neutral: 'neutral',
  enemy: 'enemy',
  greatEnemy: 'greatEnemy',
}

/**
 * spec jaimini-misc §2.4 dignity label. Precedence EXALTED > MT > OWN > DEBILITATED > relationship (BPHS 3.59–60).
 * `signs` are the whole-sign positions (D1) of the other grahas; they are needed for the panchadha temporal relation
 * between `p` (at `lon`) and the lord of its sign.
 */
export function dignityOf(p: PlanetId, lon: number, signs: Partial<Record<PlanetId, number>>, settings: CalcSettings): DignityKey {
  const ds = settings.jaimini.dignity
  const { sign: s, deg: d } = splitLongitude(lon)
  if (!isSeven(p)) {
    // spec jaimini-misc §2.3: node dignities are whole-sign only; no natural relationships for nodes → 'none'
    const nd = nodeDignitySigns(p, ds.nodeScheme)
    if (nd === null) return 'none'
    if (s === nd.exalt) return 'exalted'
    if (s === nd.mt) return 'moolatrikona'
    if (nd.own.includes(s)) return 'own'
    if (s === nd.debil) return 'debilitated'
    return 'none'
  }
  const part = d1Partition(p, s, d, ds.exaltationScope) // exalted > MT > own (BPHS 3.51–54, half-open ranges)
  if (part !== null) return part
  if (s === EXALTATION[p].debilSign) return 'debilitated' // BPHS 3.49–50: 7th from exaltation
  const L = signLord(s)
  const nat = naturalRelation(p, L) // L != p because own signs returned above
  if (ds.relationshipMode === 'naisargika') return nat
  const sL = signs[L]
  if (sL === undefined) throw new Error(`dignityOf: sign of ${L} is required for the panchadha relationship`)
  return COMPOUND_TO_DIGNITY[compoundRelation(nat, temporalRelation(s, sL))] // PVR §3.4.3: compound by default
}

/**
 * vargas §1.5 varga dignity: graha `p` whose sign in some varga is `vargaSign`.
 * - Sign membership is read at sign level from the jaimini-misc §2.1–2.3 tables (nodes per `nodeScheme`).
 * - Relations are to the varga sign's Parashari lord: naisargika (BPHS 3.55) and tatkalika from the **D1** signs in
 *   every varga (BPHS 3.56; vargas §1.5.3, confirmed by BPHS-S pp. 98–99 and Raman's Example 6), compound from both.
 *   They are null for nodes and when the lord is `p` itself. `d1` must hold the D1 signs of `p` and of the lord when
 *   they are read.
 * - `natalLon` is passed for D1 only: it gives `partition` (the BPHS degree ranges) and must lie in `vargaSign`.
 * - `display` follows vargas §1.5.2 (in D1 it equals `dignityOf`).
 */
export function vargaDignity(
  p: PlanetId,
  vargaSign: number,
  d1: Readonly<Partial<Record<SevenPlanetId, number>>>,
  settings: CalcSettings,
  natalLon?: number,
): VargaDignity {
  if (!Number.isInteger(vargaSign) || vargaSign < 0 || vargaSign > 11) throw new RangeError(`vargaDignity: sign ${vargaSign} is not 0..11`)
  const ds = settings.jaimini.dignity
  const flags = signDignityFlags(p, vargaSign, settings)
  const lord = signLord(vargaSign)
  let naisargika: NaturalRelation | null = null
  let tatkalika: TemporalRelation | null = null
  let compound: CompoundRelation | null = null
  if (isSeven(p) && lord !== p) {
    const sp = d1[p]
    const sl = d1[lord]
    if (sp === undefined || sl === undefined) throw new Error(`vargaDignity: the D1 signs of ${p} and ${lord} are required for the temporal relation`)
    naisargika = naturalRelation(p, lord)
    tatkalika = temporalRelation(sp, sl)
    compound = compoundRelation(naisargika, tatkalika)
  }
  let partition: VargaDignity['partition'] = null
  if (natalLon !== undefined) {
    const { sign, deg } = splitLongitude(natalLon)
    if (sign !== vargaSign) throw new Error(`vargaDignity: natal longitude ${natalLon} is not in sign ${vargaSign} (D1 only)`)
    if (isSeven(p)) {
      const sp = d1[p]
      if (sp !== undefined && sp !== sign) throw new Error(`vargaDignity: D1 sign of ${p} is ${sp}, natal longitude is in ${sign}`)
      partition = d1Partition(p, sign, deg, ds.exaltationScope)
    }
  }
  return { ...flags, lord, naisargika, tatkalika, compound, partition, display: vargaDisplay(p, flags, partition, naisargika, compound, settings) }
}

/** vargas §1.5.2 display precedence: partition, debilitated, exalted, moolatrikona, own, (nodes) none, relation. */
function vargaDisplay(
  p: PlanetId,
  f: SignDignityFlags,
  partition: VargaDignity['partition'],
  naisargika: NaturalRelation | null,
  compound: CompoundRelation | null,
  settings: CalcSettings,
): DignityKey {
  if (partition !== null) return partition
  if (f.inDebilSign) return 'debilitated'
  if (f.inExaltSign) return 'exalted'
  if (f.inMtSign) return 'moolatrikona'
  if (f.inOwnSign) return 'own'
  if (!isSeven(p)) return 'none' // no BPHS 3.55 relationships for the nodes (jaimini-misc §2.3)
  const rel = settings.jaimini.dignity.relationshipMode === 'naisargika' ? naisargika : compound
  if (rel === null) throw new Error(`vargaDignity: no relation of ${p} to its sign lord`) // unreachable: lord == p ⇒ inOwnSign
  return rel
}

// ---------------------------------------------------------------------------------------------------
// §4 Graha drishti
// ---------------------------------------------------------------------------------------------------

/**
 * spec jaimini-misc §4.1 FULL whole-sign aspects as sign offsets (BPHS 26.2–5): all grahas +6 (7th); Mars +3,+7;
 * Jupiter +4,+8; Saturn +2,+9. Nodes by `drishti.nodes`: seventhOnly (default) / none / jupiterLike (UNVERIFIED).
 */
export function fullAspectOffsets(p: PlanetId, settings: CalcSettings): readonly number[] {
  switch (p) {
    case 'Ma':
      return [3, 6, 7]
    case 'Ju':
      return [4, 6, 8]
    case 'Sa':
      return [2, 6, 9]
    case 'Ra':
    case 'Ke':
      switch (settings.jaimini.drishti.nodes) {
        case 'seventhOnly':
          return [6]
        case 'none':
          return []
        case 'jupiterLike':
          return [4, 6, 8]
      }
      break
    default:
      return [6]
  }
  return [6]
}

/** spec jaimini-misc §4.1: does graha p in `fromSign` (fully) aspect `toSign`? A graha never aspects its own sign. */
export function aspectsSign(p: PlanetId, fromSign: number, toSign: number, settings: CalcSettings): boolean {
  return fullAspectOffsets(p, settings).includes(mod(toSign - fromSign, 12))
}

/**
 * BPHS 26.2–5 quarter grades by house from the graha (display §9.2): 3rd/10th ¼, 5th/9th ½, 4th/8th ¾, 7th full;
 * the special aspects of Ma (4, 8), Ju (5, 9), Sa (3, 10) are full. Partial grades are given for the seven grahas only;
 * nodes get exactly their `drishti.nodes` aspects at full grade [IMPL] (BPHS ch. 26 does not grade node aspects).
 */
const PARTIAL_GRADE: Readonly<Record<number, 0.25 | 0.5 | 0.75>> = { 3: 0.25, 10: 0.25, 5: 0.5, 9: 0.5, 4: 0.75, 8: 0.75 }

/** All graha aspects (full and partial) of each graha (spec jaimini-misc §4.1; BPHS 26.2–5). */
export function grahaAspects(signs: Record<PlanetId, number>, settings: CalcSettings): GrahaAspect[] {
  const out: GrahaAspect[] = []
  for (const p of PLANET_IDS) {
    const from = signs[p]
    const full = fullAspectOffsets(p, settings)
    for (let h = 2; h <= 12; h++) {
      const off = h - 1
      const toSign = mod(from + off, 12)
      if (full.includes(off)) out.push({ from: p, toSign, houseFromPlanet: h, grade: 1 })
      else if (isSeven(p)) {
        const g = PARTIAL_GRADE[h]
        if (g !== undefined) out.push({ from: p, toSign, houseFromPlanet: h, grade: g })
      }
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// §5 Rasi drishti (BPHS 8.1–3)
// ---------------------------------------------------------------------------------------------------

/**
 * spec jaimini-misc §5: movable → the fixed signs except the adjacent next one; fixed → the movable signs except the
 * adjacent previous one; dual → the other duals. Ascending sign order.
 */
export function rasiAspects(s: number): number[] {
  const sign = mod(s, 12)
  const m = sign % 3
  const out: number[] = []
  for (let t = 0; t < 12; t++) {
    if (m === 0 && t % 3 === 1 && t !== mod(sign + 1, 12)) out.push(t)
    else if (m === 1 && t % 3 === 0 && t !== mod(sign - 1, 12)) out.push(t)
    else if (m === 2 && t % 3 === 2 && t !== sign) out.push(t)
  }
  return out
}

/** The full 12-row rasi drishti table (spec jaimini-misc §5). */
export function rasiAspectTable(): Twelve<number[]> {
  return Array.from({ length: 12 }, (_, s) => rasiAspects(s))
}

// ---------------------------------------------------------------------------------------------------
// §11 Avasthas
// ---------------------------------------------------------------------------------------------------

const BALADI: readonly BaladiAvastha[] = ['BALA', 'KUMARA', 'YUVA', 'VRIDDHA', 'MRITA']

/**
 * spec jaimini-misc §11.1 (BPHS 45.3, PVR Table 35): k = floor(d/6); odd sign BALADI[k], even sign BALADI[4−k].
 * Applied to all nine grahas [IMPL].
 */
export function baladiAvastha(lon: number): BaladiAvastha {
  const { sign, deg } = splitLongitude(lon)
  let k = Math.floor(deg / 6)
  if (k > 4) k = 4
  return at(BALADI, sign % 2 === 0 ? k : 4 - k)
}

/**
 * spec jaimini-misc §11.2 (BPHS 45.5, PVR §15.4.2): JAGRAT in own/MT/exaltation (exaltation at SIGN level), SWAPNA in
 * a friend's or neutral's sign, SUSHUPTI in an enemy's sign or debilitation; UNDEFINED for a node label 'none' [IMPL].
 */
export function jagradadiAvastha(p: PlanetId, lon: number, signs: Partial<Record<PlanetId, number>>, settings: CalcSettings): JagradadiAvastha {
  const lab = dignityOf(p, lon, signs, settings)
  const { sign } = splitLongitude(lon)
  if (lab === 'exalted' || lab === 'moolatrikona' || lab === 'own' || sign === exaltationSign(p, settings)) return 'JAGRAT'
  if (lab === 'greatFriend' || lab === 'friend' || lab === 'neutral') return 'SWAPNA'
  if (lab === 'enemy' || lab === 'greatEnemy' || lab === 'debilitated') return 'SUSHUPTI'
  return 'UNDEFINED'
}

/** Baladi and jagradadi avasthas of all nine grahas (spec jaimini-misc §11). */
export function computeAvasthas(lons: Record<PlanetId, number>, settings: CalcSettings): AvasthasResult {
  const signs = signsOf(lons)
  const baladi = {} as Record<PlanetId, BaladiAvastha>
  const jagradadi = {} as Record<PlanetId, JagradadiAvastha>
  for (const p of PLANET_IDS) {
    baladi[p] = baladiAvastha(lons[p])
    jagradadi[p] = jagradadiAvastha(p, lons[p], signs, settings)
  }
  return { baladi, jagradadi }
}

// ---------------------------------------------------------------------------------------------------
// Graha yuddha: astro-core §7.4, the single definition (jaimini-misc §12 and strength §B3.6 point here)
// ---------------------------------------------------------------------------------------------------

/** A star-planet as graha yuddha reads it (astro-core §7.4.3). */
export interface YuddhaBody {
  /** Sidereal longitude λ (BodyPosition.lon). */
  lon: number
  /** Ecliptic latitude β in the same frame (BodyPosition.lat). */
  lat: number
}

export interface YuddhaInput {
  bodies: Readonly<Record<StarPlanetId, YuddhaBody>>
  /** `combustion[p].combust` (astro-core §7.2) of the five star-planets. */
  combust: Readonly<Record<StarPlanetId, boolean>>
  /** Apparent visual magnitudes (SE pheno_ut attribute 4); without them the brightness step is undecided. */
  magnitudes?: Readonly<Partial<Record<StarPlanetId, number>>> | null
}

export interface GrahaYuddhaResult {
  /** Wars, ordered by (a, b) in STAR order. */
  yuddha: YuddhaPair[]
  /** Qualifying pairs that are not wars, in the same order. */
  excluded: YuddhaExclusion[]
}

/** astro-core §7.4.4: tie threshold of every step, in that step's unit (degrees for λ and β, magnitudes for m). */
export const YUDDHA_TIE = 1e-9

type VictorStep = 'northernLatitude' | 'lesserLongitude' | 'higherLongitude' | 'brightness'

/** astro-core §7.4.4 chains: the first step is `victorRule`; no longitude rule is a fallback of another rule. */
export const YUDDHA_CHAINS: Readonly<Record<GrahaYuddhaSettings['victorRule'], readonly VictorStep[]>> = {
  northernLatitude: ['northernLatitude', 'brightness'],
  brightness: ['brightness', 'northernLatitude'],
  lesserLongitude: ['lesserLongitude', 'northernLatitude', 'brightness'],
  higherLongitude: ['higherLongitude', 'northernLatitude', 'brightness'],
}

/** One step of astro-core §7.4.4: the winner of (a, b), or null (undecided). */
function victorStep(step: VictorStep, a: StarPlanetId, b: StarPlanetId, A: YuddhaBody, B: YuddhaBody, magA: number | null, magB: number | null): StarPlanetId | null {
  switch (step) {
    case 'northernLatitude': // the larger (algebraic) latitude is north; latitude first is Rajan's order (DISPUTED, §7.4.11 item 7)
      return Math.abs(A.lat - B.lat) < YUDDHA_TIE ? null : A.lat > B.lat ? a : b
    case 'lesserLongitude': {
      // Raman, Graha and Bhava Balas §76: zodiacally lesser (λa = 359.8, λb = 0.3 → d = −0.5 → a)
      const d = signedDiff(A.lon, B.lon)
      return Math.abs(d) < YUDDHA_TIE ? null : d < 0 ? a : b
    }
    case 'higherLongitude': {
      // the mirror of lesserLongitude (no primary source located; UNVERIFIED)
      const d = signedDiff(A.lon, B.lon)
      return Math.abs(d) < YUDDHA_TIE ? null : d > 0 ? a : b
    }
    case 'brightness': // BS 17.10, SS 7.21: the brighter (smaller magnitude) wins, even when southern
      if (magA === null || magB === null || Math.abs(magA - magB) < YUDDHA_TIE) return null
      return magA < magB ? a : b
  }
}

/**
 * astro-core §7.4.3–§7.4.5: graha yuddha among Ma, Me, Ju, Ve, Sa (the Sun, the Moon and the nodes never take part).
 * Every unordered pair (a before b in STAR order) with |signedDiff(λa, λb)| < maxSeparationDeg (strict, no epsilon;
 * sign boundaries ignored) qualifies, independently of the other pairs. A qualifying pair is
 *  1. an exclusion `combust` when `excludeCombust` and either member is combust (the victor is not evaluated);
 *  2. else a war when `venusAlwaysWins` names Venus or a step of the `victorRule` chain decides;
 *  3. else an exclusion `samagama` (BS 17.11: a meeting, not a fight).
 * Warnings (§7.4.6) go to `warnings` when given: UNVERIFIED_RULE for `higherLongitude` and for `excludeCombust`,
 * YUDDHA_FALLBACK per war decided after the first step, YUDDHA_SAMAGAMA per samāgama. Never throws on a tie.
 */
export function grahaYuddha(input: YuddhaInput, settings: GrahaYuddhaSettings, warnings?: ChartWarning[]): GrahaYuddhaResult {
  const { bodies, combust } = input
  const warn = (code: ChartWarning['code'], message: string, data?: ChartWarning['data']): void => {
    if (warnings === undefined) return
    const w: ChartWarning = { code, severity: 'info', message, source: 'astro-core §7.4' }
    if (data !== undefined) w.data = data
    warnings.push(w)
  }
  if (settings.victorRule === 'higherLongitude') warn('UNVERIFIED_RULE', 'Graha yuddha victor by higher longitude: no primary source located')
  if (settings.excludeCombust) warn('UNVERIFIED_RULE', 'Combust planets excluded from graha yuddha: no primary source located')

  const chain = YUDDHA_CHAINS[settings.victorRule]
  const yuddha: YuddhaPair[] = []
  const excluded: YuddhaExclusion[] = []
  for (let i = 0; i < STAR_PLANET_IDS.length; i++) {
    for (let k = i + 1; k < STAR_PLANET_IDS.length; k++) {
      const a = at(STAR_PLANET_IDS, i)
      const b = at(STAR_PLANET_IDS, k)
      const A = bodies[a]
      const B = bodies[b]
      const separationDeg = Math.abs(signedDiff(A.lon, B.lon))
      if (!(separationDeg < settings.maxSeparationDeg)) continue
      const combustA = combust[a]
      const combustB = combust[b]
      if (settings.excludeCombust && (combustA || combustB)) {
        excluded.push({ a, b, separationDeg, reason: 'combust', combustA, combustB })
        continue
      }
      const magA = input.magnitudes?.[a] ?? null
      const magB = input.magnitudes?.[b] ?? null
      let winner: StarPlanetId | null = null
      let rule: YuddhaDecidingRule | null = null
      if (settings.venusAlwaysWins && (a === 'Ve' || b === 'Ve')) {
        winner = 'Ve'
        rule = 'venusAlwaysWins'
      } else {
        for (const step of chain) {
          winner = victorStep(step, a, b, A, B, magA, magB)
          if (winner !== null) {
            rule = step
            break
          }
        }
      }
      const nameA = POINT_NAMES[a].english
      const nameB = POINT_NAMES[b].english
      if (winner === null || rule === null) {
        excluded.push({ a, b, separationDeg, reason: 'samagama', combustA, combustB })
        warn('YUDDHA_SAMAGAMA', `${nameA} and ${nameB} are within the graha yuddha orb but no victor can be decided: samāgama, not a war`, {
          a,
          b,
          separationDeg,
        })
        continue
      }
      const loser = winner === a ? b : a
      yuddha.push({ a, b, separationDeg, latA: A.lat, latB: B.lat, magA, magB, winner, loser, rule })
      if (rule !== settings.victorRule && rule !== 'venusAlwaysWins') {
        warn('YUDDHA_FALLBACK', `${nameA} and ${nameB}: graha yuddha decided by ${rule} (${settings.victorRule} could not decide)`, {
          a,
          b,
          rule,
          victorRule: settings.victorRule,
        })
      }
    }
  }
  return { yuddha, excluded }
}

// ---------------------------------------------------------------------------------------------------
// Whole-chart composition
// ---------------------------------------------------------------------------------------------------

function signsOf(lons: Record<PlanetId, number>): Record<PlanetId, number> {
  const out = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) out[p] = splitLongitude(lons[p]).sign
  return out
}

/**
 * SU3 (IR-SU §3): the orbs a graha's combustion test applies while direct and while retrograde, in the unit of
 * `core.combustion.measure`; null for the Sun and the nodes, which are never combust. Saturn has `saturnOrb` either way;
 * the Moon, never retrograde (astro-core §7.1), its direct orb; Ma, Me, Ju and Ve their retrograde column only when
 * `useRetrogradeOrbs` is on. `combustion` in ephemeris.ts applies the same orbs (`orbDeg`).
 */
export function combustionOrbs(p: Exclude<PlanetId, 'Su' | 'Ra' | 'Ke'>, settings: CalcSettings): { direct: number; retrograde: number }
export function combustionOrbs(p: PlanetId, settings: CalcSettings): { direct: number; retrograde: number } | null
export function combustionOrbs(p: PlanetId, settings: CalcSettings): { direct: number; retrograde: number } | null {
  const cs = settings.core.combustion
  if (p === 'Su' || p === 'Ra' || p === 'Ke') return null
  if (p === 'Sa') return { direct: cs.saturnOrb, retrograde: cs.saturnOrb }
  if (p === 'Mo') return { direct: cs.orbs.Mo.direct, retrograde: cs.orbs.Mo.direct }
  const o = cs.orbs[p]
  return { direct: o.direct, retrograde: cs.useRetrogradeOrbs ? o.retrograde : o.direct }
}

export interface DignityInput {
  bodies: Record<PlanetId, Pick<BodyPosition, 'lon' | 'lat'>>
  /** From ephemeris.ts `combustion` (astro-core §7.2); `computeDignity` adds the orbs (SU3). */
  combustion: Record<PlanetId, Omit<CombustionInfo, 'orbs'>>
  /**
   * Apparent visual magnitudes of the five star-planets (chart.ts always supplies them); without them the brightness
   * step of the yuddha chain is undecided (astro-core §7.4.4).
   */
  magnitudes?: Partial<Record<StarPlanetId, number>> | null
  settings: CalcSettings
  warnings: ChartWarning[]
}

/**
 * Dignities, relationships, graha/rasi drishti, combustion and graha yuddha of a chart (jaimini-misc §1–5; astro-core
 * §7.4: this is the only graha-yuddha detector, every consumer reads `yuddha` / `yuddhaExcluded`).
 */
export function computeDignity(input: DignityInput): DignityResult {
  const { bodies, settings, warnings } = input
  const lons = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) lons[p] = bodies[p].lon
  const signs = signsOf(lons)

  const ds = settings.jaimini.dignity
  if (ds.exaltationScope === 'wholeSign') {
    warnings.push({ code: 'UNVERIFIED_RULE', severity: 'info', message: 'Exaltation scope: whole sign (source UNVERIFIED)', source: 'jaimini-misc §2.4' })
  }
  if (settings.jaimini.drishti.nodes === 'jupiterLike') {
    warnings.push({ code: 'UNVERIFIED_RULE', severity: 'info', message: 'Node aspects 5/7/9: classical source not located', source: 'jaimini-misc §4.1' })
  }

  const dignity = {} as Record<PlanetId, DignityKey>
  for (const p of PLANET_IDS) dignity[p] = dignityOf(p, lons[p], signs, settings)

  const seven = {} as Record<SevenPlanetId, number>
  for (const p of SEVEN_PLANET_IDS) seven[p] = signs[p]

  const combustion = {} as Record<PlanetId, CombustionInfo>
  // IR-SU §3: every record carries its orbs; the Sun's and the nodes' are null (they have no orb)
  for (const p of PLANET_IDS) combustion[p] = { ...input.combustion[p], orbs: combustionOrbs(p, settings) }

  const yb = {} as Record<StarPlanetId, YuddhaBody>
  const combust = {} as Record<StarPlanetId, boolean>
  for (const p of STAR_PLANET_IDS) {
    yb[p] = { lon: bodies[p].lon, lat: bodies[p].lat }
    combust[p] = input.combustion[p].combust
  }
  const war = grahaYuddha({ bodies: yb, combust, magnitudes: input.magnitudes ?? null }, settings.core.grahaYuddha, warnings)

  return {
    dignity,
    relationships: computeRelationships(seven),
    grahaAspects: grahaAspects(signs, settings),
    rasiAspects: rasiAspectTable(),
    combustion,
    yuddha: war.yuddha,
    yuddhaExcluded: war.excluded,
  }
}
