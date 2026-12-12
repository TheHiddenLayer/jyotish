/**
 * IR-OV §4 (docs/spec/redesign/IR-OV.md): which reference the seam takes, and §9 item 6 (P-6), the unknown-time claim
 * of §4.2.
 *
 * - The seam (§4.1): a known time gives the Lagna record; an unknown time gives the Candra-lagna record when no
 *   `bodies.<P>.sign` key varies (the nodes included), no record when one does, and an unknown-time chart without its
 *   keys is a contract error.
 * - P-6: over 60 Chennai unknown-time dates the field is present exactly when no `bodies.<P>.sign` key is in
 *   `indeterminate`; where present, the known-time charts at 49 instants of the window (every 30 minutes, the window's
 *   start and, the window being half-open, its end less 1e-9 day) counted from their Moon give the same record, the
 *   occupants of a house compared as sets (their order is the working instant's listing, §2.4).
 * - OV-D-08 (§4.3, §8.2): a graha that leaves its sign and comes back within the day withholds the record although
 *   the window's two ends agree: the sign keys come from the walk over the window, not from its ends. Its crossings
 *   are probed to the second §8.2 prints, its station against the chart's arcs, and its quoted Mercury longitudes
 *   against the fixture's SWE values (§9 item 1).
 * - OV-D-04 (§8.2): Saturn's crossing on the app's IST clock (05:07:39.29) and on a UT1 clock (05:07:39.76).
 */
import { describe, expect, it } from 'vitest'
import type { BhaveshaResult, ChartInput, ChartResult } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { computeChart, DEFAULT_CALC_SETTINGS, type ChartContext } from '@engine/index'
import { bhaveshaFrom, chartBhavesha, chartYogaKeys } from '@engine/bhavesha'
import { utcMsToJd } from '@engine/time/civil'
import { knownChartAt } from '../unknown-time/helpers'
import { bhaveshaOf, FIXTURE, SPEC, stateInput, vectorChartInput } from './helpers'

const SIGN_KEYS = PLANET_IDS.map((p) => `bodies.${p}.sign`)

/** The seam reads `ctx.input` only; the chart is a real computed chart. */
const ctxOf = (input: ChartInput): ChartContext => ({ input }) as ChartContext

/** A record with each house's occupants as a set (sorted), for the §4.2 comparison. */
const asSets = (r: BhaveshaResult): unknown => ({ ...r, houses: r.houses.map((x) => ({ ...x, occupants: [...x.occupants].sort() })) })

