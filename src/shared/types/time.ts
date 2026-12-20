/** Civil time input and its resolution to UT (astro-core §4). Unit file: types/time (W1 owner E4b). */
import type { CivilDate, JdTt, JdUt } from './core'
import type { SunriseDefinition } from './positions'
import type { ChartWarning } from './warnings'

/**
 * Clock-based ways of turning the civil wall time into UT (astro-core §4.1 `time.mode`).
 * - `zone`: IANA zone history via luxon (DEFAULT; the task brief calls this "iana").
 * - `fixedOffset`: the user supplies the UTC offset (e.g. +5:53:20 Calcutta Time).
 * - `lmt`: Local Mean Time of the birthplace, offset = lon × 4 min.
 */
export type ClockTimeMode = 'zone' | 'fixedOffset' | 'lmt'

/**
 * How a chart's birth moment is given (`ChartInput.timeMode`): a clock mode, or `ishtakala` (ghatis and vighatis
 * elapsed since the sunrise that starts the Vedic day; `ChartInput.ishtakala`, astro-core §4.1, plan E4 item 6),
 * which `resolveTimeInput` turns into an instant before `resolveTime`.
 */
export type TimeMode = ClockTimeMode | 'ishtakala'

/** Civil (wall-clock) date and time as written on the birth record. Seconds are integers 0..59 (astro-core §4.1). */
export interface LocalDateTime {
  year: number
  /** 1..12 */
  month: number
  /** 1..31 */
  day: number
  /** 0..23 */
  hour: number
  /** 0..59 */
  minute: number
  /** 0..59 (integer) */
  second: number
}

/**
 * The user's explicit choice for an ambiguous (overlap) or nonexistent (gap) local time
 * (astro-core §4.3). It names one of the candidate offsets returned by `resolveTime`; the engine
 * verifies that it is one of the candidates and never picks one silently.
 */
export interface OffsetChoice {
  /** Minutes east of UTC; must equal (to 1e-9) one of `TimeResolution.candidates[].offsetMinutes`. */
  offsetMinutes: number
}

/**
 * Ishtakala input (plan E4 item 6): time elapsed since the sunrise that starts the Vedic day `vedicDayDate`
 * (the civil date of that sunrise at the birth place). Stored as the source of truth; the resolved instant is echoed
 * in `TimeResolution.ishtakala`.
 */
export interface IshtakalaInput {
  /** Civil date (at the place) of the sunrise that starts the Vedic day of birth. */
  vedicDayDate: CivilDate
  /** Whole ghatis elapsed since that sunrise, ≥ 0 (integer). */
  ghati: number
  /** Vighatis elapsed within the current ghati, [0, 60). */
  vighati: number
}

/** `core.time.ishtakalaGhatiUnit`: `mean24min` = 1 ghati of 24 civil minutes; `dayFraction` = 1/60 of the sunrise-to-next-sunrise span. */
export type IshtakalaGhatiUnit = 'mean24min' | 'dayFraction'

/** `core.time.unknownAnchor` (D14): the working moment of a chart whose birth time is unknown (`ChartInput.timeKnown === false`). */
export type UnknownTimeAnchor = 'localNoon' | 'sunrise'

/**
 * A time resolution recorded when the chart was saved, re-used instead of today's zone data (astro-core §4.7 ZR-4;
 * plan E4 item 4, D3): set by the saved-chart open policy when only the tzdata differs. Read only for `timeMode: 'zone'`.
 * The engine applies `offsetMinutes` and reports what today's zone rules give in `TimeResolution.unpinned`.
 */
export interface PinnedResolution {
  /** Minutes east of UTC from `SavedChartFile.resolved.offsetMinutes`; finite, |offsetMinutes| ≤ 1440 (else INVALID_INPUT). */
  offsetMinutes: number
  offsetSource: OffsetSource
  /** tzdata version the pinned offset came from. */
  tzdataVersion: string
}

export type TimeStatus = 'ok' | 'ambiguous' | 'nonexistent'

