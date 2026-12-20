/**
 * Aṣṭakūṭa matching of two charts, the doṣas with their sourced exceptions, and the match warnings (spec
 * docs/spec/compatibility.md §1–§3, §5, §6). W1 owner E11.
 *
 * - Every kūṭa reads only the partners' Moons (§1). Directional tables are rows = bride, columns = groom.
 * - Doṣas and their exceptions are listed separately and never folded into the total (§3); there is no verdict.
 * - The 36-point total is `partial` until VER-011 (§2.9); the 18-point threshold is a convention.
 * - Natal Kuja is assessed from each chart's stored facts under `settings.matching.kuja` (§6: the chart's own `kuja`
 *   when the chart's `settings.matching.kuja` is the same); the sub-charts are computed by the engine host under the
 *   request's settings (D36: no sensitivity). Nothing here recomputes a chart: longitudes, Lagna, bhāvas and
 *   `unknownTime` are the chart's, computed under the chart's own settings (ayanāṃśa, chalit system, …).
 *
 * Pure and deterministic: reads only the two `ChartResult`s and `settings.matching`. All points are exact multiples
 * of 0.5 (exact in binary64); nothing is rounded.
 */
import type {
  BhakootExceptionValue,
  CalcSettings,
  ChartResult,
  ChartWarning,
  Gana,
  GanaExceptionValue,
  KootaName,
  KootaPoints,
  KootaScore,
  KujaDosha,
  KujaResult,
  MatchingSettings,
  MatchResult,
  MoonDosha,
  MoonDoshaAtMoons,
  MoonDoshaException,
  MoonProfile,
  MoonProfileOpen,
  Nadi,
  NadiExceptionValue,
  NaturalRelation,
  SevenPlanetId,
  Varna,
  VashyaClass,
  Yoni,
} from '@shared/types'
import { KUJA_REFERENCE_VALUES } from '@shared/settings/matching'
import { EXALTATION, OWN_SIGNS, SIGN_ABBR_EN } from '@shared/constants'
import { lordRelation } from '@shared/astro/houseFrom'
import { naturalRelation, signLord } from './dignity'
import { nakshatraPadaNavamsa, taraOf } from './jaimini'
import { assessKujaOfChart, signsOfArc, type Tri } from './kuja'
import { degInSign, mod, norm, signIndex } from './math'

// ---------------------------------------------------------------------------------------------------
// §1 Moon profile tables
// ---------------------------------------------------------------------------------------------------

/** compatibility §1.1 Varna by sign (MC 6.22): water Brahmin, fire Kshatriya, earth Vaishya, air Shudra. */
export const VARNA_OF_SIGN: readonly Varna[] = [
  'Kshatriya', // Ar
  'Vaishya', //   Ta
  'Shudra', //    Ge
  'Brahmin', //   Cn
  'Kshatriya', // Le
  'Vaishya', //   Vi
  'Shudra', //    Li
  'Brahmin', //   Sc
  'Kshatriya', // Sg
  'Vaishya', //   Cp
  'Shudra', //    Aq
  'Brahmin', //   Pi
]

/** compatibility §2.1: Brahmin 4 > Kshatriya 3 > Vaishya 2 > Shudra 1. */
export const VARNA_RANK: Readonly<Record<Varna, number>> = { Brahmin: 4, Kshatriya: 3, Vaishya: 2, Shudra: 1 }

/** compatibility §1.1 Vashya class by sign; Sagittarius and Capricorn split at 15° (BPHS 4.17–20; half-open). */
export function vashyaClass(sign: number, degInSign: number): VashyaClass {
  switch (mod(sign, 12)) {
    case 0:
    case 1:
      return 'Chatushpada'
    case 2:
    case 5:
    case 6:
    case 10:
      return 'Manava'
    case 3:
    case 11:
      return 'Jalachara'
    case 4:
      return 'Vanachara'
    case 7:
      return 'Keeta'
    case 8:
      return degInSign < 15 ? 'Manava' : 'Chatushpada'
    case 9:
      return degInSign < 15 ? 'Chatushpada' : 'Jalachara'
  }
  throw new RangeError(`vashyaClass: sign ${sign}`)
}

/** compatibility §1.2 Yoni by nakshatra (MC 6.25–26). */
export const YONI_OF_NAKSHATRA: readonly Yoni[] = [
  'Horse', 'Elephant', 'Sheep', 'Serpent', 'Serpent', 'Dog', 'Cat', 'Sheep', 'Cat', 'Rat', 'Rat', 'Cow', 'Buffalo',
  'Tiger', 'Buffalo', 'Tiger', 'Deer', 'Deer', 'Dog', 'Monkey', 'Mongoose', 'Monkey', 'Lion', 'Horse', 'Lion', 'Cow',
  'Elephant',
]

/** compatibility §1.2 Gana by nakshatra (MC 6.29). */
export const GANA_OF_NAKSHATRA: readonly Gana[] = [
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya',
  'Manushya', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
  'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
]

/** compatibility §1.2 Nadi by nakshatra (MC 6.34). */
export const NADI_OF_NAKSHATRA: readonly Nadi[] = [
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi',
  'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya',
  'Antya',
]

function at<T>(arr: readonly T[], i: number, what: string): T {
  const v = arr[i]
  if (v === undefined) throw new RangeError(`matching: ${what} index ${i} out of range`)
  return v
}

/** compatibility §1: the Moon profile of one partner from the sidereal Moon longitude. */
export function moonProfile(moonLon: number): MoonProfile {
  const lon = norm(moonLon)
  const sign = signIndex(lon)
  const npn = nakshatraPadaNavamsa(lon) // q = floor(λ·108/360): nakshatra, pada, navamsa sign = q mod 12
  return {
    lon,
    sign,
    nakshatra: npn.nakshatra,
    pada: npn.pada,
    navamsaSign: npn.navamsaSign,
    signLord: signLord(sign),
    navamsaLord: signLord(npn.navamsaSign),
    varna: at(VARNA_OF_SIGN, sign, 'sign'),
    vashya: vashyaClass(sign, degInSign(lon)),
    yoni: at(YONI_OF_NAKSHATRA, npn.nakshatra, 'nakshatra'),
    gana: at(GANA_OF_NAKSHATRA, npn.nakshatra, 'nakshatra'),
    nadi: at(NADI_OF_NAKSHATRA, npn.nakshatra, 'nakshatra'),
  }
}

// ---------------------------------------------------------------------------------------------------
// §2 Kūṭa tables
// ---------------------------------------------------------------------------------------------------

