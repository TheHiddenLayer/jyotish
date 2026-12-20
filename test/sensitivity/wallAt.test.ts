/**
 * IR-BT BT5 (docs/spec/redesign/IR-BT.md §4, §10.3, §11 item 2): the birthplace clock's reading at offsets from the
 * birth.
 * - BT5-T-01 … T-04 exactly (test/fixtures/external/IR-BT.json: the US 2024 fall-back hour, the end of New York mean
 *   time in 1883 under both LMT policies, Dublin 1916 under both readings of the repeated hour and the spring gap).
 * - The same function as the chart's labels: at every change, `prevMs` and `nextMs` of the reference chart and of
 *   E12-X-C01 … C04, `wallAt` equals the chart's `wallMs` / `prevWallMs` / `nextWallMs`.
 * - `fixedOffset` and `lmt` read `birthWallMs + k`; an iṣṭakāla's reading at 0 is its `birthWallMs`, the IK-8 echo's
 *   second, and its readings do not depend on `input.dateTime`; order and duplicates kept; an unknown time and an
 *   aborted signal refused.
 * - §4.3's leap-second row, both signs of k: k counts UT1-elapsed ms, so across the second inserted at 2016-12-31
 *   23:59:60 UTC the reading is 1 s more than the UTC clock showed for k > 0 and 1 s less for k < 0 (a stated limitation
 *   of AC §1.4.7's definition), and equal to it where no leap second lies between the birth and the reading.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, LocalDateTime, SensitivityFact } from '@shared/types'
import { computeChart } from '@engine/index'
import { wallAt } from '@engine/sensitivityWindow'
import { TimeError } from '@engine/time'
import { utcMsOfJdUt } from '@engine/time/civil'
import { TransitError } from '@engine/transits'
import { initEphe, sensitivityOf, settingsOf } from './helpers'
import { irbtIds, irbtVector, isoWall } from './irbt'

beforeAll(initEphe)

const tested = new Set<string>()
const DEFAULTS = settingsOf({})
const REF: ChartInput = {
  name: 'reference',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}

describe('BT5-T-01 … T-04 (IR-BT §10.3)', () => {
  for (const id of irbtIds('BT5-')) {
    it(`${id}: every reading exactly`, () => {
      const v = irbtVector(id, tested)
      const cases = v['cases'] as { input: ChartInput; settings: Record<string, unknown>; ms: number[]; wall: string[] }[]
      expect(cases.length).toBeGreaterThan(0)
      for (const c of cases) {
        const r = wallAt({ input: c.input, settings: settingsOf(c.settings), ms: c.ms })
        expect(r.wallMs.map(isoWall), `${JSON.stringify(c.settings)} ${c.input.timeMode}`).toEqual(c.wall)
      }
    })
  }
})

/** Every labelled instant of a chart's sensitivity result: the facts' edges and every listed change. */
function labelled(chart: ChartResult): { ms: number; wall: number | null; what: string }[] {
  const out: { ms: number; wall: number | null; what: string }[] = []
  const name = (f: SensitivityFact): string => `${f.fact}${f.varga === null ? '' : ` ${f.varga}`}`
  for (const f of sensitivityOf(chart).facts) {
    if (f.prevMs !== null) out.push({ ms: f.prevMs, wall: f.prevWallMs, what: `${name(f)} prevMs` })
    if (f.nextMs !== null) out.push({ ms: f.nextMs, wall: f.nextWallMs, what: `${name(f)} nextMs` })
    for (const c of f.changes ?? []) out.push({ ms: c.atMs, wall: c.wallMs, what: `${name(f)} change` })
  }
  for (const cell of sensitivityOf(chart).vargaCells ?? []) for (const c of cell.changes) out.push({ ms: c.atMs, wall: c.wallMs, what: `${cell.varga} ${cell.body} cell` })
  return out
}

