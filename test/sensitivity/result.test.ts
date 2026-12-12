/**
 * astro-core §1.4.1, §1.4.2, §1.4.4, §1.4.6–§1.4.8, §1.4.10, §1.4.11: when the result is computed (gating), U and its
 * source, the polar rule, clock labels (`birthWallMs`), the warnings' exact messages and data, the `sensitivity-ext`
 * dump section and the cost budget. Expected strings and numbers are the spec's own examples or are worked by hand
 * here from the spec's formulas.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, SensitivityFact, SensitivityResult, VargaKey } from '@shared/types'
import { computeChart, computeChartAt, resolveChartTime, TimeError } from '@engine/index'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import {
  birthTimeUncertainty,
  birthWallMs,
  lagnaStabilityComputed,
  nearestEdge,
  sensitivityStatus,
  sensitivityWarningsOf,
  spanText,
  uncertaintySpanText,
  wallLabeller,
} from '@engine/sensitivity'
import { sensitivityExtDump } from '@engine/dumpExt/sensitivity'
import * as shared from '@shared/astro/sensitivity'
import { directC, initEphe, sensitivityOf, settingsOf } from './helpers'

beforeAll(initEphe)

/** The default natal sample chart (src/renderer/src/model/sample.ts): New Delhi, 2000-01-01 17:30 IST. */
const SAMPLE: ChartInput = {
  name: 'Delhi 2000 (sample)',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
  offsetChoice: null,
}
const TROMSO: ChartInput = {
  name: 'Tromsø',
  dateTime: { year: 2024, month: 6, day: 1, hour: 12, minute: 0, second: 0 },
  place: { name: 'Tromsø', lat: 69.6496, lon: 18.956, elevation: 0, tz: 'Europe/Oslo' },
  timeMode: 'zone',
}
const SOURCE = 'astro-core §1.4.8'
const sens = (c: ChartResult): ChartResult['warnings'] => c.warnings.filter((w) => w.source === SOURCE)

describe('§1.4.1 gating (D36) and §1.4.2 U', () => {
  it('computed by default (D36: natal default true), U from the setting (300 s)', () => {
    const chart = computeChart(SAMPLE, DEFAULT_CALC_SETTINGS)
    const s = sensitivityOf(chart)
    expect(s.uncertaintySec).toBe(300)
    expect(s.uncertaintySource).toBe('settings')
    expect(s.lagnaComputed).toBe(true)
  })

  it('opts.sensitivity = false: null and no §1.4.8 warning, every other chart value unchanged', () => {
    const on = computeChart(SAMPLE, settingsOf({ 'core.birthTimeUncertaintySec': 3600 }))
    const off = computeChart(SAMPLE, settingsOf({ 'core.birthTimeUncertaintySec': 3600 }), { sensitivity: false })
    expect(off.sensitivity).toBeNull()
    expect(sens(off)).toEqual([])
    expect(sens(on).length).toBeGreaterThan(0)
    // Metadata only (§1.4.1): removing it and its warnings leaves the chart identical.
    const strip = (c: ChartResult): unknown => ({ ...c, sensitivity: null, warnings: c.warnings.filter((w) => w.source !== SOURCE) })
    expect(strip(on)).toEqual(strip(off))
  })

  it('timeKnown = false: null and no §1.4.8 warning (unknown-time charts belong to E15)', () => {
    const settings = settingsOf({ 'core.birthTimeUncertaintySec': 3600 })
    const time = resolveChartTime(SAMPLE, settings)
    if (time.status !== 'ok' || time.jdUt === null || time.jdTt === null) throw new Error('unresolved')
    const chart = computeChartAt({ ...SAMPLE, timeKnown: false }, { ...time, status: 'ok', jdUt: time.jdUt, jdTt: time.jdTt }, settings)
    expect(chart.sensitivity).toBeNull()
    expect(sens(chart)).toEqual([])
  })

  it('U = 0 (setting, or timeAccuracyMin 0 "exact"): every fact stable with no changes, no warning', () => {
    for (const [input, settings, source] of [
      [SAMPLE, settingsOf({ 'core.birthTimeUncertaintySec': 0 }), 'settings'],
      [{ ...SAMPLE, timeAccuracyMin: 0 }, settingsOf({ 'core.birthTimeUncertaintySec': 3600 }), 'chart'],
    ] as const) {
      const chart = computeChart(input, settings)
      const s = sensitivityOf(chart)
      expect([s.uncertaintySec, s.uncertaintySource]).toEqual([0, source])
      expect(new Set(s.facts.map((f) => f.status))).toEqual(new Set(['stable']))
      expect(s.facts.every((f) => Array.isArray(f.changes) && f.changes.length === 0)).toBe(true)
      expect(sens(chart)).toEqual([])
    }
  })

  it('timeAccuracyMin takes precedence over the setting: 5, 15, 30, 60 min give U = 300, 900, 1800, 3600 s (chart)', () => {
    for (const m of [5, 15, 30, 60] as const) {
      expect(birthTimeUncertainty({ ...SAMPLE, timeAccuracyMin: m }, DEFAULT_CALC_SETTINGS)).toEqual({ sec: 60 * m, source: 'chart' })
    }
    expect(birthTimeUncertainty(SAMPLE, settingsOf({ 'core.birthTimeUncertaintySec': 42 }))).toEqual({ sec: 42, source: 'settings' })
    const s = sensitivityOf(computeChart({ ...SAMPLE, timeAccuracyMin: 15 }, DEFAULT_CALC_SETTINGS))
    expect([s.uncertaintySec, s.uncertaintySource]).toEqual([900, 'chart'])
  })

  it('a timeAccuracyMin outside the presets is an invalid input', () => {
    const bad = { ...SAMPLE, timeAccuracyMin: 7 } as unknown as ChartInput
    expect(() => birthTimeUncertainty(bad, DEFAULT_CALC_SETTINGS)).toThrow(TimeError)
    expect(() => computeChart(bad, DEFAULT_CALC_SETTINGS)).toThrow(TimeError)
  })
})

