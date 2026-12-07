/**
 * Regressions for the vara and the day-panchanga date (astro-core §6.2 Review log 10, panchanga §7).
 *
 * 1. Date line. The vara was the weekday of the sunrise's local-MEAN-time date. For places whose zone is on the
 *    other side of the date line from their longitude (Samoa UTC+13 at 171.8°W, Kiribati Line Is. UTC+14 at 157.4°W,
 *    Tonga), that date is one day behind the civil date: every vara was a day behind the civil weekday, and
 *    dayPanchanga('2025-03-21') returned the sunrise of the next local date.
 * 2. Polar circle. Just before polar day the sunrise can fall shortly after or before LMT midnight, so two
 *    consecutive Hindu days got the same vara (and a weekday was skipped).
 * Fix: vara = weekday of the sunrise's canonical window (consecutive windows ⇒ consecutive varas), plus the whole-day
 * date-line shift k = round((zoneOffset − 4·lon) / 1440 min); sunriseOnCivilDate(D) searches LMT date D − k.
 */
import { resolve } from 'node:path'
import { DateTime } from 'luxon'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, Place } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings } from '@engine/index'
import { canonicalSunrise, hinduDayAt } from '@engine/ephemeris'
import { dayPanchanga } from '@engine/panchanga'
import { dateLineShift } from '@engine/math'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const PLACES: [Place, number][] = [
  [{ name: 'Apia', lat: -13.83, lon: -171.76, elevation: 0, tz: 'Pacific/Apia' }, 1],
  [{ name: 'Kiritimati', lat: 1.87, lon: -157.4, elevation: 0, tz: 'Pacific/Kiritimati' }, 1],
  [{ name: "Nuku'alofa", lat: -21.14, lon: -175.2, elevation: 0, tz: 'Pacific/Tongatapu' }, 1],
  [{ name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' }, 0],
  [{ name: 'Honolulu', lat: 21.31, lon: -157.86, elevation: 0, tz: 'Pacific/Honolulu' }, 0],
]

const civil = (jd: number, tz: string): DateTime => DateTime.fromMillis((jd - 2440587.5) * 86400000, { zone: tz })

describe('date-line places: vara and day panchanga follow the civil date (astro-core §6.2 R10)', () => {
  for (const [place, k] of PLACES) {
    it(`${place.name}: shift ${k}; dayPanchanga(2025-03-21) is the Friday sunrise on 03-21 local`, () => {
      const off = DateTime.fromObject({ year: 2025, month: 3, day: 21, hour: 12 }, { zone: place.tz }).offset
      expect(dateLineShift(off, place.lon)).toBe(k)
      const d = dayPanchanga('2025-03-21', place, DEFAULT_CALC_SETTINGS)
      expect(civil(d.sun.sunrise as number, place.tz).toISODate()).toBe('2025-03-21')
      expect(d.vara?.index).toBe(5) // Friday
      const c = computeChart(
        { name: 'x', dateTime: { year: 2025, month: 3, day: 21, hour: 12, minute: 0, second: 0 }, place, timeMode: 'zone' },
        DEFAULT_CALC_SETTINGS,
      )
      expect(c.panchanga.vara).toMatchObject({ index: 5, civilWeekday: 5, differsFromCivil: false })
      expect(c.panchanga.sun.sunrise).toBe(d.sun.sunrise)
    })
  }

  it('Apia before 2011-12-30 (UTC−11) keeps the LMT date: shift 0, Friday 2011-03-25', () => {
    const place = PLACES[0]?.[0] as Place
    const d = dayPanchanga('2011-03-25', place, DEFAULT_CALC_SETTINGS)
    expect(civil(d.sun.sunrise as number, place.tz).toISODate()).toBe('2011-03-25')
    expect(d.vara?.index).toBe(5)
  })

  it('a chart in LMT mode at Apia keeps the LMT date convention', () => {
    const place = PLACES[0]?.[0] as Place
    const input: ChartInput = { name: 'x', dateTime: { year: 2025, month: 3, day: 21, hour: 12, minute: 0, second: 0 }, place, timeMode: 'lmt' }
    const c = computeChart(input, DEFAULT_CALC_SETTINGS)
    expect(c.panchanga.vara).toMatchObject({ index: 5, civilWeekday: 5 })
  })
})

describe('polar circle: consecutive Hindu days have consecutive varas (astro-core §6.2 R10)', () => {
  for (const definition of ['hinduGeometric', 'upperLimbRefracted'] as const) {
    it(`${definition}, lat −67..−64, Oct 2025 – Feb 2026`, () => {
      const s = mergeCalcSettings({ core: { sunrise: { definition } } })
      let pairs = 0
      for (let lat = -67; lat <= -64; lat += 0.2) {
        const geo = { lat, lon: 0, elevation: 0 }
        let prev: { r: number; v: number } | null = null
        for (let n = 2460950; n < 2461080; n++) {
          const r = canonicalSunrise(n, geo, s)
          if (r === null) {
            prev = null
            continue
          }
          const v = hinduDayAt(r + 0.01, geo, s).vara as number
          if (prev !== null && Math.abs(r - prev.r - 1) < 0.2) {
            expect(v).toBe((prev.v + 1) % 7)
            pairs++
          }
          prev = { r, v }
        }
      }
      expect(pairs).toBeGreaterThan(1000)
    })
  }

  it('the reviewer case: lat −67, lon 0, sunrises 2025-12-10 00:13 LMT (Wed) and 23:56 LMT (Thu)', () => {
    const geo = { lat: -67, lon: 0, elevation: 0 }
    const a = hinduDayAt(2461019.5 + 0.2, geo, DEFAULT_CALC_SETTINGS) // 2025-12-10 04:48 UT
    expect(a.vara).toBe(3)
    const b = hinduDayAt((a.nextSunrise as number) + 0.01, geo, DEFAULT_CALC_SETTINGS)
    expect(b.vara).toBe(4)
  })
})

describe('cross-check dump of a fixed-offset case uses the case offset for the day panchanga', () => {
  // The dump's synthetic place has tz "UTC"; before the fix dayPanchanga took the date-line shift from that zone
  // (k = 0) while the date came from the case's +14 h clock, so panchanga-ext showed the next day's sunrise.
  it('Kiritimati +14 h, 2025-03-21 18:48 local: panchanga-ext and birth vara are Friday', async () => {
    const { computeChartForInstant, sweDeltaTSeconds } = await import('@engine/index')
    const { panchangaExtDump } = await import('@engine/dump')
    const r = computeChartForInstant(
      { id: 'kir', jd_ut: 2460755.7, lat: 1.87, lon: -157.4, alt: 0, tz_offset_hours: 14 },
      DEFAULT_CALC_SETTINGS,
      sweDeltaTSeconds,
    )
    const ext = panchangaExtDump(r)
    expect(ext.date).toBe('2025-03-21')
    expect(ext.vara).toBe(5)
    expect(civil(ext.sunrise_jd as number, 'Pacific/Kiritimati').toISODate()).toBe('2025-03-21')
    expect(r.panchanga.vara?.index).toBe(5)
  })
})
