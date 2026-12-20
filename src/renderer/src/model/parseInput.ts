/**
 * Intake text readers (plan I1; plan-redesign §3.10; decision D34). Every field of the intake sheet accepts the forms
 * people write and reads them into one value, or says in one sentence what to write instead. Each reader returns a
 * `Reading`: nothing typed, the value read, or that sentence. Pure and DOM-free: calendar arithmetic and text only, no
 * astrology (D24) and no zone offsets (D35: every offset the intake shows comes from the engine's `resolveTime`).
 *
 * - Dates: `1987-08-23`, `23 Aug 1987`, `Aug 23, 1987`, `23rd of August 1987`, and slashed, dotted or dashed
 *   numbers `23/08/1987` or `08/23/1987`. When both orders give a real date the order comes from
 *   `display.format.dateOrder`; when only one does, that one is read (and said). A weekday may lead or trail
 *   (`Sunday, 23 August 1987`) and must agree. Years are written in full. Proleptic Gregorian, astro-core §1.3 range.
 * - Times: `04:52`, `04:52:30`, `4:52 am`, `4.52 p.m.`, `0452`, `noon`. Seconds are whole (D34).
 * - Latitude and longitude: decimal (`13.0878`, `-8.396`) or degrees, minutes and seconds (`13°05′16″N`,
 *   `13 5 16 N`, `80 17 E`, `13°05.27′N`), with N/S/E/W or a sign (not both).
 * - A latitude and longitude pasted together into the place field: `13.0878, 80.2785`, `13°05′16″N 80°16′42″E`.
 * - UTC offsets (`+05:30`, `UTC−4`, `+0530`, `+05:53:20`), elevations (`6`, `6 m`), IANA time zones, ghaṭīs and
 *   vighaṭīs.
 * Devanagari and full-width digits, Unicode minus signs and curly quotes are read as their ASCII forms.
 */
import { dayIndex, daysInMonth, formatTruncated } from '@shared/format'
import { CIVIL_DATE_MAX, CIVIL_DATE_MIN } from '@shared/constants'
import { isValidZone } from '@shared/tz'
import type { CivilDate, DisplaySettings } from '@shared/types'
import { degMinSec } from './format'

/** What a field's text reads as: nothing typed, a value, or one sentence saying what to write instead. */
export type Reading<T> = { kind: 'empty' } | { kind: 'ok'; value: T } | { kind: 'error'; message: string }

const EMPTY: { kind: 'empty' } = { kind: 'empty' }
const ok = <T>(value: T): { kind: 'ok'; value: T } => ({ kind: 'ok', value })
const fail = (message: string): { kind: 'error'; message: string } => ({ kind: 'error', message })

/** The value of a reading, or null when it is empty or an error. */
export function valueOf<T>(r: Reading<T>): T | null {
  return r.kind === 'ok' ? r.value : null
}

/**
 * Full-width forms to ASCII, Devanagari digits to ASCII digits, hyphens, the en dash and the minus sign to `-`,
 * zero-width characters removed and every other kind of space made a plain space; then trimmed.
 */
function norm(s: string): string {
  return s
    .replace(/[\uFF01-\uFF5E]/g, (c) => c.normalize('NFKC'))
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[\u2212\u2010-\u2013\uFE63]/g, '-')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .trim()
}

// ---------------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------------

export type DateOrder = DisplaySettings['format']['dateOrder']
/** The order of day, month and year the text was read in. */
export type DateFieldOrder = 'ymd' | 'dmy' | 'mdy'

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

export interface DateReading {
  date: CivilDate
  order: DateFieldOrder
  /**
   * Why that order:
   * - `year-first`: four digits first (`1987-08-23`);
   * - `month-name`: the month is written as a word;
   * - `unambiguous`: day and month are the same number, or the other order is not a date;
   * - `setting`: both orders are real dates and differ, so `display.format.dateOrder` decided (`alternative` holds the
   *   other reading);
   * - `forced`: the setting's order is not a date (`03/15/1980` under day-first) and the other order is.
   */
  basis: 'year-first' | 'month-name' | 'unambiguous' | 'setting' | 'forced'
  /** The date the other order gives, when `basis` is `setting`; else null. */
  alternative: CivilDate | null
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number
}

