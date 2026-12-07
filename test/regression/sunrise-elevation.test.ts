/**
 * Regression (review finding "core.sunrise.useElevation changes nothing measurable"). The setting only passed the
 * elevation as geopos[2] to swe_rise_trans, which applies no horizon dip: at 2500 m the sunrise moved by 0.3 ms.
 * Fix (astro-core §6.1 Review log 11): for the refracted (apparent, topocentric) definitions the horizon is lowered
 * by SE's dip of the horizon for the elevation (swe_rise_trans_true_hor with horhgt = −100, SE calc_dip after
 * Thom 1973). hinduGeometric is geocentric by definition, so the setting does not apply to it.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { initEphemeris, mergeCalcSettings } from '@engine/index'
import { dayPanchanga } from '@engine/panchanga'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const HIGH = { name: 'Delhi @ 2500 m', lat: 28.61, lon: 77.21, elevation: 2500, tz: 'Asia/Kolkata' }
const sun = (definition: 'hinduGeometric' | 'upperLimbRefracted' | 'discCentreRefracted', useElevation: boolean) =>
  dayPanchanga('2025-07-01', HIGH, mergeCalcSettings({ core: { sunrise: { definition, useElevation } } })).sun

describe('sunrise.useElevation (astro-core §6.1 Review log 11)', () => {
  for (const def of ['upperLimbRefracted', 'discCentreRefracted'] as const) {
    it(`${def}: 2500 m makes the sunrise 5–10 min earlier and the sunset as much later`, () => {
      const off = sun(def, false)
      const on = sun(def, true)
      const dr = ((off.sunrise as number) - (on.sunrise as number)) * 1440
      const ds = ((on.sunset as number) - (off.sunset as number)) * 1440
      expect(dr).toBeGreaterThan(5)
      expect(dr).toBeLessThan(10)
      expect(ds).toBeGreaterThan(5)
      expect(ds).toBeLessThan(10)
    })
  }
  it('hinduGeometric (geocentric): unchanged', () => {
    expect(sun('hinduGeometric', true)).toEqual(sun('hinduGeometric', false))
  })
  it('elevation 0: unchanged for every definition', () => {
    const lo = { ...HIGH, elevation: 0 }
    for (const def of ['upperLimbRefracted', 'discCentreRefracted'] as const) {
      const a = dayPanchanga('2025-07-01', lo, mergeCalcSettings({ core: { sunrise: { definition: def, useElevation: true } } })).sun
      const b = dayPanchanga('2025-07-01', lo, mergeCalcSettings({ core: { sunrise: { definition: def, useElevation: false } } })).sun
      expect(a).toEqual(b)
    }
  })
})
