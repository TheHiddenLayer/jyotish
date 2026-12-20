/**
 * IR-OV §4 (docs/spec/redesign/IR-OV.md): which reference the seam takes, and §9 item 6 (P-5), the unknown-time claim
 * of §4.2.
 *
 * - The seam (§4.1): a known time gives the Lagna record; an unknown time gives the Candra-lagna record when no
 *   `bodies.<P>.sign` key varies (the nodes included), no record when one does, and an unknown-time chart without its
 *   keys is a contract error.
 * - P-5: over 60 Chennai unknown-time dates the field is present exactly when no `bodies.<P>.sign` key is in
 *   `indeterminate`; where present, the known-time charts at 49 instants of the window (every 30 minutes, the window's
 *   start and, the window being half-open, its end less 1e-9 day) counted from their Moon give the same record, the
 *   occupants of a house compared as sets (their order is the working instant's listing, §2.4).
 * - OV-D-08 (§4.3, §8.2): a graha that leaves its sign and comes back within the day withholds the record although
 *   the window's two ends agree: the sign keys come from the walk over the window, not from its ends. Its crossings
 *   are probed to the second §8.2 prints, its station against the chart's arcs, and its quoted Mercury longitudes
 *   against the fixture's SWE values (§9 item 1).
 * - The clock readings of §8.2 (§9 item 1): each crossing of OV-D-02, -03 and -04, bisected on the engine and read
 *   on the clock the text names (the app's, or a UT1 clock: the JD UT1 read as if it were UTC), truncated to the
 *   second and to the millisecond, is the figure §8.2 and the fixture print. OV-D-08's crossings are in the second
 *   printed, and SWE's millisecond figures for them are the engine's plus 0.004 s to 0.006 s (the two ΔT, the app's
 *   printed at the working instant and at the window's two ends); its station is printed to the second only, SWE's
 *   and the engine's speed being too noisy there to fix a millisecond, and at the station the engine's speed runs
 *   below the derivative of the longitude, which turns about 40 ms earlier, in the same second.
 */
import { describe, expect, it } from 'vitest'
import type { BhaveshaResult, BodyPosition, ChartInput, ChartResult } from '@shared/types'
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

