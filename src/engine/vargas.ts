/**
 * Divisional charts (vargas), varga dignity, vargottama, Vimshopaka bala and amsa-group names — docs/spec/vargas.md.
 *
 * Pure functions: (sidereal longitude, settings) → varga sign. No ephemeris access. The dignity of a graha in a varga
 * sign is `vargaDignity` (dignity.ts, vargas §1.5); Vimshopaka (§7.2) and the good-varga test (§8) read that record.
 *
 * Normative numerics (spec vargas §1.2–1.3): the sign/degree split is `splitLongitude` from math.ts and the part index
 * is `partIndex(d, N) = floor((d*N)/30)` (multiply first). Composite vargas (D81/D108/D144) are computed from the single
 * integer part index, never by re-splitting a float varga longitude (vargas §4 "Composite formulas").
 *
 * UNVERIFIED items (vargas §12) are labelled at the point of use and surfaced as `UNVERIFIED_RULE` / `EXPERIMENTAL`
 * warnings when a non-default UNVERIFIED setting is active. The secondary-source-only extras (D5, D6, D8, D11, D81,
 * D108, D144; vargas §12 items 4–5) are always charted with `unverified: true` and one info-level `UNVERIFIED_RULE`.
 */
import type {
  AmsaGroupPlanet,
  CalcSettings,
  ChartWarning,
  CompoundRelation,
  PlanetId,
  PointId,
  SevenPlanetId,
  ShashtiamsaInfo,
  VargaChart,
  VargaKey,
  VargaPointId,
  VargaPosition,
  VargaSettings,
  VargasResult,
  VimshopakaContribution,
  VimshopakaPlanet,
  VimshopakaScheme,
} from '@shared/types'
import { EXTRA_VARGA_KEYS, PLANET_IDS, SECONDARY_SOURCE_VARGA_KEYS, SEVEN_PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { mod, partIndex, signIndex, splitLongitude } from './math'
import { grahaSignFlags, vargaDignity } from './dignity'

// ---------------------------------------------------------------------------------------------------
// Sign classes (spec vargas §1.1)
// ---------------------------------------------------------------------------------------------------

/** spec vargas §1.1: odd sign ⇔ 1-based number odd ⇔ s % 2 == 0 (BPHS-E ch. 4 vv. 5–5½). */
function isOdd(s: number): boolean {
  return s % 2 === 0
}

/** spec vargas §9 `pick(s, a, b, c) = [a, b, c][s % 3]`: movable / fixed / dual (BPHS-E ch. 4 vv. 5–5½). */
function pick<T>(s: number, movable: T, fixed: T, dual: T): T {
  const m = s % 3
  return m === 0 ? movable : m === 1 ? fixed : dual
}

/** Table lookup that never returns undefined (noUncheckedIndexedAccess). */
function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i]
  if (v === undefined) throw new RangeError(`vargas: index ${i} out of range (length ${arr.length})`)
  return v
}

// ---------------------------------------------------------------------------------------------------
// Constant tables
// ---------------------------------------------------------------------------------------------------

/** Number of parts per varga (spec vargas §2, §4). D30 is unequal (5 segments, §2.1). */
export const VARGA_DIVISIONS: Readonly<Record<VargaKey, number>> = {
  D1: 1, D2: 2, D3: 3, D4: 4, D7: 7, D9: 9, D10: 10, D12: 12, D16: 16, D20: 20, D24: 24, D27: 27, D30: 30, D40: 40,
  D45: 45, D60: 60, D5: 5, D6: 6, D8: 8, D11: 11, D81: 81, D108: 108, D144: 144, D150: 150,
}

/** All varga keys in the order charts are produced: Shodashavarga (BPHS ch. 6 vv. 2–4) then extras (vargas §4). */
export const ALL_VARGA_KEYS: readonly VargaKey[] = [...SHODASHAVARGA_KEYS, ...EXTRA_VARGA_KEYS]

/** spec vargas §3.1 Kashinatha: day-strong sign of each lord (Sun's hora). Pisces for Jupiter is UNVERIFIED (§12.2). */
const KASHINATHA_DAY: Readonly<Record<SevenPlanetId, number>> = { Su: 4, Mo: 3, Ma: 7, Me: 5, Ju: 11, Ve: 6, Sa: 10 }
/** spec vargas §3.1 Kashinatha: night-strong sign of each lord (Moon's hora). */
const KASHINATHA_NIGHT: Readonly<Record<SevenPlanetId, number>> = { Su: 4, Mo: 3, Ma: 0, Me: 2, Ju: 8, Ve: 1, Sa: 9 }

/** spec vargas §3.1 RS-D2 (`suprajarama`) table, [half 0, half 1] per sign. */
const SUPRAJARAMA: readonly (readonly [number, number])[] = [
  [7, 9], [1, 11], [5, 0], [3, 6], [4, 2], [2, 3], [6, 4], [0, 5], [11, 1], [9, 7], [10, 8], [8, 10],
]

/** spec vargas §4 D5 (PVR-VA §6.2.5): odd-sign and even-sign part → sign tables. */
const D5_ODD: readonly number[] = [0, 10, 8, 2, 6]
const D5_EVEN: readonly number[] = [1, 5, 11, 9, 7]

export interface D30Segment {
  /** Exclusive upper bound of the segment, degrees in sign. */
  hi: number
  /** Inclusive lower bound. */
  lo: number
  sign: number
  lord: SevenPlanetId
  deity: string
}

/**
 * spec vargas §2.1 (BPHS ch. 6 vv. 27–28, BPHS-S p. 80 speculum): odd signs Ma 5, Sa 5, Ju 8, Me 7, Ve 5 degrees,
 * mapped to the lord's odd sign; even signs reversed (quantum, lord, deity), mapped to the lord's even sign.
 * The even-sign deity following its lord is UNVERIFIED as a printed table (vargas §2.1).
 */
