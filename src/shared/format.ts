/**
 * Pure display formatters (display §4, §9.6). DOM-safe: no sweph / Node imports, so the renderer can use them.
 *
 * "display §9.6.0" – "§9.6.5" are the subsections of display §9.6: 9.6.0 wall time of an instant, 9.6.1 period
 * durations, 9.6.2 calendar differences, 9.6.3 countdowns and time left, 9.6.4 elapsed share and decimal days, 9.6.5
 * open items.
 *
 * Rule (display §4.1, astro-core §1.4): angles are TRUNCATED by default, never rounded. A displayed sign always
 * equals the engine's sign; nakshatra/pada are taken from the engine, never re-derived from a formatted string.
 */
import { SIGN_ABBR_EN, SIGN_ABBR_HI } from './constants'
import { zoneOffsetMinutes } from './tz'
import { clockSegmentAt, type BirthplaceClockSegment, type ChartInput, type OffsetSource, type TimeResolution } from './types'

// ---------------------------------------------------------------------------------------------------
// Angle splitting (display §4.2, §4.3)
// ---------------------------------------------------------------------------------------------------

/** display §4.2: y = x mod 360; if y < 0: y += 360; if y >= 360 or y == 0: y = 0 (also maps −0 to +0). */
export function norm360(x: number): number {
  let y = x % 360
  if (y < 0) y = y + 360
  if (y >= 360 || y === 0) y = 0
  return y
}

export interface SplitAngle {
  /** Sign index 0..11 (zodiacal split) or 0 for absolute splits. */
  sign: number
  deg: number
  min: number
  sec: number
  /** Fraction of a second in [0, 1); 0 in rounding mode. */
  frac: number
}

/**
 * display §4.3: exact port of SE `swe_split_deg` with SE_SPLIT_DEG_ZODIACAL (and, when `roundSec`,
 * ROUND_SEC | KEEP_SIGN). The operation order is normative (bit-identical to SE). Input must be norm360'd.
 */
export function splitZodiacal(ddegIn: number, roundSec: boolean): SplitAngle {
  let ddeg = ddegIn
  let dadd = 0
  if (roundSec) {
    dadd = 0.5 / 3600.0
    if ((ddeg % 30) + dadd >= 30) dadd = 0 // KEEP_SIGN (display §4.3)
  }
  ddeg = ddeg + dadd
  let sgn = Math.trunc(ddeg / 30)
  if (sgn === 12) sgn = 0
  ddeg = ddeg % 30
  const deg = Math.trunc(ddeg)
  ddeg = ddeg - deg
  const min = Math.trunc(ddeg * 60)
  ddeg = ddeg - min / 60.0
  const sec = Math.trunc(ddeg * 3600)
  const frac = roundSec ? 0 : ddeg * 3600 - sec
  return { sign: sgn, deg, min, sec, frac }
}

/**
 * display §4.4 `absolute-dms`: same steps without ZODIACAL (deg = trunc(ddeg)). In rounding mode the half-second is
 * not added when it would carry past 360° (app convention mirroring KEEP_SIGN; display §4.4 gives no rounding rule).
 */
export function splitAbsolute(ddegIn: number, roundSec: boolean): SplitAngle {
  let ddeg = ddegIn
  let dadd = 0
  if (roundSec) {
    dadd = 0.5 / 3600.0
    if (ddeg + dadd >= 360) dadd = 0
  }
  ddeg = ddeg + dadd
  const deg = Math.trunc(ddeg)
  ddeg = ddeg - deg
  const min = Math.trunc(ddeg * 60)
  ddeg = ddeg - min / 60.0
  const sec = Math.trunc(ddeg * 3600)
  const frac = roundSec ? 0 : ddeg * 3600 - sec
  return { sign: 0, deg, min, sec, frac }
}

// ---------------------------------------------------------------------------------------------------
// Numerals (display §4.4: Devanagari digits U+0966..U+096F map one-to-one to 0..9)
// ---------------------------------------------------------------------------------------------------

export type Numerals = 'latin' | 'devanagari'
export type Script = 'en' | 'hi'

export function toNumerals(s: string, numerals: Numerals): string {
  if (numerals === 'latin') return s
  return s.replace(/[0-9]/g, (c) => String.fromCharCode(0x0966 + (c.charCodeAt(0) - 48)))
}

/**
 * A citation (display §4.4, SCOPE C23, C99): a text's name, optionally Siddhānta Śiromaṇi's named parts after commas
 * and an edition's year in brackets, then optionally a place word; or a place word or `§` alone; or B. V. Raman's name
 * (with or without his initials and his book's title) and `yoga`; then its numbers, dotted to any depth, ranged with an
 * en dash or a hyphen, listed with `, `, and optionally a verse they are read against. The words are joined by a space
 * or a no-break space.
 */
const CITATION =
  /(?:(?<![\p{L}\p{N}])(?:(?:BPHS(?:-S)?|PD|Bṛhat Parāśara Horā Śāstra|Phaladīpikā|Sūrya Siddhānta|SS|Siddhānta Śiromaṇi(?:, [\p{L}\p{M}]+)*|Sārāvalī|Bṛhat Jātaka|Bṛhat Saṃhitā|Jātaka Pārijāta|Praśna Mārga|Uttara Kālāmṛta|Laghu Parāśarī|Jaimini Upadeśa Sūtras|Muhūrta Cintāmaṇi|Muhurta Chintamani|Muhurtha)(?:[ \u00A0]\(\d{4}\))?[ \u00A0](?:(?:ch\.|chapters?|verses?|sūtras?|ślokas?|sections?|[Nn]otes?|[Ee]xercises?|p\.|pp\.)[ \u00A0])?|(?:ch\.|chapters?|verses?|sūtras?|ślokas?|sections?|[Nn]otes?|[Ee]xercises?|p\.|pp\.)[ \u00A0]|(?:B\.[ \u00A0]V\.[ \u00A0])?Raman(?:,[ \u00A0]Three Hundred Important Combinations)?,[ \u00A0]yogas?[ \u00A0])|§)\d+(?:\.\d+)*(?:[–-]\d+(?:\.\d+)*)?(?:, \d+(?:\.\d+)*(?:[–-]\d+(?:\.\d+)*)?)*(?: against (?:(?:BPHS|PD)[ \u00A0])?\d+(?:\.\d+)*(?:[–-]\d+(?:\.\d+)*)?)?/gu

