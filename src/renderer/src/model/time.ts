/**
 * Instant → local wall time for display (display §3 `format.timeZone`, §8.2, §9.6; dashas §1.6). Formatting is
 * delegated to @shared/format (truncation, never rounding).
 */
import { DateTime } from 'luxon'
import { chartWallZone, formatClock, formatDate, instantMs, keptClockSegments, wallPartsAt, type WallParts } from '@shared/format'
import { clockSegmentAt, type BirthplaceClockSegment, type ChartInput, type DayPanchanga, type DisplaySettings, type TimeResolution } from '@shared/types'

export type ZoneSpec =
  | { kind: 'iana'; zone: string; label: string }
  | { kind: 'fixed'; offsetMinutes: number; label: string }
  /**
   * The clock the birthplace kept (the engine's `TimeResolution.birthplaceClock`; SCOPE rulings 9 and 11, astro-core
   * §4.4 LM-10 "Display of other dates"): each instant is shown on the segment in force then (`zoneAt`); `label` is the
   * birth's offset.
   */
  | { kind: 'clock'; segments: readonly BirthplaceClockSegment[]; label: string }

/** A zone with one rule at every instant: an IANA zone or a fixed offset (what a `clock` zone is at one instant). */
export type PlainZoneSpec = Exclude<ZoneSpec, { kind: 'clock' }>

export const UTC_ZONE: ZoneSpec = { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }

export function systemZone(): ZoneSpec {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return { kind: 'iana', zone, label: zone }
}