export const D30_ODD: readonly D30Segment[] = [
  { lo: 0, hi: 5, sign: 0, lord: 'Ma', deity: 'Agni' },
  { lo: 5, hi: 10, sign: 10, lord: 'Sa', deity: 'Vayu' },
  { lo: 10, hi: 18, sign: 8, lord: 'Ju', deity: 'Indra' },
  { lo: 18, hi: 25, sign: 2, lord: 'Me', deity: 'Kubera' },
  { lo: 25, hi: 30, sign: 6, lord: 'Ve', deity: 'Varuna' },
]
export const D30_EVEN: readonly D30Segment[] = [
  { lo: 0, hi: 5, sign: 1, lord: 'Ve', deity: 'Varuna' },
  { lo: 5, hi: 12, sign: 5, lord: 'Me', deity: 'Kubera' },
  { lo: 12, hi: 20, sign: 11, lord: 'Ju', deity: 'Indra' },
  { lo: 20, hi: 25, sign: 9, lord: 'Sa', deity: 'Vayu' },
  { lo: 25, hi: 30, sign: 7, lord: 'Ma', deity: 'Agni' },
]

/**
 * spec vargas §2.1 D30 lookup. Strict `<` so that an exact boundary goes to the next segment (the PyJHora `<=` hazard
 * is avoided).
 */
export function d30Segment(s: number, d: number): { index: number; segment: D30Segment } {
  const table = isOdd(s) ? D30_ODD : D30_EVEN
  for (let i = 0; i < table.length; i++) {
    const seg = at(table, i)
    if (d < seg.hi) return { index: i, segment: seg }
  }
  return { index: table.length - 1, segment: at(table, table.length - 1) } // unreachable for d < 30
}

// ---------------------------------------------------------------------------------------------------
// Deity / amsa-name tables (spec vargas §5; BPHS ch. 6, spellings as Santhanam)
// ---------------------------------------------------------------------------------------------------

const D3_DEITIES = ['Narada', 'Agastya', 'Durvasa'] as const // BPHS 6.7–8 (all signs)
const D4_DEITIES = ['Sanaka', 'Sananda', 'Kumara', 'Sanatana'] as const // BPHS 6.9 (all signs)
const D7_DEITIES = ['Kshara', 'Ksheera', 'Dadhi', 'Ghrita', 'Ikshurasa', 'Madya', 'Shuddhajala'] as const // BPHS 6.10–11
const D9_DEITIES_MOVABLE = ['Deva', 'Manushya', 'Rakshasa'] as const // BPHS 6.12
const D9_DEITIES_FIXED = ['Manushya', 'Rakshasa', 'Deva'] as const
const D9_DEITIES_DUAL = ['Rakshasa', 'Manushya', 'Deva'] as const
const D10_DEITIES = [
  'Indra', 'Agni', 'Yama', 'Rakshasa', 'Varuna', 'Vayu', 'Kubera', 'Isana', 'Brahma', 'Anantha',
] as const // BPHS 6.13–14
const D12_DEITIES = ['Ganesa', 'Aswini Kumara', 'Yama', 'Sarpa'] as const // BPHS 6.15 (all signs)
const D16_DEITIES = ['Brahma', 'Vishnu', 'Siva', 'Surya'] as const // BPHS 6.16
const D20_DEITIES_ODD = [
  'Kali', 'Gauri', 'Jaya', 'Lakshmi', 'Vijaya', 'Vimala', 'Sati', 'Tara', 'Jvalamukhi', 'Sveta', 'Lalita',
  'Bagalamukhi', 'Pratyangira', 'Sachi', 'Raudri', 'Bhavani', 'Varada', 'Jaya', 'Tripura', 'Sumukhi',
] as const // BPHS 6.17–21
const D20_DEITIES_EVEN = [
  'Daya', 'Megha', 'Chinnasi', 'Pisachini', 'Dhoomavathi', 'Matangi', 'Bala', 'Bhadra', 'Aruna', 'Anala', 'Pingala',
  'Chuchchuka', 'Ghora', 'Vaarahi', 'Vaishnavi', 'Sita', 'Bhuvanesvari', 'Bhairavi', 'Mangala', 'Aparajita',
] as const // BPHS 6.17–21
const D24_DEITIES = [
  'Skanda', 'Parsudhara', 'Anala', 'Viswakarma', 'Bhaga', 'Mitra', 'Maya', 'Antaka', 'Vrishadhwaja', 'Govinda',
  'Madana', 'Bhima',
] as const // BPHS 6.22–23
const D27_DEITIES = [
  'Dastra', 'Yama', 'Agni', 'Brahma', 'Chandra', 'Isa', 'Aditi', 'Jiva', 'Ahi', 'Pitara', 'Bhaga', 'Aryama', 'Surya',
  'Tvashta', 'Marut', 'Sakragni', 'Mitra', 'Vasava', 'Rakshasa', 'Varuna', 'Visvadeva', 'Govinda', 'Vasu', 'Varuna',
  'Ajapa', 'Ahirbudhanya', 'Pusha',
] as const // BPHS 6.24–26
const D40_DEITIES = [
  'Vishnu', 'Chandra', 'Marichi', 'Tvashta', 'Dhata', 'Siva', 'Ravi', 'Yama', 'Yaksha', 'Gandharva', 'Kala', 'Varuna',
] as const // BPHS 6.29–30 ("same order for all signs")
const D45_DEITIES_MOVABLE = ['Brahma', 'Siva', 'Vishnu'] as const // BPHS 6.31–32
const D45_DEITIES_FIXED = ['Siva', 'Vishnu', 'Brahma'] as const
const D45_DEITIES_DUAL = ['Vishnu', 'Brahma', 'Siva'] as const

/** spec vargas §5.1 Shashtiamsa names 1..60 for odd signs (BPHS 6.33–41, BPHS-S p. 83). */
export const SHASHTIAMSA_NAMES: readonly string[] = [
  'Ghora', 'Rakshasa', 'Deva', 'Kubera', 'Yaksha', 'Kinnara', 'Bhrashta', 'Kulaghna', 'Garala', 'Vahni', 'Maya',
  'Purishaka', 'Apampathi', 'Marutwan', 'Kala', 'Sarpa', 'Amrita', 'Indu', 'Mridu', 'Komala', 'Heramba', 'Brahma',
  'Vishnu', 'Maheswara', 'Deva', 'Ardra', 'Kalinasa', 'Kshiteesa', 'Kamalakara', 'Gulika', 'Mrityu', 'Kaala',
  'Davagni', 'Ghora', 'Yama', 'Kantaka', 'Sudha', 'Amrita', 'Poornachandra', 'Vishadagdha', 'Kulanasa', 'Vamsakshaya',
  'Utpata', 'Kaala', 'Saumya', 'Komala', 'Seetala', 'Karaladamshtra', 'Chandramukhi', 'Praveena', 'Kalapavaka',
  'Dandayudha', 'Nirmala', 'Saumya', 'Kroora', 'Atiseetala', 'Amrita', 'Payodhi', 'Bhramana', 'Chandrarekha (Indurekha)',
]