/**
 * A bare verse (display §4.4, SCOPE C99): a chapter and a verse, dotted, without a leading zero, ranged or not, standing
 * alone (not part of a longer number, a clock time or a word). It counts as cited after a citation in the same sentence.
 */
const BARE_VERSE = /(?<![\p{L}\p{N}.,:])[1-9]\d*(?:\.\d+)+(?:[–-]\d+(?:\.\d+)*)?(?![\p{L}\p{N}]|[.:]\d)/gu

/**
 * The end of a sentence (display §4.4): a full stop, a question mark or an exclamation mark before a space or the end,
 * or a ` · ` between two fields.
 */
const SENTENCE_END = /[.!?](?=\s|$)|\s·\s/u

/**
 * The figures of a text with no citation in the setting's numerals: each run of digits with its decimal or clock
 * separators (`0.81`, `05:30`, each part of `2021-11-07`). An identifier keeps its digits (display §4.4): a run joined
 * to a letter before it (`D9`, `D108`), a dotted version (`2.10.04`) and a tzdata release (`2025b`).
 */
function uncitedNumerals(text: string, numerals: Numerals): string {
  return text.replace(/(?<![\p{L}\p{N}])\d+(?:[.:]\d+)*(?:\p{Ll}(?!\p{L}))?/gu, (run) => (/^\d+\.\d+\.\d+$/.test(run) || /^\d{4}\p{Ll}$/u.test(run) ? run : toNumerals(run, numerals)))
}

/**
 * The text that follows a citation, up to the next citation: up to the end of its sentence each bare verse keeps its
 * Latin digits (display §4.4, SCOPE C99), and every other figure takes the setting.
 */
function afterCitation(text: string, numerals: Numerals): string {
  const end = SENTENCE_END.exec(text)
  const head = end === null ? text : text.slice(0, end.index)
  let out = ''
  let at = 0
  for (const v of head.matchAll(BARE_VERSE)) {
    out += uncitedNumerals(head.slice(at, v.index), numerals) + v[0]
    at = v.index + v[0].length
  }
  return out + uncitedNumerals(text.slice(at), numerals)
}

/**
 * A text in the setting's numerals with every citation and identifier left in Latin digits as printed (display §4.4,
 * SCOPE C23, C99): the one helper every view, title, spoken text and Copy as text writes its words through.
 */
export function citedNumerals(text: string, numerals: Numerals): string {
  if (numerals === 'latin') return text
  let out = ''
  let at = 0
  let cited = false
  const gap = (s: string): string => (cited ? afterCitation(s, numerals) : uncitedNumerals(s, numerals))
  for (const m of text.matchAll(CITATION)) {
    out += gap(text.slice(at, m.index)) + m[0]
    at = m.index + m[0].length
    cited = true
  }
  return out + gap(text.slice(at))
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

// ---------------------------------------------------------------------------------------------------
// Longitude styles (display §4.4)
// ---------------------------------------------------------------------------------------------------

export type LongitudeStyle = 'sign-dms' | 'sign-dm' | 'sign-deg' | 'jh' | 'absolute-dms' | 'decimal'
export type AngleRounding = 'truncate' | 'round-sec-keep-sign'

export interface LongitudeFormatOptions {
  style?: LongitudeStyle
  rounding?: AngleRounding
  /** 0, 1 or 2 decimals on the seconds (truncated; display §4.4 "ss = trunc(frac·100)"). Ignored when rounding. */
  secondsDecimals?: 0 | 1 | 2
  script?: Script
  numerals?: Numerals
  /** Use ASCII ' and " instead of U+2032/U+2033 (CSV/clipboard export only, display §4.1 rule 4). */
  ascii?: boolean
  /** Omit the sign abbreviation (for sign-relative values shown in a sign-labelled context). */
  omitSign?: boolean
}

const DEG = '°'
const PRIME = '′'
const DPRIME = '″'

/**
 * display §4.4 decimal style: 6 decimals, truncated, with the guard `n = floor(lon·1e6); if n/1e6 > lon: n −= 1`.
 * Input is norm360'd first.
 */
export function formatDecimal6(lonIn: number): string {
  const lon = norm360(lonIn)
  let n = Math.floor(lon * 1e6)
  if (n / 1e6 > lon) n = n - 1
  const intPart = Math.floor(n / 1e6)
  const fracPart = n - intPart * 1e6
  return `${intPart}.${String(fracPart).padStart(6, '0')}`
}

/**
 * A decimal number truncated (toward zero) to `decimals` places, never rounded (astro-core §1.4, display §4.1): a
 * combustion distance of 9.996° shows as "9.99", never "10.00"; an in-sign advancement of 29.99996° as "29.9999".
 */
export function formatTruncated(x: number, decimals: number): string {
  if (!Number.isFinite(x)) return String(x)
  const scale = 10 ** decimals
  const a = Math.abs(x)
  let n = Math.floor(a * scale)
  if (n / scale > a) n = n - 1 // guard against a product rounded up across an integer (as formatDecimal6)
  const intPart = Math.floor(n / scale)
  const fracPart = n - intPart * scale
  const sign = x < 0 && n > 0 ? '-' : ''
  return decimals > 0 ? `${sign}${intPart}.${String(fracPart).padStart(decimals, '0')}` : `${sign}${intPart}`
}

function secondsText(sp: SplitAngle, decimals: 0 | 1 | 2, rounding: boolean): string {
  const s = pad2(sp.sec)
  if (rounding || decimals === 0) return s
  const scale = decimals === 1 ? 10 : 100
  // display §4.4: ss = trunc(frac·100), 2 digits (trunc(frac·10), 1 digit for one decimal).
  let f = Math.trunc(sp.frac * scale)
  if (f >= scale) f = scale - 1 // frac < 1 always; defensive
  return `${s}.${String(f).padStart(decimals, '0')}`
}

/** Format a sidereal longitude per display §4.4. Defaults: sign-dms, truncate, 0 decimals, en, latin numerals. */
export function formatLongitude(lon: number, opts: LongitudeFormatOptions = {}): string {
  const style = opts.style ?? 'sign-dms'
  const rounding = (opts.rounding ?? 'truncate') === 'round-sec-keep-sign'
  const decimals = opts.secondsDecimals ?? 0
  const script = opts.script ?? 'en'
  const numerals = opts.numerals ?? 'latin'
  const pm = opts.ascii ? "'" : PRIME
  const dpm = opts.ascii ? '"' : DPRIME
  const x = norm360(lon)

  let out: string
  if (style === 'decimal') {
    out = formatDecimal6(x)
  } else if (style === 'absolute-dms') {
    const sp = splitAbsolute(x, rounding)
    const d = sp.deg < 10 ? `00${sp.deg}` : sp.deg < 100 ? `0${sp.deg}` : String(sp.deg)
    out = `${d}${DEG}${pad2(sp.min)}${pm}${secondsText(sp, decimals, rounding)}${dpm}`
  } else {
    const sp = splitZodiacal(x, rounding)
    const abbrs = script === 'hi' ? SIGN_ABBR_HI : SIGN_ABBR_EN
    const signAbbr = abbrs[sp.sign] ?? '?'
    const suffix = opts.omitSign ? '' : ` ${signAbbr}`
    switch (style) {
      case 'sign-dms':
        out = `${pad2(sp.deg)}${DEG}${pad2(sp.min)}${pm}${secondsText(sp, decimals, rounding)}${dpm}${suffix}`
        break
      case 'sign-dm':
        out = `${pad2(sp.deg)}${DEG}${pad2(sp.min)}${pm}${suffix}`
        break
      case 'sign-deg':
        out = `${pad2(sp.deg)}${DEG}${suffix}`
        break
      case 'jh':
        // display §4.4 jh: `D Sa MM′ SS″`, degrees unpadded.
        out = `${sp.deg} ${signAbbr} ${pad2(sp.min)}${pm} ${secondsText(sp, decimals, rounding)}${dpm}`
        break
    }
  }
  return toNumerals(out, numerals)
}

/** Format a plain angle (e.g. ayanamsa) as DD°MM′SS″ with truncation, sign handled explicitly. */
export function formatDms(angle: number, opts: { secondsDecimals?: 0 | 1 | 2; ascii?: boolean } = {}): string {
  const neg = angle < 0
  const sp = splitAbsolute(Math.abs(angle), false)
  const pm = opts.ascii ? "'" : PRIME
  const dpm = opts.ascii ? '"' : DPRIME
  return `${neg ? '-' : ''}${pad2(sp.deg)}${DEG}${pad2(sp.min)}${pm}${secondsText(sp, opts.secondsDecimals ?? 0, false)}${dpm}`
}

// ---------------------------------------------------------------------------------------------------
// Proleptic Gregorian civil dates (display §9.6.2; dashas §1.2.2). One implementation, used by the engine too.
// ---------------------------------------------------------------------------------------------------

/** A civil date, proleptic Gregorian (month 1..12, day 1..31). */
export interface CivilDate {
  year: number
  month: number
  day: number
}

export const MS_PER_DAY = 86_400_000
/** JD of the Unix epoch 1970-01-01T00:00:00Z. */
const JD_UNIX_EPOCH = 2440587.5

/** Gregorian leap year: divisible by 4 and not by 100, or by 400. */
export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export function daysInMonth(y: number, m: number): number {
  return m === 2 && isLeapYear(y) ? 29 : (MONTH_DAYS[m - 1] as number)
}

/**
 * Days from 1970-01-01 to (y, m, d), proleptic Gregorian, an exact integer (H. Hinnant, `days_from_civil`); any year,
 * including negative ones. 1970-01-01 → 0, 2000-03-01 → 11017.
 */
export function dayIndex(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400 // [0, 399]
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1 // [0, 365]
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy // [0, 146096]
  return era * 146097 + doe - 719468
}

/** The inverse of `dayIndex` (H. Hinnant, `civil_from_days`). */
export function civilFromDays(z0: number): CivilDate {
  const z = z0 + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097 // [0, 146096]
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365) // [0, 399]
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)) // [0, 365]
  const mp = Math.floor((5 * doy + 2) / 153) // [0, 11]
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1
  const month = mp < 10 ? mp + 3 : mp - 9
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day }
}

