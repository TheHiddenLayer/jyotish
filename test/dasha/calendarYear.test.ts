/**
 * `dasha.yearLength = "calendarYear"` and `chara.yearLength` (docs/spec/dashas.md §1.2.2, §1.2.3; PF E14 item 1):
 * the PF tests (Chara MD starts at the birth wall time on each anniversary; a 29 Feb birth; a birth near midnight,
 * including the UT1/UTC difference of the engine's jdUt; a birth in a DST zone), the calendar zone of a chart, lazy
 * expansion and the input guards. Expected wall times are the entered birth wall time on the anniversary date
 * (java.time `plusYears`), read back with the runtime's Intl (ICU) formatter, not with the engine's tz seam.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, DashaCalendarZone, DashaPeriod, DashaTree, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { calendarAge, instantMs, isLeapYear, wallDateAt, wallPartsAt, type CivilDate, type WallParts } from '@shared/format'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart, resolveChartTime } from '@engine/chart'
import {
  ashtottari,
  chara,
  computeDashas,
  dashaAt,
  dashaCalendarZone,
  DashaError,
  expandDasha,
  makeCalendarYearModel,
  seDashaEphemeris,
  vimshottari,
  yogini,
} from '@engine/dasha'
import { dashaYearModel, YEAR_LENGTHS } from '@shared/settings/dasha'
import { chartOf, S } from './helpers'
import { wallParts as rendererWallParts } from '../../src/renderer/src/model/time'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
const fmts = new Map<string, Intl.DateTimeFormat>()
/**
 * The zone a birthplace clock is at the UTC ms `ms`: its last segment whose start is null or at or before `ms` (written
 * here from the segment rule of astro-core §4.4 LM-10, not with the code under test); any other zone itself.
 */
function plainAt(z: DashaCalendarZone, ms: number): { kind: 'iana'; zone: string } | { kind: 'fixed'; offsetMinutes: number } {
  if (z.kind !== 'clock') return z
  let at: (typeof z.segments)[number] | undefined
  for (const s of z.segments) if (s.fromUtcMs === null || s.fromUtcMs <= ms) at = s
  if (at === undefined) throw new Error('a clock with no segment at the instant')
  return at.kind === 'zone' ? { kind: 'iana', zone: at.zone } : { kind: 'fixed', offsetMinutes: at.offsetMinutes }
}
/** "YYYY-MM-DD HH:MM:SS.mmm" of a JD (nearest ms) in an IANA zone (ICU) or at a fixed offset; a clock in its segment. */
function local(jd: number, zone: DashaCalendarZone): string {
  const ms = Math.floor((jd - 2440587.5) * 86400000 + 0.5)
  const frac = pad(((ms % 1000) + 1000) % 1000, 3)
  const z = plainAt(zone, ms)
  if (z.kind === 'fixed') {
    const d = new Date(ms + Math.round(z.offsetMinutes * 60000))
    return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${frac}`
  }
  let f = fmts.get(z.zone)
  if (f === undefined) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: z.zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    fmts.set(z.zone, f)
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return `${p['year']}-${p['month']}-${p['day']} ${p['hour']}:${p['minute']}:${p['second']}.${frac}`
}
/** "YYYY-MM-DD HH:MM:SS.mmm" as a view shows it: display §9.6.0 `wallPartsAt` (the app's display path, JD read as UTC). */
function wall(jd: number, z: DashaCalendarZone): string {
  const p = wallPartsAt(jd, z)
  const sec = Math.floor(p.second)
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(sec)}.${pad(Math.round((p.second - sec) * 1000), 3)}`
}
const KOLKATA: DashaCalendarZone = { kind: 'iana', zone: 'Asia/Kolkata' }
/** The UTC instant (JD) at which the wall time `wall` ("YYYY-MM-DDTHH:MM:SS") is read in `zone` (unique wall times only). */
function jdOfWall(wall: string, zone: DashaCalendarZone): number {
  let u = Date.parse(`${wall}Z`)
  for (let k = 0; k < 4; k++) {
    const shown = local(u / 86400000 + 2440587.5, zone).slice(0, 19).replace(' ', 'T')
    u += Date.parse(`${wall}Z`) - Date.parse(`${shown}Z`)
  }
  const jd = u / 86400000 + 2440587.5
  if (local(jd, zone).slice(0, 19) !== wall.replace('T', ' ')) throw new Error(`wall time ${wall} does not exist in the zone`)
  return jd
}
/** The anniversary wall date n years after (y, m, d): java.time plusYears (29 Feb → 28 Feb in common years). */
function anniversaryDate(c: CivilDate, n: number): string {
  const y = c.year + n
  const d = c.month === 2 && c.day === 29 && !isLeapYear(y) ? 28 : c.day
  return `${pad(y, 4)}-${pad(c.month)}-${pad(d)}`
}
const CY = S({ dasha: { dasha: { yearLength: 'calendarYear', maxAgeYears: 144 } } })
const civilOf = (s: string): CivilDate => ({ year: Number(s.slice(0, 4)), month: Number(s.slice(5, 7)), day: Number(s.slice(8, 10)) })

describe('PF E14: Chara MD starts are the birth wall time on each anniversary', () => {
  it('random births 1900–2030 in six zones (DST and southern-hemisphere zones included), both Chara cycles', () => {
    const zones: DashaCalendarZone[] = [
      { kind: 'iana', zone: 'Asia/Kolkata' },
      { kind: 'iana', zone: 'America/New_York' },
      { kind: 'iana', zone: 'Europe/London' },
      { kind: 'iana', zone: 'Australia/Sydney' },
      { kind: 'iana', zone: 'America/Sao_Paulo' },
      { kind: 'fixed', offsetMinutes: 321 + 10 / 60 },
    ]
    let seed = 20261207
    const rnd = (n: number): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
      return seed % n
    }
    let checked = 0
    for (let k = 0; k < 72; k++) {
      const z = zones[k % zones.length] as DashaCalendarZone
      const y = 1900 + rnd(131)
      const m = 1 + rnd(12)
      const d = 1 + rnd(28)
      // 10:00 – 20:59: no zone in the list changes its offset in these hours, so the wall time exists every year.
      const wall = `${pad(y, 4)}-${pad(m)}-${pad(d)}T${pad(10 + rnd(11))}:${pad(rnd(60))}:${pad(rnd(60))}`
      const jd = jdOfWall(wall, z)
      const chart = chartOf(rnd(12), { Mo: [rnd(12), 3], Su: [rnd(12), 17], Ma: [rnd(12), 5], Sa: [rnd(12), 22], Ra: [rnd(12), 11] })
      const t = chara({ jdBirthUt: jd, lagnaLon: chart.lagnaSign * 30 + 1, chart, calendarZone: z }, CY)
      expect(t.periods.length).toBeGreaterThan(12)
      for (const p of [...t.periods, t.periods.at(-1) as DashaPeriod]) {
        const n = p.startYearsFromBirth
        expect(Number.isInteger(n)).toBe(true)
        expect(local(p.startJdUt, z), `${wall} ${JSON.stringify(z)} +${n} y`).toBe(`${anniversaryDate(civilOf(wall), n)} ${wall.slice(11)}.000`)
        checked++
      }
      const last = t.periods.at(-1) as DashaPeriod
      expect(local(last.endJdUt, z)).toBe(`${anniversaryDate(civilOf(wall), last.endYearsFromBirth)} ${wall.slice(11)}.000`)
    }
    expect(checked).toBeGreaterThan(1200)
  })
})

