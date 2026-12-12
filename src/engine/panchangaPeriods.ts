/**
 * Day divisions and day periods of the day pañcāṅga (spec docs/spec/panchanga.md §15–§16; plan E6b, PF E6 items 5–6).
 * W1 owner E6b.
 *
 * Everything on the day record that hangs on sunrise, sunset or the day's element lists is computed here, once:
 * - the day events and the per-item availability of §15.0 (DAY, NIGHT, PREV_NIGHT; `unavailable`, SUNRISE_POLAR),
 *   consuming E5's `vedicDayAt` and canonical window sunrises (astro-core §6.4), the only polar predicate;
 * - the day window W (§15.0.3) and the calendar-basis element lists over W (via `elementsInWindow`, §9.2);
 * - kalams, muhūrtas, Abhijit, horās, choghaḍiyā (§15.1–§15.5) with the following horā/choghaḍiyā;
 * - durmuhūrta, Niśītha, Brāhma muhūrta, varjyam, amṛta kāla, Bhadrā (§15.6–§15.10);
 * - moonrise and moonset over W (§15.11), consuming E5's `moonEventsBetween` (astro-core §6.5) with a fixed definition;
 * - the record's clock and E5's `civilDaySunrise` flag (§15.0.5, astro-core §6.4.1 "two frames"): a sunrise on the
 *   previous civil date, and a date without a sunrise of its own although the Sun rises on it;
 * - tārā and candra bala against a natal Moon (§15.12), reusing jaimini's `taraOf`;
 * - the §9.3 udaya / kṣaya / vṛddhi tags and pada ends over W (§15.0.3, §15.13);
 * - the Today-panel data (§15.13) and the Hindu day containing an instant (§15.14).
 *
 * `dayPanchanga` (panchanga.ts, E6a) still calls the two C2 seams `panchangaPeriods` / `dayMoonEvents` on ordinary
 * days; `dayPanchangaFull` (a civil date) and `vedicDayPanchanga` (an instant) are the full records, built as
 * `applyDayDivisions(dayPanchanga(…), dayDivisions(…), settings)`. On an ordinary day E6a's record is kept and the §15
 * fields are overlaid; on every other day (polar, partly polar, and the two §15.14 edges whose sunrise is not the
 * date's) `dayRecordFromDivisions` assembles each field that hangs on W or sr0 from the divisions (§15.0.2, §16.2).
 *
 * Arithmetic follows §15.0.4 exactly: integer multiplier first, then the division, then the addition, so that every
 * span boundary is bit-identical to the Python oracle and consecutive spans share their boundary bit for bit.
 */
import type {
  CalcSettings,
  ChartWarning,
  ChoghadiyaQuality,
  ChoghadiyaSpan,
  CivilDaySunrise,
  DayElementSpan,
  DayPanchanga,
  ElementSpan,
  GeoPosition,
  HoraSpan,
  JdUt,
  KaranaName,
  MasaInfo,
  NakshatraWindow,
  NatalDayBala,
  PanchangaPeriods,
  Place,
  PlanetId,
  SevenPlanetId,
  SignIndex,
  TaraInfo,
  TimeSpan,
  WeekdayIndex,
  YearInfo,
} from '@shared/types'
import { VARA_LORDS, VIMSHOTTARI_ORDER } from '@shared/constants'
import { dateLineShift, gregorianToJd, mod, placeGeo } from './math'
import { canonicalSunrise, moonEventsBetween, sunriseOnCivilDate, sunriseWindowOf } from './ephemeris'
import { civilDaySunrise, vedicDayAt } from './vedicDay'
import {
  amantaMonth,
  angleCrossingAfter,
  ayanaAt,
  calendarSettings,
  chartGeoSettings,
  dayPanchanga,
  elementEnd,
  elementIndexFromAngle,
  elementsInWindow,
  karanaName,
  pakshaOfTithi,
  parseCivilDate,
  purnimantaMonth,
  rituAt,
  sunMoonAt,
  yearInfoAt,
  type AmantaMonth,
} from './panchanga'
import { taraOf } from './jaimini'
import { effectiveOffsetFn, ianaZone, resolveOffsets, TimeError, utcMsToJd, type OffsetFn } from './time'
import { civilDateOfJdn, utcMsOfJdUt } from './time/civil'
import { gapInfo } from './time/zone'

// ---------------------------------------------------------------------------------------------------
// Output types (spec panchanga §16.1 ★ fields). Each extends the shared contract type it refines, so a value is
// assignable to today's `DayPanchanga` fields; Request R2 folds them into src/shared/types/panchanga.ts.
// ---------------------------------------------------------------------------------------------------

/** §15.0.1 day events: sr0, ss0, sr1, srP, ssP (null = NONE). */
export interface DayEvents {
  sunrise: JdUt | null
  sunset: JdUt | null
  nextSunrise: JdUt | null
  previousSunrise: JdUt | null
  previousSunset: JdUt | null
}

/** §15.0.2 availability predicates. */
export interface DayAvailability {
  /** DAY: sunrise and sunset exist (vedicDayAt(sr0).flags.dayParts). */
  day: boolean
  /** NIGHT: DAY and the night up to the next sunrise exists (vedicDayAt(sr0).flags.night). */
  night: boolean
  /** PREV_NIGHT: the night that ends at sr0 exists (the previous Vedic day, n − 1, has a sunset). */
  previousNight: boolean
}

/** §15.0.2 keys of `flags.unavailable`, in table order. */
export const DAY_UNAVAILABLE_KEYS = [
  'vara',
  'rahuKalam',
  'yamaganda',
  'gulikaKalam',
  'abhijit',
  'dayMuhurtas',
  'nightMuhurtas',
  'dayHoras',
  'nightHoras',
  'dayChoghadiya',
  'nightChoghadiya',
  'durmuhurta',
  'nishita',
  'brahmaMuhurta',
  'dinamana',
  'ratrimana',
  'horaFollowing',
  'choghadiyaFollowing',
  'udaya',
  'kshayaVriddhi',
] as const
export type DayUnavailableKey = (typeof DAY_UNAVAILABLE_KEYS)[number]

/** §15.0.2 `SUNRISE_POLAR` data.missing members, in order. */
export type DayMissingEvent = 'sunrise' | 'sunset' | 'nextSunrise' | 'previousSunrise' | 'previousSunset'

/** §15.6 one durmuhūrta span: the muhūrta number is 1-based, as in the texts. */
export interface DurmuhurtaSpan extends TimeSpan {
  part: 'day' | 'night'
  muhurta: number
}

/** §15.9 a varjyam / amṛta-kāla window with its 0-based ghaṭī offset. */
export interface GhatiWindow extends NakshatraWindow {
  ghati: number
}

/** §16.1 `periods`. */
export interface DayPeriods extends PanchangaPeriods {
  durmuhurta: DurmuhurtaSpan[]
  varjyam: GhatiWindow[]
  amritaKala: GhatiWindow[]
  /** §15.10 Viṣṭi karaṇa clipped to W. */
  bhadra: TimeSpan[]
}

/** §15.11 every moonrise and moonset in W, and the first of each (null = "No Moonrise" / "No Moonset"). */
export interface DayMoonEvents {
  rises: JdUt[]
  sets: JdUt[]
  moonrise: JdUt | null
  moonset: JdUt | null
}

/** §15.5 quality column (DESIGN: Amṛta, Śubha, Lābha favour; Cala neutral; Roga, Kāla, Udvega avoid). */
export type { ChoghadiyaQuality }

/** A choghaḍiyā span with its quality, which the engine always sets (`ChoghadiyaSpan.quality`, §15.5). */
export interface ChoghadiyaSlot extends ChoghadiyaSpan {
  quality: ChoghadiyaQuality
}

/** §15.4 the first horā of the next Hindu day. */
export interface HoraFollowing {
  lord: SevenPlanetId
  start: JdUt
}

/** §15.5 the first day choghaḍiyā of the next Hindu day. */
export interface ChoghadiyaFollowing {
  lord: SevenPlanetId
  name: ChoghadiyaSpan['name']
  quality: ChoghadiyaQuality
  start: JdUt
}

/** §15.13 the two elements after the last entry of each day list (calendar basis). */
export interface FollowingElements {
  tithi: (ElementSpan & { paksha: 'shukla' | 'krishna'; numberInPaksha: number })[]
  nakshatra: (ElementSpan & { lord: PlanetId })[]
  yoga: ElementSpan[]
  karana: (ElementSpan & { name: KaranaName; bhadra: boolean })[]
}

/** §15.12 the natal Moon the bala is counted from (chart basis, as the chart shows it). */
export interface NatalMoon {
  /** Janma nakshatra 0..26. */
  nakshatra: number
  /** Natal Moon sign 0..11. */
  sign: SignIndex
}

export interface DayTaraSpan extends TimeSpan {
  nakshatra: number
  tara: TaraInfo
  favourable: boolean
}

export interface DayChandraSpan extends TimeSpan {
  sign: SignIndex
  houseFromNatalMoon: number
  favourable: boolean
  ashtama: boolean
}

/** §16.1 `natal`. */
export interface DayNatalBala extends NatalDayBala {
  tara: DayTaraSpan[]
  chandra: DayChandraSpan[]
}

/** §15.0.3 / §15.13 calendar-basis element occurrences touching W (§9.2), undecorated. */
export interface DayElementLists {
  tithi: ElementSpan[]
  nakshatra: ElementSpan[]
  yoga: ElementSpan[]
  karana: ElementSpan[]
  moonRashi: ElementSpan[]
}