/** display §9.6.2 `plusMonths` (java.time `LocalDate.plusMonths`): the day is clamped to the target month's length. */
export function plusMonths(a: CivilDate, k: number): CivilDate {
  const t = a.year * 12 + a.month - 1 + k
  const year = Math.floor(t / 12)
  const month = (t - year * 12) + 1
  return { year, month, day: Math.min(a.day, daysInMonth(year, month)) }
}

/** java.time `LocalDate.plusYears`: 29 February plus one year is 28 February (dashas §1.2.2, display §9.6.2). */
export function plusYears(a: CivilDate, k: number): CivilDate {
  return plusMonths(a, 12 * k)
}

/** A calendar difference in whole years, months and days. */
export interface CalendarDiff {
  years: number
  months: number
  days: number
}

/**
 * display §9.6.2 `calDiff(a, b)` for a ≤ b: java.time `LocalDate.until` / `Period.between` [OpenJDK LocalDate.until].
 * 2010-01-15 → 2011-03-18 = 1y 2m 3d; 2026-01-31 → 2026-03-01 = 1m 1d; 2024-02-29 → 2025-02-28 = 11m 30d.
 */
export function calDiff(a: CivilDate, b: CivilDate): CalendarDiff {
  if (dayIndex(b.year, b.month, b.day) < dayIndex(a.year, a.month, a.day)) throw new RangeError('calDiff: a is after b')
  let totalMonths = b.year * 12 + b.month - 1 - (a.year * 12 + a.month - 1)
  let days = b.day - a.day
  if (totalMonths > 0 && days < 0) {
    totalMonths = totalMonths - 1
    const c = plusMonths(a, totalMonths)
    days = dayIndex(b.year, b.month, b.day) - dayIndex(c.year, c.month, c.day)
  }
  const years = Math.floor(totalMonths / 12)
  return { years, months: totalMonths - years * 12, days }
}

/**
 * display §9.6.2 `calendarAge(birth, date)` = `calDiff`, except that a 29 February birth reaches whole years on
 * 28 February of a common year (the `calendarYear` anniversary, dashas §1.2.2): 2024-02-29 → 2025-02-28 = 1y 0m 0d.
 */
export function calendarAge(birth: CivilDate, date: CivilDate): CalendarDiff {
  if (birth.month === 2 && birth.day === 29 && date.month === 2 && date.day === 28 && !isLeapYear(date.year) && date.year > birth.year) {
    return { years: date.year - birth.year, months: 0, days: 0 }
  }
  return calDiff(birth, date)
}