export function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '−' : '+'
  const total = Math.round(Math.abs(offsetMinutes) * 60)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const base = `UTC${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  return s ? `${base}:${String(s).padStart(2, '0')}` : base
}

/** The parts of a time resolution that decide the chart's zone. */
export type ZoneTime = Pick<TimeResolution, 'offsetMinutes' | 'offsetSource' | 'birthplaceClock' | 'unpinned'>

/**
 * The chart's own time zone, as recorded in the time resolution: `chartWallZone` (src/shared/format.ts, dashas §1.2.2
 * "Calendar zone `Z`": the one implementation of the rule, the zone the engine builds daśā anniversaries in) with the
 * label each kind is shown by. That is the birthplace's clock when the engine gives one (`birthplaceClock`: SCOPE
 * rulings 9 and 11, astro-core §4.4 LM-10 "Display of other dates"; a fixed-offset or LMT-mode chart keeps the one
 * clock the user chose); else the IANA zone when the offset actually used came from the zone's rules, for a zone-mode
 * chart and for an iṣṭakāla (SCOPE ruling 13), unless a reopened chart's pinned offset is one today's rules no longer
 * give (`unpinned.drift`, astro-core §4.7 ZR-4: the zone would read 1943-06-15 23:45 Kolkata, pinned at +05:30 under
 * war-time rules of +06:30, as 00:45 the next day); otherwise the fixed offset actually used (birthplace LMT under
 * lmtPolicy = birthplaceLongitude, astro-core §4.4; LMT mode; a user offset; a drifted pin). An unresolved time (no
 * offset used, where `chartWallZone` has no zone) shows the IANA zone in zone mode, else the entered fixed offset.
 * (Until 2026-12-09 this was a copy of the rule without the drift clause, so a drifted pin showed every daśā date in
 * the zone, an hour off: dashas §1.2.2 "Renderer under drift", vector E14-ZONE-01.)
 */
export function chartZone(input: ChartInput, time: ZoneTime): ZoneSpec {
  const off = time.offsetMinutes ?? input.fixedOffsetMinutes ?? 0
  const lmt = input.timeMode === 'lmt' || time.offsetSource === 'birthplaceLmt' || time.offsetSource === 'lmt'
  const label = `${lmt ? 'LMT ' : ''}${formatOffset(off)}`
  const w = chartWallZone(input, time)
  if (w === null) return input.timeMode === 'zone' ? { kind: 'iana', zone: input.place.tz, label: input.place.tz } : { kind: 'fixed', offsetMinutes: off, label }
  if (w.kind === 'clock') return { kind: 'clock', segments: w.segments, label }
  if (w.kind === 'iana') return { kind: 'iana', zone: w.zone, label: w.zone }
  return { kind: 'fixed', offsetMinutes: w.offsetMinutes, label }
}

/** display §3 `format.timeZone`: chart | system. */
export function displayZone(input: ChartInput, time: ZoneTime, d: DisplaySettings): ZoneSpec {
  return d.format.timeZone === 'system' ? systemZone() : chartZone(input, time)
}

/**
 * The zone `z` is at the UTC millisecond `ms`: a `clock` zone's segment in force there (`clockSegmentAt`; UTC for an
 * empty clock), any other zone itself.
 */
export function zoneAt(z: ZoneSpec, ms: number): PlainZoneSpec {
  if (z.kind !== 'clock') return z
  const s = clockSegmentAt(z.segments, ms)
  if (s === null) return { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }
  return s.kind === 'zone' ? { kind: 'iana', zone: s.zone, label: s.zone } : { kind: 'fixed', offsetMinutes: s.offsetMinutes, label: formatOffset(s.offsetMinutes) }
}

/**
 * What `z` shows over the span [fromJd, toJd]: a `clock` zone whose one segment holds the whole span is that segment
 * (labelled as the birth when it is the birth's offset `birthOffsetMinutes`, so an LMT birth keeps `LMT UTC+05:08:50`);
 * a clock that changes within the span, or any other zone, is `z` itself. The engine's birth segment of a pinned birth
 * (`birthMs`, the birth's `Date.parse(utcIso)`, `birthUtcMs`; @shared/format `keptClockSegments`, SCOPE ruling 13) is no
 * change of clock: a span through it on one clock the birthplace kept reads as that clock.
 */
export function spanZone(z: ZoneSpec, fromJd: number, toJd: number, birthOffsetMinutes: number | null, birthMs: number | null = null): ZoneSpec {
  if (z.kind !== 'clock') return z
  const kept = { ...z, segments: keptClockSegments(z.segments, birthMs) }
  // each end reads its segment at its nearest millisecond, as `wallParts` does (display §9.6.0)
  const a = clockSegmentAt(kept.segments, instantMs(fromJd))
  if (a === null || a !== clockSegmentAt(kept.segments, instantMs(toJd))) return z
  const at = zoneAt(kept, instantMs(fromJd))
  return at.kind === 'fixed' && at.offsetMinutes === birthOffsetMinutes ? { ...at, label: z.label } : at
}

/** The birth's UTC millisecond as the engine's birthplace clock reads it (`Date.parse(utcIso)`); null when unresolved. */
export function birthUtcMs(time: Pick<TimeResolution, 'utcIso'>): number | null {
  return time.utcIso === null ? null : Date.parse(time.utcIso)
}

/**
 * The clocks a birthplace kept (`keptClockSegments`: a pinned birth's own segment is left out and its neighbours
 * merged, SCOPE ruling 13) in time order, each run of one named once: `UTC−00:23:42, UTC−00:25:21, UTC+00:34:39, then
 * Europe/London`.
 */
export function clockNames(z: Extract<ZoneSpec, { kind: 'clock' }>, birthMs: number | null): string {
  const names = keptClockSegments(z.segments, birthMs)
    .map((s) => (s.kind === 'zone' ? s.zone : formatOffset(s.offsetMinutes)))
    .filter((n, i, all) => i === 0 || n !== all[i - 1])
  return names.length > 1 ? `${names.slice(0, -1).join(', ')}, then ${names[names.length - 1]}` : (names[0] ?? '')
}

/** The title of a view's "Times on the birthplace clock" line (the Daśā "Times" fact): its clocks, `clockNames`. */
export function birthplaceClockTitle(z: Extract<ZoneSpec, { kind: 'clock' }>, birthMs: number | null): string {
  return `Each date is shown on the clock the birthplace kept at that date: ${clockNames(z, birthMs)}`
}

/** True when `a` and `b` show every instant alike (two `clock` zones: the same segments). */
function sameZone(a: ZoneSpec, b: ZoneSpec): boolean {
  if (a.kind === 'iana') return b.kind === 'iana' && b.zone === a.zone
  if (a.kind === 'fixed') return b.kind === 'fixed' && b.offsetMinutes === a.offsetMinutes
  return b.kind === 'clock' && b.segments.length === a.segments.length && a.segments.every((s, i) => JSON.stringify(s) === JSON.stringify(b.segments[i]))
}

/**
 * Wall-clock parts of `jdUt` on `z`, display §9.6.0: from the instant rounded to the nearest millisecond, on an IANA
 * zone as on a fixed offset. (Until 2026-12-08 the IANA branch floored it, `jdUtToWallParts`: a typed whole minute
 * stored as a JD, 0.01 ms short after the ms → JD → ms round trip, read as the minute before for about half of all
 * minutes, e.g. 2028-01-26 20:00 IST as 19:59.)
 */
export function wallParts(jdUt: number, z: ZoneSpec): WallParts {
  const at = zoneAt(z, instantMs(jdUt))
  return wallPartsAt(jdUt, at.kind === 'iana' ? { kind: 'iana', zone: at.zone } : { kind: 'fixed', offsetMinutes: at.offsetMinutes })
}

export function fmtDate(jdUt: number, z: ZoneSpec, d: DisplaySettings): string {
  return formatDate(wallParts(jdUt, z), d.format.date, d.format.numerals)
}

export function fmtTime(jdUt: number, z: ZoneSpec, d: DisplaySettings, seconds = false): string {
  return formatClock(wallParts(jdUt, z), { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })
}

export function fmtDateTime(jdUt: number, z: ZoneSpec, d: DisplaySettings, seconds = false): string {
  const p = wallParts(jdUt, z)
  return `${formatDate(p, d.format.date, d.format.numerals)} ${formatClock(p, { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })}`
}

/**
 * Wall-clock parts of the BIRTH instant in zone `z`, derived from the entered civil time and the resolved UTC offset
 * (never from `jdUt`). `jdUt` is UT1 (astro-core §4.1: swe_utc_to_jd), which differs from UTC by up to about 1 s (0
 * before 1972, under 0.9 s while Swiss Ephemeris has measured values, up to 1.0007 s where it extrapolates, e.g. August
 * 2030; dashas §1.2.2 "UT1 and UTC"), so re-formatting it as if it were UTC shows e.g. 01:29:59 for a birth entered as
 * 01:30:00 (seconds are truncated, §4).
 * In the chart's own zone the entered wall time is returned unchanged; in any other zone the exact UTC instant
 * (wall − offset) is converted.
 */
export function birthWallParts(input: ChartInput, time: ZoneTime, z: ZoneSpec): WallParts {
  const dt = input.dateTime
  // In the chart's own zone (a birthplace clock included: a pinned birth keeps its pinned offset, SCOPE ruling 11) the
  // entered wall time itself.
  if (sameZone(chartZone(input, time), z)) return { year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: dt.second }
  const whole = Math.floor(dt.second)
  const wallMs = DateTime.fromObject({ year: dt.year, month: dt.month, day: dt.day, hour: dt.hour, minute: dt.minute, second: whole }, { zone: 'UTC' }).toMillis()
  const utcMs = wallMs + (dt.second - whole) * 1000 - (time.offsetMinutes ?? 0) * 60_000
  const at = zoneAt(z, utcMs)
  const shifted = at.kind === 'fixed' ? utcMs + at.offsetMinutes * 60_000 : utcMs
  const msFloor = Math.floor(shifted)
  const out = DateTime.fromMillis(msFloor, { zone: at.kind === 'iana' ? at.zone : 'UTC' })
  return { year: out.year, month: out.month, day: out.day, hour: out.hour, minute: out.minute, second: out.second + (out.millisecond + (shifted - msFloor)) / 1000 }
}

/** The birth date and time in zone `z` (see `birthWallParts`). */
export function fmtBirth(input: ChartInput, time: ZoneTime, z: ZoneSpec, d: DisplaySettings, seconds = true): string {
  const p = birthWallParts(input, time, z)
  return `${formatDate(p, d.format.date, d.format.numerals)} ${formatClock(p, { clock: d.format.clock, showSeconds: seconds, numerals: d.format.numerals })}`
}

/** English locales whose CLDR data carries short zone names (`en-IN` IST, `en-GB` BST, `en-AU` AEST, `en-US` EST). */
const ZONE_NAME_LOCALES = ['en-US', 'en-GB', 'en-IN', 'en-AU', 'en-CA', 'en-NZ', 'en-IE', 'en-ZA', 'en-SG']

/**
 * The zone's short name at an instant (`IST`, `EDT`, `BST`), for the clock it follows (DESIGN §2.2 Born line, §5 Now
 * pill): ICU's own name in English for the place's country (`en-IN` knows IST, `en-US` does not), else the first of
 * the English locales above that has one (a place without a country code, a system zone). Only an alphabetic name
 * is returned; a `GMT+5:30` form, a fixed-offset or LMT clock, or a name whose ICU offset differs from the offset
 * actually used gives null (the UTC offset is shown beside it in any case).
 */
export function zoneAbbr(jdUt: number, zone: ZoneSpec, countryCode: string | null | undefined, offsetMinutes: number | null): string | null {
  // A birthplace clock names the zone of its segment at the instant (BST in 1930 for a Belfast 1900 chart), and none on
  // a fixed segment (a legal or mean time; astro-core §4.4 LM-10 "Display of other dates"); the segment at the instant's
  // nearest millisecond, as `wallParts` reads it (display §9.6.0).
  const z = zoneAt(zone, instantMs(jdUt))
  if (z.kind !== 'iana') return null
  const at = new Date(jdToMs(jdUt))
  if (!Number.isFinite(at.getTime())) return null
  const part = (loc: string, style: 'short' | 'longOffset'): string | null => {
    try {
      return new Intl.DateTimeFormat(loc, { timeZone: z.zone, timeZoneName: style }).formatToParts(at).find((x) => x.type === 'timeZoneName')?.value ?? null
    } catch {
      return null
    }
  }
  if (offsetMinutes !== null) {
    const m = /^GMT(?:([+-−])(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(part('en-US', 'longOffset') ?? '')
    if (!m) return null
    const icu = m[1] ? (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3]) + Number(m[4] ?? 0) / 60) : 0
    if (Math.abs(icu - offsetMinutes) > 0.01) return null
  }
  for (const loc of countryCode ? [`en-${countryCode}`, ...ZONE_NAME_LOCALES] : ZONE_NAME_LOCALES) {
    const name = part(loc, 'short')
    if (name && /^[A-Z]{2,5}$/.test(name)) return name
  }
  return null
}

/** Unix ms → JD (UT ≈ UTC; display resolution only). */
export function msToJd(ms: number): number {
  return ms / 86_400_000 + 2440587.5
}

/** JD → Unix ms, rounded to the nearest millisecond (display §9.6.0 `instantMs`), so a whole-minute instant stays whole. */
export function jdToMs(jd: number): number {
  return instantMs(jd)
}

/** Civil "YYYY-MM-DD" of an instant in a zone. */
export function civilDate(jdUt: number, z: ZoneSpec): string {
  const p = wallParts(jdUt, z)
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/**
 * "YYYY-MM-DD" moved by n days (proleptic Gregorian), or null when `date` is not a complete valid date (e.g. while
 * the user is still typing it).
 */
export function shiftCivilDate(date: string, n: number): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const base = new Date(Date.UTC(2000, mo - 1, d))
  base.setUTCFullYear(y) // Date.UTC maps years 0–99 to 1900–1999
  if (!Number.isFinite(base.getTime()) || base.getUTCMonth() !== mo - 1 || base.getUTCDate() !== d) return null
  base.setUTCDate(base.getUTCDate() + n)
  const yy = base.getUTCFullYear()
  return `${String(yy).padStart(4, '0')}-${String(base.getUTCMonth() + 1).padStart(2, '0')}-${String(base.getUTCDate()).padStart(2, '0')}`
}

/**
 * The clock in which a day pañcāṅga is shown: the IANA zone, or the birthplace LMT when the engine used it for that
 * date (lmtPolicy = birthplaceLongitude in the zone's LMT era, astro-core §4.4).
 */
export function dayPanchangaZone(p: Pick<DayPanchanga, 'place' | 'civilOffset'>): ZoneSpec {
  if (!p.civilOffset.birthplaceLmt) return { kind: 'iana', zone: p.place.tz, label: p.place.tz }
  return { kind: 'fixed', offsetMinutes: p.civilOffset.minutes, label: `LMT ${formatOffset(p.civilOffset.minutes)}` }
}