describe('the seam: which reference (§4.1)', () => {
  const known = computeChart(stateInput('reference'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
  const unknownInput = stateInput('unknownTime')

  it('a known time gives the Lagna record, whatever the unknown-time keys', () => {
    expect(chartBhavesha(ctxOf(stateInput('reference')), known, undefined)?.reference).toBe('lagna')
    expect(chartBhavesha(ctxOf(stateInput('reference')), known, new Set(SIGN_KEYS))?.reference).toBe('lagna')
    expect(chartBhavesha(ctxOf({ ...stateInput('reference'), timeKnown: true }), known, undefined)?.reference).toBe('lagna')
  })

  it('an unknown time without its varying keys is a contract error', () => {
    expect(() => chartBhavesha(ctxOf(unknownInput), known, undefined)).toThrow(/needs its varying keys/)
  })

  it.each(SIGN_KEYS)('an unknown time with %s varying gives no record', (k) => {
    expect(chartBhavesha(ctxOf(unknownInput), known, new Set(['lagna', k]))).toBeUndefined()
  })

  it('an unknown time with no sign key varying gives the record counted from the Moon', () => {
    const keys = new Set(['lagna', 'bodies.Mo.nakshatra', 'bodies.Mo.pada', 'bodies.Ma.motion', 'panchanga.tithi'])
    const r = chartBhavesha(ctxOf(unknownInput), known, keys)
    expect(r).toEqual(bhaveshaFrom('moon', known.bodies.Mo.sign, known.bodies, chartYogaKeys(known)))
    expect(r?.houses[0]?.sign).toBe(known.bodies.Mo.sign)
  })

  it('chartYogaKeys is the set of the keys of chart.yogas.yogas, empty when the chart has no yogas (§6)', () => {
    const second = computeChart(stateInput('secondChart'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const { yogas: _yogas, ...withoutYogas } = second
    expect([...chartYogaKeys(second)].sort()).toEqual([...new Set(second.yogas?.yogas.map((y) => y.key))].sort())
    expect(chartYogaKeys(second).has('parivartana:Ma-Sa')).toBe(true)
    expect(chartYogaKeys(withoutYogas).size).toBe(0)
  })

  it('a chart without yogas gives exchanges whose yogaKey is null (§3.4)', () => {
    const second = computeChart(stateInput('secondChart'), DEFAULT_CALC_SETTINGS, { sensitivity: false })
    const { yogas: _yogas, ...withoutYogas } = second
    const r = chartBhavesha(ctxOf(stateInput('secondChart')), withoutYogas, undefined)
    expect(r?.exchanges).toEqual([{ a: 9, b: 11, yogaKey: null }])
    expect(bhaveshaOf(second, 'secondChart').exchanges).toEqual([{ a: 9, b: 11, yogaKey: 'parivartana:Ma-Sa' }])
  })
})

describe('P-6: 60 Chennai unknown-time dates, 1987-08-01 to 1987-09-29 (§4.2)', () => {
  const place = stateInput('unknownTime').place
  const dates: ChartInput[] = []
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(1987, 7, 1 + i))
    dates.push({
      name: `Chennai ${d.toISOString().slice(0, 10)}, time unknown`,
      dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: 12, minute: 0, second: 0 },
      place,
      timeMode: 'zone',
      timeKnown: false,
    })
  }
  const charts: [ChartInput, ChartResult][] = dates.map((i) => [i, computeChart(i, DEFAULT_CALC_SETTINGS)])

  it('the field is present exactly when no bodies.<P>.sign key is indeterminate; both states occur', () => {
    let present = 0
    for (const [i, c] of charts) {
      const held = !SIGN_KEYS.some((k) => c.indeterminate?.includes(k))
      expect('bhavesha' in c, i.name).toBe(held)
      if (held) {
        present++
        expect(bhaveshaOf(c, i.name).reference, i.name).toBe('moon')
      }
    }
    expect(present).toBeGreaterThan(0)
    expect(present).toBeLessThan(charts.length)
  })

  it.each(charts.filter(([, c]) => c.bhavesha !== undefined).map(([i, c]) => [i.name, i, c] as const))(
    '%s: every field holds at 49 instants of the window (occupants as sets)',
    (name, i, c) => {
      const w = c.unknownTime?.window
      if (w === undefined) throw new Error(`${name}: no window`)
      const want = asSets(bhaveshaOf(c, name))
      for (let j = 0; j <= 48; j++) {
        const t = j === 48 ? w.end - 1e-9 : w.start + (j * (w.end - w.start)) / 48
        const k = knownChartAt(i, DEFAULT_CALC_SETTINGS, t)
        expect(asSets(bhaveshaFrom('moon', k.bodies.Mo.sign, k.bodies, chartYogaKeys(k))), `${name} t_${j}`).toEqual(want)
      }
    },
  )
})

describe('OV-D-08: a sign left and re-entered within the day (§4.3, §8.2)', () => {
  const v = FIXTURE.vectors.find((x) => x.id === 'OV-D-08')
  if (v === undefined) throw new Error('IR-OV.json has no OV-D-08')
  const input = vectorChartInput(v)
  const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
  const w = chart.unknownTime?.window
  if (w === undefined) throw new Error('OV-D-08: no window')
  /** The window starts at 1913-12-02 00:00 UT (GMT read as UT, §8.2), so an instant of that day is its UT reading. */
  const ut = (h: number, m: number, s: number): number => w.start + (h * 3600 + m * 60 + s) / 86_400
  const at = (t: number): ChartResult['bodies'] => knownChartAt(input, DEFAULT_CALC_SETTINGS, t).bodies

  it('the window is 1913-12-02 00:00 to 24:00 UT, and Mercury is in Scorpio at both ends', () => {
    expect([w.start, w.end]).toEqual([2420103.5, 2420104.5])
    expect(at(w.start).Me.sign).toBe(7)
    expect(at(w.end - 1e-9).Me.sign).toBe(7)
  })

  it('Mercury enters Libra at 14:03:12 UT and re-enters Scorpio at 18:49:06 UT; Venus enters Scorpio at 12:11:15 UT (to the second)', () => {
    // each crossing lies within the second §8.2 prints (truncated): the sign before it at hh:mm:ss, after it at ss + 1
    expect([at(ut(14, 3, 12)).Me.sign, at(ut(14, 3, 13)).Me.sign]).toEqual([7, 6])
    expect(at(ut(16, 26, 0)).Me.sign).toBe(6)
    expect([at(ut(18, 49, 6)).Me.sign, at(ut(18, 49, 7)).Me.sign]).toEqual([6, 7])
    expect([at(ut(12, 11, 15)).Ve.sign, at(ut(12, 11, 16)).Ve.sign]).toEqual([6, 7])
  })

  it("Mercury's one station of the day is within 1 s of 16:26:00 UT (the chart's unknownTime.arcs)", () => {
    const stations = chart.unknownTime?.arcs.Me.stations ?? []
    expect(stations).toHaveLength(1)
    expect(Math.abs((stations[0] ?? 0) - ut(16, 26, 0)) * 86_400).toBeLessThan(1)
  })

  it("the engine's Mercury at each quoted instant is the fixture's SWE longitude within 5e-7° (§8.2 quotedLongitudes)", () => {
    const quoted = v.quotedLongitudes ?? []
    expect(quoted.map((q) => q.body)).toEqual(['Me', 'Me', 'Me'])
    expect(quoted.map((q) => q.jdUt).slice(0, 2)).toEqual([w.start, w.end])
    for (const q of quoted) expect(Math.abs(at(q.jdUt)[q.body].lon - q.lon), q.at).toBeLessThan(5e-7)
    const station = chart.unknownTime?.arcs.Me.stations[0] ?? 0
    expect(Math.abs((quoted[2]?.jdUt ?? 0) - station) * 86_400).toBeLessThan(0.01)
  })

  it("lists Mercury's sign key and has no record", () => {
    expect(chart.indeterminate).toContain('bodies.Me.sign')
    expect(chart.indeterminate).not.toContain('bodies.Mo.sign')
    expect('bhavesha' in chart).toBe(false)
  })
})

describe('OV-D-04: a retrograde re-entry, on the IST clock (§8.2)', () => {
  const v = FIXTURE.vectors.find((x) => x.id === 'OV-D-04')
  if (v === undefined) throw new Error('IR-OV.json has no OV-D-04')
  const input = vectorChartInput(v)
  const conv = DEFAULT_CALC_SETTINGS.core.time.jdConversion
  /** 1980-03-15 hh:mm:ss IST (UTC+05:30) on the app's clock, as a JD UT1. */
  const ist = (h: number, m: number, s: number): number => utcMsToJd(Date.UTC(1980, 2, 15, h, m, 0) - 330 * 60_000 + s * 1000, conv).jdUt
  const saturn = (t: number): number => knownChartAt(input, DEFAULT_CALC_SETTINGS, t).bodies.Sa.sign

  it('Saturn passes from Virgo into Leo between 05:07:39.28 and 05:07:39.30 IST (SWE 05:07:39.29 IST)', () => {
    expect([saturn(ist(5, 7, 39.28)), saturn(ist(5, 7, 39.3))]).toEqual([5, 4])
    // §8.2 and the fixture give the IST reading as IST and the UT1 reading as a UT1 clock's
    for (const text of [SPEC.replace(/\s+/g, ' '), v.working ?? '']) {
      expect(text).toContain('05:07:39 IST (SWE: 05:07:39.29 IST')
      expect(text).toContain('05:07:39.76 on a UT1 clock')
    }
  })

  it('on a UT1 clock the same instant reads 05:07:39.76: the JD read as if it were UTC (UT1 − UTC +0.467 s)', () => {
    const t = ist(5, 7, 39.29)
    const ut1Reading = ((t - 2440587.5) * 86_400_000 - Date.UTC(1980, 2, 14, 18, 30)) / 1000
    expect(ut1Reading - (5 * 3600 + 7 * 60 + 39.29)).toBeCloseTo(0.467, 3)
  })
})
