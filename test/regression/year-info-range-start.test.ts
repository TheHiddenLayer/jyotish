/**
 * Regression (review finding "yearInfoAt at the start of the supported range"). Every chart and day panchanga from
 * 1800-02-01 (the first supported civil date, astro-core §1.3) to the 1800 Chaitra start threw DATE_OUT_OF_RANGE:
 * - `chaitraStarts(1800)` started its Meena-sankranti search at 1800-01-01 0h UT = JD 2378496.5 < JD_UT_MIN.
 * - Instants before the 1800 year start also evaluated `yearStart(1799)` (never used) and `meshaSankranti(1799)`
 *   (out of the ephemeris).
 * Fix: the search starts at max(Jan 1, JD_UT_MIN), the previous year's start is not computed, and an out-of-range
 * Mesha sankranti is bracketed (panchanga §13.4, Review log R2).
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings } from '@engine/index'
import { dayPanchanga, jovianIndex, meshaSankranti, yearInfoAt } from '@engine/panchanga'
import { gregorianToJd } from '@engine/math'
import { SELECTABLE_AYANAMSA_MODES } from '@shared/settings'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const DELHI = { name: 'Delhi', lat: 28.6, lon: 77.2, elevation: 0, tz: 'Asia/Kolkata' }
const APIA = { name: 'Apia', lat: -13.8, lon: -171.8, elevation: 0, tz: 'Pacific/Apia' }

const chart = (y: number, m: number, d: number, h = 12, place = DELHI): ChartInput => ({
  name: 'x',
  dateTime: { year: y, month: m, day: d, hour: h, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
})

describe('year info near 1800-02-01 (astro-core §1.3, panchanga §13)', () => {
  it('charts from 1800-02-01 to 1801-04-20 compute', () => {
    for (const [y, m, d] of [
      [1800, 2, 1],
      [1800, 6, 15],
      [1800, 12, 31],
      [1801, 1, 15],
      [1801, 3, 1],
      [1801, 4, 20],
    ] as const) {
      const c = computeChart(chart(y, m, d), DEFAULT_CALC_SETTINGS)
      expect(c.panchanga.year.shaka).toBeGreaterThan(1720)
    }
    expect(() => computeChart(chart(1800, 2, 1, 0, APIA), DEFAULT_CALC_SETTINGS)).not.toThrow()
  })

  it('day panchanga on 1800-02-01 computes with every north-samvatsara rule', () => {
    for (const north of ['jovianAtMeshaSankranti', 'fixedOffset'] as const) {
      const s = mergeCalcSettings({ panchanga: { samvatsara: { north } } })
      const p = dayPanchanga('1800-02-01', DELHI, s)
      expect(p.year).not.toBeNull()
    }
  })

  it('charts and the day panchanga on 1800-02-01 compute under every calendar ayanamsa (panchanga §2.5)', () => {
    // The year info resolves its own (calendar) settings, so a calendar ayanamsa unlike the chart's must still
    // bracket the out-of-range 1799 Mesha sankranti and start its Meena search inside the range.
    for (const calendarAyanamsa of ['chart', ...SELECTABLE_AYANAMSA_MODES] as const) {
      for (const mode of ['LAHIRI', 'RAMAN'] as const) {
        const s = mergeCalcSettings({ core: { ayanamsa: { mode } }, panchanga: { calendarAyanamsa } })
        const c = computeChart(chart(1800, 2, 1), s)
        expect(c.panchanga.year.shaka, `${calendarAyanamsa}/${mode}`).toBe(1721)
        expect(c.panchanga.calendarAyanamsa).toBe(calendarAyanamsa === 'chart' ? mode : calendarAyanamsa)
        const p = dayPanchanga('1800-02-01', DELHI, s)
        expect(p.year?.shaka, `${calendarAyanamsa}/${mode} day`).toBe(1721)
      }
    }
  })

  it('before the 1800 Chaitra start the year is Shaka 1721 (began in 1799); after it, Shaka 1722', () => {
    const feb = yearInfoAt(gregorianToJd(1800, 2, 1, 6), DEFAULT_CALC_SETTINGS)
    expect(feb.shaka).toBe(1721)
    expect(feb.startGregorianYear).toBe(1799)
    expect(feb.vsChaitradi).toBe(1856)
    expect(feb.kali).toBe(4900)
    expect(feb.samvatsaraSouth).toBe((1721 + 11) % 60)
    const may = yearInfoAt(gregorianToJd(1800, 5, 1, 6), DEFAULT_CALC_SETTINGS)
    expect(may.shaka).toBe(1722)
  })

  it('the bracketed 1799 north samvatsara equals the Jovian index throughout the possible Mesha-sankranti span', () => {
    // MeshaSankranti(1799) ∈ [MS(1800) − 378, MS(1800) − 353] (sidereal Sun speed ∈ [0.952, 1.020] °/day).
    const ms1800 = meshaSankranti(1800, DEFAULT_CALC_SETTINGS)
    const feb = yearInfoAt(gregorianToJd(1800, 2, 1, 6), DEFAULT_CALC_SETTINGS)
    expect(feb.samvatsaraNorth).toBe(jovianIndex(ms1800 - 378))
    expect(feb.samvatsaraNorth).toBe(jovianIndex(ms1800 - 353))
    // Lahiri MS(1799) ≈ 1799-04-11; the Jovian year 4957 runs 1798-12-14 .. 1799-12-10 ⇒ index (4957 + 26) mod 60.
    expect(feb.samvatsaraNorth).toBe((4957 + 26) % 60)
  })
})