/**
 * spec vargas §5.1 B/M column (Santhanam's notes, BPHS-S pp. 84–86): 1-based numbers of the MALEFIC amsas.
 * #27 Kalinasa stays benefic by default ("according to some … malefic", p. 85).
 */
const SHASHTIAMSA_MALEFIC_SANTHANAM: ReadonlySet<number> = new Set([
  1, 2, 7, 8, 9, 10, 11, 12, 15, 16, 30, 31, 32, 33, 34, 35, 36, 40, 41, 42, 43, 44, 48, 51, 52, 55, 59,
])
/**
 * spec vargas §5.1 alternative `natureSource = "phaladeepika"` (PD 3.5, OCR unproofread, UNVERIFIED): malefic numbers in
 * odd signs; in even signs the natures are swapped rather than the names reversed.
 */
const SHASHTIAMSA_MALEFIC_PHALADEEPIKA: ReadonlySet<number> = new Set([
  1, 2, 8, 9, 10, 11, 12, 15, 16, 30, 31, 32, 33, 34, 35, 39, 40, 42, 43, 44, 48, 51, 52, 59,
])

/** spec vargas §5: odd signs `list[p mod n]`, "reversed" even signs `list[(N−1−p) mod n]`. */
function reversedForEven(list: readonly string[], s: number, p: number, n: number): string {
  return isOdd(s) ? at(list, p % list.length) : at(list, mod(n - 1 - p, list.length))
}

/**
 * Deity / amsa name of part `p` of sign `s` in varga `key` (spec vargas §5). Returns undefined for vargas without a
 * BPHS name list (D1, D2 — whose "lords" are Sun/Moon — and the extras of §4).
 */
export function vargaDeity(key: VargaKey, s: number, d: number): string | undefined {
  const n = VARGA_DIVISIONS[key]
  if (key === 'D30') return d30Segment(s, d).segment.deity // spec vargas §5 D30 (vv. 27–28)
  const p = partIndex(d, n)
  switch (key) {
    case 'D3':
      return at(D3_DEITIES, p) // same for all signs
    case 'D4':
      return at(D4_DEITIES, p)
    case 'D7':
      return reversedForEven(D7_DEITIES, s, p, n)
    case 'D9':
      return at(pick<readonly string[]>(s, D9_DEITIES_MOVABLE, D9_DEITIES_FIXED, D9_DEITIES_DUAL), p % 3)
    case 'D10':
      return reversedForEven(D10_DEITIES, s, p, n)
    case 'D12':
      return at(D12_DEITIES, p % 4) // all signs
    case 'D16':
      return reversedForEven(D16_DEITIES, s, p, n) // even: Surya, Siva, Vishnu, Brahma
    case 'D20':
      return at(isOdd(s) ? D20_DEITIES_ODD : D20_DEITIES_EVEN, p) // separate even list, direct
    case 'D24':
      return reversedForEven(D24_DEITIES, s, p, n) // even: "from Bhima (to Skanda) twice"
    case 'D27':
      return reversedForEven(D27_DEITIES, s, p, n)
    case 'D40':
      return at(D40_DEITIES, p % 12) // same order for all signs
    case 'D45':
      return at(pick<readonly string[]>(s, D45_DEITIES_MOVABLE, D45_DEITIES_FIXED, D45_DEITIES_DUAL), p % 3)
    case 'D60':
      return shashtiamsaOf(s, d, 'santhanam').name
    default:
      return undefined
  }
}

/**
 * spec vargas §5.1 Shashtiamsa: p = partIndex(d, 60); k = odd ? p : 59 − p; number = k + 1 (BPHS 6.33–41,
 * "reverse is the order for even signs"). With `phaladeepika` (UNVERIFIED) the even-sign number is NOT reversed and
 * the nature is swapped instead (PD 3.5).
 */
export function shashtiamsaOf(s: number, d: number, natureSource: VargaSettings['shashtiamsa']['natureSource']): ShashtiamsaInfo {
  const p = partIndex(d, 60)
  if (natureSource === 'phaladeepika') {
    const number = p + 1
    const maleficOdd = SHASHTIAMSA_MALEFIC_PHALADEEPIKA.has(number)
    const malefic = isOdd(s) ? maleficOdd : !maleficOdd // PD 3.5: natures swapped in even signs
    return { number, name: at(SHASHTIAMSA_NAMES, p), nature: malefic ? 'malefic' : 'benefic' }
  }
  const k = isOdd(s) ? p : 59 - p
  const number = k + 1
  return {
    number,
    name: at(SHASHTIAMSA_NAMES, k),
    nature: SHASHTIAMSA_MALEFIC_SANTHANAM.has(number) ? 'malefic' : 'benefic',
  }
}

/** Shashtiamsa of a longitude (spec vargas §5.1). */
export function shashtiamsa(lon: number, settings: CalcSettings): ShashtiamsaInfo {
  const { sign, deg } = splitLongitude(lon)
  return shashtiamsaOf(sign, deg, settings.vargas.shashtiamsa.natureSource)
}

// ---------------------------------------------------------------------------------------------------
// Varga sign (spec vargas §2, §3, §4, §9)
// ---------------------------------------------------------------------------------------------------

export interface VargaMethodInfo {
  /** Method label shown in the chart header (spec vargas §10). */
  method: string
  /** UNVERIFIED experimental method/varga (spec vargas §3.2 Somanatha, §4 D150). */
  experimental: boolean
}

