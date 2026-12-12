/**
 * Every external vector of test/fixtures/external/E14.json (docs/spec/dashas.md §6.6, display §9.6.0 – §9.6.4) against
 * the engine and src/shared/format.ts. Expected values come from the fixture (AIFAS printed tables, PVR, BPHS-S, SSB,
 * java.time documentation; derived rows worked by hand or by scripts written from the spec text), never from this code.
 * Local dates of IANA zones are read with the runtime's Intl (ICU) formatter, a code path independent of the tz seam
 * the engine uses; fixed offsets with integer millisecond arithmetic.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, DashaCalendarZone, DashaPeriod, DashaYearLength, LocalDateTime, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import {
  calDiff,
  calendarAge,
  dayIndex,
  formatCalDiff,
  formatClockDuration,
  formatCountdown,
  formatDashaDuration,
  formatDays,
  formatDurationYmd,
  formatLeft,
  formatPercent,
  formatYmd,
  ghatiPalaOfDayFraction,
  instantMs,
  isLeapYear,
  plusMonths,
  plusYears,
  chartWallZone,
  wallPartsAt,
  ymdFromYears,
  type CivilDate,
  type PlainWallZone,
  type WallZone,
} from '@shared/format'
import { yearDaysOf } from '@shared/settings/dasha'
import { bodyPositions, initEphemeris, lagnaPosition, siderealPosition } from '@engine/ephemeris'
import {
  chara,
  charaChartFromLongitudes,
  computeDashas,
  dashaAt,
  dashaCalendarZone,
  expandDasha,
  makeCalendarYearModel,
  nextDashaChange,
  previousDashaChange,
  seedDaysPerMinute,
  vimshottari,
} from '@engine/dasha'
import { computeChart, resolveChartTime } from '@engine/chart'
import { S } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

interface Vector {
  id: string
  input: Record<string, unknown>
  expected: Record<string, unknown>
}
const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E14.json'), 'utf8')) as { package: string; vectors: Vector[] }

/** Every vector id this file checks; the last test asserts it is the whole fixture. */
const CHECKED = new Set<string>()
function vector(id: string): Vector {
  const v = FIX.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`fixture has no vector ${id}`)
  CHECKED.add(id)
  return v
}
const arr = <T>(v: unknown): T[] => v as T[]
const str = (v: unknown): string => v as string
const num = (v: unknown): number => v as number

// ---------------------------------------------------------------------------------------------------
// Independent readers of local wall time
// ---------------------------------------------------------------------------------------------------

const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
const fmtCache = new Map<string, Intl.DateTimeFormat>()

/**
 * The zone a birthplace clock is at the UTC ms `ms`: its last segment whose start is null or at or before `ms` (written
 * here from the segment rule of astro-core §4.4 LM-10, not with the code under test); any other zone itself.
 */
function plainAt(z: WallZone, ms: number): PlainWallZone {
  if (z.kind !== 'clock') return z
  let at: (typeof z.segments)[number] | undefined
  for (const s of z.segments) if (s.fromUtcMs === null || s.fromUtcMs <= ms) at = s
  if (at === undefined) throw new Error('a clock with no segment at the instant')
  return at.kind === 'zone' ? { kind: 'iana', zone: at.zone } : { kind: 'fixed', offsetMinutes: at.offsetMinutes }
}

/**
 * "YYYY-MM-DD HH:MM:SS" of a JD in an IANA zone (ICU) or a fixed offset (integer ms), from the nearest ms; a birthplace
 * clock in its segment at the instant.
 */
function local(jd: number, zone: WallZone): string {
  const ms = Math.floor((jd - 2440587.5) * 86400000 + 0.5)
  const z = plainAt(zone, ms)
  if (z.kind === 'fixed') {
    const d = new Date(ms + Math.round(z.offsetMinutes * 60000))
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  }
  let f = fmtCache.get(z.zone)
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
    fmtCache.set(z.zone, f)
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return `${p['year']}-${p['month']}-${p['day']} ${p['hour']}:${p['minute']}:${p['second']}`
}
const dateOfLocal = (jd: number, z: WallZone): string => local(jd, z).slice(0, 10)
const utcIso = (jd: number): string => new Date(instantMs(jd)).toISOString()
const jdOfIso = (iso: string): number => Date.parse(iso) / 86400000 + 2440587.5

const KOLKATA: DashaCalendarZone = { kind: 'iana', zone: 'Asia/Kolkata' }
const IST: DashaCalendarZone = { kind: 'fixed', offsetMinutes: 330 }
const UTC0: WallZone = { kind: 'fixed', offsetMinutes: 0 }
const NAMES = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const signName = (p: DashaPeriod): string => NAMES[p.key as number] as string
const yearsOf = (p: DashaPeriod): number => p.endYearsFromBirth - p.startYearsFromBirth

/** Sidereal D1 (Lahiri, mean node: dashas §6 conventions) of a birth at a place. */
function chartAt(jd: number, lat: number, lon: number, s: CalcSettings = S()): { lagnaLon: number; lons: Record<PlanetId, number> } {
  const geo = { lat, lon, elevation: 0 }
  const b = bodyPositions(jd, geo, s)
  const lons = Object.fromEntries(PLANET_IDS.map((p) => [p, b[p].lon])) as Record<PlanetId, number>
  return { lagnaLon: lagnaPosition(jd, geo, s).lon, lons }
}

// ---------------------------------------------------------------------------------------------------
// dashas §1.2.2 calendarYear (E14-CY-01 … CY-09)
// ---------------------------------------------------------------------------------------------------

