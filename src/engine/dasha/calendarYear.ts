/**
 * `dasha.yearLength = "calendarYear"` (docs/spec/dashas.md §1.2.2; NORTH-STAR §2.17; PF E14 item 1). A whole number
 * of daśā years after birth is the birth wall time on the birth anniversary in the chart's calendar zone `Z`
 * (29 February → 28 February in common years; DST gap and overlap by java.time `ZonedDateTime.plusYears`); a fraction
 * of a year is a linear fraction of the civil year that follows the last whole anniversary.
 *
 * Pure: zone offsets come through the tz seam (src/shared/tz); no ephemeris is needed, so `instant(Y)` is never
 * undefined. Civil-date arithmetic is the shared one (src/shared/format.ts `dayIndex`, `civilFromDays`).
 */
import { clockSegmentAt, MAX_CLOCK_SEGMENTS, type ChartInput, type DashaCalendarZone, type JdUt, type TimeResolution } from '@shared/types'
import { chartWallZone, civilFromDays, dayIndex, isLeapYear, MS_PER_DAY } from '@shared/format'
import { isValidZone, zoneOffsetMinutes } from '@shared/tz'
import { DashaError } from './errors'

/** JD of the Unix epoch 1970-01-01T00:00:00Z. */
const JD_UNIX_EPOCH = 2440587.5
const MS_PER_HOUR = 3_600_000
/** §1.2.2: the anniversary's candidate offsets are sampled hourly within ±36 h of the wall time. */
const OFFSET_WINDOW_HOURS = 36
/**
 * §1.2.2 `birthUtcMs` consistency: the UTC instant of birth may differ from `jdBirthUt` (UT1) by |UT1 − UTC|, which is
 * up to about 1 s (measured at most 1.0007 s, in 2030 where Swiss Ephemeris extrapolates past its last IERS value;
 * astro-core §4.1, dashas §1.2.2 "UT1 and UTC"); a difference over 2 s means the two inputs describe different births.
 */
const MAX_UT1_UTC_MS = 2000

/** The calendar-year boundary model of one tree: anniversaries `A(n)` and the year-offset map `instant(Y)`. */
export interface CalendarYearModel {
  readonly zone: DashaCalendarZone
  /**
   * §1.2.2 `A(n)`: the n-th anniversary (n integer, any sign); `A(0) = jdBirthUt` exactly (the birth stays inside the
   * first period); for n ≠ 0 the birth wall time on the anniversary date, as an instant whose UTC reading is that wall time.
   */
  anniversary(n: number): JdUt
  /** §1.2.2 `instant(Y)`: A(n) for whole Y, else A(n) + f·(A(n + 1) − A(n)), n = floor(Y), f = Y − n. */
  instant(y: number): JdUt
}

function checkIanaZone(zone: unknown, what: string): void {
  if (typeof zone !== 'string' || !isValidZone(zone)) throw new DashaError('INVALID_INPUT', `calendarYear: unknown IANA zone ${String(zone)}${what}`)
}

function checkFixedOffset(offsetMinutes: unknown, what: string): void {
  if (typeof offsetMinutes !== 'number' || !Number.isFinite(offsetMinutes) || Math.abs(offsetMinutes) >= 1440) {
    throw new DashaError('INVALID_INPUT', `calendarYear: ${what} must be finite and under 24 h, got ${String(offsetMinutes)}`)
  }
}

/**
 * §1.2.2 "Calendar zone `Z`", a birthplace clock: 1 … MAX_CLOCK_SEGMENTS segments in time order, the first from the
 * beginning (`fromUtcMs` null), every later one from an integer ms not before the one before it; each an IANA zone or a
 * fixed offset under 24 h.
 */
function checkClockSegments(segments: unknown): void {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > MAX_CLOCK_SEGMENTS) {
    throw new DashaError('INVALID_INPUT', `calendarYear: a clock needs 1 to ${MAX_CLOCK_SEGMENTS} segments`)
  }
  let prev = -Infinity
  segments.forEach((seg: unknown, i) => {
    const s = (typeof seg === 'object' && seg !== null ? seg : {}) as Record<string, unknown>
    const from = s['fromUtcMs']
    if (i === 0 ? from !== null : typeof from !== 'number' || !Number.isSafeInteger(from) || from < prev) {
      throw new DashaError('INVALID_INPUT', `calendarYear: clock segment ${i} must start ${i === 0 ? 'at null (the beginning)' : 'at an integer ms not before the segment before it'}, got ${String(from)}`)
    }
    if (typeof from === 'number') prev = from
    if (s['kind'] === 'zone') checkIanaZone(s['zone'], ` (clock segment ${i})`)
    else if (s['kind'] === 'fixed') checkFixedOffset(s['offsetMinutes'], `clock segment ${i} offset`)
    else throw new DashaError('INVALID_INPUT', `calendarYear: clock segment ${i} kind must be "zone" or "fixed"`)
  })
}