/** Where the UTC offset came from (stored in the chart file, astro-core §4.1 step 5). */
export type OffsetSource =
  | 'iana' //               single self-consistent IANA offset
  | 'iana-choice' //        user chose one of several IANA candidates (gap/overlap)
  | 'iana-zoneLmt' //       zone's LMT era kept: its LMT line or unlisted same-offset city mean time (time.lmtPolicy = zoneLmt), astro-core §4.4
  | 'birthplaceLmt' //      zone's LMT era replaced by the birthplace's mean time 4λ (+1440k across the date line), astro-core §4.4 LM-4
  | 'territoryLegal' //     the legal time of the birthplace's territory, not its zone's (Dublin Mean Time in Ireland 1880–1916, German
  //                        time in Alsace-Moselle 1893–1918; owner ruling 3, 2026-12-08), astro-core §4.4 LM-10 "Applied legal time"
  | 'lmt' //                timeMode = lmt
  | 'fixedOffset' //        timeMode = fixedOffset

/**
 * Every `OffsetSource`, from one exhaustive record (astro-core §4.7 ZR-4): a member added to the union above fails
 * typecheck here until it is listed, instead of failing at runtime in a validator that kept its own copy of the list
 * (2026-12-08: `territoryLegal` of owner ruling 3 was missing from the IPC validator, so a chart on a territory's legal
 * clock could not be saved). The engine's `pinnedResolution` check and the IPC validators read this list.
 */
const OFFSET_SOURCE_SET: { readonly [S in OffsetSource]: true } = {
  iana: true,
  'iana-choice': true,
  'iana-zoneLmt': true,
  birthplaceLmt: true,
  territoryLegal: true,
  lmt: true,
  fixedOffset: true,
}
export const OFFSET_SOURCES: readonly OffsetSource[] = Object.keys(OFFSET_SOURCE_SET) as OffsetSource[]

export type JdConversion = 'utcToJd' | 'julday'
export type LmtPolicy = 'birthplaceLongitude' | 'zoneLmt'
export type AmbiguityResolution = 'ask' | 'earlier' | 'later'

export interface TimeCandidate {
  /** Minutes east of UTC (may be fractional for LMT/HMT/MMT). */
  offsetMinutes: number
  /** UTC instant as ISO-8601 with milliseconds, e.g. "1942-05-14T17:00:00.000Z". */
  utcIso: string
  jdUt: JdUt
  jdTt: JdTt
}

/** Gap details for a nonexistent local time: clocks jumped from `wallBefore` to `wallAfter` (astro-core §4.3). */
export interface TimeGapInfo {
  offsetBefore: number
  offsetAfter: number
  /** Transition instant (UTC ISO). */
  transitionUtcIso: string
  /** Clock reading at the transition under the old offset ("A", e.g. 02:00:00), "YYYY-MM-DDTHH:MM:SS". */
  wallBefore: string
  /** Clock reading at the transition under the new offset ("B", e.g. 03:00:00). */
  wallAfter: string
}

/**
 * One-click fixed-offset alternatives for Indian places before 1956 (astro-core §4.5): each clock offered only within
 * its period and, for Calcutta and Bombay time, within 50 km of the city (Port-C ruling C87); Madras time for readings
 * from 1870 to 1905, at any place (Port-C ruling C123).
 */
export interface HistoricalOffsetAlternative {
  label: 'Calcutta' | 'Bombay' | 'Madras' | 'IST' | 'WarTime' | 'LMT'
  offsetMinutes: number
}

/**
 * Provenance of the zone rules behind a resolution (astro-core §4.7 ZR-1): until a pinned tzdb ships (plan E4a, deferred),
 * the runtime's ICU data is used and the app says so. `version` is the runtime's tzdata version (`process.versions.tz`,
 * or 'unknown'). UI wording: `tzdata <version> (ICU)`.
 */
export interface ZoneRulesProvenance {
  source: 'runtime-icu'
  version: string
}

/** Echo of an ishtakala input after resolution (plan E4 item 6). */
export interface IshtakalaResolution {
  input: IshtakalaInput
  ghatiUnit: IshtakalaGhatiUnit
  /** Sunrise definition used (`core.sunrise.definition`); changing it re-resolves the instant visibly. */
  sunriseDefinition: SunriseDefinition
  /** The sunrise on `input.vedicDayDate` and the next one; the input must fall in [sunrise, nextSunrise). */
  sunriseJdUt: JdUt
  nextSunriseJdUt: JdUt
  /** The wall-clock echo of the instant at the place (astro-core §4.1.1 IK-8); `ChartResult.input.dateTime` is this echo. */
  wall: LocalDateTime
}