describe('E14-CY calendarYear (dashas §1.2.2)', () => {
  it('E14-CY-01 AIFAS Example 3: Chara MD starts on 11 Oct anniversaries, fixed +05:30 and Asia/Kolkata entries', () => {
    const v = vector('E14-CY-01')
    const birth = v.input['birth'] as { jdUt: number; utc: string; place: { lat: number; lon: number } }
    const order = arr<string>(v.expected['mdOrder'])
    const years = arr<number>(v.expected['mdYears'])
    const starts = arr<string>(v.expected['mdStartLocalDates'])
    const c = chartAt(birth.jdUt, birth.place.lat, birth.place.lon)
    const chart = charaChartFromLongitudes(c.lagnaLon, c.lons)
    const utcMs = Date.parse(birth.utc)
    expect(utcMs).toBe(instantMs(birth.jdUt))
    // "dasha.yearLength or chara.yearLength": both keys, each entry (fixed 15:00 +05:30, or 16:00 in Asia/Kolkata).
    const settings = [
      S({ dasha: { dasha: { yearLength: 'calendarYear' }, chara: { variant: 'knrao', ketuInSeedReverses: true } } }),
      S({ dasha: { chara: { variant: 'knrao', ketuInSeedReverses: true, yearLength: 'calendarYear' } } }),
    ]
    const entries: [DashaCalendarZone, string][] = [
      [IST, '15:00:00'],
      [KOLKATA, '16:00:00'],
      [{ ...KOLKATA, birthUtcMs: utcMs }, '16:00:00'],
    ]
    for (const s of settings) {
      for (const [zone, wall] of entries) {
        const t = chara({ jdBirthUt: birth.jdUt, lagnaLon: c.lagnaLon, chart, calendarZone: zone }, s)
        expect(t.yearLength).toBe('calendarYear')
        expect(t.calendarZone).toEqual(zone)
        const c1 = t.periods.slice(0, 12)
        expect(c1.map(signName)).toEqual(order)
        expect(c1.map(yearsOf)).toEqual(years)
        expect(c1.map((p) => dateOfLocal(p.startJdUt, zone))).toEqual(starts)
        expect(dateOfLocal((c1[11] as DashaPeriod).endJdUt, zone)).toBe(str(v.expected['cycle1EndLocalDate']))
        // derivedLocalTime: the birth wall time on every date; Asia/Kolkata after 1945 is +05:30, so 10:30 UT.
        for (const p of [...c1.map((x) => x.startJdUt), (c1[11] as DashaPeriod).endJdUt]) {
          expect(local(p, zone).slice(11), local(p, zone)).toBe(wall)
          if (zone.kind === 'iana' && p !== birth.jdUt) expect(local(p, UTC0).slice(11)).toBe('10:30:00')
        }
      }
    }
  })

  it('E14-CY-02 AIFAS Lata Mangeshkar: Chara MD ends on 28 Sep anniversaries at 22:44:59 IST', () => {
    const v = vector('E14-CY-02')
    const birth = v.input['birth'] as { jdUt: number; utc: string; place: { lat: number; lon: number } }
    expect(Date.parse(birth.utc)).toBe(instantMs(birth.jdUt))
    const c = chartAt(birth.jdUt, birth.place.lat, birth.place.lon)
    const chart = charaChartFromLongitudes(c.lagnaLon, c.lons)
    for (const s of [S({ dasha: { dasha: { yearLength: 'calendarYear' } } }), S({ dasha: { chara: { yearLength: 'calendarYear' } } })]) {
      for (const zone of [KOLKATA, IST]) {
        const t = chara({ jdBirthUt: birth.jdUt, lagnaLon: c.lagnaLon, chart, calendarZone: zone }, s)
        const md = t.periods.slice(0, 11)
        expect(md.map(signName)).toEqual(arr<string>(v.expected['mdOrder']))
        expect(md.map(yearsOf)).toEqual(arr<number>(v.expected['mdYears']))
        expect(md.map((p) => dateOfLocal(p.endJdUt, zone))).toEqual(arr<string>(v.expected['mdEndLocalDates']))
        for (const p of md) expect(local(p.endJdUt, zone).slice(11)).toBe('22:44:59')
      }
    }
  })

  it('E14-CY-03 AIFAS Example 1 (Chicago): printed boundaries are anniversaries at 20:00 local in CST and CDT years', () => {
    const v = vector('E14-CY-03')
    const birth = v.input['birth'] as { jdUt: number; utc: string; calendarZone: DashaCalendarZone }
    expect(Date.parse(birth.utc)).toBe(instantMs(birth.jdUt))
    const model = makeCalendarYearModel(birth.jdUt, birth.calendarZone)
    const ys = arr<number>(v.input['yearOffsets'])
    const dates = arr<string>(v.expected['localDates'])
    const cdtYears = [1956, 1963, 1976, 1995, 2007] // derivedLocalTime: tzdb -05:00 on 26 Oct of these years
    ys.forEach((y, i) => {
      const jd = model.instant(y)
      expect(local(jd, birth.calendarZone)).toBe(`${dates[i]} 20:00:00`)
      const year = 1947 + y
      expect(utcIso(jd)).toBe(`${year}-10-27T0${cdtYears.includes(year) ? 1 : 2}:00:00.000Z`)
    })
  })

  it('E14-CY-04 DST gap: 02:30 does not exist on 2016-03-13, the anniversary is 03:30 EDT = 07:30Z', () => {
    const v = vector('E14-CY-04')
    const birth = v.input['birth'] as { jdUt: number }
    const zone = v.input['calendarZone'] as DashaCalendarZone
    const model = makeCalendarYearModel(birth.jdUt, zone)
    expect(local(birth.jdUt, zone)).toBe('2015-03-13 02:30:00')
    arr<number>(v.input['yearOffsets']).forEach((y, i) => {
      expect(instantMs(model.instant(y))).toBe(Date.parse(arr<string>(v.expected['instantsUtc'])[i] as string))
    })
    expect(local(model.instant(1), zone)).toBe('2016-03-13 03:30:00')
  })

  it('E14-CY-05 DST overlap keeps the birth offset when valid, else the earlier offset; fraction across 366 d 1 h', () => {
    const v = vector('E14-CY-05')
    const zone = v.input['calendarZone'] as DashaCalendarZone
    const cases = v.input['cases'] as { jdUt: number; yearOffsets: number[] }[]
    const exp = v.expected['cases'] as { instantsUtc: string[] }[]
    cases.forEach((c, i) => {
      const model = makeCalendarYearModel(c.jdUt, zone)
      c.yearOffsets.forEach((y, j) => expect(instantMs(model.instant(y)), `case ${i} Y ${y}`).toBe(Date.parse(exp[i]?.instantsUtc[j] as string)))
    })
    // The note's arithmetic: A(4) = 2019-11-01 05:30Z (EST invalid that day), A(5) − A(4) = 366 d 1 h.
    const m2 = makeCalendarYearModel((cases[1] as { jdUt: number }).jdUt, zone)
    expect(utcIso(m2.anniversary(4))).toBe('2019-11-01T05:30:00.000Z')
    expect(Math.round((m2.anniversary(5) - m2.anniversary(4)) * 86400000)).toBe((366 * 24 + 1) * 3600000)
  })

  it('E14-CY-06 fractions are scaled by the following civil year (fixed UTC, bit-identical)', () => {
    const v = vector('E14-CY-06')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    expect(birth.jdUt).toBe(jdOfIso(birth.utc))
    const model = makeCalendarYearModel(birth.jdUt, v.input['calendarZone'] as DashaCalendarZone)
    const ys = arr<number>(v.input['yearOffsets'])
    expect(ys.map((y) => model.instant(y))).toEqual(arr<number>(v.expected['jdUt']))
    expect(ys.map((y) => utcIso(model.instant(y)))).toEqual(arr<string>(v.expected['instantsUtc']).map((s) => s.replace('Z', '.000Z')))
  })

  it('E14-CY-07 29 Feb birth: anniversaries on 28 Feb in common years, 29 Feb in leap years', () => {
    const v = vector('E14-CY-07')
    const birth = v.input['birth'] as { jdUt: number }
    const zone = v.input['calendarZone'] as DashaCalendarZone
    expect(local(birth.jdUt, zone)).toBe('2000-02-29 10:00:00')
    const model = makeCalendarYearModel(birth.jdUt, zone)
    const got = arr<number>(v.input['yearOffsets']).map((y) => local(model.instant(y), zone).slice(0, 16))
    expect(got).toEqual(arr<string>(v.expected['local']))
  })

  it('E14-CY-08 birth at local midnight and one second before: the anniversary keeps the entered date', () => {
    const v = vector('E14-CY-08')
    const zone = v.input['calendarZone'] as DashaCalendarZone
    const cases = v.input['cases'] as { jdUt: number; yearOffsets: number[] }[]
    const got = cases.map((c) => local(makeCalendarYearModel(c.jdUt, zone).instant(c.yearOffsets[0] as number), zone))
    expect(got).toEqual(arr<string>(v.expected['local']))
  })

  it('E14-CY-09 fixed LMT zone: whole years add an exact number of days (bit-identical)', () => {
    const v = vector('E14-CY-09')
    const birth = v.input['birth'] as { jdUt: number }
    const zone = v.input['calendarZone'] as DashaCalendarZone & { kind: 'fixed' }
    expect(local(birth.jdUt, zone)).toBe('1890-06-15 23:30:00')
    const model = makeCalendarYearModel(birth.jdUt, zone)
    const a10 = model.instant(10)
    expect(a10).toBe(birth.jdUt + 3652) // 1892 and 1896 are leap, 1900 is not
    const a11 = model.anniversary(11)
    expect(a11).toBe(birth.jdUt + 4017)
    expect(Math.abs(a11 - a10 - 365)).toBeLessThan(1e-9)
    expect(model.instant(10.5)).toBe(a10 + 0.5 * (a11 - a10))
    expect([local(a10, zone).slice(0, 16), local(model.instant(10.5), zone).slice(0, 16)]).toEqual(['1900-06-15 23:30', '1900-12-15 11:30'])
  })
})