/** Weekday of a proleptic Gregorian date, 0 = Sunday (1970-01-01 was a Thursday). */
export function weekdayOf(d: CivilDate): number {
  return (((dayIndex(d.year, d.month, d.day) + 4) % 7) + 7) % 7
}

/** `Sunday, 23 August 1987`. */
export function longDateText(d: CivilDate): string {
  return `${WEEKDAY_NAMES[weekdayOf(d)]}, ${d.day} ${MONTH_NAMES[d.month - 1]} ${d.year}`
}

/** `day-month-year` for `dmy`. */
export function orderText(order: DateFieldOrder): string {
  return order === 'ymd' ? 'year-month-day' : order === 'dmy' ? 'day-month-year' : 'month-day-year'
}

/** `1 February 1800` (no weekday). */
function plainDateText(d: CivilDate): string {
  return `${d.day} ${MONTH_NAMES[d.month - 1]} ${d.year}`
}

/** A unique prefix of at least `min` letters of one of `names` (case-insensitive) → its index, else -1. */
function prefixIndex(word: string, names: readonly string[], min: number): number {
  if (word.length < min) return -1
  const hits = names.flatMap((n, i) => (n.toLowerCase().startsWith(word) ? [i] : []))
  return hits.length === 1 ? (hits[0] as number) : -1
}

const DATE_HELP = 'Write a date like 23 Aug 1987, 1987-08-23 or 23/08/1987.'
const YEAR_HELP = 'Write the year in full, e.g. 1987.'
export const DATE_RANGE_MESSAGE = `Dates from ${plainDateText(CIVIL_DATE_MIN)} to ${plainDateText(CIVIL_DATE_MAX)} are supported.`

/** Null when (y, m, d) is a real Gregorian date, else what is wrong with it. */
function dateProblem(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12) return `There is no month ${m}.`
  if (d < 1) return 'Days are numbered from 1.'
  const dim = daysInMonth(y, m)
  if (d <= dim) return null
  return m === 2 && d === 29 ? `${y} is not a leap year: February ${y} has 28 days.` : `${MONTH_NAMES[m - 1]} ${y} has ${dim} days.`
}

const key = (d: CivilDate): number => d.year * 10000 + d.month * 100 + d.day

/** astro-core §1.3: the supported civil-date range, inclusive. */
export function inSupportedRange(d: CivilDate): boolean {
  return key(d) >= key(CIVIL_DATE_MIN) && key(d) <= key(CIVIL_DATE_MAX)
}

/**
 * Read a typed date (see the module comment). `order` (`display.format.dateOrder`) decides between day-first and
 * month-first only when both readings are real, different dates.
 */