// ---------------------------------------------------------------------------------------------------
// Wall time of an instant (display §9.6.0)
// ---------------------------------------------------------------------------------------------------

/** Local wall-clock parts of an instant. `second` may be fractional (truncated on display). */
export interface WallParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

/** A zone with one rule at every instant: an IANA zone (rules via src/shared/tz) or a fixed offset (LMT, user offset, UTC). */
export type PlainWallZone = { kind: 'iana'; zone: string } | { kind: 'fixed'; offsetMinutes: number }

/**
 * The zone a view displays in: a `PlainWallZone`, or the clock a birthplace kept, an IANA zone on some dates and a fixed
 * offset on others (`TimeResolution.birthplaceClock`; SCOPE rulings 9 and 11, astro-core §4.4 LM-10 "Display of other
 * dates"), read through the segment in force at each instant (`clockSegmentAt`, display §9.6.0).
 */
export type WallZone = PlainWallZone | { kind: 'clock'; segments: readonly BirthplaceClockSegment[] }

/** Offset sources that come from the IANA zone's own rules (astro-core §4.2–4.4; dashas §1.2.2, §1.6). */
const IANA_OFFSET_SOURCES: ReadonlySet<OffsetSource> = new Set<OffsetSource>(['iana', 'iana-choice', 'iana-zoneLmt'])

/**
 * dashas §1.2.2 "Calendar zone `Z`" and §1.6 `birthPlace`: the chart's civil zone, the one implementation of the rule
 * (D24). The birthplace's clock when the time resolution carries one (`birthplaceClock`, SCOPE rulings 9 and 11: a
 * chart whose birthplace clock over time is not simply its IANA zone, in a time mode other than a fixed offset or LMT,
 * which keep the one clock the user chose); else the birth place's IANA zone when the chart is a zone chart
 * (`timeMode = "zone"`, or `"ishtakala"`, whose offset is read from the zone too: SCOPE ruling 13, its sunrise and later
 * dates on the birthplace's clock, never the birth's one offset), the offset used at birth came from that zone's rules
 * (`iana`, `iana-choice`, `iana-zoneLmt`) and, for a reopened chart with a pinned resolution, today's zone rules still
 * give that offset (`unpinned.drift` is not true); otherwise the fixed offset actually used (birthplace LMT, LMT mode, a
 * user or war-time-corrected offset, a pinned offset that today's rules no longer give).
 *
 * `null` when the time is not resolved (no offset was used): there is no birth instant to read, so no civil zone of
 * the chart. The engine's calendar zone (`dashaCalendarZone`, which adds `birthUtcMs`) is built on this rule, so a view
 * that displays in it reads every daśā instant in the zone the anniversaries were built in.
 */
export function chartWallZone(
  input: Pick<ChartInput, 'timeMode' | 'place'>,
  time: Pick<TimeResolution, 'offsetMinutes' | 'offsetSource' | 'unpinned' | 'birthplaceClock'>,
): WallZone | null {
  if (time.offsetMinutes !== null && time.birthplaceClock !== undefined && input.timeMode !== 'fixedOffset' && input.timeMode !== 'lmt') {
    return { kind: 'clock', segments: time.birthplaceClock }
  }
  // A pinned offset that today's rules contradict (astro-core §4.7 ZR-4 drift): the IANA zone would read the birth
  // instant at another wall time (23:45 IST pinned at +05:30, today's rules +06:30 → 00:45 the next day).
  const drift = time.unpinned?.drift === true
  const zoneChart = input.timeMode === 'zone' || input.timeMode === 'ishtakala'
  if (zoneChart && time.offsetSource !== null && IANA_OFFSET_SOURCES.has(time.offsetSource) && !drift) {
    return { kind: 'iana', zone: input.place.tz }
  }
  return time.offsetMinutes === null ? null : { kind: 'fixed', offsetMinutes: time.offsetMinutes }
}

/**
 * astro-core §4.4 LM-10 (`birthplaceClockOf`, src/engine/time/lmt.ts): the half-width of a birthplace clock's birth
 * segment. Where the offset a birth's record used is not the clock model's at the birth (a pinned saved birth, a reading
 * chosen in a gap), the engine's clock holds a `fixed` segment at that offset from `ms(b) − BIRTH_SEGMENT_MS`, then the
 * model again from `ms(b) + BIRTH_SEGMENT_MS`, `ms(b) = Date.parse(time.utcIso)`: the birth keeps its offset (SCOPE
 * ruling 11), and the second on either side holds the birth's JD UT1 read as UTC (|UT1 − UTC| < 0.9 s, astro-core §4.1).
 */
export const BIRTH_SEGMENT_MS = 1000

/**
 * display §9.6.0, SCOPE ruling 13 (last bullet): the clocks a birthplace kept, i.e. `segments` without the engine's
 * birth segment (`BIRTH_SEGMENT_MS`), the device for "the birth keeps its pinned offset" and no clock the place kept:
 * a `fixed` segment from `birthUtcMs − BIRTH_SEGMENT_MS` followed by one from `birthUtcMs + BIRTH_SEGMENT_MS`. Its
 * neighbours, which then read the same clock (the model resumes after the birth), are merged into the earlier one.
 * Any other list, or `birthUtcMs` null, is returned as it is. For naming a chart's clocks and for deciding whether a span
 * crosses a change of clock; an instant is still read on the full clock, so the birth reads its own segment.
 * Pinned Belfast 1900-06-01 12:00 at +0:00 (12:00:00Z): [−0:23:42 from null, −0:25:21 from 1880, +0:00 from 11:59:59Z,
 * −0:25:21 from 12:00:01Z, +0:34:39 from 1916-05-21, Europe/London from 1916-10-01] → [−0:23:42, −0:25:21 from 1880,
 * +0:34:39, Europe/London].
 */
export function keptClockSegments(segments: readonly BirthplaceClockSegment[], birthUtcMs: number | null): readonly BirthplaceClockSegment[] {
  if (birthUtcMs === null) return segments
  const i = segments.findIndex(
    (s, k) => s.kind === 'fixed' && s.fromUtcMs === birthUtcMs - BIRTH_SEGMENT_MS && segments[k + 1]?.fromUtcMs === birthUtcMs + BIRTH_SEGMENT_MS,
  )
  const before = segments[i - 1]
  const after = segments[i + 1]
  if (i < 1 || before === undefined || after === undefined) return segments
  const same = before.kind === 'zone' ? after.kind === 'zone' && after.zone === before.zone : after.kind === 'fixed' && after.offsetMinutes === before.offsetMinutes
  return [...segments.slice(0, i), ...segments.slice(same ? i + 2 : i + 1)]
}