/** compatibility §2: maxima in kūṭa order (MC 6.21); sum 36. */
export const KOOTA_MAX: Readonly<Record<KootaName, number>> = {
  varna: 1,
  vashya: 2,
  tara: 3,
  yoni: 4,
  grahaMaitri: 5,
  gana: 6,
  bhakoot: 7,
  nadi: 8,
}

export const KOOTA_NAMES: readonly KootaName[] = ['varna', 'vashya', 'tara', 'yoni', 'grahaMaitri', 'gana', 'bhakoot', 'nadi']

export const VASHYA_CLASSES: readonly VashyaClass[] = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta']

/** compatibility §2.2 (TIWARI p. 148 = OJ): rows = bride class, columns = groom class, in VASHYA_CLASSES order. */
export const VASHYA_POINTS: readonly (readonly number[])[] = [
  [2, 1, 1, 0, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0, 0, 1, 2, 0],
  [1, 0, 1, 0, 2],
]

export const YONIS: readonly Yoni[] = [
  'Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion',
]

/** compatibility §2.4 (PYJHORA `YoniArray`; symmetric; VER-011), rows and columns in YONIS order. */
export const YONI_POINTS: readonly (readonly number[])[] = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 1, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [1, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
]

/** The seven great-enemy pairs of MC 6.26 (the zero cells of YONI_POINTS). */
export const YONI_ENEMY_PAIRS: readonly (readonly [Yoni, Yoni])[] = [
  ['Horse', 'Buffalo'],
  ['Lion', 'Elephant'],
  ['Sheep', 'Monkey'],
  ['Mongoose', 'Serpent'],
  ['Deer', 'Dog'],
  ['Cat', 'Rat'],
  ['Tiger', 'Cow'],
]

export const GANAS: readonly Gana[] = ['Deva', 'Manushya', 'Rakshasa']

/** compatibility §2.6: rows = bride gaṇa, columns = groom gaṇa, in GANAS order. */
export const GANA_TABLES: Readonly<Record<MatchingSettings['ashtakoota']['ganaTable'], { ruleId: string; points: readonly (readonly number[])[] }>> = {
  pitambara: {
    ruleId: 'KOOTA-GANA-PITAMBARA',
    points: [
      [6, 5, 1],
      [6, 6, 0],
      [0, 0, 6],
    ],
  },
  daivajnaManohara: {
    ruleId: 'KOOTA-GANA-DM',
    points: [
      [6, 4, 2],
      [5, 6, 1],
      [0, 0, 6],
    ],
  },
  transposed: {
    ruleId: 'KOOTA-GANA-TRANSPOSED',
    points: [
      [6, 6, 0],
      [5, 6, 0],
      [1, 0, 6],
    ],
  },
}

function cell(table: readonly (readonly number[])[], row: number, col: number, what: string): number {
  const v = table[row]?.[col]
  if (v === undefined) throw new RangeError(`matching: ${what} cell [${row}][${col}] out of range`)
  return v
}

/** Naisargika relation letter (jaimini-misc §3.1; BPHS 3.55). */
const REL_LETTER: Readonly<Record<NaturalRelation, 'F' | 'N' | 'E'>> = { friend: 'F', neutral: 'N', enemy: 'E' }

/** compatibility §2.5: points for the unordered pair of directional relations. */
const MAITRI_POINTS: Readonly<Record<string, number>> = { FF: 5, FN: 4, NF: 4, NN: 3, FE: 1, EF: 1, NE: 0.5, EN: 0.5, EE: 0 }

/** compatibility §2.3: the tara remainders r_bg (bride → groom) and r_gb (groom → bride), 1..9. */
export function taraRemainders(b: MoonProfile, g: MoonProfile): { rBg: number; rGb: number } {
  return { rBg: taraOf(b.nakshatra, g.nakshatra).tara, rGb: taraOf(g.nakshatra, b.nakshatra).tara }
}

/** compatibility §2.7: inclusive sign counts c_bg (bride → groom) and c_gb, 1..12. */
export function bhakootCounts(b: MoonProfile, g: MoonProfile): { cBg: number; cGb: number } {
  const { bFromA: cBg, aFromB: cGb } = lordRelation(b.sign, g.sign)
  return { cBg, cGb }
}

/** compatibility §3: same planet, or mutual naisargika friends. */
export function lordsFriendly(p: SevenPlanetId, q: SevenPlanetId): boolean {
  return p === q || (naturalRelation(p, q) === 'friend' && naturalRelation(q, p) === 'friend')
}

// ---------------------------------------------------------------------------------------------------
// §2 The eight kūṭas
// ---------------------------------------------------------------------------------------------------

function score(name: KootaName, points: number, basis: string, ruleId: string): KootaPoints {
  return { max: KOOTA_MAX[name], points, basis, ruleId }
}

/** compatibility §2.1 Varna (max 1). */
export function varnaKoota(b: MoonProfile, g: MoonProfile, varnaSame: MatchingSettings['ashtakoota']['varnaSame']): KootaPoints {
  const rb = VARNA_RANK[b.varna]
  const rg = VARNA_RANK[g.varna]
  const points = rg > rb ? 1 : rg < rb ? 0 : varnaSame === 'full' ? 1 : 0.5
  return score('varna', points, `${b.varna}/${g.varna}`, varnaSame === 'full' ? 'KOOTA-VARNA-MC' : 'KOOTA-VARNA-MC-HALF')
}

/** compatibility §2.2 Vashya (max 2; directional only for Manava–Keeta). */
export function vashyaKoota(b: MoonProfile, g: MoonProfile): KootaPoints {
  const points = cell(VASHYA_POINTS, VASHYA_CLASSES.indexOf(b.vashya), VASHYA_CLASSES.indexOf(g.vashya), 'vashya')
  return score('vashya', points, `${b.vashya}/${g.vashya}`, 'KOOTA-VASHYA-5CLASS')
}

const TARA_BAD = new Set([3, 5, 7])

/** compatibility §2.3 Tara (max 3): MC 6.24 both ways (DEFAULT), or Kaśyapa's bride → groom only. */
export function taraKoota(b: MoonProfile, g: MoonProfile, direction: MatchingSettings['ashtakoota']['taraDirection']): KootaPoints {
  const { rBg, rGb } = taraRemainders(b, g)
  const basis = `${rBg}/${rGb}`
  if (direction === 'both') {
    const points = (TARA_BAD.has(rBg) ? 0 : 1.5) + (TARA_BAD.has(rGb) ? 0 : 1.5)
    return score('tara', points, basis, 'KOOTA-TARA-BOTH')
  }
  // Kaśyapa: janma, 3rd, 5th and 7th are excluded.
  const points = rBg === 1 || TARA_BAD.has(rBg) ? 0 : 3
  return score('tara', points, basis, 'KOOTA-TARA-BRIDE-TO-GROOM')
}