/** A verified legal mean time of astro-core §4.4 LM-6 (decision D10's allow-list). */
export type LegalMeanTimeId = 'FR-1891' | 'IE-1880'

/**
 * A territory of astro-core §4.4 LM-10 whose legal time differs from its zone's: Alsace-Moselle 1871-05-10 to 1918-11-11
 * under Europe/Paris (German), Ireland 1847-12-01 to 1916-10-01 under Europe/London (local mean time until the Act of
 * 1880-08-02, then Dublin Mean Time).
 */
export type TerritoryId = 'ALSACE-MOSELLE' | 'IRELAND'

/**
 * astro-core §4.4 LM-7: the city mean-time line in force at the birth instant, with both readings. Present only when
 * that line is a city mean time of table LM-T1 (e.g. Paris PMT 1891–1911, Moscow MMT 1880–1916, Madras MMT for
 * Asia/Kolkata 1870–1906, Lisbon MT 1884–1912).
 */
export interface MeanTimeReading {
  /** The line's name, e.g. "PMT", "MMT", "Lisbon MT" (an abbreviation from tzdb, not the city's name). */
  abbr: string
  /** The zone's offset at the instant, minutes east of UTC. */
  zoneOffsetMinutes: number
  /** The birthplace's mean time (astro-core §4.4 LM-4), minutes east of UTC. */
  birthplaceLmtMinutes: number
  /** Which reading was applied: the birthplace's mean time, or the zone's (city mean time or legal time). */
  applied: 'birthplaceLmt' | 'zone'
  /** The LM-6 legal time this line is, or null when it is not verified as a legal time. */
  legalId: LegalMeanTimeId | null
}

/**
 * One piece of the clock a birthplace kept (astro-core §4.4 LM-10 "Display of other dates", orchestrator rulings 9, 11,
 * 2026-12-08): from `fromUtcMs` (UTC ms, inclusive; null = from the beginning) until the next segment's `fromUtcMs`, the
 * clock was the IANA zone `zone` (`kind: 'zone'`) or the fixed offset `offsetMinutes`, minutes east of UTC
 * (`kind: 'fixed'`).
 */
export type BirthplaceClockSegment =
  | { readonly fromUtcMs: number | null; readonly kind: 'zone'; readonly zone: string }
  | { readonly fromUtcMs: number | null; readonly kind: 'fixed'; readonly offsetMinutes: number }

/**
 * The segment of `segments` (in time order, the first from null) in force at the UTC instant `utcMs`: the last one whose
 * `fromUtcMs` is null or at or before `utcMs`. Null for an empty list.
 */
export function clockSegmentAt(segments: readonly BirthplaceClockSegment[], utcMs: number): BirthplaceClockSegment | null {
  let at: BirthplaceClockSegment | null = null
  for (const s of segments) {
    if (s.fromUtcMs !== null && s.fromUtcMs > utcMs) break
    at = s
  }
  return at
}