/** Method in force for a varga under the settings (spec vargas §3; the parivritti override of §3.3 wins). */
export function vargaMethod(key: VargaKey, vs: VargaSettings): VargaMethodInfo {
  if (key !== 'D1' && vs.parivrittiOverride.includes(key)) return { method: 'parivritti', experimental: false }
  switch (key) {
    case 'D2':
      return { method: vs.d2.method, experimental: false }
    case 'D3':
      return { method: vs.d3.method, experimental: vs.d3.method === 'somanatha' }
    case 'D60':
      return { method: vs.d60.countFrom === 'sign' ? 'parashara' : 'fromAries', experimental: false }
    case 'D108':
      return { method: vs.d108.method, experimental: false }
    case 'D144':
      return { method: vs.d144.method, experimental: false }
    case 'D150':
      return { method: vs.d150.method, experimental: true }
    case 'D5':
    case 'D6':
    case 'D8':
    case 'D11':
      return { method: 'pvr', experimental: false } // PVR-VA §6.2.5/6/8/11
    case 'D81':
      return { method: 'navaNavamsa', experimental: false }
    default:
      return { method: 'parashara', experimental: false }
  }
}

interface VargaCore {
  sign: number
  part: number
  partCount: number
  /** Segment bounds within the sign (for vargaDeg). */
  lo: number
  hi: number
  method: string
  experimental: boolean
  /** D2 hora lord / D30 segment lord. */
  lord?: SevenPlanetId
}

/** Core mapping (s, d) → varga sign for one varga (spec vargas §9 consolidated pseudo-code). */
function vargaCore(s: number, d: number, key: VargaKey, vs: VargaSettings): VargaCore {
  const { method, experimental } = vargaMethod(key, vs)
  const N = VARGA_DIVISIONS[key]

  // D30 default: unequal segments (spec vargas §2.1). Under the parivritti override it falls through to equal parts.
  if (key === 'D30' && method === 'parashara') {
    const { index, segment } = d30Segment(s, d)
    return { sign: segment.sign, part: index, partCount: 5, lo: segment.lo, hi: segment.hi, method, experimental, lord: segment.lord }
  }

  const p = partIndex(d, N) // spec vargas §1.3
  const lo = (30 * p) / N
  const hi = (30 * (p + 1)) / N
  const out = (sign: number, lord?: SevenPlanetId): VargaCore => {
    const r: VargaCore = { sign: mod(sign, 12), part: p, partCount: N, lo, hi, method, experimental }
    if (lord !== undefined) r.lord = lord
    return r
  }

  // spec vargas §3.3 generic Parivritti: (N·s + p) mod 12 (UNVERIFIED generalisation beyond D2/D3). It also equals
  // the named parivritti variants: D2 (2s+p), D3 (3s+p), D60 fromAries / D108 / D144 `p mod 12` (60, 108, 144 ≡ 0 mod 12).
  if (method === 'parivritti') return out(N * s + p)

  switch (key) {
    case 'D1':
      return out(s) // BPHS 6.5
    case 'D2': {
      // spec vargas §2 / §3.1. Sun's hora: odd sign first half, even sign second half (BPHS 6.5–6).
      const sunHora = (p === 0) === isOdd(s)
      const horaLord: SevenPlanetId = sunHora ? 'Su' : 'Mo'
      switch (vs.d2.method) {
        case 'parashara':
          return out(sunHora ? 4 : 3, horaLord) // Sun's hora → Leo, Moon's hora → Cancer (PVR-D2 View 1)
        case 'parivritti':
          return out(2 * s + p) // BPHS 6.6 "parivritti-dvayam", PVR-D2 View 4
        case 'pvrEvenReverse':
          return out(2 * s + (isOdd(s) ? p : 1 - p)) // PVR-D2 proposed reading
        case 'kashinatha': {
          const L = at(SIGN_LORD, s) // PVR-D2 View 2; KH (UNVERIFIED excerpt)
          return out(sunHora ? KASHINATHA_DAY[L] : KASHINATHA_NIGHT[L], horaLord)
        }
        case 'suprajarama':
          return out(at(at(SUPRAJARAMA, s), p)) // RS-D2 table
      }
      break
    }
    case 'D3':
      switch (vs.d3.method) {
        case 'parashara':
          return out(s + 4 * p) // 1st, 5th, 9th (BPHS 6.7–8)
        case 'jagannatha':
          return out(at([0, 9, 6, 3], s % 4) + 4 * p) // movable sign of the same element (PVR-D3)
        case 'parivritti':
          return out(3 * s + p) // parivritti-traya (PVR-D3)
        case 'somanatha': {
          // PyJHora parivritti_alternate (UNVERIFIED, experimental): odd forward from Ar, even backward from Pi.
          const k = Math.floor(s / 2)
          return out(isOdd(s) ? 3 * k + p : 11 - 3 * k - p)
        }
      }
      break
    case 'D4':
      return out(s + 3 * p) // 1st, 4th, 7th, 10th (BPHS 6.9)
    case 'D5':
      return out(at(isOdd(s) ? D5_ODD : D5_EVEN, p)) // PVR-VA §6.2.5
    case 'D6':
      return out((isOdd(s) ? 0 : 6) + p) // PVR-VA §6.2.6
    case 'D7':
      return out((isOdd(s) ? s : s + 6) + p) // BPHS 6.10–11, even forward from the 7th (§3.4)
    case 'D8':
      return out(pick(s, 0, 8, 4) + p) // PVR-VA §6.2.8
    case 'D9':
      return out(pick(s, s, s + 8, s + 4) + p) // BPHS 6.12
    case 'D10':
      return out((isOdd(s) ? s : s + 8) + p) // BPHS 6.13–14
    case 'D11':
      return out(mod(12 - s, 12) + p) // PVR-VA §6.2.11
    case 'D12':
      return out(s + p) // BPHS 6.15
    case 'D16':
      return out(pick(s, 0, 4, 8) + p) // BPHS 6.16
    case 'D20':
      return out(pick(s, 0, 8, 4) + p) // BPHS 6.17–21
    case 'D24':
      return out((isOdd(s) ? 4 : 3) + p) // BPHS 6.22–23
    case 'D27':
      return out(at([0, 3, 6, 9], s % 4) + p) // BPHS 6.24–26
    case 'D30':
      return out(N * s + p) // reached only under the parivritti override (handled above); kept for exhaustiveness
    case 'D40':
      return out((isOdd(s) ? 0 : 6) + p) // BPHS 6.29–30
    case 'D45':
      return out(pick(s, 0, 4, 8) + p) // BPHS 6.31–32
    case 'D60':
      return out(vs.d60.countFrom === 'sign' ? s + p : p) // spec vargas §3.6 (BPHS 6.33 with Santhanam's note)
    case 'D81':
      return out(9 * s + p) // spec vargas §4 (= D9∘D9 = parivritti(81)), UNVERIFIED classical source
    case 'D108':
      // spec vargas §4 (UNVERIFIED): integer forms from p = partIndex(d, 108)
      switch (vs.d108.method) {
        case 'd9ThenD12':
          return out(9 * s + Math.floor(p / 12) + (p % 12))
        case 'd12ThenD9':
          return out(9 * (s + Math.floor(p / 9)) + (p % 9))
        case 'parivritti':
          return out(p)
      }
      break
    case 'D144':
      // spec vargas §4 (UNVERIFIED)
      switch (vs.d144.method) {
        case 'd12ThenD12':
          return out(s + Math.floor(p / 12) + (p % 12))
        case 'parivritti':
          return out(p)
      }
      break
    case 'D150':
      return out(s + p) // spec vargas §4 ownSignForward (UNVERIFIED, experimental)
  }
  throw new Error(`vargas: unhandled varga/method ${key}/${method}`)
}