/** compatibility §2.4 Yoni (max 4; symmetric 14×14). */
export function yoniKoota(b: MoonProfile, g: MoonProfile): KootaPoints {
  const points = cell(YONI_POINTS, YONIS.indexOf(b.yoni), YONIS.indexOf(g.yoni), 'yoni')
  return score('yoni', points, `${b.yoni}/${g.yoni}`, 'KOOTA-YONI-14')
}

/** compatibility §2.5 Graha Maitri (max 5): only the naisargika table, between the two Moon-sign lords (INV-060). */
export function grahaMaitriKoota(b: MoonProfile, g: MoonProfile): KootaPoints {
  const p = b.signLord
  const q = g.signLord
  if (p === q) return score('grahaMaitri', 5, `${p}/${q} same`, 'KOOTA-MAITRI-NAISARGIKA')
  const x = REL_LETTER[naturalRelation(p, q)]
  const y = REL_LETTER[naturalRelation(q, p)]
  const points = MAITRI_POINTS[x + y]
  if (points === undefined) throw new Error(`matching: no maitri points for ${x}${y}`)
  return score('grahaMaitri', points, `${p}/${q} ${x}/${y}`, 'KOOTA-MAITRI-NAISARGIKA')
}

/** compatibility §2.6 Gana (max 6; directional). */
export function ganaKoota(b: MoonProfile, g: MoonProfile, table: MatchingSettings['ashtakoota']['ganaTable']): KootaPoints {
  const t = GANA_TABLES[table]
  const points = cell(t.points, GANAS.indexOf(b.gana), GANAS.indexOf(g.gana), 'gana')
  return score('gana', points, `${b.gana}/${g.gana}`, t.ruleId)
}

const BHAKOOT_BAD = new Set([2, 12, 5, 9, 6, 8])

/** compatibility §2.7 Bhakoot (max 7): 2/12, 5/9, 6/8 score 0, every other pair 7. */
export function bhakootKoota(b: MoonProfile, g: MoonProfile): KootaPoints {
  const { cBg, cGb } = bhakootCounts(b, g)
  return score('bhakoot', BHAKOOT_BAD.has(cBg) ? 0 : 7, `${cBg}/${cGb}`, 'KOOTA-BHAKOOT-MC')
}

/** compatibility §2.8 Nadi (max 8): same nāḍī 0. The MC 6.37 exceptions never change the points (§3.1). */
export function nadiKoota(b: MoonProfile, g: MoonProfile): KootaPoints {
  return score('nadi', b.nadi === g.nadi ? 0 : 8, `${b.nadi}/${g.nadi}`, 'KOOTA-NADI-MC')
}

/** compatibility §2: the eight kūṭas, in kūṭa order. Reads only the two Moon profiles. */
export function ashtakoota(b: MoonProfile, g: MoonProfile, settings: CalcSettings): Record<KootaName, KootaPoints> {
  const a = settings.matching.ashtakoota
  return {
    varna: varnaKoota(b, g, a.varnaSame),
    vashya: vashyaKoota(b, g),
    tara: taraKoota(b, g, a.taraDirection),
    yoni: yoniKoota(b, g),
    grahaMaitri: grahaMaitriKoota(b, g),
    gana: ganaKoota(b, g, a.ganaTable),
    bhakoot: bhakootKoota(b, g),
    nadi: nadiKoota(b, g),
  }
}

/** compatibility §2.9: exact sum in kūṭa order. */
export function kootaTotal(kootas: Record<KootaName, KootaPoints>): number {
  return KOOTA_NAMES.reduce((sum, k) => sum + kootas[k].points, 0)
}

/** compatibility §2.9: `partial` is a constant of the engine until VER-011 passes. */
export const MATCH_TOTAL_PARTIAL = true

/** compatibility §2.9: 18 of 36, a convention (closed bound: 18 itself meets it). */
export const MATCH_THRESHOLD = 18

/**
 * compatibility §2.9 `threshold` for one total (one pair of Moons). Doṣas never change it. Whether the birth day changes
 * `meets` is a property of the match (`meetsVaries`, §5.2.1), set by `matchOfPartners`.
 */
export function thresholdOf(total: number): Omit<MatchResult['threshold'], 'meetsVaries'> {
  return { value: MATCH_THRESHOLD, meets: total >= MATCH_THRESHOLD }
}

// ---------------------------------------------------------------------------------------------------
// §3 Doṣas and their exceptions
// ---------------------------------------------------------------------------------------------------

/** One partner as the match reads it (compatibility §1, §3.2, §4, §5). */
export interface MatchPartner {
  profile: MoonProfile
  /** compatibility §3.2 `strong(navLord, own chart)`: the navāṃśa lord's D1 sign is its exaltation or own sign. */
  navamsaLordStrong: boolean
  kuja: KujaResult
  /** compatibility §3.4 has(P) and cancelled(P) over the possibilities of the birth day (§4.6). */
  kujaStatus: { has: Tri; cancelled: Tri }
  /** The Moon's sidereal longitude speed, °/day (`bodies.Mo.speedLon`; always positive): the §5.1 message's time. */
  moonSpeed: number
  /** False when the birth time is unknown (§5.2). */
  timeKnown: boolean
  /** Lengths of `unknownTime.moonSigns` / `.moonNakshatras`, or null when `unknownTime` is absent (§5.2). */
  unknownTimeCounts: { moonSigns: number; moonNakshatras: number } | null
  /**
   * compatibility §5.2.1, read only for an unknown birth time: the Moon's arc and the other grahas' signs over the
   * birth day, from the chart's `unknownTime`; null or absent without that record (every Moon cell and sign possible).
   */
  day?: MatchDay | null
}

/** compatibility §5.2.1: the birth-day facts of an unknown-time partner (from its `unknownTime` record). */
export interface MatchDay {
  /** `unknownTime.arcs.Mo`: the Moon's arc over the window, `[lo, hi)` with `lo < hi < lo + 360` (UT-7.1(a)). */
  moonArc: { lo: number; hi: number }
  /** S_L of every graha but the Moon: the signs met by its `unknownTime.arcs` arc (`signsOfArc`, §4.3). */
  signs: Readonly<Record<Exclude<SevenPlanetId, 'Mo'>, readonly number[]>>
}

interface ExceptionRule<V extends string> {
  value: V
  ruleId: string
  source: string
}

const MC_6_37 = 'Muhurta Chintamani 6.37'
const MC_6_32 = 'Muhurta Chintamani 6.32'

