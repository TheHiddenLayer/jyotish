/**
 * Birth-time sensitivity in time units (astro-core §1.4.1–§1.4.14, vargas §1.3, plan E12) and the `sensitivity` settings
 * unit. Unit file: types/sensitivity (W1 owner E12).
 */
import type { PlanetId } from './core'
import type { VargaKey } from './vargas'

/** Settings unit `sensitivity` (src/shared/settings/sensitivity.ts): its fragment of CalcSettings (astro-core §1.4.9). */
export interface SensitivitySettingsUnit {
  core: {
    /**
     * DEFAULT 300: birth-time uncertainty U in whole seconds, 0..21600 (astro-core §1.4.2). A chart's `timeAccuracyMin`
     * takes precedence. Metadata for the stability windows only; never part of a cache key. (`core.boundaryWarningArcmin`
     * was REMOVED at epoch 1, astro-core §1.4.9.)
     */
    birthTimeUncertaintySec: number
  }
}

/** Warning codes owned by the sensitivity unit (astro-core §1.4.8; `BOUNDARY_VARGA` vargas §1.3). */
export type SensitivityWarningCode =
  | 'BOUNDARY_SIGN' //                warning: the D1 Lagna sign or the Moon sign changes within the birth-time uncertainty
  | 'BOUNDARY_NAKSHATRA' //           warning: the Moon's nakṣatra changes within the birth-time uncertainty
  | 'BOUNDARY_PADA' //                warning: the Moon's pada (and nothing coarser of the Moon) changes within it
  | 'BOUNDARY_VARA' //                warning: the vāra (the Vedic day) changes within it
  | 'VARGA_LAGNA_UNSTABLE' //         warning: the D9 or D10 Lagna changes within it
  | 'SENSITIVITY_LAGNA_POLAR' //      info: no Lagna stability windows this close to the pole (astro-core §1.4.4)
  | 'BOUNDARY_VARGA' //               info: a longitude within 1e-6° of a varga boundary (vargas §1.3; cross-check aid)

/** The discrete facts whose stability is reported, in output order (astro-core §1.4.1). */
export type SensitivityFactKind = 'lagna' | 'moonSign' | 'moonNakshatra' | 'moonPada' | 'vara'

/**
 * astro-core §1.4.3 status: `stable` (no change inside the window), `unstable` (a change inside it) or `belowResolution`
 * (a change inside it, and the birth's value lasts less than the window: no instant of the window has it for certain).
 */
export type SensitivityStatus = 'stable' | 'unstable' | 'belowResolution'

/** A change inside the uncertainty window: `c(atMs − 1) = from`, `c(atMs) = to` (astro-core §1.4.3). */
export interface SensitivityChange {
  /** Integer milliseconds from the birth instant. */
  atMs: number
  /** The birthplace clock's reading at `atMs`, `wall(atMs)` of astro-core §1.4.7; null iff `birthWallMs` is null. */
  wallMs: number | null
  /** Value before the change; null only for the vāra on a polar day without a sunrise. */
  from: number | null
  /** Value from `atMs` on; null only for the vāra on a polar day without a sunrise. */
  to: number | null
  /**
   * BT2 (IR-BT §3.1): the names of the parts on either side, e.g. the D60 ṣaṣṭyaṃśas; on `lagna` and VA1 changes under
   * the varga's default method, absent elsewhere.
   */
  part?: { fromName: string; toName: string }
}

/**
 * One fact's stability window (astro-core §1.4.3, §1.4.6). Every `*Ms` field is an integer number of milliseconds from
 * the birth instant (`jd(k) = jdUt + k / 86400000`). The birth's value holds on `[prevMs, nextMs)`.
 */
export interface SensitivityFact {
  fact: SensitivityFactKind
  /** The varga of a `lagna` fact; null for every other fact. */
  varga: VargaKey | null
  /** v0, the chart's own value: varga sign 0..11, Moon sign 0..11, nakṣatra 0..26, pada index 0..107, weekday 0..6. */
  value: number
  /** First millisecond of the birth's value (≤ 0), or null when it began before the horizon. */
  prevMs: number | null
  /** First millisecond of the next value (≥ 1), or null when it comes after the horizon. */
  nextMs: number | null
  /** `wall(prevMs)` (astro-core §1.4.7): the birthplace clock's reading at prevMs; null iff prevMs or birthWallMs is. */
  prevWallMs: number | null
  /** `wall(nextMs)` (astro-core §1.4.7): the birthplace clock's reading at nextMs; null iff nextMs or birthWallMs is. */
  nextWallMs: number | null
  /** The search horizon H (6 h for the Lagna, 36 h for the Moon); null for the vāra (astro-core §1.4.3). */
  horizonMs: number | null
  status: SensitivityStatus
  /** The changes inside `(−U, +U]` in ascending order; `[]` when stable; null when there are more than 16. */
  changes: SensitivityChange[] | null
}

/** `ChartResult.sensitivity` (astro-core §1.4.6). */
export interface SensitivityResult {
  /** U in seconds (astro-core §1.4.2). */
  uncertaintySec: number
  /** Where U came from: the chart's `timeAccuracyMin` or `core.birthTimeUncertaintySec`. */
  uncertaintySource: 'chart' | 'settings'
  /**
   * The birth's wall time as UTC-encoded milliseconds (astro-core §1.4.7): `input.dateTime` exactly for a clock input,
   * the IK-8 echo for an iṣṭakāla; null when it cannot be formed (no offset). Each edge carries its own reading
   * (`prevWallMs`, `nextWallMs`, `wallMs`), which includes any change of the birthplace clock between the birth and
   * the edge: `wallMs − birthWallMs − atMs` is that change (0 unless the clocks changed, e.g. a DST change), and the
   * UI marks a label whose change is not 0 with its offset (`time.offsetMinutes + change / 60000`).
   */
  birthWallMs: number | null
  /** False beyond the polar rule `|lat| + ε_true ≥ 89.99°` (astro-core §1.4.4): no `lagna` fact is reported. */
  lagnaComputed: boolean
  /** `lagna` facts in chart varga order, then moonSign, moonNakshatra, moonPada and vara (astro-core §1.4.1). */
  facts: SensitivityFact[]
  /**
   * VA1 (IR-BT §5.1): the changes of each graha's sign in each varga, per charted varga (chart order) and graha
   * (PLANET_IDS), only the cells with a change inside (−U, U]; no cap; `[]` at U = 0. Never 'As': the Lagna's varga
   * changes are the `lagna` facts. Set by the engine on every chart that has `sensitivity`.
   */
  vargaCells?: { varga: VargaKey; body: PlanetId; changes: SensitivityChange[] }[]
}