/**
 * §9.3 under the §15.0.2 availability: the udaya elements (iff the sunrise exists: the first entry of each list over
 * W), vriddhi (list[0].end > sr1) and kshaya (start > sr0 ∧ end ≤ sr1) of tithi, nakshatra and yoga, both false
 * unless sr0 and sr1 exist. Karana entries carry kshaya = false (§15.13).
 */
export interface DayElementStatus {
  udaya: { tithi: number; nakshatra: number; yoga: number } | null
  vriddhi: { tithi: boolean; nakshatra: boolean; yoga: boolean }
  /** Per entry of `lists.tithi`, `.nakshatra`, `.yoga`, in list order. */
  kshaya: { tithi: boolean[]; nakshatra: boolean[]; yoga: boolean[] }
}

/** Everything §15 computes for one civil day (or one Hindu day, §15.14). */
export interface DayDivisions {
  date: string
  /** §15.0.5 the date on the record's clock: the UT instants of its starting and ending midnight. */
  clock: TimeSpan
  /** §15.0.5 E5's `civilDaySunrise(date, clock)`: a sunrise on another civil date, or a sunrise that is not the date's own. */
  sunriseClock: CivilDaySunrise
  events: DayEvents
  availability: DayAvailability
  /** §15.0.3 W. */
  window: TimeSpan
  lists: DayElementLists
  /** §9.3 udaya / vriddhi / kshaya of the lists (§15.0.2: `udaya`, `kshayaVriddhi`). */
  status: DayElementStatus
  /** §15.13 the 4 pada ends of each entry of `lists.nakshatra` (the 4th is the entry's end). */
  padaEnds: JdUt[][]
  vara: { index: WeekdayIndex; lord: SevenPlanetId } | null
  /** §15.13 D and N in days; null when unavailable. */
  dinamana: number | null
  ratrimana: number | null
  rahuKalam: TimeSpan | null
  yamaganda: TimeSpan | null
  gulikaKalam: TimeSpan | null
  abhijit: TimeSpan | null
  muhurtas: { day: TimeSpan[]; night: TimeSpan[] } | null
  horas: HoraSpan[]
  horaFollowing: HoraFollowing | null
  choghadiya: { day: ChoghadiyaSlot[]; night: ChoghadiyaSlot[] } | null
  choghadiyaFollowing: ChoghadiyaFollowing | null
  periods: DayPeriods
  moonEvents: DayMoonEvents
  following: FollowingElements
  /** Absent when no natal Moon was given, null when it was given as null (§16.1). */
  natal?: DayNatalBala | null
  unavailable: DayUnavailableKey[]
  missing: DayMissingEvent[]
  polarUndefined: boolean
  /** SUNRISE_POLAR (§16.3) or null. */
  warning: ChartWarning | null
}

/** The day record with every ★ field of §16.1 (Request R2: this becomes `DayPanchanga`). */
export type DayPanchangaFull = Omit<DayPanchanga, 'karana' | 'moonRashi' | 'choghadiya' | 'periods' | 'moonEvents' | 'natal' | 'flags'> & {
  clock: TimeSpan
  sunriseClock: CivilDaySunrise
  window: TimeSpan
  dinamana: number | null
  ratrimana: number | null
  karana: (DayElementSpan & { name: KaranaName; bhadra: boolean })[]
  moonRashi: { index: SignIndex; start: JdUt; end: JdUt }[]
  horaFollowing: HoraFollowing | null
  choghadiya: { day: ChoghadiyaSlot[]; night: ChoghadiyaSlot[] } | null
  choghadiyaFollowing: ChoghadiyaFollowing | null
  periods: DayPeriods
  moonEvents: DayMoonEvents
  following: FollowingElements
  natal?: DayNatalBala | null
  flags: { nearBoundary: string[]; polarUndefined: boolean; unavailable: DayUnavailableKey[] }
}

// ---------------------------------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------------------------------

/** §15.1 (1-based eighth of the day), index = vara (0 = Sunday). */
const RAHU_PART = [8, 2, 7, 5, 6, 4, 3] as const
const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6] as const
const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1] as const