export function parseDateText(text: string, order: DateOrder): Reading<DateReading> {
  let t = norm(text).toLowerCase()
  if (t === '') return EMPTY
  if (/\d\s*:\s*\d/.test(t)) return fail('Enter only the date here: the time has its own field.')
  t = t
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    .replace(/\bof\b/g, ' ')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
  let tokens = t.split(/[\s,/.-]+/).filter(Boolean)
  let weekday: number | null = null
  for (const at of [0, tokens.length - 1]) {
    const w = tokens[at]
    if (tokens.length > 3 && w !== undefined && /^[a-z]+$/.test(w)) {
      const i = prefixIndex(w, WEEKDAY_NAMES, 2)
      if (i >= 0) {
        weekday = i
        tokens = tokens.filter((_, k) => k !== at)
        break
      }
    }
  }
  if (tokens.length !== 3 || tokens.some((x) => !/^(\d+|[a-z]+)$/.test(x))) return fail(DATE_HELP)
  const words = tokens.flatMap((x, i) => (/^[a-z]/.test(x) ? [i] : []))
  let y: number
  let m: number
  let d: number
  let fieldOrder: DateFieldOrder
  let basis: DateReading['basis']
  let alternative: CivilDate | null = null
  const digits = (i: number): number => (tokens[i] as string).length
  const n = (i: number): number => Number(tokens[i])

  if (words.length === 1) {
    const p = words[0] as number
    const month = prefixIndex(tokens[p] as string, MONTH_NAMES, 3)
    if (month < 0) return fail(prefixIndex(tokens[p] as string, WEEKDAY_NAMES, 2) >= 0 ? DATE_HELP : `‘${tokens[p]}’ is not a month.`)
    m = month + 1
    basis = 'month-name'
    if (p === 0) {
      // Aug 23 1987
      if (digits(1) > 2) return fail(DATE_HELP)
      if (digits(2) !== 4) return fail(digits(2) <= 2 ? YEAR_HELP : DATE_HELP)
      ;[d, y, fieldOrder] = [n(1), n(2), 'mdy']
    } else if (p === 1 && digits(0) === 4) {
      // 1987 Aug 23
      if (digits(2) > 2) return fail(DATE_HELP)
      ;[y, d, fieldOrder] = [n(0), n(2), 'ymd']
    } else if (p === 1) {
      // 23 Aug 1987
      if (digits(0) > 2) return fail(DATE_HELP)
      if (digits(2) !== 4) return fail(digits(2) <= 2 ? YEAR_HELP : DATE_HELP)
      ;[d, y, fieldOrder] = [n(0), n(2), 'dmy']
    } else {
      return fail(DATE_HELP)
    }
  } else if (words.length === 0) {
    if (digits(0) === 4 && digits(1) <= 2 && digits(2) <= 2) {
      ;[y, m, d, fieldOrder, basis] = [n(0), n(1), n(2), 'ymd', 'year-first']
    } else if (digits(0) <= 2 && digits(1) <= 2 && digits(2) === 4) {
      y = n(2)
      const [a, b] = [n(0), n(1)]
      const mine = order === 'dmy' ? { d: a, m: b } : { d: b, m: a }
      const other = order === 'dmy' ? { d: b, m: a } : { d: a, m: b }
      const mineBad = dateProblem(y, mine.m, mine.d)
      const otherBad = dateProblem(y, other.m, other.d)
      if (mineBad === null) {
        ;[d, m, fieldOrder] = [mine.d, mine.m, order]
        if (otherBad === null && a !== b) {
          basis = 'setting'
          alternative = { year: y, month: other.m, day: other.d }
        } else {
          basis = 'unambiguous'
        }
      } else if (otherBad === null) {
        ;[d, m, fieldOrder, basis] = [other.d, other.m, order === 'dmy' ? 'mdy' : 'dmy', 'forced']
      } else {
        return fail(mineBad)
      }
    } else if (digits(0) <= 2 && digits(1) <= 2 && digits(2) <= 2) {
      return fail(YEAR_HELP)
    } else {
      return fail(DATE_HELP)
    }
  } else {
    return fail(DATE_HELP)
  }

  const problem = dateProblem(y, m, d)
  if (problem !== null) return fail(problem)
  const date: CivilDate = { year: y, month: m, day: d }
  const wd = weekdayOf(date)
  if (weekday !== null && weekday !== wd) return fail(`${plainDateText(date)} is a ${WEEKDAY_NAMES[wd]}, not a ${WEEKDAY_NAMES[weekday]}.`)
  if (!inSupportedRange(date)) return fail(DATE_RANGE_MESSAGE)
  return ok({ date, order: fieldOrder, basis, alternative, weekday: wd })
}

// ---------------------------------------------------------------------------------------------------
// Times
// ---------------------------------------------------------------------------------------------------

export interface ClockTime {
  /** 0..23 */
  hour: number
  /** 0..59 */
  minute: number
  /** 0..59, whole (D34) */
  second: number
}

export interface TimeReading extends ClockTime {
  /** `12h` when written with am/pm (or as `noon`). */
  clock: '12h' | '24h'
  /** Whether seconds were written. */
  withSeconds: boolean
}

/** D34: the engine takes whole seconds only (astro-core §4.1). */
export const SECONDS_MESSAGE = 'Seconds must be whole (0–59).'
const TIME_HELP = 'Write a time like 04:52, 4:52 am or 04:52:30.'

/** `04:52:00`. */
export function clockText(t: ClockTime): string {
  const p = (x: number): string => String(x).padStart(2, '0')
  return `${p(t.hour)}:${p(t.minute)}:${p(t.second)}`
}

