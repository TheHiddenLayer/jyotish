/**
 * Regressions for the LMT rule of astro-core §4.4 (Review log changes 8 and 9).
 *
 * 1. Fixed-offset zones (UTC, Etc/UTC, Etc/GMT±n) have no LMT line, but `offset(t) == offset(1600)` held for every
 *    instant, so under the default lmtPolicy = birthplaceLongitude the zone offset was silently replaced by lon × 4.
 *    Fix: a zone is in its LMT era only if it has an LMT line at all (its offset changes at least once).
 * 2. In a gap/overlap at the LMT → standard transition, the candidates kept the zone city's LMT although
 *    lmtPolicy = birthplaceLongitude, so a later wall time could map to an earlier instant than one minute before.
 *    Fix: each LMT-era candidate offset is replaced by lon × 4 under that policy.
 * Plan E4b (astro-core §4.4 LM-3, LM-4, LM-7; Review log E4b-2 … E4b-4):
 * 3. "Offset equal to the 1600 offset" also matched later lines that return to it: Newfoundland and Bermuda winters
 *    after 1917, Antarctica/Troll winters since 2005 and the Antarctic `-00` periods got the birthplace's 4λ. Fix: the
 *    LMT era ends at the zone's first offset change (`lmtLineEnd`).
 * 4. A chosen gap candidate's era was read at wall − o, which lies on the other side of the transition: the
 *    birthplace-LMT candidate was labelled `iana-choice` and the zone candidate `birthplaceLmt`. Fix: T − 1 ms / T.
 * 5. Second LMT lines (Alaska 1867–1900, Manila 1845–1899, …) gave the zone city's LMT, and Manila before 1845 (the
 *    American date) got 4λ, one calendar day off. Fix: birthplace mean time 4λ + 1440k (LM-4).
 * E4b fix round 2 (astro-core §4.4 LM-3 step 6, LM-10):
 * 6. Irish births under Europe/London (GeoNames gives every Northern Irish place that zone) got GMT with no note from
 *    1847-12-01 to the Statutes (Definition of Time) Act of 1880-08-02, and the wall times at Belfast from 1847-11-30
 *    23:37:32 to 1847-12-01 00:01:15 were reported as a gap that never happened there. Ireland kept local mean time
 *    until the Act (tzdb: Europe/Dublin and backzone Europe/Belfast LMT until 1880-08-02). Fix: inside the Ireland ring
 *    London's GMT line is read as the LMT era before the Act.
 * E4b leftover (2026-12-08):
 * 7. `noteTerritoryAt` (LM-10 "The territory of a note", fix round 6) read Ireland's legal clock (Europe/Dublin, 73
 *    offsets) for every Europe/London birth after 1916-10-01, before asking whether the birthplace is in Ireland or the
 *    wall time near the end of the period. Fix: the ring and the ±36 h window are tested first. The zone module is
 *    wrapped (pass-through) to count the reads of Europe/Dublin.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { ChartInput, LocalDateTime, Place } from '@shared/types'
import { initEphemeris, mergeCalcSettings } from '@engine/index'
import { hasLmtLine, ianaZone, isLmtEra, resolveTime } from '@engine/time'

const dublinReads = vi.hoisted(() => ({ n: 0 }))
vi.mock('@engine/time/zone', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@engine/time/zone')>()
  return {
    ...mod,
    ianaZone: (name: string) => {
      if (name === 'Europe/Dublin') dublinReads.n++
      return mod.ianaZone(name)
    },
  }
})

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
    expect(isLmtEra(z, Date.UTC(1850, 0, 1), null)).toBe(true)
    expect(isLmtEra(z, Date.UTC(1950, 0, 1), null)).toBe(false)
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

describe('the LMT era ends at the zone\'s first offset change (astro-core §4.4 LM-3 step 4; zdump -v, tzdata 2026f)', () => {
  const S = mergeCalcSettings({})
  const one = (tz: string, lat: number, lon: number, d: LocalDateTime): ReturnType<typeof resolveTime> => resolveTime(at({ name: 'p', lat, lon, elevation: 0, tz }, d), S)
  it('Bermuda: BMT −04:19:18 in the winter of 1925 is the zone\'s, not 4λ (first change 1917-04-06T04:19:18Z)', () => {
    const r = one('Atlantic/Bermuda', 32.29, -64.78, dt(1925, 1, 15, 12, 0))
    expect([r.offsetSource, r.lmtEra]).toEqual(['iana', false])
    expect(r.offsetMinutes).toBeCloseTo(-(4 * 60 + 19 + 18 / 60), 12)
    expect(r.utcIso).toBe('1925-01-15T16:19:18.000Z')
    const early = one('Atlantic/Bermuda', 32.29, -64.78, dt(1900, 1, 15, 12, 0))
    expect([early.offsetSource, early.lmtEra]).toEqual(['birthplaceLmt', true])
    expect(early.offsetMinutes).toBeCloseTo(-64.78 * 4, 12)
  })
  it('Antarctica/Davis 1966 (`-00`, offset 0 again from 1964-10-31): the zone\'s offset, not 4λ', () => {
    const r = one('Antarctica/Davis', -68.58, 77.97, dt(1966, 1, 15, 12, 0))
    expect([r.offsetSource, r.lmtEra, r.offsetMinutes, r.utcIso]).toEqual(['iana', false, 0, '1966-01-15T12:00:00.000Z'])
  })
})

describe('a chosen gap candidate is labelled from its own side of the transition (astro-core §4.4 LM-7)', () => {
  // America/Chicago: Chicago LMT −5:50:36 → CST at 1883-11-18T18:00:00Z. At Dallas (96.8° W) the birthplace clock
  // jumped from 11:32:48 to 12:00:00.
  const DALLAS: Place = { name: 'Dallas', lat: 32.78, lon: -96.8, elevation: 0, tz: 'America/Chicago' }
  const choose = (o: number): ReturnType<typeof resolveTime> => resolveTime({ ...at(DALLAS, dt(1883, 11, 18, 11, 55)), offsetChoice: { offsetMinutes: o } }, mergeCalcSettings({}))
  it('the birthplace-LMT candidate (before T) is birthplaceLmt and LMT era, with the LMT note', () => {
    const r = choose(-96.8 * 4)
    expect([r.status, r.offsetSource, r.lmtEra]).toEqual(['ok', 'birthplaceLmt', true])
    expect(r.utcIso).toBe('1883-11-18T18:22:12.000Z')
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_NONEXISTENT', 'TIME_LMT_BIRTHPLACE'])
    expect(r.warnings[1]?.message).toBe("Local Mean Time of birthplace used (−06:27:12) instead of the zone's LMT (−05:50:36)")
  })
  it('the CST candidate (from T) is iana-choice, not LMT era, with no LMT note', () => {
    const r = choose(-360)
    expect([r.status, r.offsetSource, r.lmtEra]).toEqual(['ok', 'iana-choice', false])
    expect(r.utcIso).toBe('1883-11-18T17:55:00.000Z')
    expect(r.warnings.map((w) => w.code)).toEqual(['TIME_NONEXISTENT'])
  })
})

describe('second LMT lines and the date line give the birthplace\'s mean time (astro-core §4.4 LM-4)', () => {
  const S = mergeCalcSettings({})
  it('Juneau 1890 (Alaska after 1867-10-18): 4λ, not Juneau\'s −08:57:41 at Sitka', () => {
    const r = resolveTime(at({ name: 'Sitka', lat: 57.05, lon: -135.33, elevation: 0, tz: 'America/Juneau' }, dt(1890, 6, 1, 12, 0)), S)
    expect([r.offsetSource, r.lmtEra]).toEqual(['birthplaceLmt', true])
    expect(r.offsetMinutes).toBeCloseTo(-135.33 * 4, 12)
  })
  it('Manila 1844-12-30 and 1845-01-01 are consecutive days on the birthplace clock (PH-1844)', () => {
    const MANILA: Place = { name: 'Manila', lat: 14.6042, lon: 120.9822, elevation: 0, tz: 'Asia/Manila' }
    const a = resolveTime(at(MANILA, dt(1844, 12, 30, 12, 0)), S)
    const b = resolveTime(at(MANILA, dt(1845, 1, 1, 12, 0)), S)
    expect([a.offsetSource, b.offsetSource]).toEqual(['birthplaceLmt', 'birthplaceLmt'])
    expect(a.offsetMinutes).toBeCloseTo(120.9822 * 4 - 1440, 9)
    expect(b.offsetMinutes).toBeCloseTo(120.9822 * 4, 9)
    expect(((b.jdUt as number) - (a.jdUt as number)) * 24).toBeCloseTo(24, 9) // noon to noon: one day, not two
  })
})

describe('a gap or overlap that spans a date (astro-core §4.3, §4.4 LM-4; zdump -v, tzdata 2026f)', () => {
  const S = mergeCalcSettings({})
  it('Pacific/Apia 2011-12-30 (skipped): the message gives both dates of the jump', () => {
    // "Fri Dec 30 10:00:00 2011 UT = Sat Dec 31 00:00:00 2011 +14"; the second before: "Thu Dec 29 23:59:59 2011 -10"
    const r = resolveTime(at({ name: 'Apia', lat: -13.83, lon: -171.76, elevation: 0, tz: 'Pacific/Apia' }, dt(2011, 12, 30, 12, 0)), S)
    expect(r.status).toBe('nonexistent')
    expect(r.gap).toMatchObject({ offsetBefore: -600, offsetAfter: 840, transitionUtcIso: '2011-12-30T10:00:00.000Z' })
    expect(r.warnings.map((w) => w.message)).toEqual([
      'This local time did not occur in Pacific/Apia on 2011-12-30 (clocks jumped from 2011-12-30 00:00:00 to 2011-12-31 00:00:00)',
    ])
  })
  it('Asia/Manila 1844-12-31 did not occur on the birthplace clock (PH-1844), and 1844-12-30 is LMT on the American date', () => {
    // "Tue Dec 31 15:56:08 1844 UT = Wed Jan 1 00:00:00 1845 LMT"; Manila (120.9822° E) is 3.728 s east of the line's
    // reference, so the birthplace clock read 00:00:03.728 at the jump.
    const MANILA: Place = { name: 'Manila', lat: 14.6042, lon: 120.9822, elevation: 0, tz: 'Asia/Manila' }
    const r = resolveTime(at(MANILA, dt(1844, 12, 31, 12, 0)), S)
    expect(r.status).toBe('nonexistent')
    expect(r.gap?.transitionUtcIso).toBe('1844-12-31T15:56:08.000Z')
    expect(r.gap?.offsetBefore).toBeCloseTo(120.9822 * 4 - 1440, 9)
    expect(r.gap?.offsetAfter).toBeCloseTo(120.9822 * 4, 9)
    expect(r.warnings.map((w) => w.message)).toEqual([
      'This local time did not occur in Asia/Manila on 1844-12-31 (clocks jumped from 1844-12-31 00:00:03 to 1845-01-01 00:00:03)',
    ])
  })
  it('America/Sitka 1867-10-18 afternoon occurred twice (the Alaska purchase moved the date back a day)', () => {
    // zdump: "Sat Oct 19 00:31:12 1867 UT = Sat Oct 19 15:29:59 1867 LMT", then "Sat Oct 19 00:31:13 1867 UT = Fri Oct 18
    // 15:30:00 1867 LMT": the clock went from 1867-10-19 back to 1867-10-18.
    const SITKA: Place = { name: 'Sitka', lat: 57.05, lon: -135.33, elevation: 0, tz: 'America/Sitka' }
    const r = resolveTime(at(SITKA, dt(1867, 10, 18, 18, 0)), S)
    expect(r.status).toBe('ambiguous')
    expect(r.candidates.map((c) => c.offsetMinutes)).toEqual([-135.33 * 4 + 1440, -135.33 * 4])
    const later = resolveTime({ ...at(SITKA, dt(1867, 10, 18, 18, 0)), offsetChoice: { offsetMinutes: -135.33 * 4 } }, S)
    expect([later.status, later.offsetSource, later.lmtEra]).toEqual(['ok', 'birthplaceLmt', true])
  })
})

describe('Ireland under Europe/London before the 1880 Act keeps the birthplace\'s mean time (astro-core §4.4 LM-3 step 6, LM-10)', () => {
  // GeoNames cities15000: Belfast 2655984, Derry 2643736 (both GB/NIR, Europe/London); offsets 4λ min.
  const BELFAST: Place = { name: 'Belfast', lat: 54.59682, lon: -5.92541, elevation: 0, tz: 'Europe/London' }
  const DERRY: Place = { name: 'Derry', lat: 54.9981, lon: -7.30934, elevation: 0, tz: 'Europe/London' }
  const S = mergeCalcSettings({})
  for (const [name, place, when, want] of [
    ['Belfast 1860', BELFAST, dt(1860, 6, 1, 12, 0), -23.70164],
    ['Belfast 1870', BELFAST, dt(1870, 6, 1, 12, 0), -23.70164],
    ['Derry 1875', DERRY, dt(1875, 6, 1, 12, 0), -29.23736],
    ['Belfast 1847-11-30 23:50 (formerly a gap)', BELFAST, dt(1847, 11, 30, 23, 50), -23.70164],
  ] as const) {
    it(`${name}: birthplace mean time with the LM-10 note, not GMT in silence`, () => {
      const r = resolveTime(at(place, when), S)
      expect([r.status, r.offsetSource, r.lmtEra]).toEqual(['ok', 'birthplaceLmt', true])
      expect(r.offsetMinutes).toBeCloseTo(want, 9)
      expect(r.warnings.map((w) => `${w.code}/${w.severity}`)).toEqual(['TIME_LMT_BIRTHPLACE/info', 'TIME_TERRITORY_LEGAL_TIME/info'])
    })
  }
  it('Great Britain and Man keep GMT (London 1870, Douglas 1870)', () => {
    for (const [lat, lon] of [[51.50853, -0.12574], [54.15, -4.48333]] as const) {
      const r = resolveTime(at({ name: 'p', lat, lon, elevation: 0, tz: 'Europe/London' }, dt(1870, 6, 1, 12, 0)), S)
      expect([r.offsetMinutes, r.offsetSource, r.warnings]).toEqual([0, 'iana', []])
    }
  })
})

describe('noteTerritoryAt gates on the ring and the end of the period before reading the legal clock (E4b leftover)', () => {
  const at = (tz: string, lat: number, lon: number, dt: LocalDateTime, offsetChoice?: number): ChartInput => ({
    name: 'x',
    dateTime: dt,
    place: { name: 'p', lat, lon, elevation: 0, tz },
    timeMode: 'zone',
    ...(offsetChoice === undefined ? {} : { offsetChoice: { offsetMinutes: offsetChoice } }),
  })
  const settings = mergeCalcSettings({})
  it("a 2000 London birth, and a 2000 Belfast birth, never evaluate Dublin's clock; Belfast 1916-10-01 02:40 does", () => {
    dublinReads.n = 0
    resolveTime(at('Europe/London', 51.50853, -0.12574, { year: 2000, month: 6, day: 1, hour: 12, minute: 0, second: 0 }), settings)
    expect(dublinReads.n).toBe(0)
    resolveTime(at('Europe/London', 54.59682, -5.92541, { year: 2000, month: 6, day: 1, hour: 12, minute: 0, second: 0 }), settings)
    expect(dublinReads.n).toBe(0)
    // London 1916-10-01 02:40 is outside the ring: no read either; Belfast then is in the ring and near Until
    resolveTime(at('Europe/London', 51.50853, -0.12574, { year: 1916, month: 10, day: 1, hour: 2, minute: 40, second: 0 }, 0), settings)
    expect(dublinReads.n).toBe(0)
    const r = resolveTime(at('Europe/London', 54.59682, -5.92541, { year: 1916, month: 10, day: 1, hour: 2, minute: 40, second: 0 }, 0), settings)
    expect(dublinReads.n).toBeGreaterThan(0)
    expect(r.warnings.find((w) => w.code === 'TIME_TERRITORY_LEGAL_TIME')?.data?.['territory']).toBe('IRELAND')
  })
})