/** Validates a calendar zone (INVALID_INPUT on a malformed one). */
export function checkCalendarZone(z: DashaCalendarZone): void {
  if (z.kind === 'iana') {
    checkIanaZone(z.zone, '')
  } else if (z.kind === 'fixed') {
    checkFixedOffset(z.offsetMinutes, 'fixed offset')
  } else if (z.kind === 'clock') {
    checkClockSegments(z.segments)
  } else {
    throw new DashaError('INVALID_INPUT', 'calendarYear: calendar zone kind must be "iana", "fixed" or "clock"')
  }
  if (z.birthUtcMs !== undefined && !Number.isSafeInteger(z.birthUtcMs)) {
    throw new DashaError('INVALID_INPUT', `calendarYear: birthUtcMs must be an integer, got ${z.birthUtcMs}`)
  }
}

/**
 * §1.2.2 `offMs(u)`: the offset of Z at the UTC instant u (integer ms), in integer ms east of UTC; for a birthplace clock,
 * the offset of the segment in force at u (`clockSegmentAt`).
 */
export function offsetMsFn(z: DashaCalendarZone): (u: number) => number {
  if (z.kind === 'fixed') {
    const o = Math.round(60000 * z.offsetMinutes) // constant
    return () => o
  }
  if (z.kind === 'clock') {
    const segments = z.segments
    return (u) => {
      const s = clockSegmentAt(segments, u)
      if (s === null) throw new DashaError('INTERNAL', `calendarYear: no clock segment at ${u}`) // checkCalendarZone: the first is from null
      return s.kind === 'zone' ? Math.round(60000 * zoneOffsetMinutes(s.zone, u)) : Math.round(60000 * s.offsetMinutes)
    }
  }
  const zone = z.zone
  return (u) => Math.round(60000 * zoneOffsetMinutes(zone, u)) // tz offsets are whole seconds; round removes float noise
}

/** The model cache key of a calendar zone (every field the model reads). */
function zoneKey(z: DashaCalendarZone): string {
  if (z.kind === 'iana') return `i:${z.zone}`
  if (z.kind === 'fixed') return `f:${z.offsetMinutes}`
  return `c:${JSON.stringify(z.segments)}`
}

/**
 * Recently built models, shared by the four trees of one chart and by lazy expansion (an IANA anniversary costs 73 zone
 * lookups). Pure memoisation: a model depends only on (jdBirthUt, z).
 */
const MODEL_CACHE = new Map<string, CalendarYearModel>()
const MODEL_CACHE_SIZE = 16

/**
 * §1.2.2: builds `A(n)` and `instant(Y)` for a birth at `jdBirthUt` with calendar zone `z`. Anniversaries are computed
 * on demand and memoised (pure: each value depends only on jdBirthUt, z and n).
 */
export function makeCalendarYearModel(jdBirthUt: JdUt, z: DashaCalendarZone): CalendarYearModel {
  if (!Number.isFinite(jdBirthUt)) throw new DashaError('INVALID_INPUT', `jdBirthUt must be finite, got ${jdBirthUt}`)
  checkCalendarZone(z)
  const key = `${jdBirthUt}|${zoneKey(z)}|${z.birthUtcMs ?? ''}`
  const hit = MODEL_CACHE.get(key)
  if (hit !== undefined) return hit
  const model = buildModel(jdBirthUt, z)
  if (MODEL_CACHE.size >= MODEL_CACHE_SIZE) MODEL_CACHE.delete(MODEL_CACHE.keys().next().value as string)
  MODEL_CACHE.set(key, model)
  return model
}