/** Varga sign 0..11 of a sidereal longitude (spec vargas §9). */
export function vargaSign(lon: number, key: VargaKey, settings: CalcSettings): number {
  const { sign, deg } = splitLongitude(lon)
  return vargaCore(sign, deg, key, settings.vargas).sign
}

/** Default (BPHS/PVR) method for a varga: deity names (§5) are attached only under these. */
function isDefaultMethod(key: VargaKey, method: string): boolean {
  if (key === 'D60') return method === 'parashara' || method === 'fromAries' // names depend on p and parity only
  return method === 'parashara'
}

/** The vargas `computeVargas` charts (`VargasResult.charts`): every key, D150 only behind the experimental flag (§4). */
export function chartedVargaKeys(vs: VargaSettings): VargaKey[] {
  return ALL_VARGA_KEYS.filter((key) => key !== 'D150' || vs.experimental)
}

/** spec vargas §1.4 output record for one point in one varga. */
export function vargaPosition(lon: number, key: VargaKey, settings: CalcSettings): VargaPosition {
  const { sign: s, deg: d } = splitLongitude(lon)
  const c = vargaCore(s, d, key, settings.vargas)
  // spec vargas §1.4 vargaDeg (app convention, UNVERIFIED, display only): equal parts d·N − 30p; D30 proportional.
  let vargaDeg = key === 'D30' && c.partCount === 5 ? ((d - c.lo) / (c.hi - c.lo)) * 30 : d * c.partCount - 30 * c.part
  if (vargaDeg < 0) vargaDeg = 0
  if (vargaDeg >= 30) vargaDeg = 30 - 1e-12
  const pos: VargaPosition = { varga: key, method: c.method, sign: c.sign, part: c.part, partCount: c.partCount, vargaDeg }
  if (c.lord !== undefined) pos.lord = c.lord
  if (isDefaultMethod(key, c.method)) {
    const deity = key === 'D60' ? shashtiamsa(lon, settings).name : vargaDeity(key, s, d)
    if (deity !== undefined) pos.deity = deity
  }
  return pos
}

/**
 * Distance (degrees of longitude) from `lon` to the nearest part boundary of a varga, including the sign boundaries
 * (spec vargas §1.3 cross-check protocol: points within 1e-6° are "boundary-sensitive").
 */
export function vargaBoundaryDistance(lon: number, key: VargaKey, settings: CalcSettings): number {
  const { sign: s, deg: d } = splitLongitude(lon)
  const c = vargaCore(s, d, key, settings.vargas)
  return Math.min(d - c.lo, c.hi - d)
}

// ---------------------------------------------------------------------------------------------------
// Vargottama (spec vargas §6)
// ---------------------------------------------------------------------------------------------------

/**
 * spec vargas §6: vargottama in D-n ⇔ D-n sign == D1 sign (PD 3.1, NP 55.9 for D9). Other vargas than D9 are a
 * modern extension (UNVERIFIED).
 */
export function isVargottama(lon: number, settings: CalcSettings, key: VargaKey = 'D9'): boolean {
  return vargaSign(lon, key, settings) === signIndex(lon)
}

// ---------------------------------------------------------------------------------------------------
// Vimshopaka bala (spec vargas §7)
// ---------------------------------------------------------------------------------------------------

/** spec vargas §7.1 scheme membership and weights (BPHS 7.17–25, Santhanam's table p. 97). */
export function vimshopakaWeights(
  scheme: VimshopakaScheme,
  saptavargaWeights: VargaSettings['vimshopaka']['saptavargaWeights'],
): Readonly<Partial<Record<VargaKey, number>>> {
  switch (scheme) {
    case 'shadvarga':
      // BPHS 7.17 "rasa(6) netra(2) abdhi(4) pañca(5) aśvi(2) bhū(1)"
      return { D1: 6, D2: 2, D3: 4, D9: 5, D12: 2, D30: 1 }
    case 'saptavarga':
      // BPHS 7.18–19, DISPUTED order (§7.1): default Santhanam's printed table; alt chapter-6 order (UNVERIFIED)
      return saptavargaWeights === 'santhanamTable'
        ? { D1: 5, D2: 2, D3: 3, D9: 2.5, D12: 4.5, D30: 2, D7: 1 }
        : { D1: 5, D2: 2, D3: 3, D7: 2.5, D9: 4.5, D12: 2, D30: 1 }
    case 'dasavarga':
      // BPHS 7.20 "3 for Rasi, 5 for Shashtiamsa and for the other 8 divisions 1½ each"
      return { D1: 3, D2: 1.5, D3: 1.5, D7: 1.5, D9: 1.5, D10: 1.5, D12: 1.5, D16: 1.5, D30: 1.5, D60: 5 }
    case 'shodasavarga':
      // BPHS 7.21–25 "Hora 1, Trimsamsa 1, decanate 1, Shodasamsa 2, Navamsa 3, Rasi 3½, Shashtiamsa 4, the rest ½"
      return {
        D1: 3.5, D2: 1, D3: 1, D4: 0.5, D7: 0.5, D9: 3, D10: 0.5, D12: 0.5, D16: 2, D20: 0.5, D24: 0.5, D27: 0.5,
        D30: 1, D40: 0.5, D45: 0.5, D60: 4,
      }
  }
}