/** compatibility §3.1, catalog order (= NADI_EXCEPTION_VALUES of the settings unit). */
export const NADI_EXCEPTIONS: readonly ExceptionRule<NadiExceptionValue>[] = [
  { value: 'rashiAikya', ruleId: 'NADI-X-RASHI-AIKYA', source: MC_6_37 },
  { value: 'nakshatraAikya', ruleId: 'NADI-X-NAKSHATRA-AIKYA', source: MC_6_37 },
  { value: 'padaBheda', ruleId: 'NADI-X-PADA-BHEDA', source: MC_6_37 },
]

/** compatibility §3.2, catalog order (= BHAKOOT_EXCEPTION_VALUES of the settings unit). */
export const BHAKOOT_EXCEPTIONS: readonly ExceptionRule<BhakootExceptionValue>[] = [
  { value: 'ekadhipatya', ruleId: 'BHAKOOT-X-EKADHIPATYA', source: MC_6_32 },
  { value: 'rashishaMaitri', ruleId: 'BHAKOOT-X-RASHISHA-MAITRI', source: MC_6_32 },
  { value: 'amsheshaMaitri', ruleId: 'BHAKOOT-X-AMSHESHA-MAITRI', source: 'Vasishtha (Jaganmohana) in Muhurta Chintamani 6.32 commentary' },
  { value: 'amsheshaBalaMaitri', ruleId: 'BHAKOOT-X-AMSHESHA-BALA-MAITRI', source: MC_6_32 },
  { value: 'taraShuddhi', ruleId: 'BHAKOOT-X-TARA-SHUDDHI', source: MC_6_32 },
  { value: 'rashiVashya', ruleId: 'BHAKOOT-X-RASHI-VASHYA', source: 'Muhurta Chintamani 6.32 (reading of Tiwari)' },
  { value: 'mitraShadashtaka', ruleId: 'BHAKOOT-X-MITRA-SHADASHTAKA', source: 'Jaganmohana in Muhurta Chintamani 6.32 commentary' },
  {
    value: 'shubhaDvirdvadasha',
    ruleId: 'BHAKOOT-X-SHUBHA-DVIRDVADASHA',
    source: 'Vasishtha and Kashyapa (Jaganmohana) in Muhurta Chintamani 6.32 commentary',
  },
]

/** compatibility §3.3, catalog order (= GANA_EXCEPTION_VALUES of the settings unit). */
export const GANA_EXCEPTIONS: readonly ExceptionRule<GanaExceptionValue>[] = [
  { value: 'lordsMaitri', ruleId: 'GANA-X-LORDS-MAITRI', source: 'Muhurta Chintamani 6.33' },
  { value: 'garga', ruleId: 'GANA-X-GARGA', source: 'Garga in Muhurta Chintamani 6.30 commentary' },
  { value: 'rashiAikya', ruleId: 'GANA-X-RASHI-AIKYA', source: MC_6_37 },
]

/** compatibility §3.2 mitra ṣaḍaṣṭakas (Jaganmohana): Sc–Ar, Ta–Li, Cn–Sg, Pi–Le, Cp–Ge, Vi–Aq (unordered). */
export const MITRA_SHADASHTAKA_PAIRS: readonly (readonly [number, number])[] = [
  [7, 0],
  [1, 6],
  [3, 8],
  [11, 4],
  [9, 2],
  [5, 10],
]

/** compatibility §3.2 auspicious dvirdvādaśas (Vasiṣṭha, Kaśyapa): Pi–Ar, Ta–Ge, Cn–Le, Vi–Li, Sc–Sg, Cp–Aq. */
export const SHUBHA_DVIRDVADASHA_PAIRS: readonly (readonly [number, number])[] = [
  [11, 0],
  [1, 2],
  [3, 4],
  [5, 6],
  [7, 8],
  [9, 10],
]

function pairIn(list: readonly (readonly [number, number])[], s: number, t: number): boolean {
  return list.some(([x, y]) => (x === s && y === t) || (x === t && y === s))
}

const TARA_SHUDDHA = new Set([2, 4, 6, 8, 9])

/**
 * compatibility §3: the enabled exceptions of one doṣa, in catalog order (the stored setting is a set, §0.4), with
 * whether each applies.
 */
function listExceptions<V extends string>(catalog: readonly ExceptionRule<V>[], enabled: readonly V[], applies: (v: V) => boolean): Omit<MoonDoshaException, 'varies'>[] {
  return catalog.filter((r) => enabled.includes(r.value)).map((r) => ({ ruleId: r.ruleId, source: r.source, applies: applies(r.value) }))
}

/** compatibility §3.1 Nāḍī doṣa. */
export function nadiDosha(b: MoonProfile, g: MoonProfile, kootas: Record<KootaName, KootaPoints>, settings: CalcSettings): MoonDoshaAtMoons {
  const present = b.nadi === g.nadi
  const exceptions = !present
    ? []
    : listExceptions(NADI_EXCEPTIONS, settings.matching.doshas.nadiExceptions, (v) => {
        switch (v) {
          case 'rashiAikya':
            return b.sign === g.sign && b.nakshatra !== g.nakshatra
          case 'nakshatraAikya':
            return b.nakshatra === g.nakshatra && b.sign !== g.sign
          case 'padaBheda':
            return b.nakshatra === g.nakshatra && b.sign === g.sign && b.pada !== g.pada
        }
      })
  return { ruleId: 'DOSHA-NADI', present, basis: kootas.nadi.basis, exceptions }
}

/** The facts of one partner the bhakūṭa doṣa reads: its Moon profile and `strong` of its navāṃśa lord (§3.2). */
export type BhakootPartner = Pick<MatchPartner, 'profile' | 'navamsaLordStrong'>