describe('PF E14: 29 February birth', () => {
  it('Chara MDs start on 28 Feb in common years and 29 Feb in leap years; calendar age is a whole number of years', () => {
    const z: DashaCalendarZone = { kind: 'iana', zone: 'Asia/Kolkata' }
    const jd = jdOfWall('1996-02-29T10:00:00', z)
    const chart = chartOf(0, { Su: [10, 15], Mo: [3, 2], Ma: [7, 9], Sa: [10, 20] })
    const t = chara({ jdBirthUt: jd, lagnaLon: 1, chart, calendarZone: z }, CY)
    const birth = { year: 1996, month: 2, day: 29 }
    for (const p of t.periods) {
      const n = p.startYearsFromBirth
      const y = 1996 + n
      expect(local(p.startJdUt, z)).toBe(`${y}-02-${isLeapYear(y) ? 29 : 28} 10:00:00.000`)
      // display §9.6.2 calendarAge agrees with the anniversary (the leapling exception).
      expect(calendarAge(birth, civilOf(local(p.startJdUt, z)))).toEqual({ years: n, months: 0, days: 0 })
    }
    // the year 2100 is not a leap year (Gregorian century rule)
    const m = makeCalendarYearModel(jd, z)
    expect(local(m.anniversary(104), z)).toBe('2100-02-28 10:00:00.000')
    expect(local(m.anniversary(104 + 4), z)).toBe('2104-02-29 10:00:00.000')
  })
})