describe('§1.4.4 polar rule', () => {
  it('|lat| + ε_true < 89.99°: Rovaniemi 66.50° computed; Tromsø 69.65° N and S not', () => {
    const jd = 2460389.5 // 2024-03-20 0h UT; ε_true ≈ 23.44°
    expect(lagnaStabilityComputed(jd, 66.5)).toBe(true)
    expect(lagnaStabilityComputed(jd, 69.6496)).toBe(false)
    expect(lagnaStabilityComputed(jd, -69.6496)).toBe(false)
    expect(lagnaStabilityComputed(jd, -66.5)).toBe(true)
  })

  it('Tromsø: lagnaComputed false, the info warning first with its exact message, Moon and vāra facts present', () => {
    const chart = computeChart(TROMSO, DEFAULT_CALC_SETTINGS)
    const s = sensitivityOf(chart)
    expect(s.lagnaComputed).toBe(false)
    expect(s.facts.map((f) => f.fact).slice(0, 3)).toEqual(['moonSign', 'moonNakshatra', 'moonPada'])
    expect(s.facts.some((f) => f.fact === 'lagna')).toBe(false)
    expect(s.facts.some((f) => f.fact === 'vara')).toBe(chart.panchanga.vara !== null)
    expect(sens(chart)[0]).toEqual({
      code: 'SENSITIVITY_LAGNA_POLAR',
      severity: 'info',
      message: 'Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump',
      source: SOURCE,
      data: {},
    })
  })
})