/** compatibility §3.2 Bhakūṭa doṣa. Every exception also requires different nāḍīs (nāḍī-śuddhi). */
export function bhakootDosha(bride: BhakootPartner, groom: BhakootPartner, kootas: Record<KootaName, KootaPoints>, settings: CalcSettings): MoonDoshaAtMoons {
  const b = bride.profile
  const g = groom.profile
  const present = kootas.bhakoot.points === 0
  const nadiShuddhi = b.nadi !== g.nadi
  const { cBg } = bhakootCounts(b, g)
  const { rBg, rGb } = taraRemainders(b, g)
  const exceptions = !present
    ? []
    : listExceptions(BHAKOOT_EXCEPTIONS, settings.matching.doshas.bhakootExceptions, (v) => {
        if (!nadiShuddhi) return false
        switch (v) {
          case 'ekadhipatya':
            return b.signLord === g.signLord
          case 'rashishaMaitri':
            return b.signLord !== g.signLord && lordsFriendly(b.signLord, g.signLord)
          case 'amsheshaMaitri':
            return lordsFriendly(b.navamsaLord, g.navamsaLord)
          case 'amsheshaBalaMaitri':
            return lordsFriendly(b.navamsaLord, g.navamsaLord) && bride.navamsaLordStrong && groom.navamsaLordStrong
          case 'taraShuddhi':
            return TARA_SHUDDHA.has(rBg) && TARA_SHUDDHA.has(rGb)
          case 'rashiVashya':
            return kootas.vashya.points === 2
          case 'mitraShadashtaka':
            return (cBg === 6 || cBg === 8) && pairIn(MITRA_SHADASHTAKA_PAIRS, b.sign, g.sign)
          case 'shubhaDvirdvadasha':
            return (cBg === 2 || cBg === 12) && pairIn(SHUBHA_DVIRDVADASHA_PAIRS, b.sign, g.sign)
        }
      })
  return { ruleId: 'DOSHA-BHAKOOT', present, basis: kootas.bhakoot.basis, exceptions }
}

/** compatibility §3.3 Gaṇa doṣa: exactly one partner Rākṣasa (independent of `ganaTable`). */
export function ganaDosha(b: MoonProfile, g: MoonProfile, kootas: Record<KootaName, KootaPoints>, settings: CalcSettings): MoonDoshaAtMoons {
  const present = (b.gana === 'Rakshasa') !== (g.gana === 'Rakshasa')
  const exceptions = !present
    ? []
    : listExceptions(GANA_EXCEPTIONS, settings.matching.doshas.ganaExceptions, (v) => {
        switch (v) {
          case 'lordsMaitri':
            return lordsFriendly(b.signLord, g.signLord) && lordsFriendly(b.navamsaLord, g.navamsaLord)
          case 'garga':
            return lordsFriendly(b.signLord, g.signLord) && kootas.bhakoot.points === 7
          case 'rashiAikya':
            return b.sign === g.sign && b.nakshatra !== g.nakshatra
        }
      })
  return { ruleId: 'DOSHA-GANA', present, basis: kootas.gana.basis, exceptions }
}

export type { Tri } from './kuja'

/** Kleene ∨: true if either is true, false if both are false, else null. */
export function triOr(x: Tri, y: Tri): Tri {
  if (x === true || y === true) return true
  return x === false && y === false ? false : null
}

/** Kleene ∧: false if either is false, true if both are true, else null. */
export function triAnd(x: Tri, y: Tri): Tri {
  if (x === false || y === false) return false
  return x === true && y === true ? true : null
}

/** compatibility §3.4 part(P): references with inSet true, and with inSet null marked "?", one As, Mo, Ve order; "-" if neither. */
export function kujaBasisPart(k: KujaResult): string {
  const parts = KUJA_REFERENCE_VALUES.flatMap((r) => {
    const x = k.byReference[r]
    if (x === undefined || x.inSet === false) return []
    return [x.inSet === true ? r : `${r}?`]
  })
  return parts.length > 0 ? parts.join(',') : '-'
}

/** The Kuja facts of one partner that the match-level doṣa reads (compatibility §3.4). */
export type KujaPartner = Pick<MatchPartner, 'kuja' | 'kujaStatus'>

/** compatibility §3.4 Kuja doṣa at the match level (natal Kuja reused; cancellations ignored for `present`). */
export function kujaDosha(bride: KujaPartner, groom: KujaPartner): KujaDosha {
  const hb = bride.kujaStatus.has
  const hg = groom.kujaStatus.has
  const present = triOr(hb, hg)
  const basis = `${kujaBasisPart(bride.kuja)}/${kujaBasisPart(groom.kuja)}`
  if (present === false) return { ruleId: 'DOSHA-KUJA', present, basis, exceptions: [] }
  return {
    ruleId: 'DOSHA-KUJA',
    present,
    basis,
    exceptions: [
      { ruleId: 'KUJA-X-SAMYA', source: 'B. V. Raman, Muhurtha (1948) p. 99', applies: triAnd(hb, hg) },
      // For every partner that has the doṣa, every in-set reference has a cancellation (§3.4; vacuous where none is in the set).
      { ruleId: 'KUJA-X-NATAL-CANCELLED', source: 'natal Kuja cancellations (compatibility §4.4)', applies: triAnd(bride.kujaStatus.cancelled, groom.kujaStatus.cancelled) },
    ],
  }
}

// ---------------------------------------------------------------------------------------------------
// §5 Warnings
// ---------------------------------------------------------------------------------------------------

/** compatibility §5.1: what kind of boundary a point of B is. */
export type MatchBoundaryKind = 'sign' | 'nakshatra' | 'sign+nakshatra' | 'vashyaHalf'

/** compatibility §5.1 orb, arcminutes (an app convention; strict: exactly 10′ does not fire). */
export const MATCH_BOUNDARY_ORB_ARCMIN = 10

/** compatibility §5.1 B: sign starts, nakṣatra starts (40·k/3, multiply first) and the vaśya half points 255°, 285°. */
const MATCH_BOUNDARIES: readonly { lon: number; kind: MatchBoundaryKind }[] = (() => {
  const out: { lon: number; kind: MatchBoundaryKind }[] = []
  for (let k = 0; k < 27; k++) {
    const lon = (40 * k) / 3
    out.push({ lon, kind: k % 9 === 0 ? 'sign+nakshatra' : 'nakshatra' })
  }
  for (let k = 0; k < 12; k++) if (k % 4 !== 0) out.push({ lon: 30 * k, kind: 'sign' })
  out.push({ lon: 255, kind: 'vashyaHalf' }, { lon: 285, kind: 'vashyaHalf' })
  return out.sort((x, y) => x.lon - y.lon)
})()

/** compatibility §5.1: the nearest element b* of B to a Moon longitude, with the arc to it in arcminutes. */
export function nearestMatchBoundary(moonLon: number): { boundaryLon: number; kind: MatchBoundaryKind; arcmin: number } {
  const lam = norm(moonLon)
  let best: { lon: number; kind: MatchBoundaryKind } | null = null
  let bestDist = Infinity
  for (const b of MATCH_BOUNDARIES) {
    const a = Math.abs(lam - b.lon)
    const dist = Math.min(a, 360 - a)
    if (dist < bestDist) {
      bestDist = dist
      best = b
    }
  }
  if (best === null) throw new Error('matching: no boundaries')
  return { boundaryLon: best.lon, kind: best.kind, arcmin: bestDist * 60 }
}

