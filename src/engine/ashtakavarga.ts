/**
 * Ashtakavarga — docs/spec/strength.md Part A (BPHS ch. 66–69, 72).
 *
 * Pure: inputs are D1 sign indices (0..11, Aries = 0) of Su..Sa, Ra, Ke and the Lagna (`As`). No ephemeris access.
 *
 * Pipeline (strength §A3–§A6): prastara → BAV (column sums) → SAV (Σ of the 7 BAVs) → Trikona shodhana (per planet)
 * → Ekadhipatya shodhana (per planet) → Rasi / Graha / Shodhya pinda.
 * Every invariant of §A3 is checked; a violation is reported as an INVARIANT_VIOLATION warning (never ignored).
 */
import type {
  AshtakavargaResult,
  AvContributor,
  CalcSettings,
  ChartWarning,
  PlanetId,
  SevenPlanetId,
  StrengthSettings,
  Twelve,
} from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { kthSign, mod } from './math'

type AvSettings = StrengthSettings['ashtakavarga']

/** Contributor order of the prastara rows (strength §A1: Su, Mo, Ma, Me, Ju, Ve, Sa, La; `La` = `As`). */
export const AV_CONTRIBUTORS: readonly AvContributor[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'As']

/**
 * Kakshya display order of the prastara rows (strength §A3: Sa, Ju, Ma, Su, Ve, Me, Mo, La; source UNVERIFIED,
 * display only — no computed number depends on it).
 */
