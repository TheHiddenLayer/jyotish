/**
 * panchanga §15.0.3 / §16.1 `window` on every record the `dayPanchanga` channel serves, and §15.14 the channel's
 * `instant` (Wave 2A close, 2026-12-09).
 *
 * External and hand-worked values:
 * - jd0 (local mean midnight, §15.0.3) = julday(Y, M, D, 0) − λ/360, by hand from the civil calendar (Date.UTC) and
 *   Tromsø's longitude 18.95508° E: λ/360 d = 1 h 15 min 49.2 s, so 00:00 LMT is 23:44:10.8 CET of the day before.
 * - Tromsø sunrises under the defaults (`hinduGeometric`: the disc centre on the horizon, no refraction), read with
 *   pyswisseph `rise_trans` (BIT_DISC_CENTER | BIT_NO_REFRACTION), independent of the engine: 2025-11-22 11:03:57.14
 *   CET; 2027-01-18 none; 2027-01-19 11:45:20.87 CET. Near the polar circle the Sun climbs slowly, so a sunrise
 *   algorithm's small altitude differences move it by tens of seconds: ±60 s.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { DayPanchanga } from '@shared/types'
import type { DayPanchangaRequest as ChannelRequest } from '@shared/api'
import { initEphemeris } from '@engine/ephemeris'
import { dayPanchangaFull } from '@engine/panchangaPeriods'
import { CHANNEL_HANDLERS, NEVER_ABORTED } from '../../src/engine-host/channels'
import { DELHI, EPHE, H, TROMSO } from './helpers'

beforeAll(() => initEphemeris(EPHE))

const ctx = { appVersion: 'test', signal: NEVER_ABORTED }
const channel = (req: ChannelRequest): DayPanchanga => CHANNEL_HANDLERS.dayPanchanga(req, ctx)
/** JD UT of a UTC wall time (the civil calendar, by hand; fractional seconds kept: Date.UTC truncates them). */
const jdUtc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number => (Date.UTC(y, mo - 1, d, h, mi) + s * 1000) / 86_400_000 + 2440587.5
/** §15.0.3 jd0 of a date at Tromsø. */
const jd0 = (y: number, mo: number, d: number): number => jdUtc(y, mo, d) - TROMSO.lon / 360
const sec = (a: number, b: number): number => Math.abs(a - b) * 86400

describe('panchanga §16.1: `window` on every record of the channel', () => {
  it('an ordinary day (New Delhi 2025-01-14): W = [sunrise, next sunrise), exactly', () => {
    const rec = channel({ date: '2025-01-14', place: DELHI, settings: H })
    expect(rec.flags.polarUndefined).toBe(false)
    expect(rec.window).toEqual({ start: rec.sun.sunrise, end: rec.sun.nextSunrise })
  })

  it('Tromsø 2025-11-22 (a sunrise, no next sunrise): W = [sunrise, sunrise + 1 d)', () => {
    const rec = channel({ date: '2025-11-22', place: TROMSO, settings: H })
    const sr0 = rec.sun.sunrise
    if (sr0 === null) throw new Error('Tromsø 2025-11-22 has a sunrise')
    expect(rec.sun.nextSunrise).toBeNull()
    expect(sec(sr0, jdUtc(2025, 11, 22, 10, 3, 57.14))).toBeLessThan(60) // pyswisseph 11:03:57 CET
    expect(rec.window).toEqual({ start: sr0, end: sr0 + 1 })
  })

  it('Tromsø 2026-12-20 (no sunrise): W = local mean midnight to local mean midnight, [12-19 23:44:10.8, 12-20 23:44:10.8) CET', () => {
    const rec = channel({ date: '2026-12-20', place: TROMSO, settings: H })
    expect(rec.sun.sunrise).toBeNull()
    expect(sec(rec.window.start, jd0(2026, 12, 20))).toBeLessThan(0.001)
    expect(sec(rec.window.end, jd0(2026, 12, 20) + 1)).toBeLessThan(0.001)
    expect(sec(rec.window.start, jdUtc(2026, 12, 19, 22, 44, 10.8))).toBeLessThan(0.1)
  })
})

describe('panchanga §15.14: the channel’s `instant`', () => {
  // 2027-01-18 has no sunrise (pyswisseph: none); 2027-01-19's is at 11:45:21 CET (pyswisseph; ±60 s)
  const t3 = jdUtc(2027, 1, 19, 2) // 03:00 CET
  const t12 = jdUtc(2027, 1, 19, 11) // 12:00 CET

  it('Tromsø 2027-01-19: the record of the date does not contain 03:00 CET (its W starts at the sunrise)', () => {
    const rec = channel({ date: '2027-01-19', place: TROMSO, settings: H })
    const sr0 = rec.sun.sunrise
    if (sr0 === null) throw new Error('Tromsø 2027-01-19 has a sunrise')
    expect(sec(sr0, jdUtc(2027, 1, 19, 10, 45, 20.87))).toBeLessThan(60)
    expect(rec.window.start).toBe(sr0)
    expect(t3 >= rec.window.start && t3 < rec.window.end).toBe(false)
  })

  it('03:00 CET with the instant: the second-branch record of 2027-01-19, sr0 treated as NONE, W = [jd0, jd0 + 1) holds it', () => {
    const rec = channel({ date: '2027-01-19', place: TROMSO, settings: H, instant: t3 })
    expect(rec.date).toBe('2027-01-19')
    expect(rec.sun.sunrise).toBeNull()
    expect(rec.vara).toBeNull()
    expect(t3 >= rec.window.start && t3 < rec.window.end).toBe(true)
    expect(sec(rec.window.start, jd0(2027, 1, 19))).toBeLessThan(0.001) // 2027-01-18 23:44:10.8 CET
    expect(sec(rec.window.end, jd0(2027, 1, 19) + 1)).toBeLessThan(0.001)
  })

  it('`date` is not read with an instant; from the sunrise on, the instant’s record is the date’s §16.1 record', () => {
    const a = channel({ date: '2027-01-19', place: TROMSO, settings: H, instant: t3 })
    const b = channel({ date: '1999-01-01', place: TROMSO, settings: H, instant: t3 })
    expect(b).toEqual(a)
    const noon = channel({ date: '2027-01-19', place: TROMSO, settings: H, instant: t12 })
    expect(t12 >= noon.window.start && t12 < noon.window.end).toBe(true)
    expect(noon).toEqual(dayPanchangaFull('2027-01-19', TROMSO, H))
  })

  it('an ordinary day: an instant inside W gets the record of that W (New Delhi 2025-01-14 12:00 IST)', () => {
    const date = channel({ date: '2025-01-14', place: DELHI, settings: H })
    const rec = channel({ date: '2025-01-14', place: DELHI, settings: H, instant: jdUtc(2025, 1, 14, 6, 30) })
    expect(rec.window).toEqual(date.window)
    expect(rec.date).toBe('2025-01-14')
  })
})
