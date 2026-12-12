/**
 * PA3: the lunisolar months of the year that begins with Caitra (docs/spec/redesign/IR-PA3.md; INSTRUMENTS-PORT §5.3,
 * §5.4). Owner IR-PA3.
 *
 * - Every angle is the geocentric sidereal longitude on the calendar basis C = `calendarSettings(settings)` (IR-PA3 §0,
 *   panchanga §2.5): λS, E = norm(λM − λS) and the Sun's sign r(t). The place is never read (§1).
 * - The year runs from panchanga §13.1's `yearStart` to the first (or, with `startsAtAdhikaChaitra` false, the last)
 *   new moon of the next Caitra run, found by a chain of new moons (§2.1). The months are panchanga §12.2's amānta
 *   months along that chain (§2.2), with the twelve saṃkrāntis of the year (§2.3), the decisive saṃkrānti of each new
 *   moon that bounds an adhika or kṣaya month (§2.4) and the Sun's series (§2.5).
 * - The roots are panchanga §9.1's, refined to 0.01 s: `angleCrossingAfter` for the new moons and the saṃkrāntis, and
 *   `elementStart` and `elementEnd` of the Sun's sign for the margins, whose float guards keep each margin consistent
 *   with r (§2.4 "The guards").
 */
import type { CalendarMonth, CalendarYear, CalendarYearRequest, ChartInput, JdUt, Place } from '@shared/types'
import { effectiveCalendarAyanamsa } from '@shared/settings'
import { EphemerisError, siderealLongitude } from './ephemeris'
import { mod, wrap180 } from './math'
import { angleCrossingAfter, calendarSettings, elementEnd, elementIndexFromAngle, elementStart, yearStart } from './panchanga'
import { transitSeries } from './series'
import { TimeError } from './time'
import { TransitError, type CancelSignal } from './transits'

/** §2.6: the record's fixed `source`. */
export const CALENDAR_YEAR_SOURCE = 'Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga §12.2, §13.1'

/**
 * §2.1: each new-moon search starts this many days after the last new moon. No lunation of 1800–2398 is shorter than
 * 29.27 d, so the first new moon after `nm + 26` is the first after `nm`. Normative: the oracle brackets alike.
 */
const NEW_MOON_SEARCH_OFFSET_DAYS = 26

/** §2.1: the chain's searches; 12 or 13 reach the next Caitra run, one more past it when the year ends at its last. */
const MAX_NEW_MOON_SEARCHES = 14

/**
 * §1 (c): runs `compute`, and turns the ephemeris layer's range error (the only one translated: IC §6 lets an entry
 * refuse more with INVALID_INPUT alone) into INVALID_INPUT with `message`.
 */
function refusingOutOfRange<T>(compute: () => T, message: string): T {
  try {
    return compute()
  } catch (e) {
    if (e instanceof EphemerisError && e.code === 'DATE_OUT_OF_RANGE') throw new TimeError('INVALID_INPUT', message)
    throw e
  }
}

function cancelled(signal: CancelSignal | undefined): void {
  if (signal?.aborted === true) throw new TransitError('CANCELLED', 'The calendar year was cancelled')
}

/**
 * §2.5, I8: the request for the Sun's series over [start, end] on C. C is geocentric, so `transitSeries` reads nothing
 * of `input` (IR-SKY §3.8: it reads the place only for topocentric positions and never the birth instant). The input
 * therefore carries the request's place and inert birth fields, 1 January 0:00 of `year`. Request R1 asks IR-SKY for
 * an entry that takes no ChartInput.
 */
function seriesInput(place: Place, year: number): ChartInput {
  return { name: 'calendarYear', dateTime: { year, month: 1, day: 1, hour: 0, minute: 0, second: 0 }, place, timeMode: 'zone' }
}

/**
 * IPC `calendarYear` (PA3; IR-PA3 §1–§2): the amānta months of the year that begins with Caitra of `req.year`, its
 * twelve saṃkrāntis, the margins of its adhika and kṣaya months and the Sun's series, on the calendar basis.
 *
 * Refuses a year with no Caitra of its own by passing `yearStart`'s error on (§1 (a); INVALID_INPUT once request R2
 * lands), and with INVALID_INPUT a year whose next year has no Caitra (§1 (b)) and a year whose computation needs an
 * instant outside the ephemeris range, before its start (§1 (c1)) or after its end (§1 (c2)). Polls `opts.signal`
 * before `yearStart`, before each new-moon search, before the saṃkrānti chain, before the margins and before the Sun's
 * series.
 */