describe('P-5: 60 Chennai unknown-time dates, 1987-08-01 to 1987-09-29 (§4.2)', () => {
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

  it('the window is 1913-12-02 00:00 to 24:00 UT; Mercury is in Scorpio at both ends, retrograde at 00:00 UT and direct at 24:00 UT', () => {
    expect([w.start, w.end]).toEqual([2420103.5, 2420104.5])
    expect([at(w.start).Me.sign, at(w.end - 1e-9).Me.sign]).toEqual([7, 7])
    expect([at(w.start).Me.speedLon < 0, at(w.end).Me.speedLon > 0]).toEqual([true, true])
    for (const text of texts('OV-D-08')) expect(text).toContain('Mercury, retrograde at 00:00 UT and direct after its station, is in Scorpio at both ends')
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

  it("the engine's Mercury at each quoted instant is the fixture's SWE longitude within 5e-7°; the station's instant is in 16:26:00 UT, within 1 s of the chart's (§8.2 quotedLongitudes)", () => {
    const quoted = v.quotedLongitudes ?? []
    expect(quoted.map((q) => q.body)).toEqual(['Me', 'Me', 'Me'])
    expect(quoted.map((q) => q.jdUt).slice(0, 2)).toEqual([w.start, w.end])
    for (const q of quoted) expect(Math.abs(at(q.jdUt)[q.body].lon - q.lon), q.at).toBeLessThan(5e-7)
    const quotedStation = quoted[2]?.jdUt ?? 0
    expect(quoted[2]?.at).toBe(`1913-12-02 ${clock((quotedStation - w.start) * 86_400, 0)} UT, the station`)
    expect(clock((quotedStation - w.start) * 86_400, 0)).toBe('16:26:00')
    const station = chart.unknownTime?.arcs.Me.stations[0] ?? 0
    expect(Math.abs(quotedStation - station) * 86_400).toBeLessThan(1)
  })

  it("lists Mercury's sign key and has no record", () => {
    expect(chart.indeterminate).toContain('bodies.Me.sign')
    expect(chart.indeterminate).not.toContain('bodies.Mo.sign')
    expect('bhavesha' in chart).toBe(false)
  })
})

/** `s` seconds after midnight as hh:mm:ss, truncated to `d` decimals of a second (as §8 prints clock readings). */
function clock(s: number, d: number): string {
  const per = 10 ** d
  const u = Math.floor(s * per)
  const two = (n: number): string => String(n).padStart(2, '0')
  const sec = u % (60 * per)
  return `${two(Math.floor(u / (3600 * per)))}:${two(Math.floor((u % (3600 * per)) / (60 * per)))}:${d === 0 ? two(sec) : (sec / per).toFixed(d).padStart(3 + d, '0')}`
}

/** A positive number of seconds truncated to the millisecond (§8.2's UT1 − UTC). */
const ms3 = (x: number): string => (Math.floor(x * 1000) / 1000).toFixed(3)

/** The instant in `[lo, hi]` (seconds) where `test` changes value, bisected to 1e-5 s. */
function bisect(test: (s: number) => boolean, lo: number, hi: number): number {
  const before = test(lo)
  expect(test(hi)).not.toBe(before)
  while (hi - lo > 1e-5) {
    const m = (lo + hi) / 2
    if (test(m) === before) lo = m
    else hi = m
  }
  return (lo + hi) / 2
}

/**
 * A day of IST (UTC+05:30) on the app's clock: second `s` of the local date is the UTC instant it names, converted to
 * JD UT1 as the app converts (DEFAULT_CALC_SETTINGS); `ut1` reads a crossing's JD UT1 as if it were UTC, at +05:30.
 */
function istDay(year: number, month: number, day: number): { jd: (s: number) => number; ut1: (s: number) => number } {
  const conv = DEFAULT_CALC_SETTINGS.core.time.jdConversion
  const midnight = Date.UTC(year, month - 1, day) - 330 * 60_000
  return {
    jd: (s) => utcMsToJd(midnight + s * 1000, conv).jdUt,
    ut1: (s) => ((utcMsToJd(midnight + s * 1000, conv).jdUt - 2440587.5) * 86_400_000 - midnight) / 1000,
  }
}

/** §8.2's text of a vector and its fixture `working`, whitespace collapsed. */
function texts(id: string): string[] {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`IR-OV.json has no ${id}`)
  const spec = SPEC.replace(/\s+/g, ' ')
  return [spec.slice(spec.indexOf(`**${id}**`), spec.indexOf('**OV-', spec.indexOf(`**${id}**`) + 1)), v.working ?? '']
}

describe('§8.2: every clock reading is the engine\'s crossing on the clock the text names, truncated (§9 item 1)', () => {
  it('OV-D-02: Venus passes the Sun at 11:54:37 IST on the app\'s clock, 11:54:36.909 on a UT1 clock', () => {
    const day = istDay(1987, 8, 23)
    const input = stateInput('unknownTime')
    const s = bisect((x) => { const b = knownChartAt(input, DEFAULT_CALC_SETTINGS, day.jd(x)).bodies; return b.Ve.lon > b.Su.lon }, 11 * 3600, 12 * 3600)
    const ut1 = day.ut1(s)
    const [spec, working] = texts('OV-D-02')
    expect(spec).toContain(`Venus passes the Sun at 1987-08-23 ${clock(s, 0)} IST on the app's clock (SWE bisection: ${clock(s, 3)}, and ${clock(ut1, 3)} on a UT1 clock at +05:30, UT1 − UTC being −${ms3(s - ut1)} s that day)`)
    expect(working).toContain(`Venus passes the Sun at ${clock(s, 0)} IST on the app's clock, ${clock(ut1, 0)} on a UT1 clock at +05:30`)
    expect(SPEC.replace(/\s+/g, ' ')).toContain(`Venus passes the Sun at ${clock(s, 0)} IST on 1987-08-23, on the app's clock`)
  })

  it('OV-D-02: the working instant is local noon on the app\'s clock, whose JD UT1 §8.2 and the fixture give', () => {
    const jd = istDay(1987, 8, 23).jd(12 * 3600)
    const v = FIXTURE.vectors.find((x) => x.id === 'OV-D-02')
    expect(texts('OV-D-02')[0]).toContain(`local noon on the app's clock (JD UT1 ${jd}; `)
    expect(v?.input?.positions).toContain(`jdUt ${jd})`)
    expect(computeChart(stateInput('unknownTime'), DEFAULT_CALC_SETTINGS).unknownTime?.workingJdUt).toBe(jd)
  })

  it('OV-D-03: the Moon enters Leo at 03:14:27 IST on the app\'s clock (03:14:27.778), 03:14:27.321 on a UT1 clock', () => {
    const day = istDay(1987, 8, 24)
    const input = vectorChartInput(FIXTURE.vectors.find((x) => x.id === 'OV-D-03') as (typeof FIXTURE.vectors)[number])
    const s = bisect((x) => knownChartAt(input, DEFAULT_CALC_SETTINGS, day.jd(x)).bodies.Mo.sign === 4, 3 * 3600, 3.5 * 3600)
    for (const text of texts('OV-D-03')) {
      expect(text).toContain(`The Moon enters Leo at ${clock(s, 0)} IST on the app's clock (SWE: ${clock(s, 3)}; ${clock(day.ut1(s), 3)} on a UT1 clock at +05:30)`)
    }
  })

  it('OV-D-04: Saturn enters Leo at 05:07:39 IST on the app\'s clock (05:07:39.289), 05:07:39.756 on a UT1 clock', () => {
    const day = istDay(1980, 3, 15)
    const input = vectorChartInput(FIXTURE.vectors.find((x) => x.id === 'OV-D-04') as (typeof FIXTURE.vectors)[number])
    const s = bisect((x) => knownChartAt(input, DEFAULT_CALC_SETTINGS, day.jd(x)).bodies.Sa.sign === 4, 5 * 3600, 5.25 * 3600)
    const ut1 = day.ut1(s)
    const [spec, working] = texts('OV-D-04')
    expect(spec).toContain(`UT1 − UTC being +${ms3(ut1 - s)} s that day`)
    expect(working).toContain(`UT1 - UTC being +${ms3(ut1 - s)} s that day`)
    for (const text of [spec, working]) {
      expect(text).toContain(`Saturn moves retrograde from Virgo into Leo at ${clock(s, 0)} IST on the app's clock (SWE: ${clock(s, 3)} IST, the app's clock, UTC+05:30; ${clock(ut1, 3)} on a UT1 clock at +05:30`)
    }
  })

  it("OV-D-08: Mercury leaves Scorpio at 14:03:12 and re-enters at 18:49:06 UT, Venus enters at 12:11:15 UT, SWE's crossings 0.005 s later; the station to the second", () => {
    const v = FIXTURE.vectors.find((x) => x.id === 'OV-D-08') as (typeof FIXTURE.vectors)[number]
    const input = vectorChartInput(v)
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
    const start = chart.unknownTime?.window.start ?? 0
    const sign = (p: 'Me' | 'Ve', x: number): number => knownChartAt(input, DEFAULT_CALC_SETTINGS, start + x / 86_400).bodies[p].sign
    const meOut = bisect((x) => sign('Me', x) === 7, 14 * 3600, 14.25 * 3600)
    const meIn = bisect((x) => sign('Me', x) === 7, 18.75 * 3600, 19 * 3600)
    const veIn = bisect((x) => sign('Ve', x) === 7, 12 * 3600, 12.25 * 3600)
    const station = bisect((x) => knownChartAt(input, DEFAULT_CALC_SETTINGS, start + x / 86_400).bodies.Me.speedLon < 0, 16.25 * 3600, 16.5 * 3600)
    const [spec] = texts('OV-D-08')
    const deltaT = (jd: number): string => ms3(knownChartAt(input, DEFAULT_CALC_SETTINGS, jd).time.deltaTSeconds ?? Number.NaN)
    expect(chart.unknownTime?.workingJdUt).toBe(start + 0.5)
    expect(spec).toContain(
      `The app's ΔT at the working instant (local noon) is ${ms3(chart.time.deltaTSeconds ?? Number.NaN)} s; over the window it runs from ${deltaT(start)} s at 00:00 UT to ${deltaT(chart.unknownTime?.window.end ?? Number.NaN)} s at 24:00 UT, 0.005 s more than SWE's default throughout, so the app's crossings fall 0.005 s earlier`,
    )
    for (const text of texts('OV-D-08')) {
      expect(text).toContain(`enters Libra at ${clock(meOut, 0)} UT, stations at ${clock(station, 0)} UT`)
      expect(text).toContain(`re-enters Scorpio at ${clock(meIn, 0)} UT. Venus enters Scorpio at ${clock(veIn, 0)} UT.`)
      const m = /\(SWE, truncated to the millisecond: (\S+), (\S+); Venus (\S+)\)/.exec(text)
      if (m === null) throw new Error('OV-D-08: no SWE readings to the millisecond')
      const swe = m.slice(1).map((t) => t.split(':').reduce((a, x) => a * 60 + Number(x), 0))
      const engine = [meOut, meIn, veIn]
      for (let i = 0; i < 3; i++) {
        const [printed, x, label] = [swe[i] ?? 0, engine[i] ?? 0, m[i + 1]]
        expect(clock(printed, 0), label).toBe(clock(x, 0))
        expect(printed - x, label).toBeGreaterThan(0.004)
        expect(printed - x, label).toBeLessThan(0.006)
      }
    }
  })

  it("OV-D-08: at the station the engine's speed runs about 9e-8 °/d below the derivative of the longitude, which turns 30 to 55 ms earlier, in the same second", () => {
    const input = vectorChartInput(FIXTURE.vectors.find((x) => x.id === 'OV-D-08') as (typeof FIXTURE.vectors)[number])
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
    const [station] = chart.unknownTime?.arcs.Me.stations ?? []
    if (station === undefined) throw new Error('OV-D-08: the chart has no station of Mercury')
    const me = (s: number): BodyPosition => knownChartAt(input, DEFAULT_CALC_SETTINGS, station + s / 86_400).bodies.Me
    const [m2, m1, at, p1, p2] = [me(-1200), me(-600), me(0), me(600), me(1200)]
    // central differences of the longitude over ±600 s and ±1 200 s (°/d), extrapolated by Richardson's rule
    const d600 = (p1.lon - m1.lon) / (1200 / 86_400)
    const d1200 = (p2.lon - m2.lon) / (2400 / 86_400)
    const derivative = d600 - (d1200 - d600) / 3
    // §9 item 1: 6e-8 to 1.2e-7 °/d, about 9e-8 give or take the speed's noise (up to about 2.5e-8 °/d, §8.2)
    expect(derivative - at.speedLon).toBeGreaterThan(6e-8)
    expect(derivative - at.speedLon).toBeLessThan(1.2e-7)
    // the speed's change per second; the longitude turned `lag` seconds before the station
    const lag = derivative / ((p1.speedLon - m1.speedLon) / 1200)
    expect(lag).toBeGreaterThan(0.03)
    expect(lag).toBeLessThan(0.055)
    const s = (station - (chart.unknownTime?.window.start ?? Number.NaN)) * 86_400
    expect(clock(s - lag, 0)).toBe(clock(s, 0))
  })
})