/** display §9.6.0: the instant `jdUt` to the nearest millisecond since 1970-01-01T00:00Z. */
export function instantMs(jdUt: number): number {
  return Math.floor((jdUt - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5)
}

/**
 * display §9.6.0 `offMs`: the zone's offset at the UTC millisecond `ms`, in integer ms east of UTC. A birthplace clock
 * reads the segment in force at `ms` (`clockSegmentAt`); UTC for an empty clock.
 */
export function zoneOffsetMs(zone: WallZone, ms: number): number {
  if (zone.kind === 'clock') {
    const s = clockSegmentAt(zone.segments, ms)
    if (s === null) return 0
    return s.kind === 'zone' ? Math.round(60000 * zoneOffsetMinutes(s.zone, ms)) : Math.round(60000 * s.offsetMinutes)
  }
  return zone.kind === 'iana' ? Math.round(60000 * zoneOffsetMinutes(zone.zone, ms)) : Math.round(60000 * zone.offsetMinutes)
}

/** display §9.6.0: wall time of `jdUt` in `zone` as UTC-encoded integer ms (`ms + offMs`). */
export function wallMs(jdUt: number, zone: WallZone): number {
  const ms = instantMs(jdUt)
  if (!Number.isFinite(ms)) throw new RangeError(`instant out of range (jdUt ${jdUt})`)
  return ms + zoneOffsetMs(zone, ms)
}

/** UTC-encoded integer wall milliseconds → wall parts (`second` carries the milliseconds as a fraction). */
export function wallPartsOfWallMs(w: number): WallParts {
  const D = Math.floor(w / MS_PER_DAY)
  const t = w - D * MS_PER_DAY // [0, 86 400 000)
  const c = civilFromDays(D)
  const hour = Math.floor(t / 3_600_000)
  const minute = Math.floor((t - hour * 3_600_000) / 60_000)
  const msOfMinute = t - hour * 3_600_000 - minute * 60_000
  const sec = Math.floor(msOfMinute / 1000)
  return { year: c.year, month: c.month, day: c.day, hour, minute, second: sec + (msOfMinute - sec * 1000) / 1000 }
}

/**
 * display §9.6.0: wall-clock parts of `jdUt` in `zone`, from the instant rounded to the nearest millisecond (a JD near
 * 2.4e6 resolves ~40 µs, so an instant entered at a whole second converts back up to that much below itself; the
 * previous floor rule showed the previous second for 48.9% of whole-second instants). Fields are truncated on display.
 * The JD is read as UTC: an engine JD UT is UT1, which differs from UTC by up to about 1 s (0 before 1972; measured at
 * most 1.0007 s, in 2030, where Swiss Ephemeris extrapolates past its last IERS value; dashas §1.2.2 "UT1 and UTC"),
 * except the `calendarYear` anniversaries, which the engine anchors to the birth's UTC millisecond so that they read as
 * the birth wall time (dashas §1.2.2).
 * 2461381.9380439813 UTC → 2026-12-07 10:30:47; 2447892.2604166665 Asia/Kathmandu → 1990-01-01 00:00:00.
 */
export function wallPartsAt(jdUt: number, zone: WallZone): WallParts {
  return wallPartsOfWallMs(wallMs(jdUt, zone))
}

/** The civil date of `jdUt` in `zone` (display §9.6.0). */
export function wallDateAt(jdUt: number, zone: WallZone): CivilDate {
  return civilFromDays(Math.floor(wallMs(jdUt, zone) / MS_PER_DAY))
}

/** display §9.6.2 `civilDays(a, b)` = dayIndex(date of b) − dayIndex(date of a) in `zone`: an exact integer, may be negative. */
export function civilDays(jdA: number, jdB: number, zone: WallZone): number {
  return Math.floor(wallMs(jdB, zone) / MS_PER_DAY) - Math.floor(wallMs(jdA, zone) / MS_PER_DAY)
}

// ---------------------------------------------------------------------------------------------------
// Clock, date and pañcāṅga times
// ---------------------------------------------------------------------------------------------------

export interface TimeFormatOptions {
  clock?: '24h' | '12h'
  showSeconds?: boolean
  numerals?: Numerals
}

/** display §9.6: HH:MM[:SS], truncated; 12h clock gives "12:05 AM" / "12:00 PM". */
export function formatClock(p: Pick<WallParts, 'hour' | 'minute' | 'second'>, opts: TimeFormatOptions = {}): string {
  const sec = Math.trunc(p.second)
  const secPart = opts.showSeconds ? `:${pad2(sec)}` : ''
  let out: string
  if ((opts.clock ?? '24h') === '12h') {
    const ampm = p.hour < 12 ? 'AM' : 'PM'
    const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12
    out = `${pad2(h12)}:${pad2(p.minute)}${secPart} ${ampm}`
  } else {
    out = `${pad2(p.hour)}:${pad2(p.minute)}${secPart}`
  }
  return toNumerals(out, opts.numerals ?? 'latin')
}

/**
 * astro-core §4.4 LM-8 `F(m)`, an offset from UTC in minutes as every engine message writes it: the sign `+`, or `−`
 * (U+2212) when m < 0, then two-digit hours and minutes, then `:ss` only when the seconds are not 0, from
 * Sec = floor(|m|·60 + 0.5) (a clock setting, to the nearest second): `+05:30`, `−00:25:21`, `+12:32:56`. It is the
 * chart header's form (DESIGN §4 `UTC+05:30`), so a message and the header beside it write one offset alike.
 */
export function formatUtcOffsetBody(minutes: number): string {
  const total = Math.floor(Math.abs(minutes) * 60 + 0.5)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${minutes < 0 ? '−' : '+'}${pad2(h)}:${pad2(m)}${s !== 0 ? `:${pad2(s)}` : ''}`
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * display §9.6 panchanga times past midnight. `panchangaDay` is the civil date ("YYYY-MM-DD") of the sunrise that
 * starts the panchanga day. `next-day-date` → "04:12, Dec 08"; `extended-24h` → "28:12".
 */
export function formatPanchangaTime(
  p: WallParts,
  panchangaDay: string,
  pastMidnight: 'next-day-date' | 'extended-24h',
  opts: TimeFormatOptions = {},
): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(panchangaDay)
  if (!m) throw new RangeError(`bad panchanga day: ${panchangaDay}`)
  const dayDiff = dayIndex(p.year, p.month, p.day) - dayIndex(Number(m[1]), Number(m[2]), Number(m[3]))
  if (dayDiff === 0) return formatClock(p, opts)
  if (pastMidnight === 'extended-24h' && dayDiff > 0) {
    const sec = Math.trunc(p.second)
    const out = `${pad2(p.hour + 24 * dayDiff)}:${pad2(p.minute)}${opts.showSeconds ? `:${pad2(sec)}` : ''}`
    return toNumerals(out, opts.numerals ?? 'latin')
  }
  const mon = MONTH_ABBR[p.month - 1] ?? '?'
  return `${formatClock(p, opts)}, ${mon} ${toNumerals(pad2(p.day), opts.numerals ?? 'latin')}`
}

/** Format a date per `display.format.date`. */
export function formatDate(p: Pick<WallParts, 'year' | 'month' | 'day'>, style: 'iso' | 'dmy' | 'mdy', numerals: Numerals = 'latin'): string {
  const y = String(p.year).padStart(4, '0')
  const mo = pad2(p.month)
  const d = pad2(p.day)
  const out = style === 'iso' ? `${y}-${mo}-${d}` : style === 'dmy' ? `${d}-${mo}-${y}` : `${mo}-${d}-${y}`
  return toNumerals(out, numerals)
}

/**
 * Wall-clock parts of a UT instant at a fixed offset (minutes east of UTC): `wallPartsAt(jdUt, { kind: 'fixed',
 * offsetMinutes })`, display §9.6.0 (nearest millisecond, the offset rounded to whole ms). Until E14 fix round 3 this
 * was the floor rule, which read an anniversary built on an offset with a fraction of a millisecond (LMT, 4 × longitude)
 * 1 ms early half the time, i.e. on the previous date for a midnight birth, on the surfaces that read through the
 * renderer's `wallParts` (time bar, inspector, current daśā) while the Daśā tree (`wallPartsAt`) read it right.
 * @deprecated call `wallPartsAt` directly.
 */
export function jdUtToWallPartsFixed(jdUt: number, offsetMinutes: number): WallParts {
  return wallPartsAt(jdUt, { kind: 'fixed', offsetMinutes })
}

// ---------------------------------------------------------------------------------------------------
// Durations in daśā years (display §9.6.1; dashas §1.7)
// ---------------------------------------------------------------------------------------------------

/**
 * display §9.6.1 ε = 1e-6 d (0.0864 s): absorbs the float error of a year-offset difference (≲ 1e-13 y) or of a JD
 * difference (≲ 1e-9 d), far below one displayed day, so a genuinely shorter period is never rounded up. A
 * Vimśottarī Ketu MD of exactly 7 years computed as a JD difference is 6.999999999999624 years; it prints `7y 0m 0d`.
 */
export const DURATION_EPSILON_DAYS = 1e-6

/** A daśā duration split into years, months of Y/12 days and days; `dayFraction` ∈ [0, 1) is the rest of the day. */
export interface Ymd {
  years: number
  months: number
  days: number
  dayFraction: number
}

/**
 * display §9.6.1 `ymdFromYears(L, Y)`: Lp = L + ε/Y; y = floor(Lp); r = (Lp − y)·12; m = floor(r); f = (r − m)·(Y/12);
 * d = floor(f). `Lp − y` and `r − m` are exact (Sterbenz), so 0 ≤ m ≤ 11 and 0 ≤ d < Y/12 hold without clamps.
 * L ≥ 0 is the nominal length in daśā years (dashas §1.7), Y = `DashaTree.yearDays`.
 * PVR Ex. 50: L = 2.24875, Y = 360 → 2y 2m 29d, dayFraction 0.550001 (33 ghaṭī).
 */
export function ymdFromYears(L: number, Y: number): Ymd {
  if (!(L >= 0) || !Number.isFinite(L)) throw new RangeError(`duration must be finite and ≥ 0, got ${L}`)
  if (!(Y > 0) || !Number.isFinite(Y)) throw new RangeError(`year length must be finite and > 0, got ${Y}`)
  const Lp = L + DURATION_EPSILON_DAYS / Y
  const y = Math.floor(Lp)
  const r = (Lp - y) * 12
  const m = Math.floor(r)
  const f = (r - m) * (Y / 12)
  const d = Math.floor(f)
  return { years: y, months: m, days: d, dayFraction: f - d }
}

/** display §9.6.1 `ymdFromDays(D, Y) = ymdFromYears(D / Y, Y)`: a length given in days. */
export function ymdFromDays(D: number, Y: number): Ymd {
  return ymdFromYears(D / Y, Y)
}

/** `compact` (DEFAULT; DESIGN §2): leading zero units omitted, inner zeros kept. `full`: always `{y}y {m}m {d}d`. */
export type DurationForm = 'compact' | 'full'

export interface DurationFormatOptions {
  form?: DurationForm
  numerals?: Numerals
}

/**
 * display §9.6.1 forms of a Y-M-D (or calendar) difference: compact `20y 0m 0d`, `3y 0m 4d`, `10m 0d`, `4m 16d`, `27d`;
 * full `0y 10m 0d`.
 */
export function formatYmd(v: Pick<Ymd, 'years' | 'months' | 'days'>, opts: DurationFormatOptions = {}): string {
  const full = (opts.form ?? 'compact') === 'full'
  const out =
    full || v.years > 0 ? `${v.years}y ${v.months}m ${v.days}d` : v.months > 0 ? `${v.months}m ${v.days}d` : `${v.days}d`
  return toNumerals(out, opts.numerals ?? 'latin')
}

/**
 * display §9.6.1 under one day: clock units from the actual elapsed time E (days). S = floor((E + ε)·86400);
 * S ≥ 3600 → `{H}h {MM}m`; S ≥ 60 → `{M}m {SS}s`; else `{s}s` (MM, SS zero-padded, the leading unit not).
 * Su⁴ 0.273942272253 d → `6h 34m`; Su⁵ → `19m 43s`; Ke⁵ → `42m 37s`. Never `0d`.
 */
export function formatClockDuration(elapsedDays: number, numerals: Numerals = 'latin'): string {
  const S = Math.max(0, Math.floor((elapsedDays + DURATION_EPSILON_DAYS) * 86_400))
  const H = Math.floor(S / 3600)
  const M = Math.floor((S % 3600) / 60)
  const s = S % 60
  const out = S >= 3600 ? `${H}h ${pad2(M)}m` : S >= 60 ? `${M}m ${pad2(s)}s` : `${s}s`
  return toNumerals(out, numerals)
}

/**
 * display §9.6.1 / dashas §1.7: a daśā duration from its nominal length `L` in years (`endYearsFromBirth −
 * startYearsFromBirth` of a period, or `balanceYears`) and the tree's `yearDays`. Whole numbers snap (`20y 0m 0d`,
 * Mo/Mo `10m 0d`) under every year length, including `calendarYear` and `trueSolarSidereal`. A length under one day
 * prints in clock units from the actual elapsed days `elapsedDays` (`endJdUt − startJdUt`; default `L × Y`).
 */
export function formatDashaDuration(L: number, yearDays: number, opts: DurationFormatOptions & { elapsedDays?: number } = {}): string {
  const v = ymdFromYears(L, yearDays)
  if (v.years === 0 && v.months === 0 && v.days === 0) return formatClockDuration(opts.elapsedDays ?? L * yearDays, opts.numerals)
  return formatYmd(v, opts)
}

/** The fields of a daśā period (dashas §0.5) its duration is read from. */
export interface DashaPeriodSpan {
  startJdUt: number
  endJdUt: number
  startYearsFromBirth: number
  endYearsFromBirth: number
}

/**
 * display §9.6.1 / dashas §1.7: the duration of a daśā period, the one call a view makes for a period (Daśā tree,
 * inspector, time bar, tooltips): `formatDashaDuration(endYearsFromBirth − startYearsFromBirth, yearDays, {elapsedDays:
 * endJdUt − startJdUt})` with `yearDays = DashaTree.yearDays`. A 20-year mahādaśā prints `20y 0m 0d` under every year
 * length, including `calendarYear` (7304 or 7305 civil days) and `trueSolarSidereal`. For the balance at birth use
 * `formatDashaDuration(tree.balanceYears, tree.yearDays)`.
 */
export function formatDashaPeriodDuration(p: DashaPeriodSpan, yearDays: number, opts: DurationFormatOptions = {}): string {
  return formatDashaDuration(p.endYearsFromBirth - p.startYearsFromBirth, yearDays, { ...opts, elapsedDays: p.endJdUt - p.startJdUt })
}

/** dashas §1.7 optional split of `dayFraction` (savana) into ghaṭī (1/60 day) and pala (1/60 ghaṭī), truncated. */
export function ghatiPalaOfDayFraction(fd: number): { ghati: number; pala: number } {
  const g = fd * 60
  const ghati = Math.floor(g)
  return { ghati, pala: Math.floor((g - ghati) * 60) }
}

/**
 * Legacy days-based split: `ymdFromDays` without `dayFraction`. D = 4000.5, Y = 365.25 → {10, 11, 13}; Y = 360 →
 * {11, 1, 10}.
 * @deprecated for daśā periods (dashas §1.7, display §9.6.1): a JD difference is not a whole number of daśā years under
 * `calendarYear` or `trueSolarSidereal` (a 20-year MD prints `19y 11m 30d`). Use `ymdFromYears` with the nominal length
 * in years, or `formatDashaPeriodDuration` / `formatDashaDuration`.
 */
export function durationYmd(days: number, yearDays: number): { years: number; months: number; days: number } {
  const v = ymdFromDays(days, yearDays)
  return { years: v.years, months: v.months, days: v.days }
}

/**
 * display §9.6.1 full form of a length in days (aligned columns, exports): `10y 11m 13d`, `0y 10m 0d`.
 * @deprecated for daśā periods (see `durationYmd`): use `formatDashaPeriodDuration(p, yearDays, { form: 'full' })`, or
 * `formatDashaDuration(L, yearDays, { form: 'full' })` for a balance.
 */
export function formatDurationYmd(days: number, yearDays: number, numerals: Numerals = 'latin'): string {
  return formatYmd(ymdFromDays(days, yearDays), { form: 'full', numerals })
}

/**
 * A period's duration from a length in days (a JD difference), compact form, clock units under one day (display
 * §9.6.1).
 * @deprecated for daśā periods: under `calendarYear` and `trueSolarSidereal` a JD difference is not a whole number of
 * daśā years, so a 20-year MD of 7304 civil days prints `19y 11m 30d` (dashas §1.7). Use
 * `formatDashaPeriodDuration(p, tree.yearDays)`, and `formatDashaDuration(tree.balanceYears, tree.yearDays)` for the
 * balance.
 */
export function formatPeriodDuration(days: number, yearDays: number, numerals: Numerals = 'latin'): string {
  const v = ymdFromDays(days, yearDays)
  if (v.years === 0 && v.months === 0 && v.days === 0) return formatClockDuration(days, numerals)
  return formatYmd(v, { numerals })
}

// ---------------------------------------------------------------------------------------------------
// Calendar differences, countdowns, time left (display §9.6.2, §9.6.3)
// ---------------------------------------------------------------------------------------------------

/** display §9.6.2 output of a calendar difference (compact by default): `1y 10m 19d`, `3m 9d`, `9d`. */
export function formatCalDiff(v: CalendarDiff, opts: DurationFormatOptions = {}): string {
  return formatYmd(v, opts)
}

/** display §9.6.3 sub-day countdown clock: `{H}h {MM}m` (S ≥ 3600), `{M}m` (S ≥ 60), else `<1m`; truncated. */
function countdownClock(S: number): string {
  if (S >= 3600) return `${Math.floor(S / 3600)}h ${pad2(Math.floor((S % 3600) / 60))}m`
  if (S >= 60) return `${Math.floor(S / 60)}m`
  return '<1m'
}

export interface CountdownOptions {
  /** Home "Coming up" and the Daśā tree status column: `in 1y 2m` from one calendar year on (display §9.6.3). */
  yearsMonths?: boolean
  numerals?: Numerals
}

/**
 * display §9.6.3 `formatCountdown(now, target, zone)` (DESIGN §2 "Countdowns", SCOPE ruling 12): under 24 h of elapsed
 * time the clock form `in 13h 42m` / `in 49m` / `in <1m` (truncated), also across midnight; from 24 h on the civil days
 * in `zone`, the chart's clock (`in 2 d`); `… ago` for the past; `exact` = `{D}d {H}h {MM}m {SS}s from now|ago` for the
 * `title`.
 */
export function formatCountdown(nowJd: number, targetJd: number, zone: WallZone, opts: CountdownOptions = {}): { text: string; exact: string } {
  const delta = targetJd - nowJd
  const S = Math.floor((Math.abs(delta) + DURATION_EPSILON_DAYS) * 86_400)
  const c = civilDays(nowJd, targetJd, zone)
  const future = delta > 0
  let text: string
  // Clock form under 24 h (SCOPE ruling 12), on the same civil date (c = 0), and for a civil day count of the other
  // sign than Δ (a clock set back across midnight makes a later instant show an earlier date).
  if (S < 86_400 || c === 0 || c > 0 !== future) {
    text = future ? `in ${countdownClock(S)}` : `${countdownClock(S)} ago`
  } else {
    let ym: CalendarDiff | null = null
    if (opts.yearsMonths) {
      const a = wallDateAt(nowJd, zone)
      const b = wallDateAt(targetJd, zone)
      const d = future ? calDiff(a, b) : calDiff(b, a)
      if (d.years >= 1) ym = d
    }
    const body = ym !== null ? `${ym.years}y ${ym.months}m` : `${Math.abs(c)} d`
    text = future ? `in ${body}` : `${body} ago`
  }
  const D = Math.floor(S / 86_400)
  const H = Math.floor((S % 86_400) / 3600)
  const exact = `${D}d ${H}h ${pad2(Math.floor((S % 3600) / 60))}m ${pad2(S % 60)}s ${future ? 'from now' : 'ago'}`
  const n = opts.numerals ?? 'latin'
  return { text: toNumerals(text, n), exact: toNumerals(exact, n) }
}

/**
 * display §9.6.3 `formatLeft(now, end, zone)`: time left of a running period on the calendar (the prototype's
 * `leftCal`). `null` if end ≤ now; under 24 h the clock form `13h 42m`, `49m`, `<1m` (truncated; SCOPE ruling 12, as its
 * countdown reads), also when the end is after midnight, never the prototype's `0d`; from 24 h on, when the end's date
 * is later, compact `calDiff(now date, end date)` (`3m 9d`, `1y 10m 19d`, `1d`), else the clock form.
 */
export function formatLeft(nowJd: number, endJd: number, zone: WallZone, numerals: Numerals = 'latin'): string | null {
  if (!(endJd > nowJd)) return null
  const S = Math.floor((endJd - nowJd + DURATION_EPSILON_DAYS) * 86_400)
  const a = wallDateAt(nowJd, zone)
  const b = wallDateAt(endJd, zone)
  if (S >= 86_400 && dayIndex(b.year, b.month, b.day) > dayIndex(a.year, a.month, a.day)) return formatYmd(calDiff(a, b), { numerals })
  return toNumerals(countdownClock(S), numerals)
}

// ---------------------------------------------------------------------------------------------------
// Elapsed share and decimal days (display §9.6.4)
// ---------------------------------------------------------------------------------------------------

/** display §9.6.4: clamp((now − start)/(end − start), 0, 1); `null` for a zero-length period. */
export function elapsedFraction(nowJd: number, startJd: number, endJd: number): number | null {
  const span = endJd - startJd
  if (!(span > 0)) return null
  const f = (nowJd - startJd) / span
  return f < 0 ? 0 : f > 1 ? 1 : f
}

function checkDecimals(k: number): void {
  if (!Number.isInteger(k) || k < 0 || k > 9) throw new RangeError(`decimals must be an integer 0 … 9, got ${k}`)
}

/** `n / 10^k` printed with exactly k decimals, n a non-negative integer (no float formatting involved). */
function fixedFromScaled(n: number, k: number): string {
  if (k === 0) return String(n)
  const scale = 10 ** k
  const i = Math.floor(n / scale)
  return `${i}.${String(n - i * scale).padStart(k, '0')}`
}

/**
 * display §9.6.4 percent, truncated: floor(100·f·10^k + 1e-9)/10^k with exactly k decimals and `%`.
 * f = 0.29 → `29%` (k 0), `29.00%` (k 2); f = 0.166, k 2 → `16.60%`.
 */
export function formatPercent(f: number, k = 0, numerals: Numerals = 'latin'): string {
  if (!(f >= 0 && f <= 1)) throw new RangeError(`elapsed fraction must lie in [0, 1], got ${f}`)
  checkDecimals(k)
  const n = Math.floor(100 * f * 10 ** k + 1e-9)
  return toNumerals(`${fixedFromScaled(n, k)}%`, numerals)
}

/** display §9.6.4 `formatDays(D, k)`: floor((D + ε)·10^k)/10^k with k decimals and ` d`; 1034.893… → `1034.89 d`. */
export function formatDays(D: number, k = 2, numerals: Numerals = 'latin'): string {
  if (!(D >= 0) || !Number.isFinite(D)) throw new RangeError(`days must be finite and ≥ 0, got ${D}`)
  checkDecimals(k)
  const n = Math.floor((D + DURATION_EPSILON_DAYS) * 10 ** k)
  return toNumerals(`${fixedFromScaled(n, k)} d`, numerals)
}

// ---------------------------------------------------------------------------------------------------
// Ghaṭī / pala, timeline (display §9.6)
// ---------------------------------------------------------------------------------------------------

/**
 * display §9.6 ghaṭī/pala from elapsed seconds: S = floor(sec); gh = floor(S/1440); pa = floor((S mod 1440)/24);
 * vipala = floor((S mod 24)/0.4). 11400 s → 7 gh 55 pa.
 */
export function ghatiPala(elapsedSeconds: number): { ghati: number; pala: number; vipala: number } {
  const s = Math.floor(elapsedSeconds)
  return {
    ghati: Math.floor(s / 1440),
    pala: Math.floor((s % 1440) / 24),
    vipala: Math.floor((s % 24) / 0.4),
  }
}

export function formatGhati(elapsedSeconds: number, numerals: Numerals = 'latin'): string {
  const g = ghatiPala(elapsedSeconds)
  return toNumerals(`${g.ghati} gh ${g.pala} pa`, numerals)
}

/** display §9.6 timeline: x(jd) = x0 + W·(jd − jd0)/(jd1 − jd0). */
export function timelineX(jd: number, x0: number, width: number, jd0: number, jd1: number): number {
  return x0 + (width * (jd - jd0)) / (jd1 - jd0)
}