/** §15.4 CHALDEAN (SS 12.31, 12.79): descending order of the planetary hours. */
const CHALDEAN: readonly SevenPlanetId[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo']

/**
 * §15.5 name and quality by lord: the engine's one choghaḍiyā table. The day record of `dayPanchanga` (panchanga.ts)
 * and the day divisions here both build their spans with `choghadiyaSlot`. Quality labels as DRIK-CH2 prints them
 * (Best, Good, Gain favourable; Neutral; Evil, Loss, Bad unfavourable).
 */
export const CHOGHADIYA: Readonly<Record<SevenPlanetId, { name: ChoghadiyaSpan['name']; quality: ChoghadiyaQuality }>> = {
  Su: { name: 'Udveg', quality: 'unfavourable' },
  Mo: { name: 'Amrit', quality: 'favourable' },
  Ma: { name: 'Rog', quality: 'unfavourable' },
  Me: { name: 'Labh', quality: 'favourable' },
  Ju: { name: 'Shubh', quality: 'favourable' },
  Ve: { name: 'Chal', quality: 'neutral' },
  Sa: { name: 'Kaal', quality: 'unfavourable' },
}

/** §15.6 durmuhūrta spans per vara (0 = Sunday), in time order: [part, 1-based muhūrta]. */
export const DURMUHURTA_TABLE: readonly (readonly (readonly ['day' | 'night', number])[])[] = [
  [['day', 14]],
  [
    ['day', 9],
    ['day', 12],
  ],
  [
    ['day', 4],
    ['night', 7],
  ],
  [['day', 8]],
  [
    ['day', 6],
    ['day', 12],
  ],
  [
    ['day', 4],
    ['day', 9],
  ],
  [
    ['day', 1],
    ['day', 2],
  ],
]

/** §15.9 varjyam ghaṭī offsets (0-based) per nakshatra 0..26; Mūla has two windows. */
export const VARJYAM_GHATI: readonly (readonly number[])[] = [
  [50], [24], [30], [40], [14], [21], [30], [20], [32], [30], [20], [18], [21], [20],
  [14], [14], [10], [14], [20, 56], [24], [20], [10], [10], [18], [16], [24], [30],
]

/** §15.9 amṛta-kāla ghaṭī offsets (0-based) per nakshatra 0..26. */
export const AMRITA_GHATI: readonly (readonly number[])[] = [
  [42], [48], [54], [52], [38], [35], [54], [44], [56], [54], [44], [42], [45], [44],
  [38], [38], [34], [38], [44], [48], [44], [34], [34], [42], [40], [48], [54],
]

/** §15.9 each window lasts 4 ghaṭīs. */
const WINDOW_GHATIS = 4

/** §15.12 favourable tārās and candra houses. */
const FAVOURABLE_TARAS: ReadonlySet<number> = new Set([2, 4, 6, 8, 9])
const FAVOURABLE_CHANDRA_HOUSES: ReadonlySet<number> = new Set([1, 3, 6, 7, 10, 11])

// ---------------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------------

function at<T>(arr: readonly T[], i: number, what: string): T {
  const v = arr[i]
  if (v === undefined) throw new RangeError(`panchangaPeriods: ${what} index ${i} out of range`)
  return v
}

function weekdayLord(vara: number): SevenPlanetId {
  return at(VARA_LORDS, mod(vara, 7), 'weekday')
}

/** §15.10: karana k is the movable Viṣṭi (Bhadrā) iff 1 ≤ k ≤ 56 and k mod 7 = 0. */
export function isBhadra(karanaIndex: number): boolean {
  return karanaIndex >= 1 && karanaIndex <= 56 && karanaIndex % 7 === 0
}

/** §15.5 the choghaḍiyā span of `lord` over [start, end), with its name and quality from `CHOGHADIYA`. */
export function choghadiyaSlot(lord: SevenPlanetId, start: JdUt, end: JdUt): ChoghadiyaSlot {
  const c = CHOGHADIYA[lord]
  return { lord, name: c.name, quality: c.quality, start, end }
}

/** §15.2 day muhūrta k (1-based) of [sr0, sr0 + D). */
function dayMuh(sr0: JdUt, D: number, k: number): TimeSpan {
  return { start: sr0 + ((k - 1) * D) / 15, end: sr0 + (k * D) / 15 }
}

/** §15.2 night muhūrta k (1-based) of [ss0, ss0 + N). */
function nightMuh(ss0: JdUt, N: number, k: number): TimeSpan {
  return { start: ss0 + ((k - 1) * N) / 15, end: ss0 + (k * N) / 15 }
}

/** §15.1 part p (1-based) of the 8-part day. */
function eighth(sr0: JdUt, D: number, p: number): TimeSpan {
  return { start: sr0 + ((p - 1) * D) / 8, end: sr0 + (p * D) / 8 }
}

/** "a", "a and b", "a, b and c". */
function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${at(items, items.length - 1, 'list')}`
}

// ---------------------------------------------------------------------------------------------------
// §15.0 Day events, availability, window
// ---------------------------------------------------------------------------------------------------

/**
 * §15.0.1: the day events from E5 (astro-core §6.4). sr0 is the civil date's sunrise (`sunriseOnCivilDate`); ss0 and
 * sr1 are those of the Vedic day sr0 starts (`vedicDayAt(sr0)`, G4: its sunrise is sr0). The previous Vedic day is day
 * n − 1, n = w(sr0): srP = R(n − 1) and ssP = `vedicDayAt(srP).sunset` (its next sunrise is R(n) = sr0). No ε appears.
 */
export function dayEvents(sr0: JdUt | null, geo: GeoPosition, settings: CalcSettings): { events: DayEvents; availability: DayAvailability; vara: DayDivisions['vara'] } {
  if (sr0 === null) {
    return {
      events: { sunrise: null, sunset: null, nextSunrise: null, previousSunrise: null, previousSunset: null },
      availability: { day: false, night: false, previousNight: false },
      vara: null,
    }
  }
  const v = vedicDayAt(sr0, geo, settings)
  if (v.sunrise !== sr0) {
    throw new Error(`panchangaPeriods: vedicDayAt(sr0).sunrise ${String(v.sunrise)} != sr0 ${sr0} (astro-core §6.4.3 G4)`)
  }
  const ss0 = v.sunset
  const sr1 = v.nextSunrise
  const srP = canonicalSunrise(sunriseWindowOf(sr0, geo.lon) - 1, geo, settings)
  let ssP: JdUt | null = null
  if (srP !== null) {
    const vp = vedicDayAt(srP, geo, settings)
    if (vp.sunrise !== srP || vp.nextSunrise !== sr0) {
      throw new Error(`panchangaPeriods: the Vedic day of R(n − 1) = ${srP} does not end at sr0 = ${sr0} (astro-core §6.4.2)`)
    }
    ssP = vp.sunset
  }
  // §15.0.2: DAY = flags.dayParts, NIGHT = flags.night (the order checks are guards: E5 guarantees sr0 < ss0 < end).
  const day = v.flags.dayParts && ss0 !== null && sr0 < ss0
  const night = day && v.flags.night && ss0 !== null && sr1 !== null && ss0 < sr1
  const previousNight = srP !== null && ssP !== null && srP < ssP && ssP < sr0
  return {
    events: { sunrise: sr0, sunset: ss0, nextSunrise: sr1, previousSunrise: srP, previousSunset: ssP },
    availability: { day, night, previousNight },
    vara: v.vara,
  }
}

/**
 * §15.0.3 W: [sr0, sr1) when both exist; [sr0, sr0 + 1) without a next sunrise; [jd0, jd0 + 1) without a sunrise,
 * jd0 = the local mean midnight that starts the civil date (astro-core §6.2 change 10).
 */
export function dayWindow(sr0: JdUt | null, sr1: JdUt | null, jd0: JdUt): TimeSpan {
  if (sr0 === null) return { start: jd0, end: jd0 + 1 }
  return { start: sr0, end: sr1 ?? sr0 + 1 }
}

/** jd0 of a civil date: julday(Y, M, D, 0) − k − λ/360 (astro-core §6.2 change 10). */
export function localMeanMidnight(date: string, geo: GeoPosition): JdUt {
  const { year, month, day } = parseCivilDate(date)
  return gregorianToJd(year, month, day) - (geo.dateLineShift ?? 0) - geo.lon / 360
}

/**
 * §15.0.5 the first UTC instant (ms) at which a zone clock reads civil date (y, m, d): local midnight, the earlier
 * reading when midnight occurs twice, the instant of the jump when midnight lies in a gap.
 */
function clockMidnightMs(f: OffsetFn, y: number, m: number, d: number): number {
  const wall = Date.UTC(y, m - 1, d)
  const earliest = resolveOffsets(f, wall)[0] // sorted descending: the earlier UTC reading first
  if (earliest !== undefined) return wall - earliest * 60_000
  const gap = gapInfo(f, wall)
  if (gap === null) throw new Error(`panchangaPeriods: no offset and no gap at ${y}-${m}-${d} 00:00 (astro-core §4.3)`)
  return Date.parse(gap.transitionUtcIso)
}

/**
 * §15.0.5 the date on the record's clock, [c0, c1): with `fixedOffsetMinutes` o, c0 = julday(Y, M, D, 0h) − o/1440 and
 * c1 = c0 + 1; otherwise the first instants at which the place's zone clock (effective offset under
 * `time.lmtPolicy`, astro-core §4.4) reads the date and the next date, so a day with a clock change lasts 23 or 25 h.
 * A date the zone clock skips (c1 ≤ c0, e.g. Pacific/Apia 2011-12-30) has no clock day and no record: TimeError
 * INVALID_INPUT.
 */
export function clockDay(date: string, place: Place, settings: CalcSettings, fixedOffsetMinutes?: number): TimeSpan {
  const { year, month, day } = parseCivilDate(date)
  if (fixedOffsetMinutes !== undefined) {
    const c0 = gregorianToJd(year, month, day) - fixedOffsetMinutes / 1440
    return { start: c0, end: c0 + 1 }
  }
  const f = effectiveOffsetFn(ianaZone(place.tz), place.lon, settings.core.time.lmtPolicy, place.lat)
  const conversion = settings.core.time.jdConversion
  const c0 = clockMidnightMs(f, year, month, day)
  const c1 = clockMidnightMs(f, year, month, day + 1) // Date.UTC carries day + 1 over
  if (!(c1 > c0)) {
    throw new TimeError('INVALID_INPUT', `The date ${date} does not exist on the ${place.tz} clock (the clock skipped it), so it has no day record.`)
  }
  return { start: utcMsToJd(c0, conversion).jdUt, end: utcMsToJd(c1, conversion).jdUt }
}

/** §15.0.3 the calendar-basis element lists over W (§9.2 dayElements via `elementsInWindow`). */
export function dayElementLists(w: TimeSpan, settings: CalcSettings): DayElementLists {
  const C = calendarSettings(settings)
  return {
    tithi: elementsInWindow('tithi', w.start, w.end, C),
    nakshatra: elementsInWindow('nakshatra', w.start, w.end, C),
    yoga: elementsInWindow('yoga', w.start, w.end, C),
    karana: elementsInWindow('karana', w.start, w.end, C),
    moonRashi: elementsInWindow('moonRashi', w.start, w.end, C),
  }
}

/**
 * §15.13 / §16.1 `padaEnds[4]` of a nakshatra entry: pada p (1..3) ends at transitionAfter(λM, (4·idx + p)·10/3,
 * e.start) (§9.1; pada boundaries at multiples of 10/3°, §2.2); the 4th ends with the entry. Calendar basis.
 */
export function nakshatraPadaEnds(e: ElementSpan, settings: CalcSettings): JdUt[] {
  const C = calendarSettings(settings)
  const out: JdUt[] = []
  for (let p = 1; p <= 3; p++) out.push(angleCrossingAfter('pada', ((e.index * 4 + p) * 10) / 3, e.start, C))
  out.push(e.end)
  return out
}

/** §15.13 the current pada (1..4) of a nakshatra entry at t: [p == 1 ? e.start : padaEnds[p − 2], padaEnds[p − 1]) ∋ t. */
export function currentPada(e: TimeSpan, padaEnds: readonly JdUt[], t: JdUt): number | null {
  if (!(e.start <= t && t < e.end)) return null
  const p = padaEnds.findIndex((end) => t < end) + 1
  return p >= 1 && p <= 4 ? p : null
}

/** §9.3 under §15.0.2 (see `DayElementStatus`). */
export function dayElementStatus(lists: Pick<DayElementLists, 'tithi' | 'nakshatra' | 'yoga'>, sr0: JdUt | null, sr1: JdUt | null): DayElementStatus {
  const first = (el: 'tithi' | 'nakshatra' | 'yoga'): ElementSpan => at(lists[el], 0, `${el} list`)
  const vriddhi = (el: 'tithi' | 'nakshatra' | 'yoga'): boolean => sr0 !== null && sr1 !== null && first(el).end > sr1
  const kshaya = (el: 'tithi' | 'nakshatra' | 'yoga'): boolean[] =>
    lists[el].map((e) => sr0 !== null && sr1 !== null && e.start > sr0 && e.end <= sr1)
  return {
    udaya: sr0 === null ? null : { tithi: first('tithi').index, nakshatra: first('nakshatra').index, yoga: first('yoga').index },
    vriddhi: { tithi: vriddhi('tithi'), nakshatra: vriddhi('nakshatra'), yoga: vriddhi('yoga') },
    kshaya: { tithi: kshaya('tithi'), nakshatra: kshaya('nakshatra'), yoga: kshaya('yoga') },
  }
}

// ---------------------------------------------------------------------------------------------------
// §15.1–§15.5 kalams, muhūrtas, Abhijit, horās, choghaḍiyā
// ---------------------------------------------------------------------------------------------------

/** §15.1 Rāhu kāla, Yamagaṇḍa, Gulika kāla of a day [sr0, sr0 + D). */
export function kalamSpans(vara: number, sr0: JdUt, D: number): { rahuKalam: TimeSpan; yamaganda: TimeSpan; gulikaKalam: TimeSpan } {
  const v = mod(vara, 7)
  return {
    rahuKalam: eighth(sr0, D, at(RAHU_PART, v, 'Rahu part')),
    yamaganda: eighth(sr0, D, at(YAMAGANDA_PART, v, 'Yamaganda part')),
    gulikaKalam: eighth(sr0, D, at(GULIKA_PART, v, 'Gulika part')),
  }
}

/** §15.4 the 24 horā lords of a vara: CHALDEAN[(k0 + i) mod 7], k0 = position of the vara lord. */
function horaLord(vara: number, i: number): SevenPlanetId {
  const k0 = CHALDEAN.indexOf(weekdayLord(vara))
  return at(CHALDEAN, (k0 + i) % 7, 'hora lord')
}

// ---------------------------------------------------------------------------------------------------
// §15.9 varjyam / amṛta kāla, §15.10 Bhadrā
// ---------------------------------------------------------------------------------------------------

/**
 * §15.9 for every nakshatra entry e (true start and end): L = e.end − e.start, window [e.start + g·L/60,
 * e.start + (g + 4)·L/60) for each offset g of the table, kept iff W.start ≤ start < W.end (unclipped). Ordered by
 * start (entries are contiguous and in time order; offsets ascend).
 */
export function ghatiWindows(nakshatra: readonly ElementSpan[], table: readonly (readonly number[])[], w: TimeSpan): GhatiWindow[] {
  const out: GhatiWindow[] = []
  for (const e of nakshatra) {
    const L = e.end - e.start
    for (const g of at(table, e.index, 'nakshatra')) {
      const start = e.start + (g * L) / 60
      const end = e.start + ((g + WINDOW_GHATIS) * L) / 60
      if (w.start <= start && start < w.end) out.push({ nakshatra: e.index, ghati: g, start, end })
    }
  }
  return out
}

/** §15.10 each Viṣṭi karaṇa of the list clipped to W, when the clip is non-empty. */
export function bhadraSpans(karana: readonly ElementSpan[], w: TimeSpan): TimeSpan[] {
  const out: TimeSpan[] = []
  for (const e of karana) {
    if (!isBhadra(e.index)) continue
    const start = Math.max(e.start, w.start)
    const end = Math.min(e.end, w.end)
    if (start < end) out.push({ start, end })
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// §15.11 moonrise and moonset
// ---------------------------------------------------------------------------------------------------

/**
 * §15.11 the fixed Moon definition: topocentric centre of the disc, no refraction, with the Moon's latitude, geopos
 * altitude 0, whatever `core.sunrise.*` says. In astro-core §6.5 terms that is the `hinduGeometric` family
 * (`SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION`) with `useElevation = false`.
 */
export function moonEventSettings(settings: CalcSettings): CalcSettings {
  const sr = settings.core.sunrise
  if (sr.definition === 'hinduGeometric' && !sr.useElevation) return settings
  return { ...settings, core: { ...settings.core, sunrise: { ...sr, definition: 'hinduGeometric', useElevation: false } } }
}

/**
 * §15.11 record.moonEvents: the canonical Moon events of astro-core §6.5 (`moonEventsBetween`, query-independent) in
 * [W.start, W.end) under the fixed definition, split by kind; `moonrise` / `moonset` are the first of each.
 */
export function dayMoonEventsIn(w: TimeSpan, geo: GeoPosition, settings: CalcSettings): DayMoonEvents {
  const events = moonEventsBetween(w.start, w.end, geo, moonEventSettings(settings))
  const rises = events.filter((e) => e.kind === 'rise').map((e) => e.jdUt)
  const sets = events.filter((e) => e.kind === 'set').map((e) => e.jdUt)
  return { rises, sets, moonrise: rises[0] ?? null, moonset: sets[0] ?? null }
}

// ---------------------------------------------------------------------------------------------------
// §15.12 tārā and candra bala
// ---------------------------------------------------------------------------------------------------

/**
 * §15.12 the natal bala of the day: the transit Moon's nakshatra and sign spans over W on the CHART basis
 * (chartGeo), each clipped to W, against the natal Moon.
 */
export function natalDayBala(natal: NatalMoon, w: TimeSpan, settings: CalcSettings): DayNatalBala {
  if (!Number.isInteger(natal.nakshatra) || natal.nakshatra < 0 || natal.nakshatra > 26) {
    throw new RangeError(`natal nakshatra ${natal.nakshatra} not in 0..26`)
  }
  if (!Number.isInteger(natal.sign) || natal.sign < 0 || natal.sign > 11) throw new RangeError(`natal Moon sign ${natal.sign} not in 0..11`)
  const G = chartGeoSettings(settings)
  const tara = elementsInWindow('nakshatra', w.start, w.end, G).map((e): DayTaraSpan => {
    const t = taraOf(natal.nakshatra, e.index)
    return { start: Math.max(e.start, w.start), end: Math.min(e.end, w.end), nakshatra: e.index, tara: t, favourable: FAVOURABLE_TARAS.has(t.tara) }
  })
  const chandra = elementsInWindow('moonRashi', w.start, w.end, G).map((m): DayChandraSpan => {
    const h = mod(m.index - natal.sign, 12) + 1
    return {
      start: Math.max(m.start, w.start),
      end: Math.min(m.end, w.end),
      sign: m.index,
      houseFromNatalMoon: h,
      favourable: FAVOURABLE_CHANDRA_HOUSES.has(h),
      ashtama: h === 8,
    }
  })
  return { tara, chandra }
}

// ---------------------------------------------------------------------------------------------------
// §15.13 following elements
// ---------------------------------------------------------------------------------------------------

type ListElement = 'tithi' | 'nakshatra' | 'yoga' | 'karana'
const ELEMENT_COUNT: Readonly<Record<ListElement, number>> = { tithi: 30, nakshatra: 27, yoga: 27, karana: 60 }

/** §15.13 the two elements after `last`: index + 1, start = previous end, end = its transition (§9.1). */
function nextTwo(el: ListElement, list: readonly ElementSpan[], C: CalcSettings): ElementSpan[] {
  let prev = at(list, list.length - 1, `${el} list`)
  const out: ElementSpan[] = []
  for (let i = 0; i < 2; i++) {
    const index = (prev.index + 1) % ELEMENT_COUNT[el]
    const next = { index, start: prev.end, end: elementEnd(el, index, prev.end, C) }
    out.push(next)
    prev = next
  }
  return out
}

/** §15.13 `following` from the day's calendar-basis lists. */
export function followingElements(lists: Pick<DayElementLists, ListElement>, settings: CalcSettings): FollowingElements {
  const C = calendarSettings(settings)
  const fixedOrder = settings.panchanga.karana.fixedOrder
  return {
    tithi: nextTwo('tithi', lists.tithi, C).map((e) => ({ ...e, ...pakshaOfTithi(e.index) })),
    nakshatra: nextTwo('nakshatra', lists.nakshatra, C).map((e) => ({ ...e, lord: at(VIMSHOTTARI_ORDER, e.index % 9, 'nakshatra lord') })),
    yoga: nextTwo('yoga', lists.yoga, C),
    karana: nextTwo('karana', lists.karana, C).map((e) => ({ ...e, name: karanaName(e.index, fixedOrder), bhadra: isBhadra(e.index) })),
  }
}

// ---------------------------------------------------------------------------------------------------
// §15.0.2 SUNRISE_POLAR
// ---------------------------------------------------------------------------------------------------

/**
 * §15.0.2 the item names of the SUNRISE_POLAR message, in the IAST of the display labels (DESIGN Today panel and the
 * Pañcāṅga view: Rāhu kāla, Yamagaṇḍa, Gulika kāla, Choghaḍiyā, Durmuhūrta, Niśītha, Brāhma muhūrta). No name contains
 * "and", so the joined list reads unambiguously.
 */
const UNAVAILABLE_TEXT: Readonly<Record<DayUnavailableKey, string>> = {
  vara: 'the vāra',
  rahuKalam: 'Rāhu kāla',
  yamaganda: 'Yamagaṇḍa',
  gulikaKalam: 'Gulika kāla',
  abhijit: 'Abhijit',
  dayMuhurtas: 'the day muhūrtas',
  nightMuhurtas: 'the night muhūrtas',
  dayHoras: 'the day horās',
  nightHoras: 'the night horās',
  dayChoghadiya: 'the day Choghaḍiyā',
  nightChoghadiya: 'the night Choghaḍiyā',
  durmuhurta: 'Durmuhūrta',
  nishita: 'Niśītha',
  brahmaMuhurta: 'Brāhma muhūrta',
  dinamana: 'the day length',
  ratrimana: 'the night length',
  horaFollowing: "the next day's first horā",
  choghadiyaFollowing: "the next day's first Choghaḍiyā",
  udaya: 'the values at sunrise',
  kshayaVriddhi: 'the kṣaya/vṛddhi tags',
}

const MISSING_TEXT: Readonly<Record<DayMissingEvent, string>> = {
  sunrise: 'sunrise',
  sunset: 'sunset',
  nextSunrise: 'next sunrise',
  previousSunrise: 'previous sunrise',
  previousSunset: 'previous sunset',
}

/**
 * §15.0.2 why a record without a sunrise has none, when "No sunrise" would be false:
 * - a §15.0.5 clock sunrise (E5's `clockSunrise`): the Sun rises during the date, but that sunrise is not the date's;
 * - `beforeDateSunrise` (§15.14 second branch): the record of the Hindu day containing an instant that lies in no
 *   Vedic day, while the date does have a sunrise, later than the instant (`at`).
 */
export type PolarWarningReason = NonNullable<CivilDaySunrise['clockSunrise']> | { kind: 'beforeDateSunrise'; at: JdUt }

/**
 * §15.0.2 / §16.3 the SUNRISE_POLAR warning: data values are comma-joined (ChartWarning.data holds scalars only).
 * With a `reason` the message says why the record has no sunrise instead of "No sunrise" (astro-core §6.4.1 consumer
 * duty), and `data` carries the instant and kind: `clockSunrise` / `clockSunriseKind` for a clock sunrise (§15.0.5),
 * `dateSunrise` before the date's sunrise (§15.14). The section references stay in `source`.
 */
export function polarWarning(
  date: string,
  missing: readonly DayMissingEvent[],
  unavailable: readonly DayUnavailableKey[],
  reason: PolarWarningReason | null = null,
): ChartWarning {
  const items = `${listText(unavailable.map((k) => UNAVAILABLE_TEXT[k]))} ${unavailable.length === 1 ? 'is' : 'are'} not computed`
  const data: NonNullable<ChartWarning['data']> = { missing: missing.join(','), unavailable: unavailable.join(',') }
  let message: string
  if (reason === null) {
    const what = missing.length > 0 ? `No ${listText(missing.map((m) => MISSING_TEXT[m]))}` : 'Polar day or night'
    message = `${what} at this place for ${date}: ${items}.`
  } else if (reason.kind === 'beforeDateSunrise') {
    message = `At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of ${date}: ${items}.`
    data['dateSunrise'] = reason.at
  } else {
    const why =
      reason.kind === 'startsNextDay'
        ? "but that sunrise starts the next date's Vedic day"
        : "but before local mean midnight, so it is not this date's sunrise"
    message = `The Sun rises during ${date} at this place, ${why}: ${items}.`
    data['clockSunrise'] = reason.at
    data['clockSunriseKind'] = reason.kind
  }
  return { code: 'SUNRISE_POLAR', severity: 'warning', message, source: 'panchanga §15.0.2; astro-core §6.4', data }
}

// ---------------------------------------------------------------------------------------------------
// §15.6–§15.10 the periods
// ---------------------------------------------------------------------------------------------------

interface PeriodsInput {
  /** Vara index, or null when there is no vara. */
  vara: number | null
  sunrise: JdUt | null
  sunset: JdUt | null
  /** D when DAY, N when NIGHT, else null. */
  D: number | null
  N: number | null
  /** ssP when PREV_NIGHT, else null (NP = sr0 − ssP). */
  previousSunset: JdUt | null
  nakshatra: readonly ElementSpan[]
  karana: readonly ElementSpan[]
  window: TimeSpan
}

/**
 * §15.6 durmuhūrta (day spans need DAY, the night span NIGHT; `durmuhurtaComplete` is false when the vara or any
 * span of its row is missing), §15.7 Niśītha = nightMuh(8), §15.8 Brāhma muhūrta = [ssP + 13·NP/15, ssP + 14·NP/15),
 * §15.9 varjyam and amṛta kāla, §15.10 Bhadrā.
 */
function dayPeriodsOf(p: PeriodsInput): { periods: DayPeriods; durmuhurtaComplete: boolean } {
  const durmuhurta: DurmuhurtaSpan[] = []
  let durmuhurtaComplete = p.vara !== null
  if (p.vara !== null) {
    for (const [part, k] of at(DURMUHURTA_TABLE, mod(p.vara, 7), 'durmuhurta')) {
      if (part === 'day' && p.D !== null && p.sunrise !== null) durmuhurta.push({ part, muhurta: k, ...dayMuh(p.sunrise, p.D, k) })
      else if (part === 'night' && p.N !== null && p.sunset !== null) durmuhurta.push({ part, muhurta: k, ...nightMuh(p.sunset, p.N, k) })
      else durmuhurtaComplete = false
    }
  }
  const nishita = p.N !== null && p.sunset !== null ? nightMuh(p.sunset, p.N, 8) : null
  let brahmaMuhurta: TimeSpan | null = null
  if (p.previousSunset !== null && p.sunrise !== null) {
    const ssP = p.previousSunset
    const NP = p.sunrise - ssP
    brahmaMuhurta = { start: ssP + (13 * NP) / 15, end: ssP + (14 * NP) / 15 }
  }
  return {
    periods: {
      durmuhurta,
      nishita,
      brahmaMuhurta,
      varjyam: ghatiWindows(p.nakshatra, VARJYAM_GHATI, p.window),
      amritaKala: ghatiWindows(p.nakshatra, AMRITA_GHATI, p.window),
      bhadra: bhadraSpans(p.karana, p.window),
    },
    durmuhurtaComplete,
  }
}

// ---------------------------------------------------------------------------------------------------
// §15 assembly
// ---------------------------------------------------------------------------------------------------

export interface DayDivisionsInput {
  /** Civil date "YYYY-MM-DD" (messages and §15.14). */
  date: string
  /** The place, with its date-line shift k. */
  geo: GeoPosition
  settings: CalcSettings
  /**
   * sr0: the civil date's sunrise (`sunriseOnCivilDate`), or null. With `instant` (§15.14): the sunrise of the Hindu day
   * containing the instant (`vedicDayAt(instant).sunrise`), or null when the instant lies in no Vedic day; it need not
   * be the date's sunrise then.
   */
  sunrise: JdUt | null
  /**
   * §15.14 the instant t whose Hindu day this record is (`vedicDayPanchanga`). Absent for the record of a civil date.
   * The record keeps the date's clock flag (§15.0.5) even when its sunrise is not the date's.
   */
  instant?: JdUt
  /** jd0 of the civil date (W without a sunrise). */
  jd0: JdUt
  /**
   * §15.0.5 the date on the record's clock (`clockDay`): the UT instants of its two midnights. Default: local mean time,
   * [jd0, jd0 + 1).
   */
  clock?: TimeSpan
  /** §15.12 natal Moon; undefined = no chart named (field absent), null = the chart has no usable Moon. */
  natal?: NatalMoon | null
  /** The calendar-basis lists over W, when the caller already has them (else computed here). */
  lists?: DayElementLists
}

/** §15–§16: every sunrise-anchored and window-based field of the day record. */
export function dayDivisions(input: DayDivisionsInput): DayDivisions {
  const { date, geo, settings } = input
  // §15.0.5: E5's flag on the record's clock; its sunrise is sr0 = sunriseOnCivilDate(date) bit for bit.
  const clock = input.clock ?? { start: input.jd0, end: input.jd0 + 1 }
  const sunriseClock = civilDaySunrise(parseCivilDate(date), clock, geo, settings)
  if (input.instant === undefined) {
    if (sunriseClock.sunrise !== input.sunrise) {
      throw new Error(
        `panchangaPeriods: the sunrise ${String(input.sunrise)} given for ${date} is not its sunriseOnCivilDate ${String(sunriseClock.sunrise)} (astro-core §6.4.1)`,
      )
    }
  } else {
    // §15.14: the sunrise of the Hindu day containing the instant (NONE outside every Vedic day), from E5 bit for bit.
    const v = vedicDayAt(input.instant, geo, settings)
    const own = v.sunrise !== null && v.flags.ishta ? v.sunrise : null
    if (own !== input.sunrise) {
      throw new Error(
        `panchangaPeriods: the sunrise ${String(input.sunrise)} given for the instant ${input.instant} is not that of its Vedic day, ${String(own)} (panchanga §15.14)`,
      )
    }
  }
  const { events, availability, vara } = dayEvents(input.sunrise, geo, settings)
  const { day: DAY, night: NIGHT, previousNight: PREV_NIGHT } = availability
  const sr0 = events.sunrise
  const ss0 = events.sunset
  const sr1 = events.nextSunrise
  const w = dayWindow(sr0, sr1, input.jd0)
  const lists = input.lists ?? dayElementLists(w, settings)
  const P = settings.panchanga
  const chog = P.choghadiya.enabled

  // DAY / NIGHT spans (§15.1–§15.5); D and N exist exactly when their predicate holds.
  const D = DAY && sr0 !== null && ss0 !== null ? ss0 - sr0 : null
  const N = NIGHT && ss0 !== null && sr1 !== null ? sr1 - ss0 : null
  const vIdx = vara?.index ?? null

  let rahuKalam: TimeSpan | null = null
  let yamaganda: TimeSpan | null = null
  let gulikaKalam: TimeSpan | null = null
  let abhijit: TimeSpan | null = null
  const dayMuhurtas: TimeSpan[] = []
  const nightMuhurtas: TimeSpan[] = []
  const horas: HoraSpan[] = []
  const chogDay: ChoghadiyaSlot[] = []
  const chogNight: ChoghadiyaSlot[] = []
  let horaFollowing: HoraFollowing | null = null
  let choghadiyaFollowing: ChoghadiyaFollowing | null = null

  if (D !== null && sr0 !== null && vIdx !== null) {
    ;({ rahuKalam, yamaganda, gulikaKalam } = kalamSpans(vIdx, sr0, D))
    // §15.3 Abhijit = dayMuh(8); "None" on Wednesday under the DEFAULT abhijit.wednesday = none.
    abhijit = vIdx === 3 && P.abhijit.wednesday === 'none' ? null : dayMuh(sr0, D, 8)
    for (let k = 1; k <= 15; k++) dayMuhurtas.push(dayMuh(sr0, D, k))
    if (P.hora.system === 'equal60') {
      for (let i = 0; i < 24; i++) horas.push({ lord: horaLord(vIdx, i), start: sr0 + i / 24, end: sr0 + (i + 1) / 24 })
    } else {
      for (let i = 0; i < 12; i++) horas.push({ lord: horaLord(vIdx, i), start: sr0 + (i * D) / 12, end: sr0 + ((i + 1) * D) / 12 })
    }
    if (chog) {
      for (let j = 0; j < 8; j++) chogDay.push(choghadiyaSlot(weekdayLord(vIdx + 5 * j), sr0 + (j * D) / 8, sr0 + ((j + 1) * D) / 8))
    }
  }
  if (N !== null && ss0 !== null && vIdx !== null) {
    for (let k = 1; k <= 15; k++) nightMuhurtas.push(nightMuh(ss0, N, k))
    if (P.hora.system === 'unequal') {
      for (let i = 12; i < 24; i++) horas.push({ lord: horaLord(vIdx, i), start: ss0 + ((i - 12) * N) / 12, end: ss0 + ((i - 11) * N) / 12 })
    }
    if (chog) {
      for (let j = 0; j < 8; j++) chogNight.push(choghadiyaSlot(weekdayLord(vIdx + 4 + 4 * j), ss0 + (j * N) / 8, ss0 + ((j + 1) * N) / 8))
      const lord = weekdayLord(vIdx + 1)
      const c = CHOGHADIYA[lord]
      choghadiyaFollowing = { lord, name: c.name, quality: c.quality, start: at(chogNight, 7, 'night choghadiya').end }
    }
  }
  // §15.4 horaFollowing: the 25th lord (the next vara lord), from the end of hora 24.
  if (vIdx !== null && horas.length === 24 && (P.hora.system === 'equal60' ? DAY : NIGHT)) {
    horaFollowing = { lord: horaLord(vIdx, 24), start: at(horas, 23, 'hora').end }
  }

  const { periods, durmuhurtaComplete } = dayPeriodsOf({
    vara: vIdx,
    sunrise: sr0,
    sunset: ss0,
    D,
    N,
    previousSunset: PREV_NIGHT ? events.previousSunset : null,
    nakshatra: lists.nakshatra,
    karana: lists.karana,
    window: w,
  })

  // §15.0.2 unavailable keys, in table order.
  const unavailable: DayUnavailableKey[] = []
  const add = (cond: boolean, ...keys: DayUnavailableKey[]): void => {
    if (cond) unavailable.push(...keys)
  }
  add(vara === null, 'vara')
  add(!DAY, 'rahuKalam', 'yamaganda', 'gulikaKalam', 'abhijit', 'dayMuhurtas')
  add(!NIGHT, 'nightMuhurtas')
  add(!DAY, 'dayHoras')
  add(P.hora.system === 'unequal' && !NIGHT, 'nightHoras')
  add(chog && !DAY, 'dayChoghadiya')
  add(chog && !NIGHT, 'nightChoghadiya')
  add(!durmuhurtaComplete, 'durmuhurta')
  add(!NIGHT, 'nishita')
  add(!PREV_NIGHT, 'brahmaMuhurta')
  add(!DAY, 'dinamana')
  add(!NIGHT, 'ratrimana')
  add(horaFollowing === null, 'horaFollowing')
  add(chog && !NIGHT, 'choghadiyaFollowing')
  add(sr0 === null, 'udaya')
  add(sr0 === null || sr1 === null, 'kshayaVriddhi')

  const missing: DayMissingEvent[] = []
  if (sr0 === null) missing.push('sunrise')
  else {
    if (ss0 === null) missing.push('sunset')
    if (sr1 === null) missing.push('nextSunrise')
    if (events.previousSunrise === null) missing.push('previousSunrise')
    else if (events.previousSunset === null) missing.push('previousSunset')
  }
  const polarUndefined = unavailable.length > 0
  // §15.0.2 / §15.14 why a record without a sunrise has none: E5's clock sunrise of the date (§15.0.5), or (§15.14
  // second branch) the date's own sunrise, still to come at the instant.
  let reason: PolarWarningReason | null = null
  if (sr0 === null) {
    if (sunriseClock.clockSunrise !== null) reason = sunriseClock.clockSunrise
    else if (sunriseClock.sunrise !== null) reason = { kind: 'beforeDateSunrise', at: sunriseClock.sunrise }
  }

  const out: DayDivisions = {
    date,
    clock,
    sunriseClock,
    events,
    availability,
    window: w,
    lists,
    status: dayElementStatus(lists, sr0, sr1),
    padaEnds: lists.nakshatra.map((e) => nakshatraPadaEnds(e, settings)),
    vara,
    dinamana: D,
    ratrimana: N,
    rahuKalam,
    yamaganda,
    gulikaKalam,
    abhijit,
    muhurtas: DAY || NIGHT ? { day: dayMuhurtas, night: nightMuhurtas } : null,
    horas,
    horaFollowing,
    // §16.1: null when disabled or when no half is computed (NIGHT implies DAY), as muhurtas
    choghadiya: chog && DAY ? { day: chogDay, night: chogNight } : null,
    choghadiyaFollowing,
    periods,
    moonEvents: dayMoonEventsIn(w, geo, settings),
    following: followingElements(lists, settings),
    unavailable,
    missing,
    polarUndefined,
    warning: polarUndefined ? polarWarning(date, missing, unavailable, reason) : null,
  }
  if (input.natal !== undefined) out.natal = input.natal === null ? null : natalDayBala(input.natal, w, settings)
  return out
}

/**
 * §15–§16 the divisions of a civil date at a place whose `geo` carries the date-line shift k of the record's clock.
 * `clock` is that date on the clock (`clockDay`, §15.0.5); without it the date is read on local mean time.
 */
export function dayDivisionsOnDate(
  date: string,
  geo: GeoPosition,
  settings: CalcSettings,
  natal?: NatalMoon | null,
  clock?: TimeSpan,
): DayDivisions {
  const { year, month, day } = parseCivilDate(date)
  const sunrise = sunriseOnCivilDate(year, month, day, geo, settings)
  const input: DayDivisionsInput = { date, geo, settings, sunrise, jd0: localMeanMidnight(date, geo) }
  if (natal !== undefined) input.natal = natal
  if (clock !== undefined) input.clock = clock
  return dayDivisions(input)
}

// ---------------------------------------------------------------------------------------------------
// The day record (§16.1)
// ---------------------------------------------------------------------------------------------------

/** True iff two element lists hold the same occurrences (index, start and end bit for bit). */
function sameSpans(a: readonly ElementSpan[], b: readonly ElementSpan[]): boolean {
  return a.length === b.length && a.every((x, i) => {
    const y = b[i]
    return y !== undefined && x.index === y.index && x.start === y.start && x.end === y.end
  })
}

/**
 * True iff E6a's record is the ordinary record (sr0 < ss0 < sr1, nothing nulled) of the day the divisions describe:
 * the same three sun events bit for bit, hence the same W = [sr0, sr1) and lists over W.
 */
function isOrdinaryRecordOf(rec: DayPanchanga, dd: DayDivisions): boolean {
  const e = dd.events
  return !rec.flags.polarUndefined && rec.sun.sunrise === e.sunrise && rec.sun.sunset === e.sunset && rec.sun.nextSunrise === e.nextSunrise
}

/** The §16.1 fields that come from the divisions alone, on every record. */
function divisionFields(dd: DayDivisions): Pick<
  DayPanchangaFull,
  | 'clock'
  | 'sunriseClock'
  | 'window'
  | 'dinamana'
  | 'ratrimana'
  | 'vara'
  | 'moonRashi'
  | 'rahuKalam'
  | 'yamaganda'
  | 'gulikaKalam'
  | 'abhijit'
  | 'muhurtas'
  | 'horas'
  | 'horaFollowing'
  | 'choghadiya'
  | 'choghadiyaFollowing'
  | 'periods'
  | 'moonEvents'
  | 'following'
> {
  return {
    clock: dd.clock,
    sunriseClock: dd.sunriseClock,
    window: dd.window,
    dinamana: dd.dinamana,
    ratrimana: dd.ratrimana,
    vara: dd.vara,
    moonRashi: dd.lists.moonRashi.map((m) => ({ index: m.index, start: m.start, end: m.end })),
    rahuKalam: dd.rahuKalam,
    yamaganda: dd.yamaganda,
    gulikaKalam: dd.gulikaKalam,
    abhijit: dd.abhijit,
    muhurtas: dd.muhurtas,
    horas: dd.horas,
    horaFollowing: dd.horaFollowing,
    choghadiya: dd.choghadiya,
    choghadiyaFollowing: dd.choghadiyaFollowing,
    periods: dd.periods,
    moonEvents: dd.moonEvents,
    following: dd.following,
  }
}

/** E6a's warnings that depend on the sunrise (rebuilt by `dayRecordFromDivisions`); every other one is kept. */
function isSunriseWarning(w: ChartWarning): boolean {
  return (
    w.code === 'SUNRISE_POLAR' ||
    w.code === 'MASA_NEAR_BOUNDARY' ||
    w.code === 'PANCHANGA_NEAR_BOUNDARY' ||
    (w.code === 'UNVERIFIED_RULE' && w.source === ABHIJIT_WEDNESDAY_NOTE.source)
  )
}

/** panchanga §12.2: E6a's MASA_NEAR_BOUNDARY, word for word (record.test.ts compares it with E6a's on an ordinary day). */
const MASA_NEAR_NOTE: ChartWarning = {
  code: 'MASA_NEAR_BOUNDARY',
  severity: 'warning',
  message: 'A saṃkrānti falls within 60 s of a new moon bounding this lunar month; the month name/adhika status may differ between ephemerides.',
  source: 'panchanga §12.2',
}

/** panchanga §15.3: E6a's UNVERIFIED note for `abhijit.wednesday = show`, word for word. */
const ABHIJIT_WEDNESDAY_NOTE: ChartWarning = {
  code: 'UNVERIFIED_RULE',
  severity: 'info',
  message: 'Abhijit muhūrta shown on Wednesday; mainstream almanacs print "None" (classical source UNVERIFIED).',
  source: 'panchanga §15.3',
}

/** panchanga §9.4: E6a's PANCHANGA_NEAR_BOUNDARY, word for word. */
function nearBoundaryNote(thr: number, nearBoundary: readonly string[]): ChartWarning {
  return {
    code: 'PANCHANGA_NEAR_BOUNDARY',
    severity: 'warning',
    message: `An element transition is within ${thr} s of sunrise (${nearBoundary.join(', ')}); a different sunrise definition, coordinates or ephemeris can change the udaya value or kṣaya/vṛddhi status.`,
    source: 'panchanga §9.4',
  }
}

/** The values at sunrise of §9.3, §12.4, §13.1 and §14.2 (calendar basis, §2.5.3). */
interface AtSunrise {
  moonSignAtSunrise: SignIndex | null
  sunSignAtSunrise: SignIndex | null
  masa: { amanta: MasaInfo; purnimanta: MasaInfo } | null
  paksha: 'shukla' | 'krishna' | null
  year: YearInfo | null
  ayana: 'uttarayana' | 'dakshinayana' | null
  ritu: DayPanchanga['ritu']
}

/**
 * §16.1 "Assembly": what a day record takes from E6a's record of its date, whatever its sunrise: date, place, civil
 * offset, the setting echoes, the sunrise definition and E6a's warnings (of which `dayRecordFromDivisions` keeps the
 * ones that do not depend on the sunrise). `dayPanchanga` builds one for a day that is not ordinary (§16.2).
 */
export type DayRecordBase = Pick<
  DayPanchanga,
  'date' | 'place' | 'civilOffset' | 'sunriseDefinition' | 'ayanamsaMode' | 'calendarAyanamsa' | 'ayanaSystem' | 'rituSystem' | 'warnings'
> & { sun: Pick<DayPanchanga['sun'], 'definition'> }

/**
 * §16.1 / §16.2 the day record assembled from the divisions. Every field that hangs on W or on the sunrise comes from
 * `dd`: the element lists over W with their §15.0.3 tags (`pastNextSunrise = end ≥ W.end`, kṣaya, and the udaya
 * values), `sun`, `sunRashi` over W, and the values at sunrise (Moon and Sun sign, masa, paksha, year, ayana, ritu at
 * sr0, from E6a's calendar functions, §12.4, §13.1, §14.2; null without a sunrise). The near-boundary flags follow
 * §9.4 (the elements' need sr0 and sr1, the masa's goes with the masa). `rec` (`DayRecordBase`: E6a's record of the
 * same date, or the base `dayPanchanga` builds for a day that is not ordinary) supplies only what does not depend on
 * the sunrise: date, place, civil offset, echoes, and its UNVERIFIED and calendar-ayanamsa notes. Used for every record
 * that is not E6a's ordinary one (§15.0.2 polar and partly polar days, §15.14 edges); on an ordinary day it equals the
 * overlay of `applyDayDivisions` (test/panchanga-periods/record.test.ts).
 */
export function dayRecordFromDivisions(rec: DayRecordBase, dd: DayDivisions, settings: CalcSettings): DayPanchangaFull {
  if (rec.date !== dd.date) throw new Error(`dayRecordFromDivisions: the record of ${rec.date} and the divisions of ${dd.date} are different dates`)
  const C = calendarSettings(settings)
  const P = settings.panchanga
  const { sunrise: sr0, nextSunrise: sr1 } = dd.events
  const W = dd.window
  const past = (e: ElementSpan): boolean => e.end >= W.end
  const kshaya = (el: 'tithi' | 'nakshatra' | 'yoga', i: number): boolean => at(dd.status.kshaya[el], i, `${el} kshaya`)
  const tithi = dd.lists.tithi.map((e, i) => ({ ...e, pastNextSunrise: past(e), kshaya: kshaya('tithi', i), ...pakshaOfTithi(e.index) }))
  const nakshatra = dd.lists.nakshatra.map((e, i) => ({
    ...e,
    pastNextSunrise: past(e),
    kshaya: kshaya('nakshatra', i),
    lord: at(VIMSHOTTARI_ORDER, e.index % 9, 'nakshatra lord'),
    padaEnds: [...at(dd.padaEnds, i, 'nakshatra pada ends')],
  }))
  const yoga = dd.lists.yoga.map((e, i) => ({ ...e, pastNextSunrise: past(e), kshaya: kshaya('yoga', i) }))
  const karana = dd.lists.karana.map((e) => ({
    ...e,
    pastNextSunrise: past(e),
    kshaya: false,
    name: karanaName(e.index, P.karana.fixedOrder),
    bhadra: isBhadra(e.index),
  }))
  // §16.1 sunRashi {idx at the day start, the saṃkrānti inside W}, as E6a over W.
  const sunList = elementsInWindow('sunRashi', W.start, W.end, C)
  const sunRashi = { index: at(sunList, 0, 'sun rashi list').index, sankrantiToday: sunList[1]?.start ?? null }

  let values: AtSunrise = { moonSignAtSunrise: null, sunSignAtSunrise: null, masa: null, paksha: null, year: null, ayana: null, ritu: null }
  let amanta: AmantaMonth | null = null
  if (sr0 !== null) {
    const sm = sunMoonAt(sr0, C)
    const a = amantaMonth(sr0, C)
    const y = yearInfoAt(sr0, C, a)
    amanta = a
    values = {
      moonSignAtSunrise: elementIndexFromAngle('moonRashi', sm.moon),
      sunSignAtSunrise: elementIndexFromAngle('sunRashi', sm.sun),
      masa: {
        amanta: { name: a.name, adhika: a.adhika, kshayaFollows: a.kshayaFollows, start: a.start, end: a.end },
        purnimanta: purnimantaMonth(sr0, C, a),
      },
      paksha: pakshaOfTithi(at(tithi, 0, 'tithi list').index).paksha,
      year: {
        shaka: y.shaka,
        vsChaitradi: y.vsChaitradi,
        vsKartikadi: y.vsKartikadi,
        kali: y.kali,
        samvatsaraSouth: y.samvatsaraSouth,
        samvatsaraNorth: y.samvatsaraNorth,
        samvatsaraKartikadi: y.samvatsaraKartikadi,
        jovianRunning: y.jovianRunning,
      },
      ayana: ayanaAt(sr0, C),
      ritu: rituAt(sr0, C, a),
    }
  }

  // §9.4 near-boundary (E6a's checks, at sr0 and sr1, over every list): only when sr0 and sr1 exist (§15.0.2
  // `kshayaVriddhi` row); the masa's flag (§12.2) is the masa's, defined with it at sr0.
  const nearBoundary: string[] = []
  if (sr0 !== null && sr1 !== null) {
    const thr = P.nearBoundarySeconds
    const check = (name: string, list: readonly ElementSpan[]): void => {
      const instants = list.flatMap((e) => [e.start, e.end])
      if (instants.some((x) => Math.abs(x - sr0) * 86400 < thr)) nearBoundary.push(`${name}:sunrise`)
      if (instants.some((x) => Math.abs(x - sr1) * 86400 < thr)) nearBoundary.push(`${name}:nextSunrise`)
    }
    check('tithi', tithi)
    check('nakshatra', nakshatra)
    check('yoga', yoga)
    check('karana', karana)
    check('moonRashi', dd.lists.moonRashi)
    check('sunRashi', sunList)
  }
  // Warnings in E6a's order: SUNRISE_POLAR (§15.0.2), MASA_NEAR_BOUNDARY, PANCHANGA_NEAR_BOUNDARY, the UNVERIFIED
  // setting notes (the Wednesday Abhijit note only when an Abhijit is shown), the calendar-ayanamsa note last (§2.5.5).
  const warnings: ChartWarning[] = []
  if (dd.warning !== null) warnings.push(dd.warning)
  if (amanta?.nearBoundary === true) {
    nearBoundary.push('masa')
    warnings.push({ ...MASA_NEAR_NOTE })
  }
  if (nearBoundary.length > 0) warnings.push(nearBoundaryNote(P.nearBoundarySeconds, nearBoundary))
  const kept = rec.warnings.filter((w) => !isSunriseWarning(w))
  if (P.abhijit.wednesday === 'show' && dd.vara?.index === 3 && dd.abhijit !== null) {
    const cal = kept.findIndex((w) => w.code === 'PANCHANGA_CALENDAR_AYANAMSA')
    kept.splice(cal < 0 ? kept.length : cal, 0, { ...ABHIJIT_WEDNESDAY_NOTE })
  }
  warnings.push(...kept)

  // Only the base's own fields (§16.1 "Assembly"): a full record passed again (dayPanchanga's record of a day that is not
  // ordinary, §16.2) lends nothing that hangs on its own sunrise.
  const out: DayPanchangaFull = {
    date: rec.date,
    place: rec.place,
    civilOffset: rec.civilOffset,
    sunriseDefinition: rec.sunriseDefinition,
    ayanamsaMode: rec.ayanamsaMode,
    calendarAyanamsa: rec.calendarAyanamsa,
    ayanaSystem: rec.ayanaSystem,
    rituSystem: rec.rituSystem,
    ...divisionFields(dd),
    sun: { sunrise: dd.events.sunrise, sunset: dd.events.sunset, nextSunrise: dd.events.nextSunrise, definition: rec.sun.definition },
    ...values,
    tithi,
    udayaTithi: dd.status.udaya?.tithi ?? null,
    tithiVriddhi: dd.status.vriddhi.tithi,
    nakshatra,
    udayaNakshatra: dd.status.udaya?.nakshatra ?? null,
    nakshatraVriddhi: dd.status.vriddhi.nakshatra,
    yoga,
    udayaYoga: dd.status.udaya?.yoga ?? null,
    yogaVriddhi: dd.status.vriddhi.yoga,
    karana,
    sunRashi,
    flags: { nearBoundary, polarUndefined: dd.polarUndefined, unavailable: dd.unavailable },
    warnings,
  }
  if (dd.natal !== undefined) out.natal = dd.natal
  return out
}

/**
 * §16.1 the full day record from E6a's record of a date and the §15 divisions of the same date. When `rec` is the
 * ordinary record of the day (`isOrdinaryRecordOf`), its fields are kept and the ★ fields are overlaid: vara, kalams,
 * Abhijit, muhūrtas, horās, choghaḍiyā (with quality), the following horā/choghaḍiyā, `periods`, `moonEvents`,
 * `following`, `natal`, the Bhadrā/kṣaya tags of the karaṇas (karaṇa kṣaya is always false, §15.13), the Moon-sign
 * starts, the day and night lengths, `flags.unavailable` and the SUNRISE_POLAR warning (the previous night can be
 * missing on an ordinary day). Every other record (polar, partly polar, §15.14 edges) is `dayRecordFromDivisions`.
 */
export function applyDayDivisions(rec: DayPanchanga, dd: DayDivisions, settings: CalcSettings): DayPanchangaFull {
  if (rec.date !== dd.date) throw new Error(`applyDayDivisions: the record of ${rec.date} and the divisions of ${dd.date} are different dates`)
  if (!isOrdinaryRecordOf(rec, dd)) return dayRecordFromDivisions(rec, dd, settings)
  const pairs = [
    ['tithi', rec.tithi, dd.lists.tithi],
    ['nakshatra', rec.nakshatra, dd.lists.nakshatra],
    ['yoga', rec.yoga, dd.lists.yoga],
    ['karana', rec.karana, dd.lists.karana],
  ] as const
  for (const [name, list, own] of pairs) {
    if (!sameSpans(list, own)) throw new Error(`applyDayDivisions: the ${name} list of ${rec.date} differs from the list over W (panchanga §15.0.3)`)
  }
  const moonSpans = (l: readonly { index: number; start?: number; end: number }[]): string => l.map((m) => `${m.index}:${String(m.start)}:${m.end}`).join(',')
  if (moonSpans(rec.moonRashi) !== moonSpans(dd.lists.moonRashi)) {
    throw new Error(`applyDayDivisions: the Moon-sign list of ${rec.date} differs from the list over W (panchanga §15.0.3)`)
  }
  const warnings = rec.warnings.filter((w) => w.code !== 'SUNRISE_POLAR')
  if (dd.warning !== null) warnings.unshift(dd.warning)
  const { natal: _recNatal, ...base } = rec
  const out: DayPanchangaFull = {
    ...base,
    ...divisionFields(dd),
    karana: rec.karana.map((k) => ({ ...k, kshaya: false, bhadra: isBhadra(k.index) })),
    flags: { nearBoundary: rec.flags.nearBoundary, polarUndefined: dd.polarUndefined, unavailable: dd.unavailable },
    warnings,
  }
  if (dd.natal !== undefined) out.natal = dd.natal
  return out
}

// ---------------------------------------------------------------------------------------------------
// §15.14 the Hindu day containing an instant
// ---------------------------------------------------------------------------------------------------

function isoDate(n: number): string {
  const d = civilDateOfJdn(n)
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`
}

