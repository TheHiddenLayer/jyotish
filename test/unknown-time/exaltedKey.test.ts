/**
 * The D1 exaltation key `dignity.<P>.exalted` (docs/spec/redesign/IR-BT.md §6.3, §10.5, §11 item 9; unknown-time
 * UT-7.2 and UT-13 T13; SCOPE C98): listed iff P's D1 label `dignity.dignity[P]` is `exalted` for part of the window.
 * - EX-D-01 and EX-D-02 (test/fixtures/external/IR-BT.json, derived with SWE): every key of the family exactly, under
 *   both `exaltationScope` values; the day's change at its IST clock reading, to the second, and the known-time
 *   charts one second either side of it; the working chart's label.
 * - The dual computation: the key against `dignityOf` read directly at P's longitude at 5-min steps over `[U0, U1)`
 *   and at `U1 − 1 ms`, on days chosen for each branch and on seeded random unknown-time charts. It reads neither the
 *   arcs nor the cells of src/engine/unknownTime.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { dignityOf } from '@engine/dignity'
import { siderealPosition } from '@engine/ephemeris'
import { signIndex } from '@engine/math'
import { utcMsOfJdUt } from '@engine/time/civil'
import { initEphe, settingsOf } from '../sensitivity/helpers'
import { irbtIds, irbtVector } from '../sensitivity/irbt'
import { knownChartAt, randomCases, S } from './helpers'

beforeAll(initEphe)

const tested = new Set<string>()
const MS_PER_DAY = 86_400_000
const STEP_MS = 5 * 60_000
const KEY = /^dignity\.\w\w\.exalted$/
const CHENNAI = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
const unknownAt = (y: number, m: number, d: number): ChartInput => ({
  name: 'EX',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  timeKnown: false,
})

/** The chart's `dignity.<P>.exalted` keys, sorted. */
const exaltedKeys = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => KEY.test(k)).sort()

interface Variant {
  settings: Record<string, unknown>
  exaltedKeys: string[]
}
interface Change {
  body: PlanetId
  lonDeg: number
  from: string
  to: string
  istClock: string
}

describe('EX-D-01 and EX-D-02 (IR-BT §10.5)', () => {
  for (const id of ['EX-D-01', 'EX-D-02']) {
    it(`${id}: the family's keys under both scopes, the listed and unlisted keys, the working label`, () => {
      const v = irbtVector(id, tested)
      for (const variant of v['variants'] as Variant[]) {
        const chart = computeChart(v.input as ChartInput, settingsOf({ ...v.settings, ...variant.settings }))
        expect(exaltedKeys(chart), JSON.stringify(variant.settings)).toEqual(variant.exaltedKeys)
      }
      const chart = computeChart(v.input as ChartInput, settingsOf(v.settings ?? {}))
      const ind = v['indeterminate'] as { listed?: string[]; notListed?: string[] }
      for (const k of ind.listed ?? []) expect(chart.indeterminate, k).toContain(k)
      for (const k of ind.notListed ?? []) expect(chart.indeterminate, k).not.toContain(k)
      for (const [P, label] of Object.entries(v['workingLabels'] as Record<string, string>)) expect(chart.dignity.dignity[P as PlanetId], P).toBe(label)
    })

    it(`${id}: the day's label change at its IST clock reading (UTC + 5:30), truncated to the second, and the known-time charts either side`, () => {
      const v = irbtVector(id, tested)
      const ch = v['change'] as Change
      const input = v.input as ChartInput
      const settings = settingsOf(v.settings ?? {})
      const ut = computeChart(input, settings).unknownTime
      if (ut === undefined) throw new Error(`${id}: no unknownTime`)
      const { lat, lon, elevation } = input.place
      const below = (jd: number): boolean => siderealPosition(jd, ch.body, settings, { lat, lon, elevation: elevation ?? 0 }).lon < ch.lonDeg
      let a = ut.window.start
      let b = ut.window.end
      expect([below(a), below(b)], id).toEqual([true, false])
      for (let i = 0; i < 60; i++) {
        const m = (a + b) / 2
        if (below(m)) a = m
        else b = m
      }
      const ist = utcMsOfJdUt(b, 'utcToJd') + 330 * 60_000
      expect(new Date(Math.floor(ist / 1000) * 1000).toISOString().slice(0, 19), id).toBe(ch.istClock)
      expect(knownChartAt(input, settings, b - 1 / 86_400).dignity.dignity[ch.body], `${id} 1 s before`).toBe(ch.from)
      expect(knownChartAt(input, settings, b + 1 / 86_400).dignity.dignity[ch.body], `${id} 1 s after`).toBe(ch.to)
    })
  }
})

