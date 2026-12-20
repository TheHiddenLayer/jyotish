/**
 * The intake sheet's formatting (src/renderer/src/model/intakeView.ts; plan I2, DESIGN §5 Intake sheet): gazetteer
 * rows, the before-sunrise note, and the Sensitivity strip's lanes and sentence.
 *
 * The sensitivity records below are the engine's own (`computeChart` with `opts.sensitivity`, default settings),
 * copied from runs of the real engine: the design's reference birth (Chennai, 23 Aug 1987 04:52 IST) at ±15 min (with
 * it the sentence must read exactly as DESIGN §5 prints it, and the caution must name each boundary exactly as the
 * chart's banner does: the engine's `sensitivityWarningsOf` over the same record), ±60 min and exact; Chennai 07:00 ±15 min,
 * where only the Moon's pada moves; and New York 14 Mar 2021 01:30 EST ±60 min, across the spring-forward jump.
 * The strip itself (components/Sensitivity.tsx) is rendered once, to hold its axis labels to their row names' baseline.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartWarning, Place, SensitivityFact, SensitivityResult, VargaKey } from '@shared/types'
import { nearestEdge as engineNearestEdge, sensitivityWarningsOf, spanText as engineSpanText } from '../../src/engine/sensitivity'
import { placeText } from '../../src/renderer/src/model/format'
import { offsetLabel } from '../../src/renderer/src/model/intakeChecks'
import {
  beforeSunrise,
  coordShortText,
  factOf,
  hoursMinutesText,
  laneSegments,
  matchRun,
  matchesText,
  changedOffsetMinutes,
  changeRanks,
  arcEnds,
  zodiacOf,
  cautionRuns,
  fromRecordedTimeText,
  nearestEdge,
  onUtcScale,
  padaText,
  placeFullText,
  placeRowLabels,
  placeSubText,
  populationText,
  sensitivityCaution,
  sensitivitySentence,
  shortDateText,
  spanText,
  uncertaintyText,
  wallClockText,
  warnedVargaLagnas,
  windowChanges,
  windowEdgeClock,
  windowEndText,
  windowLabels,
  windowLine,
  layoutAxis,
  birthBounds,
  birthValue,
  sliverLabels,
  type AxisLabel,
  type AxisMark,
  type AxisRowLayout,
  type SayRun,
} from '../../src/renderer/src/model/intakeView'
import { labelModeOf, nakshatraName, signName } from '../../src/renderer/src/model/names'

// The names the sheet passes to the sentence (views/BirthForm sensitivity section), read from the app's one table through
// model/names at the default display (IAST): a hand-typed list here once pinned spellings the app never shows
// (`Uttara Bhādrapadā` for `Uttarabhādrapadā`, `Dhanu` for `Dhanus`), and a plain space where padaText binds the pada.
const DISPLAY = DEFAULT_DISPLAY_SETTINGS
const MODE = labelModeOf(DISPLAY)
const offsetName = (m: number): string => offsetLabel(m, true) // as the sheet writes a changed offset (UTC−04:00)
const names = {
  sign: (s: number): string => signName(s, MODE),
  pada: (i: number): string => padaText(nakshatraName(Math.floor(i / 4), DISPLAY), (i % 4) + 1),
  nakshatra: (i: number): string => nakshatraName(i, DISPLAY),
}

const BIRTH_WALL = 556692720000 // 1987-08-23T04:52:00 as UTC-encoded wall ms
const fact = (f: Partial<SensitivityFact> & Pick<SensitivityFact, 'fact' | 'value' | 'status'>): SensitivityFact => ({
  varga: null,
  prevMs: null,
  nextMs: null,
  prevWallMs: null,
  nextWallMs: null,
  horizonMs: 21600000,
  changes: [],
  ...f,
})

/** The engine's record for the reference birth, ±15 min (offset +330). */
const REF: SensitivityResult = {
  uncertaintySec: 900,
  uncertaintySource: 'chart',
  birthWallMs: BIRTH_WALL,
  lagnaComputed: true,
  facts: [
    fact({ fact: 'lagna', varga: 'D1', value: 3, prevMs: -5067303, nextMs: 2697453, prevWallMs: 556687652697, nextWallMs: 556695417453, status: 'stable' }),
    fact({
      fact: 'lagna',
      varga: 'D9',
      value: 8,
      prevMs: -705421,
      nextMs: 153396,
      prevWallMs: 556692014579,
      nextWallMs: 556692873396,
      status: 'belowResolution',
      changes: [
        { atMs: -705421, wallMs: 556692014579, from: 7, to: 8 },
        { atMs: 153396, wallMs: 556692873396, from: 8, to: 9 },
      ],
    }),
    fact({ fact: 'moonSign', value: 3, nextMs: 80547778, nextWallMs: 556773267778, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonNakshatra', value: 8, prevMs: -16089207, nextMs: 80547778, prevWallMs: 556676630793, nextWallMs: 556773267778, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonPada', value: 32, prevMs: -16089207, nextMs: 8126182, prevWallMs: 556676630793, nextWallMs: 556700846182, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'vara', value: 6, prevMs: -82281877, nextMs: 4122670, prevWallMs: 556610438123, nextWallMs: 556696842670, horizonMs: null, status: 'stable' }),
  ],
}

/** The same birth at ±60 min: the D1 lagna changes once and the D9 lagna nine times inside the window. */
const REF60: SensitivityResult = {
  ...REF,
  uncertaintySec: 3600,
  facts: REF.facts.map((f) =>
    f.varga === 'D1'
      ? { ...f, status: 'unstable', changes: [{ atMs: 2697453, wallMs: 556695417453, from: 3, to: 4 }] }
      : f.varga === 'D9'
        ? {
            ...f,
            changes: [
              { atMs: -3311015, wallMs: 556689408985, from: 4, to: 5 },
              { atMs: -2438040, wallMs: 556690281960, from: 5, to: 6 },
              { atMs: -1569350, wallMs: 556691150650, from: 6, to: 7 },
              { atMs: -705421, wallMs: 556692014579, from: 7, to: 8 },
              { atMs: 153396, wallMs: 556692873396, from: 8, to: 9 },
              { atMs: 1006870, wallMs: 556693726870, from: 9, to: 10 },
              { atMs: 1854889, wallMs: 556694574889, from: 10, to: 11 },
              { atMs: 2697453, wallMs: 556695417453, from: 11, to: 0 },
              { atMs: 3534665, wallMs: 556696254665, from: 0, to: 1 },
            ],
          }
        : f,
  ),
}

/** The same birth recorded as exact (U = 0): every fact stable, no changes listed. */
const REF0: SensitivityResult = { ...REF, uncertaintySec: 0, facts: REF.facts.map((f) => ({ ...f, status: 'stable', changes: [] })) }