const BOUNDARY_PHRASE: Readonly<Record<MatchBoundaryKind, string>> = {
  sign: 'sign boundary',
  nakshatra: 'nakṣatra boundary',
  'sign+nakshatra': 'sign and nakṣatra boundary',
  vashyaHalf: 'vaśya half-sign boundary',
}

/** "Li 20°00′" for a boundary longitude (whole arcminutes; every point of B is a whole arcminute). */
function boundaryText(lon: number): string {
  const total = mod(Math.round(lon * 60), 21600)
  const sign = Math.floor(total / 1800)
  const within = total - sign * 1800
  const d = Math.floor(within / 60)
  const m = within - d * 60
  return `${at(SIGN_ABBR_EN, sign, 'sign')} ${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}′`
}

type Role = 'bride' | 'groom'

/** compatibility §5.1 `<A>`: the arc truncated to 0.1′, or "less than 0.1′" (a truncated 0.0′ would read as "on it"). */
function arcText(arcmin: number): string {
  return arcmin < 0.1 ? 'less than 0.1′' : `${(Math.trunc(arcmin * 10) / 10).toFixed(1)}′`
}

/** compatibility §5.1 `<T>`: the Moon's time over the arc, t = arcmin·24/v minutes, as "less than a minute" / "about N minute(s)". */
function moonTimeText(arcmin: number, moonSpeed: number): string {
  if (!(moonSpeed > 0)) throw new RangeError(`matching: Moon speed ${moonSpeed} is not positive`)
  const t = (arcmin * 24) / moonSpeed
  if (t < 1) return 'less than a minute'
  const n = Math.floor(t + 0.5)
  return `about ${n} ${n === 1 ? 'minute' : 'minutes'}`
}

/** compatibility §5.1 MATCH_NEAR_BOUNDARY for one partner (Moon longitude and speed, °/day), or null. */
export function nearBoundaryWarning(role: Role, moonLon: number, moonSpeed: number): ChartWarning | null {
  const lam = norm(moonLon)
  const n = nearestMatchBoundary(lam)
  if (!(n.arcmin < MATCH_BOUNDARY_ORB_ARCMIN)) return null
  // The boundary lies ahead of the (always direct) Moon when 0 < norm(b* − λ) < 180; a Moon on b* is past it (§0.2).
  const ahead = norm(n.boundaryLon - lam)
  const before = ahead > 0 && ahead < 180
  const scores = n.kind === 'vashyaHalf' ? 'the vaśya score' : 'the kūṭa scores'
  return {
    code: 'MATCH_NEAR_BOUNDARY',
    severity: 'warning',
    message:
      `The ${role}'s Moon is ${arcText(n.arcmin)} ${before ? 'before' : 'past'} the ${BOUNDARY_PHRASE[n.kind]} at ${boundaryText(n.boundaryLon)}; ` +
      `a birth time ${moonTimeText(n.arcmin, moonSpeed)} ${before ? 'later' : 'earlier'} would put it on the other side, which could change ${scores}.`,
    source: 'compatibility §5.1',
    data: { partner: role, moonLon: lam, boundaryLon: n.boundaryLon, kind: n.kind, arcmin: n.arcmin },
  }
}

const KUJA_REFERENCE_NAMES: Readonly<Record<'Mo' | 'Ve', string>> = { Mo: 'the Moon', Ve: 'Venus' }

/**
 * compatibility §5.2 Kuja sentence of an unknown-time partner: which references were not assessed, and from which the
 * natal Kuja (evaluated over the birth day, §4.3) may change during that day; '' when neither applies.
 */
function kujaUnknownTimeSentence(k: KujaResult, c: MatchPartner['unknownTimeCounts']): string {
  if (k.houseBasis === 'chalit') return 'Kuja doṣa is not assessed: the bhāva calita needs the birth time.'
  if (c === null) return "Kuja doṣa is not assessed: the planets' signs during that day are not known."
  const changing = (['Mo', 'Ve'] as const).filter((r) => {
    const x = k.byReference[r]
    if (!k.references.includes(r) || k.unavailable.includes(r) || x === undefined) return false
    return x.inSet === null || (x.inSet === true && x.cancelled === null)
  })
  const names = changing.map((r) => KUJA_REFERENCE_NAMES[r]).join(' and ')
  if (k.unavailable.includes('As')) {
    return changing.length > 0 ? `Kuja doṣa from the Lagna is not assessed, and from ${names} it may change during that day.` : 'Kuja doṣa from the Lagna is not assessed.'
  }
  return changing.length > 0 ? `Kuja doṣa from ${names} may change during that day.` : ''
}

/** compatibility §5.2 MATCH_TIME_UNKNOWN for one partner, or null for a known birth time. */
export function timeUnknownWarning(role: Role, p: Pick<MatchPartner, 'profile' | 'kuja' | 'timeKnown' | 'unknownTimeCounts'>): ChartWarning | null {
  if (p.timeKnown) return null
  const c = p.unknownTimeCounts
  let detail: string
  if (c === null) detail = 'the kūṭas use the Moon at the time taken as a working assumption for that day, so the kūṭa scores may differ.'
  else if (c.moonSigns > 1 || c.moonNakshatras > 1) {
    const parts: string[] = []
    if (c.moonNakshatras > 1) parts.push(`${c.moonNakshatras} nakṣatras`)
    if (c.moonSigns > 1) parts.push(`${c.moonSigns} signs`)
    detail = `the Moon passes through ${parts.join(' and ')} during that day, so the kūṭa scores may differ.`
  } else {
    // One sign and one nakṣatra all day: a whole day's motion (≥ about 11.2°) inside one 13°20′ nakṣatra crosses its pādas,
    // and almost surely the vaśya half point (§1.1) when that nakṣatra holds one (255° in Pūrvāṣāḍhā, 285° in Śravaṇa).
    const n = p.profile.nakshatra
    const halves = MATCH_BOUNDARIES.some((b) => b.kind === 'vashyaHalf' && (40 * n) / 3 < b.lon && b.lon < (40 * (n + 1)) / 3)
    detail = halves
      ? 'the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas and almost certainly across its vaśya half point, so the vaśya score and the doṣa exceptions may differ.'
      : 'the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas, so the doṣa exceptions may differ.'
  }
  const kuja = kujaUnknownTimeSentence(p.kuja, c)
  return {
    code: 'MATCH_TIME_UNKNOWN',
    severity: 'warning',
    message: `The ${role}'s birth time is unknown; ${detail}${kuja === '' ? '' : ` ${kuja}`}`,
    source: 'compatibility §5.2',
    data: { partner: role, moonSigns: c === null ? null : c.moonSigns, moonNakshatras: c === null ? null : c.moonNakshatras },
  }
}