export const VIMSHOPAKA_SCHEMES: readonly VimshopakaScheme[] = ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga']

/** Relation of a planet to the lord of a varga sign for Varga Vishwa (spec vargas §7.2). */
export type VishwaRelation = 'own' | CompoundRelation

/** spec vargas §7.2 (BPHS 7.21–25): own 20, adhimitra 18, mitra 15, sama 10, shatru 7, adhishatru 5. */
export const VISHWA_POINTS: Readonly<Record<VishwaRelation, number>> = {
  own: 20,
  greatFriend: 18,
  friend: 15,
  neutral: 10,
  enemy: 7,
  greatEnemy: 5,
}

/**
 * spec vargas §7.3 (BPHS 7.26–27): Σ weight × vishwa / 20 over the scheme's vargas. `vishwaByVarga` must contain every
 * varga of the scheme.
 */
export function vimshopakaScore(
  scheme: VimshopakaScheme,
  vishwaByVarga: Partial<Record<VargaKey, number>>,
  saptavargaWeights: VargaSettings['vimshopaka']['saptavargaWeights'],
): number {
  let sum = 0
  for (const [k, w] of Object.entries(vimshopakaWeights(scheme, saptavargaWeights)) as [VargaKey, number][]) {
    const v = vishwaByVarga[k]
    if (v === undefined) throw new Error(`vimshopaka: missing vishwa for ${k} in ${scheme}`)
    sum += (w * v) / 20
  }
  return sum
}

/**
 * spec vargas §7.3 grading (display only). `bphs4` (BPHS 7.26–27; boundary convention is an app convention):
 * <5, [5,10), [10,15], >15. `santhanam8` (BPHS 7.30–32 names, Santhanam's bands, half-open, 20 → Atipoorna).
 * The score is rounded to 1e-9 first (spec §7.3 tolerance) so float noise cannot flip a grade.
 */
export function vimshopakaGrade(score: number, grading: VargaSettings['vimshopaka']['grading']): string {
  const x = Math.round(score * 1e9) / 1e9
  if (grading === 'bphs4') {
    if (x < 5) return 'notAuspicious'
    if (x < 10) return 'someGood'
    if (x <= 15) return 'mediocre'
    return 'whollyFavourable'
  }
  if (x >= 17.5) return 'Atipoorna'
  if (x >= 15) return 'Poorna'
  if (x >= 12.5) return 'Atimadhya'
  if (x >= 10) return 'Madhya'
  if (x >= 7.5) return 'Swalpa'
  if (x >= 5) return 'Atiswalpa'
  if (x >= 2.5) return 'Heena'
  return 'Atiheena'
}

/** BPHS 7.13–16 hora effectiveness (used only by the UNVERIFIED `horaSpecial` option). */
const HORA_EFFECTIVE: Readonly<Record<SevenPlanetId, readonly ('Su' | 'Mo')[]>> = {
  Su: ['Su'], Ma: ['Su'], Ju: ['Su'], Mo: ['Mo'], Ve: ['Mo'], Sa: ['Mo'], Me: ['Su', 'Mo'],
}

/** The natal D1 sign of each of the seven grahas: the temporal-relation basis in every varga (vargas §1.5.3). */
export type D1Signs = Readonly<Record<SevenPlanetId, number>>

/**
 * Varga vishwa of `planet` whose sign in `varga` is `sign` (spec vargas §7.2, restated through the varga record
 * `vargaDignity`, §1.5): own sign 20, else the compound (panchadha) relation to the sign lord, natural plus temporal
 * from the natal D1 signs (Santhanam's note on BPHS 7.21–25, BPHS-S p. 98), used unchanged for every varga.
 * Vishwa always reads `compound`, whatever `jaimini.dignity.relationshipMode` (that setting changes only the label).
 */
function vishwaFor(planet: PlanetId, sign: number, varga: VargaKey, lon: number, d1: D1Signs, settings: CalcSettings): number {
  const vim = settings.vargas.vimshopaka
  // UNVERIFIED option `horaSpecial` (BPHS 7.13–16): a graha in the hora where it is effective scores full.
  if (vim.horaSpecial && varga === 'D2' && planet !== 'Ra' && planet !== 'Ke') {
    const { sign: s, deg: d } = splitLongitude(lon)
    const horaLord = (partIndex(d, 2) === 0) === isOdd(s) ? 'Su' : 'Mo'
    if (HORA_EFFECTIVE[planet].includes(horaLord)) return 20
  }
  const rec = vargaDignity(planet, sign, d1, settings)
  if (vim.dignityMode === 'exaltMtOwnFull') {
    // spec vargas §7.2 alternative (saravali.github.io citing Parasara 7/21-25; UNVERIFIED), sign level.
    if (rec.inExaltSign || rec.inMtSign || rec.inOwnSign) return 20
    if (rec.inDebilSign) return 0
  }
  if (rec.inOwnSign) return VISHWA_POINTS.own
  // includeNodes only: BPHS 3.55 defines no node relationships (jaimini-misc §2.3), so sama [IMPL, UNVERIFIED]
  if (planet === 'Ra' || planet === 'Ke') return VISHWA_POINTS.neutral
  if (rec.compound === null) throw new Error(`vimshopaka: no compound relation ${planet}→${rec.lord}`)
  return VISHWA_POINTS[rec.compound]
}

/**
 * Vimshopaka of one planet under one scheme (spec vargas §7). `lon` is the natal sidereal longitude; the varga signs
 * follow the configured varga methods; `d1` are the natal D1 signs of the seven grahas (for a graha, `d1[planet]`
 * must be the sign of `lon`).
 */
