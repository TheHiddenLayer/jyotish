/** Unknown birth time (docs/spec/unknown-time.md UT-11; plan E15). Unit file: types/unknownTime (W1 owner E15). */
import type { CivilDate, JdUt, PlanetId, SignIndex, WeekdayIndex } from './core'
import type { YoginiName } from './dashas'
import type { VimshopakaDayRange } from './instruments'
import type { UnknownTimeAnchor } from './time'
import type { VargaKey, VimshopakaScheme } from './vargas'

/** Warning codes owned by the unknown-time unit. */
export type UnknownTimeWarningCode =
  | 'TIME_UNKNOWN' //                 warning (D22): birth time unknown; computed at the working moment it names (UT-9)

/**
 * UT-4: why the working moment is local noon although `core.time.unknownAnchor` is `sunrise`.
 * `noSunrise`: no sunrise is counted for the date (`sunriseOnCivilDate` is NONE). The Sun may still rise while the
 * clock reads that date (astro-core §6.4.1; the `TIME_UNKNOWN` data name that sunrise, UT-9).
 * `sunriseOutsideDay`: the sunrise counted for the date falls outside the window.
 */
export type UnknownTimeFallback = 'noSunrise' | 'sunriseOutsideDay'

/** UT-2 `firstInstantAtOrAfter(D 12:00:00)`: how local noon of the birth date was found on the clock. */
export type NoonResolution = 'single' | 'firstOfTwo' | 'afterGap'

/** One alternative value of a fact over the civil day of birth, with the UT interval [start, end) in which it holds. */
export interface UnknownTimeAlternative<T> {
  value: T
  /** Clipped to the window (UT-5). */
  start: JdUt
  end: JdUt
}

/** A daśā seed candidate: one Moon-nakṣatra segment of the day (Aṣṭottarī: one lord's merged segments; UT-6). */
export interface DashaSeedCandidate {
  system: 'vimshottari' | 'yogini' | 'ashtottari'
  seedLord: PlanetId | YoginiName
  /** Full mahādaśā length of `seedLord` in years (dashas §2.1, §3, §4.1). */
  years: number
  /** The Moon's nakṣatras (0..26) in this candidate's span, in time order: 1 for Vimśottarī/Yoginī, 1..3 for Aṣṭottarī (1..4 on a repeated date, UT-5). */
  nakshatras: number[]
  utWindow: { start: JdUt; end: JdUt }
  /** UT-6.3: the earliest and latest end of the first mahādaśā over the span; null only where dashas R1 leaves a trueSolarSidereal boundary undefined. */
  md1EndEarliest: JdUt | null
  md1EndLatest: JdUt | null
  /**
   * UT-6.5 (C145): the least and the greatest `seedSensitivity.daysPerMinute` (dashas §1.8) of a birth anywhere in the
   * span, the Moon's speed turns inside it included. Null under a year that is not linear (`calendarYear`,
   * `trueSolarSidereal`) and where dashas R1 leaves the first mahādaśā undefined.
   */
  sensitivityRange: SensitivityRange | null
  /**
   * UT-6.4: the UT-7.2 keys of the chart with the window narrowed to `utWindow` (what can still vary once this seed is
   * picked); sorted. Set on the chart's candidates only (`unknownTimeAlternatives` has no chart).
   */
  indeterminate?: string[]
  /** UT-6.4: UT-8 arcs over `utWindow`; set with `indeterminate`. */
  arcs?: Record<PlanetId, GrahaArc>
}

/** UT-6.5: a range of `daysPerMinute` (signed days of boundary shift per minute of birth time), lo ≤ hi. */
export interface SensitivityRange {
  lo: number
  hi: number
}

/** UT-6.1: a system that offers no candidates because its seed is the Lagna. */
export interface DashaUnavailable {
  system: 'vimshottari' | 'chara'
  reason: 'lagnaSeed'
}

/** UT-7.1(a) / UT-8: the range of a graha's sidereal longitude over the window. */
export interface GrahaArc {
  /** λ(U0) */
  startLon: number
  /** λ(U1) */
  endLon: number
  /** In [0, 360). */
  lo: number
  /** lo ≤ hi < lo + 360; may exceed 360 (the range then crosses 0° Aries). */
  hi: number
  /** Instants in the window at which the speed changes sign (UT-7.1(a)). */
  stations: JdUt[]
  /**
   * UT-7.1(a) latitude range: the least ecliptic latitude (the chart's `bodies.<P>.lat`, its frame) over [U0, U1], from
   * the samples and every turn of the latitude between two of them; 0 for the nodes. The engine and the renderer mock
   * (`mock/engineLite.ts`) always set it and `latHi`; still optional only because two UI tests build arcs without them
   * (`test/ui/shell.test.ts`, `test/ui/planetTable.test.ts`).
   */
  latLo?: number
  /** The greatest ecliptic latitude over [U0, U1] (as `latLo`). */
  latHi?: number
}