/** Chennai 23 Aug 1987 07:00 IST ±15 min: the Moon's pada moves (Āśleṣā 1 to 2 at 07:07:26), its nakṣatra holds. */
const PADA15: SensitivityResult = {
  uncertaintySec: 900,
  uncertaintySource: 'chart',
  birthWallMs: 556700400000,
  lagnaComputed: true,
  facts: [
    fact({ fact: 'lagna', varga: 'D1', value: 4, prevMs: -4982547, nextMs: 2399376, prevWallMs: 556695417453, nextWallMs: 556702799376, status: 'stable' }),
    fact({
      fact: 'lagna',
      varga: 'D9',
      value: 6,
      prevMs: -29755,
      nextMs: 782224,
      prevWallMs: 556700370245,
      nextWallMs: 556701182224,
      status: 'belowResolution',
      changes: [
        { atMs: -844783, wallMs: 556699555217, from: 4, to: 5 },
        { atMs: -29755, wallMs: 556700370245, from: 5, to: 6 },
        { atMs: 782224, wallMs: 556701182224, from: 6, to: 7 },
      ],
    }),
    fact({ fact: 'moonSign', value: 3, nextMs: 72867778, nextWallMs: 556773267778, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonNakshatra', value: 8, prevMs: -23769207, nextMs: 72867778, prevWallMs: 556676630793, nextWallMs: 556773267778, horizonMs: 129600000, status: 'stable' }),
    fact({
      fact: 'moonPada',
      value: 32,
      prevMs: -23769207,
      nextMs: 446182,
      prevWallMs: 556676630793,
      nextWallMs: 556700846182,
      horizonMs: 129600000,
      status: 'unstable',
      changes: [{ atMs: 446182, wallMs: 556700846182, from: 32, to: 33 }],
    }),
    fact({ fact: 'vara', value: 0, prevMs: -3557330, nextMs: 82846905, prevWallMs: 556696842670, nextWallMs: 556783246905, horizonMs: null, status: 'stable' }),
  ],
}

/**
 * New York 14 Mar 2021 01:30 EST (UTC−05:00) ±60 min: the clocks jump from 02:00 to 03:00 inside the window, so the two
 * last D9 changes read 03:12:55 and 03:26:45 EDT (`wallMs` 1 h past `birthWallMs + atMs`).
 */
const NY60: SensitivityResult = {
  uncertaintySec: 3600,
  uncertaintySource: 'chart',
  birthWallMs: 1615685400000,
  lagnaComputed: true,
  facts: [
    fact({
      fact: 'lagna',
      varga: 'D1',
      value: 8,
      prevMs: -48377,
      nextMs: 7188817,
      prevWallMs: 1615685351623,
      nextWallMs: 1615696188817,
      status: 'unstable',
      changes: [{ atMs: -48377, wallMs: 1615685351623, from: 7, to: 8 }],
    }),
    fact({
      fact: 'lagna',
      varga: 'D9',
      value: 0,
      prevMs: -48377,
      nextMs: 848006,
      prevWallMs: 1615685351623,
      nextWallMs: 1615686248006,
      status: 'belowResolution',
      changes: [
        { atMs: -2850233, wallMs: 1615682549767, from: 8, to: 9 },
        { atMs: -1899147, wallMs: 1615683500853, from: 9, to: 10 },
        { atMs: -964621, wallMs: 1615684435379, from: 10, to: 11 },
        { atMs: -48377, wallMs: 1615685351623, from: 11, to: 0 },
        { atMs: 848006, wallMs: 1615686248006, from: 0, to: 1 },
        { atMs: 1723141, wallMs: 1615687123141, from: 1, to: 2 },
        { atMs: 2575863, wallMs: 1615691575863, from: 2, to: 3 },
        { atMs: 3405255, wallMs: 1615692405255, from: 3, to: 4 },
      ],
    }),
    fact({ fact: 'moonSign', value: 11, prevMs: -64999650, prevWallMs: 1615620400350, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonNakshatra', value: 25, prevMs: -41888008, nextMs: 51568779, prevWallMs: 1615643511992, nextWallMs: 1615740568779, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonPada', value: 101, prevMs: -18675705, nextMs: 4637866, prevWallMs: 1615666724295, nextWallMs: 1615693637866, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'vara', value: 6, prevMs: -69306939, nextMs: 16994979, prevWallMs: 1615616093061, nextWallMs: 1615705994979, horizonMs: null, status: 'stable' }),
  ],
}

/**
 * Chennai 15 Mar 1980 06:45 IST with no uncertainty recorded (the Settings default, ±5 min), as the engine gives it
 * today (`computeChart`, default settings; the lagna facts of D1, D9 and D10 of the chart's 23): the D10 lagna changes
 * 1 min 10.9 s after the recorded time, the D9 lagna 4 min 28.5 s after; and its `VARGA_LAGNA_UNSTABLE` warning ("Varga
 * Lagna changes within the ±5 min birth-time uncertainty: D9 4 min 28 s after, D10 1 min 10 s after").
 */
const CH1980: SensitivityResult = {
  uncertaintySec: 300,
  uncertaintySource: 'settings',
  birthWallMs: 321950700000,
  lagnaComputed: true,
  facts: [
    fact({ fact: 'lagna', varga: 'D1', value: 11, prevMs: -1707417, nextMs: 4270795, prevWallMs: 321948992583, nextWallMs: 321954970795, status: 'stable' }),
    fact({
      fact: 'lagna',
      varga: 'D9',
      value: 5,
      prevMs: -389933,
      nextMs: 268453,
      prevWallMs: 321950310067,
      nextWallMs: 321950968453,
      status: 'unstable',
      changes: [{ atMs: 268453, wallMs: 321950968453, from: 5, to: 6 }],
    }),
    fact({
      fact: 'lagna',
      varga: 'D10',
      value: 9,
      prevMs: -521573,
      nextMs: 70875,
      prevWallMs: 321950178427,
      nextWallMs: 321950770875,
      status: 'belowResolution',
      changes: [{ atMs: 70875, wallMs: 321950770875, from: 9, to: 10 }],
    }),
    fact({ fact: 'moonSign', value: 10, prevMs: -37565253, prevWallMs: 321913134747, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonNakshatra', value: 22, prevMs: -76687748, nextMs: 1143386, prevWallMs: 321874012252, nextWallMs: 321951843386, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'moonPada', value: 91, prevMs: -18163338, nextMs: 1143386, prevWallMs: 321932536662, nextWallMs: 321951843386, horizonMs: 129600000, status: 'stable' }),
    fact({ fact: 'vara', value: 6, prevMs: -1505969, nextMs: 84855079, prevWallMs: 321949194031, nextWallMs: 322035555079, horizonMs: null, status: 'stable' }),
  ],
}
const CH1980_WARN: Pick<ChartWarning, 'code' | 'data'>[] = [{ code: 'VARGA_LAGNA_UNSTABLE', data: { fact: 'lagna', varga: 'D10', vargas: 'D9,D10', marginMs: 70875, side: 'after' } }]
/**
 * The reference birth's `VARGA_LAGNA_UNSTABLE` (the engine at ±15 min: "D9 2 min 33 s after, D10 6 min 1 s before").
 * REF copies the D1 and D9 lagna facts only, so the caution reads the D9 lagna from it.
 */
const REF_WARN: Pick<ChartWarning, 'code' | 'data'>[] = [{ code: 'VARGA_LAGNA_UNSTABLE', data: { fact: 'lagna', varga: 'D9', vargas: 'D9,D10', marginMs: 153433, side: 'after' } }]

/** A record with every wall reading moved by `d` ms (the birth at another second, the same clock). */
const shiftWall = (r: SensitivityResult, d: number): SensitivityResult => ({
  ...r,
  birthWallMs: r.birthWallMs === null ? null : r.birthWallMs + d,
  facts: r.facts.map((f) => ({
    ...f,
    prevWallMs: f.prevWallMs === null ? null : f.prevWallMs + d,
    nextWallMs: f.nextWallMs === null ? null : f.nextWallMs + d,
    changes: f.changes?.map((c) => ({ ...c, wallMs: c.wallMs === null ? null : c.wallMs + d })) ?? null,
  })),
})

const text = (runs: SayRun[]): string => runs.map((r) => r.text).join('')

describe('gazetteer rows', () => {
  it('coordinates truncate to the arcminute with hemispheres', () => {
    expect(coordShortText(13.0878, 80.2785)).toBe('13°05′N 80°16′E')
    expect(coordShortText(-33.8688, -151.2093)).toBe('33°52′S 151°12′W')
    // 12.99999° is 12°59′, never 13°00′.
    expect(coordShortText(12.99999, 0)).toBe('12°59′N 0°00′E')
  })

  it('population: one decimal from a million, two from ten thousand, whole below; truncated', () => {
    expect(populationText(7088000)).toBe('pop. 7.0M')
    expect(populationText(7199999)).toBe('pop. 7.1M')
    expect(populationText(165000)).toBe('pop. 0.16M')
    expect(populationText(10000)).toBe('pop. 0.01M')
    expect(populationText(8400)).toBe('pop. 8,400')
    expect(populationText(0)).toBeNull()
    expect(populationText(undefined)).toBeNull()
  })

  it('a row reads `Tamil Nadu, India · Asia/Kolkata · pop. 7.1M`; the picked place does not repeat its parts', () => {
    const p: Place = { name: 'Chennai', admin1: 'Tamil Nadu', country: 'India', countryCode: 'IN', lat: 13.0878, lon: 80.2785, tz: 'Asia/Kolkata', population: 7100000 } as Place
    expect(placeSubText(p)).toBe('Tamil Nadu, India · Asia/Kolkata · pop. 7.1M')
    expect(placeSubText(p, 'devanagari')).toBe('Tamil Nadu, India · Asia/Kolkata · pop. ७.१M')
    expect(placeFullText(p)).toBe('Chennai, Tamil Nadu, India')
    expect(placeFullText({ name: 'Chennai, Tamil Nadu', admin1: 'Tamil Nadu', country: 'India', countryCode: 'IN' })).toBe('Chennai, Tamil Nadu, India')
    // No country name: the region name of the code.
    expect(placeFullText({ name: 'Paris', admin1: 'Île-de-France', countryCode: 'FR' } as Place)).toBe('Paris, Île-de-France, France')
     // The field, once picked, names the place as the chart header does (the one formatter: city, region, ISO country);
    // only the row's second line and the prose echoes spell the country out.
    expect(placeText(p)).toBe('Chennai, Tamil Nadu, IN')
  })

  it('the match is found ignoring case and diacritics, and maps back to the original characters', () => {
    expect(matchRun('Chennai', 'chen')).toEqual({ before: '', match: 'Chen', after: 'nai' })
    expect(matchRun('Bengaluru', 'galu')).toEqual({ before: 'Ben', match: 'galu', after: 'ru' })
    expect(matchRun('Mysuru', 'xyz')).toBeNull()
    expect(matchRun('Chennai', '  ')).toBeNull()
  })

  it('match counts read `3 offline matches`, `1 offline match`, `no offline match`', () => {
    expect(matchesText(3)).toBe('3 offline matches')
    expect(matchesText(1)).toBe('1 offline match')
    expect(matchesText(0)).toBe('no offline match')
    expect(matchesText(20, true)).toBe('20+ offline matches')
    expect(matchesText(1, true)).toBe('1+ offline matches')
  })
})

describe('before sunrise', () => {
  // The reference birth: 1987-08-22T23:22Z, the next sunrise 2447030.5213219174 (06:00:42 IST).
  const panchanga = { vara: { index: 6 as const, lord: 'Sa' as const, civilWeekday: 0 as const, differsFromCivil: true }, sun: { nextSunrise: 2447030.5213219174 } }

  it('is present when the vāra differs from the civil weekday and the next sunrise is after the birth', () => {
    const b = beforeSunrise(panchanga as never, 2447030.473605839)
    expect(b).toEqual({ minutes: 68, sunriseJd: 2447030.5213219174, vara: 6, civilWeekday: 0 })
    // the span grammar of the whole sheet (astro-core §1.4.8): it was `1h 08m`, a grammar of its own (QA W2A)
    expect(hoursMinutesText(b?.minutes ?? 0)).toBe('1\u00a0h 8\u00a0min')
  })

  it('is absent when the days agree or there is no next sunrise', () => {
    expect(beforeSunrise({ ...panchanga, vara: { ...panchanga.vara, differsFromCivil: false } } as never, 2447030.47)).toBeNull()
    expect(beforeSunrise({ ...panchanga, sun: { nextSunrise: null } } as never, 2447030.47)).toBeNull()
    expect(beforeSunrise({ ...panchanga, vara: null } as never, 2447030.47)).toBeNull()
  })

  it('formats spans and short dates, in the display’s numerals', () => {
    expect(hoursMinutesText(42)).toBe('42\u00a0min')
    expect(hoursMinutesText(0.5)).toBe('under 1\u00a0min')
    expect(hoursMinutesText(119.99)).toBe('1\u00a0h 59\u00a0min')
    expect(hoursMinutesText(120)).toBe('2\u00a0h')
    expect(hoursMinutesText(125.9)).toBe('2\u00a0h 5\u00a0min')
    expect(shortDateText({ year: 1987, month: 8, day: 23 })).toBe('Sun 23 Aug')
    expect(hoursMinutesText(68, 'devanagari')).toBe('१\u00a0h ८\u00a0min')
    expect(shortDateText({ year: 1987, month: 8, day: 23 }, 'devanagari')).toBe('Sun २३ Aug')
  })
})

describe('sensitivity strip', () => {
  const uMs = REF.uncertaintySec * 1000

  it('the D1 lane is one current stretch; the D9 lane has three, the middle one current', () => {
    const d1 = factOf(REF, 'lagna', 'D1')
    const d9 = factOf(REF, 'lagna', 'D9')
    expect(d1 && laneSegments(d1, uMs)).toEqual([{ from: -uMs, to: uMs, value: 3, current: true }])
    expect(d9 && laneSegments(d9, uMs)).toEqual([
      { from: -uMs, to: -705421, value: 7, current: false },
      { from: -705421, to: 153396, value: 8, current: true },
      { from: 153396, to: uMs, value: 9, current: false },
    ])
  })

  it('a lane the engine could not list (more than 16 changes) has no segments', () => {
    const many = fact({ fact: 'lagna', varga: 'D60', value: 1, status: 'unstable', changes: null })
    expect(laneSegments(many, uMs)).toBeNull()
    expect(windowChanges(many, uMs)).toBeNull()
    // The strip draws such a lane as one stretch across the window holding the birth but no one value: neutral, never
    // the birth's own value (the accent a holding lane wears).
    expect(birthValue({ value: null, current: true })).toBe(false)
    expect(birthValue({ value: 3, current: true })).toBe(true)
    expect(birthValue({ value: 3, current: false })).toBe(false)
  })

  it('a change exactly at −U is outside the window; one at +U is inside', () => {
    const f = fact({
      fact: 'lagna',
      varga: 'D9',
      value: 1,
      status: 'unstable',
      changes: [
        { atMs: -uMs, wallMs: BIRTH_WALL - uMs, from: 0, to: 1 },
        { atMs: uMs, wallMs: BIRTH_WALL + uMs, from: 1, to: 2 },
      ],
    })
    expect(windowChanges(f, uMs)?.map((c) => c.atMs)).toEqual([uMs])
    expect(laneSegments(f, uMs)).toEqual([
      { from: -uMs, to: uMs, value: 1, current: true },
      { from: uMs, to: uMs, value: 2, current: false },
    ])
  })

  it('window labels: 04:37 04:52 05:07; change labels carry seconds, truncated', () => {
    expect(windowLabels(REF)).toEqual({ from: '04:37', at: '04:52', to: '05:07' })
    // A birth with seconds: the window's ends carry them too (04:37 would misstate the window's start by 30 s).
    expect(windowLabels(shiftWall(REF, 30_000))).toEqual({ from: '04:37:30', at: '04:52:30', to: '05:07:30' })
    expect(windowLabels(shiftWall(REF, 42_600))).toEqual({ from: '04:37:42', at: '04:52:42', to: '05:07:42' })
    // A window of whole minutes and a half (U = 90 s) around a whole-minute birth: every reading to the second.
    expect(windowLabels({ ...REF, uncertaintySec: 90 })).toEqual({ from: '04:50:30', at: '04:52:00', to: '04:53:30' })
    expect(windowLabels({ ...REF, birthWallMs: null })).toBeNull()
    expect(wallClockText(556692014579)).toBe('04:40:14')
    expect(wallClockText(556692873396)).toBe('04:54:33')
    expect(wallClockText(556692873999, { seconds: false })).toBe('04:54')
  })

  it('every reading follows the display’s clock and numerals', () => {
    expect(wallClockText(556692014579, { clock: '12h' })).toBe('04:40:14 AM')
    expect(wallClockText(556692014579, { numerals: 'devanagari' })).toBe('०४:४०:१४')
    expect(windowLabels(REF, { clock: '12h' })).toEqual({ from: '04:37 AM', at: '04:52 AM', to: '05:07 AM' })
    expect(uncertaintyText(900, 'devanagari')).toBe('±१५\u00a0min')
    expect(spanText(153396, 'devanagari')).toBe('२\u00a0min ३३\u00a0s')
    expect(sensitivityCaution(REF, REF_WARN, 'devanagari')).toEqual({ what: 'varga', from: 'D9', edges: [{ varga: 'D9', span: '२\u00a0min ३३\u00a0s', side: 'after' }] })
    const runs = sensitivitySentence(REF, { ...names, clock: { clock: '12h', numerals: 'devanagari' } })
    expect(runs.filter((r) => r.kind === 'time').map((r) => r.text)).toEqual(['०४:४०:१४ AM', '०४:५४:३३ AM'])
    expect(text(runs).startsWith('Within ±१५\u00a0min ')).toBe(true)
  })

  it('across a clock change: the edge the clock never showed has no label, later changes carry their offset', () => {
    // 01:30 EST ± 60 min: 00:30 EST was shown, 02:30 never was (02:00 EST became 03:00 EDT).
    expect(windowEdgeClock(NY60, -1)).toBe('same')
    expect(windowEdgeClock(NY60, 1)).toBe('changed')
    expect(windowLabels(NY60)).toEqual({ from: '00:30', at: '01:30', to: null })
    expect(changedOffsetMinutes(NY60, -300, 1723141, 1615687123141)).toBeNull()
    expect(changedOffsetMinutes(NY60, -300, 2575863, 1615691575863)).toBe(-240)
    expect(wallClockText(1615691575863)).toBe('03:12:55')
    expect(text(sensitivitySentence(NY60, { ...names, offset: offsetName, birthOffsetMinutes: -300 }))).toBe(
      'Within ±60\u00a0min the Moon’s nakṣatra (Uttarabhādrapadā\u00a02) holds. The D1 Lagna does not: it is Vṛścika before 01:29:11. The navāṃśa Lagna does not: it changes 8 times, between 00:42:29 and 03:26:45 (UTC−04:00).',
    )
    // The reference birth's clock does not change: both edges are vouched for by a reading beyond them.
    expect([windowEdgeClock(REF60, -1), windowEdgeClock(REF60, 1)]).toEqual(['same', 'same'])
  })

  it('reads the uncertainty in whole minutes as the chips do, else exactly; spans as the chart’s banner does', () => {
    expect(uncertaintyText(900)).toBe('±15\u00a0min')
    expect(uncertaintyText(3600)).toBe('±60\u00a0min')
    // A Settings U that is not whole minutes is written exactly (it was `±1.5 min`, and `±6.6 min` for 400 s: 4 s short).
    expect(uncertaintyText(90)).toBe('±1\u00a0min 30\u00a0s')
    expect(uncertaintyText(400)).toBe('±6\u00a0min 40\u00a0s')
    expect(uncertaintyText((400 / 60) * 60)).toBe('±6\u00a0min 40\u00a0s')
    expect(uncertaintyText(45)).toBe('±45\u00a0s')
    expect(uncertaintyText(90, 'devanagari')).toBe('±१\u00a0min ३०\u00a0s')
    // astro-core §1.4.8 span: whole seconds, truncated; the non-zero parts of h, min and s. The sheet used to write
    // `2.5 min` / `4.4 min` where the chart's banner writes `2 min 33 s` / `4 min 28 s` (cross-screen review). Each
    // figure is bound to its unit by a no-break space, as the engine's span writes it, so `2` never ends a line.
    expect(spanText(153396)).toBe('2\u00a0min 33\u00a0s')
    expect(spanText(268453)).toBe('4\u00a0min 28\u00a0s')
    expect(spanText(70875)).toBe('1\u00a0min 10\u00a0s')
    expect(spanText(-38_927)).toBe('38\u00a0s')
    expect(spanText(59_999)).toBe('59\u00a0s')
    expect(spanText(60_000)).toBe('1\u00a0min')
    expect(spanText(3_600_000)).toBe('1\u00a0h')
    expect(spanText(3_723_999)).toBe('1\u00a0h 2\u00a0min 3\u00a0s')
    expect(spanText(3_603_000)).toBe('1\u00a0h 3\u00a0s')
    expect(spanText(999)).toBe('under 1\u00a0s')
    expect(spanText(0)).toBe('under 1\u00a0s')
    expect(spanText(5_000, 'devanagari')).toBe('५\u00a0s')
    expect(fromRecordedTimeText(-38_927)).toBe('38\u00a0s before the recorded time')
    expect(fromRecordedTimeText(153396)).toBe('2\u00a0min 33\u00a0s after the recorded time')
  })

  it('a span is the engine’s own span (one formatter for the sheet and the banner)', () => {
    let seed = 7
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const cases = [0, 1, 999, 1000, 1001, 59_999, 60_000, 60_999, 61_000, 3_599_999, 3_600_000, 3_600_999, 3_660_000, 21_600_000, 21_599_999]
    for (let i = 0; i < 2000; i++) cases.push(Math.floor(rnd() * 21_600_001), Math.floor(rnd() * 120_000))
    for (const ms of cases) expect(spanText(ms), `${ms} ms`).toBe(engineSpanText(ms))
  })

  it('a boundary under a minute before the birth: the caution says what the banner says (38 s), the strip its clock reading', () => {
    // New York 2021-11-07 01:30:00 (the e2e DST chart) at ±5 min: the D9 lagna changes 38.927 s before the birth. The
    // banner says "D9 38 s before" (astro-core §1.4.8: whole seconds, truncated) and the caution now says the same; it
    // said `38.9 s`, a second format for one distance. The strip labels the boundary 01:29:21, its wall reading
    // truncated to the second (the true instant is 01:29:21.073): both truncate the one instant.
    const birth = Date.UTC(2021, 10, 7, 1, 30, 0)
    const atMs = -38_927
    const d9 = fact({ fact: 'lagna', varga: 'D9', value: 2, prevMs: atMs, nextMs: 780_000, prevWallMs: birth + atMs, nextWallMs: birth + 780_000, status: 'unstable', changes: [{ atMs, wallMs: birth + atMs, from: 1, to: 2 }] })
    const s: SensitivityResult = { ...REF, uncertaintySec: 300, birthWallMs: birth, facts: [REF.facts[0]!, d9] }
    const warnings = sensitivityWarningsOf(s)
    expect(warnings.find((w) => w.code === 'VARGA_LAGNA_UNSTABLE')?.message).toBe('Varga Lagna changes within the ±5\u00a0min birth-time uncertainty: D9 38\u00a0s before')
    expect(wallClockText(birth + atMs)).toBe('01:29:21')
    expect(sensitivityCaution(s, warnings)).toEqual({ what: 'varga', from: 'D9', edges: [{ varga: 'D9', span: '38\u00a0s', side: 'before' }] })
    expect(text(cautionRuns(sensitivityCaution(s, warnings)!))).toBe(
      'Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 38\u00a0s before the recorded time.',
    )
  })

  it('a nakṣatra and its pada are bound by a no-break space (never `(Jyeṣṭhā` / `3)` across a line end)', () => {
    expect(padaText('Jyeṣṭhā', 3)).toBe('Jyeṣṭhā\u00a03')
    expect(padaText('Āśleṣā', 1, 'devanagari')).toBe('Āśleṣā\u00a0१')
    const runs = sensitivitySentence(REF, names) // the sheet's own pada (padaText over model/names)
    expect(runs.find((r) => r.kind === 'iast' && r.text.startsWith('Āśleṣā'))?.text).toBe('Āśleṣā\u00a01')
  })

  it('a UT1 instant is read on the engine’s UTC scale, by the shift the engine gave at the birth', () => {
    // The birth: jdUt (UT1) and its UTC instant 0.3 s earlier (DUT1 = +0.3 s); a sunrise of the same day moves as much.
    const birthJd = 2460000.25
    const utcIso = new Date((birthJd - 2440587.5) * 86_400_000 - 300).toISOString()
    const rise = 2460000.2
    expect((onUtcScale(rise, birthJd, utcIso) - rise) * 86_400_000).toBeCloseTo(-300, 1)
    expect(onUtcScale(rise, null, null)).toBe(rise)
    expect(onUtcScale(rise, birthJd, 'not an instant')).toBe(rise)
  })

  it('the sentence reads exactly as DESIGN §5 prints it for the reference birth', () => {
    const runs = sensitivitySentence(REF, names)
    expect(text(runs)).toBe(
      'Within ±15\u00a0min the D1 Lagna (Karka) and the Moon’s nakṣatra (Āśleṣā\u00a01) hold. The navāṃśa Lagna does not: it is Vṛścika before 04:40:14 and Makara after 04:54:33.',
    )
    expect(runs.filter((r) => r.kind === 'time').map((r) => r.text)).toEqual(['04:40:14', '04:54:33'])
    expect(runs.filter((r) => r.kind === 'iast').map((r) => r.text)).toEqual(['Karka', 'nakṣatra', 'Āśleṣā\u00a01', 'navāṃśa', 'Vṛścika', 'Makara'])
  })

  it('the caution names the D9 boundary as the banner does: 2 min 33 s after the recorded time', () => {
    const d9 = factOf(REF, 'lagna', 'D9')
    expect(d9 && nearestEdge(d9, 900_000)).toEqual({ marginMs: 153396, side: 'after' })
    const c = sensitivityCaution(REF, REF_WARN)
    expect(c).toEqual({ what: 'varga', from: 'D9', edges: [{ varga: 'D9', span: '2\u00a0min 33\u00a0s', side: 'after' }] })
    const runs = cautionRuns(c!)
    expect(text(runs)).toBe('Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 2\u00a0min 33\u00a0s after the recorded time.')
    expect(runs.filter((r) => r.kind === 'time').map((r) => r.text)).toEqual(['2\u00a0min 33\u00a0s'])
    // Without the engine's warning nothing is said of the varga lagnas (the caution follows the chart's banner).
    expect(sensitivityCaution(REF, [])).toBeNull()
  })

  it('the caution names every boundary the banner names, in its order and its words (Chennai 1980, ±5 min assumed)', () => {
    // The engine's banner for this very record, and the sheet's caution: "D9 4 min 28 s after, D10 1 min 10 s after"
    // and "the D9 lagna changes 4 min 28 s after the recorded time and the D10 lagna 1 min 10 s after". The sheet said
    // "only 1.1 min from a D10 boundary and 4.4 min from a D9 boundary": another unit style and another order.
    // The record's U is the Settings default (uncertaintySource 'settings'), which the banner calls "assumed" (astro-core
    // §1.4.8 W, changed 2026-12-09), as the sheet's sentence does.
    const banner = sensitivityWarningsOf(CH1980)
    expect(banner.map((w) => w.message)).toEqual(['Varga Lagna changes within the assumed ±5\u00a0min birth-time uncertainty: D9 4\u00a0min 28\u00a0s after, D10 1\u00a0min 10\u00a0s after'])
    expect(banner[0]?.data).toEqual(CH1980_WARN[0]?.data)
    expect(warnedVargaLagnas(CH1980, CH1980_WARN).map((f) => f.varga)).toEqual(['D9', 'D10'])
    const c = sensitivityCaution(CH1980, CH1980_WARN)
    expect(c).toEqual({
      what: 'varga',
      from: 'D9',
      edges: [
        { varga: 'D9', span: '4\u00a0min 28\u00a0s', side: 'after' },
        { varga: 'D10', span: '1\u00a0min 10\u00a0s', side: 'after' },
      ],
    })
    expect(text(cautionRuns(c!))).toBe(
      'Read D9 and finer vargas with caution until the time is confirmed — the D9 Lagna changes 4\u00a0min 28\u00a0s after the recorded time and the D10 Lagna 1\u00a0min 10\u00a0s after.',
    )
    // Only the D10 lagna moving: the advice starts at D10, one boundary named.
    const d10Only = { ...CH1980, facts: CH1980.facts.map((f) => (f.varga === 'D9' ? { ...f, status: 'stable' as const, changes: [] } : f)) }
    expect(sensitivityCaution(d10Only, CH1980_WARN)).toEqual({ what: 'varga', from: 'D10', edges: [{ varga: 'D10', span: '1\u00a0min 10\u00a0s', side: 'after' }] })
    // A warning naming a varga the record does not carry, or carrying no list, names nothing it cannot measure.
    expect(warnedVargaLagnas(CH1980, [{ code: 'VARGA_LAGNA_UNSTABLE', data: { vargas: 'D7' } }])).toEqual([])
    expect(warnedVargaLagnas(CH1980, [{ code: 'VARGA_LAGNA_UNSTABLE' }])).toEqual([])
    expect(warnedVargaLagnas(CH1980, [{ code: 'BOUNDARY_SIGN', data: { vargas: 'D9' } }])).toEqual([])
  })

  it('for any record the caution and the banner name the same boundaries, at the same distances, on the same sides', () => {
    // Seeded records around the window's ends (edges exactly at ±U, ties, an edge at the birth itself): the engine builds
    // its banner from the record (`sensitivityWarningsOf`), the sheet its caution from the same record; each boundary
    // the banner lists ("D9 4 min 28 s after") is the caution's (varga, span, side), in the banner's order.
    let seed = 11
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!
    const edgeAt = (uMs: number, sign: -1 | 1): number | null => {
      const r = rnd()
      if (r < 0.08) return null
      if (r < 0.16) return sign * uMs
      if (r < 0.2) return sign < 0 ? 0 : 1
      return sign * (sign < 0 ? Math.floor(rnd() * 2 * uMs) : 1 + Math.floor(rnd() * 2 * uMs))
    }
    const lagna = (varga: VargaKey, uMs: number, tie: boolean): SensitivityFact => {
      let prevMs = edgeAt(uMs, -1)
      let nextMs = edgeAt(uMs, 1)
      if (tie && nextMs !== null && nextMs > 0) prevMs = -nextMs
      if (prevMs === 0 && nextMs === 0) nextMs = 1
      const inWindow = (prevMs !== null && prevMs > -uMs) || (nextMs !== null && nextMs <= uMs)
      return fact({ fact: 'lagna', varga, value: 0, prevMs, nextMs, status: inWindow ? 'unstable' : 'stable' })
    }
    let named = 0
    for (let i = 0; i < 3000; i++) {
      const uSec = pick([1, 45, 90, 300, 400, 900, 1800, 3600, 21600])
      const uMs = uSec * 1000
      const d1Stable = rnd() < 0.7
      const d1 = d1Stable ? fact({ fact: 'lagna', varga: 'D1', value: 0, prevMs: -2 * uMs, nextMs: 2 * uMs, status: 'stable' }) : lagna('D1', uMs, rnd() < 0.1)
      const rec: SensitivityResult = { uncertaintySec: uSec, uncertaintySource: 'chart', birthWallMs: null, lagnaComputed: true, facts: [d1, lagna('D9', uMs, rnd() < 0.1), lagna('D10', uMs, rnd() < 0.1)] }
      for (const f of rec.facts) expect(nearestEdge(f, uMs)).toEqual(engineNearestEdge(f, uMs))
      const warnings = sensitivityWarningsOf(rec)
      const c = sensitivityCaution(rec, warnings)
      const sign = warnings.find((w) => w.code === 'BOUNDARY_SIGN')
      const varga = warnings.find((w) => w.code === 'VARGA_LAGNA_UNSTABLE')
      if (sign) {
        expect(c?.what).toBe('D1')
        if (c?.what === 'D1') expect(sign.message.endsWith(`: ${c.edge.span} ${c.edge.side} the recorded time`), sign.message).toBe(true)
        named++
      } else if (varga) {
        const listed = varga.message.slice(varga.message.indexOf(': ') + 2).split(', ')
        expect(c?.what).toBe('varga')
        if (c?.what === 'varga') {
          expect(c.edges.map((e) => `${e.varga} ${e.span} ${e.side}`)).toEqual(listed)
          expect(c.from).toBe(c.edges[0]?.varga)
        }
        named++
      } else expect(c).toBeNull()
    }
    expect(named).toBeGreaterThan(1000)
  })

  it('a window the chart does not record is said as the assumed one (the Settings default), never as the native’s own', () => {
    expect(text(sensitivitySentence(CH1980, names))).toBe(
      'Within the assumed ±5\u00a0min the D1 Lagna (Mīna) and the Moon’s nakṣatra (Dhaniṣṭhā\u00a04) hold. The navāṃśa Lagna does not: it becomes Tulā at 06:49:28.',
    )
    expect(text(sensitivitySentence({ ...CH1980, uncertaintySource: 'chart' }, names)).startsWith('Within ±5\u00a0min the D1 Lagna')).toBe(true)
  })

  it('a moving D1 lagna is the one the caution names', () => {
    const d1Moves: SensitivityResult = {
      ...REF,
      facts: REF.facts.map((f) =>
        f.varga === 'D1' ? { ...f, prevMs: -600_000, status: 'unstable', changes: [{ atMs: -600_000, wallMs: BIRTH_WALL - 600_000, from: 2, to: 3 }] } : f,
      ),
    }
    expect(sensitivityCaution(d1Moves, REF_WARN)).toEqual({ what: 'D1', edge: { varga: 'D1', span: '10\u00a0min', side: 'before' } })
    expect(text(cautionRuns(sensitivityCaution(d1Moves, REF_WARN)!))).toBe(
      'Read the Lagna and every varga with caution until the time is confirmed — the D1 Lagna changes 10\u00a0min before the recorded time.',
    )
    // The banner's own words for it: the same distance, the same side.
    expect(sensitivityWarningsOf(d1Moves).find((w) => w.code === 'BOUNDARY_SIGN')?.message).toBe('Lagna sign changes within the ±15\u00a0min birth-time uncertainty: 10\u00a0min before the recorded time')
    expect(text(sensitivitySentence(d1Moves, names))).toBe(
      'Within ±15\u00a0min the Moon’s nakṣatra (Āśleṣā\u00a01) holds. The D1 Lagna does not: it is Mithuna before 04:42:00. The navāṃśa Lagna does not: it is Vṛścika before 04:40:14 and Makara after 04:54:33.',
    )
  })

  it('an exact time says how long each value lasts, the nakṣatra and its pada each from its own fact, and gives no caution', () => {
    expect(sensitivityCaution(REF0, REF_WARN)).toBeNull()
    // The engine: the nakṣatra lasts until 03:14:27 the next day; its first pada until 07:07:26.
    expect(text(sensitivitySentence(REF0, names))).toBe(
      'The time is recorded as exact. The D1 Lagna (Karka) holds from 03:27:32 to 05:36:57, the Moon’s nakṣatra (Āśleṣā) from 00:23:50 to 03:14:27 (next day), its pāda (Āśleṣā\u00a01) from 00:23:50 to 07:07:26 and the navāṃśa Lagna (Dhanus) from 04:40:14 to 04:54:33.',
    )
    // Without the engine's nakṣatra fact the pāda is named as what it is (the quarter is `pāda` everywhere in the app; the
    // ārūḍha pada is another word).
    const padaOnly = { ...REF0, facts: REF0.facts.filter((f) => f.fact !== 'moonNakshatra') }
    expect(text(sensitivitySentence(padaOnly, names))).toContain('the Moon’s nakṣatra pāda (Āśleṣā\u00a01) from 00:23:50 to 07:07:26')
  })

  it('a pada that moves while its nakṣatra holds is said as such', () => {
    expect(factOf(PADA15, 'moonNakshatra')?.status).toBe('stable')
    expect(factOf(PADA15, 'moonPada')?.status).toBe('unstable')
    expect(text(sensitivitySentence(PADA15, names))).toBe(
      'Within ±15\u00a0min the D1 Lagna (Siṃha) and the Moon’s nakṣatra (Āśleṣā) hold. The Moon’s pāda does not: it becomes Āśleṣā\u00a02 at 07:07:26. The navāṃśa Lagna does not: it changes 3 times, between 06:45:55 and 07:13:02.',
    )
  })

  it('when nothing holds, the sentence names only the facts the engine reported', () => {
    const at = 1_200_000
    const moonMoves: SensitivityResult = {
      ...REF60,
      facts: REF60.facts.map((f) =>
        f.fact === 'moonNakshatra'
          ? { ...f, status: 'unstable', changes: [{ atMs: at, wallMs: BIRTH_WALL + at, from: 8, to: 9 }] }
          : f.fact === 'moonPada'
            ? { ...f, status: 'unstable', changes: [{ atMs: at, wallMs: BIRTH_WALL + at, from: 35, to: 36 }] }
            : f,
      ),
    }
    expect(text(sensitivitySentence(moonMoves, names))).toBe(
      'Within ±60\u00a0min none of the D1 Lagna, the Moon’s nakṣatra and the navāṃśa Lagna holds. The D1 Lagna: it becomes Siṃha at 05:36:57. The Moon’s nakṣatra: it becomes Maghā at 05:12:00. The navāṃśa Lagna: it changes 9 times, between 03:56:48 and 05:50:54.',
    )
    const noD1 = { ...moonMoves, facts: moonMoves.facts.filter((f) => f.varga !== 'D1') }
    expect(text(sensitivitySentence(noD1, names))).toMatch(/^Within ±60\u00a0min neither the Moon’s nakṣatra nor the navāṃśa Lagna holds\. /)
    // No lagna (lagnaComputed false, the polar rule): the sentence says, in the engine's words, that the lagna's windows
    // were not computed, before the Moon.
    const polar = { ...moonMoves, lagnaComputed: false, facts: moonMoves.facts.filter((f) => f.fact !== 'lagna') }
    expect(text(sensitivitySentence(polar, names))).toBe('Lagna stability windows are not computed this close to the pole. Within ±60\u00a0min the Moon’s nakṣatra does not hold: it becomes Maghā at 05:12:00.')
  })

  it('beyond the polar rule (Tromsø 69.65° N, the E12-X-W01 place) the lagna is said to be untested in the engine’s words, and the caution says why', () => {
    // The engine's record for Tromsø 1990-06-21 10:00 CEST ±15 min: lagnaComputed false, no lagna fact, and the chart's
    // SENSITIVITY_LAGNA_POLAR note ("Lagna stability windows are not computed this close to the pole: the Lagna can move
    // backwards or jump", astro-core §1.4.8).
    const wall = 645962400000
    const TROMSO: SensitivityResult = {
      uncertaintySec: 900,
      uncertaintySource: 'chart',
      birthWallMs: wall,
      lagnaComputed: false,
      facts: [
        { fact: 'moonSign', varga: null, value: 1, prevMs: -89248343, nextMs: 83138377, prevWallMs: 645873151657, nextWallMs: 646045538377, horizonMs: 129600000, status: 'stable', changes: [] },
        { fact: 'moonNakshatra', varga: null, value: 3, prevMs: -31717357, nextMs: 44791563, prevWallMs: 645930682643, nextWallMs: 646007191563, horizonMs: 129600000, status: 'stable', changes: [] },
        { fact: 'moonPada', varga: null, value: 13, prevMs: -12588352, nextMs: 6532868, prevWallMs: 645949811648, nextWallMs: 645968932868, horizonMs: 129600000, status: 'stable', changes: [] },
      ],
    }
    expect(text(sensitivitySentence(TROMSO, names))).toBe('Lagna stability windows are not computed this close to the pole. Within ±15\u00a0min the Moon’s nakṣatra (Rohiṇī\u00a02) holds.')
    // one wording across surfaces (W4, W17): the sentence opens with the engine's note up to its colon, and the caution
    // ends with the note's second half
    const note = sensitivityWarningsOf(TROMSO).find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR')!.message
    const [lead, tail] = note.split(': ')
    expect(text(sensitivitySentence(TROMSO, names)).startsWith(`${lead!}. `)).toBe(true)
    expect(sensitivityCaution(TROMSO, [])).toEqual({ what: 'polar' })
    expect(text(cautionRuns({ what: 'polar' }))).toBe('Read the Lagna and every varga with caution until the time is confirmed — this close to the pole the Lagna can move backwards or jump.')
    expect(text(cautionRuns({ what: 'polar' })).endsWith(`this close to the pole ${tail!}.`)).toBe(true)
    // An exact time: the sentence opens as usual, then the lagna, then the Moon; no caution (no window to read with care).
    const exact = { ...TROMSO, uncertaintySec: 0 }
    expect(text(sensitivitySentence(exact, names))).toMatch(/^The time is recorded as exact\. Lagna stability windows are not computed this close to the pole\. The Moon’s nakṣatra \(Rohiṇī\) holds from /)
    expect(sensitivityCaution(exact, [])).toBeNull()
    // No fact at all: the lagna's note alone.
    expect(text(sensitivitySentence({ ...TROMSO, facts: [] }, names))).toBe('Lagna stability windows are not computed this close to the pole.')
    // Below the polar rule (Rovaniemi 66.50° N computes its lagna facts) nothing of this is said.
    expect(text(sensitivitySentence(REF, names))).not.toMatch(/pole/)
  })

  it('more than 16 changes are said as such', () => {
    const busy: SensitivityResult = { ...REF, facts: REF.facts.map((f) => (f.varga === 'D9' ? { ...f, status: 'unstable', changes: null } : f)) }
    expect(text(sensitivitySentence(busy, names))).toContain('The navāṃśa Lagna does not: it changes more than 16 times.')
  })

  it('change labels are offered nearest the birth first, then the first and the last, then by distance', () => {
    const d9 = factOf(REF60, 'lagna', 'D9')
    const cs = d9 ? windowChanges(d9, 3_600_000) : null
    expect(cs?.length).toBe(9)
    // 04:40:14 (nearest before), 04:54:33 (nearest after), 03:56:48 (first), 05:50:54 (last), then 05:08:46, …
    expect(changeRanks(cs?.map((c) => c.atMs) ?? [])).toEqual([2, 7, 5, 0, 1, 4, 6, 8, 3])
    expect(changeRanks([])).toEqual([])
    expect(changeRanks([500])).toEqual([0])
  })

  // The strip's axis for the reference ±60 min, as Sensitivity lays it out: the strip's own X(), the measured width of
  // `04:40:14` at 10 px 600 (43 CSS px) and its spacing. The window row is drawn under the change rows (`windowLine`).
  const AXIS = { gap: 6, clear: 3, tickHalf: 0.75 }
  function axisOf(rec: SensitivityResult, W: number): { marks: AxisMark[][]; times: string[][] } {
    const u = rec.uncertaintySec * 1000
    const X = (ms: number): number => Math.round(((ms + u) / (2 * u)) * (W - 1) + 0.5) + 0.5
    const d1 = factOf(rec, 'lagna', 'D1')
    const d9 = factOf(rec, 'lagna', 'D9')
    const d1cs = (d1 && windowChanges(d1, u)) ?? []
    // Every D9 change in the D9 row, one at a D1 change's instant too (`twin`: its tick starts under the D1 change's
    // label; QA W2A item 5, which found 05:36:57 missing from the D9 row when the D1 row drew it once for both).
    const d9cs = (d9 && windowChanges(d9, u)) ?? []
    const rows = [d1cs, d9cs]
    const marks = rows.map((cs, k) => {
      const ranks = changeRanks(cs.map((c) => c.atMs))
      // The bounds of the birth's own stretch, from each lagna's own changes.
      const bounds = birthBounds(cs.map((c) => c.atMs))
      return cs.map((c, i): AxisMark => {
        const twin = k === 1 ? d1cs.findIndex((d) => d.atMs === c.atMs) : -1
        return { x: X(c.atMs), w: 43, rank: ranks[i] ?? i, bound: bounds[i] === true, ...(twin >= 0 ? { twin } : {}) }
      })
    })
    return { marks, times: rows.map((cs) => cs.map((c) => (c.wallMs === null ? '' : wallClockText(c.wallMs)))) }
  }
  const refAxis = (W: number): { marks: AxisMark[][]; times: string[][] } => axisOf(REF60, W)

  /** DESIGN §4.7's lanes rules, checked on a laid-out axis. */
  function axisRules(lay: AxisRowLayout[], marks: AxisMark[][], W: number): void {
    const placed = lay.flatMap((r, k) => r.labels.map((l, i) => ({ l, m: marks[k]![i]!, row: k })))
    const labels = placed.filter((p): p is { l: AxisLabel; m: AxisMark; row: number } => p.l !== null)
    for (const [i, a] of labels.entries()) {
      // Inside the strip (a px of the ends' slack), on its row's lines, anchored at its own tick.
      expect(a.l.x0).toBeGreaterThanOrEqual(-1)
      expect(a.l.x1).toBeLessThanOrEqual(W + 1)
      const row = lay[a.row]!
      expect(a.l.line).toBeGreaterThanOrEqual(row.first)
      expect(a.l.line).toBeLessThan(row.first + row.lines)
      const at = a.l.anchor === 'middle' ? (a.l.x0 + a.l.x1) / 2 : a.l.anchor === 'start' ? a.l.x0 : a.l.x1
      expect(Math.abs(at - a.m.x)).toBeLessThanOrEqual(1)
      expect(a.l.tx).toBe(a.l.anchor === 'middle' ? a.m.x : a.l.anchor === 'start' ? a.l.x0 : a.l.x1)
      // No two labels on a line within the gap.
      for (const b of labels.slice(i + 1)) if (b.l.line === a.l.line) expect(a.l.x1 + AXIS.gap <= b.l.x0 || b.l.x1 + AXIS.gap <= a.l.x0).toBe(true)
      // Every label lies above the window row, so no tick (which ends above its own label) reaches it.
      expect(a.l.line).toBeLessThan(windowLine(lay))
    }
    // No tick runs through a change label: every tick (labelled or a stub) is clear of every label on a line above the
    // tick's own end (a stub ends above the axis's first line). A change at its twin's instant (`twin`, in the row above)
    // whose twin has a label starts under that label (`under`), so it crosses only the lines below it; its own label is
    // stacked right under the twin's (the next line, the same box: no tick) or two lines down at least, so the tick
    // between them is a line long, never a 2 px dash (QA W2A item 5).
    for (const p of placed) {
      const end = p.l ? p.l.line : 0
      const twin = p.m.twin !== undefined ? (lay[p.row - 1]?.labels[p.m.twin] ?? null) : null
      const from = p.l && twin ? twin.line : -1
      if (p.l && twin) {
        if (end === twin.line + 1) expect([p.l.anchor, p.l.tx, p.l.x0, p.l.x1]).toEqual([twin.anchor, twin.tx, twin.x0, twin.x1])
        else expect(end).toBeGreaterThanOrEqual(twin.line + 2)
      }
      for (const q of labels) {
        if (q === p || q.l.line >= end || q.l.line <= from) continue
        expect(p.m.x + AXIS.tickHalf > q.l.x0 - AXIS.clear && p.m.x - AXIS.tickHalf < q.l.x1 + AXIS.clear).toBe(false)
      }
    }
    // The rows follow each other. A row's name is centred on its lines (it was set on one of them, and a second line of
    // labels read as an unnamed row); a row with changes it cannot label takes two lines at least, for `+n more` under
    // its name.
    // Every change of a row is drawn in it (a label or a stub), and each row says where its ticks start (`under`: its
    // twin's label line, or null from the lanes), which the strip draws from.
    lay.forEach((r, k) => {
      expect(r.first).toBe(k === 0 ? 0 : lay[k - 1]!.first + lay[k - 1]!.lines)
      expect(r.labels.length).toBe(marks[k]!.length)
      expect(r.hidden).toBe(r.labels.filter((l) => l === null).length)
      expect(r.lines).toBeGreaterThanOrEqual(r.hidden > 0 ? 2 : 1)
      expect(r.under).toEqual(marks[k]!.map((m) => (m.twin !== undefined ? (lay[k - 1]?.labels[m.twin]?.line ?? null) : null)))
    })
  }

  /**
   * The last row's ladder labels the most it can: no stub could take a label where it stands (centred on its tick, or
   * at either end of it, on either of the row's lines) without breaking a rule. The rules, independently of the
   * ladder: inside the strip; a gap from every label of its line; its tick (from the lanes, or from under its twin's
   * label: stacked right under it, the same box, or two lines down at least) clear of every label on the lines it
   * crosses; and no tick crossing its line through it.
   */
  function noStubCouldBeLabelled(lay: AxisRowLayout[], marks: AxisMark[][], W: number): string[] {
    const k = lay.length - 1
    const row = lay[k]
    if (!row) return []
    const labels = lay.flatMap((r, j) => r.labels.flatMap((l, i) => (l ? [{ l, m: marks[j]![i]!, row: j }] : [])))
    const touch = (x: number, a: number, b: number): boolean => x + AXIS.tickHalf > a - AXIS.clear && x - AXIS.tickHalf < b + AXIS.clear
    // The labelled ticks and the lines each crosses (from: the last line above its start).
    const ticks = labels.map((p) => {
      const twin = p.m.twin !== undefined ? (lay[p.row - 1]?.labels[p.m.twin] ?? null) : null
      return { x: p.m.x, from: twin ? twin.line : -1, to: p.l.line }
    })
    const out: string[] = []
    marks[k]!.forEach((m, i) => {
      if (row.labels[i] !== null || !(m.w <= W)) return
      const twin = m.twin !== undefined ? (lay[k - 1]?.labels[m.twin] ?? null) : null
      const from = twin ? twin.line : -1
      const boxes = [
        [m.x - m.w / 2, m.x + m.w / 2],
        [m.x - AXIS.tickHalf, m.x - AXIS.tickHalf + m.w],
        [m.x + AXIS.tickHalf - m.w, m.x + AXIS.tickHalf],
      ] as const
      for (const line of [row.first, row.first + 1]) {
        for (const [k2, [a, b]] of boxes.entries()) {
          if (twin && (line < twin.line + 1 || (line === twin.line + 1 && ['middle', 'start', 'end'][k2] !== twin.anchor))) continue
          if (a < -1 || b > W + 1) continue
          if (labels.some((q) => q.l.line === line && !(b + AXIS.gap <= q.l.x0 || q.l.x1 + AXIS.gap <= a))) continue
          if (labels.some((q) => q.l.line > from && q.l.line < line && touch(m.x, q.l.x0, q.l.x1))) continue
          if (ticks.some((t) => t.from < line && t.to > line && touch(t.x, a, b))) continue
          out.push(`stub at x ${m.x} could be labelled on line ${line} at [${a.toFixed(1)}, ${b.toFixed(1)}]`)
        }
      }
    })
    return out
  }

  it('the axis ladder labels all ten changes of ±60 min in the side column, the coincident D1 and D9 change in each row', () => {
    // 315: the side column at 1440 and at 1280 (399 less the row names' 84), now that no gutter narrows the strip.
    // The D9 change at the D1 change's instant, 05:36:57, is drawn in the D9 row too (it was drawn once, in the D1 row,
    // and the D9 row read as if the D9 lagna held through it; QA W2A item 5), so the D9 row has nine changes, 37 px
    // apart, and labels all nine on its two lines. (A narrower strip, 279 px, labelled the eight it then had; nine at
    // 33 px cannot all be labelled there, and the next test holds it to the rules.)
    for (const W of [315]) {
      const { marks, times } = refAxis(W)
      expect(times).toEqual([['05:36:57'], ['03:56:48', '04:11:21', '04:25:50', '04:40:14', '04:54:33', '05:08:46', '05:22:54', '05:36:57', '05:50:54']])
      expect(marks[1]![7]!.twin).toBe(0)
      const lay = layoutAxis(marks, { width: W, ...AXIS })
      axisRules(lay, marks, W)
      expect(lay.map((r) => [r.first, r.lines, r.hidden])).toEqual([
        [0, 1, 0],
        [1, 2, 0],
      ])
      // The twin's label stands right under the D1 label (line 0), on line 1, in the same box: a column of the two.
      expect(lay[1]!.under).toEqual([null, null, null, null, null, null, null, 0, null])
      expect(lay[1]!.labels[7]).toMatchObject({ line: 1, anchor: lay[0]!.labels[0]!.anchor, x0: lay[0]!.labels[0]!.x0 })
      // The window row under them: line 3.
      expect(windowLine(lay)).toBe(3)
    }
  })

  it('generated axes keep the rules, every change in its own row, a D9 change at a D1 change’s instant included (400 seeded strips)', () => {
    // Strips 150–619 px wide; 0–3 D1 changes and 0–14 D9 changes anywhere in the window, two in five D1 changes with a
    // D9 change at their instant (the same pixel: the strip's own test for one instant); labels 38–52 px. The bounds
    // and ranks as the strip gives them.
    let seed = 2025
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    const runs: { lay: AxisRowLayout[]; marks: AxisMark[][]; W: number }[] = []
    const stubs: string[] = []
    let twins = 0
    let twinsUnder = 0
    for (let n = 0; n < 400; n++) {
      const W = 150 + Math.floor(rnd() * 470)
      const X = (t: number): number => Math.round(((t + 1) / 2) * (W - 1) + 0.5) + 0.5
      const distinct = (ts: number[]): number[] => [...new Map(ts.map((t) => [X(t), t])).values()].sort((a, b) => a - b)
      const t1 = distinct(Array.from({ length: Math.floor(rnd() * 4) }, () => rnd() * 2 - 1))
      const t9 = distinct([...Array.from({ length: Math.floor(rnd() * 15) }, () => rnd() * 2 - 1), ...t1.filter(() => rnd() < 0.4)])
      const rows = [t1, t9].filter((ts) => ts.length > 0)
      const marks = rows.map((ts, k) => {
        const ranks = changeRanks(ts)
        const bounds = birthBounds(ts)
        return ts.map((t, i): AxisMark => {
          const twin = k === 1 ? rows[0]!.findIndex((d) => X(d) === X(t)) : -1
          return { x: X(t), w: 38 + rnd() * 14, rank: ranks[i] ?? i, bound: bounds[i] === true, ...(twin >= 0 ? { twin } : {}) }
        })
      })
      // A twin's time is its twin's, in tabular figures: the same width.
      marks[1]?.forEach((m) => {
        if (m.twin !== undefined) m.w = marks[0]![m.twin]!.w
      })
      const lay = layoutAxis(marks, { width: W, ...AXIS })
      runs.push({ lay, marks, W })
      stubs.push(...noStubCouldBeLabelled(lay, marks, W).map((s) => `#${n} (W ${W}): ${s}`))
      marks[1]?.forEach((m, i) => {
        if (m.twin === undefined) return
        twins++
        if (lay[0]!.labels[m.twin] && lay[1]!.labels[i]) twinsUnder++
      })
    }
    // The generator reaches the case: many twins, most labelled under their twin's label.
    expect(twins).toBeGreaterThan(100)
    expect(twinsUnder).toBeGreaterThan(50)
    expect(stubs).toEqual([])
    for (const r of runs) axisRules(r.lay, r.marks, r.W)
  })

  it('a strip too narrow for every label keeps the rules, and counts the changes it leaves as stubs', () => {
    // 279: one stub, and it is not the twin, whose stub would stand on the D1 row's tick, unseen: 05:36:57 stands under
    // the D1 row's label.
    const narrow = layoutAxis(refAxis(279).marks, { width: 279, ...AXIS })
    axisRules(narrow, refAxis(279).marks, 279)
    expect(narrow.map((r) => [r.first, r.lines, r.hidden])).toEqual([
      [0, 1, 0],
      [1, 2, 1],
    ])
    expect(narrow[1]!.labels[7]).toMatchObject({ line: 1, anchor: narrow[0]!.labels[0]!.anchor, x0: narrow[0]!.labels[0]!.x0 })
    for (const W of [200, 150]) {
      const { marks } = refAxis(W)
      const lay = layoutAxis(marks, { width: W, ...AXIS })
      axisRules(lay, marks, W)
      expect(lay[1]!.hidden).toBeGreaterThan(0)
      // Nearest the birth first: 04:40:14 and 04:54:33 keep their labels.
      expect(lay[1]!.labels[3]).not.toBeNull()
      expect(lay[1]!.labels[4]).not.toBeNull()
    }
  })

  /**
   * The engine's record for Oslo, 21 Mar 2000 08:00 CET ±60 min (59.91273° N, 10.74609° E; default settings): the D1
   * lagna changes twice, the D9 lagna fifteen times, two of them with the D1. The birth's own D9 sign (Mithuna) runs from
   * 07:59:09 to 08:08:25 (an independent Swiss Ephemeris search gives 08:08:25.65).
   */
  const OSLO8: SensitivityResult = {
    uncertaintySec: 3600,
    uncertaintySource: 'chart',
    birthWallMs: 953625600000,
    lagnaComputed: true,
    facts: [
      fact({
        fact: 'lagna',
        varga: 'D1',
        value: 1,
        prevMs: -2203190,
        nextMs: 2502631,
        prevWallMs: 953623396810,
        nextWallMs: 953628102631,
        status: 'belowResolution',
        changes: [
          { atMs: -2203190, wallMs: 953623396810, from: 0, to: 1 },
          { atMs: 2502631, wallMs: 953628102631, from: 1, to: 2 },
        ],
      }),
      fact({
        fact: 'lagna',
        varga: 'D9',
        value: 2,
        prevMs: -50886,
        nextMs: 505361,
        prevWallMs: 953625549114,
        nextWallMs: 953626105361,
        status: 'belowResolution',
        changes: [
          { atMs: -3409707, wallMs: 953622190293, from: 4, to: 5 },
          { atMs: -3137800, wallMs: 953622462200, from: 5, to: 6 },
          { atMs: -2847891, wallMs: 953622752109, from: 6, to: 7 },
          { atMs: -2537342, wallMs: 953623062658, from: 7, to: 8 },
          { atMs: -2203190, wallMs: 953623396810, from: 8, to: 9 },
          { atMs: -1842129, wallMs: 953623757871, from: 9, to: 10 },
          { atMs: -1450500, wallMs: 953624149500, from: 10, to: 11 },
          { atMs: -1024307, wallMs: 953624575693, from: 11, to: 0 },
          { atMs: -559264, wallMs: 953625040736, from: 0, to: 1 },
          { atMs: -50886, wallMs: 953625549114, from: 1, to: 2 },
          { atMs: 505361, wallMs: 953626105361, from: 2, to: 3 },
          { atMs: 1113852, wallMs: 953626713852, from: 3, to: 4 },
          { atMs: 1778537, wallMs: 953627378537, from: 4, to: 5 },
          { atMs: 2502631, wallMs: 953628102631, from: 5, to: 6 },
          { atMs: 3288310, wallMs: 953628888310, from: 6, to: 7 },
        ],
      }),
      fact({ fact: 'moonNakshatra', value: 12, prevMs: -69177239, nextMs: 17070501, prevWallMs: 953556422761, nextWallMs: 953642670501, horizonMs: 129600000, status: 'stable' }),
      fact({ fact: 'moonPada', value: 51, prevMs: -4669586, nextMs: 17070501, prevWallMs: 953620930414, nextWallMs: 953642670501, horizonMs: 129600000, status: 'stable' }),
    ],
  }

  it('the bounds of the birth’s own stretch are the changes nearest at or before it and nearest after it', () => {
    expect(birthBounds([-5, 3, -1, 8])).toEqual([false, true, true, false])
    // A change at the birth's own instant gives the birth its value: it begins the stretch.
    expect(birthBounds([0, 4, 9])).toEqual([true, true, false])
    expect(birthBounds([2, 5])).toEqual([true, false])
    expect(birthBounds([-9, -2])).toEqual([false, true])
    expect(birthBounds([])).toEqual([])
  })

  it('a crowded row labels the changes that begin and end the birth’s own sign before any other (Oslo 08:00 ±60 min)', () => {
    for (const W of [315, 279]) {
      const { marks, times } = axisOf(OSLO8, W)
      expect(times[0]).toEqual(['07:23:16', '08:41:42'])
      // Every D9 change in its row, the two at a D1 change's instant (07:23:16, 08:41:42) too.
      expect(times[1]).toEqual(['07:03:10', '07:07:42', '07:12:32', '07:17:42', '07:23:16', '07:29:17', '07:35:49', '07:42:55', '07:50:40', '07:59:09', '08:08:25', '08:18:33', '08:29:38', '08:41:42', '08:54:48'])
      expect(marks[1]!.flatMap((m, i) => (m.twin !== undefined ? [[i, m.twin]] : []))).toEqual([
        [4, 0],
        [13, 1],
      ])
      expect(marks.map((r) => r.flatMap((m, i) => (m.bound ? [times[marks.indexOf(r)]![i]] : [])))).toEqual([['07:23:16', '08:41:42'], ['07:59:09', '08:08:25']])
      const lay = layoutAxis(marks, { width: W, ...AXIS })
      axisRules(lay, marks, W)
      // Both ends of the birth's D9 sign (Mithuna, 07:59:09 to 08:08:25) and of its D1 sign keep their labels; the
      // changes left as stubs are farther from the birth.
      const d9 = lay[1]!
      expect(d9.labels[9]).not.toBeNull()
      expect(d9.labels[10]).not.toBeNull()
      expect(lay[0]!.labels.every((l) => l !== null)).toBe(true)
      expect(d9.hidden).toBeGreaterThan(0)
    }
  })

  it('side-by-side slivers whose labels do not all fit are named once, as a run (Oslo 08:00 ±60 min: Le–Aq)', () => {
    // The D9 lane at W 315 as the strip draws it: a stretch under 18 px (a 9 px name, 11 px, and its air) is a sliver; names are
    // measured here at 5 px a character (the strip measures them in the face it draws).
    const W = 315
    const u = 3_600_000
    const X = (ms: number): number => ((ms + u) / (2 * u)) * (W - 1) + 0.5
    const birthX = Math.round(X(0)) + 0.5
    const d9 = factOf(OSLO8, 'lagna', 'D9')
    const segs = (d9 && laneSegments(d9, u)) ?? []
    const SG = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const stretches = segs.map((g, index) => ({ a: X(g.from), b: X(g.to), text: SG[g.value ?? 0]!, current: g.current, own: g.current, index }))
    const slivers = stretches.filter((x) => x.b - x.a < 18)
    expect(slivers.map((x) => x.text)).toEqual(['Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Sc'])
    const measure = (t: string): number => 5 * [...t].length
    const geo = { width: W, gap: 6, clear: 3, birthX, tickHalf: 0.75 }
    const labels = sliverLabels(slivers, geo, measure)
    // The run of seven is named once, centred under it; the last sliver, alone at the window's end, under its own.
    expect(labels.map((l) => l?.text ?? null)).toEqual(['Le–Aq', null, null, null, null, null, null, 'Sc'])
    const run = labels[0]!.box
    expect(run.anchor).toBe('middle')
    expect(run.tx).toBeCloseTo((slivers[0]!.a + slivers[6]!.b) / 2, 9)
    expect(labels[7]!.box.tx).toBeCloseTo((slivers[7]!.a + slivers[7]!.b) / 2, 9)
    // Slivers whose own labels all fit keep them: no run is named where nothing collides.
    const wide = [0, 1].map((k) => ({ a: 20 * k, b: 20 * k + 20, text: SG[k]!, current: false, own: false, index: k }))
    expect(sliverLabels(wide, geo, measure).map((l) => l?.text ?? null)).toEqual(['Ar', 'Ta'])
    // Three that collide make a run, named by its ends.
    const tight = [0, 1, 2].map((k) => ({ a: 40 + 9 * k, b: 49 + 9 * k, text: SG[k]!, current: false, own: false, index: k }))
    expect(sliverLabels(tight, geo, measure).map((l) => l?.text ?? null)).toEqual(['Ar–Ge', null, null])
    // The birth's own stretch is never folded into a run: it and its neighbour are offered alone, the birth's first (its
    // label is never `Ar–Ta`). The birth line splits it (159–168 at 163.5), so its label sits beside the line, 3 px from
    // its foot, and the neighbour's, centred under 150–159, would come within 6 px of it: it is dropped (named in its
    // title), never the birth's. (This case once put the birth line at 180, outside the birth's own stretch.)
    const own = [0, 1].map((k) => ({ a: 150 + 9 * k, b: 159 + 9 * k, text: SG[k]!, current: k === 1, own: k === 1, index: k }))
    const ownLabels = sliverLabels(own, { ...geo, birthX: 163.5 }, measure)
    expect(ownLabels.map((l) => l?.text ?? null)).toEqual([null, 'Ta'])
    expect(ownLabels[1]!.box).toEqual({ x0: 149.7, x1: 159.7, anchor: 'end', tx: 159.7 })
  })

  /**
   * The engine's D9 record for Chennai, 23 Aug 1987 08:00 IST ±60 min (13.08784° N, 80.27847° E, 14 m; default
   * settings): the birth's own D9 sign, Kumbha, runs from 07:53:25 to 08:06:51 (an independent Swiss Ephemeris search
   * gives 07:53:25.33 and 08:06:51.16), 34 px of the 315 px strip, and the birth line splits it into 17.5 and 16.2 px.
   */
  const CH0800_D9: SensitivityFact = fact({
    fact: 'lagna',
    varga: 'D9',
    value: 10,
    prevMs: -394211,
    nextMs: 411617,
    prevWallMs: 556703605789,
    nextWallMs: 556704411617,
    status: 'belowResolution',
    changes: [
      { atMs: -2817776, wallMs: 556701182224, from: 6, to: 7 },
      { atMs: -2008269, wallMs: 556701991731, from: 7, to: 8 },
      { atMs: -1200624, wallMs: 556702799376, from: 8, to: 9 },
      { atMs: -394211, wallMs: 556703605789, from: 9, to: 10 },
      { atMs: 411617, wallMs: 556704411617, from: 10, to: 11 },
      { atMs: 1217515, wallMs: 556705217515, from: 11, to: 0 },
      { atMs: 2024134, wallMs: 556706024134, from: 0, to: 1 },
      { atMs: 2832119, wallMs: 556706832119, from: 1, to: 2 },
    ],
  })

  it('the birth’s own stretch is always named: beside the birth line when the line leaves neither half room (Chennai 08:00 ±60 min, D9 Aq)', () => {
    // The lane as the strip lays it at W 315 (birth line at 158.5): a stretch is a sliver when its label (9 px, 600 for the
    // birth's own value; measured here at 6 px a character, as Inter draws `Aq`) with 2 px of air and 1 px inset each
    // side fits neither the stretch nor, for the birth's own, either half beside the line.
    const W = 315
    const u = 3_600_000
    const X = (ms: number): number => ((ms + u) / (2 * u)) * (W - 1) + 0.5
    const birthX = Math.round(X(0)) + 0.5
    expect(birthX).toBe(158.5)
    const SG = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const measure = (t: string): number => 6 * [...t].length
    const segs = laneSegments(CH0800_D9, u) ?? []
    const stretches = segs.map((g, index) => ({ a: X(g.from), b: X(g.to), text: SG[g.value ?? 0]!, current: g.current, own: g.current, index }))
    const rooms = (x: (typeof stretches)[number]): number[] => (x.current ? [birthX - 0.75 - x.a, x.b - birthX - 0.75] : [x.b - x.a])
    const slivers = stretches.filter((x) => rooms(x).every((r) => r < measure(x.text) + 2 * (2 + 1)))
    // Only the birth's own stretch is a sliver: its 34.1 px ring (as drawn: x 140.8) is split into 17.5 and 16.2 px.
    expect(slivers.map((x) => x.text)).toEqual(['Aq'])
    const aq = slivers[0]!
    expect(aq.current).toBe(true)
    expect(Math.round(aq.a * 10) / 10 + 0.5).toBe(140.8)
    expect(Math.round((aq.b - aq.a - 1) * 10) / 10).toBe(34.1)
    const [label] = sliverLabels(slivers, { width: W, gap: 6, clear: 3, birthX, tickHalf: 0.75 }, measure)
    // Named, in the wider half (before the line), ending 3 px from the line's foot (157.75), under its own stretch.
    expect(label?.text).toBe('Aq')
    expect(label!.box.anchor).toBe('end')
    expect(birthX - 0.75 - label!.box.x1).toBeGreaterThanOrEqual(3)
    expect(birthX - 0.75 - label!.box.x1).toBeLessThan(3.1)
    expect(label!.box.x0).toBeGreaterThanOrEqual(aq.a)
    // Centred under the stretch (157.9) the label stood on the line's foot: the reason it was dropped.
    expect(Math.abs((aq.a + aq.b) / 2 - birthX)).toBeLessThan(6 + 0.75)
    // The wider half after the line: the label starts 3 px after the foot (rounded away from the line, never nearer).
    const mirrored = sliverLabels([{ ...aq, a: 2 * birthX - aq.b, b: 2 * birthX - aq.a }], { width: W, gap: 6, clear: 3, birthX, tickHalf: 0.75 }, measure)[0]!
    expect(mirrored.box).toMatchObject({ anchor: 'start', tx: 162.3, x0: 162.3 })
    // A neighbouring sliver never takes the place beside the line: the birth's own label is placed first (162.3–174.3),
    // and the next stretch's, centred under 170–178, would come within 6 px of it, so that one keeps its title only.
    // (Before, the birth's label stood on the foot and was dropped, and the neighbour's was drawn.)
    const crowd = [
      { a: 150, b: 170, text: 'Aq', current: true, own: true, index: 0 },
      { a: 170, b: 178, text: 'Pi', current: false, own: false, index: 1 },
    ]
    expect(sliverLabels(crowd, { width: W, gap: 6, clear: 3, birthX, tickHalf: 0.75 }, measure).map((l) => l?.text ?? null)).toEqual(['Aq', null])
    // No room on either side of the strip (a label wider than half the strip): unnamed, said in its title only.
    expect(sliverLabels([{ ...aq, text: 'x'.repeat(30) }], { width: W, gap: 6, clear: 3, birthX, tickHalf: 0.75 }, measure)).toEqual([null])
  })

  it('a window end the clock may not have shown is said as its distance from the birth', () => {
    expect(windowEndText(3600, -1)).toBe('−60\u00a0min')
    expect(windowEndText(3600, 1)).toBe('+60\u00a0min')
    // A U that is not whole minutes is written exactly, as `uncertaintyText` writes it (it was `−1.5 min`).
    expect(windowEndText(90, -1)).toBe('−1\u00a0min 30\u00a0s')
    expect(windowEndText(900, 1, 'devanagari')).toBe('+१५\u00a0min')
  })

  it('a reserved box (the birth’s own time on the window row) is never overprinted', () => {
    const placed = placeRowLabels(
      [
        { x: 0, w: 28, rank: 0 },
        { x: 150, w: 28, rank: 1 },
        { x: 300, w: 28, rank: 2 },
      ],
      300,
      6,
      [[140, 170]],
    )
    expect(placed.map((p) => p?.anchor ?? null)).toEqual(['start', null, 'end'])
    expect(placeRowLabels([{ x: 10, w: 400, rank: 0 }], 300, 6)).toEqual([null])
  })

  it('the change rows start on line 0 and the window row lies under them, so no tick reaches a window label', () => {
    // 1980-03-15 06:45 Chennai ±5 min: one D9 change, 06:49:28, at x 298.5 of 315: its label on line 0, ending at its
    // tick; the window row (`06:40 06:45 06:50`, every one drawn) on line 1.
    const W = 315
    const lay = layoutAxis([[{ x: 298.5, w: 44.2, rank: 0 }]], { width: W, ...AXIS })
    expect(lay.map((r) => [r.first, r.lines, r.hidden])).toEqual([[0, 1, 0]])
    expect(lay[0]!.labels[0]).toMatchObject({ line: 0, anchor: 'end' })
    expect(windowLine(lay)).toBe(1)
    // A change under the birth's reading has nothing to avoid: its label too sits on line 0, centred on its tick.
    const under = layoutAxis([[{ x: 160, w: 44.2, rank: 0 }]], { width: W, ...AXIS })
    expect(under[0]!.labels[0]).toMatchObject({ line: 0, anchor: 'middle', tx: 160 })
    // Nothing changes inside the window: the window row is the axis's only line.
    expect(windowLine(layoutAxis([], { width: W, ...AXIS }))).toBe(0)
  })

  it('every axis label stands on its row name’s baseline, derived from the stylesheet and the bundled Inter (1980 Chennai ±5 min)', async () => {
    // The axis is one SVG beside a grid of row names (birthform.css `.view-birthform .sens-axis`: rows `grid-auto-rows`
    // high, the names in the rule's font size at its line-height, centred in their row), so a label's `y` must be the
    // baseline the browser gives the name beside it. That baseline is derived here from the layout's inputs, never
    // typed: the stylesheet's row, size and line-height, and the font file's hhea ascent and descent, which Blink rounds
    // to whole px (SimpleFontData) before it centres them in the line box. (The cohesion review once asked for the
    // change label at baseline 11: 2 px above the name's, measured in the app at 1440 and 1280, light and dark.)
    const css = readFileSync(resolve('src/renderer/src/styles/views/birthform.css'), 'utf8')
    const rule = /\.view-birthform \.sens-axis \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toMatch(/align-items:\s*center;/)
    const row = Number(/grid-auto-rows:\s*([\d.]+)px;/.exec(rule)?.[1])
    const lineHeight = Number(/line-height:\s*([\d.]+);/.exec(rule)?.[1])
    const sizeToken = /font-size:\s*var\((--[\w-]+)\);/.exec(rule)?.[1] ?? '--none'
    const size = Number(new RegExp(`${sizeToken}:\\s*([\\d.]+)px;`).exec(readFileSync(resolve('src/renderer/src/styles/tokens.css'), 'utf8'))?.[1])
    const inter = woff2VerticalMetrics(resolve('src/renderer/src/assets/fonts/inter-latin-opsz-normal-tnumfix.woff2'))
    const ascent = Math.round((inter.ascender / inter.unitsPerEm) * size)
    const descent = Math.round((-inter.descender / inter.unitsPerEm) * size)
    const box = lineHeight * size
    const nameBaseline = (row - box) / 2 + (box - ascent - descent) / 2 + ascent
    expect([row, size, lineHeight].every(Number.isFinite)).toBe(true)

    type StripProps = { s: SensitivityResult; names: { sign: (v: number) => string; pada: (i: number) => string; clock: object; offset: (m: number) => string; birthOffsetMinutes: number | null } }
    const mod = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Sensitivity' + '.tsx')) as { SensitivityStrip: (p: StripProps) => ReturnType<typeof createElement> | null }
    const html = renderToStaticMarkup(createElement(mod.SensitivityStrip, { s: CH1980, names: { sign: names.sign, pada: names.pada, clock: {}, offset: offsetName, birthOffsetMinutes: 330 } }))
    const axis = html.slice(html.indexOf('class="sens-axis"'))
    const rowNames = [...axis.matchAll(/<span[^>]*style="grid-row:(\d+)"[^>]*>([^<]+)/g)].map((m) => ({ line: Number(m[1]) - 1, text: m[2] }))
    const labels = [...axis.matchAll(/<text class="(tt[^"]*)"[^>]*\sy="([\d.]+)"[^>]*>([^<]+)<\/text>/g)].map((m) => ({ cls: m[1], y: Number(m[2]), text: m[3] }))
    expect(rowNames).toEqual([
      { line: 0, text: 'D9 changes' },
      { line: 1, text: 'window' },
    ])
    expect(labels.map((l) => `${l.text} ${l.cls}`)).toEqual(['06:49:28 tt c', '06:40 tt', '06:45 tt b', '06:50 tt'])
    for (const l of labels) {
      const line = Math.floor(l.y / row)
      expect(rowNames.some((n) => n.line === line), `${l.text}: a row name on line ${line}`).toBe(true)
      expect(l.y - row * line, `${l.text} at y ${l.y}: line ${line}'s row name stands on ${row * line + nameBaseline}`).toBe(nameBaseline)
    }
  })
})

/**
 * A WOFF2 font's hhea ascender and descender and its head unitsPerEm, read from the file itself (WOFF2 §5: the table
 * directory, then one Brotli stream holding the tables in directory order; only glyf and loca may be transformed, and
 * a transformed table's length in the stream is its transformLength).
 */
function woff2VerticalMetrics(path: string): { ascender: number; descender: number; unitsPerEm: number } {
  const b = readFileSync(path)
  expect(b.toString('latin1', 0, 4)).toBe('wOF2')
  const KNOWN: Readonly<Record<number, string>> = { 1: 'head', 2: 'hhea', 10: 'glyf', 11: 'loca' }
  let p = 48
  const uintBase128 = (): number => {
    let v = 0
    for (let i = 0; i < 5; i++) {
      const c = b[p++]!
      v = v * 128 + (c & 127)
      if (!(c & 128)) return v
    }
    throw new Error('UIntBase128 longer than 5 bytes')
  }
  const at: Record<string, number> = {}
  let offset = 0
  for (let i = 0, n = b.readUInt16BE(12); i < n; i++) {
    const flags = b[p++]!
    const tag = (flags & 63) === 63 ? b.toString('latin1', p, (p += 4)) : (KNOWN[flags & 63] ?? `#${flags & 63}`)
    const origLength = uintBase128()
    const transformed = tag === 'glyf' || tag === 'loca' ? flags >> 6 === 0 : flags >> 6 !== 0
    at[tag] = offset
    offset += transformed ? uintBase128() : origLength
  }
  const data = brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20)))
  expect(data.length).toBe(offset) // the directory was read right: its lengths add up to the stream
  return { ascender: data.readInt16BE(at.hhea! + 4), descender: data.readInt16BE(at.hhea! + 6), unitsPerEm: data.readUInt16BE(at.head! + 18) }
}

describe('an unknown birth time: the day’s ranges', () => {
  it('a graha’s range over the day reads as its two ends (the engine’s arcs, Chennai 1987-08-23 and 1987-08-17)', () => {
    // unknownTime.arcs from computeChart (default settings, time unknown).
    const mo = { lo: 106.46984689454253, hi: 118.38532062521138 }
    const su17 = { lo: 119.67108356536414, hi: 120.63239703948216 }
    const fmt = (a: { lo: number; hi: number }): string =>
      arcEnds(a)
        .map((e) => `${e.sign} ${e.deg.toFixed(6)}`)
        .join(' → ')
    expect(fmt(mo)).toBe('3 16.469847 → 3 28.385321') // Cn 16°28′ → Cn 28°23′
    expect(fmt(su17)).toBe('3 29.671084 → 4 0.632397') // Cn 29°40′ → Le 0°37′: the sign changes on the day
    // A range across 0° Aries has hi past 360 (UT-8: lo ≤ hi < lo + 360).
    expect(fmt({ lo: 355.5, hi: 368.25 })).toBe('11 25.500000 → 0 8.250000')
    expect(zodiacOf(0)).toEqual({ sign: 0, deg: 0 })
    expect(zodiacOf(360)).toEqual({ sign: 0, deg: 0 })
    expect(zodiacOf(-30)).toEqual({ sign: 11, deg: 0 })
    expect(zodiacOf(359.99999999999994).sign).toBe(11)
  })
})

describe('the time echo’s source (DESIGN §5: `source Hospital record ⌄`)', () => {
  /** birthform.css as rules: every selector of a rule with its declarations (comments dropped; a @media block's rules
   *  are matched on their own). */
  const rules = (): { sel: string; decls: Map<string, string> }[] => {
    const css = readFileSync(resolve('src/renderer/src/styles/views/birthform.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((m) => {
      const decls = new Map(
        m[2]!
          .split(';')
          .map((d) => d.split(':'))
          .filter((d) => d.length >= 2)
          .map(([k, ...v]): [string, string] => [k!.trim(), v.join(':').trim()]),
      )
      return m[1]!.split(',').map((sel) => ({ sel: sel.trim().replace(/\s+/g, ' '), decls }))
    })
  }

  it('the label sits one word space after `source`, at rest and in every state (cohesion QA: 9 px, read as a double space)', () => {
    // The box that holds the label and its chevron, and the label itself, in any state: nothing may add room before the
    // label's first letter beyond the markup's one space (a margin and a padding once kept a focus ring clear of
    // `source` and doubled the gap at rest).
    const box = rules().filter((r) => /^\.view-birthform \.bf-select(:\S+)?( \.sel-v)?$/.test(r.sel) && !r.sel.includes('::'))
    expect(box.map((r) => r.sel)).toContain('.view-birthform .bf-select')
    const room = /^(margin|padding|border|inset)(-left|-inline|-inline-start)?$|^(left|transform|translate)$/
    const added = box.flatMap((r) => [...r.decls].filter(([k]) => room.test(k)).map(([k, v]) => `${r.sel} { ${k}: ${v} }`))
    expect(added).toEqual([])
  })

  it('its keyboard ring is a layer over the line that moves nothing, its left band in the word space', () => {
    const focus = rules().filter((r) => r.sel.includes('.bf-select') && r.sel.includes('focus'))
    // The box itself takes no declaration while focused (an outline there stands 2 px off the label, over `source`).
    expect(focus.map((r) => r.sel)).toEqual(['.view-birthform .bf-select:has(select:focus-visible)::after'])
    const ring = focus[0]!.decls
    expect([ring.get('content'), ring.get('position'), ring.get('pointer-events')]).toEqual(["''", 'absolute', 'none'])
    // The shared ring's width and colour (base.css `:focus-visible`), drawn outside the layer.
    expect([ring.get('outline'), ring.get('outline-offset') ?? '0']).toEqual(['2px solid var(--accent)', '0'])
    const [top, right, bottom, left] = (ring.get('inset') ?? '').split(/\s+/).map((v) => parseFloat(v))
    // Above and below: the shared 2 px off the line. Right: never inside the box (the chevron's ink ends 1.3 px before
    // it). Left: the band (2 px, outside the layer) lies wholly before the label's box and its outer edge less than
    // 3 px before it, inside the word space: 3.22 px at the echo's 12 px, as Blink draws the variable Inter (measured in
    // the app, 1440 and 1280; not the font file's default-instance advance, 3.375). Its ink clearance either side, 1 px
    // of `source` and 1.5 px of the label at 2x, is measured on the drawn window by the e2e.
    expect([top, bottom]).toEqual([-2, -2])
    expect(right).toBeLessThanOrEqual(0)
    expect(left).toBeLessThanOrEqual(0)
    expect(2 - left!).toBeLessThan(3)
  })
})