export interface TimeResolution {
  status: TimeStatus
  /** Resolved instant; null when status is not 'ok'. */
  jdUt: JdUt | null
  jdTt: JdTt | null
  utcIso: string | null
  /** Offset actually used, minutes east of UTC; null when unresolved. */
  offsetMinutes: number | null
  offsetSource: OffsetSource | null
  /** ΔT = (jdTt − jdUt) × 86400 s, SE internal model (astro-core §4.1). */
  deltaTSeconds: number | null
  /** All interpretations of the wall time, earlier UTC instant first (astro-core §4.2: offsets sorted descending). */
  candidates: TimeCandidate[]
  /** Present when status = 'nonexistent' (or a gap was resolved by the user's choice). */
  gap: TimeGapInfo | null
  /** IANA zone used (input zone), or null for lmt/fixedOffset modes. */
  zone: string | null
  /** True if the IANA zone was in its LMT era at this instant (astro-core §4.4 LM-5 `isLmtEra`). */
  lmtEra: boolean
  /**
   * tzdata version the applied offset came from: `process.versions.tz` of the runtime that resolved the time
   * (astro-core §4.2), or the pinned version under `ChartInput.pinnedResolution` (§4.7 ZR-4).
   */
  tzdataVersion: string
  /** Which JD conversion was used (`time.jdConversion`). */
  jdConversion: JdConversion
  /**
   * Populated for Indian-subcontinent zones before 1956 when `time.indiaHistoricalWarning` (astro-core §4.5), in the
   * table's order: the clocks whose period and place hold (Port-C rulings C87 and C123), LMT last.
   */
  historicalAlternatives: HistoricalOffsetAlternative[]
  warnings: ChartWarning[]
  /**
   * Zone-rules provenance (astro-core §4.7 ZR-1): present whenever zone rules were consulted (`timeMode` zone, with or
   * without a pin, and ishtakala); absent for fixedOffset and lmt.
   */
  zoneRules?: ZoneRulesProvenance
  /** The city mean-time line in force and both readings (astro-core §4.4 LM-7); present only for such a line. */
  meanTime?: MeanTimeReading
  /** Present when the instant came from `ChartInput.ishtakala` (timeMode `ishtakala`). */
  ishtakala?: IshtakalaResolution
  /**
   * Present when `ChartInput.pinnedResolution` was applied (astro-core §4.7 ZR-4): what today's zone rules give for the
   * same input, so the saved-chart chip can preview a re-resolution. Null fields = unresolved without the pin.
   * `drift`: today's rules do not resolve, or give an offset that differs from the pinned one by more than 1e-9 min.
   */
  unpinned?: { offsetMinutes: number | null; offsetSource: OffsetSource | null; jdUt: JdUt | null; drift: boolean }
  /**
   * astro-core §4.4 LM-10 "Display of other dates" (orchestrator rulings 9, 11 and 13, 2026-12-08): for a chart entered
   * in zone mode (a clock time, an unknown time, an iṣṭakāla whose offset comes from the zone) whose clock over time
   * is not simply its IANA zone (an LMT-era birth; a birth at a birthplace inside an LM-10 territory, on any offset
   * source; ruling 13: a chart that can show an instant in the LMT era, i.e. whose model is the birthplace's own
   * anywhere from the birth minus the daśā look-back bound, dashas §1.4 `MAX_PRE_BIRTH_PERIOD_DAYS`, to 2400-01-01, a
   * span that also holds an unknown time's window and an iṣṭakāla's sunrise), the clock the birthplace kept at every
   * instant on the chart's own clock model (the clock `effectiveOffsetFn` reads under `lmtPolicy`), for showing the
   * chart's other dates: `fixed` where the birthplace kept a clock of its own (its mean time in the LMT era under
   * `birthplaceLongitude`, before a territory's legal time included; the territory's legal clock), `zone` where it kept
   * the chart's IANA zone. The birth keeps the offset its record used: where that is not the model's (a pin, a reading
   * chosen in a gap) a `fixed` segment at it covers the second on either side of the birth's `utcIso`. That segment is
   * no clock the birthplace kept and never makes a chart pass the presence test above, but a chart that passes keeps it
   * even where the rest of the list is the IANA zone (an LMT-era birth pinned off the zone's LMT line and reopened under
   * `zoneLmt`: [zone, the pin's second, zone]). Absent for a chart on a fixed offset or in LMT mode, for an unresolved
   * birth, for a zone chart the presence test leaves out, pinned or not, and where the list, birth segment included,
   * would be the IANA zone alone. Set by `withBirthplaceClock` (src/engine/time/birthplaceClock.ts), which
   * `resolveChartTime` (src/engine/chart.ts) and `unknownTimeAlternatives` (src/engine/unknownTime.ts) call, so a chart,
   * the `resolveTime` IPC channel and the unknown-time alternatives carry the same one, and the daśā calendar zone
   * (dashas §1.2.2, unknown-time UT-6.3) follows it; the renderer only formats with it (`clockSegmentAt`).
   */
  birthplaceClock?: BirthplaceClockSegment[]
}