/**
 * UT-8 `vargaDegArcs`: the range of a graha's `vargaDeg` (vargas §1.4: equal parts d·N − 30p, D30 proportional) over the
 * window. lo in [0, 30), lo ≤ hi ≤ lo + 30; hi above 30 means the range passes a part boundary, where vargaDeg wraps
 * from 30 to 0; {lo: 0, hi: 30} when it takes every value.
 */
export interface VargaDegArc {
  lo: number
  hi: number
}

export interface UnknownTimeResult {
  /** The setting `core.time.unknownAnchor`. */
  anchor: UnknownTimeAnchor
  /** The anchor in force after the polar / out-of-day fallback (UT-4). */
  anchorUsed: UnknownTimeAnchor
  fallback: UnknownTimeFallback | null
  /** How local noon was found on the clock; null when `anchorUsed = 'sunrise'`. */
  noonResolution: NoonResolution | null
  /** The civil birth date D. */
  civilDate: CivilDate
  /** The working moment W at which the chart is computed (UT-4). */
  workingJdUt: JdUt
  /** UT-3: [U0, U1), the smallest interval holding every instant at which the birthplace clock read date D. */
  window: { start: JdUt; end: JdUt }
  /** UT-5: the Moon's signs over the window, in time order, tiling it exactly. */
  moonSigns: UnknownTimeAlternative<SignIndex>[]
  /** UT-5: the Moon's nakṣatras (0..26) over the window, in time order, tiling it exactly. */
  moonNakshatras: UnknownTimeAlternative<number>[]
  /**
   * UT-5: the Moon's pādas over the window, in time order, tiling it exactly; the value is the pāda index 0..107
   * (`bodies.Mo.nakshatra.padaIndex`: nakṣatra floor(q/4), pāda q mod 4 + 1).
   */
  moonPadas: UnknownTimeAlternative<number>[]
  /**
   * UT-5.1: the vāra (`panchanga.vara.index`, 0 = Sunday) a birth in each span would carry, tiling the window
   * exactly: one entry per Vedic day the window touches, starting at its sunrise; and null for a span in no Vedic day
   * (a polar day or night), starting where the previous Vedic day ends, 1 d after its sunrise. The first entry starts
   * at the window's start. More than one entry iff `panchanga.vara` is indeterminate.
   */
  varas: UnknownTimeAlternative<WeekdayIndex | null>[]
  /** UT-6: no daśā tree is chosen until the user picks a candidate (UX-011). */
  dashaCandidates: DashaSeedCandidate[]
  unavailable: DashaUnavailable[]
  /** UT-8: per graha, the longitude range over the window. */
  arcs: Record<PlanetId, GrahaArc>
  /**
   * UT-8: per varga K of `vargas.charts` and graha, the range of its `vargaDeg` over the window. The engine always sets
   * it; optional in the type only because the renderer mock (`mock/engineLite.ts`) does not fill it.
   */
  vargaDegArcs?: Partial<Record<VargaKey, Record<PlanetId, VargaDegArc>>>
  /**
   * VA2 (INSTRUMENTS-PORT §5.4; docs/spec/redesign/IC.md §5): per Viṃśopaka scheme and graha, the score's range, its
   * grades and each varga's contribution over the window, from the unknown-time Viṃśopaka walk. VA2 (IR-BT §6.1):
   * always set by the engine on an unknown-time chart; optional in the type only because the renderer mock
   * (`mock/engineLite.ts`) does not fill it.
   */
  vimshopakaDayRange?: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>>
  /**
   * UT-8.1 (C149): the least and the greatest of the chart's displayed ayanāṃśa (`ayanamsa.displayDeg`, true or mean as
   * `core.ayanamsa.display` chooses) over [U0, U1], the turns of its rate inside the window included.
   */
  ayanamsaRange: AyanamsaRange
}

/** UT-8.1: a range of the displayed ayanāṃśa, in degrees, lo ≤ hi. */
export interface AyanamsaRange {
  lo: number
  hi: number
}