/**
 * §15.14 which day record contains instant t: inside a Hindu day, the civil date of its sunrise window with the
 * date-line shift k of the clock in force at that sunrise (`shiftAt(sunrise)`), and that sunrise; outside every Hindu
 * day, the local-mean civil date of t with the shift at t, and no sunrise. `shiftAt` defaults to `geo.dateLineShift`
 * (a fixed clock); across a date-line change of the zone clock the two shifts differ (Pacific/Apia, 2011-12-30
 * skipped: the Hindu day of Thursday's sunrise runs into Saturday by the clock and is still Thursday's).
 */
export function vedicDayOf(
  t: JdUt,
  geo: GeoPosition,
  settings: CalcSettings,
  shiftAt: (jdUt: JdUt) => number = () => geo.dateLineShift ?? 0,
): { date: string; sunrise: JdUt | null } {
  const v = vedicDayAt(t, geo, settings)
  if (v.sunrise !== null && v.flags.ishta) return { date: isoDate(sunriseWindowOf(v.sunrise, geo.lon) + shiftAt(v.sunrise)), sunrise: v.sunrise }
  return { date: isoDate(Math.floor(t + 0.5 + geo.lon / 360) + shiftAt(t)), sunrise: null }
}

/** UTC offset (minutes east) of the place's clock at instant t, under `time.lmtPolicy` (astro-core §4.4). */
function offsetAt(t: JdUt, place: Place, settings: CalcSettings): number {
  const f = effectiveOffsetFn(ianaZone(place.tz), place.lon, settings.core.time.lmtPolicy, place.lat)
  return f(utcMsOfJdUt(t, settings.core.time.jdConversion))
}

