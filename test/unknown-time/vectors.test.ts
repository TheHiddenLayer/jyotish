/**
 * Every external vector of test/fixtures/external/E15.json (docs/spec/unknown-time.md UT-13 T1, T5, T8, T9 and §14).
 * Expected values come from the fixture only (Drik Panchang, TZDB, JPL Horizons, published conventions); the engine
 * is compared with them within the fixture's tolerances.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, ChartWarning, DashaSeedCandidate, JdUt, SunriseDefinition } from '@shared/types'
import { CALC_SETTINGS_SCHEMA, DEFAULT_CALC_SETTINGS } from '@shared/settings'
import { SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import { computeChart, resolveChartTime } from '@engine/index'
import { siderealPosition } from '@engine/ephemeris'
import { transitionAfter } from '@engine/math'
import { calendarSettings, chartGeoSettings, elementsInWindow } from '@engine/panchanga'
import { TimeError, utcMsToJd } from '@engine/time/civil'
import { formatUtcOffset, TIME_UNKNOWN_SOURCE, unknownDay, unknownTimeAlternatives } from '@engine/unknownTime'
import { DAY_MS, FIXTURE, type FixturePlace, type FixtureVector, knownChartAt, msDiff, msOf, S, unknownInput, vector } from './helpers'

interface IsoSpan {
  value: number
  name?: string
  start: string
  end: string
}
interface ExpectedCandidate {
  seedLord: string
  years: number
  nakshatras: number[]
  md1EndEarliest?: string
  md1EndLatest?: string
}
interface Interpolated {
  value: string
  toleranceDays: number
  settings?: Parameters<typeof S>[0]
}

const charts = new Map<string, ChartResult>()
/** computeChart for a vector's input (memoised: the slow part is the UT-7 window facts). */
function chartOf(input: ChartInput, settings: CalcSettings): ChartResult {
  const key = JSON.stringify([input, settings])
  let c = charts.get(key)
  if (c === undefined) {
    c = computeChart(input, settings)
    charts.set(key, c)
  }
  return c
}

function unknownOf(c: ChartResult): NonNullable<ChartResult['unknownTime']> {
  const u = c.unknownTime
  if (u === undefined) throw new Error('unknown-time chart without unknownTime')
  return u
}

function timeUnknown(ws: readonly ChartWarning[]): ChartWarning {
  const list = ws.filter((w) => w.code === 'TIME_UNKNOWN')
  expect(list).toHaveLength(1)
  return list[0] as ChartWarning
}

const place = (v: FixtureVector): FixturePlace => {
  if (v.input.place === undefined) throw new Error(`${v.id}: no place`)
  return v.input.place
}
const dateOf = (v: FixtureVector): string => {
  if (v.input.date === undefined) throw new Error(`${v.id}: no date`)
  return v.input.date
}

/** UT-3 window against the fixture (TZDB clock arithmetic: 1 ms). */
function checkWindow(c: ChartResult, w: { start: string; end: string; windowSeconds: number }, s: CalcSettings): void {
  const u = unknownOf(c)
  expect(msDiff(u.window.start, w.start, s)).toBeLessThanOrEqual(1)
  expect(msDiff(u.window.end, w.end, s)).toBeLessThanOrEqual(1)
  expect(timeUnknown(c.warnings).data?.['windowSeconds']).toBe(w.windowSeconds)
}

/** UT-5 list: values exactly, interior boundaries within `tolDays`, and an exact tiling of [U0, U1). */
function checkSpans(got: readonly { value: number; start: JdUt; end: JdUt }[], want: readonly IsoSpan[], c: ChartResult, tolDays: number): void {
  const u = unknownOf(c)
  const s = c.settings
  expect(got.map((x) => x.value)).toEqual(want.map((x) => x.value))
  expect(got[0]?.start).toBe(u.window.start)
  expect(got[got.length - 1]?.end).toBe(u.window.end)
  for (let i = 0; i + 1 < got.length; i++) expect(got[i]?.end).toBe(got[i + 1]?.start)
  for (let i = 0; i < got.length; i++) {
    const g = got[i] as { start: JdUt; end: JdUt }
    const w = want[i] as IsoSpan
    expect(msDiff(g.start, w.start, s)).toBeLessThanOrEqual(tolDays * DAY_MS)
    expect(msDiff(g.end, w.end, s)).toBeLessThanOrEqual(tolDays * DAY_MS)
  }
}

/** UT-6 candidates of one system against the fixture. */
function checkCandidates(got: readonly DashaSeedCandidate[], want: readonly ExpectedCandidate[], s: CalcSettings, tolDays: number): void {
  expect(got.map((x) => x.seedLord)).toEqual(want.map((x) => x.seedLord))
  expect(got.map((x) => x.years)).toEqual(want.map((x) => x.years))
  expect(got.map((x) => x.nakshatras)).toEqual(want.map((x) => x.nakshatras))
  for (let i = 0; i < want.length; i++) {
    const g = got[i] as DashaSeedCandidate
    const w = want[i] as ExpectedCandidate
    for (const f of ['md1EndEarliest', 'md1EndLatest'] as const) {
      const iso = w[f]
      if (iso === undefined) continue
      const jd = g[f]
      expect(jd, `${g.system} ${g.seedLord} ${f}`).not.toBeNull()
      expect(msDiff(jd as JdUt, iso, s), `${g.system} ${g.seedLord} ${f}`).toBeLessThanOrEqual(tolDays * DAY_MS)
    }
  }
}

/** "system.Lord.field[variant]" keys of dashaCandidatesInterpolated. */
function checkInterpolated(v: FixtureVector, input: ChartInput): void {
  const table = v.expected['dashaCandidatesInterpolated'] as Record<string, Interpolated> | undefined
  if (table === undefined) return
  for (const [key, want] of Object.entries(table)) {
    const m = /^(\w+)\.(\w+)\.(md1EndEarliest|md1EndLatest)(?:\[\w+\])?$/.exec(key)
    if (m === null) throw new Error(`unreadable key ${key}`)
    const [, system, lord, field] = m as unknown as [string, string, string, 'md1EndEarliest' | 'md1EndLatest']
    const s = S(want.settings ?? v.input.settings)
    const alt = unknownTimeAlternatives(input, s)
    const cand = alt.dashaCandidates.find((d) => d.system === system && d.seedLord === lord)
    expect(cand, key).toBeDefined()
    const jd = cand?.[field] ?? null
    expect(jd, key).not.toBeNull()
    expect(Math.abs(msOf(jd as JdUt, s) - Date.parse(want.value)) / DAY_MS, key).toBeLessThanOrEqual(want.toleranceDays)
  }
}

function checkKeys(c: ChartResult, includes: readonly string[] | undefined, excludes: readonly string[] | undefined, label: string): void {
  const keys = new Set(c.indeterminate ?? [])
  for (const k of includes ?? []) expect(keys.has(k), `${label}: ${k} flagged`).toBe(true)
  for (const k of excludes ?? []) expect(keys.has(k), `${label}: ${k} not flagged`).toBe(false)
}

/** E15.json schema `expected.dayChange`: a day fact value, or `{not: v}`. */
type DayValue = number | string | null | { not: number | string | null }
interface DayChange {
  utc: string
  before: { vara?: DayValue; dayNight?: DayValue }
  after: { vara?: DayValue; dayNight?: DayValue }
}

/**
 * UT-7.1(c) at a published instant: the birth pañcāṅga's vāra and day/night of known-time charts just before and just
 * after `utc` (± the tolerance and 1 s), against the fixture.
 */
function checkDayChange(input: ChartInput, s: CalcSettings, dc: DayChange, tolSeconds: number): void {
  const at = (sign: -1 | 1): ChartResult => {
    const ms = Date.parse(dc.utc) + sign * (tolSeconds + 1) * 1000
    return knownChartAt(input, s, utcMsToJd(ms, s.core.time.jdConversion).jdUt)
  }
  const check = (c: ChartResult, want: DayChange['before'], side: string): void => {
    const got: Record<string, unknown> = { vara: c.panchanga.vara?.index ?? null, dayNight: c.panchanga.dayNight }
    for (const [k, w] of Object.entries(want)) {
      if (w !== null && typeof w === 'object') expect(got[k], `${side} ${dc.utc}: ${k}`).not.toBe(w.not)
      else expect(got[k], `${side} ${dc.utc}: ${k}`).toBe(w)
    }
  }
  check(at(-1), dc.before, 'before')
  check(at(1), dc.after, 'after')
}