describe('PF E14: birth near midnight', () => {
  it('fixed zone: 23:59:59.9 and 00:00:00.0 births keep their wall date on every anniversary', () => {
    const z: DashaCalendarZone = { kind: 'fixed', offsetMinutes: 345 }
    for (const [wall, date] of [
      ['1988-03-01T00:00:00.000', '03-01'],
      ['1988-02-29T23:59:59.900', '02-29'],
      ['1987-12-31T23:59:59.900', '12-31'],
    ] as const) {
      const u = Date.parse(`${wall}+05:45`)
      const jd = u / 86400000 + 2440587.5
      const m = makeCalendarYearModel(jd, z)
      for (let n = -3; n <= 120; n++) {
        const shown = local(m.anniversary(n), z)
        const y = Number(wall.slice(0, 4)) + n
        const dd = date === '02-29' && !isLeapYear(y) ? '02-28' : date
        expect(shown, `${wall} +${n}`).toBe(`${pad(y, 4)}-${dd} ${wall.slice(11)}`)
      }
    }
  })

  it('the engine jdUt is UT1: a midnight birth in 1981 keeps its entered date and every anniversary DISPLAYS at 00:00', () => {
    const input: ChartInput = {
      name: 'midnight',
      dateTime: { year: 1981, month: 3, day: 1, hour: 0, minute: 0, second: 0 },
      place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const time = resolveChartTime(input, S())
    expect(time.utcIso).toBe('1981-02-28T18:30:00.000Z')
    const jdUt = time.jdUt as number
    // Premise: UT1 − UTC ≈ −0.33 s in 1981, so jdUt read as UTC lies before local midnight (astro-core §4.1).
    const dut1 = instantMs(jdUt) - Date.parse(time.utcIso as string)
    expect(dut1).toBeLessThan(0)
    expect(dut1).toBeGreaterThan(-900)
    const z = dashaCalendarZone(input, time)
    const u0 = Date.parse('1981-02-28T18:30:00Z')
    expect(z).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', birthUtcMs: u0 })
    // §1.2.2: A(0) = jdBirthUt; A(n ≠ 0) = (B + (Dn − D0)) + (o0 − oStar)/MS with B the birth's UTC ms as a JD.
    // 1981-03-01 → 1984-03-01 is 1096 civil days (1984-02-29 lies between); IST has no offset change.
    const B = 2440587.5 + u0 / 86400000
    const m = makeCalendarYearModel(jdUt, z)
    expect(m.anniversary(0)).toBe(jdUt)
    expect(m.anniversary(3)).toBe(B + 1096)
    expect(m.anniversary(1)).toBe(B + 365)
    expect(m.anniversary(-1)).toBe(B - 365) // 1980-03-01
    expect(m.anniversary(-2)).toBe(B - 731) // 1979-03-01 (1980-02-29 lies between)
    // What a view shows (display §9.6.0 wallPartsAt, nearest ms, JD read as UTC): exactly the birth wall time.
    for (let n = -20; n <= 120; n++) {
      if (n === 0) continue
      expect(wall(m.anniversary(n), KOLKATA), `+${n}`).toBe(`${pad(1981 + n, 4)}-03-01 00:00:00.000`)
    }
    // Without the UTC millisecond the wall date would be read from UT1 as 28 Feb: every anniversary a day early
    // in a leap year (the defect birthUtcMs removes; dashas §1.2.2).
    const { birthUtcMs: _dropped, ...noUtc } = z as DashaCalendarZone & { birthUtcMs: number }
    expect(makeCalendarYearModel(jdUt, noUtc).anniversary(3) - jdUt).toBe(1095)
    // A Chara tree on the resolved chart time: MD 1 starts at the birth instant itself, every later MD at 00:00 IST
    // on 1 March (the reviewer's probe showed 28/29 Feb 23:59:59.673 for all of them before the fix).
    const chart = chartOf(4, { Su: [10, 15], Mo: [3, 2] })
    const t = chara({ jdBirthUt: jdUt, lagnaLon: 4 * 30 + 1, chart, calendarZone: z }, CY)
    expect((t.periods[0] as DashaPeriod).startJdUt).toBe(jdUt)
    for (const p of t.periods.slice(1)) {
      expect(p.startJdUt).toBe(m.anniversary(p.startYearsFromBirth))
      expect(wall(p.startJdUt, KOLKATA)).toBe(`${pad(1981 + p.startYearsFromBirth, 4)}-03-01 00:00:00.000`)
    }
  })

  it('post-1972 births (UT1 ≠ UTC): every anniversary displays the birth minute, never one minute early', () => {
    // 15:00:00 IST on 15 June of every year 1972–2025 at Delhi (the reviewer's probe: 30 of 54 showed 14:59).
    let negative = 0
    let positive = 0
    for (let y = 1972; y <= 2025; y++) {
      const input: ChartInput = {
        name: 'p',
        dateTime: { year: y, month: 6, day: 15, hour: 15, minute: 0, second: 0 },
        place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
        timeMode: 'zone',
      }
      const time = resolveChartTime(input, S())
      const jdUt = time.jdUt as number
      const dut1 = instantMs(jdUt) - Date.parse(time.utcIso as string)
      if (dut1 < 0) negative++
      if (dut1 > 0) positive++
      const z = dashaCalendarZone(input, time)
      const chart = chartOf(y % 12, { Su: [2, 0], Mo: [(y * 5) % 12, 2], Ma: [(y * 7) % 12, 9], Sa: [(y * 11) % 12, 20] })
      const t = chara({ jdBirthUt: jdUt, lagnaLon: (y % 12) * 30 + 1, chart, calendarZone: z }, CY)
      for (const p of [...t.periods.slice(1)]) {
        expect(wall(p.startJdUt, KOLKATA), `${y} +${p.startYearsFromBirth}`).toBe(`${pad(y + p.startYearsFromBirth, 4)}-06-15 15:00:00.000`)
      }
      const last = t.periods.at(-1) as DashaPeriod
      expect(wall(last.endJdUt, KOLKATA)).toBe(`${pad(y + last.endYearsFromBirth, 4)}-06-15 15:00:00.000`)
    }
    // The sweep covers both signs of UT1 − UTC (SE's IERS table), so neither direction can hide.
    expect(negative).toBeGreaterThan(10)
    expect(positive).toBeGreaterThan(10)
  })
})

describe('calendar zone of a reopened chart whose pinned offset today’s zone rules no longer give (ZR-4 drift)', () => {
  it('Z is the pinned fixed offset, so the anniversaries keep the entered 15 June 23:45 (not 16 June 00:45)', () => {
    const base: ChartInput = {
      name: 'drift',
      dateTime: { year: 1943, month: 6, day: 15, hour: 23, minute: 45, second: 0 },
      place: { name: 'Kolkata', lat: 22.57, lon: 88.36, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const unpinned = resolveChartTime(base, S())
    // Premise: the runtime's tzdata puts Kolkata at +06:30 (war time) on this date (astro-core §4.5).
    expect(unpinned.offsetMinutes).toBe(390)
    expect(dashaCalendarZone(base, unpinned)).toMatchObject({ kind: 'iana', zone: 'Asia/Kolkata' })
    const pinned: ChartInput = { ...base, pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2019a' } }
    const time = resolveChartTime(pinned, S())
    expect([time.offsetMinutes, time.offsetSource, time.unpinned?.drift]).toEqual([330, 'iana', true])
    const z = dashaCalendarZone(pinned, time)
    expect(z).toEqual({ kind: 'fixed', offsetMinutes: 330, birthUtcMs: Date.parse('1943-06-15T18:15:00Z') })
    const chart = chartOf(10, { Su: [2, 0], Mo: [5, 2], Ma: [7, 9], Sa: [1, 20] })
    const t = chara({ jdBirthUt: time.jdUt as number, lagnaLon: 301, chart, calendarZone: z }, S({ dasha: { chara: { yearLength: 'calendarYear' } } }))
    const ist: DashaCalendarZone = { kind: 'fixed', offsetMinutes: 330 }
    for (const p of t.periods.slice(1)) expect(wall(p.startJdUt, ist)).toBe(`${pad(1943 + p.startYearsFromBirth, 4)}-06-15 23:45:00.000`)
    // A pin that today's rules agree with keeps the IANA zone (no drift).
    const agreedInput: ChartInput = { ...base, dateTime: { ...base.dateTime, year: 1990 }, pinnedResolution: { offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2019a' } }
    const agreed = resolveChartTime(agreedInput, S())
    expect(agreed.unpinned?.drift).toBe(false)
    expect(dashaCalendarZone(agreedInput, agreed)).toMatchObject({ kind: 'iana', zone: 'Asia/Kolkata' })
    // the 1943 input with the 1990 resolution: dateTime is not the resolved wall time, so the utcIso ms (§1.2.2)
    expect(dashaCalendarZone(base, agreed)).toMatchObject({ birthUtcMs: Date.parse(agreed.utcIso as string) })
  })
})

describe('PF E14: birth in a DST zone', () => {
  it('summer (EDT) and winter (EST) New York births keep the birth wall time, the UTC hour follows the season', () => {
    const z: DashaCalendarZone = { kind: 'iana', zone: 'America/New_York' }
    for (const [wall, utcHour] of [['1990-07-04T15:00:00', '19'], ['1990-01-15T15:00:00', '20']] as const) {
      const jd = jdOfWall(wall, z)
      const m = makeCalendarYearModel(jd, z)
      for (let n = -20; n <= 110; n++) {
        const a = m.anniversary(n)
        expect(local(a, z), `${wall} ${n}`).toBe(`${anniversaryDate(civilOf(wall), n)} 15:00:00.000`)
        const year = 1990 + n
        // New York observed daylight time every summer and standard time every mid-January from 1946 on, except
        // 15 Jan 1974 (US emergency year-round DST from 6 Jan 1974: EDT, 19Z).
        const want = year === 1974 && utcHour === '20' ? '19' : utcHour
        if (year >= 1946) expect(new Date(instantMs(a)).toISOString().slice(11, 13), `${wall} ${year}`).toBe(want)
      }
    }
  })

  it('a birth in the later half of a fall-back overlap keeps standard time whenever that wall time is valid', () => {
    const z: DashaCalendarZone = { kind: 'iana', zone: 'Europe/London' }
    // 2015-10-25 01:30 GMT (second occurrence; BST ended 02:00 BST = 01:00 GMT): 01:30Z.
    const jd = Date.parse('2015-10-25T01:30:00Z') / 86400000 + 2440587.5
    expect(local(jd, z)).toBe('2015-10-25 01:30:00.000')
    const m = makeCalendarYearModel(jd, z)
    // 2020-10-25 is again the fall-back day (last Sunday of October): GMT kept → 01:30Z.
    expect(new Date(instantMs(m.anniversary(5))).toISOString()).toBe('2020-10-25T01:30:00.000Z')
    // 2016-10-25 is an ordinary BST day: 01:30 exists only as BST → 00:30Z.
    expect(new Date(instantMs(m.anniversary(1))).toISOString()).toBe('2016-10-25T00:30:00.000Z')
  })

  it('an overlap where the birth offset (LMT) is not valid takes the earlier offset (java.time plusYears)', () => {
    const z: DashaCalendarZone = { kind: 'iana', zone: 'America/New_York' }
    // 1870-10-26 01:30 New York LMT −4:56:02 (tzdb; standard time began 1883-11-18) = 06:26:02Z.
    const jd = Date.parse('1870-10-26T06:26:02Z') / 86400000 + 2440587.5
    expect(local(jd, z)).toBe('1870-10-26 01:30:00.000')
    const m = makeCalendarYearModel(jd, z)
    // 1975-10-26 was the US fall-back day (EDT ended 02:00): 01:30 occurred at −04:00 and −05:00. LMT is not
    // valid, so the earlier offset (EDT, the larger one) is used: 05:30Z, not 06:30Z.
    expect(new Date(instantMs(m.anniversary(105))).toISOString()).toBe('1975-10-26T05:30:00.000Z')
  })
})

describe('calendarYear trees: all systems, zone record, warnings, lazy expansion', () => {
  const AMI_JD = 2430643.8958333335
  const AMI_MO = 190.31712702634854
  const KOL: DashaCalendarZone = { kind: 'iana', zone: 'Asia/Kolkata' }

  it('every nakshatra dasha maps its year offsets through instant(Y), including the pre-birth first MD start', () => {
    const m = makeCalendarYearModel(AMI_JD, KOL)
    const signs = Object.fromEntries(PLANET_IDS.map((p) => [p, 0])) as Record<PlanetId, number>
    const ts: DashaTree[] = [
      vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0, calendarZone: KOL }, CY),
      yogini({ jdBirthUt: AMI_JD, moonLon: AMI_MO, calendarZone: KOL }, CY),
      ashtottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaSign: 0, signs, calendarZone: KOL }, CY),
    ]
    for (const t of ts) {
      expect([t.yearLength, t.yearDays, t.calendarZone], t.system).toEqual(['calendarYear', 365.2425, KOL])
      expect(t.warnings.some((w) => w.code === 'UNVERIFIED_RULE' && w.source === 'dashas §1.2.2, §8 item 15'), t.system).toBe(true)
      expect((t.periods[0] as DashaPeriod).startYearsFromBirth).toBeLessThan(0)
      for (const p of t.periods) {
        expect(p.startJdUt, `${t.system} ${String(p.key)}`).toBe(m.instant(p.startYearsFromBirth))
        expect(p.endJdUt).toBe(m.instant(p.endYearsFromBirth))
        for (const c of p.children ?? []) expect(c.startJdUt).toBe(m.instant(c.startYearsFromBirth))
      }
    }
  })

  it('lazy children (expandDasha with the tree zone, dashaAt) are bit-identical to eager ones', () => {
    const eager = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0, calendarZone: KOL }, CY, undefined, 4)
    const lazy = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0, calendarZone: KOL }, CY)
    expect(lazy.levelsComputed).toBe(2)
    const md = eager.periods[3] as DashaPeriod
    const lmd = lazy.periods[3] as DashaPeriod
    const strip = (ps: DashaPeriod[]): unknown => JSON.parse(JSON.stringify(ps))
    expect(strip(expandDasha({ parent: lmd, depth: 3, jdBirthUt: AMI_JD, settings: CY, calendarZone: lazy.calendarZone }))).toEqual(strip(md.children ?? []))
    // dashaAt expands with tree.calendarZone itself
    const at = (md.children?.[4] as DashaPeriod).children?.[2]?.children?.[1] as DashaPeriod
    const t = (at.startJdUt + at.endJdUt) / 2
    const chain = dashaAt(lazy, t, { depth: 4, settings: CY }).chain
    expect(chain.map((p) => [p.startJdUt, p.endJdUt])).toEqual(
      [md, md.children?.[4], md.children?.[4]?.children?.[2], at].map((p) => [p?.startJdUt, p?.endJdUt]),
    )
    // Without the zone the lazy level cannot be built.
    expect(() => expandDasha({ parent: lmd.children?.[0] as DashaPeriod, depth: 1, jdBirthUt: AMI_JD, settings: CY })).toThrow(DashaError)
  })

  it('a non-calendarYear tree ignores and does not record a calendar zone', () => {
    const t = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0, calendarZone: KOL }, S())
    const u = vimshottari({ jdBirthUt: AMI_JD, moonLon: AMI_MO, lagnaLon: 0 }, S())
    expect(t.calendarZone).toBeUndefined()
    expect(t).toEqual(u)
  })

  it('chara.yearLength replaces dasha.yearLength for Chara only; the tree never reports "inherit"', () => {
    const lons = Object.fromEntries(PLANET_IDS.map((p, i) => [p, (i * 47 + 13) % 360])) as Record<PlanetId, number>
    for (const [dy, cy, want] of [
      ['savana', 'inherit', 'savana'],
      ['sidereal', 'tropical', 'tropical'],
      ['calendarYear', 'julian', 'julian'],
      ['julian', 'calendarYear', 'calendarYear'],
    ] as const) {
      const s = S({ dasha: { dasha: { yearLength: dy }, chara: { yearLength: cy } } })
      const d = computeDashas({ jdBirthUt: AMI_JD, lagnaLon: 100, lons, calendarZone: KOL }, s)
      expect(d.chara.yearLength, `${dy}/${cy}`).toBe(want)
      expect(d.vimshottari.yearLength, `${dy}/${cy}`).toBe(dy)
      expect(d.chara.calendarZone, `${dy}/${cy}`).toEqual(want === 'calendarYear' ? KOL : undefined)
    }
  })
})