describe('E14-CY-10 post-1972 births (dashas §1.2.2 B; display §9.6.0)', () => {
  it('E14-CY-10 UT1 ≠ UTC: every anniversary displays the entered wall time through wallPartsAt', () => {
    const v = vector('E14-CY-10')
    const zone = v.input['calendarZone'] as DashaCalendarZone & { kind: 'iana' }
    const cases = v.input['cases'] as { utc: string; birthUtcMs: number; jdUt: number; yearOffsets: number[] }[]
    const exp = v.expected['local'] as string[][]
    const shown = (jd: number): string => {
      const p = wallPartsAt(jd, { kind: 'iana', zone: zone.zone })
      const sec = Math.floor(p.second)
      return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(sec)}.${pad(Math.round((p.second - sec) * 1000), 3)}`
    }
    cases.forEach((c, i) => {
      expect(Date.parse(c.utc)).toBe(c.birthUtcMs)
      // Premise: the case's jdUt (UT1) is not its UTC instant, so reading it as UTC misses the birth millisecond.
      expect(instantMs(c.jdUt)).not.toBe(c.birthUtcMs)
      const model = makeCalendarYearModel(c.jdUt, { ...zone, birthUtcMs: c.birthUtcMs })
      expect(model.anniversary(0)).toBe(c.jdUt)
      expect(c.yearOffsets.map((y) => shown(model.instant(y))), c.utc).toEqual(exp[i])
      // the independent ICU reader agrees to the second
      expect(c.yearOffsets.map((y) => local(model.instant(y), zone)), c.utc).toEqual(exp[i]?.map((x) => x.slice(0, 19)))
    })
  })

  it('E14-CY-10 LMT births (offset 4 × longitude, a fraction of a ms): the chart pipeline shows the entered time', () => {
    const v = vector('E14-CY-10')
    type LmtCase = { birth: string; timeMode: 'lmt'; dateTime: LocalDateTime; place: { lat: number; lon: number; tz: string }; offsetMinutes: number; yearOffsets: number[] }
    const cases = v.input['lmtCases'] as LmtCase[]
    const exp = v.expected['lmtLocal'] as string[][]
    expect(cases.length).toBe(3)
    cases.forEach((c, i) => {
      const input: ChartInput = { name: c.birth, dateTime: c.dateTime, place: { name: 'p', elevation: 0, ...c.place }, timeMode: c.timeMode }
      const time = resolveChartTime(input, S())
      // Premise (astro-core §4.4): LMT is 4 min per degree, so 60000 × offset has a fractional millisecond.
      expect(time.offsetSource).toBe('lmt')
      expect(Math.abs((time.offsetMinutes as number) - c.offsetMinutes)).toBeLessThan(1e-9)
      expect(Number.isInteger(60000 * c.offsetMinutes)).toBe(false)
      const z = dashaCalendarZone(input, time)
      expect(z.kind).toBe('fixed')
      const model = makeCalendarYearModel(time.jdUt as number, z)
      const shown = (jd: number): string => {
        const p = wallPartsAt(jd, z)
        const sec = Math.floor(p.second)
        return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(sec)}.${pad(Math.round((p.second - sec) * 1000), 3)}`
      }
      expect(c.yearOffsets.map((y) => shown(model.instant(y))), c.birth).toEqual(exp[i])
      // the independent reader (Date at the offset rounded to whole ms) agrees to the second
      expect(c.yearOffsets.map((y) => local(model.instant(y), z)), c.birth).toEqual(exp[i]?.map((x) => x.slice(0, 19)))
    })
  })
})

describe('E14-CY-11 entry modes across a standard-offset change (dashas §1.2.2, §8 item 22)', () => {
  it('E14-CY-11 AIFAS Example 3 as 15:00 at +05:30 and as 16:00 Asia/Kolkata: one instant in war time, 1 h apart after', () => {
    const v = vector('E14-CY-11')
    const birth = v.input['birth'] as { utc: string; jdUt: number }
    expect(instantMs(birth.jdUt)).toBe(Date.parse(birth.utc))
    const entries = v.input['entries'] as { calendarZone: DashaCalendarZone; wall: string }[]
    const ns = arr<number>(v.input['yearOffsets'])
    const exp = v.expected['utc'] as string[][]
    entries.forEach((e, i) => {
      // Premise (TZDB, read with ICU, not with the engine's tz seam): the entered wall time is the birth instant.
      expect(local(birth.jdUt, e.calendarZone).slice(11), e.calendarZone.kind).toBe(e.wall)
      const m = makeCalendarYearModel(birth.jdUt, e.calendarZone)
      expect(ns.map((n) => utcIso(m.anniversary(n))), e.calendarZone.kind).toEqual(exp[i])
      // each entry keeps its own wall time on every anniversary
      for (const n of ns) expect(local(m.anniversary(n), e.calendarZone).slice(11)).toBe(e.wall)
    })
    // While war time lasts (to 1945-10-15) the two entries are the same instant; from 1946 on exactly one hour apart.
    const [fixed, iana] = entries.map((e) => makeCalendarYearModel(birth.jdUt, e.calendarZone)) as [ReturnType<typeof makeCalendarYearModel>, ReturnType<typeof makeCalendarYearModel>]
    expect(ns.map((n) => instantMs(iana.anniversary(n)) - instantMs(fixed.anniversary(n)))).toEqual(ns.map((n) => (n <= 3 ? 0 : 3_600_000)))
  })
})

describe('E14-CY-12 calendar years on a birthplace clock (dashas §1.2.2 Z; SCOPE rulings 9 and 11)', () => {
  type ClockCase = {
    label: string
    input: ChartInput
    clock: string
    birthUtc: string
    birthOffsetMinutes: number
    yearOffsets: number[]
    instantsUtc: string[]
    fixedOffsetUtc: string[]
  }
  const clockOf = (v: Vector, c: ClockCase): DashaCalendarZone => {
    const clocks = v.input['clocks'] as Record<string, Extract<DashaCalendarZone, { kind: 'clock' }>['segments']>
    const segments = clocks[c.clock]
    if (segments === undefined) throw new Error(`fixture has no clock ${c.clock}`)
    return { kind: 'clock', segments }
  }
  const wallOf = (c: ClockCase): string => `${pad(c.input.dateTime.hour)}:${pad(c.input.dateTime.minute)}:${pad(c.input.dateTime.second)}`

  it('E14-CY-12 each anniversary is the entered wall time on the clock in force on that date (hand-built clocks from zdump)', () => {
    const v = vector('E14-CY-12')
    const cases = v.input['cases'] as ClockCase[]
    expect(cases.map((c) => c.instantsUtc)).toEqual(v.expected['instantsUtc'])
    for (const c of cases) {
      const zone = clockOf(v, c)
      const jd = jdOfIso(c.birthUtc)
      const d = c.input.dateTime
      // Premise: the birth instant reads the entered date and time on the hand-built clock.
      expect(local(jd, zone), c.label).toBe(`${d.year}-${pad(d.month)}-${pad(d.day)} ${wallOf(c)}`)
      const m = makeCalendarYearModel(jd, zone)
      expect(c.yearOffsets.map((n) => utcIso(m.anniversary(n))), c.label).toEqual(c.instantsUtc)
      for (const n of c.yearOffsets) expect(local(m.anniversary(n), zone).slice(11), `${c.label} +${n}`).toBe(wallOf(c))
      // The birth's own fixed offset (Z before ruling 9 reached the daśās) gives other instants once the clock changed.
      const fixed = makeCalendarYearModel(jd, { kind: 'fixed', offsetMinutes: c.birthOffsetMinutes })
      expect(c.yearOffsets.map((n) => utcIso(fixed.anniversary(n))), c.label).toEqual(c.fixedOffsetUtc)
    }
  })

  it('E14-CY-12 a zone-mode chart at a territory birthplace carries that clock and its Chara MD boundaries follow it', () => {
    const v = vector('E14-CY-12')
    const settings = S({ dasha: { chara: { yearLength: 'calendarYear' } } })
    for (const c of v.input['cases'] as ClockCase[]) {
      const chart = computeChart(c.input, settings)
      expect(chart.time.utcIso, c.label).toBe(c.birthUtc)
      expect(chart.time.offsetMinutes, c.label).toBe(c.birthOffsetMinutes)
      const zone = clockOf(v, c)
      expect(chart.time.birthplaceClock, c.label).toEqual((zone as Extract<DashaCalendarZone, { kind: 'clock' }>).segments)
      expect(chartWallZone(chart.input, chart.time), c.label).toEqual(zone)
      const z = chart.dashas.chara.calendarZone
      expect(z, c.label).toMatchObject(zone)
      const m = makeCalendarYearModel(chart.time.jdUt, z as DashaCalendarZone)
      expect(c.yearOffsets.map((n) => utcIso(m.anniversary(n))), c.label).toEqual(c.instantsUtc)
      // every Chara MD boundary is an anniversary read on the clock: the entered wall time on its date
      for (const p of chart.dashas.chara.periods) expect(local(p.startJdUt, zone).slice(11), `${c.label} MD at ${p.startYearsFromBirth}`).toBe(wallOf(c))
    }
  })
})