function buildModel(jdBirthUt: JdUt, z: DashaCalendarZone): CalendarYearModel {
  const offMs = offsetMsFn(z)
  // Birth wall time, once per tree. u0: the birth's UTC millisecond (the chart's time resolution), else the nearest
  // millisecond of jdBirthUt (removes the ~40 µs float noise of a JD near 2.4e6).
  const fromJd = Math.floor((jdBirthUt - JD_UNIX_EPOCH) * MS_PER_DAY + 0.5)
  const u0 = z.birthUtcMs ?? fromJd
  if (Math.abs(u0 - fromJd) > MAX_UT1_UTC_MS) {
    throw new DashaError('INVALID_INPUT', `calendarYear: birthUtcMs ${u0} is ${u0 - fromJd} ms away from jdBirthUt ${jdBirthUt}`)
  }
  // o0: Z's offset at the birth; on a birthplace clock the offset used at birth, which the engine's clock reads there (a
  // pin or a reading chosen in a gap keeps its own offset, SCOPE ruling 11)
  const o0 = offMs(u0)
  const w0 = u0 + o0 // wall time as UTC-encoded ms
  const D0 = Math.floor(w0 / MS_PER_DAY)
  const t0 = w0 - D0 * MS_PER_DAY // ms into the wall day, 0 ≤ t0 < MS
  const birth = civilFromDays(D0)
  // §1.2.2 `B`, the base of every anniversary n ≠ 0: the birth's UTC millisecond as a JD when Z carries it, so that an
  // anniversary read as UTC is exactly the birth wall time even when jdBirthUt is UT1 (up to about 1 s from UTC, 0
  // before 1972); else jdBirthUt itself (its UTC reading is the birth by definition). "Read as UTC" is display §9.6.0
  // "Wall time of an instant".
  const B = z.birthUtcMs === undefined ? jdBirthUt : JD_UNIX_EPOCH + z.birthUtcMs / MS_PER_DAY
  const cache = new Map<number, JdUt>()

  function anniversary(n: number): JdUt {
    if (!Number.isInteger(n)) throw new DashaError('INTERNAL', `calendarYear: anniversary index ${n} is not an integer`)
    if (n === 0) return jdBirthUt // exactly, never recomputed
    const hit = cache.get(n)
    if (hit !== undefined) return hit
    const y = birth.year + n
    const m = birth.month
    let d = birth.day
    if (m === 2 && d === 29 && !isLeapYear(y)) d = 28 // 29 Feb birth: 28 Feb in common years (java.time plusYears)
    const Dn = dayIndex(y, m, d)
    const L = Dn * MS_PER_DAY + t0 // the birth wall time on that date, UTC-encoded
    let oStar = o0
    if (z.kind !== 'fixed') {
      const O = new Set<number>() // every offset in force within ±36 h of L
      for (let k = -OFFSET_WINDOW_HOURS; k <= OFFSET_WINDOW_HOURS; k++) O.add(offMs(L + k * MS_PER_HOUR))
      const V = [...O].filter((o) => offMs(L - o) === o) // offsets under which the wall time L exists
      if (V.length > 0) {
        // 1 element normally; 2 in a DST overlap: keep the birth offset if possible, else the earlier (larger) offset.
        oStar = V.includes(o0) ? o0 : Math.max(...V)
      } else {
        // L falls in a DST gap: the offset before the transition, so the wall time moves forward by the gap.
        oStar = offMs(L - Math.max(...O))
      }
    }
    const a = B + (Dn - D0) + (o0 - oStar) / MS_PER_DAY // evaluated in this order (spec §1.2.2)
    cache.set(n, a)
    return a
  }

  function instant(yOff: number): JdUt {
    if (!Number.isFinite(yOff)) throw new DashaError('INTERNAL', `calendarYear: year offset ${yOff} is not finite`)
    const n = Math.floor(yOff)
    const f = yOff - n
    if (f === 0) return anniversary(n)
    const an = anniversary(n)
    return an + f * (anniversary(n + 1) - an) // evaluated exactly in this form (spec §1.2.2)
  }

  return { zone: { ...z }, anniversary, instant }
}

/**
 * dashas §1.2.2 `birthUtcMs`: the largest difference, in ms, between the birth millisecond derived from the entered
 * wall time and the millisecond of the time resolution's `utcIso` when `dateTime` is the wall time that was resolved.
 * `utcIso` is `wall − 60000 × offsetMinutes` cut to a whole millisecond (truncated or rounded), the derived one
 * `wall − round(60000 × offsetMinutes)`, so the two differ by at most 1 ms. More means that `dateTime` is not the
 * resolved wall time (`computeChartAt` takes a resolution whose `dateTime` need only carry the civil date: the
 * cross-check runner, unknown-time candidate charts), and the `utcIso` millisecond is used.
 */