describe('§4.2: the chart\'s own labels', () => {
  const E12 = JSON.parse(readFileSync(resolve('test/fixtures/external/E12.json'), 'utf8')) as { vectors: { id: string; input: ChartInput }[] }
  const e12 = (id: string): ChartInput => {
    const v = E12.vectors.find((x) => x.id === id)
    if (v === undefined) throw new Error(`E12.json has no vector ${id}`)
    return { ...v.input, name: id }
  }
  // the reading at 0 minus birthWallMs: 0, except for a recorded time in the 2024-03-10 spring gap (E12-X-C03, C04):
  // 02:30 read as EST is 07:30Z, which the clocks showed as 03:30 EDT; read as EDT it is 06:30Z, shown as 01:30 EST
  const H = 3_600_000
  const inputs: [string, ChartInput, number][] = [
    ['reference', REF, 0],
    ['E12-X-C01', e12('E12-X-C01'), 0],
    ['E12-X-C02', e12('E12-X-C02'), 0],
    ['E12-X-C03', e12('E12-X-C03'), H],
    ['E12-X-C04', e12('E12-X-C04'), -H],
  ]
  for (const [id, input, atBirth] of inputs) {
    it(`${id}: wallAt at every edge and change equals the chart's reading`, () => {
      const settings = settingsOf({ 'core.birthTimeUncertaintySec': 21600 })
      const chart = computeChart(input, settings, { sensitivity: true })
      const points = labelled(chart)
      expect(points.length).toBeGreaterThan(0)
      const r = wallAt({ input, settings, ms: points.map((p) => p.ms) })
      expect(r.wallMs.length).toBe(points.length)
      points.forEach((p, i) => expect(r.wallMs[i], `${p.what} at ${p.ms}`).toBe(p.wall))
      expect(wallAt({ input, settings, ms: [0] }).wallMs).toEqual([(sensitivityOf(chart).birthWallMs as number) + atBirth])
    })
  }
})

