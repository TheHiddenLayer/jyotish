/** Chart input and the composed chart result. Unit file: types/chart (W1 owner E15). */
import type { AyanamsaValue, BodyPosition, LagnaPosition } from './positions'
import type { CalcSettings, JdTt, JdUt, PlanetId } from './core'
import type { DashasResult } from './dashas'
import type { DignityResult } from './dignity'
import type { HousesResult } from './houses'
import type { BhaveshaResult } from './instruments'
import type { ArudhasResult, AvasthasResult, KarakasResult, SpecialLagnasResult, TaraInfo, UpagrahasResult } from './jaimini'
import type { KujaResult } from './matching'
import type { BirthPanchanga } from './panchanga'
import type { Place } from './place'
import type { ArgalaResult, PointsResult } from './points'
import type { SensitivityResult } from './sensitivity'
import type { AshtakavargaResult, StrengthResult } from './strength'
import type { IshtakalaInput, LocalDateTime, OffsetChoice, PinnedResolution, TimeMode, TimeResolution } from './time'
import type { UnknownTimeResult } from './unknownTime'
import type { VargasResult } from './vargas'
import type { ChartWarning } from './warnings'
import type { FunctionalResult, NaturesResult, YogasResult } from './yogas'

/** How precisely the birth time is known, in minutes (plan E12 item 2: overrides `core.birthTimeUncertaintySec`). */
export type TimeAccuracyMin = 0 | 5 | 15 | 30 | 60

/** Where the birth time came from (metadata only; never enters computation). */
export type TimeSource = 'certificate' | 'hospital' | 'family' | 'rectified' | 'other' | 'unspecified'

export interface ChartInput {
  /** Name of the native / event. */
  name: string
  /**
   * Civil date and time at the place. For timeMode `ishtakala` it is the resolved wall time echo; `ishtakala` is the
   * source of truth.
   */
  dateTime: LocalDateTime
  place: Place
  timeMode: TimeMode
  /** Required when `timeMode === 'fixedOffset'`: minutes east of UTC, may be fractional (astro-core §4.1). */
  fixedOffsetMinutes?: number
  /** Required when the wall time is ambiguous or nonexistent in `place.tz` and `time.ambiguityResolution = 'ask'`. */
  offsetChoice?: OffsetChoice | null
  /** Free text, not used in computation. */
  notes?: string
  /** Required when `timeMode === 'ishtakala'` (plan E4 item 6). */
  ishtakala?: IshtakalaInput
  /**
   * False = the birth time is unknown: only the civil date is used and the chart is computed at the working moment of
   * `core.time.unknownAnchor` (unknown-time UT-1, UT-4); the clock fields are validated and otherwise ignored. Absent
   * or true = known. Any other value is refused (INVALID_INPUT).
   */
  timeKnown?: boolean
  /** Precision of the recorded time (plan E12). Absent = `core.birthTimeUncertaintySec` applies. */
  timeAccuracyMin?: TimeAccuracyMin
  /** Where the time came from (metadata only). */
  timeSource?: TimeSource
  /** A saved resolution to reuse instead of today's zone data (plan E4 item 4, D3). */
  pinnedResolution?: PinnedResolution
  /** Library tags (metadata only). */
  tags?: string[]
}

export interface ChartMeta {
  /** App version string. */
  appVersion: string
  /** Swiss Ephemeris library version (`sweph.version()`), e.g. "2.10.04". */
  sweVersion: string
  /** `process.versions.tz` of the computing runtime. */
  tzdataVersion: string
  /** Ephemeris flag used for planets (always contains SEFLG_SWIEPH; astro-core §1.3). */
  ephemerisFlag: number
  /** True if positions are topocentric (chart must be labelled, astro-core §2.1). */
  topocentric: boolean
  /**
   * BT6 (docs/spec/redesign/IC.md §10): the trial offset Δ in milliseconds, present exactly when the request gave
   * `opts.trialOffsetMs` (0 included). The chart is then computed at the recorded instant plus Δ; `input` stays the
   * recorded input and `time` is the trial instant's resolution.
   */
  trialOffsetMs?: number
}

/**
 * The chart. Fields marked optional are produced by packages that land after the contracts (plan Wave 1); until
 * then they are absent and consumers render nothing for them.
 */
export interface ChartResult {
  input: ChartInput
  /** Effective calculation settings used (snapshot). */
  settings: CalcSettings
  time: TimeResolution & { status: 'ok'; jdUt: JdUt; jdTt: JdTt }
  meta: ChartMeta
  ayanamsa: AyanamsaValue
  bodies: Record<PlanetId, BodyPosition>
  lagna: LagnaPosition
  houses: HousesResult
  vargas: VargasResult
  dignity: DignityResult
  karakas: KarakasResult
  arudhas: ArudhasResult
  specialLagnas: SpecialLagnasResult
  upagrahas: UpagrahasResult
  /** Tara of each graha's nakshatra counted from the janma (Moon) nakshatra (jaimini-misc §10.2). */
  tara: Record<PlanetId, TaraInfo>
  avasthas: AvasthasResult
  dashas: DashasResult
  panchanga: BirthPanchanga
  ashtakavarga: AshtakavargaResult
  strength: StrengthResult
  warnings: ChartWarning[]
  /** Natural benefic/malefic natures, always computed (plan E10 item 1). */
  natures?: NaturesResult
  /** Functional natures per Lagna (plan E10 item 2). */
  functional?: FunctionalResult
  /** Yogas of the `core@1` catalog (plan E10 item 3). */
  yogas?: YogasResult
  /** Natal Kuja dosha (plan E11 item 1). */
  kuja?: KujaResult
  /** Special points (plan E9). */
  points?: PointsResult
  /** Argala (plan E9 item 7). */
  argala?: ArgalaResult
  /** Birth-time stability windows (plan E12); null when not requested (`ChartRequestOpts.sensitivity = false`, D36). */
  sensitivity?: SensitivityResult | null
  /**
   * Facts whose value is not the same at every instant of the birth date (unknown-time UT-7): keys such as
   * `bodies.Mo.sign`, `panchanga.tithi`, `lagna`, sorted, no duplicates. Present iff `input.timeKnown === false`.
   */
  indeterminate?: string[]
  /** Unknown-time alternatives (unknown-time UT-11): window, Moon signs and nakṣatras, daśā candidates, graha arcs. Present iff `input.timeKnown === false`. */
  unknownTime?: UnknownTimeResult
  /**
   * OV1 + OV2: the lords of the twelve bhāvas and where their chains end (IR-OV §4.1): from the Lagna for a known birth
   * time; from the Moon for an unknown one when no `bodies.<P>.sign` key is indeterminate; absent otherwise.
   */
  bhavesha?: BhaveshaResult
}

/** Warning codes owned by the chart unit (none yet; the union is the extension point for this unit). */
export type ChartWarningCode = never