const MAX_ENTERED_UTC_MS = 1

/**
 * dashas §1.2.2 / §1.6: the chart's calendar zone `Z`: the chart's civil zone by the one shared rule
 * (`chartWallZone`, src/shared/format.ts): the birthplace's clock when the time resolution carries `birthplaceClock`
 * (SCOPE rulings 9 and 11, also for a drifted pin, whose birth the clock reads on the pinned offset); else the
 * birth place's IANA zone when `timeMode` is `"zone"` or `"ishtakala"` (SCOPE ruling 13: an iṣṭakāla whose offset comes
 * from the zone is a zone chart), the offset used at birth came from that zone's rules (`iana`,
 * `iana-choice`, `iana-zoneLmt`) and, for a reopened chart with a pinned resolution, today's zone rules still give that
 * offset (`unpinned.drift` is not true); otherwise the fixed offset actually used (birthplace LMT, LMT mode, a user or
 * war-time-corrected offset, a pinned offset that today's rules no longer give). INVALID_INPUT when the time is not
 * resolved.
 *
 * `birthUtcMs` (set when the time resolution has a `utcIso`) is the birth's UTC millisecond, chosen so that its wall
 * reading under the offset used at birth is exactly the entered wall time: `wall − round(60000 × offsetMinutes)`, `wall`
 * the entered date and time as UTC-encoded ms, when the clock time was entered (a clock time mode with the time
 * known) and `dateTime` is the wall time the resolution resolved (within 1 ms of `utcIso`); otherwise (an iṣṭakāla
 * birth, whose wall time is derived; an unknown time, whose clock fields are ignored; a `computeChartAt` resolution
 * whose `dateTime` carries only the civil date) the millisecond of `utcIso`. With it the birth wall date is the
 * entered one even when `jdUt` is UT1 (up to about 1 s from UTC, which can move a birth just after midnight to the
 * previous date), and every anniversary reads as the entered wall time to the millisecond even when the offset is not
 * a whole number of milliseconds (LMT, 4 × longitude: `utcIso`, cut to a whole millisecond, read back 1 ms early after
 * 1970).
 */
export function dashaCalendarZone(
  input: Pick<ChartInput, 'timeMode' | 'place' | 'dateTime' | 'timeKnown'>,
  time: Pick<TimeResolution, 'offsetMinutes' | 'offsetSource' | 'utcIso' | 'unpinned' | 'birthplaceClock'>,
): DashaCalendarZone {
  let birthUtcMs: number | undefined
  if (time.utcIso !== null) {
    const ms = Date.parse(time.utcIso)
    if (!Number.isSafeInteger(ms)) throw new DashaError('INVALID_INPUT', `calendar zone: unreadable utcIso ${time.utcIso}`)
    birthUtcMs = ms
    if (input.timeKnown !== false && input.timeMode !== 'ishtakala' && time.offsetMinutes !== null) {
      const entered = enteredWallMs(input.dateTime) - Math.round(60000 * time.offsetMinutes)
      if (Number.isSafeInteger(entered) && Math.abs(entered - ms) <= MAX_ENTERED_UTC_MS) birthUtcMs = entered
    }
  }
  const tail = birthUtcMs === undefined ? {} : { birthUtcMs }
  const zone = chartWallZone(input, time)
  if (zone === null) throw new DashaError('INVALID_INPUT', 'calendar zone: the birth time is not resolved')
  if (zone.kind === 'clock') return { kind: 'clock', segments: zone.segments, ...tail }
  return zone.kind === 'iana' ? { kind: 'iana', zone: zone.zone, ...tail } : { kind: 'fixed', offsetMinutes: zone.offsetMinutes, ...tail }
}

/** The entered civil date and time as UTC-encoded ms (proleptic Gregorian; NaN for non-numeric fields). */
function enteredWallMs(dt: ChartInput['dateTime']): number {
  return dayIndex(dt.year, dt.month, dt.day) * MS_PER_DAY + ((dt.hour * 60 + dt.minute) * 60 + dt.second) * 1000
}