/** Read a typed wall-clock time (see the module comment). */
export function parseTimeText(text: string): Reading<TimeReading> {
  let t = norm(text).toLowerCase().replace(/\s+/g, ' ')
  if (t === '') return EMPTY
  t = t.replace(/\b([ap])\s?\.?\s?m\b\.?$/, '$1m')
  if (t === 'noon' || t === '12 noon') return ok({ hour: 12, minute: 0, second: 0, clock: '12h', withSeconds: false })
  if (t === 'midnight' || t === '12 midnight') return fail('‘Midnight’ is ambiguous: enter 00:00 on the date of the day that begins.')
  let h: string
  let mi: string | undefined
  let s: string | undefined
  let frac: string | undefined
  let half: string | undefined
  const sep = /^(\d{1,2})(?:\s*[:.h]\s*(\d{1,2})(?:\s*[:.]\s*(\d{1,2})([.,]\d+)?)?)?\s*(am|pm|a|p)?$/.exec(t)
  const compact = /^(\d{2})(\d{2})(\d{2})?\s*(am|pm|a|p)?$/.exec(t)
  if (compact) [h, mi, s, half] = [compact[1] as string, compact[2], compact[3], compact[4]]
  else if (sep) [h, mi, s, frac, half] = [sep[1] as string, sep[2], sep[3], sep[4], sep[5]]
  else return fail(/\d+[.,]\d+$/.test(t) && /:.*:/.test(t) ? SECONDS_MESSAGE : TIME_HELP)
  if (mi === undefined && half === undefined) return fail(`Add the minutes, e.g. ${h}:00.`)
  if (mi !== undefined && mi.length !== 2) return fail(`Write minutes with two digits, e.g. ${h}:0${mi}.`)
  if (frac !== undefined) return fail(SECONDS_MESSAGE)
  if (s !== undefined && s.length !== 2) return fail(`Write seconds with two digits, e.g. ${h}:${mi}:0${s}.`)
  let hour = Number(h)
  const minute = Number(mi ?? 0)
  const second = Number(s ?? 0)
  if (half !== undefined) {
    if (hour < 1 || hour > 12) return fail('With am or pm, hours run 1–12.')
    hour = (hour % 12) + (half.startsWith('p') ? 12 : 0)
  } else if (hour === 24 && minute === 0 && second === 0) {
    return fail('24:00 is 00:00 of the next day: enter the next date and 00:00.')
  } else if (hour > 23) {
    return fail('Hours run 0–23.')
  }
  if (minute > 59) return fail('Minutes run 0–59.')
  if (second > 59) return fail(SECONDS_MESSAGE)
  return ok({ hour, minute, second, clock: half !== undefined ? '12h' : '24h', withSeconds: s !== undefined })
}

// ---------------------------------------------------------------------------------------------------
// Latitude and longitude
// ---------------------------------------------------------------------------------------------------

export type Axis = 'lat' | 'lon'
export type Hemisphere = 'N' | 'S' | 'E' | 'W'

export interface AngleReading {
  /** Signed decimal degrees: north and east positive. */
  degrees: number
  /** `dms` when minutes (and seconds) were written. */
  form: 'decimal' | 'dms'
  hemisphere: Hemisphere
  /** Where the sign came from: an N/S/E/W letter, a `+`/`-`, or neither (north or east). */
  signedBy: 'letter' | 'sign' | 'default'
}

const AXIS_NAME: Record<Axis, string> = { lat: 'Latitude', lon: 'Longitude' }
const HEMI_OF: Record<string, Hemisphere> = { n: 'N', north: 'N', s: 'S', south: 'S', e: 'E', east: 'E', w: 'W', west: 'W' }
const HEMI_WORD = '(north|south|east|west|[nsew])'

