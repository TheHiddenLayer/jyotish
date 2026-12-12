/**
 * Regression (review finding "core.sunrise.useElevation changes nothing measurable"). The setting only passed the
 * elevation as geopos[2] to swe_rise_trans, which applies no horizon dip: at 2500 m the sunrise moved by 0.3 ms.
 * Fix (astro-core §6.1 Review log 11): for the refracted (apparent, topocentric) definitions the horizon is lowered
 * by SE's dip of the horizon for the elevation (swe_rise_trans_true_hor with horhgt = −100, SE calc_dip after
 * Thom 1973). hinduGeometric is geocentric by definition, so the setting does not apply to it.
 *
 * The Moon follows the same rule (astro-core §6.5): the refracted definitions take the dip; for hinduGeometric (Moon:
 * topocentric disc centre, no refraction) the elevation changes only the topocentric parallax: 2500 m of height
 * moves the Moon's direction at the horizon by h/Δ ≈ 2.5 km / 384 400 km ≈ 1.34″, i.e. 0.10–0.13 s at that rate.
 * Expected size: the dip at 2500 m is about 1.5°, and at New Delhi a body rises at 10.6–13.2°/h (|δ| ≤ 28.6°), so
 * the event moves by 6.8–8.5 min; [5, 10] min as for the Sun.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { GeoPosition, SunriseDefinition } from '@shared/types'
import { initEphemeris, mergeCalcSettings } from '@engine/index'
import { moonEventsBetween } from '@engine/ephemeris'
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

describe('sunrise.useElevation for the Moon (astro-core §6.5)', () => {
  const at = (elevation: number): GeoPosition => ({ lat: 28.61, lon: 77.21, elevation, dateLineShift: 0 })
  const t0 = 2460857.5 - 5.5 / 24 // 2025-07-01 00:00 IST
  const events = (definition: SunriseDefinition, useElevation: boolean, elevation = 2500) =>
    moonEventsBetween(t0, t0 + 1, at(elevation), mergeCalcSettings({ core: { sunrise: { definition, useElevation } } }))
  for (const def of ['upperLimbRefracted', 'discCentreRefracted'] as const) {
    it(`${def}: 2500 m makes the moonrise 5–10 min earlier and the moonset as much later`, () => {
      const off = events(def, false)
      const on = events(def, true)
      expect(on.map((e) => e.kind)).toEqual(off.map((e) => e.kind))
      expect(off.length).toBeGreaterThan(0)
      off.forEach((e, i) => {
        const d = (e.jdUt - (on[i]?.jdUt as number)) * 1440 * (e.kind === 'rise' ? 1 : -1)
        expect(d, e.kind).toBeGreaterThan(5)
        expect(d, e.kind).toBeLessThan(10)
      })
    })
  }
  it('hinduGeometric: only the topocentric parallax moves the events, by about 0.1 s (< 0.15 s)', () => {
    const off = events('hinduGeometric', false)
    const on = events('hinduGeometric', true)
    expect(on.map((e) => e.kind)).toEqual(off.map((e) => e.kind))
    off.forEach((e, i) => {
      const d = Math.abs(e.jdUt - (on[i]?.jdUt as number)) * 86400
      expect(d, e.kind).toBeGreaterThan(0.05)
      expect(d, e.kind).toBeLessThan(0.15)
    })
  })
  it('elevation 0: unchanged for every definition', () => {
    for (const def of ['hinduGeometric', 'upperLimbRefracted', 'discCentreRefracted'] as const) {
      expect(events(def, true, 0)).toEqual(events(def, false, 0))
    }
  })
})
