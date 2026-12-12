/**
 * The "panchanga-birth-ext" cross-check record (spec panchanga §8.4; src/engine/dumpExt/panchangaBirth.ts): key
 * order, and the BIRTH-01 record from test/fixtures/external/E6a.json's published values (Drik Panchang day pages;
 * never this engine's output). The TS ↔ oracle comparison runs in the cross-check and oracle/variants/panchanga.json.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { panchangaBirthRecord, PANCHANGA_BIRTH_NOTE_CODES } from '@engine/dumpExt/panchangaBirth'
import { DELHI, EPHE, IST, jdAt } from './helpers'

beforeAll(() => initEphemeris(EPHE))

interface Birth01 {
  expected: {
    calendarAyanamsa: string
    yoga: { index: number; end: string }
    paksha: string
    masa: { amanta: { name: number; adhika: boolean }; purnimanta: { name: number; adhika: boolean } }
    ayana: string
    ritu: string
    year: { shaka: number; samvatsaraSouth: number }
    moonSign: number
    nakshatra: { index: number; pada: number }
    sunSign: number
    warnings: { code: string; severity: string; data: Record<string, string> }[]
  }
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E6a.json'), 'utf8')) as { vectors: ({ id: string } & Birth01)[] }
const BIRTH_01 = FIXTURE.vectors.find((v) => v.id === 'BIRTH-01')

describe('panchanga §8.4 panchanga-birth-ext record', () => {
  it('BIRTH-01 (chart RAMAN, calendar LAHIRI): every field from the published values, keys in spec order', () => {
    if (BIRTH_01 === undefined) throw new Error('E6a.json has no BIRTH-01')
    const e = BIRTH_01.expected
    const input: ChartInput = {
      name: 'BIRTH-01',
      dateTime: { year: 2025, month: 1, day: 14, hour: 3, minute: 0, second: 0 },
      place: DELHI,
      timeMode: 'zone',
    }
    const chart = computeChart(input, mergeCalcSettings({ core: { ayanamsa: { mode: 'RAMAN' } }, panchanga: { calendarAyanamsa: 'LAHIRI' } }))
    const r = panchangaBirthRecord(chart.panchanga, chart.warnings)
    expect(Object.keys(r)).toEqual([
      'calendar_ayanamsa', 'basis', 'ayana_system', 'ritu_system', 'nakshatra', 'yoga', 'moon_sign', 'sun_sign', 'paksha',
      'masa', 'year', 'ayana', 'ritu', 'topocentric', 'paksha_for_dashas', 'notes',
    ])
    expect(r.calendar_ayanamsa).toBe(e.calendarAyanamsa)
    expect(r.basis).toEqual({ nakshatra: 'chart', yoga: 'calendar', moon_sign: 'chart', sun_sign: 'chart' })
    expect([r.ayana_system, r.ritu_system]).toEqual(['sidereal', 'lunar'])
    expect(r.nakshatra).toEqual(e.nakshatra)
    expect(r.yoga.index).toBe(e.yoga.index)
    // Drik "Vaidhriti upto 04:39 AM, Jan 14", ±3 min (spec panchanga §2.5.9 tolerances)
    expect(Math.abs(r.yoga.end_jd - jdAt('2025-01-14 04:39', IST)) * 1440).toBeLessThanOrEqual(3)
    expect([r.moon_sign, r.sun_sign, r.paksha]).toEqual([e.moonSign, e.sunSign, e.paksha])
    expect([r.masa.amanta, r.masa.amanta_adhika, r.masa.purnimanta, r.masa.purnimanta_adhika]).toEqual([
      e.masa.amanta.name, e.masa.amanta.adhika, e.masa.purnimanta.name, e.masa.purnimanta.adhika,
    ])
    expect([r.year.shaka, r.year.samvatsara_south]).toEqual([e.year.shaka, e.year.samvatsaraSouth])
    expect([r.ayana, r.ritu]).toEqual([e.ayana, e.ritu])
    expect(r.topocentric).toBeNull()
    expect(r.paksha_for_dashas).toBe(e.paksha)
    expect(r.notes.map((n) => ({ code: n.code, severity: n.severity, data: n.data }))).toEqual(e.warnings)
    expect(r.notes.map((n) => n.source)).toEqual(['panchanga §2.5'])
  })

  it('the notes are the two E6a codes, in chart-warning order (§2.5.5 before §8.2)', () => {
    expect(PANCHANGA_BIRTH_NOTE_CODES).toEqual(['PANCHANGA_CALENDAR_AYANAMSA', 'PANCHANGA_TOPOCENTRIC_DIFFERS'])
  })
})