/** Degree, minute and second marks (and their look-alikes) to `°`, `′`, `″`; lower case. */
function normAngle(s: string): string {
  return norm(s)
    .toLowerCase()
    .replace(/[º˚]/g, '°')
    .replace(/''|’’|′′|[″"“”〃]/g, '″')
    .replace(/[′'’‘´`]/g, '′')
}

/** Split off one leading or trailing hemisphere word. */
function hemisphereOf(t: string): { body: string; hemi: Hemisphere | null; both: boolean } {
  const lead = new RegExp(`^${HEMI_WORD}\\.?(?![a-z])\\s*(.*)$`).exec(t)
  const trail = new RegExp(`^(.*?)(?<![a-z])${HEMI_WORD}\\.?$`).exec(t)
  if (lead && trail && lead[2] !== '') return { body: t, hemi: null, both: true }
  if (lead) return { body: (lead[2] as string).trim(), hemi: HEMI_OF[lead[1] as string] as Hemisphere, both: false }
  if (trail) return { body: (trail[1] as string).trim(), hemi: HEMI_OF[trail[2] as string] as Hemisphere, both: false }
  return { body: t, hemi: null, both: false }
}

type Parsed<T> = { kind: 'ok'; value: T } | { kind: 'error'; message: string }

/** Degrees, minutes and seconds of an angle body (`13°05′16″`, `13 05 16`, `13:05.5`, `13.0878`), unsigned. */
function dmsValue(body: string): Parsed<{ value: number; form: AngleReading['form'] }> {
  const tokens = body.replace(/:/g, ' ').match(/\d+(?:\.\d+)?\s*[°′″]?|\S/g)
  if (!tokens || tokens.some((x) => !/^\d+(?:\.\d+)?\s*[°′″]?$/.test(x))) {
    return fail(/\d,\d/.test(body) ? 'Write decimals with a dot, e.g. 13.0878.' : 'Write degrees like 13.0878 or 13°05′16″.')
  }
  if (tokens.length > 3) return fail('Write degrees, then minutes, then seconds.')
  let unit = -1
  let value = 0
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i] as string
    const mark = tok.at(-1) as string
    const u = mark === '°' ? 0 : mark === '′' ? 1 : mark === '″' ? 2 : unit + 1
    if (u <= unit || u > 2 || (i === 0 && u !== 0)) return fail('Write degrees, then minutes, then seconds.')
    const num = Number.parseFloat(tok)
    if (tok.includes('.') && i !== tokens.length - 1) return fail('Only the last number may have decimals.')
    if (u === 1 && num >= 60) return fail('Minutes run 0–59.')
    if (u === 2 && num >= 60) return fail('Seconds run 0–59.')
    value += num / 60 ** u
    unit = u
  }
  return ok({ value, form: tokens.length > 1 ? 'dms' : 'decimal' })
}

function parseAngle(text: string, axis: Axis): Reading<AngleReading> {
  const t = normAngle(text)
  return t === '' ? EMPTY : angleOf(t, axis)
}

/** An angle from normalised text that is not empty. */
function angleOf(t: string, axis: Axis): Parsed<AngleReading> {
  const { body: b0, hemi, both } = hemisphereOf(t)
  if (both) return fail(axis === 'lat' ? 'Use one of N or S.' : 'Use one of E or W.')
  let body = b0
  let sign = 1
  const signed = /^([+-])\s*(.*)$/.exec(body)
  if (signed) {
    if (hemi !== null) return fail(axis === 'lat' ? 'Use either a minus sign or N/S, not both.' : 'Use either a minus sign or E/W, not both.')
    sign = signed[1] === '-' ? -1 : 1
    body = signed[2] as string
  }
  if (hemi !== null) {
    if (axis === 'lat' && (hemi === 'E' || hemi === 'W')) return fail(`${hemi} is for longitude: latitude takes N or S.`)
    if (axis === 'lon' && (hemi === 'N' || hemi === 'S')) return fail(`${hemi} is for latitude: longitude takes E or W.`)
    sign = hemi === 'S' || hemi === 'W' ? -1 : 1
  }
  if (/[a-z]/.test(body)) return fail('Write degrees like 13.0878 or 13°05′16″.')
  const v = dmsValue(body)
  if (v.kind === 'error') return v
  const limit = axis === 'lat' ? 90 : 180
  if (v.value.value > limit) return fail(axis === 'lat' ? 'Latitude runs from 90° S to 90° N.' : 'Longitude runs from 180° W to 180° E.')
  const degrees = v.value.value === 0 ? 0 : sign * v.value.value
  const hemisphere: Hemisphere = axis === 'lat' ? (degrees < 0 ? 'S' : 'N') : degrees < 0 ? 'W' : 'E'
  return ok({ degrees, form: v.value.form, hemisphere, signedBy: hemi !== null ? 'letter' : signed ? 'sign' : 'default' })
}

/** Read a typed latitude or longitude (see the module comment). A pasted pair says where it belongs. */
export function parseAngleText(text: string, axis: Axis): Reading<AngleReading> {
  if (parseCoordinatePair(text).kind === 'ok') return fail('This holds both coordinates: paste it into Place, or enter each one in its own field.')
  return parseAngle(text, axis)
}

/** `13°05′16″N` (truncated, display §4.1): one axis as `latLonText` writes the pair, no space before the hemisphere. */
export function angleText(degrees: number, axis: Axis): string {
  const hemi = axis === 'lat' ? (degrees < 0 ? 'S' : 'N') : degrees < 0 ? 'W' : 'E'
  return `${degMinSec(Math.abs(degrees))}${hemi}`
}

/** `+13.08777` / `−8.39600`: the signed decimal, truncated to 5 places (about a metre). */
export function signedDegreesText(degrees: number): string {
  return `${degrees < 0 ? '−' : '+'}${formatTruncated(Math.abs(degrees), 5)}`
}

export interface CoordinatePair {
  lat: AngleReading
  lon: AngleReading
  /** The order the two were written in. */
  order: 'lat-lon' | 'lon-lat'
}

const PAIR_HELP = 'Paste both coordinates, e.g. 13.0878, 80.2785.'

/**
 * Read a latitude and longitude written together (`13.0878, 80.2785`; `13°05′16″N 80°16′42″E`; `N 13 5 E 80 17`).
 * Text with letters other than N/S/E/W (or north … west), or with no digit, is not a coordinate pair: it reads as
 * empty, so the place field searches the gazetteer for it. Unmarked numbers are latitude first, then longitude.
 */
export function parseCoordinatePair(text: string): Reading<CoordinatePair> {
  const t = normAngle(text)
  if (!/\d/.test(t) || /[a-z]/.test(t.replace(new RegExp(`(?<![a-z])${HEMI_WORD}(?![a-z])`, 'g'), ''))) return EMPTY
  let parts: string[]
  if (/[;,]/.test(t)) {
    parts = t.split(/[;,]/).map((x) => x.trim())
    if (parts.length !== 2 || parts.some((x) => x === '')) return fail('Separate latitude and longitude with one comma, and write decimals with a dot.')
  } else {
    const letters = [...t.matchAll(new RegExp(`(?<![a-z])${HEMI_WORD}(?![a-z])\\.?`, 'g'))]
    if (letters.length === 2) {
      const [a, b] = letters as [RegExpExecArray, RegExpExecArray]
      if (t.slice(b.index + b[0].length).trim() === '') parts = [t.slice(0, a.index + a[0].length), t.slice(a.index + a[0].length)]
      else if (t.slice(0, a.index).trim() === '') parts = [t.slice(0, b.index), t.slice(b.index)]
      else return fail(PAIR_HELP)
    } else if (letters.length === 1) {
      return fail('Mark both coordinates with N/S and E/W, or neither.')
    } else if (letters.length === 0) {
      const words = t.split(/\s+/)
      const twoDeg = /^(.*?°.*?)\s+(\d+(?:\.\d+)?\s*°.*)$/.exec(t)
      if (words.length === 2) parts = words
      else if ((t.match(/°/g) ?? []).length === 2 && twoDeg) parts = [twoDeg[1] as string, twoDeg[2] as string]
      else return fail(words.length === 1 ? PAIR_HELP : 'Separate latitude and longitude with a comma.')
    } else {
      return fail(PAIR_HELP)
    }
    parts = parts.map((x) => x.trim())
  }
  const axisOf = (p: string): Axis | null => {
    const h = hemisphereOf(p).hemi
    return h === null ? null : h === 'N' || h === 'S' ? 'lat' : 'lon'
  }
  const [p0, p1] = parts as [string, string]
  const h0 = axisOf(p0)
  const h1 = axisOf(p1)
  if (h0 !== null && h0 === h1) return fail(h0 === 'lat' ? 'Both are latitudes (N or S): the longitude needs E or W.' : 'Both are longitudes (E or W): the latitude needs N or S.')
  const a0: Axis = h0 ?? (h1 === 'lat' ? 'lon' : 'lat')
  const ax1: Axis = a0 === 'lat' ? 'lon' : 'lat'
  // Neither part is empty: the comma split refuses empty parts, and every other split keeps a letter or digit in each.
  const r0 = angleOf(p0, a0)
  const r1 = angleOf(p1, ax1)
  const named = (message: string, ax: Axis): string =>
    message.startsWith(AXIS_NAME[ax]) ? message : `${AXIS_NAME[ax]}: ${message.charAt(0).toLowerCase()}${message.slice(1)}`
  if (r0.kind === 'error') return fail(named(r0.message, a0))
  if (r1.kind === 'error') return fail(named(r1.message, ax1))
  return a0 === 'lat' ? ok({ lat: r0.value, lon: r1.value, order: 'lat-lon' }) : ok({ lat: r1.value, lon: r0.value, order: 'lon-lat' })
}

// ---------------------------------------------------------------------------------------------------
// UTC offsets, elevation, time zones, ghaṭīs
// ---------------------------------------------------------------------------------------------------

/** The engine's fixed-offset limit (IPC `fixedOffsetMinutes` ±18 h). */
export const MAX_OFFSET_MINUTES = 18 * 60
const OFFSET_HELP = 'Write an offset like +05:30 or −04:00.'

/**
 * Read a UTC offset into minutes east of UTC (fractional for seconds): `+05:30`, `-3:30`, `+5`, `+05:53:20`,
 * `UTC+5:30`, `GMT−4`, `+0530`, `UTC` (0). No sign means east. A dot separates hours and minutes as a colon does
 * (`+5.30` is +05:30), so decimal hours are never guessed.
 */
export function parseOffsetText(text: string): Reading<number> {
  let t = norm(text).toLowerCase().replace(/\s+/g, '')
  if (t === '') return EMPTY
  const prefixed = /^(utc|gmt)/.exec(t)
  if (prefixed) t = t.slice(prefixed[0].length)
  if (t === '' || t === 'z') return ok(0)
  const m = /^([+-])?(\d{1,2})(?:[:.]?(\d{2}))?(?:[:.]?(\d{2}(?:\.\d+)?))?$/.exec(t)
  if (!m) return fail(/^[+-]?\d{1,2}[:.]\d$/.test(t) ? 'Write minutes with two digits, e.g. +05:30.' : OFFSET_HELP)
  const h = Number(m[2])
  const mi = Number(m[3] ?? 0)
  const se = Number(m[4] ?? 0)
  if (mi > 59) return fail('Minutes run 0–59.')
  if (se >= 60) return fail('Seconds run 0–59.')
  const minutes = h * 60 + mi + se / 60
  if (minutes > MAX_OFFSET_MINUTES) return fail('UTC offsets run from −18:00 to +18:00.')
  return ok(minutes === 0 ? 0 : (m[1] === '-' ? -1 : 1) * minutes)
}

/** `+05:30`, `-03:30`, `+05:53:20`: an offset as field text (ASCII sign; seconds only when not whole minutes). */
export function formatOffsetInput(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const t = Math.round(Math.abs(minutes) * 60)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return `${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}${s ? `:${String(s).padStart(2, '0')}` : ''}`
}

/**
 * IPC place elevation limits, metres: one height floor, the rise and set searches' own (astro-core PL-3 and §6.2
 * "Observer range", SCOPE C49), so an elevation the form takes never makes a search throw.
 */
export const ELEVATION_MIN = -500
export const ELEVATION_MAX = 9000

/** Read an elevation in metres: `216`, `216 m`, `-28`. Feet are not converted silently: the message gives metres. */
export function parseElevationText(text: string): Reading<number> {
  const t = norm(text).toLowerCase()
  if (t === '') return EMPTY
  const m = /^([+-]?\d+(?:\.\d+)?)\s*(m|metres?|meters?)?$/.exec(t)
  if (!m) {
    const ft = /^([+-]?\d+(?:\.\d+)?)\s*(ft|feet|foot)$/.exec(t)
    if (ft) return fail(`Elevation is in metres: ${ft[1]} ft is ${formatTruncated(Number(ft[1]) * 0.3048, 1)} m.`)
    return fail('Write the elevation in metres, e.g. 216.')
  }
  const v = Number(m[1])
  if (v < ELEVATION_MIN || v > ELEVATION_MAX) return fail('Elevation runs from −500 m to 9000 m.')
  return ok(v === 0 ? 0 : v)
}

/**
 * Ids the runtime's ICU accepts that are not tzdb zones: the Java-era three-letter ids (ICU `ZoneMeta`; tzdb's
 * `backward` file has none of them) and the `SystemV/` ids. They read as abbreviations but resolve to one city each,
 * often not the one meant: BST is Asia/Dhaka (not British Summer Time), AST America/Anchorage (not Atlantic), NST
 * Pacific/Auckland (not Newfoundland), IST Asia/Kolkata (not Ireland or Israel). The three-letter tzdb names (EST, MST,
 * HST, UTC, UCT, GMT, CET, EET, MET, WET, PRC, ROC, ROK) are not in this list.
 */
const ICU_ONLY_IDS: ReadonlySet<string> = new Set(
  'ACT AET AGT ART AST BET BST CAT CNT CST CTT EAT ECT IET IST JST MIT NET NST PLT PNT PRT PST SST VST'.split(' '),
)

/**
 * Read an IANA time zone id (`Asia/Kolkata`). Offsets (`+05:30`, `UTC+5`) are refused with a pointer to Fixed offset,
 * because a zone and an offset resolve differently. ICU-only ids (`IST`, `BST`, `SystemV/AST4`) are refused because
 * they silently pick one city's history. A lower-case id is refused because the engine's zone lists (for example the
 * Indian historical-time zones, astro-core §4.5) compare ids exactly.
 */
export function parseZoneText(text: string): Reading<string> {
  const t = norm(text)
  if (t === '') return EMPTY
  if (/^(?:(?:utc|gmt)\s*)?[+-]\s*\d/i.test(t)) return fail(`‘${t}’ is an offset, not a time zone: choose Fixed offset, or enter a zone such as Asia/Kolkata.`)
  if (ICU_ONLY_IDS.has(t.toUpperCase()) || /^systemv\//i.test(t)) return fail(`‘${t}’ is an abbreviation, not a time zone: use a name such as Asia/Kolkata, or pick a place.`)
  if (!/^[A-Za-z0-9_+\-/]{1,64}$/.test(t) || !isValidZone(t)) return fail(`Unknown time zone ‘${t}’: use a name such as Asia/Kolkata, or pick a place.`)
  if (t.split('/').some((seg) => /^[a-z]/.test(seg))) return fail('Write the zone with its capitals, e.g. Asia/Kolkata.')
  return ok(t)
}

/** Read whole ghaṭīs elapsed since sunrise (astro-core §4.1.1 IK-7 step 3; the IPC bound is 99). */
export function parseGhatiText(text: string): Reading<number> {
  const t = norm(text)
  if (t === '') return EMPTY
  if (/^\d+[.,]\d*$/.test(t)) return fail('Ghaṭīs are whole: put the fraction in vighaṭīs.')
  if (!/^\d+$/.test(t)) return fail('Write ghaṭīs as a whole number, e.g. 52.')
  const v = Number(t)
  if (v > 99) return fail('A Vedic day has about 60 ghaṭīs.')
  return ok(v)
}

/** Read vighaṭīs within the ghaṭī, [0, 60), fractions allowed (astro-core §4.1.1 IK-7 step 4). */
export function parseVighatiText(text: string): Reading<number> {
  const t = norm(text)
  if (t === '') return EMPTY
  if (!/^\d+(?:\.\d+)?$/.test(t)) return fail('Write vighaṭīs as a number below 60, e.g. 11.25.')
  const v = Number(t)
  if (v >= 60) return fail('60 vighaṭīs make 1 ghaṭī: add it to the ghaṭīs.')
  return ok(v)
}
