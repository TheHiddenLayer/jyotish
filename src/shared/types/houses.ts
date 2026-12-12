/** Houses (astro-core §5). Unit file: types/houses (no W1 owner: frozen; the `core.houses` settings are in the sky unit). */
import type { HouseNumber, PointId, SignIndex, Twelve } from './core'

/** astro-core §5.3 `houses.bhavaSystem`. */
export type BhavaSystem = 'sripati' | 'equalMadhya' | 'placidus' | 'porphyry'

/** Warning codes owned by the houses unit. */
export type HousesWarningCode =
  | 'HOUSES_POLAR_FALLBACK' //        SE switched to Porphyry beyond the polar circle (astro-core §5.4)

export interface WholeSignHouses {
  lagnaSign: SignIndex
  /** cuspSigns[h−1] = sign of house h. */
  cuspSigns: Twelve<SignIndex>
}

export interface BhavaHouses {
  system: BhavaSystem
  /** Start (sandhi) of bhava 1..12 at indices 0..11; for placidus/porphyry the SE cusps (cusp = start). */
  sandhis: Twelve<number>
  /** Bhava madhyas (centres) for sripati / equalMadhya; null for placidus/porphyry. */
  madhyas: Twelve<number> | null
  /** True when SE could not compute the requested system and returned Porphyry (astro-core §5.4). */
  fallbackToPorphyry: boolean
  /** SE error text when flag < 0 ("within polar circle, switched to Porphyry"), else null. */
  warning: string | null
}

export interface HousesResult {
  wholeSign: WholeSignHouses
  /** Whole-sign house of each point (astro-core §5.2). */
  houseOf: Record<PointId, HouseNumber>
  /** `houses.bhavaSystem` cusps. */
  bhava: BhavaHouses
  /** Bhava chalit placement under `houses.chalitSystem` (astro-core §5.3). */
  chalit: { system: BhavaSystem; bhavaOf: Record<PointId, HouseNumber> }
}