/**
 * compatibility §5: the bride's warning, then the groom's. A partner with an unknown birth time gets MATCH_TIME_UNKNOWN
 * and never MATCH_NEAR_BOUNDARY (§5.1: its Moon is the working moment's, not a birth time that could be minutes off);
 * a partner with a known birth time gets MATCH_NEAR_BOUNDARY when it fires.
 */
export function matchWarnings(bride: MatchPartner, groom: MatchPartner): ChartWarning[] {
  const out: ChartWarning[] = []
  for (const [role, p] of [
    ['bride', bride],
    ['groom', groom],
  ] as const) {
    const w = p.timeKnown ? nearBoundaryWarning(role, p.profile.lon, p.moonSpeed) : timeUnknownWarning(role, p)
    if (w !== null) out.push(w)
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// §5.2.1 What the birth day changes
// ---------------------------------------------------------------------------------------------------

/**
 * compatibility §5.2.1 Moon cells `[β_c, β_{c+1})`: the pāda starts 10·k/3 (multiply first; every nakṣatra and sign
 * start among them) and the vaśya half points 255°, 285°, ascending, then 360. On a cell every Moon-profile field is
 * constant.
 */
export const MOON_CELL_EDGES: readonly number[] = (() => {
  const out: number[] = []
  for (let k = 0; k < 108; k++) out.push((10 * k) / 3)
  out.push(255, 285)
  return [...out.sort((x, y) => x - y), 360]
})()

/** compatibility §5.2.1: each cell's profile, `moonProfile` at its midpoint (a float boundary never decides it). */
const MOON_CELL_PROFILES: readonly MoonProfile[] = MOON_CELL_EDGES.slice(0, -1).map((lo, c) =>
  moonProfile(norm((lo + (MOON_CELL_EDGES[c + 1] as number)) / 2)),
)

/** compatibility §5.2.1 (UT-7.1(b), a direct arc): the indices of the Moon cells met by `[lo, hi)`, ascending. */
export function moonCellsOfArc(lo: number, hi: number): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || !(hi > lo) || !(hi - lo < 360)) throw new RangeError(`matching: invalid Moon arc [${lo}, ${hi})`)
  const out = new Set<number>()
  for (let n = Math.floor(lo / 360) - 1; n <= Math.floor(hi / 360); n++)
    for (let c = 0; c < MOON_CELL_PROFILES.length; c++)
      if ((MOON_CELL_EDGES[c] as number) + 360 * n < hi && (MOON_CELL_EDGES[c + 1] as number) + 360 * n > lo) out.add(c)
  return [...out].sort((x, y) => x - y)
}

const ALL_SIGNS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

/** The Moon cells of a partner (§5.2.1): its touched cells for an unknown birth time (every cell without a record). */
function partnerCells(p: MatchPartner): readonly MoonProfile[] {
  const day = p.day ?? null
  return day === null ? MOON_CELL_PROFILES : moonCellsOfArc(day.moonArc.lo, day.moonArc.hi).map((c) => MOON_CELL_PROFILES[c] as MoonProfile)
}

/** compatibility §5.2.1 possibilities of a partner: Moon profiles, each with the values `strong` of its navāṃśa lord takes. */
function moonPossibilities(p: MatchPartner): { profile: MoonProfile; strong: readonly boolean[] }[] {
  if (p.timeKnown) return [{ profile: p.profile, strong: [p.navamsaLordStrong] }]
  const day = p.day ?? null
  return partnerCells(p).map((profile) => {
    const L = profile.navamsaLord
    const signs = L === 'Mo' ? [profile.sign] : day === null ? ALL_SIGNS : day.signs[L]
    return { profile, strong: [...new Set(signs.map((s) => strongInSign(L, s)))] }
  })
}

/** compatibility §5.2.1 over every pair of possibilities: true where a value takes more than one value. */
export interface MatchDeterminacy {
  kootas: Record<KootaName, boolean>
  total: boolean
  meets: boolean
  /** Per Moon-read doṣa (`DOSHA-NADI`, `DOSHA-BHAKOOT`, `DOSHA-GANA`): `present`, and each exception's `applies` over the pairs with the doṣa present. */
  doshas: Map<string, { present: boolean; exceptions: Map<string, boolean> }>
}

/** compatibility §5.2.1: `varies`, `totalVaries`, `meetsVaries` over the pairs (bride possibility, groom possibility). */
export function matchDeterminacy(bride: MatchPartner, groom: MatchPartner, settings: CalcSettings): MatchDeterminacy {
  const points = new Map<KootaName, Set<number>>(KOOTA_NAMES.map((k) => [k, new Set()]))
  const totals = new Set<number>()
  const meets = new Set<boolean>()
  const doshas = new Map<string, { present: Set<boolean>; exceptions: Map<string, Set<boolean>> }>()
  const seeDosha = (dosha: MoonDoshaAtMoons): void => {
    let seen = doshas.get(dosha.ruleId)
    if (seen === undefined) doshas.set(dosha.ruleId, (seen = { present: new Set(), exceptions: new Map() }))
    seen.present.add(dosha.present === true)
    for (const x of dosha.exceptions) {
      let a = seen.exceptions.get(x.ruleId)
      if (a === undefined) seen.exceptions.set(x.ruleId, (a = new Set()))
      a.add(x.applies === true)
    }
  }
  const brides = moonPossibilities(bride)
  const grooms = moonPossibilities(groom)
  for (const pb of brides)
    for (const pg of grooms) {
      const kootas = ashtakoota(pb.profile, pg.profile, settings)
      for (const k of KOOTA_NAMES) points.get(k)?.add(kootas[k].points)
      const total = kootaTotal(kootas)
      totals.add(total)
      meets.add(thresholdOf(total).meets)
      seeDosha(nadiDosha(pb.profile, pg.profile, kootas, settings))
      seeDosha(ganaDosha(pb.profile, pg.profile, kootas, settings))
      // Only the bhakūṭa doṣa reads `strong` (§3.2 amśeśa-bala-maitrī): one evaluation per pair of its values.
      for (const sb of pb.strong)
        for (const sg of pg.strong)
          seeDosha(bhakootDosha({ profile: pb.profile, navamsaLordStrong: sb }, { profile: pg.profile, navamsaLordStrong: sg }, kootas, settings))
    }
  const many = (x: Set<unknown> | undefined): boolean => x !== undefined && x.size > 1
  return {
    kootas: Object.fromEntries(KOOTA_NAMES.map((k) => [k, many(points.get(k))])) as Record<KootaName, boolean>,
    total: many(totals),
    meets: many(meets),
    doshas: new Map([...doshas].map(([id, seen]) => [id, { present: many(seen.present), exceptions: new Map([...seen.exceptions].map(([x, a]) => [x, many(a)])) }])),
  }
}