describe('calendarYear guards and the chart calendar zone', () => {
  const JD = 2451545.0
  const errCode = (f: () => unknown): unknown => {
    try {
      f()
    } catch (e) {
      return e instanceof DashaError ? e.code : String(e)
    }
    return 'no error'
  }

  it('INVALID_INPUT: missing zone, unknown zone, offset ≥ 24 h, non-integer birthUtcMs, birthUtcMs > 2 s from jdBirthUt', () => {
    expect(errCode(() => vimshottari({ jdBirthUt: JD, moonLon: 10, lagnaLon: 0 }, CY))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'iana', zone: 'Mars/Olympus' }))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'fixed', offsetMinutes: 1440 }))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'fixed', offsetMinutes: Number.NaN }))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'fixed', offsetMinutes: 0, birthUtcMs: 0.5 }))).toBe('INVALID_INPUT')
    const u = instantMs(JD)
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'fixed', offsetMinutes: 0, birthUtcMs: u + 2001 }))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'fixed', offsetMinutes: 0, birthUtcMs: u - 2000 }))).toBe('no error')
    expect(errCode(() => makeCalendarYearModel(Number.NaN, { kind: 'fixed', offsetMinutes: 0 }))).toBe('INVALID_INPUT')
  })

  it('INVALID_INPUT on a birthplace clock: no segments, over 256, a first start that is not null, starts out of order or not whole ms, a bad segment, an unknown kind', () => {
    type Seg = Extract<DashaCalendarZone, { kind: 'clock' }>['segments'][number]
    const clock = (segments: unknown): DashaCalendarZone => ({ kind: 'clock', segments: segments as Seg[] })
    const ok: Seg[] = [
      { fromUtcMs: null, kind: 'fixed', offsetMinutes: -23.70164 },
      { fromUtcMs: -2821649777901, kind: 'fixed', offsetMinutes: -25.35 },
      { fromUtcMs: -1680471279000, kind: 'zone', zone: 'Europe/London' },
    ]
    expect(errCode(() => makeCalendarYearModel(JD, clock(ok)))).toBe('no error')
    expect(errCode(() => makeCalendarYearModel(JD, clock([])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock(undefined)))).toBe('INVALID_INPUT')
    const many = (k: number): Seg[] => [{ fromUtcMs: null, kind: 'fixed', offsetMinutes: 0 }, ...Array.from({ length: k - 1 }, (_, i): Seg => ({ fromUtcMs: i * 1000, kind: 'fixed', offsetMinutes: i % 2 }))]
    expect(errCode(() => makeCalendarYearModel(JD, clock(many(256))))).toBe('no error')
    expect(errCode(() => makeCalendarYearModel(JD, clock(many(257))))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([{ ...ok[0], fromUtcMs: 0 }, ...ok.slice(1)])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], ok[2], ok[1]])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { ...ok[1], fromUtcMs: 0.5 }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { ...ok[1], fromUtcMs: null }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { ...ok[1], fromUtcMs: 2 ** 53 }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { fromUtcMs: 0, kind: 'zone', zone: 'Mars/Olympus' }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { fromUtcMs: 0, kind: 'fixed', offsetMinutes: -1440 }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { fromUtcMs: 0, kind: 'fixed', offsetMinutes: Number.NaN }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, clock([ok[0], { fromUtcMs: 0, kind: 'iana', zone: 'Europe/London' }])))).toBe('INVALID_INPUT')
    expect(errCode(() => makeCalendarYearModel(JD, { kind: 'lmt', offsetMinutes: 0 } as unknown as DashaCalendarZone))).toBe('INVALID_INPUT')
  })

  it('a birthplace clock whose birth second is the pinned offset: the birth keeps that offset, the anniversaries follow the clock', () => {
    // Belfast 1900-06-01 12:00 pinned at +0:00 (a record that used GMT; SCOPE ruling 11: "a pinned saved birth keeps
    // its pinned offset for the birth itself"): 12:00Z. The birth's own fixed segment covers the second on either side
    // (astro-core §4.4 LM-10); Dublin Mean Time around it (zdump -v Europe/Dublin `DMT gmtoff=-1521` to
    // 1916-05-21T02:25:21Z, `IST gmtoff=2079` to 1916-10-01T02:25:21Z), then Europe/London. Anniversaries are 12:00
    // on that date's clock: 1910-06-01 12:00 DMT = 12:25:21Z; 1916-06-01 12:00 IST = 11:25:21Z; 1920-06-01 12:00 BST
    // (zdump Europe/London 1920-03-28T02:00Z to 10-25T02:00Z, gmtoff=3600) = 11:00Z; the birth itself 12:00Z.
    const u0 = Date.UTC(1900, 5, 1, 12)
    type Seg2 = Extract<DashaCalendarZone, { kind: 'clock' }>['segments'][number]
    const dmt: Seg2 = { fromUtcMs: null, kind: 'fixed', offsetMinutes: -25.35 }
    const segments: Seg2[] = [
      dmt,
      { fromUtcMs: u0 - 1000, kind: 'fixed', offsetMinutes: 0 },
      { fromUtcMs: u0 + 1000, kind: 'fixed', offsetMinutes: -25.35 },
      { fromUtcMs: Date.UTC(1916, 4, 21, 2, 25, 21), kind: 'fixed', offsetMinutes: 2079 / 60 },
      { fromUtcMs: Date.UTC(1916, 9, 1, 2, 25, 21), kind: 'zone', zone: 'Europe/London' },
    ]
    const jd = u0 / 86400000 + 2440587.5
    const m = makeCalendarYearModel(jd, { kind: 'clock', segments, birthUtcMs: u0 })
    expect(new Date(instantMs(m.anniversary(0))).toISOString()).toBe('1900-06-01T12:00:00.000Z')
    expect([1, 10, 16, 20].map((n) => new Date(instantMs(m.anniversary(n))).toISOString())).toEqual([
      '1901-06-01T12:25:21.000Z',
      '1910-06-01T12:25:21.000Z',
      '1916-06-01T11:25:21.000Z',
      '1920-06-01T11:00:00.000Z',
    ])
  })

  it('dashaYearModel: only the linear lengths have a day count that is the daśā year (status bar, Daśā header)', () => {
    expect(YEAR_LENGTHS.map((y) => [y, dashaYearModel(y)])).toEqual([
      ['sidereal', 'linear'],
      ['julian', 'linear'],
      ['gregorian', 'linear'],
      ['tropical', 'linear'],
      ['savana', 'linear'],
      ['suryaSiddhanta', 'linear'],
      ['calendarYear', 'civilCalendar'],
      ['trueSolarSidereal', 'trueSolar'],
      ['custom', 'linear'],
    ])
  })

  it('A(0) is jdBirthUt exactly; anniversaries strictly increase; instant(Y) is linear inside a civil year', () => {
    const m = makeCalendarYearModel(2447892.2604166665, { kind: 'iana', zone: 'Asia/Kathmandu' })
    expect(m.anniversary(0)).toBe(2447892.2604166665)
    expect(m.instant(0)).toBe(2447892.2604166665)
    let prev = -Infinity
    for (let n = -130; n <= 130; n++) {
      const a = m.anniversary(n)
      expect(a).toBeGreaterThan(prev)
      if (n > -130) expect([365, 366]).toContain(Math.round(a - prev))
      prev = a
    }
    const a3 = m.anniversary(3)
    const a4 = m.anniversary(4)
    expect(m.instant(3.25)).toBe(a3 + 0.25 * (a4 - a3))
  })

  it('dashaCalendarZone: the IANA zone for zone-rule offsets, else the fixed offset used; birthUtcMs = utcIso ms for whole-ms offsets', () => {
    const base: ChartInput = {
      name: 'z',
      dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
      place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    const zt = resolveChartTime(base, S())
    expect(zt.offsetSource).toBe('iana')
    expect(dashaCalendarZone(base, zt)).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', birthUtcMs: Date.parse(zt.utcIso as string) })
    // the same day as an iṣṭakāla: its offset is IST from the zone's rules, so the zone too (SCOPE ruling 13)
    const ik: ChartInput = { ...base, timeMode: 'ishtakala', ishtakala: { vedicDayDate: { year: 1990, month: 5, day: 14 }, ghati: 10, vighati: 0 } }
    const ikt = resolveChartTime(ik, S())
    expect([ikt.offsetSource, ikt.offsetMinutes, ikt.birthplaceClock]).toEqual(['iana', 330, undefined])
    expect(dashaCalendarZone(ik, ikt)).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', birthUtcMs: Date.parse(ikt.utcIso as string) })
    const lmt: ChartInput = { ...base, timeMode: 'lmt' }
    const lt = resolveChartTime(lmt, S())
    expect(dashaCalendarZone(lmt, lt)).toEqual({ kind: 'fixed', offsetMinutes: lt.offsetMinutes, birthUtcMs: Date.parse(lt.utcIso as string) })
    expect(lt.offsetMinutes).toBeCloseTo(4 * 75.78, 9)
    const fx: ChartInput = { ...base, timeMode: 'fixedOffset', fixedOffsetMinutes: 345 }
    const ft = resolveChartTime(fx, S())
    expect(dashaCalendarZone(fx, ft)).toMatchObject({ kind: 'fixed', offsetMinutes: 345 })
    // a pre-standard birth whose LMT era the zone replaced by birthplace LMT (astro-core §4.4): the birthplace's clock
    // when the time resolution carries one (SCOPE ruling 11), else fixed
    const old: ChartInput = { ...base, dateTime: { year: 1850, month: 1, day: 1, hour: 12, minute: 0, second: 0 } }
    const ot = resolveChartTime(old, S())
    const oz = dashaCalendarZone(old, ot)
    expect(ot.lmtEra).toBe(true)
    expect(ot.birthplaceClock).toBeDefined()
    expect(oz).toEqual({ kind: 'clock', segments: ot.birthplaceClock, birthUtcMs: Date.parse(ot.utcIso as string) })
    // the same birth as a fixed offset or in LMT mode keeps one clock (SCOPE ruling 11)
    expect(dashaCalendarZone(old, { ...ot, birthplaceClock: undefined }).kind).toBe('fixed')
    expect(dashaCalendarZone({ ...old, timeMode: 'lmt' }, resolveChartTime({ ...old, timeMode: 'lmt' }, S())).kind).toBe('fixed')
    // no UTC string: no birthUtcMs
    expect(dashaCalendarZone(base, { ...zt, utcIso: null })).toEqual({ kind: 'iana', zone: 'Asia/Kolkata' })
    expect(errCode(() => dashaCalendarZone(lmt, { ...lt, offsetMinutes: null }))).toBe('INVALID_INPUT')
  })

  it('birthUtcMs: the entered wall time minus the offset in whole ms; utcIso cut either way gives the same; fallbacks', () => {
    // 1990-06-15 15:00 LMT at 70.2469882° E: offset 280.9879528 min = 16 859 277.168 ms, so wall − offset is not a
    // whole millisecond: …10:19:00.722832Z. Truncated (Date) or rounded, utcIso is .722 or .723; the birth ms is .723.
    const input: ChartInput = {
      name: 'lmt',
      dateTime: { year: 1990, month: 6, day: 15, hour: 15, minute: 0, second: 0 },
      place: { name: 'Kutch', lat: 23, lon: 70.2469882, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'lmt',
    }
    const wallMs = Date.UTC(1990, 5, 15, 15, 0, 0)
    const time = { offsetMinutes: 280.9879528, offsetSource: 'lmt' as const, utcIso: '1990-06-15T10:19:00.722Z' }
    const u = wallMs - 16859277 // round(60000 × 280.9879528)
    expect(new Date(u).toISOString()).toBe('1990-06-15T10:19:00.723Z')
    expect(dashaCalendarZone(input, time)).toEqual({ kind: 'fixed', offsetMinutes: 280.9879528, birthUtcMs: u })
    expect(dashaCalendarZone(input, { ...time, utcIso: '1990-06-15T10:19:00.723Z' })).toEqual({ kind: 'fixed', offsetMinutes: 280.9879528, birthUtcMs: u })
    expect(dashaCalendarZone(input, { ...time, utcIso: '1990-06-15T10:19:00.724Z' })).toMatchObject({ birthUtcMs: u })
    // More than 1 ms apart: dateTime is not the resolved wall time (computeChartAt takes a resolution whose dateTime
    // carries only the civil date, e.g. unknown-time candidate charts), so the utcIso millisecond is the birth's.
    for (const iso of ['1990-06-15T10:19:00.721Z', '1990-06-15T10:19:00.725Z']) {
      expect(dashaCalendarZone(input, { ...time, utcIso: iso })).toMatchObject({ birthUtcMs: Date.parse(iso) })
    }
    expect(dashaCalendarZone({ ...input, dateTime: { ...input.dateTime, minute: 1 } }, time)).toMatchObject({ birthUtcMs: u - 1 })
    expect(dashaCalendarZone({ ...input, dateTime: { ...input.dateTime, second: Number.NaN } }, time)).toMatchObject({ birthUtcMs: u - 1 })
    expect(errCode(() => dashaCalendarZone(input, { ...time, utcIso: 'not a date' }))).toBe('INVALID_INPUT')
    // no entered clock time: an iṣṭakāla birth (the wall time is derived) and an unknown time (the clock fields are
    // ignored) keep the utcIso millisecond, whatever dateTime says. An iṣṭakāla's offset is read from the zone (astro-core
    // §4.1.1 IK-3); on the birthplace's mean time (birthplaceLmt) its zone is that fixed offset
    const far = { ...time, utcIso: '1990-06-15T03:00:00.250Z' }
    expect(dashaCalendarZone({ ...input, timeMode: 'ishtakala' }, { ...far, offsetSource: 'birthplaceLmt' })).toEqual({ kind: 'fixed', offsetMinutes: 280.9879528, birthUtcMs: Date.parse(far.utcIso) })
    expect(dashaCalendarZone({ ...input, timeKnown: false }, far)).toEqual({ kind: 'fixed', offsetMinutes: 280.9879528, birthUtcMs: Date.parse(far.utcIso) })
    // SCOPE ruling 13: an iṣṭakāla whose offset came from the zone's rules is a zone chart, its calendar zone the IANA
    // zone as for a clock time (its utcIso millisecond kept)
    for (const offsetSource of ['iana', 'iana-choice', 'iana-zoneLmt'] as const) {
      expect(dashaCalendarZone({ ...input, timeMode: 'ishtakala' }, { offsetMinutes: 330, offsetSource, utcIso: far.utcIso }), offsetSource).toEqual({
        kind: 'iana',
        zone: 'Asia/Kolkata',
        birthUtcMs: Date.parse(far.utcIso),
      })
    }
    // a whole-second IANA offset: the entered ms and the utcIso ms are the same number
    const ist = { offsetMinutes: 330, offsetSource: 'iana' as const, utcIso: '1990-06-15T09:30:00.000Z' }
    expect(dashaCalendarZone({ ...input, timeMode: 'zone' }, ist)).toEqual({ kind: 'iana', zone: 'Asia/Kolkata', birthUtcMs: Date.parse(ist.utcIso) })
  })
})