/** astro-core §4 `core.time.*` (settings unit `time`, src/shared/settings/time.ts). */
export interface TimeSettings {
  /** Default time mode offered for NEW charts; a saved chart carries its own `ChartInput.timeMode`. */
  mode: ClockTimeMode
  /** DEFAULT 'birthplaceLongitude' (astro-core §4.4). */
  lmtPolicy: LmtPolicy
  /** Fixed to 'ask' in the UI; batch/CLI may pass 'earlier' | 'later' (astro-core §4.3). */
  ambiguityResolution: AmbiguityResolution
  /** DEFAULT 'utcToJd' (astro-core §4.1). */
  jdConversion: JdConversion
  /** DEFAULT true (astro-core §4.5). */
  indiaHistoricalWarning: boolean
  /**
   * DEFAULT true: `TIME_HISTORICAL_ZONE` for births before 1970 (WET: 1996-03-31, EET: 1980-09-28) in the backzone names
   * of astro-core §4.7 ZR-2 (info, or a warning when it offers a backzone legal time or standard offset; for an
   * iṣṭakāla always info, with the birth's reading on that clock, §4.1.1 IK-8).
   */
  historicalZoneWarning: boolean
  /** DEFAULT 'mean24min' (plan E4 item 6); independent of `jaimini.specialLagna.ghatiUnit`. */
  ishtakalaGhatiUnit: IshtakalaGhatiUnit
  /** DEFAULT 'localNoon' (D14). */
  unknownAnchor: UnknownTimeAnchor
}

/** Settings unit `time`: its fragment of CalcSettings. */
export interface TimeSettingsUnit {
  core: { time: TimeSettings }
}

/** Warning codes owned by the time unit (astro-core §4). */
export type TimeWarningCode =
  | 'TIME_AMBIGUOUS' //                   overlap; the user chose (or must choose) an offset (astro-core §4.3)
  | 'TIME_NONEXISTENT' //                 gap; the user chose (or must choose) an offset (astro-core §4.3)
  | 'TIME_LMT_BIRTHPLACE' //              info: "Local Mean Time of birthplace used" (astro-core §4.4 LM-8 item 1)
  | 'TIME_LMT_ZONE' //                    info: the zone's LMT line or city mean time kept (time.lmtPolicy = zoneLmt; LM-8 item 2)
  | 'TIME_LEGAL_MEAN_TIME' //             info: a verified legal mean time applied (Paris PMT, Dublin DMT; astro-core §4.4 LM-8 item 3)
  | 'TIME_INDIA_HISTORICAL' //            Indian civil-time history beyond IANA (astro-core §4.5)
  | 'TIME_FIXED_OFFSET' //                user-supplied offset
  | 'TIME_JULDAY_LEGACY' //               time.jdConversion = julday
  | 'TIME_HISTORICAL_ZONE' //             pre-1970 (WET, EET: later) birth in a backzone name; the runtime gives it another zone's history (astro-core §4.7 ZR-2;
  //                                      info, or a warning when it offers a backzone legal time or standard offset; iṣṭakāla: info, IK-8)
  | 'TIME_ZONE_MEAN_TIME_ALTERNATIVE' //  warning: a city mean time not verified as legal; the other reading offered (astro-core §4.4 LM-8 item 4)
  | 'TIME_ETC_GMT_SIGN' //                info: Etc/GMT±N zones have the inverted POSIX sign (astro-core §4.7 ZR-3)
  | 'TIME_LEGACY_ZONE_ID' //              warning: a legacy three-letter id (IST, BST, NST, …) read as one zone by ICU (astro-core §4.7 ZR-6;
  //                                      clock and iṣṭakāla inputs, §4.1.1 IK-8)
  | 'TIME_TERRITORY_LEGAL_TIME' //        the birthplace's territory kept another legal time than its zone (astro-core §4.4 LM-10; info when that
  //                                      legal time was applied, owner ruling 3, with the zone's reading offered; iṣṭakāla: info, IK-8)
  | 'TIME_ISHTAKALA_RESOLVED' //          info: the instant came from an ishtakala input; names the sunrise used
