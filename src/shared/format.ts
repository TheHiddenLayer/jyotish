/**
 * Pure display formatters (display §4, §9.6). DOM-safe: no sweph / Node imports, so the renderer can use them.
 *
 * Rule (display §4.1, astro-core §1.4): angles are TRUNCATED by default, never rounded. A displayed sign always
 * equals the engine's sign; nakshatra/pada are taken from the engine, never re-derived from a formatted string.
 */
import { DateTime } from 'luxon'
import { SIGN_ABBR_EN, SIGN_ABBR_HI } from './constants'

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
// Time formatting (display §9.6)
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

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function civilDayNumber(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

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
  const dayDiff = civilDayNumber(p.year, p.month, p.day) - civilDayNumber(Number(m[1]), Number(m[2]), Number(m[3]))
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
 * Wall-clock parts of a UT instant in an IANA zone (luxon). UT1 is treated as UTC (|UT1 − UTC| < 0.9 s), which is
 * below the displayed (truncated-second) resolution's guarantee only in the sense documented in astro-core §4.1.
 */
export function jdUtToWallParts(jdUt: number, zone: string): WallParts {
  const ms = (jdUt - 2440587.5) * 86_400_000
  const dt = DateTime.fromMillis(Math.floor(ms), { zone })
  if (!dt.isValid) throw new RangeError(`invalid zone ${zone}`)
  return {
    year: dt.year,
    month: dt.month,
    day: dt.day,
    hour: dt.hour,
    minute: dt.minute,
    second: dt.second + (ms - Math.floor(ms) + dt.millisecond) / 1000,
  }
}

/** Wall-clock parts of a UT instant at a fixed offset (minutes east of UTC). */
export function jdUtToWallPartsFixed(jdUt: number, offsetMinutes: number): WallParts {
  const ms = (jdUt - 2440587.5) * 86_400_000 + offsetMinutes * 60_000
  const msFloor = Math.floor(ms)
  const d = new Date(msFloor)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds() + (d.getUTCMilliseconds() + (ms - msFloor)) / 1000,
  }
}

// ---------------------------------------------------------------------------------------------------
// Durations, ghati, timeline (display §9.6)
// ---------------------------------------------------------------------------------------------------

/**
 * display §9.6: y = floor(D/Y); r1 = D − y·Y; m = floor(r1/(Y/12)); r2 = r1 − m·Y/12; d = floor(r2).
 * D = 4000.5, Y = 365.25 → {10, 11, 13}; Y = 360 → {11, 1, 10}.
 */
export function durationYmd(days: number, yearDays: number): { years: number; months: number; days: number } {
  const y = Math.floor(days / yearDays)
  const r1 = days - y * yearDays
  const m = Math.floor(r1 / (yearDays / 12))
  const r2 = r1 - (m * yearDays) / 12
  const d = Math.floor(r2)
  return { years: y, months: m, days: d }
}

export function formatDurationYmd(days: number, yearDays: number, numerals: Numerals = 'latin'): string {
  const { years, months, days: d } = durationYmd(days, yearDays)
  return toNumerals(`${years}y ${months}m ${d}d`, numerals)
}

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