describe('E14-ZONE-01 calendar zone of a chart under a drifted pin (dashas §1.2.2 Z)', () => {
  it('E14-ZONE-01 a pin that today\'s rules contradict gives a fixed Z (engine and chartWallZone); without the pin, the IANA zone', () => {
    const v = vector('E14-ZONE-01')
    type ZoneCase = { input: ChartInput; pinnedResolution: NonNullable<ChartInput['pinnedResolution']>; time: { offsetMinutes: number; utcIso: string }; rulesOffsetMinutes: number }
    const cases = v.input['cases'] as ZoneCase[]
    const settings = S({ dasha: { chara: { yearLength: 'calendarYear' } } })
    cases.forEach((c, i) => {
      const pinned = computeChart({ ...c.input, pinnedResolution: c.pinnedResolution }, settings)
      // Premises: the pinned offset is used, today's rules (TZDB, read with ICU) give another one, and the time
      // resolution flags the drift (astro-core §4.7 ZR-4).
      expect(pinned.time.offsetMinutes).toBe(c.time.offsetMinutes)
      expect(pinned.time.utcIso).toBe(c.time.utcIso)
      expect(pinned.time.unpinned?.drift).toBe(true)
      const atRules = local(Date.parse(c.time.utcIso) / 86400000 + 2440587.5, { kind: 'iana', zone: c.input.place.tz })
      const atRulesMs = Date.parse(`${atRules.replace(' ', 'T')}Z`) - Date.parse(c.time.utcIso)
      expect(atRulesMs).toBe(c.rulesOffsetMinutes * 60000)
      const expPinned = (v.expected['pinnedZone'] as DashaCalendarZone[])[i] as DashaCalendarZone
      expect(chartWallZone(pinned.input, pinned.time)).toEqual(expPinned)
      expect(pinned.dashas.chara.calendarZone).toMatchObject(expPinned)
      const md2 = pinned.dashas.chara.periods.find((p) => p.startYearsFromBirth === 1)
      if (md2 !== undefined) expect(utcIso(md2.startJdUt)).toBe((v.expected['pinnedAnniversary1Utc'] as string[])[i])
      const m = makeCalendarYearModel(pinned.time.jdUt, pinned.dashas.chara.calendarZone as DashaCalendarZone)
      expect(utcIso(m.anniversary(1))).toBe((v.expected['pinnedAnniversary1Utc'] as string[])[i])
      const plain = resolveChartTime(c.input, settings)
      expect(plain.unpinned).toBeUndefined()
      const expPlain = (v.expected['unpinnedZone'] as DashaCalendarZone[])[i]
      expect(chartWallZone(c.input, plain)).toEqual(expPlain)
      expect(dashaCalendarZone(c.input, plain)).toMatchObject(expPlain as DashaCalendarZone)
    })
  })
})