export const KAKSHYA_ORDER: readonly AvContributor[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']

type BavTable = Record<SevenPlanetId, Record<AvContributor, readonly number[]>>

/**
 * spec strength §A1 DEFAULT (`bavVariant = "bphs"`), BPHS ch. 66 vv. 43–60 (Santhanam vol. 2 pp. 854–866; BPHS-G),
 * with the two BPHS-literal errata corrected per §A2.2 (Me 5th = Sun, Ju←Ju includes 1 and 4).
 * BAV_BPHS[target][contributor] = houses n (1-based, inclusive count from the contributor's sign) that give a bindu.
 */
export const BAV_BPHS: Readonly<BavTable> = {
  // BPHS 66.43–45
  Su: {
    Su: [1, 2, 4, 7, 8, 9, 10, 11],
    Mo: [3, 6, 10, 11],
    Ma: [1, 2, 4, 7, 8, 9, 10, 11],
    Me: [3, 5, 6, 9, 10, 11, 12],
    Ju: [5, 6, 9, 11],
    Ve: [6, 7, 12],
    Sa: [1, 2, 4, 7, 8, 9, 10, 11],
    As: [3, 4, 6, 10, 11, 12],
  },
  // BPHS 66.46–48
  Mo: {
    Su: [3, 6, 7, 8, 10, 11],
    Mo: [1, 3, 6, 7, 9, 10, 11],
    Ma: [2, 3, 5, 6, 10, 11],
    Me: [1, 3, 4, 5, 7, 8, 10, 11],
    Ju: [1, 2, 4, 7, 8, 10, 11],
    Ve: [3, 4, 5, 7, 9, 10, 11],
    Sa: [3, 5, 6, 11],
    As: [3, 6, 10, 11],
  },
  // BPHS 66.49–50
  Ma: {
    Su: [3, 5, 6, 10, 11],
    Mo: [3, 6, 11],
    Ma: [1, 2, 4, 7, 8, 10, 11],
    Me: [3, 5, 6, 11],
    Ju: [6, 10, 11, 12],
    Ve: [6, 8, 11, 12],
    Sa: [1, 4, 7, 8, 9, 10, 11],
    As: [1, 3, 6, 10, 11],
  },
  // BPHS 66.51–52 (5th house: Sun, not Saturn — §A2.2 erratum, BJ 9.4)
  Me: {
    Su: [5, 6, 9, 11, 12],
    Mo: [2, 4, 6, 8, 10, 11],
    Ma: [1, 2, 4, 7, 8, 9, 10, 11],
    Me: [1, 3, 5, 6, 9, 10, 11, 12],
    Ju: [6, 8, 11, 12],
    Ve: [1, 2, 3, 4, 5, 8, 9, 11],
    Sa: [1, 2, 4, 7, 8, 9, 10, 11],
    As: [1, 2, 4, 6, 8, 10, 11],
  },
  // BPHS 66.53–55 (Ju←Ju includes 1 and 4 — §A2.2 erratum, BJ 9.5)
  Ju: {
    Su: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Mo: [2, 5, 7, 9, 11],
    Ma: [1, 2, 4, 7, 8, 10, 11],
    Me: [1, 2, 4, 5, 6, 9, 10, 11],
    Ju: [1, 2, 3, 4, 7, 8, 10, 11],
    Ve: [2, 5, 6, 9, 10, 11],
    Sa: [3, 5, 6, 12],
    As: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  // BPHS 66.56–58
  Ve: {
    Su: [8, 11, 12],
    Mo: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Ma: [3, 4, 6, 9, 11, 12],
    Me: [3, 5, 6, 9, 11],
    Ju: [5, 8, 9, 10, 11],
    Ve: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Sa: [3, 4, 5, 8, 9, 10, 11],
    As: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  // BPHS 66.59–60
  Sa: {
    Su: [1, 2, 4, 7, 8, 10, 11],
    Mo: [3, 6, 11],
    Ma: [3, 5, 6, 10, 11, 12],
    Me: [6, 8, 9, 10, 11, 12],
    Ju: [5, 6, 11, 12],
    Ve: [6, 11, 12],
    Sa: [3, 5, 6, 11],
    As: [1, 3, 4, 6, 10, 11],
  },
}

function withHouses(list: readonly number[], remove: readonly number[], add: readonly number[]): number[] {
  const out = list.filter((h) => !remove.includes(h))
  for (const h of add) if (!out.includes(h)) out.push(h)
  return out.sort((a, b) => a - b)
}

function cloneTable(t: Readonly<BavTable>): BavTable {
  const out = {} as BavTable
  for (const T of SEVEN_PLANET_IDS) {
    const row = {} as Record<AvContributor, readonly number[]>
    for (const C of AV_CONTRIBUTORS) row[C] = [...t[T][C]]
    out[T] = row
  }
  return out
}

/** The bindu table in force for `bavVariant` (strength §A1, §A2). */
export function bavTable(variant: AvSettings['bavVariant']): Readonly<BavTable> {
  if (variant === 'bphs') return BAV_BPHS
  const t = cloneTable(BAV_BPHS)
  if (variant === 'varahamihira') {
    // spec strength §A2.1: the four Parashara/Varahamihira cells (Brihat Jataka 9.2, 9.6; PVR §12.8).
    t.Mo.Mo = withHouses(t.Mo.Mo, [9], []) // BJ 9.2: Moon ← Moon 1,3,6,7,10,11
    t.Mo.Ma = withHouses(t.Mo.Ma, [], [9]) // BJ 9.2: Moon ← Mars 2,3,5,6,9,10,11
    t.Mo.Ju = withHouses(t.Mo.Ju, [2], [12]) // BJ 9.2: Moon ← Jupiter 1,4,7,8,10,11,12
    t.Ve.Ma = withHouses(t.Ve.Ma, [4], [5]) // BJ 9.6: Venus ← Mars 3,5,6,9,11,12
    return t
  }
  // spec strength §A2.2 `bphsLiteralText` (traceability only; Ju total 54, SAV 335): literal BPHS readings.
  t.Me.Su = withHouses(t.Me.Su, [5], []) // BPHS literal: Mercury 5th = "Mercury, Saturn, Venus"
  t.Me.Sa = withHouses(t.Me.Sa, [], [5])
  t.Ju.Ju = withHouses(t.Ju.Ju, [1, 4], []) // BPHS literal: Jupiter missing from the 1st and 4th houses
  return t
}

/** Expected BAV totals per target (strength §A1 totals check / §A3 invariants). */
export const BAV_TOTALS: Readonly<Record<SevenPlanetId, number>> = { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }

/** Expected totals for a variant: `bphsLiteralText` makes Jupiter 54 (strength §A2.2). */
export function expectedBavTotals(variant: AvSettings['bavVariant']): Record<SevenPlanetId, number> {
  return variant === 'bphsLiteralText' ? { ...BAV_TOTALS, Ju: 54 } : { ...BAV_TOTALS }
}

// ---------------------------------------------------------------------------------------------------
// §A3 Prastara, BAV, SAV
// ---------------------------------------------------------------------------------------------------

/** D1 sign of every contributor (strength §A3 `signs`). */
export type AvSigns = Record<AvContributor, number>

/**
 * spec strength §A3 prastara(T): P[C][(signs[C] + n − 1) mod 12] = 1 for every n in BAV[T][C].
 * Rows keyed by contributor, columns Aries..Pisces.
 */
export function prastara(target: SevenPlanetId, signs: AvSigns, table: Readonly<BavTable> = BAV_BPHS): Record<AvContributor, Twelve<number>> {
  const out = {} as Record<AvContributor, Twelve<number>>
  for (const C of AV_CONTRIBUTORS) {
    const row = new Array<number>(12).fill(0)
    for (const n of table[target][C]) row[kthSign(signs[C], n)] = 1 // spec §0 "n-th from X" inclusive count
    out[C] = row
  }
  return out
}

/** spec strength §A3 bav(T) = column sums of prastara(T); 0..8 per sign. */
export function bavFromPrastara(p: Record<AvContributor, Twelve<number>>): Twelve<number> {
  const out = new Array<number>(12).fill(0)
  for (const C of AV_CONTRIBUTORS) {
    const row = p[C]
    for (let s = 0; s < 12; s++) out[s] = (out[s] ?? 0) + (row[s] ?? 0)
  }
  return out
}

/** spec strength §A3 sav() = Σ_{T∈Su..Sa} bav(T) (BPHS ch. 72); 0..56 per sign. */
export function savFromBav(bav: Record<SevenPlanetId, Twelve<number>>): Twelve<number> {
  const out = new Array<number>(12).fill(0)
  for (const T of SEVEN_PLANET_IDS) for (let s = 0; s < 12; s++) out[s] = (out[s] ?? 0) + (bav[T][s] ?? 0)
  return out
}

// ---------------------------------------------------------------------------------------------------
// §A4 Trikona shodhana (BPHS 67.1–5)
// ---------------------------------------------------------------------------------------------------

function cell(r: readonly number[], i: number): number {
  const v = r[i]
  if (v === undefined) throw new RangeError(`ashtakavarga: sign index ${i} out of range`)
  return v
}

/**
 * spec strength §A4 trikona shodhana of one BAV row (BPHS 67.1–5; PVR §12.7.1 p. 157). Trine groups {g, g+4, g+8}.
 * - any zero → no change (v.5), unless `twoZerosRule = zeroThird` and exactly two are zero (PVR fn. 44 variant);
 * - all equal → all zero (v.5);
 * - otherwise subtract the smallest from all three (vv.3–4).
 */
export function trikonaShodhana(row: readonly number[], twoZerosRule: AvSettings['trikona']['twoZerosRule'] = 'noChange'): Twelve<number> {
  if (row.length !== 12) throw new RangeError('trikonaShodhana: row must have 12 entries')
  const r = [...row]
  for (let g = 0; g < 4; g++) {
    const idx = [g, g + 4, g + 8]
    const v = idx.map((i) => cell(r, i))
    const zeros = v.filter((x) => x === 0).length
    if (zeros > 0) {
      // spec §A4 variant (PVR p. 157 fn. 44): two zeros → the third also zero.
      if (twoZerosRule === 'zeroThird' && zeros === 2) for (const i of idx) r[i] = 0
      continue // BPHS 67.5: no shodhana if any trikona rasi has no rekha
    }
    if (v[0] === v[1] && v[1] === v[2]) {
      for (const i of idx) r[i] = 0 // BPHS 67.5: all equal → all zero
      continue
    }
    const m = Math.min(...v)
    for (const i of idx) r[i] = cell(r, i) - m // BPHS 67.3–4: subtract the smallest
  }
  return r
}

// ---------------------------------------------------------------------------------------------------
// §A5 Ekadhipatya shodhana (BPHS 68.1–5)
// ---------------------------------------------------------------------------------------------------

/** spec strength §A5 sign pairs with a common lord: Ma (Ar, Sc), Ve (Ta, Li), Me (Ge, Vi), Ju (Sg, Pi), Sa (Cp, Aq). */
export const EKADHIPATYA_PAIRS: readonly (readonly [number, number])[] = [
  [0, 7],
  [1, 6],
  [2, 5],
  [8, 11],
  [9, 10],
]

/**
 * spec strength §A5 ekadhipatya shodhana of a trikona-reduced row (BPHS 68.1–5 Santhanam; PVR §12.7.2 p. 158).
 * Cancer and Leo are never touched (BPHS 68.5).
 */
export function ekadhipatyaShodhana(
  row: readonly number[],
  occupied: readonly boolean[],
  s: Pick<AvSettings['ekadhipatya'], 'emptyGreaterRule' | 'equalOneOccupied'> = { emptyGreaterRule: 'makeEqual', equalOneOccupied: 'emptyToZero' },
): Twelve<number> {
  if (row.length !== 12 || occupied.length !== 12) throw new RangeError('ekadhipatyaShodhana: 12 entries required')
  const r = [...row]
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    const ra = cell(r, a)
    const rb = cell(r, b)
    if (ra === 0 || rb === 0) continue // (pre) both signs must have a number
    const oa = occupied[a] === true
    const ob = occupied[b] === true
    if (oa && ob) continue // (2) both occupied → no change
    if (!oa && !ob) {
      // (5) both empty and equal → both zero; (1) both empty, unequal → both get the smaller
      if (ra === rb) r[a] = r[b] = 0
      else r[a] = r[b] = Math.min(ra, rb)
      continue
    }
    const [occ, emp] = oa ? [a, b] : [b, a]
    const ro = cell(r, occ)
    const re = cell(r, emp)
    if (re < ro) r[emp] = 0 // (4)/(6) occupied has the bigger number → empty sign reduced to zero
    else if (re === ro) r[emp] = s.equalOneOccupied === 'emptyToZero' ? 0 : re // not stated in BPHS; PYJ / PVR Ex. 22
    else r[emp] = s.emptyGreaterRule === 'makeEqual' ? ro : re - ro // (3) PVR rule 3(b) default; Santhanam literal alt.
  }
  return r
}

/**
 * spec strength §A5 `ekadhipatya.occupants`: a sign is occupied if it holds any of Su..Sa, plus (per setting) the
 * Lagna and/or Rahu/Ketu.
 */
export function occupiedSigns(
  signs: Partial<Record<PlanetId | 'As', number>>,
  occupants: AvSettings['ekadhipatya']['occupants'],
): boolean[] {
  const occ = new Array<boolean>(12).fill(false)
  const mark = (s: number | undefined, what: string): void => {
    if (s === undefined) throw new Error(`ashtakavarga: sign of ${what} is required for occupancy (${occupants})`)
    occ[mod(s, 12)] = true
  }
  for (const p of SEVEN_PLANET_IDS) mark(signs[p], p)
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsLagna') mark(signs.As, 'As')
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsNodes') {
    mark(signs.Ra, 'Ra')
    mark(signs.Ke, 'Ke')
  }
  return occ
}

// ---------------------------------------------------------------------------------------------------
// §A6 Shodhya pinda (BPHS 69.1–4)
// ---------------------------------------------------------------------------------------------------

/** spec strength §A6 rasi multipliers (rasimana) Ar..Pi; Virgo and Capricorn per setting (DEFAULT 5 / 5). */
export function rasiMultipliers(rm: AvSettings['rasiMultiplier']): Twelve<number> {
  return [7, 10, 8, 4, 10, rm.virgo, 7, 8, 9, rm.capricorn, 11, 12]
}

/** spec strength §A6 graha multipliers (grahamana): `table` (chakras, worked examples) or `verseText`. */
export function grahaMultipliers(set: AvSettings['grahaMultiplierSet']): Record<SevenPlanetId, number> {
  if (set === 'verseText') return { Su: 6, Mo: 6, Ma: 8, Me: 6, Ju: 10, Ve: 7, Sa: 6 }
  return { Su: 5, Mo: 5, Ma: 8, Me: 5, Ju: 10, Ve: 7, Sa: 5 }
}

/**
 * spec strength §A6: RasiPinda = Σ reduced[s]·RASI_MULT[s]; GrahaPinda = Σ_{P∈Su..Sa} reduced[sign(P)]·GRAHA_MULT[P]
 * (each planet counted separately; Rahu, Ketu, Lagna excluded); Shodhya = Rasi + Graha.
 */
export function shodhyaPinda(
  reduced: readonly number[],
  planetSigns: Record<SevenPlanetId, number>,
  av: Pick<AvSettings, 'rasiMultiplier' | 'grahaMultiplierSet'>,
): { rasi: number; graha: number; shodhya: number } {
  const rmul = rasiMultipliers(av.rasiMultiplier)
  const gmul = grahaMultipliers(av.grahaMultiplierSet)
  let rasi = 0
  for (let s = 0; s < 12; s++) rasi += cell(reduced, s) * cell(rmul, s)
  let graha = 0
  for (const P of SEVEN_PLANET_IDS) graha += cell(reduced, mod(planetSigns[P], 12)) * gmul[P]
  return { rasi, graha, shodhya: rasi + graha }
}

// ---------------------------------------------------------------------------------------------------
// Whole-chart composition
// ---------------------------------------------------------------------------------------------------

/** Input: D1 sign index of Su..Sa, Ra, Ke and the Lagna (`As`). */
export type AshtakavargaSigns = Record<PlanetId | 'As', number>

/** Full Ashtakavarga of a chart (strength Part A). Appends INVARIANT_VIOLATION / UNVERIFIED_RULE warnings. */
export function computeAshtakavarga(signs: AshtakavargaSigns, settings: CalcSettings, warnings: ChartWarning[] = []): AshtakavargaResult {
  const av = settings.strength.ashtakavarga
  for (const k of Object.keys(signs) as (keyof AshtakavargaSigns)[]) {
    const v = signs[k]
    if (!Number.isInteger(v) || v < 0 || v > 11) throw new RangeError(`ashtakavarga: sign of ${k} must be an integer 0..11, got ${v}`)
  }
  if (av.bavVariant === 'bphsLiteralText') {
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'warning',
      message: 'Ashtakavarga: BPHS literal-text table (known errata; Jupiter total 54, SAV 335) — traceability only',
      source: 'strength §A2.2',
    })
  }
  if (av.savIncludesLagna) {
    // spec strength §A2.3: `true` is reserved and not specified; never applied silently.
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'error',
      message: 'Ashtakavarga: savIncludesLagna = true is reserved and not specified; SAV is the sum of the 7 planetary BAVs',
      source: 'strength §A2.3',
    })
  }

  const table = bavTable(av.bavVariant)
  const avSigns: AvSigns = { Su: signs.Su, Mo: signs.Mo, Ma: signs.Ma, Me: signs.Me, Ju: signs.Ju, Ve: signs.Ve, Sa: signs.Sa, As: signs.As }
  const planetSigns: Record<SevenPlanetId, number> = { Su: signs.Su, Mo: signs.Mo, Ma: signs.Ma, Me: signs.Me, Ju: signs.Ju, Ve: signs.Ve, Sa: signs.Sa }
  const occupied = occupiedSigns(signs, av.ekadhipatya.occupants)

  const prast = {} as AshtakavargaResult['prastara']
  const bav = {} as AshtakavargaResult['bav']
  const trik = {} as AshtakavargaResult['trikona']
  const ekad = {} as AshtakavargaResult['ekadhipatya']
  const pinda = {} as AshtakavargaResult['pinda']
  for (const T of SEVEN_PLANET_IDS) {
    prast[T] = prastara(T, avSigns, table)
    bav[T] = bavFromPrastara(prast[T])
    trik[T] = trikonaShodhana(bav[T], av.trikona.twoZerosRule)
    ekad[T] = ekadhipatyaShodhana(trik[T], occupied, av.ekadhipatya)
    pinda[T] = shodhyaPinda(ekad[T], planetSigns, av)
  }
  const sav = savFromBav(bav)

  // spec strength §A3 invariants: Σ bav(T) = expected totals; Σ sav = Σ totals (337 by default); 0 ≤ bav ≤ 8.
  const expected = expectedBavTotals(av.bavVariant)
  const problems: string[] = []
  let expectedSav = 0
  for (const T of SEVEN_PLANET_IDS) {
    expectedSav += expected[T]
    const total = bav[T].reduce((a, b) => a + b, 0)
    if (total !== expected[T]) problems.push(`BAV ${T} total ${total} ≠ ${expected[T]}`)
    if (bav[T].some((x) => x < 0 || x > 8)) problems.push(`BAV ${T} cell outside 0..8`)
  }
  const savTotal = sav.reduce((a, b) => a + b, 0)
  if (savTotal !== expectedSav) problems.push(`SAV total ${savTotal} ≠ ${expectedSav}`)
  if (problems.length > 0) {
    warnings.push({
      code: 'INVARIANT_VIOLATION',
      severity: 'error',
      message: `Ashtakavarga invariant violated: ${problems.join('; ')}`,
      source: 'strength §A3',
    })
  }

  return {
    bav,
    sav,
    prastara: prast,
    trikona: trik,
    ekadhipatya: ekad,
    pinda,
    invariantsOk: problems.length === 0,
    expectedTotals: { bav: expected, sav: expectedSav },
  }
}