describe('§1.4.7 birthWallMs and the clock labels', () => {
  const JULDAY = settingsOf({ 'core.time.jdConversion': 'julday' })
  /** Every reported edge with its wall label. */
  const edges = (s: SensitivityResult): [number, number | null][] =>
    s.facts.flatMap((f) => [
      ...(f.prevMs === null ? [] : [[f.prevMs, f.prevWallMs] as [number, number | null]]),
      ...(f.nextMs === null ? [] : [[f.nextMs, f.nextWallMs] as [number, number | null]]),
      ...(f.changes ?? []).map((c): [number, number | null] => [c.atMs, c.wallMs]),
    ])

  it('a clock input: Date.UTC of input.dateTime exactly', () => {
    const s = sensitivityOf(computeChart(SAMPLE, DEFAULT_CALC_SETTINGS))
    expect(s.birthWallMs).toBe(Date.UTC(2000, 0, 1, 17, 30, 0))
  })

  it('an iṣṭakāla input: IK-8 w = floor(utcMsOfJdUt(jdUt) + o·60000 + 0.5); under julday the closed form; null without an offset', () => {
    const input = { ...SAMPLE, timeMode: 'ishtakala' } as ChartInput
    // julday: utcMsOfJdUt is (jdUt − 2440587.5)·86400000. 2451545.0 = 2000-01-01T12:00Z; + 330 min = 17:30 wall.
    expect(birthWallMs(input, { jdUt: 2451545.0, offsetMinutes: 330 }, JULDAY)).toBe(Date.UTC(2000, 0, 1, 17, 30, 0))
    // 0.6 ms past the whole ms rounds up (+0.5 then floor).
    expect(birthWallMs(input, { jdUt: 2451545.0 + 0.6 / 86400000, offsetMinutes: 0 }, JULDAY)).toBe(Date.UTC(2000, 0, 1, 12) + 1)
    expect(birthWallMs(input, { jdUt: 2451545.0, offsetMinutes: null }, DEFAULT_CALC_SETTINGS)).toBeNull()
    expect(birthWallMs(SAMPLE, { jdUt: 2451545.0, offsetMinutes: null }, DEFAULT_CALC_SETTINGS)).toBeNull()
  })

  it('an iṣṭakāla chart: floor(birthWallMs / 1000) is the chart\'s own IK-8 echo second, at every sampled birth', () => {
    // The former closed form named another second in 54 of these 180 births (UT1 − UTC up to 0.9 s, §1.4.7 Changed).
    const place = SAMPLE.place
    for (const y of [1975, 1990, 2000, 2005, 2017]) {
      for (let g = 0; g < 60; g += 7) {
        for (const vg of [0, 13.7, 29.9, 47.3]) {
          const input = {
            name: 'ik',
            dateTime: { year: y, month: 6, day: 1, hour: 0, minute: 0, second: 0 },
            place,
            timeMode: 'ishtakala',
            ishtakala: { vedicDayDate: { year: y, month: 6, day: 1 }, ghati: g, vighati: vg },
          } as unknown as ChartInput
          const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
          const s = sensitivityOf(chart)
          const w = chart.time.ishtakala?.wall
          if (w === undefined || s.birthWallMs === null) throw new Error('no echo')
          const tag = `${y} ${g} ${vg}`
          expect(Math.floor(s.birthWallMs / 1000), tag).toBe(Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) / 1000)
          // Asia/Kolkata: no clock change, so every label is birthWallMs + k.
          for (const [k, wall] of edges(s)) expect(wall, `${tag} wall(${k})`).toBe(s.birthWallMs + k)
        }
      }
    }
  })

  it('timeMode fixedOffset and lmt: the birth\'s offset throughout, even across a zone\'s clock change', () => {
    // New York 2024-11-03 01:30 at a fixed −4 h, U = 1 h: the zone changes at 06:00 UTC, the fixed clock does not.
    const ny = { name: 'NY', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' }
    const dateTime = { year: 2024, month: 11, day: 3, hour: 1, minute: 30, second: 0 }
    for (const input of [
      { name: 'fixed', dateTime, place: ny, timeMode: 'fixedOffset', fixedOffsetMinutes: -240, timeAccuracyMin: 60 },
      { name: 'lmt', dateTime, place: ny, timeMode: 'lmt', timeAccuracyMin: 60 },
    ] as ChartInput[]) {
      const s = sensitivityOf(computeChart(input, DEFAULT_CALC_SETTINGS))
      expect(s.birthWallMs).toBe(Date.UTC(2024, 10, 3, 1, 30, 0))
      const all = edges(s)
      expect(all.length).toBeGreaterThan(40)
      for (const [k, w] of all) expect(w, `${input.timeMode} wall(${k})`).toBe(Date.UTC(2024, 10, 3, 1, 30, 0) + k)
    }
  })

  it('a pinned offset with drift: the pinned offset plus the clock changes since the birth', () => {
    // A pin of −250 min (no zone ever had it) on New York 2024-11-03 01:30: the birth is 05:40 UTC, under EDT. Today's
    // rules give −240 there (drift), and the clocks go back 1 h at 06:00 UTC (USC-260A), so edges after 06:00 UTC read
    // 1 h earlier than birthWallMs + k, and edges before it read birthWallMs + k.
    const input: ChartInput = {
      name: 'pinned',
      dateTime: { year: 2024, month: 11, day: 3, hour: 1, minute: 30, second: 0 },
      place: { name: 'NY', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' },
      timeMode: 'zone',
      offsetChoice: { offsetMinutes: -240 },
      timeAccuracyMin: 60,
      pinnedResolution: { offsetMinutes: -250, offsetSource: 'iana-choice', tzdataVersion: '2020a' },
    }
    const chart = computeChart(input, DEFAULT_CALC_SETTINGS)
    expect(chart.time.unpinned?.drift).toBe(true)
    const s = sensitivityOf(chart)
    const w0 = Date.UTC(2024, 10, 3, 1, 30, 0)
    const u0 = w0 + 250 * 60000
    const change = Date.UTC(2024, 10, 3, 6, 0, 0)
    const sides = new Set<boolean>()
    for (const [k, w] of edges(s)) {
      sides.add(u0 + k >= change)
      expect(w, `wall(${k})`).toBe(w0 + k + (u0 + k >= change ? -3_600_000 : 0))
    }
    expect(sides.size).toBe(2)
  })

  it('wallLabeller: null without a birth offset; memoised values are stable', () => {
    const time = resolveChartTime(SAMPLE, DEFAULT_CALC_SETTINGS)
    if (time.status !== 'ok' || time.jdUt === null) throw new Error('unresolved')
    const wall = wallLabeller(SAMPLE, { jdUt: time.jdUt, offsetMinutes: time.offsetMinutes }, DEFAULT_CALC_SETTINGS)
    expect(wall(1)).toBe(Date.UTC(2000, 0, 1, 17, 30, 0) + 1)
    expect(wall(1)).toBe(Date.UTC(2000, 0, 1, 17, 30, 0) + 1)
    expect(wall(-3_600_000)).toBe(Date.UTC(2000, 0, 1, 16, 30, 0))
    expect(wallLabeller(SAMPLE, { jdUt: time.jdUt, offsetMinutes: null }, DEFAULT_CALC_SETTINGS)(1)).toBeNull()
  })
})

describe('§1.4.5 vāra: the weekday of each day on the clock at its sunrise; equal weekdays are no edge', () => {
  // Apia (13°50′ S, 171°46′ W). TZ-MAIN Pacific/Apia (zdump -v): `12:33:04 - LMT 1892 Jul 5`, then `-11:26:56 - LMT`
  // from 1892-07-04T11:26:56Z, so 1892-07-04 was read twice; `-11 WS -11/-10 2011 D 29 24`, then `13 WS +13/+14`: the
  // clocks went from 2011-12-29 23:59:59 (−10:00) to 2011-12-31 00:00:00 (+14:00) at 2011-12-30T10:00:00Z, so Samoa
  // had no Friday 2011-12-30. Apia's December sunrise is near 05:50 on UTC+13 (timeanddate), about 16:50Z (E4c-C1).
  const APIA = { name: 'Apia', lat: -13.833333333333334, lon: -171.76666666666668, elevation: 0, tz: 'Pacific/Apia' }
  const SIX_H = settingsOf({ 'core.birthTimeUncertaintySec': 21_600 })
  const H = 3_600_000
  const weekday = (y: number, m: number, d: number): number => new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  const varaOf = (c: ChartResult): SensitivityFact => {
    const f = sensitivityOf(c).facts.find((x) => x.fact === 'vara')
    if (f === undefined) throw new Error('no vara fact')
    return f
  }
  /** INV-059 for the vāra: every reported edge flips the direct classification (helpers.directC). */
  const checkEdges = (c: ChartResult, f: SensitivityFact): void => {
    const cv = directC(c, SIX_H, f)
    expect(cv(0)).toBe(f.value)
    if (f.nextMs !== null) expect([cv(f.nextMs - 1), cv(f.nextMs) !== f.value]).toEqual([f.value, true])
    if (f.prevMs !== null) expect([cv(f.prevMs - 1) !== f.value, cv(f.prevMs)]).toEqual([true, f.value])
    for (const ch of f.changes ?? []) expect([cv(ch.atMs - 1), cv(ch.atMs)]).toEqual([ch.from, ch.to])
  }

  it('Apia 1892-07-04 03:00 on the second clock (±6 h): Monday on both sides of the sunrise, so stable with no change', () => {
    const input: ChartInput = {
      name: 'Apia 1892 second clock',
      dateTime: { year: 1892, month: 7, day: 4, hour: 3, minute: 0, second: 0 },
      place: APIA,
      timeMode: 'zone',
      offsetChoice: { offsetMinutes: 4 * APIA.lon }, // the birthplace's mean time, 4 × λ = −687.06667 min
    }
    const c = computeChart(input, SIX_H)
    expect(c.panchanga.vara?.index).toBe(weekday(1892, 7, 4)) // Monday (1): the sunrise before, on +12:32:56, is 07-04's
    const f = varaOf(c)
    expect(f.value).toBe(1)
    expect(f.status).toBe('stable')
    expect(f.changes).toEqual([])
    // the sunrise ~3.5 h after the birth (about 06:20 local mean) begins 07-04 again, on −11:27:04: not an edge; the
    // next edge is 07-05's sunrise, a day later (Tuesday)
    expect(f.nextMs).toBeGreaterThan(26 * H)
    expect(f.nextMs).toBeLessThan(29 * H)
    expect(f.prevMs).toBeLessThan(-6 * H)
    checkEdges(c, f)
    // a birth after that sunrise on the same clock has the same vāra (the chart's own UT-10.7 rule)
    const later = computeChart({ ...input, dateTime: { ...input.dateTime, hour: 9 } }, SIX_H)
    expect(later.panchanga.vara?.index).toBe(1)
    expect(varaOf(later).value).toBe(1)
  })

  it('Apia 2011-12-31 08:00 (+14:00): the change at the 2011-12-30 ~17:00Z sunrise is from Thursday to Saturday', () => {
    const c = computeChart({ name: 'Apia 2011 08:00', dateTime: { year: 2011, month: 12, day: 31, hour: 8, minute: 0, second: 0 }, place: APIA, timeMode: 'zone' }, SIX_H)
    expect(c.time.utcIso).toBe('2011-12-30T18:00:00.000Z') // 08:00 − 14:00 (zdump)
    const f = varaOf(c)
    expect(f.value).toBe(weekday(2011, 12, 31)) // Saturday (6)
    expect(f.changes?.map(({ from, to }) => [from, to])).toEqual([[weekday(2011, 12, 29), 6]]) // from Thursday (4)
    const at = f.changes?.[0]?.atMs ?? Number.NaN
    expect(at).toBe(f.prevMs)
    expect(at).toBeGreaterThan(-75 * 60_000) // the sunrise between 16:45Z and 17:15Z (timeanddate, ±15 min)
    expect(at).toBeLessThan(-45 * 60_000)
    checkEdges(c, f)
  })

  it('the same day entered before that sunrise (E4c-C1, 03:00) and as an iṣṭakāla (E4c-C2): Thursday, then Saturday', () => {
    const clock = computeChart({ name: 'E4c-C1', dateTime: { year: 2011, month: 12, day: 31, hour: 3, minute: 0, second: 0 }, place: APIA, timeMode: 'zone' }, SIX_H)
    const ik = computeChart(
      {
        name: 'E4c-C2',
        dateTime: { year: 2011, month: 12, day: 29, hour: 12, minute: 0, second: 0 },
        place: APIA,
        timeMode: 'ishtakala',
        ishtakala: { vedicDayDate: { year: 2011, month: 12, day: 29 }, ghati: 50, vighati: 0 },
      },
      SIX_H,
    )
    for (const c of [clock, ik]) {
      const f = varaOf(c)
      expect(f.value).toBe(4) // E4c-C1, E4c-C2: Thursday
      expect(f.changes?.map(({ from, to }) => [from, to])).toEqual([[4, 6]])
      // the birth is about 13:00Z (E4c-C1, C2); the sunrise about 17:00Z, ±15 min
      expect(f.nextMs).toBeGreaterThan(3.75 * H)
      expect(f.nextMs).toBeLessThan(4.5 * H)
      checkEdges(c, f)
    }
  })

  it('a fixed offset keeps one k: +14:00 for the whole of Samoa\'s skip reads the day before as Friday', () => {
    const c = computeChart(
      { name: 'Apia +14 fixed', dateTime: { year: 2011, month: 12, day: 31, hour: 8, minute: 0, second: 0 }, place: APIA, timeMode: 'fixedOffset', fixedOffsetMinutes: 840 },
      SIX_H,
    )
    const f = varaOf(c)
    // on a +14:00 clock the sunrise at ~16:50Z on 12-29 reads 06:50 on 12-30, a Friday
    expect(f.changes?.map(({ from, to }) => [from, to])).toEqual([[weekday(2011, 12, 30), 6]])
    checkEdges(c, f)
  })

  it('Kiritimati 1995-01-01 03:00 (+14:00): the 1994-12-31 sunrise ends Friday 12-30 and begins Sunday 1995-01-01', () => {
    // TZ-MAIN Pacific/Kiritimati (zdump -v): `Sat Dec 31 09:59:59 1994 UT = Fri Dec 30 23:59:59 1994 -10`, then
    // `Sat Dec 31 10:00:00 1994 UT = Sun Jan  1 00:00:00 1995 +14`; zone1970.tab +0152-15720
    const KIRI = { name: 'Kiritimati', lat: 1 + 52 / 60, lon: -(157 + 20 / 60), elevation: 0, tz: 'Pacific/Kiritimati' }
    const c = computeChart({ name: 'Kiritimati 1995', dateTime: { year: 1995, month: 1, day: 1, hour: 3, minute: 0, second: 0 }, place: KIRI, timeMode: 'zone' }, SIX_H)
    expect(c.time.utcIso).toBe('1994-12-31T13:00:00.000Z')
    const f = varaOf(c)
    expect(f.value).toBe(weekday(1994, 12, 30)) // Friday (5): the day began at the 12-30 sunrise on −10:00
    expect(f.changes?.map(({ from, to }) => [from, to])).toEqual([[5, weekday(1995, 1, 1)]]) // to Sunday (0)
    checkEdges(c, f)
  })

  it('Kwajalein 1969-09-30 05:00 on the second clock (−12:00): Tuesday on both sides of the next sunrise, no edge', () => {
    // TZ-MAIN Pacific/Kwajalein (zdump -v): `Tue Sep 30 12:59:59 1969 UT = Tue Sep 30 23:59:59 1969 +11`, then
    // `Tue Sep 30 13:00:00 1969 UT = Tue Sep 30 01:00:00 1969 -12`: 09-30 was read twice; zone1970.tab +0905+16720
    const KWAJ = { name: 'Kwajalein', lat: 9 + 5 / 60, lon: 167 + 20 / 60, elevation: 0, tz: 'Pacific/Kwajalein' }
    const c = computeChart(
      { name: 'Kwajalein 1969 second clock', dateTime: { year: 1969, month: 9, day: 30, hour: 5, minute: 0, second: 0 }, place: KWAJ, timeMode: 'zone', offsetChoice: { offsetMinutes: -720 } },
      SIX_H,
    )
    expect(c.time.utcIso).toBe('1969-09-30T17:00:00.000Z')
    const f = varaOf(c)
    expect(f.value).toBe(weekday(1969, 9, 30)) // Tuesday (2): the day began at the 09-29 sunrise on +11:00
    expect(f.status).toBe('stable')
    expect(f.changes).toEqual([])
    expect(f.nextMs).toBeGreaterThan(18 * H) // the 09-30 sunrise (on −12:00, 09-30 again) is not an edge
    checkEdges(c, f)
  })
})

describe('§1.4.3 status and margins', () => {
  it('status by the rule', () => {
    const u = 300_000
    expect(sensitivityStatus(-300_000, 300_001, u)).toBe('stable') // change at −U is not in W; at +U + 1 not either
    expect(sensitivityStatus(null, null, u)).toBe('stable')
    expect(sensitivityStatus(-299_999, 300_001, u)).toBe('unstable') // 600 000 = 2U: not below resolution
    expect(sensitivityStatus(-300_000, 300_000, u)).toBe('unstable') // change at +U is in W
    expect(sensitivityStatus(-299_999, 300_000, u)).toBe('belowResolution')
    expect(sensitivityStatus(null, 1, u)).toBe('unstable')
    expect(sensitivityStatus(-10, 10, 0)).toBe('stable')
  })
  it('margins: in-window edges only; the smaller wins; a tie goes to before', () => {
    const u = 300_000
    expect(nearestEdge({ prevMs: -100, nextMs: 200 }, u)).toEqual({ marginMs: 100, side: 'before' })
    expect(nearestEdge({ prevMs: -200, nextMs: 100 }, u)).toEqual({ marginMs: 100, side: 'after' })
    expect(nearestEdge({ prevMs: -150, nextMs: 150 }, u)).toEqual({ marginMs: 150, side: 'before' })
    expect(nearestEdge({ prevMs: 0, nextMs: 1 }, u)).toEqual({ marginMs: 0, side: 'before' })
    expect(nearestEdge({ prevMs: -300_000, nextMs: 300_000 }, u)).toEqual({ marginMs: 300_000, side: 'after' })
    expect(nearestEdge({ prevMs: -300_000, nextMs: 300_001 }, u)).toBeNull()
    expect(nearestEdge({ prevMs: null, nextMs: null }, u)).toBeNull()
  })
})

/**
 * A hand-built result (only the fields §1.4.8 reads matter). The spec's examples state U on the chart (its
 * `timeAccuracyMin`), so `source` defaults to 'chart'; until 2026-12-09 these results said 'settings', and the message
 * did not depend on it.
 */
function result(uSec: number, facts: Partial<SensitivityFact>[], lagnaComputed = true, source: SensitivityResult['uncertaintySource'] = 'chart'): SensitivityResult {
  const uMs = 1000 * uSec
  return {
    uncertaintySec: uSec,
    uncertaintySource: source,
    birthWallMs: 0,
    lagnaComputed,
    facts: facts.map((f) => {
      const prevMs = f.prevMs ?? null
      const nextMs = f.nextMs ?? null
      return {
        fact: f.fact ?? 'lagna',
        varga: f.varga ?? null,
        value: 0,
        prevMs,
        nextMs,
        prevWallMs: prevMs,
        nextWallMs: nextMs,
        horizonMs: null,
        status: sensitivityStatus(prevMs, nextMs, uMs),
        changes: [],
      }
    }),
  }
}
const lagna = (varga: VargaKey, prevMs: number | null, nextMs: number | null): Partial<SensitivityFact> => ({ fact: 'lagna', varga, prevMs, nextMs })

describe('§1.4.8 messages and data', () => {
  it('one implementation: the engine’s span, U and nearest edge are the shared module’s (the screens import it too)', () => {
    expect(spanText).toBe(shared.spanText)
    expect(uncertaintySpanText).toBe(shared.uncertaintySpanText)
    expect(nearestEdge).toBe(shared.nearestEdge)
    // a distance: the sign is dropped (the screens pass signed offsets from the birth)
    expect(spanText(-153_200)).toBe(spanText(153_200))
  })

  it('span(ms)', () => {
    const cases: [number, string][] = [
      [0, 'under 1\u00a0s'],
      [999, 'under 1\u00a0s'],
      [1000, '1\u00a0s'],
      [59_999, '59\u00a0s'],
      [60_000, '1\u00a0min'],
      [153_200, '2\u00a0min 33\u00a0s'],
      [250_900, '4\u00a0min 10\u00a0s'],
      [300_000, '5\u00a0min'],
      [3_600_000, '1\u00a0h'],
      [3_601_000, '1\u00a0h 1\u00a0s'],
      [3_661_999, '1\u00a0h 1\u00a0min 1\u00a0s'],
      [21_600_000, '6\u00a0h'],
    ]
    for (const [ms, text] of cases) expect(spanText(ms), String(ms)).toBe(text)
  })

  it('spec example 1: D1 margin 153 200 ms after, U 300 000 ms', () => {
    const ws = sensitivityWarningsOf(result(300, [lagna('D1', -5_000_000, 153_200)]))
    expect(ws).toEqual([
      {
        code: 'BOUNDARY_SIGN',
        severity: 'warning',
        message: 'Lagna sign changes within the ±5\u00a0min birth-time uncertainty: 2\u00a0min 33\u00a0s after the recorded time',
        source: SOURCE,
        data: { fact: 'lagna', varga: 'D1', marginMs: 153_200, side: 'after' },
      },
    ])
  })

  it('spec example 2: D9 after 153 200 ms and D10 before 250 900 ms; the nearest (D9) names the data', () => {
    const ws = sensitivityWarningsOf(result(300, [lagna('D1', -5_000_000, 5_000_000), lagna('D9', -700_000, 153_200), lagna('D10', -250_900, 700_000)]))
    expect(ws).toEqual([
      {
        code: 'VARGA_LAGNA_UNSTABLE',
        severity: 'warning',
        message: 'Varga Lagna changes within the ±5\u00a0min birth-time uncertainty: D9 2\u00a0min 33\u00a0s after, D10 4\u00a0min 10\u00a0s before',
        source: SOURCE,
        data: { fact: 'lagna', varga: 'D9', vargas: 'D9,D10', marginMs: 153_200, side: 'after' },
      },
    ])
  })

  it('VARGA_LAGNA_UNSTABLE: D10 alone; a tie goes to D9; other vargas never raise it', () => {
    const d10 = sensitivityWarningsOf(result(300, [lagna('D9', -700_000, 700_000), lagna('D10', -1_000, 700_000), lagna('D60', -1, 1)]))
    expect(d10.map((w) => w.data)).toEqual([{ fact: 'lagna', varga: 'D10', vargas: 'D10', marginMs: 1_000, side: 'before' }])
    const tie = sensitivityWarningsOf(result(300, [lagna('D9', -700_000, 2_000), lagna('D10', -2_000, 700_000)]))
    expect(tie.map((w) => w.data)).toEqual([{ fact: 'lagna', varga: 'D9', vargas: 'D9,D10', marginMs: 2_000, side: 'after' }])
    expect(sensitivityWarningsOf(result(300, [lagna('D60', -1, 1), lagna('D2', 0, 5)]))).toEqual([])
  })

  it('the Moon: sign, nakṣatra, and the pada only when it is the sole Moon change; then the vāra; table order', () => {
    const moon = (fact: SensitivityFact['fact'], prevMs: number, nextMs: number): Partial<SensitivityFact> => ({ fact, prevMs, nextMs })
    const all = sensitivityWarningsOf(
      result(900, [
        lagna('D1', -10_000, 2_000_000),
        lagna('D9', -10_000, 2_000_000),
        moon('moonSign', -2_000_000, 61_000),
        moon('moonNakshatra', -2_000_000, 61_000),
        moon('moonPada', -2_000_000, 61_000),
        moon('vara', -899_999, 50_000_000),
      ]),
    )
    expect(all.map((w) => [w.code, w.data?.['fact']])).toEqual([
      ['BOUNDARY_SIGN', 'lagna'],
      ['VARGA_LAGNA_UNSTABLE', 'lagna'],
      ['BOUNDARY_SIGN', 'moonSign'],
      ['BOUNDARY_NAKSHATRA', 'moonNakshatra'],
      ['BOUNDARY_VARA', 'vara'],
    ])
    expect(all.map((w) => w.message)).toEqual([
      'Lagna sign changes within the ±15\u00a0min birth-time uncertainty: 10\u00a0s before the recorded time',
      'Varga Lagna changes within the ±15\u00a0min birth-time uncertainty: D9 10\u00a0s before',
      'Moon sign changes within the ±15\u00a0min birth-time uncertainty: 1\u00a0min 1\u00a0s after the recorded time',
      'Moon nakṣatra changes within the ±15\u00a0min birth-time uncertainty: 1\u00a0min 1\u00a0s after the recorded time',
      'Vāra changes within the ±15\u00a0min birth-time uncertainty: 14\u00a0min 59\u00a0s before the recorded time (the Vedic day starts at sunrise)',
    ])
    const padaOnly = sensitivityWarningsOf(
      result(300, [moon('moonSign', -9_000_000, 9_000_000), moon('moonNakshatra', -9_000_000, 9_000_000), moon('moonPada', -400, 9_000_000)]),
    )
    expect(padaOnly).toEqual([
      {
        code: 'BOUNDARY_PADA',
        severity: 'warning',
        message: 'Moon pāda changes within the ±5\u00a0min birth-time uncertainty: under 1\u00a0s before the recorded time',
        source: SOURCE,
        data: { fact: 'moonPada', varga: null, marginMs: 400, side: 'before' },
      },
    ])
  })

  it('W: a U from Settings is "assumed"; U is in whole minutes as the chips say it (astro-core §1.4.8, 2026-12-09)', () => {
    // the spec's third example: the first example's edge with no timeAccuracyMin and the default 300 s
    expect(sensitivityWarningsOf(result(300, [lagna('D1', -5_000_000, 153_200)], true, 'settings'))[0]?.message).toBe(
      'Lagna sign changes within the assumed ±5\u00a0min birth-time uncertainty: 2\u00a0min 33\u00a0s after the recorded time',
    )
    // ±60 min, as the intake's chip says it (it read "±1 h"); a margin is a distance and stays a span
    expect(sensitivityWarningsOf(result(3600, [{ fact: 'vara', prevMs: -9_000_000, nextMs: 3_540_000 }]))[0]?.message).toBe(
      'Vāra changes within the ±60\u00a0min birth-time uncertainty: 59\u00a0min after the recorded time (the Vedic day starts at sunrise)',
    )
    expect(sensitivityWarningsOf(result(7200, [{ fact: 'vara', prevMs: -9_000_000, nextMs: 3_661_000 }]))[0]?.message).toBe(
      'Vāra changes within the ±120\u00a0min birth-time uncertainty: 1\u00a0h 1\u00a0min 1\u00a0s after the recorded time (the Vedic day starts at sunrise)',
    )
    expect([300, 3600, 21_600, 90, 45, 400].map(uncertaintySpanText)).toEqual(['5\u00a0min', '60\u00a0min', '360\u00a0min', '1\u00a0min 30\u00a0s', '45\u00a0s', '6\u00a0min 40\u00a0s'])
    // a whole chart: no timeAccuracyMin, so U is the setting and every banner says "assumed"; with one, none does
    const assumed = computeChart(SAMPLE, settingsOf({ 'core.birthTimeUncertaintySec': 21_600 })).warnings.filter((w) => /birth-time uncertainty/.test(w.message))
    expect(assumed.length).toBeGreaterThan(0)
    for (const w of assumed) expect(w.message).toContain('within the assumed ±360\u00a0min birth-time uncertainty')
    const stated = computeChart({ ...SAMPLE, timeAccuracyMin: 60 }, settingsOf({})).warnings.filter((w) => /birth-time uncertainty/.test(w.message))
    expect(stated.length).toBeGreaterThan(0)
    for (const w of stated) expect(w.message).toContain('within the ±60\u00a0min birth-time uncertainty')
  })

  it('the polar warning comes first and carries data {}', () => {
    const ws = sensitivityWarningsOf(result(300, [{ fact: 'moonSign', prevMs: -1, nextMs: 9_000_000 }], false))
    expect(ws.map((w) => [w.code, w.severity, w.data])).toEqual([
      ['SENSITIVITY_LAGNA_POLAR', 'info', {}],
      ['BOUNDARY_SIGN', 'warning', { fact: 'moonSign', varga: null, marginMs: 1, side: 'before' }],
    ])
  })
})

describe('§1.4.10 sensitivity-ext', () => {
  const dump = (chart: ChartResult): ReturnType<typeof sensitivityExtDump> => sensitivityExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })

  it('the result and the §1.4.8 warnings, as int / bool / string / null leaves', () => {
    const settings: CalcSettings = settingsOf({ 'core.birthTimeUncertaintySec': 900 })
    const chart = computeChart(SAMPLE, settings)
    const s = sensitivityOf(chart)
    const d = dump(chart)
    if (d === null) throw new Error('no dump')
    expect(Object.keys(d)).toEqual(['uncertainty_ms', 'lagna_computed', 'facts', 'warnings'])
    expect(d.uncertainty_ms).toBe(900_000)
    expect(d.lagna_computed).toBe(true)
    expect(d.facts).toEqual(
      s.facts.map((f) => ({
        fact: f.fact,
        varga: f.varga,
        value: f.value,
        prev_ms: f.prevMs,
        next_ms: f.nextMs,
        horizon_ms: f.horizonMs,
        status: f.status,
        changes: f.changes === null ? null : f.changes.map((c) => [c.atMs, c.from, c.to]),
      })),
    )
    expect(d.warnings).toEqual(
      sens(chart).map((w) => ({
        code: w.code,
        fact: w.data?.['fact'] ?? null,
        varga: w.data?.['varga'] ?? null,
        vargas: w.data?.['vargas'] ?? null,
        margin_ms: w.data?.['marginMs'] ?? null,
        side: w.data?.['side'] ?? null,
      })),
    )
    expect(d.warnings.length).toBeGreaterThan(0)
    // Every leaf survives JSON exactly (no −0, NaN or undefined): the section is compared exactly.
    expect(JSON.parse(JSON.stringify(d))).toEqual(d)
    const leaves = (x: unknown): unknown[] => (x !== null && typeof x === 'object' ? Object.values(x).flatMap(leaves) : [x])
    for (const v of leaves(d)) {
      expect(v === null || typeof v === 'boolean' || typeof v === 'string' || Number.isInteger(v), String(v)).toBe(true)
      if (typeof v === 'number') expect(Object.is(v, -0)).toBe(false)
    }
  })

  it('polar: every warning field but code is null', () => {
    const d = dump(computeChart(TROMSO, DEFAULT_CALC_SETTINGS))
    expect(d?.lagna_computed).toBe(false)
    expect(d?.warnings[0]).toEqual({ code: 'SENSITIVITY_LAGNA_POLAR', fact: null, varga: null, vargas: null, margin_ms: null, side: null })
  })

  it('null when the result is not computed', () => {
    expect(dump(computeChart(SAMPLE, DEFAULT_CALC_SETTINGS, { sensitivity: false }))).toBeNull()
  })
})

describe('§1.4.11 cost', () => {
  it('computeChart on the sample chart: sensitivity on minus off ≤ 15 ms (median of 20 after 3 warm-ups)', () => {
    const median = (sensitivity: boolean): number => {
      const xs: number[] = []
      for (let i = 0; i < 23; i++) {
        const t0 = performance.now()
        computeChart(SAMPLE, DEFAULT_CALC_SETTINGS, { sensitivity })
        if (i >= 3) xs.push(performance.now() - t0)
      }
      xs.sort((a, b) => a - b)
      return ((xs[9] as number) + (xs[10] as number)) / 2
    }
    const off = median(false)
    const on = median(true)
    expect(on - off).toBeLessThanOrEqual(15)
  }, 60_000)
})