describe('E14-BIRTH-01 periods that start at the birth (dashas §1.2.2 A(0), §5.6; display §9.6.5 item 6)', () => {
  it('E14-BIRTH-01 exactly Chara MD 1, its AD 1 and PD 1 start at jdBirthUt; read as UTC that is the previous date for these midnight births', () => {
    const v = vector('E14-BIRTH-01')
    type BirthCase = { label: string; input: ChartInput; offsetMinutes: number; ut1MinusUtcMs: number }
    const cases = v.input['cases'] as BirthCase[]
    const birthUtc = arr<string>(v.expected['birthUtc'])
    const readAsUtc = arr<string>(v.expected['readAsUtc'])
    const enteredDate = arr<string>(v.expected['enteredDate'])
    expect(str(v.expected['startsAtBirth'])).toContain('levels [1, 2, 3]')
    for (const patch of v.input['settings'] as Parameters<typeof S>[0][]) {
      const s = S(patch)
      cases.forEach((c, i) => {
        const label = `${c.label}, ${s.dasha.chara.yearLength}`
        const chart = computeChart(c.input, s)
        const t = chart.dashas.chara
        const jd = t.jdBirthUt
        expect(jd, label).toBe(chart.time.jdUt)
        // Premises: the birth instant is the entered wall time minus the offset, and jdBirthUt is UT1, which on these
        // dates is behind UTC by less than a second (IERS: TAI − UTC + 32.184 s − ΔT; pyswisseph to 0.1 ms).
        const u = Date.parse(birthUtc[i] as string)
        expect(chart.time.offsetMinutes, label).toBeCloseTo(c.offsetMinutes, 9)
        expect(Math.abs(Date.parse(chart.time.utcIso as string) - u), label).toBeLessThanOrEqual(1)
        const ut1MinusUtc = (jd - 2440587.5) * 86400000 - u
        expect(Math.abs(ut1MinusUtc - c.ut1MinusUtcMs), label).toBeLessThan(1)
        expect(c.ut1MinusUtcMs < 0 && c.ut1MinusUtcMs > -1000, label).toBe(true)
        // The periods at the birth: MD 1, its first AD and that AD's first PD (levels 1, 2, 3), the very objects of
        // the tree; every other MD, AD and PD of MD 1 starts later (later MDs' PDs start at or after their MD).
        const md1 = t.periods[0] as DashaPeriod
        const ad1 = (md1.children ?? [])[0] as DashaPeriod
        const zone = t.calendarZone ? { calendarZone: t.calendarZone } : {}
        const pdsOf = (ad: DashaPeriod): DashaPeriod[] => expandDasha({ parent: ad, depth: 1, jdBirthUt: jd, settings: s, ...zone })
        const pds = (md1.children ?? []).flatMap(pdsOf)
        const all = [...t.periods, ...t.periods.flatMap((p) => p.children ?? []), ...pds]
        const atBirth = all.filter((p) => p.startJdUt === jd)
        expect(atBirth.map((p) => p.level), label).toEqual([1, 2, 3])
        expect(atBirth[0], label).toBe(md1)
        expect(atBirth[1], label).toBe(ad1)
        expect(atBirth[2], label).toEqual(pdsOf(ad1)[0])
        expect(all.filter((p) => !atBirth.includes(p)).every((p) => p.startJdUt > jd), label).toBe(true)
        // Read as UTC in the chart's zone (§9.6.0), that start is 23:59:59 on the previous date.
        const z = chartWallZone(chart.input, chart.time)
        if (z === null) throw new Error(`${label}: the birth time is not resolved`)
        const w = wallPartsAt(jd, z)
        expect(`${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)} ${pad(w.hour)}:${pad(w.minute)}:${pad(Math.floor(w.second))}`, label).toBe(readAsUtc[i])
        // The row age (§9.6.2): from that date it is undefined; from the entered wall date it is 0y 0m 0d.
        const dt = c.input.dateTime
        const entered: CivilDate = { year: dt.year, month: dt.month, day: dt.day }
        expect(`${pad(dt.year, 4)}-${pad(dt.month)}-${pad(dt.day)}`, label).toBe(enteredDate[i])
        expect(() => calendarAge(entered, { year: w.year, month: w.month, day: w.day }), label).toThrow(RangeError)
        expect(formatYmd(calendarAge(entered, entered), { form: 'full' }), label).toBe(str(v.expected['ageFromEnteredDate']))
      })
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Year lengths (E14-YL-01 … YL-03)
// ---------------------------------------------------------------------------------------------------

describe('E14-YL year lengths (dashas §1.2, §1.2.3, §5.8)', () => {
  it('E14-YL-01 suryaSiddhanta = 1577917828 / 4320000 = 365 d 6 h 12 m 36.56 s; +0.2872 d vs sidereal over 120 y', () => {
    const v = vector('E14-YL-01')
    const Y = yearDaysOf('suryaSiddhanta', 0)
    expect(Y).toBe(num(v.expected['yearDays']))
    expect(Y).toBe(1577917828 / 4320000)
    const sec = (Y - 365) * 86400
    expect(`365 d ${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} m ${(sec % 60).toFixed(2)} s`).toBe(str(v.expected['hms']))
    expect(`+${((Y - 365.256363004) * 120).toFixed(4)} d`).toBe(str(v.expected['vsSiderealOver120y']))
    const t = vimshottari({ jdBirthUt: 2451545, moonLon: 100, lagnaLon: 0 }, S({ dasha: { dasha: { yearLength: 'suryaSiddhanta' } } }))
    expect([t.yearLength, t.yearDays]).toEqual(['suryaSiddhanta', Y])
    // Every boundary is linear in this year length: a 7-year Ketu MD lasts 7 × Y days (to float rounding).
    for (const p of t.periods) expect(Math.abs(p.endJdUt - p.startJdUt - yearsOf(p) * Y)).toBeLessThan(1e-6)
  })

  it('E14-YL-02 Chara on calendar years while the nakshatra dashas stay sidereal', () => {
    const v = vector('E14-YL-02')
    const cy2 = vector('E14-CY-02') // "as E14-CY-02"
    const birth = cy2.input['birth'] as { jdUt: number; place: { lat: number; lon: number } }
    const c = chartAt(birth.jdUt, birth.place.lat, birth.place.lon)
    const s = S({ dasha: { dasha: { yearLength: 'sidereal' }, chara: { yearLength: 'calendarYear' } } })
    const input = { jdBirthUt: birth.jdUt, lagnaLon: c.lagnaLon, lons: c.lons, calendarZone: KOLKATA }
    const d = computeDashas(input, s)
    expect(String(v.expected['chara'])).toContain("tree.yearLength = 'calendarYear'")
    expect([d.chara.yearLength, d.chara.yearDays]).toEqual(['calendarYear', 365.2425])
    expect(d.chara.periods.slice(0, 11).map((p) => dateOfLocal(p.endJdUt, KOLKATA))).toEqual(arr<string>(cy2.expected['mdEndLocalDates']))
    const base = computeDashas({ jdBirthUt: birth.jdUt, lagnaLon: c.lagnaLon, lons: c.lons }, S())
    for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      expect([d[sys].yearLength, d[sys].yearDays], sys).toEqual(['sidereal', 365.256363004])
      expect(d[sys].calendarZone, sys).toBeUndefined()
      expect(d[sys].periods, sys).toEqual(base[sys].periods)
    }
    // Without the calendar zone the Chara tree cannot be built (the nakshatra dashas still could).
    expect(() => computeDashas({ jdBirthUt: birth.jdUt, lagnaLon: c.lagnaLon, lons: c.lons }, s)).toThrow(/calendar zone/)
  })

  it('E14-YL-03 a gregorian-year boundary misses the calendar anniversary by up to two dates (births 1800–2400, N ≤ 120)', () => {
    const v = vector('E14-YL-03')
    const yd = v.input['yearDays'] as Record<'gregorian' | 'sidereal' | 'julian' | 'tropical', number>
    const lengths = ['gregorian', 'sidereal', 'julian', 'tropical'] as const
    for (const k of lengths) expect(yd[k]).toBe(yearDaysOf(k as DashaYearLength, 0))
    // linear − calendar days for birth date b and N whole years (the calendar anniversary: plusYears, 29 Feb → 28 Feb).
    const diff = (b: CivilDate, n: number, Y: number): number => {
      const a = plusYears(b, n)
      return n * Y - (dayIndex(a.year, a.month, a.day) - dayIndex(b.year, b.month, b.day))
    }
    const lo = Object.fromEntries(lengths.map((k) => [k, Infinity])) as Record<(typeof lengths)[number], number>
    const hi = Object.fromEntries(lengths.map((k) => [k, -Infinity])) as Record<(typeof lengths)[number], number>
    const months = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    for (let y = 1800; y <= 2400; y++) {
      for (let m = 1; m <= 12; m++) {
        const dim = m === 2 && isLeapYear(y) ? 29 : (months[m - 1] as number)
        for (let d = 1; d <= dim; d++) {
          const D0 = dayIndex(y, m, d)
          for (let n = 1; n <= 120; n++) {
            const yy = y + n
            const dd = m === 2 && d === 29 && !isLeapYear(yy) ? 28 : d
            const cal = dayIndex(yy, m, dd) - D0
            for (const k of lengths) {
              const x = n * yd[k] - cal
              if (x < lo[k]) lo[k] = x
              if (x > hi[k]) hi[k] = x
            }
          }
        }
      }
    }
    const g = v.expected['gregorian'] as { minLinearMinusCalendarDays: number; at: string; max: number; maxAt: string }
    expect(Math.abs(lo.gregorian - g.minLinearMinusCalendarDays)).toBeLessThan(1e-9)
    expect(Math.abs(hi.gregorian - g.max)).toBeLessThan(1e-9)
    // The extremes are attained where the vector says.
    expect(Math.abs(diff({ year: 1903, month: 3, day: 1 }, 117, yd.gregorian) - g.minLinearMinusCalendarDays)).toBeLessThan(1e-9)
    expect(Math.abs(diff({ year: 2096, month: 2, day: 29 }, 107, yd.gregorian) - g.max)).toBeLessThan(1e-9)
    expect(g.at).toBe('birth 1903-03-01, N 117')
    expect(g.maxAt).toBe('birth 2096-02-29, N 107')
    // The other lengths are printed to 4 decimals.
    for (const k of ['sidereal', 'julian', 'tropical'] as const) {
      const r = v.expected[k] as [number, number]
      expect([lo[k].toFixed(4), hi[k].toFixed(4)], k).toEqual([r[0].toFixed(4), r[1].toFixed(4)])
    }
    // planExample: 1980-01-13, N = 53.
    const pe = v.expected['planExample'] as { birth: string; N: number; calendarDays: number; gregorianDays: number; deficitDays: number }
    const b = { year: 1980, month: 1, day: 13 }
    const a = plusYears(b, pe.N)
    expect(dayIndex(a.year, a.month, a.day) - dayIndex(b.year, b.month, b.day)).toBe(pe.calendarDays)
    expect(Math.abs(pe.N * yd.gregorian - pe.gregorianDays)).toBeLessThan(1e-9)
    expect(Math.abs(pe.calendarDays - pe.gregorianDays - pe.deficitDays)).toBeLessThan(1e-9)
    // consequence: a birth before 03:32:24 local prints 2033-01-11 under gregorian; calendarYear prints 2033-01-13.
    const zone: DashaCalendarZone = { kind: 'fixed', offsetMinutes: 0 }
    for (const [hms, greg] of [['03:32:23', '2033-01-11'], ['03:32:25', '2033-01-12']] as const) {
      const jd = jdOfIso(`1980-01-13T${hms}Z`)
      expect(dateOfLocal(jd + pe.N * yd.gregorian, zone), hms).toBe(greg)
      expect(dateOfLocal(makeCalendarYearModel(jd, zone).instant(pe.N), zone), hms).toBe('2033-01-13')
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Seed sensitivity (E14-SENS-01)
// ---------------------------------------------------------------------------------------------------

describe('E14-SENS-01 seed sensitivity formula (dashas §1.8)', () => {
  it("reproduces PVR's (n × m)/4 rule under PVR's assumptions (edot = 1/d, ydEff = 360, a = 1)", () => {
    const v = vector('E14-SENS-01')
    const cases = (v.input['cases'] as { n: number; m: number }[])
    const dpm = arr<number>(v.expected['daysPerMinute'])
    const shift = arr<number>(v.expected['shiftDaysForM'])
    cases.forEach(({ n, m }, i) => {
      const r = seedDaysPerMinute(1, 1, n, 360)
      expect(Math.abs(r - (dpm[i] as number))).toBeLessThan(1e-12)
      expect(Math.abs(r * m - (shift[i] as number))).toBeLessThan(1e-12)
      // tolerance against PVR: |ours − (−n/4)| ≤ 1/1440 + 1e-12 (the birth instant's own shift)
      expect(Math.abs(r - -n / 4)).toBeLessThanOrEqual(1 / 1440 + 1e-12)
      expect(r).toBeLessThan(0) // a later birth time moves the dates earlier ("subtract")
    })
  })
})

// ---------------------------------------------------------------------------------------------------
// dashaAt (E14-AT-01 … AT-07)
// ---------------------------------------------------------------------------------------------------

const LINEAR4: DashaYearLength[] = ['sidereal', 'julian', 'gregorian', 'savana']
const moonAt = (jd: number): number => siderealPosition(jd, 'Mo', S()).lon
const vimFor = (jd: number, patch: { yearLength: DashaYearLength; startStar?: 1 | 4 | 5 | 8 }) => {
  const s = S({ dasha: { dasha: { yearLength: patch.yearLength }, vimshottari: { startStar: patch.startStar ?? 1 } } })
  return { s, t: vimshottari({ jdBirthUt: jd, moonLon: moonAt(jd), lagnaLon: 0 }, s) }
}
const chainKeys = (jd: number, at: number, patch: { yearLength: DashaYearLength; startStar?: 1 | 4 | 5 | 8 }, depth = 2): unknown[] => {
  const { s, t } = vimFor(jd, patch)
  const r = dashaAt(t, at, { depth, settings: s })
  expect(r.status).toBe('running')
  expect(r.depth).toBe(depth)
  return r.chain.map((p) => p.key)
}

describe('E14-AT dashaAt (dashas §2.5): published running periods', () => {
  it('E14-AT-01 PVR Chart 20: Jupiter-Moon at the end of 1995 (every year length listed)', () => {
    const v = vector('E14-AT-01')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    expect(birth.jdUt).toBe(jdOfIso(birth.utc))
    const at = v.input['at'] as { jdUt: number; utc: string }
    expect(at.jdUt).toBe(jdOfIso(at.utc))
    for (const yl of LINEAR4) expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: yl }), yl).toEqual(v.expected['chain'])
  })

  it('E14-AT-02 PVR Chart 20 from the 5th star (savana): first dasa Saturn; Venus MD February 1987 to October 2006', () => {
    const v = vector('E14-AT-02')
    const birth = v.input['birth'] as { jdUt: number }
    const { s, t } = vimFor(birth.jdUt, { yearLength: 'savana', startStar: 5 })
    expect((t.periods[0] as DashaPeriod).key).toBe(v.expected['firstDasaLord'])
    const r = dashaAt(t, 2450249.5, { depth: 1, settings: s }) // "1996-06-15T00:00:00Z (jdUt 2450249.5)"
    expect(jdOfIso('1996-06-15T00:00:00Z')).toBe(2450249.5)
    const md = r.chain[0] as DashaPeriod
    expect(md.key).toBe(v.expected['md'])
    expect(local(md.startJdUt, IST).slice(0, 7)).toBe(v.expected['startMonth'])
    expect(local(md.endJdUt, IST).slice(0, 7)).toBe(str(v.expected['endMonth']).slice(0, 7))
  })

  it('E14-AT-03 PVR Chart 21 (J.F. Kennedy Jr.): Saturn-Mercury on the night of 16 July 1999', () => {
    const v = vector('E14-AT-03')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    const at = v.input['at'] as { jdUt: number; utc: string }
    expect([birth.jdUt, at.jdUt]).toEqual([jdOfIso(birth.utc), jdOfIso(at.utc)])
    for (const yl of LINEAR4) expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: yl }), yl).toEqual(v.expected['chain'])
  })

  it('E14-AT-04 PVR Chart 22 from the 4th star: first dasa Mars; Jupiter-Venus on 6 April 1988', () => {
    const v = vector('E14-AT-04')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    const at = v.input['at'] as { jdUt: number; utc: string }
    expect([birth.jdUt, at.jdUt]).toEqual([jdOfIso(birth.utc), jdOfIso(at.utc)])
    for (const yl of LINEAR4) {
      expect((vimFor(birth.jdUt, { yearLength: yl, startStar: 4 }).t.periods[0] as DashaPeriod).key, yl).toBe(v.expected['firstDasaLord'])
      expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: yl, startStar: 4 }), yl).toEqual(v.expected['chain'])
    }
  })

  it("E14-AT-05 PVR Chart 23 (B.V. Raman): Venus-Sun from the Moon's star (savana); Mercury-Rahu from the 8th star", () => {
    const v = vector('E14-AT-05')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    const at = v.input['at'] as { jdUt: number; utc: string }
    expect([birth.jdUt, at.jdUt]).toEqual([jdOfIso(birth.utc), jdOfIso(at.utc)])
    const exp = v.expected['cases'] as { chain: string[]; firstDasaLord?: string }[]
    expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: 'savana', startStar: 1 })).toEqual(exp[0]?.chain)
    for (const yl of LINEAR4) {
      expect((vimFor(birth.jdUt, { yearLength: yl, startStar: 8 }).t.periods[0] as DashaPeriod).key, yl).toBe(exp[1]?.firstDasaLord)
      expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: yl, startStar: 8 }), yl).toEqual(exp[1]?.chain)
    }
  })

  it('E14-AT-06 AIFAS Indira Gandhi: Saturn-Rahu on 31 Oct 1984', () => {
    const v = vector('E14-AT-06')
    const birth = v.input['birth'] as { jdUt: number; utc: string }
    const at = v.input['at'] as { jdUt: number; utc: string }
    expect([birth.jdUt, at.jdUt]).toEqual([jdOfIso(birth.utc), jdOfIso(at.utc)])
    for (const yl of LINEAR4) expect(chainKeys(birth.jdUt, at.jdUt, { yearLength: yl }), yl).toEqual(v.expected['chain'])
  })
})

