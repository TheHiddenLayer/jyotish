/**
 * Astronomical and astrological constant tables (dashas, jaimini-misc, astro-core). DOM-safe; part of the
 * `@shared/constants` barrel. Frozen hub in Wave 1 (plan-final §8). Indices: signs 0..11 (Aries = 0), nakshatras
 * 0..26 (Ashvini = 0), weekdays 0..6 (Sunday = 0).
 */
import type { AyanamsaMode, PlanetId, SevenPlanetId, StarPlanetId } from '../types'

// ---------------------------------------------------------------------------------------------------
// Vimshottari (dashas §2.1; BPHS 46.12–17)
// ---------------------------------------------------------------------------------------------------

/** Vimshottari sequence starting from Ashvini's lord (dashas §2.1). */
export const VIMSHOTTARI_ORDER: readonly PlanetId[] = ['Ke', 'Ve', 'Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me']
/** Mahadasha years (dashas §2.1; sum 120). */
export const VIMSHOTTARI_YEARS: Readonly<Record<PlanetId, number>> = {
  Ke: 7,
  Ve: 20,
  Su: 6,
  Mo: 10,
  Ma: 7,
  Ra: 18,
  Ju: 16,
  Sa: 19,
  Me: 17,
}
export const VIMSHOTTARI_TOTAL_YEARS = 120

/** Nakshatra lord by nakshatra index: VIMSHOTTARI_ORDER[i mod 9] (dashas §2.1; display §2.3 table agrees). */
export function nakshatraLord(nakshatraIndex: number): PlanetId {
  const lord = VIMSHOTTARI_ORDER[((nakshatraIndex % 9) + 9) % 9]
  if (lord === undefined) throw new Error('unreachable: nakshatra lord')
  return lord
}

// ---------------------------------------------------------------------------------------------------
// Sign lords, exaltation, moolatrikona, own signs (jaimini-misc §1, §2; BPHS 3.49–54)
// ---------------------------------------------------------------------------------------------------

/** Sign lord by sign index (jaimini-misc §1.1; BPHS 4.x). Co-lords of Scorpio/Aquarius in SIGN_CO_LORD. */
export const SIGN_LORD: readonly SevenPlanetId[] = ['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju']
/** jaimini-misc §1.1: Scorpio co-lord Ketu, Aquarius co-lord Rahu (Jaimini usage only). */
export const SIGN_CO_LORD: Readonly<Partial<Record<number, PlanetId>>> = { 7: 'Ke', 10: 'Ra' }

export interface ExaltationInfo {
  /** Exaltation sign index. */
  sign: number
  /** Deep exaltation degree within the sign. */
  deg: number
  /** Absolute deep-exaltation longitude. */
  abs: number
  /** Debilitation sign index (7th from exaltation). */
  debilSign: number
  /** Absolute deep-debilitation longitude (abs + 180). */
  debilAbs: number
}

/** jaimini-misc §2.1 (BPHS 3.49–50). */
export const EXALTATION: Readonly<Record<SevenPlanetId, ExaltationInfo>> = {
  Su: { sign: 0, deg: 10, abs: 10, debilSign: 6, debilAbs: 190 },
  Mo: { sign: 1, deg: 3, abs: 33, debilSign: 7, debilAbs: 213 },
  Ma: { sign: 9, deg: 28, abs: 298, debilSign: 3, debilAbs: 118 },
  Me: { sign: 5, deg: 15, abs: 165, debilSign: 11, debilAbs: 345 },
  Ju: { sign: 3, deg: 5, abs: 95, debilSign: 9, debilAbs: 275 },
  Ve: { sign: 11, deg: 27, abs: 357, debilSign: 5, debilAbs: 177 },
  Sa: { sign: 6, deg: 20, abs: 200, debilSign: 0, debilAbs: 20 },
}

/** Moolatrikona sign and half-open degree range [from, to) (jaimini-misc §2.2; BPHS 3.51–54). */
export const MOOLATRIKONA: Readonly<Record<SevenPlanetId, { sign: number; from: number; to: number }>> = {
  Su: { sign: 4, from: 0, to: 20 },
  Mo: { sign: 1, from: 3, to: 30 },
  Ma: { sign: 0, from: 0, to: 12 },
  Me: { sign: 5, from: 15, to: 20 },
  Ju: { sign: 8, from: 0, to: 10 },
  Ve: { sign: 6, from: 0, to: 15 },
  Sa: { sign: 10, from: 0, to: 20 },
}

/** Own signs (jaimini-misc §2.2; BPHS 3.51–54). */
export const OWN_SIGNS: Readonly<Record<SevenPlanetId, readonly number[]>> = {
  Su: [4],
  Mo: [3],
  Ma: [0, 7],
  Me: [2, 5],
  Ju: [8, 11],
  Ve: [1, 6],
  Sa: [9, 10],
}

// ---------------------------------------------------------------------------------------------------
// Astronomy constants (astro-core)
// ---------------------------------------------------------------------------------------------------

/** SE sidereal-mode ids (astro-core §2.4; sweph constants SE_SIDM_*). */
export const AYANAMSA_SE_ID: Readonly<Record<AyanamsaMode, number>> = {
  LAHIRI: 1,
  LAHIRI_ICRC: 46,
  LAHIRI_1940: 43,
  LAHIRI_VP285: 44,
  TRUE_CITRA: 27,
  KRISHNAMURTI: 5,
  KRISHNAMURTI_VP291: 45,
  RAMAN: 3,
  YUKTESHWAR: 7,
  TRUE_PUSHYA: 29,
  TRUE_REVATI: 28,
  SURYASIDDHANTA: 21,
  SS_CITRA: 26,
  FAGAN_BRADLEY: 0, // SE_SIDM_FAGAN_BRADLEY, "Western sidereal" (plan E5 item 5)
  USHA_SHASHI: 4, // SE_SIDM_USHASHASHI (plan E5 item 5)
  USER: 255,
}

/**
 * The ayanamsa modes offered since the first release (astro-core §2.4). FAGAN_BRADLEY and USHA_SHASHI have SE ids
 * above but join the selectable list (`SELECTABLE_AYANAMSA_MODES`, src/shared/settings/sky.ts) only when plan E5
 * wires them with spec rows and vectors.
 */
export const AYANAMSA_MODES: readonly AyanamsaMode[] = [
  'LAHIRI',
  'LAHIRI_ICRC',
  'LAHIRI_1940',
  'LAHIRI_VP285',
  'TRUE_CITRA',
  'KRISHNAMURTI',
  'KRISHNAMURTI_VP291',
  'RAMAN',
  'YUKTESHWAR',
  'TRUE_PUSHYA',
  'TRUE_REVATI',
  'SURYASIDDHANTA',
  'SS_CITRA',
  'USER',
]

/** Mean daily motion (°/day) used for the "stationary" threshold (astro-core §7.1). */
export const MEAN_DAILY_MOTION: Readonly<Record<StarPlanetId, number>> = {
  Me: 0.9856,
  Ve: 0.9856,
  Ma: 0.524,
  Ju: 0.0831,
  Sa: 0.0335,
}

// ---------------------------------------------------------------------------------------------------
// Weekday lords (display §2.4)
// ---------------------------------------------------------------------------------------------------

/** Lord of weekday 0..6 (Sunday = Sun …). */
export const VARA_LORDS: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