describe('dashas §1.2.2: LMT and other fractional-millisecond offsets (E14 fix round 2)', () => {
  /** Births at 15:00 on 15 June and 00:00 on 1 March; LMT mode and (before 1870) zone mode with birthplace LMT. */
  const BIRTHS: [number, number, number, number][] = [
    [1850, 6, 15, 15],
    [1890, 3, 1, 0],
    [1955, 6, 15, 15],
    [1969, 12, 31, 23],
    [1970, 1, 1, 0],
    [1981, 3, 1, 0],
    [1990, 6, 15, 15],
    [2015, 6, 15, 15],
  ]
  /** 120 longitudes from 68.0° to 97.5° E; 60000 × 4 × lon steps by 59 553.1128 ms, so its millisecond fraction varies. */
  const LONS = Array.from({ length: 120 }, (_, i) => 68 + i * 0.24813797)

  it('lon sweep: every anniversary displays the entered wall time to the ms; the utcIso ms alone missed in both directions', () => {
    let early = 0
    let late = 0
    let fractional = 0
    let n = 0
    for (const [year, month, day, hour] of BIRTHS) {
      for (const timeMode of ['lmt', 'zone'] as const) {
        if (timeMode === 'zone' && year > 1870) continue // Asia/Kolkata's LMT era (birthplace LMT under the default policy)
        for (const lon of LONS) {
          const input: ChartInput = {
            name: 's',
            dateTime: { year, month, day, hour, minute: 0, second: 0 },
            place: { name: 'p', lat: 23, lon, elevation: 0, tz: 'Asia/Kolkata' },
            timeMode,
          }
          const time = resolveChartTime(input, S())
          const off = time.offsetMinutes as number
          const z = dashaCalendarZone(input, time)
          // LMT mode keeps one clock; a zone-mode LMT-era birth reads the birthplace's clock (SCOPE ruling 11), whose
          // segment at the birth is the same fractional birthplace LMT
          expect(z.kind, `${timeMode} ${year} ${lon} ${String(time.offsetSource)}`).toBe(timeMode === 'lmt' ? 'fixed' : 'clock')
          const W = Date.UTC(year, month - 1, day, hour, 0, 0)
          // §1.2.2 birthUtcMs: its reading under the offset in whole ms is exactly the entered wall time
          expect((z.birthUtcMs as number) + Math.round(60000 * off)).toBe(W)
          const viaIso = Date.parse(time.utcIso as string) + Math.round(60000 * off) - W
          if (viaIso < 0) early++
          if (viaIso > 0) late++
          if (!Number.isInteger(60000 * off)) fractional++
          const m = makeCalendarYearModel(time.jdUt as number, z)
          for (const k of [-1, 1, 3, 4, 19, 100]) {
            const expected = `${anniversaryDate({ year, month, day }, k)} ${pad(hour)}:00:00.000`
            expect(wall(m.anniversary(k), z), `${timeMode} ${year}-${month}-${day} lon ${lon} +${k}`).toBe(expected)
            // the independent Date reader agrees to the second (its millisecond field is the UTC one's)
            expect(local(m.anniversary(k), z).slice(0, 19)).toBe(expected.slice(0, 19))
          }
          n++
        }
      }
    }
    expect(n).toBe(LONS.length * (BIRTHS.length + 1))
    // The sweep exercises the defect in both directions (utcIso cut post-1970 down, pre-1970 toward zero = up).
    expect(fractional).toBeGreaterThan(n * 0.9)
    expect(early).toBeGreaterThan(100)
    expect(late).toBeGreaterThan(100)
  })

  it('computeChart, LMT mode: every Chara MD after the first starts at the entered wall time on the anniversary', () => {
    const settings = S({ dasha: { chara: { yearLength: 'calendarYear' } } })
    for (const [dt, clock] of [
      [{ year: 1981, month: 3, day: 1, hour: 0, minute: 0, second: 0 }, '00:00:00.000'],
      [{ year: 1990, month: 6, day: 15, hour: 15, minute: 0, second: 0 }, '15:00:00.000'],
    ] as const) {
      const input: ChartInput = { name: 'c', dateTime: { ...dt }, place: { name: 'Kutch', lat: 23, lon: 70.2469882, elevation: 0, tz: 'Asia/Kolkata' }, timeMode: 'lmt' }
      const chart = computeChart(input, settings)
      const t = chart.dashas.chara
      expect(t.yearLength).toBe('calendarYear')
      const z = t.calendarZone as DashaCalendarZone
      expect(z).toMatchObject({ kind: 'fixed', offsetMinutes: chart.time.offsetMinutes })
      expect(t.periods.length).toBeGreaterThan(8)
      for (const p of t.periods.slice(1)) {
        const date = anniversaryDate({ year: dt.year, month: dt.month, day: dt.day }, p.startYearsFromBirth)
        expect(wall(p.startJdUt, z), `${dt.year} +${p.startYearsFromBirth}`).toBe(`${date} ${clock}`)
      }
    }
  })
})

