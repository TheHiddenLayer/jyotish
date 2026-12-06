/**
 * Birth panchanga (spec panchanga §8) and the Hindu-day sunrise helpers (astro-core §6.2 as used by panchanga §7).
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartWarning } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { birthPanchanga, civilWeekday, panchangaSunriseBefore, panchangaSunriseOnCivilDate, panchangaSunTimes } from '@engine/panchanga'
import { CEST, DELHI, dsec, EPHE, geoOf, H, IST, jdAt, TROMSO, TRONDHEIM, U } from './helpers'

beforeAll(() => initEphemeris(EPHE))

describe('spec panchanga §8 birth panchanga at 2025-01-14 12:00 IST, New Delhi', () => {
  const t = jdAt('2025-01-14 12:00:00', IST)
  it('five limbs with start/end (§17.2 start-time vectors) and angular elapsed fractions', () => {
    const w: ChartWarning[] = []
    const b = birthPanchanga(t, geoOf(DELHI), H, { year: 2025, month: 1, day: 14 }, w)
    expect(b.tithi).toMatchObject({ index: 15, paksha: 'krishna', numberInPaksha: 1 })
    expect(Math.abs(dsec(b.tithi.start, jdAt('2025-01-14 03:56:55', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(b.tithi.end, jdAt('2025-01-15 03:21:42', IST)))).toBeLessThanOrEqual(1)
    expect(b.nakshatra.index).toBe(7)
    expect(b.nakshatra.lord).toBe('Sa')
    expect(Math.abs(dsec(b.nakshatra.start, jdAt('2025-01-14 10:17:01', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(b.nakshatra.end, jdAt('2025-01-15 10:28:09', IST)))).toBeLessThanOrEqual(1)
    expect(b.nakshatra.pada).toBe(1) // 1 h 43 m into a ~24 h nakshatra
    expect(b.yoga.index).toBe(0)
    expect(Math.abs(dsec(b.yoga.start, jdAt('2025-01-14 04:38:56', IST)))).toBeLessThanOrEqual(1)
    expect(b.karana).toMatchObject({ index: 30, name: 'Balava' })
    expect(Math.abs(dsec(b.karana.end, jdAt('2025-01-14 15:34:59', IST)))).toBeLessThanOrEqual(1)
    for (const f of [b.tithi.elapsedFraction, b.nakshatra.elapsedFraction, b.yoga.elapsedFraction, b.karana.elapsedFraction]) {
      expect(f).toBeGreaterThanOrEqual(0)
      expect(f).toBeLessThan(1)
    }
    // tithi is ~8 h into a ~23.4 h tithi: angular fraction ≈ time fraction ≈ 0.34
    expect(b.tithi.elapsedFraction).toBeGreaterThan(0.3)
    expect(b.tithi.elapsedFraction).toBeLessThan(0.4)
    expect(b.paksha).toBe('krishna')
    expect(b.moonSign).toBe(3) // Pushya lies in Karka
    expect(b.sunSign).toBe(9) // after Makara Sankranti 08:55:42 IST
    expect(b.ayana).toBe('uttarayana') // λS ≥ 270 after the sankranti (sidereal, §14.1)
    expect(b.ritu).toBe('Hemanta') // Pausha (lunar, DEFAULT)
    expect(b.masa.amanta).toMatchObject({ name: 9, adhika: false, kshayaFollows: false })
    expect(b.masa.purnimanta).toMatchObject({ name: 10, adhika: false })
    expect(b.year).toMatchObject({ shaka: 1946, vsChaitradi: 2081, vsKartikadi: 2081, kali: 5125 })
    expect(b.vara).toEqual({ index: 2, lord: 'Ma', civilWeekday: 2, differsFromCivil: false })
    expect(b.dayNight).toBe('day')
    expect(b.sun.definition).toBe('hinduGeometric')
    expect(Math.abs(dsec(b.sun.sunrise ?? NaN, jdAt('2025-01-14 07:19:12', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(b.sun.sunset ?? NaN, jdAt('2025-01-14 17:41:19', IST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(b.sun.nextSunrise ?? NaN, jdAt('2025-01-15 07:19:06', IST)))).toBeLessThanOrEqual(1)
    expect(w).toEqual([])
  })
  it('karana name follows panchanga.karana.fixedOrder only for k 58/59 (Balava unaffected)', () => {
    const b = birthPanchanga(jdAt('2024-11-01 12:00:00', IST), geoOf(DELHI), H, { year: 2024, month: 11, day: 1 })
    expect(b.karana).toMatchObject({ index: 59, name: 'Naga' })
  })
})

describe('astro-core §6.3 vara edge case via birthPanchanga', () => {
  it('New Delhi 2025-01-01 07:00 IST (before the 07:18:10.6 Hindu sunrise) → vara Tuesday, civil Wednesday', () => {
    const geo = { lat: 28.6139, lon: 77.209, elevation: 0 }
    const b = birthPanchanga(jdAt('2025-01-01 07:00:00', IST), geo, H, { year: 2025, month: 1, day: 1 })
    expect(Math.abs(dsec(b.sun.sunrise ?? NaN, 2460675.574938))).toBeLessThanOrEqual(1)
    expect(b.vara).toEqual({ index: 2, lord: 'Ma', civilWeekday: 3, differsFromCivil: true })
    expect(b.dayNight).toBe('night')
  })
  it('civilWeekday: 2000-01-01 is a Saturday, 2025-01-01 a Wednesday', () => {
    expect(civilWeekday({ year: 2000, month: 1, day: 1 })).toBe(6)
    expect(civilWeekday({ year: 2025, month: 1, day: 1 })).toBe(3)
  })
})

describe('polar birth (spec panchanga §7)', () => {
  it('Tromsø 2025-06-21 12:00 CEST: vara/dayNight null with SUNRISE_POLAR; limbs still computed', () => {
    const w: ChartWarning[] = []
    const b = birthPanchanga(jdAt('2025-06-21 12:00:00', CEST), geoOf(TROMSO), H, { year: 2025, month: 6, day: 21 }, w)
    expect(b.vara).toBeNull()
    expect(b.dayNight).toBeNull()
    expect(b.sun.sunrise).toBeNull()
    expect(w.map((x) => x.code)).toContain('SUNRISE_POLAR')
    expect(b.tithi.index).toBe(25) // Dashami ended 03:49:17 CEST → Ekadashi (idx 25)
    expect(Math.abs(dsec(b.tithi.end, jdAt('2025-06-22 00:58:08', CEST)))).toBeLessThanOrEqual(1)
  })
})

describe('Hindu-day sunrise helpers are robust to the SE search-start quirk (hinduGeometric, high latitude)', () => {
  const g = geoOf(TRONDHEIM)
  it('Trondheim: next sunrise after 2025-06-21 03:19:47 CEST is 06-22 03:20:03 (spec §17.4), not 03:38', () => {
    const sr0 = panchangaSunriseOnCivilDate(2025, 6, 21, g, H)
    expect(Math.abs(dsec(sr0 ?? NaN, jdAt('2025-06-21 03:19:47', CEST)))).toBeLessThanOrEqual(1)
    const st = panchangaSunTimes(sr0, g, H)
    expect(Math.abs(dsec(st.sunset ?? NaN, jdAt('2025-06-21 23:20:43', CEST)))).toBeLessThanOrEqual(1)
    expect(Math.abs(dsec(st.nextSunrise ?? NaN, jdAt('2025-06-22 03:20:03', CEST)))).toBeLessThanOrEqual(1)
  })
  it('sunriseBefore one minute after / before the 06-22 sunrise picks the correct Hindu day', () => {
    const after = panchangaSunriseBefore(jdAt('2025-06-22 03:21:00', CEST), g, H)
    expect(Math.abs(dsec(after ?? NaN, jdAt('2025-06-22 03:20:03', CEST)))).toBeLessThanOrEqual(1)
    const before = panchangaSunriseBefore(jdAt('2025-06-22 03:19:30', CEST), g, H)
    expect(Math.abs(dsec(before ?? NaN, jdAt('2025-06-21 03:19:47', CEST)))).toBeLessThanOrEqual(1)
    const b = birthPanchanga(jdAt('2025-06-22 03:21:00', CEST), g, H, { year: 2025, month: 6, day: 22 })
    expect(b.vara?.index).toBe(0) // Sunday
    const b2 = birthPanchanga(jdAt('2025-06-22 03:19:30', CEST), g, H, { year: 2025, month: 6, day: 22 })
    expect(b2.vara).toMatchObject({ index: 6, civilWeekday: 0, differsFromCivil: true })
    expect(b2.dayNight).toBe('night')
  })
  it('sunriseBefore over a year at 63.4°N equals the civil-date sunrise for instants 2 min after it (both conventions)', () => {
    for (const s of [H, U]) {
      for (let k = 0; k < 365; k += 7) {
        const d = new Date(Date.UTC(2025, 0, 1 + k))
        const sr = panchangaSunriseOnCivilDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), g, s)
        if (sr === null) continue
        const got = panchangaSunriseBefore(sr + 120 / 86400, g, s)
        expect(Math.abs(dsec(got ?? NaN, sr))).toBeLessThanOrEqual(1)
        const prev = panchangaSunriseBefore(sr - 120 / 86400, g, s)
        expect(dsec(sr, prev ?? NaN) / 3600).toBeGreaterThan(20)
      }
    }
  })
})