/** compatibility §5.2.1 `MoonProfile.open` of an unknown-time partner: each field true iff its day's cells disagree on it. */
export function moonProfileOpen(p: MatchPartner): MoonProfileOpen {
  const cells = partnerCells(p)
  const open = (k: keyof MoonProfileOpen): boolean => new Set(cells.map((c) => c[k])).size > 1
  return {
    sign: open('sign'),
    nakshatra: open('nakshatra'),
    pada: open('pada'),
    navamsaSign: open('navamsaSign'),
    signLord: open('signLord'),
    navamsaLord: open('navamsaLord'),
    varna: open('varna'),
    vashya: open('vashya'),
    yoni: open('yoni'),
    gana: open('gana'),
    nadi: open('nadi'),
  }
}

/** The profile a MatchResult shows for a partner: with `open` exactly when the birth time is unknown (§5.2.1). */
function profileWithOpen(p: MatchPartner): MoonProfile {
  return p.timeKnown ? p.profile : { ...p.profile, open: moonProfileOpen(p) }
}

// ---------------------------------------------------------------------------------------------------
// §6 computeMatch
// ---------------------------------------------------------------------------------------------------

/** compatibility §3.2 `strong`: graha L in sign s (0..11) is in its exaltation sign or one of its own signs. */
export function strongInSign(lord: SevenPlanetId, sign: number): boolean {
  return sign === EXALTATION[lord].sign || OWN_SIGNS[lord].includes(sign)
}

/** compatibility §3.2 `strong(L, chart)`: L's D1 sign is its exaltation sign or one of its own signs. */
export function navamsaLordStrong(lord: SevenPlanetId, lordLon: number): boolean {
  return strongInSign(lord, signIndex(lordLon))
}

const NOT_MOON: readonly Exclude<SevenPlanetId, 'Mo'>[] = ['Su', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

/** compatibility §5.2.1: the day facts of a chart's `unknownTime` record (the Moon's arc; the others' signs, §4.3). */
export function matchDayOf(u: Pick<NonNullable<ChartResult['unknownTime']>, 'arcs'>): MatchDay {
  const signs = Object.fromEntries(NOT_MOON.map((p) => [p, signsOfArc(u.arcs[p].lo, u.arcs[p].hi)])) as Record<Exclude<SevenPlanetId, 'Mo'>, number[]>
  return { moonArc: { lo: u.arcs.Mo.lo, hi: u.arcs.Mo.hi }, signs }
}

/** The facts of one computed chart that the match reads (compatibility §1, §3.2, §3.4, §5). */
export function matchPartner(chart: ChartResult, settings: CalcSettings): MatchPartner {
  const profile = moonProfile(chart.bodies.Mo.lon)
  const u = chart.unknownTime
  // §4.6 over the chart's possibilities (its unknownTime record for an unknown birth time) under
  // `settings.matching.kuja`: the natal KujaResult and has(P), cancelled(P) from one assessment, so the basis,
  // `MatchResult.kuja` and the three-valued verdicts can never come from two Kuja configurations. The facts assessed
  // (longitudes, Lagna, `houses.chalit.bhavaOf`, `unknownTime`) are the chart's own, computed under `chart.settings`;
  // only `settings.matching` is the match's (§6: equal to `chart.kuja` when `chart.settings.matching.kuja` equals
  // `settings.matching.kuja`, as it always does through the engine host).
  const a = assessKujaOfChart(chart, settings)
  return {
    profile,
    navamsaLordStrong: navamsaLordStrong(profile.navamsaLord, chart.bodies[profile.navamsaLord].lon),
    kuja: a.result,
    kujaStatus: { has: a.has, cancelled: a.cancelled },
    moonSpeed: chart.bodies.Mo.speedLon,
    timeKnown: chart.input.timeKnown !== false,
    unknownTimeCounts: u === undefined || u === null ? null : { moonSigns: u.moonSigns.length, moonNakshatras: u.moonNakshatras.length },
    day: chart.input.timeKnown !== false || u === undefined || u === null ? null : matchDayOf(u),
  }
}

/** compatibility §2–§5 from the two partners' facts, with what the birth days change (§5.2.1). */
export function matchOfPartners(bride: MatchPartner, groom: MatchPartner, settings: CalcSettings): MatchResult {
  const b = bride.profile
  const g = groom.profile
  const kootas = ashtakoota(b, g, settings)
  const total = kootaTotal(kootas)
  const d = matchDeterminacy(bride, groom, settings)
  const marked = (dosha: MoonDoshaAtMoons): MoonDosha => {
    const seen = d.doshas.get(dosha.ruleId)
    if (seen === undefined) throw new Error(`matching: no determinacy for ${dosha.ruleId}`)
    return { ...dosha, varies: seen.present, exceptions: dosha.exceptions.map((x) => ({ ...x, varies: seen.exceptions.get(x.ruleId) ?? false })) }
  }
  return {
    profiles: { bride: profileWithOpen(bride), groom: profileWithOpen(groom) },
    kootas: Object.fromEntries(KOOTA_NAMES.map((k): [KootaName, KootaScore] => [k, { ...kootas[k], varies: d.kootas[k] }])) as Record<KootaName, KootaScore>,
    total,
    totalVaries: d.total,
    max: 36,
    partial: MATCH_TOTAL_PARTIAL,
    threshold: { ...thresholdOf(total), meetsVaries: d.meets },
    doshas: [
      marked(nadiDosha(b, g, kootas, settings)),
      marked(bhakootDosha(bride, groom, kootas, settings)),
      marked(ganaDosha(b, g, kootas, settings)),
      kujaDosha(bride, groom),
    ],
    kuja: { bride: bride.kuja, groom: groom.kuja },
    warnings: matchWarnings(bride, groom),
  }
}

/**
 * Matching of two computed charts (IPC `computeMatch`, compatibility §6). The engine host computes both charts under
 * the same current settings with `sensitivity: false` (D36) and passes those settings here. Only `settings.matching`
 * is read: every chart fact is the stored one, computed under the chart's own settings, and a chart computed under
 * other settings is neither recomputed nor rejected.
 */
export function computeMatch(bride: ChartResult, groom: ChartResult, settings: CalcSettings): MatchResult {
  return matchOfPartners(matchPartner(bride, settings), matchPartner(groom, settings), settings)
}