describe('E14 fix round 3: the renderer reader, periods starting at birth, the UT1 − UTC bound', () => {
  const hms = (p: WallParts): string =>
    `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(Math.floor(p.second))}`
  /** jdUtToWallPartsFixed before fix round 3 (the floor rule), kept here to show that the sweep exercises the defect. */
  function floorRuleFixed(jdUt: number, offsetMinutes: number): WallParts {
    const ms = (jdUt - 2440587.5) * 86_400_000 + offsetMinutes * 60_000
    const msFloor = Math.floor(ms)
    const d = new Date(msFloor)
    const second = d.getUTCSeconds() + (d.getUTCMilliseconds() + (ms - msFloor)) / 1000
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second }
  }

  it('LMT anniversaries read the entered wall time through model/time.ts wallParts, as through wallPartsAt (pre- and post-1970)', () => {
    const births: [number, number, number, number][] = [
      [1900, 3, 1, 0],
      [1955, 6, 15, 15],
      [1965, 1, 1, 0],
      [1985, 3, 1, 0],
      [2005, 6, 15, 15],
    ]
    let n = 0
    const floorWrong = { pre1970: 0, post1970: 0 }
    for (const [year, month, day, hour] of births) {
      for (let i = 0; i < 60; i++) {
        const lon = -170 + i * 5.6713579 // 4 min per degree: 60000 × offset has a fraction of a millisecond
        const input: ChartInput = { name: 'r', dateTime: { year, month, day, hour, minute: 0, second: 0 }, place: { name: 'p', lat: 10, lon, elevation: 0, tz: 'UTC' }, timeMode: 'lmt' }
        const time = resolveChartTime(input, S())
        const z = dashaCalendarZone(input, time)
        if (z.kind !== 'fixed') throw new Error('LMT gives a fixed calendar zone')
        const m = makeCalendarYearModel(time.jdUt as number, z)
        for (const k of [1, 5, 30]) {
          const a = m.anniversary(k)
          const expected = `${anniversaryDate({ year, month, day }, k)} ${pad(hour)}:00:00`
          const viaRenderer = rendererWallParts(a, { kind: 'fixed', offsetMinutes: z.offsetMinutes, label: 'LMT' })
          expect(hms(viaRenderer), `${year} lon ${lon} +${k}`).toBe(expected)
          expect(viaRenderer).toEqual(wallPartsAt(a, z))
          if (hms(floorRuleFixed(a, z.offsetMinutes)) !== expected) floorWrong[year < 1970 ? 'pre1970' : 'post1970']++
          n++
        }
      }
    }
    expect(n).toBe(5 * 60 * 3)
    // The floor rule read about half of them 1 ms early (a midnight birth on the previous date), in both eras.
    expect(floorWrong.pre1970).toBeGreaterThan(150)
    expect(floorWrong.post1970).toBeGreaterThan(100)
  })

  it('Chara MD 1, its AD 1 and PD 1 start exactly at jdBirthUt under every year model; that UT1 instant reads before the entered midnight', () => {
    const input: ChartInput = {
      name: 'midnight',
      dateTime: { year: 1981, month: 3, day: 1, hour: 0, minute: 0, second: 0 },
      place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
      timeMode: 'zone',
    }
    for (const yearLength of ['sidereal', 'julian', 'calendarYear', 'trueSolarSidereal'] as const) {
      const settings = S({ dasha: { chara: { yearLength, levels: 3 } } })
      const chart = computeChart(input, settings)
      const t = chart.dashas.chara
      expect(t.yearLength).toBe(yearLength)
      const md1 = t.periods[0] as DashaPeriod
      const ad1 = md1.children?.[0] as DashaPeriod
      const geo = { lat: input.place.lat, lon: input.place.lon, elevation: input.place.elevation ?? 0 }
      const req = { parent: ad1, depth: 1, jdBirthUt: t.jdBirthUt, settings, ...(t.calendarZone ? { calendarZone: t.calendarZone } : {}) }
      const pd1 = expandDasha(req, seDashaEphemeris(settings, geo))[0] as DashaPeriod
      // Exact equality is the identification a view can use (display §9.6.5 item 6).
      expect([md1.startJdUt, ad1.startJdUt, pd1.startJdUt], yearLength).toEqual([t.jdBirthUt, t.jdBirthUt, t.jdBirthUt])
      expect(md1.startYearsFromBirth).toBe(0)
    }
    // Premise: a positive leap second was inserted at the end of 1981-06-30 (IERS), so UT1 − UTC < 0 before it and the
    // UT1 instant of 00:00:00 IST lies before midnight when read as UTC (dashas §1.2.2 "UT1 and UTC").
    const time = resolveChartTime(input, S())
    const shown = wallPartsAt(time.jdUt as number, KOLKATA)
    expect(hms(shown)).toBe('1981-02-28 23:59:59')
    // So a view that takes the start date from the JD asks calendarAge for a date before the birth date (RangeError):
    // it must show these starts from the entered wall time (request to S4/U4).
    expect(() => calendarAge({ year: 1981, month: 3, day: 1 }, wallDateAt(time.jdUt as number, KOLKATA))).toThrow(RangeError)
  })

  it('UT1 − UTC of the engine jdUt: 0 before 1972, under 0.9 s 1972–2025, under the 2 s guard 1900–2100', () => {
    let max7225 = 0
    for (let y = 1900; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        const input: ChartInput = { name: 'u', dateTime: { year: y, month: m, day: 15, hour: 12, minute: 0, second: 0 }, place: { name: 'Greenwich', lat: 51.48, lon: 0, elevation: 0, tz: 'UTC' }, timeMode: 'zone' }
        const time = resolveChartTime(input, S())
        const dut1 = instantMs(time.jdUt as number) - Date.parse(time.utcIso as string)
        const tag = `${y}-${pad(m)}`
        // SE swe_utc_to_jd reads a date before 1972 as UT1 (UTC with leap seconds starts in 1972).
        if (y < 1972) expect(dut1, tag).toBe(0)
        // IERS keeps |UT1 − UTC| < 0.9 s with leap seconds (since 1972); SE's table covers these years.
        if (y >= 1972 && y <= 2025) {
          expect(Math.abs(dut1), tag).toBeLessThan(900)
          max7225 = Math.max(max7225, Math.abs(dut1))
        }
        // Past the table SE extrapolates (about 1 s at most, dashas §1.2.2); the calendar-zone guard allows 2 s.
        expect(Math.abs(dut1), tag).toBeLessThan(2000)
      }
    }
    // the sweep sees the leap-second sawtooth, not a constant
    expect(max7225).toBeGreaterThan(500)
  })
})