export interface VedicDayPanchangaOptions {
  /** The clock is this fixed UTC offset (a fixed-offset chart) rather than the place's zone. */
  fixedOffsetMinutes?: number
  /** §15.12 natal Moon of an opened chart. */
  natal?: NatalMoon | null
}

/**
 * §16.1 the full record of `rec`'s date on its own clock: k from the civil offset at local noon (the record's
 * `civilOffset`, as `dayPanchanga` takes it) and the date's two midnights (§15.0.5). `vedic` (§15.14) names the instant
 * and the sunrise of its Hindu day; without it sr0 is the date's own sunrise.
 */
function fullRecord(
  rec: DayPanchanga,
  place: Place,
  settings: CalcSettings,
  opts: VedicDayPanchangaOptions,
  vedic?: { instant: JdUt; sunrise: JdUt | null },
): DayPanchangaFull {
  const geo: GeoPosition = placeGeo(place, dateLineShift(rec.civilOffset.minutes, place.lon))
  const input: DayDivisionsInput = {
    date: rec.date,
    geo,
    settings,
    sunrise: vedic === undefined ? rec.sun.sunrise : vedic.sunrise,
    jd0: localMeanMidnight(rec.date, geo),
    clock: clockDay(rec.date, place, settings, opts.fixedOffsetMinutes),
  }
  if (vedic !== undefined) input.instant = vedic.instant
  if (opts.natal !== undefined) input.natal = opts.natal
  return applyDayDivisions(rec, dayDivisions(input), settings)
}

