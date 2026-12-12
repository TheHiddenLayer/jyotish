/**
 * The Vedic-day seam (src/engine/vedicDay.ts; plan C2, W1 owner E5) returns the published contract `VedicDay`
 * (src/shared/types/positions.ts; astro-core §6.4.3): the `hinduDayAt` events, the vara with its lord (whenever the
 * sunrise exists), `dayNight`, and the flags / missing events derived from which events are null. Checked over a year
 * at an ordinary latitude and inside the Arctic circle, where every flag combination occurs.
 *
 * Behaviour-neutral for the chart: jaimini's special lagnas and upagrahas receive the seam's day as their own
 * `{sunrise, sunset, nextSunrise, vara: number | null}` view (chart.ts); they equal what jaimini's own day gives.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { GeoPosition, PlanetId } from '@shared/types'
import { initEphemeris } from '@engine/index'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { bodyPositions, hinduDayAt, lagnaPosition } from '@engine/ephemeris'
import { computeSpecialLagnas, computeUpagrahas } from '@engine/jaimini'
import { vedicDayAt } from '@engine/vedicDay'

initEphemeris(resolve('resources/ephe'))
const S = DEFAULT_CALC_SETTINGS
/** Weekday lords, Sunday first (the planetary week). */
const LORDS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
const geo = (lat: number, lon: number): GeoPosition => ({ lat, lon, elevation: 0, dateLineShift: 0 })
const UJJAIN = geo(23.18, 75.78)
const TROMSO = geo(69.65, 18.96) // polar night ~27 Nov – 15 Jan, midnight sun ~20 May – 22 Jul
/** 2020-01-01 12:00 UT + d days. */
const noonUt = (d: number): number => 2458851 + d

describe('vedicDayAt: the contract shape over a year', () => {
  for (const [label, g] of [['Ujjain', UJJAIN], ['Tromsø', TROMSO]] as const) {
    it(`${label}: events from hinduDayAt; flags, vara and missing as the contract defines them`, () => {
      const combos = new Set<string>()
      for (let d = 0; d < 366; d++) {
        const t = noonUt(d)
        const h = hinduDayAt(t, g, S)
        const v = vedicDayAt(t, g, S)
        expect([v.sunrise, v.sunset, v.nextSunrise]).toEqual([h.sunrise, h.sunset, h.nextSunrise])
        // astro-core §6.4.3: no day ⇒ only the sunrise is missing; else the null members of [sunset, nextSunrise]
        expect(v.missing).toEqual(v.sunrise === null ? ['sunrise'] : (['sunset', 'nextSunrise'] as const).filter((k) => v[k] === null))
        if (v.sunrise === null) expect([v.sunset, v.nextSunrise]).toEqual([null, null])
        const end = v.sunrise === null ? null : (v.nextSunrise ?? v.sunrise + 1)
        if (v.sunset !== null) expect((v.sunrise as number) < v.sunset && v.sunset < (end as number)).toBe(true)
        const dayParts = v.sunset !== null
        expect(v.flags.dayParts).toBe(dayParts)
        expect(v.flags.ishta).toBe(v.sunrise !== null)
        if (v.flags.ishta) expect((v.sunrise as number) <= t && t < (end as number)).toBe(true)
        expect(v.flags.night).toBe(v.sunset !== null && v.nextSunrise !== null)
        expect(v.dayNight).toBe(dayParts && t < (v.sunset as number) ? 'day' : v.flags.night && t >= (v.sunset as number) ? 'night' : null)
        // vara (and its lord) exactly when the sunrise exists: the weekday needs no sunset
        expect(v.vara).toEqual(v.sunrise !== null ? { index: h.vara, lord: LORDS[h.vara ?? -1] } : null)
        combos.add(JSON.stringify([v.missing, v.flags]))
      }
      if (label === 'Ujjain') expect([...combos]).toEqual([JSON.stringify([[], { dayParts: true, ishta: true, night: true }])])
      else expect(combos.size).toBeGreaterThan(3) // polar night, midnight sun and the days around them
    })
  }

  it('Tromsø on 1 January (polar night): no sunrise, so nothing sunrise-anchored is defined', () => {
    expect(vedicDayAt(noonUt(0), TROMSO, S)).toEqual({
      sunrise: null,
      sunset: null,
      nextSunrise: null,
      vara: null,
      dayNight: null,
      flags: { dayParts: false, ishta: false, night: false },
      missing: ['sunrise'],
    })
  })
})

describe("jaimini's view of the seam's day (chart.ts) is behaviour-neutral", () => {
  it('special lagnas and upagrahas (values and warnings) equal those from jaimini.ts own Vedic day', () => {
    for (const g of [UJJAIN, TROMSO]) {
      for (let d = 0; d < 366; d += 3) {
        const t = noonUt(d) + 0.137 // not on a round hour
        const bodies = bodyPositions(t, g, S)
        const lons = Object.fromEntries(Object.entries(bodies).map(([p, b]) => [p, b.lon])) as Record<PlanetId, number>
        const asc = lagnaPosition(t, g, S).lon
        const day = vedicDayAt(t, g, S)
        const view = { sunrise: day.sunrise, sunset: day.sunset, nextSunrise: day.nextSunrise, vara: day.vara?.index ?? null }
        const [wSeam, wOwn] = [[], []]
        expect(computeSpecialLagnas(t, g, S, lons, asc, wSeam, view)).toEqual(computeSpecialLagnas(t, g, S, lons, asc, wOwn))
        expect(computeUpagrahas(t, g, S, lons.Su, wSeam, view)).toEqual(computeUpagrahas(t, g, S, lons.Su, wOwn))
        expect(wSeam).toEqual(wOwn)
      }
    }
  })
})