function checkElementCounts(c: ChartResult, counts: Record<string, number> | undefined): void {
  if (counts === undefined) return
  const u = unknownOf(c)
  const G = chartGeoSettings(c.settings)
  const C = calendarSettings(c.settings)
  for (const [el, n] of Object.entries(counts)) {
    const s = el === 'yoga' ? C : G
    expect(elementsInWindow(el as 'tithi' | 'karana' | 'yoga', u.window.start, u.window.end, s), el).toHaveLength(n)
    expect((c.indeterminate ?? []).includes(`panchanga.${el}`), `panchanga.${el} flagged iff ${n} > 1`).toBe(n > 1)
  }
}

/** The pipeline vectors V01–V05 (and V06's Moon lists): everything their `expected` lists. */
function pipelineVector(id: string): void {
  const v = vector(id)
  const s = S(v.input.settings)
  const input = unknownInput(place(v), dateOf(v), id)
  const e = v.expected
  const tol = v.tolerance?.instantDays ?? (e['instantToleranceDays'] as number)

  describe(`${id} (${v.rules.join(', ')})`, () => {
    const c = chartOf(input, s)
    const u = unknownOf(c)

    it('window [U0, U1) (UT-3)', () => checkWindow(c, e['window'] as never, s))

    if (e['working'] !== undefined) {
      it('working moment (UT-4)', () => {
        const w = e['working'] as { anchorUsed: string; noonResolution?: string; utc: string; offset?: string }
        expect(u.anchorUsed).toBe(w.anchorUsed)
        if (w.noonResolution !== undefined) expect(u.noonResolution).toBe(w.noonResolution)
        expect(msDiff(u.workingJdUt, w.utc, s)).toBeLessThanOrEqual(1)
        expect(c.time.jdUt).toBe(u.workingJdUt)
        if (w.offset !== undefined) expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(w.offset)
      })
    }

    it('Moon nakshatras and signs over the day (UT-5)', () => {
      checkSpans(u.moonNakshatras, e['moonNakshatras'] as IsoSpan[], c, tol)
      checkSpans(u.moonSigns, e['moonSigns'] as IsoSpan[], c, tol)
    })

    it('dasha seed candidates and first-MD bounds (UT-6)', () => {
      const want = e['dashaCandidates'] as Record<string, ExpectedCandidate[]>
      expect(u.dashaCandidates.map((d) => d.system)).toEqual(
        (['vimshottari', 'yogini', 'ashtottari'] as const).flatMap((sys) => (want[sys] ?? []).map(() => sys)),
      )
      for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
        checkCandidates(
          u.dashaCandidates.filter((d) => d.system === sys),
          want[sys] ?? [],
          s,
          tol,
        )
      }
      // the candidates of a system tile the window (one per Moon-nakshatra segment; Ashtottari merges a lord's)
      for (const sys of ['vimshottari', 'yogini', 'ashtottari'] as const) {
        const list = u.dashaCandidates.filter((d) => d.system === sys)
        expect(list[0]?.utWindow.start).toBe(u.window.start)
        expect(list[list.length - 1]?.utWindow.end).toBe(u.window.end)
        for (let i = 0; i + 1 < list.length; i++) expect(list[i]?.utWindow.end).toBe(list[i + 1]?.utWindow.start)
      }
      expect(u.unavailable).toEqual(e['unavailable'] ?? [{ system: 'chara', reason: 'lagnaSeed' }])
    })

    if (e['dashaCandidatesInterpolated'] !== undefined) {
      it('first-MD bounds at the window ends (interpolated Moon, UT-6.3)', () => checkInterpolated(v, input))
    }

    if (e['indeterminateIncludes'] !== undefined || e['indeterminateExcludes'] !== undefined) {
      it('indeterminate keys (UT-7, T5)', () => {
        checkKeys(c, e['indeterminateIncludes'] as string[] | undefined, e['indeterminateExcludes'] as string[] | undefined, id)
        checkElementCounts(c, e['elementCounts'] as Record<string, number> | undefined)
      })
    }

    if (e['warningMessage'] !== undefined) {
      it('TIME_UNKNOWN message (UT-9, T8)', () => {
        const w = timeUnknown(c.warnings)
        expect(w.message).toBe(e['warningMessage'])
        expect(w.severity).toBe(e['warningSeverity'] ?? 'warning')
      })
    }
  })
}

// ---------------------------------------------------------------------------------------------------
// T1 ORC-DS8 and the other New Delhi pipeline vectors
// ---------------------------------------------------------------------------------------------------

for (const id of ['E15-V01', 'E15-V02', 'E15-V03', 'E15-V04', 'E15-V05', 'E15-V06']) pipelineVector(id)