/**
 * §16.1 the full day record of a civil date: E6a's `dayPanchanga` with every §15 field, on the date's own clock (the
 * place's zone, or `fixedOffsetMinutes`). Defined on every date the clock has, polar and partly polar days included
 * (§15.0.2: an item is null exactly when its events are missing); a date the zone clock skips is a TimeError.
 */
export function dayPanchangaFull(date: string, place: Place, settings: CalcSettings, opts: VedicDayPanchangaOptions = {}): DayPanchangaFull {
  return fullRecord(dayPanchanga(date, place, settings, opts.fixedOffsetMinutes), place, settings, opts)
}

/**
 * §15.14 the day record of the Hindu day that contains instant t (before sunrise: the previous civil date's record),
 * for the Today panel and "sky now". Its window contains t (INV-P14). Its sr0 is the sunrise of that Hindu day, also
 * where that sunrise is not the date's `sunriseOnCivilDate` (a kind (b) sunrise before local mean midnight, E5-VD-16);
 * an instant in no Hindu day gets its local-mean date's record with sr0 treated as NONE.
 */
export function vedicDayPanchanga(t: JdUt, place: Place, settings: CalcSettings, opts: VedicDayPanchangaOptions = {}): DayPanchangaFull {
  const shiftAt = (x: JdUt): number => dateLineShift(opts.fixedOffsetMinutes ?? offsetAt(x, place, settings), place.lon)
  const geo: GeoPosition = placeGeo(place, shiftAt(t))
  const { date, sunrise } = vedicDayOf(t, geo, settings, shiftAt)
  const rec = dayPanchanga(date, place, settings, opts.fixedOffsetMinutes)
  const full = fullRecord(rec, place, settings, opts, { instant: t, sunrise })
  if (!(full.window.start <= t && t < full.window.end)) {
    throw new Error(`vedicDayPanchanga: window [${full.window.start}, ${full.window.end}) does not contain ${t} (panchanga §15.15 INV-P14)`)
  }
  return full
}