describe('§4.2: one clock, the iṣṭakāla echo, order and duplicates', () => {
  it('fixedOffset and lmt read birthWallMs + k', () => {
    const ms = [-7_200_000, -1, 0, 1, 3_599_999, 7_200_000]
    const base = Date.UTC(1987, 7, 23, 4, 52, 0)
    const fixed = wallAt({ input: { ...REF, timeMode: 'fixedOffset', fixedOffsetMinutes: 330 }, settings: DEFAULTS, ms })
    expect(fixed.wallMs).toEqual(ms.map((k) => base + k))
    const lmt = wallAt({ input: { ...REF, timeMode: 'lmt' }, settings: DEFAULTS, ms })
    expect(lmt.wallMs).toEqual(ms.map((k) => base + k))
  })

  it('an iṣṭakāla reads the chart\'s birthWallMs at 0, whose second is the IK-8 echo\'s', () => {
    const input: ChartInput = {
      name: 'E4c-C2',
      dateTime: { year: 2011, month: 12, day: 29, hour: 12, minute: 0, second: 0 },
      place: { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' },
      timeMode: 'ishtakala',
      ishtakala: { vedicDayDate: { year: 2011, month: 12, day: 29 }, ghati: 50, vighati: 0 },
    }
    const chart = computeChart(input, DEFAULTS, { sensitivity: true })
    const echo = chart.input.dateTime
    const [w0] = wallAt({ input, settings: DEFAULTS, ms: [0] }).wallMs
    expect(w0).toBe(sensitivityOf(chart).birthWallMs)
    expect(Math.floor((w0 as number) / 1000) * 1000).toBe(Date.UTC(echo.year, echo.month - 1, echo.day, echo.hour, echo.minute, echo.second))
    expect(chart.time.ishtakala?.wall).toEqual(echo)
  })

  it('an iṣṭakāla\'s readings come from its resolved instant: they do not depend on input.dateTime', () => {
    const input: ChartInput = {
      name: 'E4c-C2',
      dateTime: { year: 2011, month: 12, day: 29, hour: 12, minute: 0, second: 0 },
      place: { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' },
      timeMode: 'ishtakala',
      ishtakala: { vedicDayDate: { year: 2011, month: 12, day: 29 }, ghati: 50, vighati: 0 },
    }
    const ms = [-7_200_000, -1, 0, 1, 3_600_000, 7_200_000]
    const own = wallAt({ input, settings: DEFAULTS, ms })
    const other = wallAt({ input: { ...input, dateTime: { year: 1990, month: 6, day: 15, hour: 3, minute: 7, second: 41 } }, settings: DEFAULTS, ms })
    expect(other.wallMs).toEqual(own.wallMs)
    // and they are the chart's own labels: the reading at 0 is the chart's birthWallMs
    expect(own.wallMs[2]).toBe(sensitivityOf(computeChart(input, DEFAULTS, { sensitivity: true })).birthWallMs)
  })

  it('order and duplicates kept', () => {
    const ms = [600_000, -600_000, 0, 600_000, 0]
    const r = wallAt({ input: REF, settings: DEFAULTS, ms })
    const one = (k: number): number | undefined => wallAt({ input: REF, settings: DEFAULTS, ms: [k] }).wallMs[0]
    expect(r.wallMs).toEqual(ms.map(one))
    expect(r.wallMs[0]).toBe(r.wallMs[3])
    expect(r.wallMs[2]).toBe(r.wallMs[4])
  })
})

describe('§4.3: a leap second inserted between the birth and the reading (a stated limitation)', () => {
  /** A `fixedOffset` 0 birth at Greenwich, and the UTC clock at its grid instant k. */
  const leapCase = (dateTime: LocalDateTime): { input: ChartInput; clock: (k: number) => number } => {
    const input: ChartInput = {
      name: 'leap second',
      dateTime,
      place: { name: 'Greenwich', lat: 51.4769, lon: -0.0005, elevation: 46, tz: 'Europe/London' },
      timeMode: 'fixedOffset',
      fixedOffsetMinutes: 0,
    }
    const { jdUt } = computeChart(input, DEFAULTS).time
    // the inverse of the clock path (swe_utc_to_jd, leap seconds included)
    return { input, clock: (k) => utcMsOfJdUt(jdUt + k / 86_400_000, 'utcToJd') }
  }
  /** The label of a reading: its second (astro-core §1.4.7, truncated). */
  const labelOf = (ms: number): number => Math.floor(ms / 1000) * 1000

  it('k > 0 from 2016-12-31 23:30:00: across 23:59:60 UTC the reading is 1 s more than the UTC clock showed; before it, equal', () => {
    const { input, clock } = leapCase({ year: 2016, month: 12, day: 31, hour: 23, minute: 30, second: 0 })
    const [before, across] = wallAt({ input, settings: DEFAULTS, ms: [1_200_000, 3_600_000] }).wallMs as [number, number]
    expect(before).toBe(Date.UTC(2016, 11, 31, 23, 50, 0))
    expect(Math.abs(before - clock(1_200_000))).toBeLessThan(1)
    expect(across).toBe(Date.UTC(2017, 0, 1, 0, 30, 0))
    expect(Math.abs(across - clock(3_600_000) - 1000)).toBeLessThan(1)
  })

  it('k < 0 from 2017-01-01 00:30:00: across 23:59:60 UTC the reading is 1 s less than the UTC clock showed; after it, equal', () => {
    const { input, clock } = leapCase({ year: 2017, month: 1, day: 1, hour: 0, minute: 30, second: 0 })
    const [after, across] = wallAt({ input, settings: DEFAULTS, ms: [-1_200_000, -3_599_500] }).wallMs as [number, number]
    expect(after).toBe(Date.UTC(2017, 0, 1, 0, 10, 0))
    expect(Math.abs(after - clock(-1_200_000))).toBeLessThan(1)
    // the reading 23:30:00.500 where the clock showed 23:30:01.49996 (SWE, §4.3): the labels 23:30:00 and 23:30:01
    expect(across).toBe(Date.UTC(2016, 11, 31, 23, 30, 0) + 500)
    expect(Math.abs(clock(-3_599_500) - across - 1000)).toBeLessThan(1)
    expect(labelOf(across)).toBe(Date.UTC(2016, 11, 31, 23, 30, 0))
    expect(labelOf(clock(-3_599_500))).toBe(Date.UTC(2016, 11, 31, 23, 30, 1))
  })
})

describe('§4.1 refusals and cancellation', () => {
  it('an unknown birth time is INVALID_INPUT', () => {
    const run = (): unknown => wallAt({ input: { ...REF, timeKnown: false }, settings: DEFAULTS, ms: [0] })
    expect(run).toThrow(TimeError)
    expect(run).toThrow('wallAt: the birth time is unknown')
  })
  // a wall time in the spring gap without a choice: its time resolution fails
  const GAP: ChartInput = { ...REF, place: { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }, dateTime: { year: 2024, month: 3, day: 10, hour: 2, minute: 30, second: 0 } }
  const thrown = (run: () => unknown): unknown => {
    try {
      run()
    } catch (e) {
      return e
    }
    return undefined
  }
  it('an aborted signal throws CANCELLED before the time is resolved (§4.1 item 3)', () => {
    const aborted = { signal: { aborted: true } }
    for (const input of [REF, GAP]) {
      const e = thrown(() => wallAt({ input, settings: DEFAULTS, ms: [0] }, aborted))
      expect(e, input.place.name).toBeInstanceOf(TransitError)
      expect((e as TransitError).code, input.place.name).toBe('CANCELLED')
      expect((e as TransitError).message, input.place.name).toBe('The wall-clock reading was cancelled')
    }
  })
  it('a time resolution error is raised unchanged (a wall time in the spring gap without a choice)', () => {
    const chartError = thrown(() => computeChart(GAP, DEFAULTS))
    expect(chartError).toBeInstanceOf(Error)
    expect(() => wallAt({ input: GAP, settings: DEFAULTS, ms: [0] })).toThrow((chartError as Error).message)
  })
})

it('every BT5 vector of IR-BT.json was asserted', () => {
  expect([...tested].sort()).toEqual(irbtIds('BT5-').sort())
})