export function vimshopakaForPlanet(planet: PlanetId, lon: number, scheme: VimshopakaScheme, d1: D1Signs, settings: CalcSettings): VimshopakaPlanet {
  if (planet !== 'Ra' && planet !== 'Ke' && d1[planet] !== signIndex(lon)) {
    throw new RangeError(`vimshopaka: D1 sign of ${planet} is ${d1[planet]}, its longitude ${lon} is in sign ${signIndex(lon)}`)
  }
  const vim = settings.vargas.vimshopaka
  const contributions: VimshopakaContribution[] = []
  let score = 0
  for (const [varga, weight] of Object.entries(vimshopakaWeights(scheme, vim.saptavargaWeights)) as [VargaKey, number][]) {
    const sign = vargaSign(lon, varga, settings)
    const vishwa = vishwaFor(planet, sign, varga, lon, d1, settings)
    const points = (weight * vishwa) / 20 // BPHS 7.26–27
    score += points
    contributions.push({ varga, weight, sign, signLord: at(SIGN_LORD, sign), vishwa, points })
  }
  return { score, grade: vimshopakaGrade(score, vim.grading), contributions }
}

// ---------------------------------------------------------------------------------------------------
// Amsa groups (spec vargas §8; BPHS 6.42–53, PVR-VA §6.6)
// ---------------------------------------------------------------------------------------------------

/** Names indexed by good-varga count (index 0, 1 unnamed). Shodasavarga uses the BPHS-S names. */
export const AMSA_GROUP_NAMES: Readonly<Record<VimshopakaScheme, readonly (string | null)[]>> = {
  shadvarga: [null, null, 'Kimsuka', 'Vyanjana', 'Chamara', 'Chatra', 'Kundala'],
  saptavarga: [null, null, 'Kimsuka', 'Vyanjana', 'Chamara', 'Chatra', 'Kundala', 'Mukuta'],
  dasavarga: [
    null, null, 'Parijata', 'Uttama', 'Gopura', 'Simhasana', 'Paravata', 'Devaloka', 'Brahmaloka', 'Sakravahana',
    'Sridhama',
  ],
  shodasavarga: [
    null, null, 'Bhedaka', 'Kusuma', 'Nagapushpa', 'Kanduka', 'Kerala', 'Kalpavriksha', 'Chandanavana', 'Poornachandra',
    'Uchchaisrava', 'Dhanvantari', 'Suryakanta', 'Vidruma', 'Sakrasimhasana', 'Goloka', 'Sri Vallabha',
  ],
}

/**
 * spec vargas §8 "good" varga sign. `ownExaltMt` (default, PVR-VA §6.6): the varga record's `inOwnSign`, `inExaltSign`
 * or `inMtSign` (sign level, vargas §1.5.1). `bphsWithArudha` (BPHS 6.42–53, UNVERIFIED semantics): additionally signs
 * owned by a lord of a kendra (1/4/7/10) from the D1 Arudha Lagna.
 */
export function isGoodVargaSign(planet: SevenPlanetId, sign: number, goodVarga: VargaSettings['amsa']['goodVarga'], arudhaLagnaSign?: number): boolean {
  const f = grahaSignFlags(planet, sign)
  if (f.inOwnSign || f.inExaltSign || f.inMtSign) return true
  if (goodVarga === 'bphsWithArudha') {
    if (arudhaLagnaSign === undefined) throw new Error('vargas.amsa.goodVarga = bphsWithArudha requires the Arudha Lagna sign')
    const kendraLords = new Set([0, 3, 6, 9].map((k) => at(SIGN_LORD, mod(arudhaLagnaSign + k, 12))))
    return kendraLords.has(at(SIGN_LORD, sign))
  }
  return false
}

/** Amsa-group count and name for one planet and scheme (spec vargas §8). */
export function amsaGroup(
  planet: SevenPlanetId,
  lon: number,
  scheme: VimshopakaScheme,
  settings: CalcSettings,
  arudhaLagnaSign?: number,
): AmsaGroupPlanet {
  const goodVargas: VargaKey[] = []
  // membership as in §7.1 (identical for both saptavarga weight readings)
  for (const varga of Object.keys(vimshopakaWeights(scheme, settings.vargas.vimshopaka.saptavargaWeights)) as VargaKey[]) {
    if (isGoodVargaSign(planet, vargaSign(lon, varga, settings), settings.vargas.amsa.goodVarga, arudhaLagnaSign)) goodVargas.push(varga)
  }
  const names = AMSA_GROUP_NAMES[scheme]
  return { goodCount: goodVargas.length, name: names[goodVargas.length] ?? null, goodVargas }
}

// ---------------------------------------------------------------------------------------------------
// Whole-chart composition
// ---------------------------------------------------------------------------------------------------

export interface VargasInput {
  /** Sidereal longitudes of every point to map (vargas §1.4). Must include `As` and the seven grahas Su..Sa. */
  points: Partial<Record<VargaPointId, number>>
  settings: CalcSettings
  /** Warnings are appended here (EXPERIMENTAL, UNVERIFIED_RULE, BOUNDARY_VARGA). */
  warnings: ChartWarning[]
  /** D1 Arudha Lagna sign; required only for `vargas.amsa.goodVarga = bphsWithArudha`. */
  arudhaLagnaSign?: number
}

/** spec vargas §1.3: points within this many degrees of a varga boundary are flagged "boundary-sensitive". */
export const VARGA_BOUNDARY_EPS = 1e-6

function unverifiedWarnings(s: CalcSettings, warnings: ChartWarning[]): void {
  const vs = s.vargas
  const warn = (message: string, source: string): void => {
    warnings.push({ code: 'UNVERIFIED_RULE', severity: 'info', message, source })
  }
  if (vs.parivrittiOverride.length > 0) warn(`Generic parivṛtti applied to ${vs.parivrittiOverride.join(', ')}`, 'vargas §3.3')
  if (vs.d2.method === 'kashinatha') warn('D2 Kāśīnātha: Jupiter day sign Pisces is UNVERIFIED', 'vargas §3.1, §12.2')
  if (vs.vimshopaka.dignityMode === 'exaltMtOwnFull') warn('Viṃśopaka exaltMtOwnFull rests on a secondary source', 'vargas §7.2')
  if (vs.vimshopaka.horaSpecial) warn('Viṃśopaka horā special rule is not attested as part of Viṃśopaka', 'vargas §7.2')
  if (vs.vimshopaka.includeNodes) warn('Viṃśopaka for nodes: own sign 20, otherwise sama (no BPHS rule)', 'vargas §7.2')
  if (vs.vargottama.charts.some((k) => k !== 'D9')) warn('Vargottama in vargas other than D9 is a modern extension', 'vargas §6')
  if (vs.shashtiamsa.natureSource === 'phaladeepika') warn('Ṣaṣṭyaṃśa natures from Phaladīpikā OCR', 'vargas §5.1')
  if (vs.amsa.goodVarga === 'bphsWithArudha') warn('Aṃśa "good varga" Ārūḍha clause: semantics UNVERIFIED', 'vargas §8')
}