// ---------------------------------------------------------------------------------------------------
// C2 seams called by dayPanchanga (panchanga.ts) on ordinary days (sr0 < ss0 < sr1)
// ---------------------------------------------------------------------------------------------------

/** What `dayPanchanga` knows about a non-polar civil day when it calls the period seams. */
export interface PanchangaDayContext {
  /** Civil date at the place, "YYYY-MM-DD". */
  date: string
  geo: GeoPosition
  settings: CalcSettings
  /** Sunrise on the civil date, the sunset after it and the next sunrise (sunrise < sunset < nextSunrise). */
  sunrise: JdUt
  sunset: JdUt
  nextSunrise: JdUt
  /** Vara of the day, Sunday = 0. */
  vara: number
  /** Nakshatra spans overlapping [sunrise, nextSunrise). */
  nakshatra: DayPanchanga['nakshatra']
}

/**
 * `DayPanchanga.periods` of an ordinary day (§15.6–§15.10) with the record's own sunrise, sunset and next sunrise,
 * W = [sunrise, nextSunrise). The previous night (Brāhma muhūrta) comes from `dayEvents` (§15.0.1).
 */
export function panchangaPeriods(day: PanchangaDayContext): DayPeriods {
  const w: TimeSpan = { start: day.sunrise, end: day.nextSunrise }
  const prev = dayEvents(day.sunrise, day.geo, day.settings)
  return dayPeriodsOf({
    vara: day.vara,
    sunrise: day.sunrise,
    sunset: day.sunset,
    D: day.sunset - day.sunrise,
    N: day.nextSunrise - day.sunset,
    previousSunset: prev.availability.previousNight ? prev.events.previousSunset : null,
    nakshatra: day.nakshatra,
    karana: elementsInWindow('karana', w.start, w.end, calendarSettings(day.settings)),
    window: w,
  }).periods
}

/** `DayPanchanga.moonEvents` of an ordinary day (§15.11), W = [sunrise, nextSunrise). */
export function dayMoonEvents(day: PanchangaDayContext): DayMoonEvents {
  return dayMoonEventsIn({ start: day.sunrise, end: day.nextSunrise }, day.geo, day.settings)
}