export function calendarYear(req: CalendarYearRequest, opts: { signal?: CancelSignal } = {}): CalendarYear {
  const { signal } = opts
  const { settings, year } = req
  const calA = effectiveCalendarAyanamsa(settings)
  const C = calendarSettings(settings)
  const af = settings.panchanga.year.startsAtAdhikaChaitra
  cancelled(signal)
  // §1 (c1): inside yearStart only the search back from the Mīna saṃkrānti can leave the range, at its start
  const start = refusingOutOfRange(
    () => yearStart(year, settings),
    `request.year: finding the start of the calendar year ${year} under the calendar ayanāṃśa ${calA} needs an instant before the start of the ephemeris range`,
  )
  // §1 (c2): every later search lies after the start of the range
  return refusingOutOfRange(() => {
    // §2.1: the chain of new moons nm[0 … J], with λS and the Sun's sign r at each (panchanga §2.2: norm, then clamp).
    const nm: JdUt[] = [start]
    const lon: number[] = [siderealLongitude(start, 'Su', C)]
    const r: number[] = [elementIndexFromAngle('sunRashi', lon[0]!)]
    let J = -1
    for (let j = 1; j <= MAX_NEW_MOON_SEARCHES && J < 0; j++) {
      cancelled(signal)
      const t = angleCrossingAfter('tithi', 0, nm[j - 1]! + NEW_MOON_SEARCH_OFFSET_DAYS, C)
      const l = siderealLongitude(t, 'Su', C)
      nm.push(t)
      lon.push(l)
      r.push(elementIndexFromAngle('sunRashi', l))
      if (af && r[j] === 11 && r[j - 1] !== 11) J = j // the first new moon of the next Caitra run
      else if (!af && r[j - 1] === 11 && r[j] !== 11 && j >= 2) J = j - 1 // the last new moon of the next run
    }
    if (J < 0) {
      throw new TimeError(
        'INVALID_INPUT',
        `request.year: the year after ${year} has no Caitra under the calendar ayanāṃśa ${calA} (Caitra is the dropped name of a kṣaya month), so the calendar year ${year} has no end`,
      )
    }
    const end = nm[J]!

    // §2.2: panchanga §12.2's amānta month of each lunation; k = (r2 − r1) mod 12 saṃkrāntis in (nm[i], nm[i+1]].
    const months: CalendarMonth[] = []
    for (let i = 0; i < J; i++) {
      const k = mod(r[i + 1]! - r[i]!, 12)
      months.push({ name: mod(r[i]! + 1, 12), adhika: k === 0, kshayaFollows: k === 2, start: nm[i]!, end: nm[i + 1]! })
    }

    // §2.3: Meṣa … Mīna in turn; r(start) = 11, so the first crossing after start is 0°.
    cancelled(signal)
    const sankrantis: CalendarYear['sankrantis'] = []
    let prev = start
    for (let sign = 0; sign < 12; sign++) {
      prev = angleCrossingAfter('sunRashi', 30 * sign, prev, C)
      sankrantis.push({ jdUt: prev, sign })
    }

    // §2.4: one margin per new moon that bounds an adhika or a kshayaFollows month. Both rows cannot hold at one new
    // moon (two adhika or two kṣaya months in a row are impossible), and one row holding twice is the same root.
    cancelled(signal)
    const margins: CalendarYear['margins'] = []
    for (let i = 0; i <= J; i++) {
      const before = months[i - 1]
      const after = months[i]
      // the decisive saṃkrānti is the start of the Sun's sign r at the new moon, the last saṃkrānti at or before it
      // (an adhika month starts here, or a kshayaFollows month ends here), or the end of that sign, the first one
      // after it (an adhika month ends here, or a kshayaFollows month starts here). panchanga's element start and
      // end carry the float guards of §2.4, so the saṃkrānti agrees with r even within rounding of the boundary.
      const atOrBefore = after?.adhika === true || before?.kshayaFollows === true
      const following = before?.adhika === true || after?.kshayaFollows === true
      if (!atOrBefore && !following) continue
      const t = nm[i]!
      const sign = atOrBefore ? r[i]! : mod(r[i]! + 1, 12)
      const s = atOrBefore ? elementStart('sunRashi', r[i]!, t, C) : elementEnd('sunRashi', r[i]!, t, C)
      margins.push({ newMoonJdUt: t, sankrantiJdUt: s, sign, hours: (s - t) * 24, arcmin: wrap180(30 * sign - lon[i]!) * 60 })
    }

    // §2.5: IR-SKY's series of the Sun over [start, end] on C (it polls the signal on its own); one body asked, one
    // series returned.
    cancelled(signal)
    const sun = transitSeries({ input: seriesInput(req.place, year), settings: C, bodies: ['Su'], startJdUt: start, endJdUt: end }, { signal }).series[0]!

    return { start, end, calendarAyanamsa: calA, months, sankrantis, margins, sun, source: CALENDAR_YEAR_SOURCE }
  }, `request.year: computing the calendar year ${year} under the calendar ayanāṃśa ${calA} needs an instant after the end of the ephemeris range`)
}