describe('E14-AT-07 dashaAt boundary semantics (dashas §2.5)', () => {
  const EX50_JD = 2451662.909722222 // V-13 Ex50 chart (dashas §6.1)
  const EX50_MO = 302.38761203488144
  const MS = 1 / 86400000

  it('right / left / b − 1 ms at an MD boundary; outside the timeline', () => {
    vector('E14-AT-07')
    const s = S()
    const t = vimshottari({ jdBirthUt: EX50_JD, moonLon: EX50_MO, lagnaLon: 0 }, s)
    for (let i = 1; i < t.periods.length; i++) {
      const later = t.periods[i] as DashaPeriod
      const earlier = t.periods[i - 1] as DashaPeriod
      const b = later.startJdUt
      expect(earlier.endJdUt).toBe(b)
      const right = dashaAt(t, b, { settings: s })
      expect(right.chain[0]?.path).toEqual(later.path)
      expect(right.chain.length).toBe(3) // default depth min(3, maxLevels)
      expect(right.chain[1]?.startJdUt).toBe(b) // the later MD's first AD
      expect(dashaAt(t, b, { side: 'left', settings: s }).chain[0]?.path).toEqual(earlier.path)
      expect(b - MS).toBeLessThan(b)
      expect(dashaAt(t, b - MS, { settings: s }).chain[0]?.path).toEqual(earlier.path)
    }
    const first = (t.periods[0] as DashaPeriod).startJdUt
    const last = (t.periods.at(-1) as DashaPeriod).endJdUt
    expect(dashaAt(t, first - MS, { settings: s })).toMatchObject({ status: 'beforeTimeline', chain: [] })
    expect(dashaAt(t, first, { side: 'left', settings: s })).toMatchObject({ status: 'beforeTimeline', chain: [] })
    expect(dashaAt(t, first, { settings: s }).status).toBe('running')
    expect(dashaAt(t, last, { settings: s })).toMatchObject({ status: 'afterTimeline', chain: [] })
    expect(dashaAt(t, last, { side: 'left', settings: s }).status).toBe('running')
    expect(nextDashaChange(t, last, { settings: s })).toBeNull()
    expect(previousDashaChange(t, first, { settings: s })).toBeNull()
  })

  it('next change is the smallest boundary > t at levels ≤ depth; previous change the largest < t', () => {
    const s = S()
    const t = vimshottari({ jdBirthUt: EX50_JD, moonLon: EX50_MO, lagnaLon: 0 }, s)
    const first = (t.periods[0] as DashaPeriod).startJdUt
    const last = (t.periods.at(-1) as DashaPeriod).endJdUt
    // Every boundary at levels 1..3, collected without dashaAt: MDs, their eager ADs, the ADs' PDs via expandDasha.
    const ads = t.periods.flatMap((md) => md.children ?? [])
    const pds = ads.flatMap((ad) => expandDasha({ parent: ad, depth: 1, jdBirthUt: t.jdBirthUt, settings: s }))
    expect(ads.length).toBe(t.periods.length * 9)
    expect(pds.length).toBe(ads.length * 9)
    for (const depth of [1, 2, 3]) {
      const levels = [t.periods, ads, pds].slice(0, depth)
      const B = [...new Set(levels.flat().flatMap((p) => [p.startJdUt, p.endJdUt]))].sort((x, y) => x - y)
      // sample instants: random, at boundaries and 1 ms either side
      const samples: number[] = []
      let seed = 12345
      const rnd = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296
      for (let k = 0; k < 200; k++) samples.push(first + rnd() * (last - first))
      for (let k = 1; k < B.length - 1; k += Math.max(1, Math.floor(B.length / 60))) {
        const b = B[k] as number
        samples.push(b, b - MS, b + MS)
      }
      for (const u of samples) {
        if (!(u >= first && u < last)) continue
        const next = nextDashaChange(t, u, { depth, settings: s })
        const prev = previousDashaChange(t, u, { depth, settings: s })
        const expNext = B.find((b) => b > u) ?? null
        const lower = B.filter((b) => b < u)
        const expPrev = lower.length > 0 ? (lower.at(-1) as number) : null
        expect(next, `depth ${depth} t ${u}`).toBe(expNext)
        expect(prev, `depth ${depth} t ${u}`).toBe(expPrev)
      }
    }
  })

  it('zero-length Chara MDs are never returned (Amitabh chart, cycle 2 Vi = 0 years)', () => {
    const AMI_JD = 2430643.8958333335
    const c = chartAt(AMI_JD, 25.45, 81.85)
    const s = S({ dasha: { dasha: { maxAgeYears: 144 }, chara: { levels: 3 } } })
    const t = chara({ jdBirthUt: AMI_JD, lagnaLon: c.lagnaLon, chart: charaChartFromLongitudes(c.lagnaLon, c.lons) }, s)
    const zi = t.periods.findIndex((p) => p.zeroLength === true)
    expect(zi).toBeGreaterThan(0)
    const z = t.periods[zi] as DashaPeriod
    const before = t.periods[zi - 1] as DashaPeriod
    const after = t.periods[zi + 1] as DashaPeriod
    expect([before.endJdUt, after.startJdUt]).toEqual([z.startJdUt, z.startJdUt])
    const right = dashaAt(t, z.startJdUt, { settings: s })
    expect(right.chain[0]?.path).toEqual(after.path)
    expect(dashaAt(t, z.startJdUt, { side: 'left', settings: s }).chain[0]?.path).toEqual(before.path)
    for (const side of ['right', 'left'] as const) {
      for (const r of [dashaAt(t, z.startJdUt, { side, settings: s }), dashaAt(t, z.startJdUt, { side, depth: 3, settings: s })]) {
        expect(r.chain.every((p) => p.zeroLength !== true)).toBe(true)
        expect(r.chain.length).toBe(r.depth)
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Durations (display §9.6.1; E14-DUR-01 … DUR-07)
// ---------------------------------------------------------------------------------------------------

const SIX: DashaYearLength[] = ['sidereal', 'julian', 'gregorian', 'tropical', 'savana', 'suryaSiddhanta']
/** The fixture writes some lengths as products/quotients of integers ("20*20/120"): evaluated left to right. */
function evalL(expr: string): number {
  const toks = expr.split(/([*/])/)
  let x = Number(toks[0])
  for (let i = 1; i < toks.length; i += 2) {
    const y = Number(toks[i + 1])
    x = toks[i] === '*' ? x * y : x / y
  }
  if (!Number.isFinite(x)) throw new Error(`bad length ${expr}`)
  return x
}

describe('E14-DUR durations in daśā years (display §9.6.1, dashas §1.7)', () => {
  it('E14-DUR-01 Venus MD antardashas: 3y 4m 0d, 1y 0m 0d, 1y 8m 0d, 1y 2m 0d under six year lengths', () => {
    const v = vector('E14-DUR-01')
    expect(v.input['yearLengths']).toEqual(SIX)
    for (const yl of SIX) {
      const got = arr<string>(v.input['yearsL']).map((e) => formatDashaDuration(evalL(e), yearDaysOf(yl, 0)))
      expect(got, yl).toEqual(v.expected['compact'])
    }
  })

  it('E14-DUR-02 Aṣṭottarī Sun MD antardashas: 10m 0d, 5m 10d, 11m 10d (compact and full)', () => {
    const v = vector('E14-DUR-02')
    expect(v.input['yearLengths']).toEqual(SIX)
    for (const yl of SIX) {
      const Y = yearDaysOf(yl, 0)
      const Ls = arr<string>(v.input['yearsL']).map(evalL)
      expect(Ls.map((L) => formatDashaDuration(L, Y)), yl).toEqual(v.expected['compact'])
      expect(Ls.map((L) => formatDashaDuration(L, Y, { form: 'full' })), yl).toEqual(v.expected['full'])
    }
  })

  it('E14-DUR-03 PVR Ex. 50 balance 2.24875 y (savana): 2y 2m 29d, 33 ghaṭī 0 pala', () => {
    const v = vector('E14-DUR-03')
    const r = ymdFromYears(num(v.input['yearsL']), num(v.input['yearDays']))
    expect(formatYmd(r)).toBe(v.expected['compact'])
    expect(Math.abs(r.dayFraction - num(v.expected['dayFraction']))).toBeLessThanOrEqual(1e-6)
    expect(ghatiPalaOfDayFraction(r.dayFraction)).toEqual({ ghati: v.expected['ghati'], pala: v.expected['pala'] })
  })

  it('E14-DUR-04 BPHS-S 46.16: balance 0/1/23/37/55 and expired 6/10/6/22/4 (Santhanam rounds the last unit to 5)', () => {
    const v = vector('E14-DUR-04')
    const Y = num(v.input['yearDays'])
    const rs = arr<number>(v.input['yearsL']).map((L) => ymdFromYears(L, Y))
    expect(rs.map((r) => formatYmd(r))).toEqual(v.expected['compact'])
    expect(rs.map((r) => formatYmd(r, { form: 'full' }))).toEqual(v.expected['full'])
    const gp = rs.map((r) => ghatiPalaOfDayFraction(r.dayFraction))
    expect(gp.map((x) => [x.ghati, x.pala])).toEqual(v.expected['ghatiPala'])
    expect(Math.abs((gp[1]?.pala ?? NaN) - 5)).toBeLessThanOrEqual(1) // the published "…/22/5", within 1 pala
  })

  it('E14-DUR-05 AIFAS Chara AD and PD of an 11-year MD (360-day years): 11m 0d and 27d (+ half a day)', () => {
    const v = vector('E14-DUR-05')
    const Y = num(v.input['yearDays'])
    const rs = arr<string>(v.input['yearsL']).map((e) => ymdFromYears(evalL(e), Y))
    expect(rs.map((r) => formatYmd(r))).toEqual(v.expected['compact'])
    rs.forEach((r, i) => expect(Math.abs(r.dayFraction - (arr<number>(v.expected['dayFraction'])[i] as number))).toBeLessThanOrEqual(1e-6))
  })

  it('E14-DUR-06 sub-day periods in clock units: 6h 34m, 19m 43s, 42m 37s', () => {
    const v = vector('E14-DUR-06')
    const E = arr<number>(v.input['elapsedDays'])
    expect(E.map((e) => formatClockDuration(e))).toEqual(v.expected['text'])
    // The same through the duration formatter: nominal L = E / Y (sidereal) is under one day.
    const Y = yearDaysOf('sidereal', 0)
    expect(E.map((e) => formatDashaDuration(e / Y, Y, { elapsedDays: e }))).toEqual(v.expected['text'])
  })

  it('E14-DUR-07 days input (H2 vectors kept): 4000.5 d → 10y 11m 13d (365.25), 11y 1m 10d (360)', () => {
    const v = vector('E14-DUR-07')
    const got = arr<number>(v.input['yearDays']).map((Y) => formatDurationYmd(num(v.input['days']), Y))
    expect(got).toEqual(v.expected['full'])
  })
})

// ---------------------------------------------------------------------------------------------------
// Calendar differences, age, countdowns, wall time, decimals (display §9.6.0, §9.6.2 – §9.6.4)
// ---------------------------------------------------------------------------------------------------

const civil = (s: string): CivilDate => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) throw new Error(`bad date ${s}`)
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) }
}
const iso = (c: CivilDate): string => `${pad(c.year, 4)}-${pad(c.month)}-${pad(c.day)}`

describe('E14 calendar differences (display §9.6.2)', () => {
  it('E14-CAL-01 java.time Javadoc: 2010-01-15 → 2011-03-18 = 1y 2m 3d', () => {
    const v = vector('E14-CAL-01')
    const d = calDiff(civil(str(v.input['a'])), civil(str(v.input['b'])))
    expect([d.years, d.months, d.days]).toEqual([v.expected['y'], v.expected['m'], v.expected['d']])
    expect(formatCalDiff(d)).toBe(v.expected['compact'])
  })

  it('E14-CAL-02 worked Period.between examples', () => {
    const v = vector('E14-CAL-02')
    const ds = arr<[string, string]>(v.input['pairs']).map(([a, b]) => calDiff(civil(a), civil(b)))
    expect(ds.map((d) => [d.years, d.months, d.days])).toEqual(v.expected['ymd'])
    expect(ds.map((d) => formatCalDiff(d))).toEqual(v.expected['compact'])
  })

  it('E14-CAL-03 plusMonths(2007-03-31, 1) = 2007-04-30; plusYears(2008-02-29, 1) = 2009-02-28', () => {
    const v = vector('E14-CAL-03')
    const [pm, k] = v.input['plusMonths'] as [string, number]
    const [py, n] = v.input['plusYears'] as [string, number]
    expect(iso(plusMonths(civil(pm), k))).toBe(v.expected['plusMonths'])
    expect(iso(plusYears(civil(py), n))).toBe(v.expected['plusYears'])
  })

  it('E14-AGE-01 age of a 29 Feb birth (leapling exception on 28 Feb of a common year only)', () => {
    const v = vector('E14-AGE-01')
    const b = civil(str(v.input['birth']))
    const got = arr<string>(v.input['dates']).map((d) => calendarAge(b, civil(d)))
    expect(got.map((a) => [a.years, a.months, a.days])).toEqual(v.expected['ymd'])
  })
})

describe('E14 countdowns, wall time, decimals (display §9.6.0, §9.6.3, §9.6.4)', () => {
  it('E14-CD-01 countdown and time-left strings, now = 2026-12-07 10:48:00 Asia/Kolkata', () => {
    const v = vector('E14-CD-01')
    const zone: WallZone = { kind: 'iana', zone: (v.input['now'] as { zone: string }).zone }
    // IST has had no DST since 1945: local "YYYY-MM-DD HH:MM[:SS]" → JD at +05:30.
    const jdIst = (s: string): number => {
      const t = s.length === 16 ? `${s}:00` : s
      return jdOfIso(`${t.replace(' ', 'T')}+05:30`)
    }
    const now = jdIst('2026-12-07 10:48:00')
    expect(local(now, zone)).toBe('2026-12-07 10:48:00')
    const targets = arr<string>(v.input['targetsLocal']).map(jdIst)
    const cd = targets.map((t) => formatCountdown(now, t, zone))
    expect(cd.map((c) => c.text)).toEqual(v.expected['text'])
    expect(cd.map((c) => c.exact)).toEqual(v.expected['exact'])
    expect(targets.map((t) => formatLeft(now, t, zone))).toEqual(v.expected['left'])
    const ym = arr<string>(v.input['yearsMonthsTargets']).map((t) => formatCountdown(now, jdIst(t), zone, { yearsMonths: true }).text)
    expect(ym).toEqual(v.expected['yearsMonthsText'])
    const le = v.input['leapEdge'] as { now: string; target: string; yearsMonths: boolean }
    expect(formatCountdown(jdIst(le.now), jdIst(le.target), zone, { yearsMonths: le.yearsMonths }).text).toBe(v.expected['leapEdgeText'])
  })

  it('SCOPE ruling 12: from 24 h on, the civil days are counted on the chart\'s clock (Belfast\'s birthplace clock), not on its IANA zone', () => {
    // Belfast's clock written by hand from zdump -v (this machine, 2026-12-08): Europe/Dublin `DMT gmtoff=-1521` from
    // 1880-08-02T00:25:21Z, `IST gmtoff=2079` from 1916-05-21T02:25:21Z until 1916-10-01T02:25:20Z, then Europe/London;
    // Europe/London `BST gmtoff=3600` until 1916-10-01T01:59:59Z, `GMT gmtoff=0` from 02:00:00Z.
    const BELFAST: WallZone = {
      kind: 'clock',
      segments: [
        { fromUtcMs: null, kind: 'fixed', offsetMinutes: 4 * -5.92541 },
        { fromUtcMs: Date.parse('1880-08-02T00:23:42.099Z'), kind: 'fixed', offsetMinutes: -1521 / 60 },
        { fromUtcMs: Date.parse('1916-05-21T02:25:21Z'), kind: 'fixed', offsetMinutes: 2079 / 60 },
        { fromUtcMs: Date.parse('1916-10-01T02:25:21Z'), kind: 'zone', zone: 'Europe/London' },
      ],
    }
    const LONDON: WallZone = { kind: 'iana', zone: 'Europe/London' }
    // now 1916-09-30T23:10Z, target 1916-10-01T23:20Z: 24 h 10 min apart (S = 87 000 s ≥ 86 400).
    // On the clock: now on IST, 23:10 + 0:34:39 = 23:44:39 on 30 Sep; target on Europe/London's GMT, 23:20 on 1 Oct:
    // c = 1, so `in 1 d` and time left calDiff(30 Sep, 1 Oct) = `1d`.
    // On Europe/London: now on BST, 23:10 + 1:00 = 00:10 on 1 Oct; target 23:20 GMT on 1 Oct: c = 0, so the clock form
    // `in 24h 10m` (S = 87 000 s: 24 h, 10 min) and time left `24h 10m`.
    const now = jdOfIso('1916-09-30T23:10:00Z')
    const target = jdOfIso('1916-10-01T23:20:00Z')
    expect([local(now, BELFAST), local(target, BELFAST)]).toEqual(['1916-09-30 23:44:39', '1916-10-01 23:20:00'])
    expect([local(now, LONDON), local(target, LONDON)]).toEqual(['1916-10-01 00:10:00', '1916-10-01 23:20:00'])
    expect(formatCountdown(now, target, BELFAST)).toEqual({ text: 'in 1 d', exact: '1d 0h 10m 00s from now' })
    expect(formatLeft(now, target, BELFAST)).toBe('1d')
    expect(formatCountdown(now, target, LONDON)).toEqual({ text: 'in 24h 10m', exact: '1d 0h 10m 00s from now' })
    expect(formatLeft(now, target, LONDON)).toBe('24h 10m')
    // the same pair backwards: `1 d ago` on the clock, the clock form `24h 10m ago` on the zone
    expect([formatCountdown(target, now, BELFAST).text, formatCountdown(target, now, LONDON).text]).toEqual(['1 d ago', '24h 10m ago'])
  })

  it('E14-WALL-01 an entered instant reads back as entered (nearest millisecond)', () => {
    const v = vector('E14-WALL-01')
    const cases = v.input['cases'] as { jdUt: number; zone: string }[]
    const got = cases.map((c) => {
      const p = wallPartsAt(c.jdUt, c.zone === 'UTC' ? UTC0 : { kind: 'iana', zone: c.zone })
      return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(Math.trunc(p.second))}`
    })
    expect(got).toEqual(v.expected['wall'])
  })

  it('E14-DAYS-01 decimal days and truncated percentages', () => {
    const v = vector('E14-DAYS-01')
    expect(arr<string>(v.input['days']).map((e) => formatDays(evalL(e)))).toEqual(v.expected['days'])
    expect(arr<[number, number]>(v.input['fractions']).map(([f, k]) => formatPercent(f, k))).toEqual(v.expected['percent'])
  })
})

describe('E14.json coverage', () => {
  it('every vector of the fixture is checked above', () => {
    expect(FIX.package).toBe('E14')
    expect([...CHECKED].sort()).toEqual(FIX.vectors.map((v) => v.id).sort())
    expect(FIX.vectors.length).toBe(39)
  })
})
