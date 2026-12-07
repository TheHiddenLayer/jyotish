/**
 * Regression (review finding "chartZone ignores TimeResolution.offsetSource"). For timeMode = zone the renderer always
 * formatted instants in the IANA zone, even when the engine resolved the birth with the DEFAULT
 * lmtPolicy = birthplaceLongitude (offsetSource 'birthplaceLmt', offset = lon × 4 min, astro-core §4.4). The birth
 * time, dasha dates and sunrise times were then shown in the zone city's LMT: Delhi 1850-03-10 06:00 was shown as
 * 06:44:32. Fix: the chart zone is the IANA zone only when the offset came from the zone's own rules.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris } from '@engine/index'
import { chartZone, fmtDateTime, wallParts } from '../../src/renderer/src/model/time'

initEphemeris(resolve('resources/ephe'))

const input = (tz: string, lat: number, lon: number, year: number): ChartInput => ({
  name: 'x',
  dateTime: { year, month: 3, day: 10, hour: 6, minute: 0, second: 0 },
  place: { name: 'p', lat, lon, elevation: 0, tz },
  timeMode: 'zone',
})

describe('chart zone follows the resolved offset source (astro-core §4.4, display §8.2)', () => {
  for (const [name, i] of [
    ['Delhi 1850 (Asia/Kolkata LMT era)', input('Asia/Kolkata', 28.61, 77.21, 1850)],
    ['Springfield IL 1870 (America/Chicago LMT era)', input('America/Chicago', 39.8, -89.64, 1870)],
  ] as const) {
    it(`${name}: birth instant formats back to the entered 06:00`, () => {
      const c = computeChart(i, DEFAULT_CALC_SETTINGS)
      expect(c.time.offsetSource).toBe('birthplaceLmt')
      const z = chartZone(c.input, c.time)
      expect(z).toMatchObject({ kind: 'fixed', offsetMinutes: c.time.offsetMinutes })
      expect(z.label).toMatch(/^LMT /)
      const p = wallParts(c.time.jdUt + 1 / 86400, z) // +1 s: UT1 vs UTC (< 0.9 s) must not truncate to 05:59:59
      expect([p.year, p.month, p.day, p.hour, p.minute]).toEqual([i.dateTime.year, 3, 10, 6, 0])
      expect(fmtDateTime(c.time.jdUt + 1 / 86400, z, DEFAULT_DISPLAY_SETTINGS)).toContain('06:00')
    })
  }

  it('a zone-rule offset keeps the IANA zone (Delhi 1990)', () => {
    const c = computeChart(input('Asia/Kolkata', 28.61, 77.21, 1990), DEFAULT_CALC_SETTINGS)
    expect(chartZone(c.input, c.time)).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' })
  })
})
