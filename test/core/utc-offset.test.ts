/**
 * astro-core §4.4 LM-8 `F(m)` (engine cohesion pass, 2026-12-09): every offset an engine message writes has two-digit
 * hours, as the chart header writes it (`UTC+05:30`), from one implementation (src/shared/format.ts) that resolveTime,
 * the iṣṭakāla and the unknown-time messages share. Before, the messages wrote `UTC+5:30` beside the header's
 * `UTC+05:30` (the unknown-time banner over the chart header, 130-overview-unknown-time-1440-light.png).
 *
 * Vectors by hand: IST 330 min = +05:30; Dublin Mean Time −25 min 21 s (Statutes (Definition of Time) Act 1880; tzdb
 * gmtoff −1521) = −00:25:21; Swedish Time 60 min 14 s (TZ-BZ SET gmtoff 3614) = +01:00:14; Apia's LMT before 1892-07-04,
 * gmtoff 45184 s = +12:33:04; Sitka's LMT gmtoff −32473 s = −09:01:13; the birthplace mean time at Strasbourg,
 * 4 × 7.74553 min = 30.98212 min = 30 min 58.927 s, to the nearest second +00:30:59.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { formatUtcOffsetBody } from '@shared/format'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { formatUtcOffset } from '@engine/unknownTime'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

describe('astro-core LM-8 F(m): two-digit hours', () => {
  it('hand-worked offsets', () => {
    expect(formatUtcOffsetBody(330)).toBe('+05:30')
    expect(formatUtcOffsetBody(-(25 + 21 / 60))).toBe('−00:25:21')
    expect(formatUtcOffsetBody(60 + 14 / 60)).toBe('+01:00:14')
    expect(formatUtcOffsetBody(45184 / 60)).toBe('+12:33:04')
    expect(formatUtcOffsetBody(-32473 / 60)).toBe('−09:01:13')
    expect(formatUtcOffsetBody(4 * 7.74553)).toBe('+00:30:59')
    expect(formatUtcOffsetBody(0)).toBe('+00:00')
    expect(formatUtcOffsetBody(-300)).toBe('−05:00')
    expect(formatUtcOffset(330)).toBe('UTC+05:30')
  })

  it('every LMT offset a longitude gives (0.001° steps): two-digit hours, two-digit minutes, seconds only when not 0', () => {
    const bad: string[] = []
    for (let k = -180_000; k <= 180_000; k++) {
      const m = (4 * k) / 1000
      const t = formatUtcOffsetBody(m)
      const sec = Math.floor(Math.abs(m) * 60 + 0.5)
      const want = `${m < 0 ? '−' : '+'}${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`
      if (!/^[+−]\d\d:\d\d(:\d\d)?$/.test(t) || !t.startsWith(want) || (sec % 60 === 0) !== (t.length === 6)) bad.push(`${m}: ${t}`)
    }
    expect(bad.slice(0, 5)).toEqual([])
  })

  it('the unknown-time banner writes the offset as the header does (Chennai 1980-03-16, time unknown: the chart of shot 130)', () => {
    const c = computeChart(
      {
        name: 'unknown',
        dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 },
        place: { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
        timeKnown: false,
      },
      mergeCalcSettings({}),
    )
    const w = c.warnings.find((x) => x.code === 'TIME_UNKNOWN')
    expect(w?.message).toBe(
      'Birth time unknown: the chart is computed for local noon, 12:00:00 (UTC+05:30) on 1980-03-16, as a working assumption. Facts that depend on the birth time are marked undetermined.',
    )
  })
})
