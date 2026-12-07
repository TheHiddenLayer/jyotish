/**
 * Regressions for the LMT rule of astro-core §4.4 (Review log changes 8 and 9).
 *
 * 1. Fixed-offset zones (UTC, Etc/UTC, Etc/GMT±n) have no LMT line, but `offset(t) == offset(1600)` held for every
 *    instant, so under the default lmtPolicy = birthplaceLongitude the zone offset was silently replaced by lon × 4.
 *    Fix: a zone is in its LMT era only if it has an LMT line at all (its offset changes at least once).
 * 2. In a gap/overlap at the LMT → standard transition, the candidates kept the zone city's LMT although
 *    lmtPolicy = birthplaceLongitude, so a later wall time could map to an earlier instant than one minute before.
 *    Fix: each LMT-era candidate offset is replaced by lon × 4 under that policy.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, LocalDateTime, Place } from '@shared/types'
import { initEphemeris, mergeCalcSettings } from '@engine/index'
import { hasLmtLine, ianaZone, isLmtEra, resolveTime } from '@engine/time'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const at = (place: Place, dateTime: LocalDateTime): ChartInput => ({ name: 'x', dateTime, place, timeMode: 'zone' })
const dt = (year: number, month: number, day: number, hour: number, minute: number): LocalDateTime => ({ year, month, day, hour, minute, second: 0 })

describe('fixed-offset zones have no LMT era (astro-core §4.4)', () => {
  const S = mergeCalcSettings({})
  for (const tz of ['UTC', 'Etc/UTC', 'Etc/GMT-5', 'Etc/GMT+3']) {
    it(`${tz}: the zone offset is kept`, () => {
      expect(hasLmtLine(ianaZone(tz))).toBe(false)
      const r = resolveTime(at({ name: 'Delhi', lat: 28.6, lon: 77.2, elevation: 0, tz }, dt(1990, 5, 10, 12, 0)), S)
      expect(r.status).toBe('ok')
      expect(r.offsetSource).toBe('iana')
      expect(r.lmtEra).toBe(false)
      expect(r.offsetMinutes).toBe(ianaZone(tz).offset(Date.UTC(1990, 4, 10, 12)))
    })
  }
  it('UTC at Delhi 1990-05-10 12:00 → 12:00:00Z', () => {
    const r = resolveTime(at({ name: 'Delhi', lat: 28.6, lon: 77.2, elevation: 0, tz: 'UTC' }, dt(1990, 5, 10, 12, 0)), S)
    expect(r.utcIso).toBe('1990-05-10T12:00:00.000Z')
  })
  it('zones with an LMT line are unchanged: Asia/Kolkata 1850 is LMT era, 1950 is not', () => {
    const z = ianaZone('Asia/Kolkata')
    expect(hasLmtLine(z)).toBe(true)
    expect(isLmtEra(z, Date.UTC(1850, 0, 1))).toBe(true)
    expect(isLmtEra(z, Date.UTC(1950, 0, 1))).toBe(false)
  })
})

describe('gap/overlap candidates honour lmtPolicy = birthplaceLongitude (astro-core §4.3, §4.4)', () => {
  const DALLAS: Place = { name: 'Dallas', lat: 32.78, lon: -96.8, elevation: 0, tz: 'America/Chicago' }
  const earlier = mergeCalcSettings({ core: { time: { ambiguityResolution: 'earlier' } } })

  // America/Chicago switched from Chicago LMT (−5:50:36) to CST at 1883-11-18 18:00 UTC.
  it('Dallas (west of Chicago): the birthplace clock jumps forward 27m12s; 11:55 is nonexistent, 12:05 is CST', () => {
    const a = resolveTime(at(DALLAS, dt(1883, 11, 18, 11, 30)), earlier)
    expect(a.offsetSource).toBe('birthplaceLmt')
    expect(a.offsetMinutes).toBeCloseTo(-96.8 * 4, 9)
    const g = resolveTime(at(DALLAS, dt(1883, 11, 18, 11, 55)), mergeCalcSettings({}))
    expect(g.status).toBe('nonexistent')
    expect(g.gap?.wallBefore.slice(11)).toBe('11:32:48')
    expect(g.gap?.wallAfter.slice(11)).toBe('12:00:00')
    const b = resolveTime(at(DALLAS, dt(1883, 11, 18, 12, 5)), earlier)
    expect(b.status).toBe('ok')
    expect(b.offsetSource).toBe('iana')
    expect(b.utcIso).toBe('1883-11-18T18:05:00.000Z')
    // monotone: a later wall time on the same clock never maps to an earlier instant
    expect((b.jdUt ?? 0) - (a.jdUt ?? 0)).toBeGreaterThan(0)
  })

  it('Nashville (east of Chicago): the overlap candidates are birthplace LMT and CST, not Chicago LMT', () => {
    const NASH: Place = { name: 'Nashville', lat: 36.17, lon: -86.78, elevation: 0, tz: 'America/Chicago' }
    const r = resolveTime(at(NASH, dt(1883, 11, 18, 12, 5)), mergeCalcSettings({}))
    expect(r.status).toBe('ambiguous')
    const offs = r.candidates.map((c) => c.offsetMinutes)
    expect(offs[0]).toBeCloseTo(-86.78 * 4, 9)
    expect(offs[1]).toBe(-360)
    expect(offs).not.toContain(ianaZone('America/Chicago').offset(Date.UTC(1600, 0, 1)))
    const e = resolveTime(at(NASH, dt(1883, 11, 18, 12, 5)), earlier)
    expect(e.offsetSource).toBe('birthplaceLmt')
    expect(e.lmtEra).toBe(true)
    expect(e.warnings.some((w) => w.code === 'TIME_LMT_BIRTHPLACE')).toBe(true)
    const l = resolveTime(at(NASH, dt(1883, 11, 18, 12, 5)), mergeCalcSettings({ core: { time: { ambiguityResolution: 'later' } } }))
    expect(l.offsetSource).toBe('iana-choice')
    expect(l.lmtEra).toBe(false)
  })

  it('zoneLmt policy keeps the IANA candidates (Chicago LMT)', () => {
    const s = mergeCalcSettings({ core: { time: { lmtPolicy: 'zoneLmt' } } })
    const b = resolveTime(at(DALLAS, dt(1883, 11, 18, 12, 5)), s)
    expect(b.status).toBe('ambiguous')
    expect(b.candidates.map((c) => c.offsetMinutes)).toContain(ianaZone('America/Chicago').offset(Date.UTC(1600, 0, 1)))
  })
})