/**
 * The grahas whose D1 label, read directly, is `exalted` at some probe instants and not at others: `dignityOf` at P's
 * longitude, with every graha's D1 sign at the same instant, at 5-min steps from U0 and at U1 − 1 ms.
 */
function direct(chart: ChartResult): string[] {
  const settings: CalcSettings = chart.settings
  const ut = chart.unknownTime
  if (ut === undefined) throw new Error('no unknownTime')
  const { start: U0, end: U1 } = ut.window
  const geo = { lat: chart.input.place.lat, lon: chart.input.place.lon, elevation: chart.input.place.elevation ?? 0 }
  const endMs = Math.round((U1 - U0) * MS_PER_DAY)
  const probes: number[] = []
  for (let k = 0; k < endMs - 1; k += STEP_MS) probes.push(k)
  probes.push(endMs - 1)
  const seen = new Map<PlanetId, Set<boolean>>(PLANET_IDS.map((P) => [P, new Set()]))
  for (const ms of probes) {
    const jd = U0 + ms / MS_PER_DAY
    const lons = Object.fromEntries(PLANET_IDS.map((P) => [P, siderealPosition(jd, P, settings, geo).lon])) as Record<PlanetId, number>
    const signs = Object.fromEntries(PLANET_IDS.map((P) => [P, signIndex(lons[P])])) as Record<PlanetId, number>
    for (const P of PLANET_IDS) seen.get(P)?.add(dignityOf(P, lons[P], signs, settings) === 'exalted')
  }
  return PLANET_IDS.filter((P) => seen.get(P)?.size === 2)
    .map((P) => `dignity.${P}.exalted`)
    .sort()
}

describe('the dual computation (IR-BT §11 item 9)', () => {
  // the days chosen for each branch, and the key each must list (the test is not empty)
  const nodes = (scheme: string): [string, ChartInput, CalcSettings, string[]] => [
    `2002-02-16 the mean Rāhu enters Ta and Ketu Sc, nodeScheme ${scheme}`,
    unknownAt(2002, 2, 16),
    settingsOf({ 'jaimini.dignity.nodeScheme': scheme }),
    scheme === 'none' ? [] : ['dignity.Ke.exalted', 'dignity.Ra.exalted'],
  ]
  const days: [string, ChartInput, CalcSettings, string[]][] = [
    ['1987-03-05 the Moon enters Ta', unknownAt(1987, 3, 5), S(), ['dignity.Mo.exalted']],
    ['1987-03-06 the Moon passes Ta 3°', unknownAt(1987, 3, 6), S(), ['dignity.Mo.exalted']],
    ['1987-09-13 Mercury passes Vi 15°', unknownAt(1987, 9, 13), S(), ['dignity.Me.exalted']],
    ['1987-09-13 Mercury passes Vi 15°, wholeSign', unknownAt(1987, 9, 13), settingsOf({ 'jaimini.dignity.exaltationScope': 'wholeSign' }), []],
    ['1987-09-16 Mercury passes Vi 20°', unknownAt(1987, 9, 16), S(), []],
    ['1987-04-14 the Sun enters Ar', unknownAt(1987, 4, 14), S(), ['dignity.Su.exalted']],
    ['1987-05-15 the Sun leaves Ar', unknownAt(1987, 5, 15), S(), ['dignity.Su.exalted']],
    nodes('bphs47'),
    nodes('bphs47AltOwn'),
    nodes('pvr'),
    nodes('none'),
  ]
  it.each(days)('%s', (_name, input, settings, must) => {
    const chart = computeChart(input, settings)
    const want = direct(chart)
    for (const k of must) expect(want, k).toContain(k)
    expect(exaltedKeys(chart)).toEqual(want)
  })

  const s = S()
  it.each(randomCases(12, 7741, s).map((c, i) => [i, c.input] as const))('random case %i', (_i, input) => {
    let chart: ChartResult
    try {
      chart = computeChart(input, s)
    } catch (e) {
      // UT-3 and UT-4.1 refusals (a skipped date; a window left before its noon)
      if (e instanceof Error && /(clocks skipped it|no working moment for an unknown birth time)$/.test(e.message)) return
      throw e
    }
    expect(exaltedKeys(chart)).toEqual(direct(chart))
  })
})

it('every EX vector of IR-BT.json was asserted', () => {
  expect([...tested].sort()).toEqual(irbtIds('EX-').sort())
})