/** All divisional charts, vargottama, shashtiamsa, vimshopaka and amsa groups of a chart (spec vargas §1–§8). */
export function computeVargas(input: VargasInput): VargasResult {
  const { points, settings, warnings } = input
  const vs = settings.vargas
  const asLon = points.As
  if (asLon === undefined) throw new Error('computeVargas: the lagna (As) longitude is required')
  const d1Signs = {} as Record<SevenPlanetId, number>
  for (const p of SEVEN_PLANET_IDS) {
    const l = points[p]
    if (l === undefined) throw new Error(`computeVargas: longitude of ${p} is required`)
    d1Signs[p] = signIndex(l)
  }
  unverifiedWarnings(settings, warnings)

  const pointIds = Object.keys(points) as VargaPointId[]
  const charts: Partial<Record<VargaKey, VargaChart>> = {}
  const boundaryHits: string[] = []
  const secondaryOnly: VargaKey[] = []
  for (const key of chartedVargaKeys(vs)) {
    const mi = vargaMethod(key, vs)
    if (mi.experimental) {
      warnings.push({
        code: 'EXPERIMENTAL',
        severity: 'warning',
        message: `${key} (${mi.method}) is experimental and UNVERIFIED`,
        source: key === 'D150' ? 'vargas §4' : 'vargas §3.2',
      })
    }
    const positions: Partial<Record<VargaPointId, VargaPosition>> = {}
    for (const id of pointIds) {
      const lon = points[id]
      if (lon === undefined) continue
      const pos = vargaPosition(lon, key, settings)
      // vargas §1.4, §1.5: the nine grahas carry their dignity in this varga sign (partition from the longitude in D1)
      pos.dignity = isGraha(id) ? vargaDignity(id, pos.sign, d1Signs, settings, key === 'D1' ? lon : undefined) : null
      positions[id] = pos
      if (vargaBoundaryDistance(lon, key, settings) < VARGA_BOUNDARY_EPS) boundaryHits.push(`${id}:${key}`)
    }
    const unverified = SECONDARY_SOURCE_VARGA_KEYS.includes(key)
    if (unverified) secondaryOnly.push(key)
    charts[key] = { key, method: mi.method, experimental: mi.experimental, unverified, positions, lagnaSign: vargaSign(asLon, key, settings) }
  }
  if (secondaryOnly.length > 0) {
    // spec vargas §4, §12 items 4–5: no primary text was read for these rules
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'info',
      message: `${secondaryOnly.join(', ')}: rules from secondary sources only (no primary text)`,
      source: 'vargas §4, §12',
    })
  }
  if (boundaryHits.length > 0) {
    warnings.push({
      code: 'BOUNDARY_VARGA',
      severity: 'info',
      message: `Within 1e-6° of a varga boundary: ${boundaryHits.join(', ')}`,
      source: 'vargas §1.3',
    })
  }

  // spec vargas §6 vargottama (planets and lagna)
  const vargottama: VargasResult['vargottama'] = {}
  for (const key of vs.vargottama.charts) {
    const m: Partial<Record<PointId, boolean>> = {}
    for (const id of pointIds) {
      const lon = points[id]
      if (lon === undefined || !isPointId(id)) continue
      m[id] = isVargottama(lon, settings, key)
    }
    vargottama[key] = m
  }

  // spec vargas §5.1 shashtiamsa (planets and lagna)
  const shashti: VargasResult['shashtiamsa'] = {}
  for (const id of pointIds) {
    const lon = points[id]
    if (lon === undefined || !isPointId(id)) continue
    shashti[id] = shashtiamsa(lon, settings)
  }

  // spec vargas §7 vimshopaka (compound relation with the temporal part from the natal D1 signs, §1.5.3)
  const vimPlanets: PlanetId[] = [...SEVEN_PLANET_IDS]
  if (vs.vimshopaka.includeNodes) {
    for (const n of ['Ra', 'Ke'] as const) if (points[n] !== undefined) vimPlanets.push(n)
  }
  const vimshopaka = {} as VargasResult['vimshopaka']
  const amsaGroups = {} as VargasResult['amsaGroups']
  for (const scheme of VIMSHOPAKA_SCHEMES) {
    const vm: Partial<Record<PlanetId, VimshopakaPlanet>> = {}
    for (const p of vimPlanets) {
      const lon = points[p]
      if (lon !== undefined) vm[p] = vimshopakaForPlanet(p, lon, scheme, d1Signs, settings)
    }
    vimshopaka[scheme] = vm
    const am: Partial<Record<SevenPlanetId, AmsaGroupPlanet>> = {}
    for (const p of SEVEN_PLANET_IDS) {
      const lon = points[p]
      if (lon !== undefined) am[p] = amsaGroup(p, lon, scheme, settings, input.arudhaLagnaSign)
    }
    amsaGroups[scheme] = am
  }

  return { charts, vargottama, shashtiamsa: shashti, vimshopaka, amsaGroups }
}

const POINT_ID_SET: ReadonlySet<string> = new Set(['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
function isPointId(id: VargaPointId): id is PointId {
  return POINT_ID_SET.has(id)
}

const GRAHA_ID_SET: ReadonlySet<string> = new Set<PlanetId>(PLANET_IDS)
/** The nine grahas (vargas §1.4: the points that carry a varga dignity). */
function isGraha(id: VargaPointId): id is PlanetId {
  return GRAHA_ID_SET.has(id)
}