describe('E15-V01 (ORC-DS8, T1) specifics', () => {
  const v = vector('E15-V01')
  const s = S()
  const input = unknownInput(place(v), dateOf(v), v.id)
  const c = chartOf(input, s)
  const u = unknownOf(c)
  const e = v.expected

  it('3 contiguous Vimshottari candidates [Ra, Ju, Sa] cover the civil day', () => {
    const vim = u.dashaCandidates.filter((d) => d.system === 'vimshottari')
    expect(vim.map((d) => d.seedLord)).toEqual(['Ra', 'Ju', 'Sa'])
    expect(vim[0]?.utWindow.start).toBe(u.window.start)
    expect(vim[0]?.utWindow.end).toBe(vim[1]?.utWindow.start)
    expect(vim[1]?.utWindow.end).toBe(vim[2]?.utWindow.start)
    expect(vim[2]?.utWindow.end).toBe(u.window.end)
  })

  it('the Moon arc over the window matches JPL Horizons (UT-8)', () => {
    const a = u.arcs.Mo
    const want = e['moonArcJplSiderealDeg'] as { value: number; tolerance: number }
    expect(a.stations).toEqual([])
    expect(a.lo).toBe(a.startLon)
    expect(Math.abs(a.hi - a.lo - want.value)).toBeLessThanOrEqual(want.tolerance)
    expect(Math.abs(((a.endLon - a.startLon + 360) % 360) - want.value)).toBeLessThanOrEqual(want.tolerance)
  })

  it('startStar 4 variant (dashas §2.6): lords of the 4th star, the Moon’s own balance', () => {
    const variant = e['variantStartStar4'] as { settings: Parameters<typeof S>[0]; vimshottari: ExpectedCandidate[] }
    const s4 = S(variant.settings)
    const alt = unknownTimeAlternatives(input, s4)
    checkCandidates(
      alt.dashaCandidates.filter((d) => d.system === 'vimshottari'),
      variant.vimshottari,
      s4,
      v.tolerance?.instantDays as number,
    )
  })

  it('TIME_UNKNOWN data (UT-9, T8)', () => {
    const w = timeUnknown(c.warnings)
    expect(w.source).toBe(TIME_UNKNOWN_SOURCE)
    expect(c.time.warnings[0]?.code).toBe('TIME_UNKNOWN')
    expect(w.data).toEqual({
      anchor: 'localNoon',
      anchorUsed: 'localNoon',
      fallback: null,
      noonResolution: 'single',
      civilDate: '2026-12-25',
      workingJdUt: u.workingJdUt,
      windowStartJdUt: u.window.start,
      windowEndJdUt: u.window.end,
      windowSeconds: 86400,
      moonSignCount: 2,
      moonNakshatraCount: 3,
      sunriseJdUt: null,
      clockSunriseJdUt: null,
      clockSunriseKind: null,
    })
  })

  it('the chart is the known-time chart at the working moment, plus the unknown-time fields (UT-4, UT-10.4)', () => {
    expect(c.time.status).toBe('ok')
    expect(c.time.offsetSource).toBe('iana')
    expect(c.unknownTime?.civilDate).toEqual({ year: 2026, month: 12, day: 25 })
    expect(c.sensitivity).toBeNull()
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V05: the sunrise anchor
// ---------------------------------------------------------------------------------------------------

describe('E15-V05 anchors (UT-4, UT-9)', () => {
  const v = vector('E15-V05')
  const anchors = v.expected['anchors'] as Record<
    string,
    {
      settings: Parameters<typeof S>[0]
      anchorUsed: string
      fallback?: null
      workingUtc: string
      workingToleranceSeconds?: number
      moonSign: number
      warningMessagePrefix?: string
      warningMessageSuffix?: string
    }
  >
  for (const [name, a] of Object.entries(anchors)) {
    it(`${name}: working moment, Moon sign and message`, () => {
      const s = S(a.settings)
      const c = chartOf(unknownInput(place(v), dateOf(v), v.id), s)
      const u = unknownOf(c)
      expect(u.anchor).toBe(name)
      expect(u.anchorUsed).toBe(a.anchorUsed)
      if (a.fallback !== undefined) expect(u.fallback).toBe(a.fallback)
      expect(msDiff(u.workingJdUt, a.workingUtc, s)).toBeLessThanOrEqual((a.workingToleranceSeconds ?? 0.001) * 1000)
      expect(c.bodies.Mo.sign).toBe(a.moonSign)
      const w = timeUnknown(c.warnings)
      if (a.warningMessagePrefix !== undefined) expect(w.message.startsWith(a.warningMessagePrefix), w.message).toBe(true)
      if (a.warningMessageSuffix !== undefined) expect(w.message.endsWith(a.warningMessageSuffix), w.message).toBe(true)
      if (name === 'sunrise') {
        expect(u.noonResolution).toBeNull()
        expect(c.time.utcIso).toMatch(/^2026-12-07T01:30:4\d\.\d{3}Z$/)
        expect(c.time.offsetSource).toBe('iana')
      }
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// Arithmetic vectors (TZDB): windows, working moments, messages
// ---------------------------------------------------------------------------------------------------

interface ArithmeticExpect {
  window: { start: string; end: string; windowSeconds: number }
  working: { anchorUsed?: string; utc: string; offset?: string; noonResolution?: string }
  noonResolution?: string
  dayStartKind?: string
  warningMessage?: string
  warningDaySentence?: string
}

function checkArithmetic(label: string, p: FixturePlace, date: string, e: ArithmeticExpect, s: CalcSettings): void {
  it(`${label} ${date}: window, working moment, offset`, () => {
    const c = chartOf(unknownInput(p, date, label), s)
    const u = unknownOf(c)
    checkWindow(c, e.window, s)
    expect(msDiff(u.workingJdUt, e.working.utc, s)).toBeLessThanOrEqual(1)
    if (e.working.anchorUsed !== undefined) expect(u.anchorUsed).toBe(e.working.anchorUsed)
    if (e.working.offset !== undefined) expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(e.working.offset)
    const nr = e.noonResolution ?? e.working.noonResolution
    if (nr !== undefined) expect(u.noonResolution).toBe(nr)
    if (e.dayStartKind !== undefined) expect(unknownDay(unknownInput(p, date, label), s).startKind).toBe(e.dayStartKind)
    const w = timeUnknown(c.warnings)
    if (e.warningMessage !== undefined) expect(w.message).toBe(e.warningMessage)
    if (e.warningDaySentence !== undefined) expect(w.message).toContain(` ${e.warningDaySentence} `)
    if (e.window.windowSeconds === 86400) expect(w.message).not.toContain('lasted')
  })
}

describe('E15-V06 – V09 (UT-2, UT-3, UT-4, UT-9)', () => {
  for (const id of ['E15-V06', 'E15-V07', 'E15-V08', 'E15-V09']) {
    const v = vector(id)
    checkArithmetic(id, place(v), dateOf(v), v.expected as unknown as ArithmeticExpect, S(v.input.settings))
  }
})

describe('E15-V10 St John’s fold: covering windows overlap (UT-2, UT-3)', () => {
  const v = vector('E15-V10')
  const s = S(v.input.settings)
  const dates = v.input.dates as string[]
  for (const d of dates) checkArithmetic('E15-V10', place(v), d, v.expected[d] as ArithmeticExpect, s)
  it('the windows of 1990-10-27 and 1990-10-28 overlap by the repeated hour', () => {
    const [a, b] = dates.map((d) => unknownOf(chartOf(unknownInput(place(v), d, 'E15-V10'), s))) as [
      NonNullable<ChartResult['unknownTime']>,
      NonNullable<ChartResult['unknownTime']>,
    ]
    const o = v.expected['overlap'] as { start: string; end: string }
    expect(msDiff(b.window.start, o.start, s)).toBeLessThanOrEqual(1)
    expect(msDiff(a.window.end, o.end, s)).toBeLessThanOrEqual(1)
    expect(b.window.start).toBeLessThan(a.window.end)
  })
})

describe('E15-V11 St John’s 22 h and 26 h days (UT-3, UT-9)', () => {
  const v = vector('E15-V11')
  for (const d of v.input.dates as string[]) checkArithmetic('E15-V11', place(v), d, v.expected[d] as ArithmeticExpect, S(v.input.settings))
})

describe('E15-V12 Apia 2011-12-30: a skipped date is refused (UT-3, T9)', () => {
  const v = vector('E15-V12')
  const input = unknownInput(place(v), dateOf(v), v.id)
  const e = v.expected as { error: string; message: string }
  it('computeChart and resolveTime refuse it with the UT-3 message', () => {
    for (const f of [() => computeChart(input, S()), () => resolveChartTime(input, S())]) {
      let err: unknown
      try {
        f()
      } catch (x) {
        err = x
      }
      expect(err).toBeInstanceOf(TimeError)
      expect((err as TimeError).code).toBe(e.error)
      expect((err as TimeError).message).toBe(e.message)
    }
  })
})

describe('E15-V13 the day of two noons, 1883-11-18 (UT-2, UT-4, UT-9)', () => {
  const v = vector('E15-V13')
  const places = v.input.places as Record<string, FixturePlace>
  type E13 = ArithmeticExpect & { secondNoonUtc?: string; offsetMinutes?: number; settings?: Parameters<typeof S>[0] }
  for (const [key, e] of Object.entries(v.expected as Record<string, E13>)) {
    const name = key.replace(/\[.*\]$/, '')
    const p = places[name] as FixturePlace
    const s = S(e.settings ?? v.input.settings)
    checkArithmetic(`E15-V13 ${key}`, p, dateOf(v), e, s)
    it(`${key}: firstOfTwo keeps the first noon and records both`, () => {
      const c = chartOf(unknownInput(p, dateOf(v), `E15-V13 ${key}`), s)
      expect(unknownOf(c).noonResolution).toBe('firstOfTwo')
      expect(c.time.status).toBe('ok')
      expect(c.time.candidates).toHaveLength(2)
      expect(c.time.candidates[0]?.jdUt).toBe(c.time.jdUt)
      if (e.secondNoonUtc !== undefined) expect(Math.abs(Date.parse(c.time.candidates[1]?.utcIso as string) - Date.parse(e.secondNoonUtc))).toBeLessThanOrEqual(1)
      if (e.offsetMinutes !== undefined) expect(Math.abs((c.time.offsetMinutes as number) - e.offsetMinutes)).toBeLessThan(1e-9)
      // UT-4.2: a single-solution record (the offset source is never the ambiguity choice) with no ambiguity warning
      expect(c.time.offsetSource).not.toBe('iana-choice')
      expect(c.time.warnings.some((w) => w.code === 'TIME_AMBIGUOUS' || w.code === 'TIME_NONEXISTENT')).toBe(false)
    })
  }
})

describe('E15-V14 Tromsø polar night: the sunrise anchor falls back to noon (UT-4, UT-7, UT-9)', () => {
  const v = vector('E15-V14')
  const e = v.expected as unknown as ArithmeticExpect & {
    anchor: string
    anchorUsed: string
    fallback: string
    indeterminateExcludes: string[]
    alsoForDefinitions: SunriseDefinition[]
  }
  const s = S(v.input.settings)
  checkArithmetic('E15-V14', place(v), dateOf(v), e, s)
  it('anchor, fallback and the day keys', () => {
    const c = chartOf(unknownInput(place(v), dateOf(v), v.id), s)
    const u = unknownOf(c)
    expect(u.anchor).toBe(e.anchor)
    expect(u.anchorUsed).toBe(e.anchorUsed)
    expect(u.fallback).toBe(e.fallback)
    checkKeys(c, undefined, e.indeterminateExcludes, v.id)
  })
  for (const def of e.alsoForDefinitions) {
    it(`same fallback under sunrise definition ${def}`, () => {
      const sd = S({ core: { time: { unknownAnchor: 'sunrise' }, sunrise: { definition: def } } })
      const c = chartOf(unknownInput(place(v), dateOf(v), v.id), sd)
      const u = unknownOf(c)
      expect([u.anchorUsed, u.fallback]).toEqual([e.anchorUsed, e.fallback])
      expect(msDiff(u.workingJdUt, e.working.utc, sd)).toBeLessThanOrEqual(1)
      expect(timeUnknown(c.warnings).message).toBe(
        (e.warningMessage as string).replace(SUNRISE_DEFINITION_LABELS.upperLimbRefracted, SUNRISE_DEFINITION_LABELS[def]),
      )
    })
  }
})

describe('E15-V15 Makara sankranti inside the day (UT-7)', () => {
  const v = vector('E15-V15')
  const e = v.expected as {
    window: { start: string; end: string; windowSeconds: number }
    sankranti: string
    sankrantiDrikMinusEngineMinutes: { min: number; max: number }
    indeterminateIncludes: string[]
    indeterminateExcludes: string[]
    variants: { settings: Parameters<typeof S>[0]; indeterminateIncludes?: string[]; indeterminateExcludes?: string[] }[]
  }
  const input = unknownInput(place(v), dateOf(v), v.id)
  const s = S(v.input.settings)
  it('window and the sankranti instant (DRIK-DP 15:13 IST)', () => {
    const c = chartOf(input, s)
    checkWindow(c, e.window, s)
    const u = unknownOf(c)
    const geo = { lat: input.place.lat, lon: input.place.lon, elevation: input.place.elevation ?? 0, dateLineShift: 0 }
    const t = transitionAfter((x) => siderealPosition(x, 'Su', s, geo).lon, 270, u.window.start, 0.25)
    expect(t).toBeLessThan(u.window.end)
    // panchanga §1.4: Drik's saṃkrānti is later than SE Lahiri by a known band (E15.json sankrantiDrikMinusEngineMinutes)
    const drikMinusEngineMin = (Date.parse(e.sankranti) - msOf(t, s)) / 60_000
    expect(drikMinusEngineMin).toBeGreaterThanOrEqual(e.sankrantiDrikMinusEngineMinutes.min)
    expect(drikMinusEngineMin).toBeLessThanOrEqual(e.sankrantiDrikMinusEngineMinutes.max)
    // UT-8: the Sun's arc crosses 270°
    expect(u.arcs.Su.lo).toBeLessThan(270)
    expect(u.arcs.Su.hi).toBeGreaterThan(270)
  })
  it('flagged and not flagged keys (T5)', () => checkKeys(chartOf(input, s), e.indeterminateIncludes, e.indeterminateExcludes, v.id))
  for (const variant of e.variants) {
    it(`variant ${JSON.stringify(variant.settings)}`, () =>
      checkKeys(chartOf(input, S(variant.settings)), variant.indeterminateIncludes, variant.indeterminateExcludes, `${v.id} ${JSON.stringify(variant.settings)}`))
  }
})

describe('E15-V16 anchor convention (UT-4)', () => {
  const v = vector('E15-V16')
  const e = v.expected as { defaultAnchor: string; anchorsOffered: string[] }
  it('default localNoon; localNoon and sunrise offered', () => {
    expect(DEFAULT_CALC_SETTINGS.core.time.unknownAnchor).toBe(e.defaultAnchor)
    const core = CALC_SETTINGS_SCHEMA.children['core']
    const time = core?.kind === 'group' ? core.children['time'] : undefined
    const leaf = time?.kind === 'group' ? time.children['unknownAnchor'] : undefined
    expect(leaf).toEqual({ kind: 'enum', values: e.anchorsOffered })
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V17 – V19: the sunrise anchor at the polar edges, in the clock frame (astro-core §6.4.1 "two frames")
// ---------------------------------------------------------------------------------------------------

/** A clock reading `HH:MM:SS on YYYY-MM-DD` (or `HH:MM:SS` alone) as UTC-encoded wall ms. */
function readingMs(text: string): number {
  const m = /^(\d{2}):(\d{2}):(\d{2})(?: on (\d{4})-(\d{2})-(\d{2}))?$/.exec(text)
  if (m === null) throw new Error(`unreadable clock reading ${text}`)
  const n = (k: number): number => Number(m[k])
  return m[4] === undefined ? ((n(1) * 60 + n(2)) * 60 + n(3)) * 1000 : Date.UTC(n(4), n(5) - 1, n(6), n(1), n(2), n(3))
}

/**
 * E15.json schema `warningMessagePattern`: the message equals the pattern with each `<r>`, `<s>`, `<T>` replaced by a clock
 * reading, and each reading is within `tolSeconds` (+1 s for the truncated seconds) of the fixture's clock time.
 */
function checkPattern(message: string, pattern: string, clocks: Record<string, string>, tolSeconds: number): void {
  const names: string[] = []
  const re = new RegExp(
    '^' +
      pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<([rsT])>/g, (_, k: string) => {
        names.push(k)
        return k === 'T' ? '(\\d{2}:\\d{2}:\\d{2})' : '(\\d{2}:\\d{2}:\\d{2} on \\d{4}-\\d{2}-\\d{2})'
      }) +
      '$',
  )
  const m = re.exec(message)
  expect(m, message).not.toBeNull()
  names.forEach((k, i) => {
    const got = (m as RegExpExecArray)[i + 1] as string
    const want = clocks[k] as string // ISO wall time "YYYY-MM-DDTHH:MM:SS(.s)"
    const wantMs = k === 'T' ? Date.parse(`1970-01-01T${want.slice(11)}Z`) : Date.parse(`${want}Z`)
    expect(Math.abs(readingMs(got) - wantMs) / 1000, `<${k}> ${got} vs ${want}`).toBeLessThanOrEqual(tolSeconds + 1)
  })
}

interface PolarEdgeExpect {
  anchor: string
  anchorUsed: string
  fallback: string
  noonResolution: string
  working: { utc: string; offset: string }
  window: { start: string; end: string; windowSeconds: number }
  clockSunrise: { utc: string; kind: string; clock: string } | null
  sunrise?: { utc: string; clock: string }
  sunriseJdUt?: null
  warningMessagePattern: string
  indeterminateIncludes?: string[]
  dayChange?: DayChange
}

describe('E15-V17 – V19 the sunrise anchor at the polar edges (UT-4.1, UT-9; astro-core §6.4.1 consumer duty)', () => {
  for (const id of ['E15-V17', 'E15-V18', 'E15-V19']) {
    const v = vector(id)
    const e = v.expected as unknown as PolarEdgeExpect
    const tol = (v.tolerance as { instantSeconds: number }).instantSeconds
    const s = S(v.input.settings)
    it(`${id} ${dateOf(v)}: ${e.fallback}${e.clockSunrise === null ? '' : ` (${e.clockSunrise.kind})`}, noon used, the message names the sunrise`, () => {
      const c = chartOf(unknownInput(place(v), dateOf(v), id), s)
      const u = unknownOf(c)
      checkWindow(c, e.window, s)
      expect([u.anchor, u.anchorUsed, u.fallback, u.noonResolution]).toEqual([e.anchor, e.anchorUsed, e.fallback, e.noonResolution])
      expect(msDiff(u.workingJdUt, e.working.utc, s)).toBeLessThanOrEqual(1)
      expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(e.working.offset)
      const w = timeUnknown(c.warnings)
      const d = w.data as Record<string, unknown>
      if (e.clockSunrise === null) {
        expect([d['clockSunriseJdUt'], d['clockSunriseKind']]).toEqual([null, null])
      } else {
        expect(d['clockSunriseKind']).toBe(e.clockSunrise.kind)
        expect(msDiff(d['clockSunriseJdUt'] as JdUt, e.clockSunrise.utc, s) / 1000).toBeLessThanOrEqual(tol)
      }
      if (e.sunrise === undefined) expect(d['sunriseJdUt']).toBeNull()
      else expect(msDiff(d['sunriseJdUt'] as JdUt, e.sunrise.utc, s) / 1000).toBeLessThanOrEqual(tol)
      checkPattern(w.message, e.warningMessagePattern, { r: e.clockSunrise?.clock ?? '', s: e.sunrise?.clock ?? '' }, tol)
      // the consumer duty: the Sun rises on this clock date, so the message never says it does not
      expect(w.message).not.toContain('there is no sunrise')
      if (e.indeterminateIncludes !== undefined) checkKeys(c, e.indeterminateIncludes, undefined, id)
      if (e.dayChange !== undefined) checkDayChange(unknownInput(place(v), dateOf(v), id), s, e.dayChange, tol)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// E15-V20: Belfast 1870, an LM-10 territory (UT-2 chart clock with the birthplace latitude)
// ---------------------------------------------------------------------------------------------------

describe('E15-V20 Belfast 1870-06-01: window, noon and sunrise records on Belfast mean time (UT-2, UT-4.2, UT-9)', () => {
  const v = vector('E15-V20')
  type Anchor = {
    settings: Parameters<typeof S>[0]
    anchorUsed: string
    fallback: null
    noonResolution: string | null
    working: { utc: string; offset: string; offsetMinutes: number; offsetSource: string; lmtEra: boolean; clock?: string }
    warningMessage?: string
    warningMessagePattern?: string
  }
  const e = v.expected as { window: { start: string; end: string; windowSeconds: number }; anchors: Record<string, Anchor>; recordWarningCodes: string[] }
  const tol = v.tolerance as { windowMs: number; instantSeconds: number; offsetMinutes: number }
  for (const [name, a] of Object.entries(e.anchors)) {
    it(`${name}: ${a.working.offset}, ${a.working.offsetSource}, lmtEra ${String(a.working.lmtEra)}`, () => {
      const s = S(a.settings)
      const c = chartOf(unknownInput(place(v), dateOf(v), v.id), s)
      const u = unknownOf(c)
      checkWindow(c, e.window, s)
      expect([u.anchorUsed, u.fallback, u.noonResolution]).toEqual([a.anchorUsed, a.fallback, a.noonResolution])
      const workTol = a.working.clock === undefined ? tol.windowMs : tol.instantSeconds * 1000
      expect(msDiff(u.workingJdUt, a.working.utc, s)).toBeLessThanOrEqual(workTol)
      expect(c.time.jdUt).toBe(u.workingJdUt)
      expect(Math.abs((c.time.offsetMinutes as number) - a.working.offsetMinutes)).toBeLessThanOrEqual(tol.offsetMinutes)
      expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(a.working.offset)
      expect([c.time.offsetSource, c.time.lmtEra]).toEqual([a.working.offsetSource, a.working.lmtEra])
      expect(c.time.warnings.map((w) => w.code)).toEqual(e.recordWarningCodes)
      const w = timeUnknown(c.warnings)
      if (a.warningMessage !== undefined) expect(w.message).toBe(a.warningMessage)
      if (a.warningMessagePattern !== undefined) checkPattern(w.message, a.warningMessagePattern, { T: a.working.clock as string }, tol.instantSeconds)
    })
  }
  it('the sunrise record and the noon record are on the same clock', () => {
    const noon = chartOf(unknownInput(place(v), dateOf(v), v.id), S(e.anchors['localNoon']?.settings))
    const rise = chartOf(unknownInput(place(v), dateOf(v), v.id), S(e.anchors['sunrise']?.settings))
    expect(rise.time.offsetMinutes).toBe(noon.time.offsetMinutes)
    expect(rise.time.zoneRules).toEqual(noon.time.zoneRules)
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V21: chart.ts, the iṣṭakāla echo (UT-10.1)
// ---------------------------------------------------------------------------------------------------

describe('E15-V21 an iṣṭakāla chart is computed on the echo, not the placeholder dateTime (UT-10.1)', () => {
  const v = vector('E15-V21')
  const i = v.input as unknown as {
    place: FixturePlace
    ishtakala: NonNullable<ChartInput['ishtakala']>
    placeholderDateTime: string
    settings: Parameters<typeof S>[0]
  }
  const e = v.expected as { dateTime: string; vara: { index: number }; civilWeekday: number; differsFromCivil: boolean }
  const tol = (v.tolerance as { seconds: number }).seconds
  const [pd, pt] = i.placeholderDateTime.split('T') as [string, string]
  const [py, pm, pdd] = pd.split('-').map(Number) as [number, number, number]
  const [ph, pmi, ps] = pt.split(':').map(Number) as [number, number, number]
  const input: ChartInput = {
    name: v.id,
    dateTime: { year: py, month: pm, day: pdd, hour: ph, minute: pmi, second: ps },
    place: { name: v.id, ...i.place },
    timeMode: 'ishtakala',
    ishtakala: i.ishtakala,
  }
  it('input.dateTime is the echo (the civil birth date and time), the vāra differs from the civil weekday', () => {
    const c = computeChart(input, S(i.settings))
    const dt = c.input.dateTime
    expect(dt).toEqual(c.time.ishtakala?.wall)
    const got = Date.UTC(dt.year, dt.month - 1, dt.day, dt.hour, dt.minute, dt.second)
    expect(Math.abs(got - Date.parse(`${e.dateTime}Z`)) / 1000).toBeLessThanOrEqual(tol)
    expect(c.panchanga.vara).toMatchObject({ index: e.vara.index, civilWeekday: e.civilWeekday, differsFromCivil: e.differsFromCivil })
    // nothing else of the input changes
    expect({ ...c.input, dateTime: input.dateTime }).toEqual(input)
    expect(input.dateTime).toEqual({ year: py, month: pm, day: pdd, hour: ph, minute: pmi, second: ps }) // the caller's object is not touched
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V22: the day walk at the start of the polar night (UT-7.1(c), fix round 1)
// ---------------------------------------------------------------------------------------------------

describe('E15-V22 Tromsø 2026-11-28: the last Vedic day before the polar night ends inside the window (UT-7.1(c))', () => {
  const v = vector('E15-V22')
  const e = v.expected as unknown as ArithmeticExpect & { indeterminateIncludes: string[]; dayChange: DayChange }
  const s = S(v.input.settings)
  const tol = (v.tolerance as { instantSeconds: number }).instantSeconds
  checkArithmetic('E15-V22', place(v), dateOf(v), e, s)
  it('vāra, sun and day/night are indeterminate, and change at the end of Friday’s Vedic day (TAD)', () => {
    const input = unknownInput(place(v), dateOf(v), v.id)
    checkKeys(chartOf(input, s), e.indeterminateIncludes, undefined, v.id)
    checkDayChange(input, s, e.dayChange, tol)
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V23: a UTC leap second is not a clock change (UT-3, UT-9, fix round 1)
// ---------------------------------------------------------------------------------------------------

describe('E15-V23 New Delhi 2017-01-01: the leap second is in the window, the clock did not change (UT-3, UT-9)', () => {
  const v = vector('E15-V23')
  type Win = { start: string; end: string; windowSeconds: number }
  const e = v.expected as unknown as ArithmeticExpect & {
    jdWindowSeconds: number
    modes: { fixedOffset: { fixedOffsetMinutes: number; window: Win }; lmt: { window: Win; offset: string } }
  }
  const tol = v.tolerance as { windowMs: number; jdWindowSeconds: number }
  const s = S(v.input.settings)
  checkArithmetic('E15-V23', place(v), dateOf(v), e, s)
  it('the JD UT window holds the leap second (UT1), windowSeconds counts the clock (86 400 s)', () => {
    const u = unknownOf(chartOf(unknownInput(place(v), dateOf(v), v.id), s))
    expect(Math.abs((u.window.end - u.window.start) * 86400 - e.jdWindowSeconds)).toBeLessThanOrEqual(tol.jdWindowSeconds)
  })
  for (const mode of ['fixedOffset', 'lmt'] as const) {
    it(`${mode} mode: the same rule`, () => {
      const m = e.modes[mode]
      const input: ChartInput = { ...unknownInput(place(v), dateOf(v), v.id), timeMode: mode }
      if (mode === 'fixedOffset') input.fixedOffsetMinutes = e.modes.fixedOffset.fixedOffsetMinutes
      const c = chartOf(input, s)
      checkWindow(c, m.window, s)
      expect(timeUnknown(c.warnings).message).not.toContain('lasted')
      if (mode === 'lmt') expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(e.modes.lmt.offset)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// E15-V24: a date-line change skipped the date; the seconds of it the birthplace clock keeps have no noon (UT-3, UT-4.1,
// fix rounds 1 and 5)
// ---------------------------------------------------------------------------------------------------

describe('E15-V24 Manila 1844-12-31: skipped under zoneLmt, no noon under birthplaceLongitude; its neighbours are 24 h days (UT-3, UT-4.1)', () => {
  const v = vector('E15-V24')
  const e = v.expected as unknown as {
    errors: { settings: Parameters<typeof S>[0]; place?: FixturePlace; label?: string; code: string; message: string }[]
    neighbours: { settings: Parameters<typeof S>[0] } & Record<string, ArithmeticExpect>
  }
  it('lists the three refusals (Manila under both policies, Davao under the default)', () => {
    expect(e.errors.map((x) => [x.label ?? 'Manila', JSON.stringify(x.settings)])).toEqual([
      ['Manila', '{}'],
      ['Manila', '{"core":{"time":{"lmtPolicy":"zoneLmt"}}}'],
      ['Davao', '{}'],
    ])
  })
  for (const x of e.errors) {
    it(`${x.label ?? 'Manila'} refused under ${JSON.stringify(x.settings)} by computeChart and resolveTime`, () => {
      const input = unknownInput(x.place ?? place(v), dateOf(v), v.id)
      for (const f of [() => computeChart(input, S(x.settings)), () => resolveChartTime(input, S(x.settings))]) {
        let err: unknown
        try {
          f()
        } catch (y) {
          err = y
        }
        expect(err).toBeInstanceOf(TimeError)
        expect([(err as TimeError).code, (err as TimeError).message]).toEqual([x.code, x.message])
      }
    })
  }
  const { settings, ...days } = e.neighbours
  for (const [date, d] of Object.entries(days)) checkArithmetic('E15-V24', place(v), date, d, S(settings))
})

// ---------------------------------------------------------------------------------------------------
// E15-V25, V26: the date-line slivers that give a chart; the UT-9 message after a jump over noon (T8, fix round 3)
// ---------------------------------------------------------------------------------------------------

describe('E15-V25 Manila 1844-12-31 at 118° E: the noon after the date-line jump is not called local noon, and the jump is dated (UT-9)', () => {
  const v = vector('E15-V25')
  type Anchor = {
    settings: Parameters<typeof S>[0]
    anchorUsed: string
    fallback: string | null
    noonResolution: string
    working: { utc: string; offset: string }
    sunrise?: { utc: string; clock: string }
    warningMessage?: string
    warningMessagePattern?: string
  }
  const e = v.expected as unknown as {
    window: { start: string; end: string; windowSeconds: number }
    dayStartKind: string
    anchors: Record<string, Anchor>
    beforeFix: { localNoon: string }
    vara: { index: number; civilWeekday: number; differsFromCivil: boolean }
  }
  const tol = (v.tolerance as { instantSeconds: number }).instantSeconds
  for (const [name, a] of Object.entries(e.anchors)) {
    it(`${name} anchor: ${a.fallback ?? 'no fallback'}, noon ${a.noonResolution} at ${a.working.offset}, the full TIME_UNKNOWN message`, () => {
      const s = S(a.settings)
      const input = unknownInput(place(v), dateOf(v), v.id)
      const c = chartOf(input, s)
      const u = unknownOf(c)
      checkWindow(c, e.window, s)
      expect(unknownDay(input, s).startKind).toBe(e.dayStartKind)
      expect([u.anchorUsed, u.fallback, u.noonResolution]).toEqual([a.anchorUsed, a.fallback, a.noonResolution])
      expect(msDiff(u.workingJdUt, a.working.utc, s)).toBeLessThanOrEqual(1)
      expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(a.working.offset)
      const w = timeUnknown(c.warnings)
      if (a.warningMessage !== undefined) expect(w.message).toBe(a.warningMessage)
      if (a.warningMessagePattern !== undefined) checkPattern(w.message, a.warningMessagePattern, { s: a.sunrise?.clock ?? '' }, tol)
      const d = w.data as Record<string, unknown>
      if (a.sunrise === undefined) expect(d['sunriseJdUt']).toBeNull()
      else expect(msDiff(d['sunriseJdUt'] as JdUt, a.sunrise.utc, s) / 1000).toBeLessThanOrEqual(tol)
      // the round-2 findings: 23:48:08 is not "local noon", and the jump does not read "from 23:48:08 to 23:48:08"
      expect(w.message).not.toContain('local noon')
      expect(w.message).not.toContain('from 23:48:08 to 23:48:08')
      // UT-10.7 (fix round 4): the Vedic day began at the sunrise of 1844-12-30T22:28Z, on the clock before the jump
      expect(c.panchanga.vara).toMatchObject(e.vara)
    })
  }
  it('the message before the fix is not the message now', () => {
    const c = chartOf(unknownInput(place(v), dateOf(v), v.id), S(e.anchors['localNoon']?.settings))
    expect(timeUnknown(c.warnings).message).not.toBe(e.beforeFix.localNoon)
  })
})

describe('E15-V26 Manila 1844-12-31 at Vigan: the one-second step after the date-line jump, in the message (UT-2, UT-9)', () => {
  const v = vector('E15-V26')
  checkArithmetic('E15-V26', place(v), dateOf(v), v.expected as unknown as ArithmeticExpect, S(v.input.settings))
})

// ---------------------------------------------------------------------------------------------------
// E15-V27: the sunrise of a repeated date's first occurrence (UT-4.1 c, UT-9 sentence 2, UT-10.7; fix round 4)
// ---------------------------------------------------------------------------------------------------

describe('E15-V27 Apia 1892-07-04, sunrise anchor: the first occurrence’s sunrise, under both LMT policies (UT-4.1, UT-9)', () => {
  const v = vector('E15-V27')
  type Policy = {
    settings: Parameters<typeof S>[0]
    window: { start: string; end: string; windowSeconds: number }
    noonResolution: string
    anchorUsed: string
    fallback: string | null
    working: { utc: string; clock: string; offset: string }
    warningMessagePattern: string
  }
  const e = v.expected as unknown as {
    policies: Record<string, Policy>
    secondOccurrenceSunrise: string
    vara: { index: number; civilWeekday: number; differsFromCivil: boolean }
  }
  const tol = (v.tolerance as { instantSeconds: number }).instantSeconds
  for (const [policy, a] of Object.entries(e.policies)) {
    it(`${policy}: the sunrise of the first 1892-07-04, the message says the date occurred twice, vāra Monday`, () => {
      const s = S(a.settings)
      expect(s.core.time.lmtPolicy).toBe(policy)
      const input = unknownInput(place(v), dateOf(v), v.id)
      const c = chartOf(input, s)
      const u = unknownOf(c)
      checkWindow(c, a.window, s)
      expect(unknownDay(input, s).noon.kind).toBe(a.noonResolution)
      expect([u.anchorUsed, u.fallback]).toEqual([a.anchorUsed, a.fallback])
      expect(msDiff(u.workingJdUt, a.working.utc, s) / 1000).toBeLessThanOrEqual(tol)
      // the second occurrence's sunrise is a day later: the engine did not take it
      expect(Math.abs(msDiff(u.workingJdUt, e.secondOccurrenceSunrise, s) / 3600000 - 24)).toBeLessThanOrEqual(0.01)
      expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(a.working.offset)
      checkPattern(timeUnknown(c.warnings).message, a.warningMessagePattern, { T: a.working.clock }, tol)
      expect(c.panchanga.vara).toMatchObject(e.vara)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// E15-V28: a two-second date ("lasted 2 s"), and a date read for no whole second (UT-2, UT-3, UT-9; fix round 4)
// ---------------------------------------------------------------------------------------------------

describe('E15-V28 Guam 1844-12-31: two seconds of the date at 144.74° E, none at Hagåtña (UT-3, UT-9)', () => {
  const v = vector('E15-V28')
  const e = v.expected as unknown as ArithmeticExpect & {
    hagatna: { place: FixturePlace; error: { code: string; message: string } }
  }
  checkArithmetic('E15-V28', place(v), dateOf(v), e, S(v.input.settings))
  it('Hagåtña: the birthplace clock reads the date for 0.27 s and no whole second of it, refused with the UT-3 message', () => {
    const input = unknownInput(e.hagatna.place, dateOf(v), v.id)
    for (const f of [() => computeChart(input, S(v.input.settings)), () => resolveChartTime(input, S(v.input.settings))]) {
      let err: unknown
      try {
        f()
      } catch (x) {
        err = x
      }
      expect(err).toBeInstanceOf(TimeError)
      expect([(err as TimeError).code, (err as TimeError).message]).toEqual([e.hagatna.error.code, e.hagatna.error.message])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V29: Strasbourg on Armistice day, an LM-10 territory's legal clock ending within the window (UT-4.2, fix of
// 2026-12-08: the sunrise record carries IK-8's note for its own instant)
// ---------------------------------------------------------------------------------------------------

describe('E15-V29 Strasbourg 1918-11-11: sunrise on German legal time, noon on France\'s, each record with its own notes (UT-2, UT-4.2, UT-9)', () => {
  const v = vector('E15-V29')
  type Note = { severity: string; source: string; messagePattern: string; zoneWall: string; data: Record<string, unknown> }
  type Anchor = {
    settings: Parameters<typeof S>[0]
    anchorUsed: string
    fallback: null
    noonResolution: string | null
    working: { utc: string; offset: string; offsetMinutes: number; offsetSource: string; lmtEra: boolean; clock?: string }
    warningMessage?: string
    warningMessagePattern?: string
    recordWarningCodes: string[]
    territoryNote?: Note
  }
  const e = v.expected as { window: { start: string; end: string; windowSeconds: number }; anchors: Record<string, Anchor> }
  const tol = v.tolerance as { windowMs: number; instantSeconds: number; offsetMinutes: number }
  for (const [name, a] of Object.entries(e.anchors)) {
    it(`${name}: ${a.working.offset}, ${a.working.offsetSource}; record notes ${a.recordWarningCodes.join(', ')}`, () => {
      const s = S(a.settings)
      const input = unknownInput(place(v), dateOf(v), v.id)
      const c = chartOf(input, s)
      const u = unknownOf(c)
      checkWindow(c, e.window, s)
      expect([u.anchorUsed, u.fallback, u.noonResolution]).toEqual([a.anchorUsed, a.fallback, a.noonResolution])
      const workTol = a.working.clock === undefined ? tol.windowMs : tol.instantSeconds * 1000
      expect(msDiff(u.workingJdUt, a.working.utc, s)).toBeLessThanOrEqual(workTol)
      expect(Math.abs((c.time.offsetMinutes as number) - a.working.offsetMinutes)).toBeLessThanOrEqual(tol.offsetMinutes)
      expect(formatUtcOffset(c.time.offsetMinutes as number)).toBe(a.working.offset)
      expect([c.time.offsetSource, c.time.lmtEra]).toEqual([a.working.offsetSource, a.working.lmtEra])
      const w = timeUnknown(c.warnings)
      if (a.warningMessage !== undefined) expect(w.message).toBe(a.warningMessage)
      if (a.warningMessagePattern !== undefined) checkPattern(w.message, a.warningMessagePattern, { T: a.working.clock as string }, tol.instantSeconds)
      // the same record from the resolveTime channel (D35)
      for (const rec of [c.time, resolveChartTime(input, s)]) {
        expect(rec.warnings.map((x) => x.code)).toEqual(a.recordWarningCodes)
        const n = rec.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')
        if (a.territoryNote === undefined) {
          expect(n).toBeUndefined()
          continue
        }
        expect([n?.severity, n?.source]).toEqual([a.territoryNote.severity, a.territoryNote.source])
        checkPattern(n?.message as string, a.territoryNote.messagePattern, { s: a.territoryNote.zoneWall }, tol.instantSeconds)
        const { zoneWall, ...data } = n?.data ?? {}
        expect(data).toEqual(a.territoryNote.data)
        expect(Math.abs(Date.parse(`${String(zoneWall)}Z`) - Date.parse(`${a.territoryNote.zoneWall}Z`)) / 1000).toBeLessThanOrEqual(tol.instantSeconds + 1)
      }
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// E15-V30 – V34: the days at a per-birthplace `From` (astro-core §4.4 LM-10, ruling R8): UT-9 measures windowSeconds
// from and to the gap's change instant (changed 2026-12-08), so the eve is 24 h, not 24 h 0 min 1 s
// ---------------------------------------------------------------------------------------------------

describe('E15-V30 – V34 the eve and the first day of a territory\'s legal time: windowSeconds measured to the jump (UT-2, UT-3, UT-9)', () => {
  for (const id of ['E15-V30', 'E15-V31', 'E15-V32', 'E15-V33', 'E15-V34']) {
    const v = vector(id)
    const e = v.expected as unknown as ArithmeticExpect & { beforeFix: { windowSeconds: number; warningDaySentence: string } }
    checkArithmetic(id, place(v), dateOf(v), e, S(v.input.settings))
    it(`${id}: the old length (measured to the first whole-second reading after the jump) is gone from the message`, () => {
      const w = timeUnknown(chartOf(unknownInput(place(v), dateOf(v), id), S(v.input.settings)).warnings)
      expect(w.data?.['windowSeconds']).not.toBe(e.beforeFix.windowSeconds)
      expect(w.message).not.toContain(e.beforeFix.warningDaySentence)
    })
  }
})

// ---------------------------------------------------------------------------------------------------
// E15-V35: a window that starts in the zone's LMT era while its noon does not (Buffalo, 1883-11-18). The chart carries
// the birthplace clock (astro-core §4.4 LM-10 "Display of other dates", "Which charts"), so the window start is shown
// on Buffalo's mean time, the chart's own clock model, not on the zone's LMT line
// ---------------------------------------------------------------------------------------------------

describe('E15-V35 Buffalo 1883-11-18: the window starts on the birthplace\'s mean time, the noon on EST (UT-2, UT-3, UT-4, UT-9)', () => {
  const v = vector('E15-V35')
  const s = S(v.input.settings)
  checkArithmetic('E15-V35', place(v), dateOf(v), v.expected as unknown as ArithmeticExpect, s)
  it('E15-V35: the chart carries the birthplace clock, and the window start reads 00:00:00 on it', () => {
    const want = v.expected['birthplaceClock'] as {
      segments: { fromUtc: string | null; kind: 'zone' | 'fixed'; offsetMinutes?: number; zone?: string }[]
      windowStartReading: string
      zoneReadingAtWindowStart: string
    }
    const input = unknownInput(place(v), dateOf(v), 'E15-V35')
    const segments = want.segments.map((x) =>
      x.kind === 'fixed'
        ? { fromUtcMs: x.fromUtc === null ? null : Date.parse(x.fromUtc), kind: 'fixed', offsetMinutes: x.offsetMinutes }
        : { fromUtcMs: x.fromUtc === null ? null : Date.parse(x.fromUtc), kind: 'zone', zone: x.zone },
    )
    expect(resolveChartTime(input, s).birthplaceClock).toEqual(segments)
    const c = chartOf(input, s)
    expect(c.time.birthplaceClock).toEqual(segments)
    const start = msOf(unknownOf(c).window.start, s)
    const first = segments[0] as { offsetMinutes: number }
    const reading = (offsetMinutes: number): string => new Date(Math.round(start + offsetMinutes * 60_000)).toISOString().slice(11, 19)
    expect(reading(first.offsetMinutes)).toBe(want.windowStartReading)
    expect(reading(-17762 / 60)).toBe(want.zoneReadingAtWindowStart) // New York's LMT line (zdump gmtoff=-17762)
  })
})

// ---------------------------------------------------------------------------------------------------
// E15-V36: the same Buffalo day under calendarYear. The UT-6 candidates count their calendar years on the clock the
// chart carries (UT-6.3, SCOPE rulings 11 and 13), on every path: `unknownTimeAlternatives` takes the record
// `resolveChartTime` returns (birthplace clock included), so its candidates are the chart's. Before 2026-12-08 the
// alternatives read the IANA zone, whose LMT line puts each anniversary of U0 1 168.809 s later (05:19:28.809Z)
// ---------------------------------------------------------------------------------------------------

describe('E15-V36 Buffalo 1883-11-18 under calendarYear: the daśā candidates on the birthplace clock, the same on every path (UT-6.3, UT-10.1)', () => {
  const v = vector('E15-V36')
  const s = S(v.input.settings)
  const input = unknownInput(place(v), dateOf(v), 'E15-V36')
  const e = v.expected as unknown as {
    window: { start: string; end: string; windowSeconds: number }
    birthplaceClock: { segments: { fromUtc: string | null; kind: 'zone' | 'fixed'; offsetMinutes?: number; zone?: string }[] }
    moonAtU0: { lonDeg: number; nakshatra: number }
    anniversaryUtcTime: string
    zoneLmtLineAnniversaryUtcTime: string
    calendarZoneShiftMs: number
    md1EndLatest: Record<string, { years: number; n: number; value: string; toleranceDays: number }>
    beforeFix: { md1EndLatest: Record<string, string> }
  }
  const tol = v.tolerance as { windowMs: number; anniversaryMs: number; moonLonDeg: number }
  const segments = e.birthplaceClock.segments.map((x) =>
    x.kind === 'fixed'
      ? { fromUtcMs: x.fromUtc === null ? null : Date.parse(x.fromUtc), kind: 'fixed', offsetMinutes: x.offsetMinutes }
      : { fromUtcMs: x.fromUtc === null ? null : Date.parse(x.fromUtc), kind: 'zone', zone: x.zone },
  )
  /** "HH:MM:SS.mmm" of the fixture as ms into the UTC day. */
  const dayMs = (hms: string): number => Date.parse(`1970-01-01T${hms}Z`)
  /** Anniversary n ≥ 1 of U0 (dashas §1.2.2 `A(n)`) on 18 November of 1883 + n at the fixture's UTC time of day. */
  const anniversary = (n: number, hms: string): number => Date.UTC(1883 + n, 10, 18) + dayMs(hms)
  const candidate = (list: readonly DashaSeedCandidate[], key: string): DashaSeedCandidate => {
    const [system, lord] = key.split('.') as [string, string]
    const c = list.find((x) => x.system === system && x.seedLord === lord)
    if (c === undefined) throw new Error(`no ${key} candidate`)
    return c
  }

  it('E15-V36: unknownTimeAlternatives carries the record resolveChartTime returns, birthplace clock included', () => {
    const alt = unknownTimeAlternatives(input, s)
    const r = resolveChartTime(input, s)
    expect(alt.time.birthplaceClock).toEqual(segments)
    expect(alt.time.birthplaceClock).toEqual(r.birthplaceClock)
    expect(alt.time).toEqual(r)
    expect(msDiff(alt.day.U0, e.window.start, s)).toBeLessThanOrEqual(tol.windowMs)
    expect(msDiff(alt.day.U1, e.window.end, s)).toBeLessThanOrEqual(tol.windowMs)
  })

  it('E15-V36: the alternatives give the chart\'s daśā candidates (the chart\'s calendar zone, UT-6.3)', () => {
    const alt = unknownTimeAlternatives(input, s)
    const u = unknownOf(chartOf(input, s))
    expect(chartOf(input, s).time.birthplaceClock).toEqual(segments)
    // UT-6.4: the chart's candidates also carry `indeterminate` and `arcs` (the facts over each span), which need the
    // chart; every other field is the alternatives'
    expect(alt.dashaCandidates).toEqual(u.dashaCandidates.map(({ indeterminate: _k, arcs: _a, ...rest }) => rest))
    expect(u.dashaCandidates.every((c) => c.indeterminate !== undefined && c.arcs !== undefined)).toBe(true)
    expect(alt.dashaCandidates.every((c) => c.indeterminate === undefined && c.arcs === undefined)).toBe(true)
    expect(alt.unavailable).toEqual(u.unavailable)
    expect(alt.moonNakshatras).toEqual(u.moonNakshatras)
  })

  it('E15-V36: Jupiter\'s and Piṅgalā\'s latest first-MD ends are the fixture\'s instants (Swiss Ephemeris Moon, hand calendar arithmetic), not the zone LMT line\'s', () => {
    const alt = unknownTimeAlternatives(input, s)
    for (const [key, want] of Object.entries(e.md1EndLatest)) {
      const got = candidate(alt.dashaCandidates, key)
      expect(got.years, key).toBe(want.years)
      expect(got.md1EndLatest, key).not.toBeNull()
      const ms = msOf(got.md1EndLatest as JdUt, s)
      expect(Math.abs(ms - Date.parse(want.value)) / DAY_MS, key).toBeLessThanOrEqual(want.toleranceDays)
      const before = Date.parse(e.beforeFix.md1EndLatest[key] as string)
      expect(before - Date.parse(want.value), key).toBe(e.calendarZoneShiftMs) // the two clocks' anniversaries
      expect(Math.abs(ms - before) / DAY_MS, key).toBeGreaterThan(want.toleranceDays)
    }
  })

  it('E15-V36: with the engine\'s Moon at U0, each latest end is A(n) + f (A(n+1) − A(n)) between two 05:00:00Z anniversaries (dashas §1.2.2 by hand, 1 ms)', () => {
    const alt = unknownTimeAlternatives(input, s)
    const geo = { lat: input.place.lat, lon: input.place.lon, elevation: input.place.elevation ?? 0, dateLineShift: 0 }
    const lam = siderealPosition(alt.day.U0, 'Mo', s, geo).lon
    expect(Math.abs(lam - e.moonAtU0.lonDeg)).toBeLessThanOrEqual(tol.moonLonDeg)
    const span = 40 / 3
    expect(Math.floor(lam / span)).toBe(e.moonAtU0.nakshatra)
    const elapsed = (lam - e.moonAtU0.nakshatra * span) / span
    for (const [key, want] of Object.entries(e.md1EndLatest)) {
      const y = want.years * (1 - elapsed)
      const n = Math.floor(y)
      expect(n, key).toBe(want.n)
      const f = y - n
      const on = (hms: string): number => anniversary(n, hms) + f * (anniversary(n + 1, hms) - anniversary(n, hms))
      const ms = msOf(candidate(alt.dashaCandidates, key).md1EndLatest as JdUt, s)
      expect(Math.abs(ms - on(e.anniversaryUtcTime)), key).toBeLessThanOrEqual(tol.anniversaryMs)
      // the zone's LMT line (the alternatives' calendar zone before the fix) is the fixture's shift later
      expect(on(e.zoneLmtLineAnniversaryUtcTime) - on(e.anniversaryUtcTime), key).toBeCloseTo(e.calendarZoneShiftMs, 6)
      expect(Math.abs(ms - on(e.zoneLmtLineAnniversaryUtcTime)), key).toBeGreaterThan(e.calendarZoneShiftMs - tol.anniversaryMs)
    }
  })
})

describe('every vector is exercised', () => {
  it('E15.json holds exactly V01 … V36, each with a test above', () => {
    expect(FIXTURE.vectors.map((x) => x.id)).toEqual(Array.from({ length: 36 }, (_, i) => `E15-V${String(i + 1).padStart(2, '0')}`))
  })
})
