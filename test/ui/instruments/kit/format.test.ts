/**
 * Instrument formatting (INSTRUMENTS-PORT §4.11, the closing pass's "unknown time" and "grid bounds"; R-K, R-D):
 *
 * - for the reference chart with the time unknown, every graha that moves 1′ or more over the day is written as its
 *   day path or range from `unknownTime.arcs`, never one value, in figures and in words, and its motion likewise; a
 *   planted noon value fails the kit's T-STATE scan in each of its ten formats, and the e2e's scan (the registered
 *   `noonScan`, read by test/e2e/lib/instruments.mjs `scanNoon`) finds exactly what the kit's does, a graha that moves
 *   1′ to 2′ over the day (whose noon value reads as an end of its own path) included;
 * - grid boundaries are written from integer arc-seconds (checks.test.ts holds every engine boundary on its grid);
 * - a check's figures (`decimalText`, `sigText`): never a float's tail, never in exponent notation;
 * - the trial offset's words.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { PLANET_IDS, type CalcSettings, type ChartInput, type Place, type PlanetId } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { angleSpoken, angleText, arcShown, motionText, TRUNCATED } from '../../../../src/renderer/src/components/planetFacts'
import {
  GRID_SEC,
  boundDms,
  dayArc,
  decimalText,
  gridBound,
  gridSpan,
  gridStep,
  lonShown,
  lonSpoken,
  motionShown,
  NOON_FORMS,
  noonFindings,
  noonScan,
  offsetText,
  type NoonFinding,
  type NoonScan,
  shownText,
  sigText,
  trialChipText,
  trialStatusText,
} from '../../../../src/renderer/src/instruments/kit/format'

initEphemeris(resolve('resources/ephe'))

const CHENNAI: Place = { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }
const SETTINGS: CalcSettings = mergeCalcSettings({ core: { time: { unknownAnchor: 'localNoon' } } })
const INPUT: ChartInput = {
  name: 'Reference',
  dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 },
  place: CHENNAI,
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown: false,
}
const unknown = computeChart(INPUT, SETTINGS)
const known = computeChart({ ...INPUT, timeKnown: true, dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 } }, SETTINGS)
const moving = PLANET_IDS.filter((p) => dayArc(unknown, p) !== null)

// The e2e's own scan (test/e2e/lib/instruments.mjs, plain JS): imported at run time, typed here.
let e2eScanNoon: (text: string, scan: NoonScan) => NoonFinding[]
beforeAll(async () => {
  ;({ scanNoon: e2eScanNoon } = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as { scanNoon: typeof e2eScanNoon })
})

/** Everything the kit writes of a chart's grahas: figures and words, longitude and motion (the spoken list's source). */
function written(chart: typeof unknown): string {
  return PLANET_IDS.map((p) => [shownText(lonShown(chart, p, TRUNCATED, 'en')), shownText(motionShown(chart, p, TRUNCATED, 'en')), lonSpoken(chart, p, TRUNCATED, 'iast')].join(' · ')).join('\n')
}

describe('unknown birth time (R-K)', () => {
  it('the reference chart has an unknown time and grahas that move 1′ or more over the day (the Moon among them)', () => {
    expect(unknown.unknownTime).toBeTruthy()
    expect(moving).toContain('Mo')
    expect(moving.length).toBeGreaterThanOrEqual(5)
  })

  it('every such graha is written as its day path or range, never one value; its motion as the day, never one speed', () => {
    for (const p of moving) {
      const arc = unknown.unknownTime!.arcs[p]
      const lon = lonShown(unknown, p, TRUNCATED, 'en')
      expect(lon.kind, p).not.toBe('point')
      expect(lon).toEqual(arcShown(arc, TRUNCATED, 'en'))
      const mo = motionShown(unknown, p, TRUNCATED, 'en')
      expect(mo.kind, p).not.toBe('point')
      expect(shownText(mo)).toMatch(/ over the day$/)
      expect(lonSpoken(unknown, p, TRUNCATED, 'iast')).toMatch(/^(from .+ to .+|between .+ and .+) over the day$/)
    }
    // a path is joined by `to` (U+2192 is not in the bundled faces), a range by an en dash
    const mo = lonShown(unknown, 'Mo', TRUNCATED, 'en')
    expect(shownText(mo)).toMatch(mo.kind === 'path' ? /^\S+ \S+ to \S+ \S+$/ : /^\S+ \S+–\S+ \S+$/)
    expect(written(unknown)).not.toContain('→')
  })

  it('a graha that moves under 1′ over the day keeps its one value', () => {
    for (const p of PLANET_IDS.filter((q) => !moving.includes(q))) expect(lonShown(unknown, p, TRUNCATED, 'en').kind, p).toBe('point')
  })

  it("the kit's own text holds no noon value; a known-time chart has nothing to find", () => {
    expect(noonFindings(written(unknown), unknown)).toEqual([])
    expect(noonFindings(written(known), known)).toEqual([])
    for (const p of PLANET_IDS) expect(lonShown(known, p, TRUNCATED, 'en').kind).toBe('point')
  })

  /** Each format T-STATE scans, as the kit's angle formatter writes the working moment's value. */
  const planted = (p: PlanetId): [string, string][] => {
    const lon = unknown.bodies[p].lon
    const sp = unknown.bodies[p].speedLon
    return [
      ['D°MM′ in sign', angleText(lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })],
      ['D°MM′SS″ in sign', angleText(lon, TRUNCATED, { kind: 'inSign' })],
      ['D°MM′', angleText(lon, TRUNCATED, { unit: 'dm', kind: 'lon' })],
      ['D°MM′SS″', angleText(lon, TRUNCATED, { kind: 'lon' })],
      ['words in sign', angleSpoken(lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })],
      ['words', angleSpoken(lon, TRUNCATED, { unit: 'dm', kind: 'lon' })],
      ['motion D°MM′SS″', motionText(sp, TRUNCATED)],
      ['motion D°MM′', angleText(sp, TRUNCATED, { unit: 'dm', signed: true })],
      ['motion words', angleSpoken(sp, TRUNCATED, { signed: true })],
      ['motion words D°MM′', angleSpoken(sp, TRUNCATED, { unit: 'dm', signed: true })],
    ]
  }

  it('the scan covers the ten forms, each planted below', () => {
    expect(planted('Mo').map(([f]) => f)).toEqual([...NOON_FORMS])
    expect(NOON_FORMS).toHaveLength(10)
  })

  it('a planted noon value fails the T-STATE scan in each format, for every graha that moves; the e2e scan finds the same', () => {
    const scan = noonScan(unknown)!
    for (const p of moving)
      for (const [format, x] of planted(p)) {
        const text = `${written(unknown)}\nInspector: ${x}`
        const found = noonFindings(text, unknown)
        expect(found, `${p} ${format}`).toContainEqual({ graha: p, format, found: x })
        expect(e2eScanNoon(text, scan), `${p} ${format}`).toEqual(found)
      }
    expect(e2eScanNoon(written(unknown), scan)).toEqual([])
    expect(noonScan(known)).toBeNull()
  })

  it('a graha that moves 1′ to 2′ over the day: its noon value reads as an end of its own path, found by neither scan once the ends are removed', () => {
    // Saturn's day made 1.5′ long, its working moment half-way: the path Sc 20°00′ to Sc 20°01′, noon Sc 20°01′05″
    const sa = unknown.unknownTime!.arcs.Sa
    const l0 = Math.floor(unknown.bodies.Sa.lon / 30) * 30 + 20 + 20 / 3600
    const slow: typeof unknown = {
      ...unknown,
      unknownTime: { ...unknown.unknownTime!, arcs: { ...unknown.unknownTime!.arcs, Sa: { ...sa, startLon: l0, endLon: l0 + 1.5 / 60, lo: l0, hi: l0 + 1.5 / 60, stations: [] } } },
      bodies: { ...unknown.bodies, Sa: { ...unknown.bodies.Sa, lon: l0 + 0.75 / 60, speedLon: 1.5 / 60 } },
    }
    expect(dayArc(slow, 'Sa')).not.toBeNull()
    const text = written(slow)
    const scan = noonScan(slow)!
    const noonInSign = angleText(slow.bodies.Sa.lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    // the noon value is written inside the path's end, in figures and in words
    expect(shownText(lonShown(slow, 'Sa', TRUNCATED, 'en'))).toContain(noonInSign)
    expect(noonFindings(text, slow)).toEqual([])
    expect(e2eScanNoon(text, scan)).toEqual([])
    // were the ends not removed first, both forms would be found (the e2e's false positive)
    const unstripped = e2eScanNoon(text, { ...scan, ends: [] }).filter((f) => f.graha === 'Sa')
    expect(unstripped.map((f) => f.format)).toEqual(expect.arrayContaining(['D°MM′ in sign', 'words in sign']))
    // and a stray noon value of it is still found, by both
    const stray = `${text}\nInspector: Saturn ${angleText(slow.bodies.Sa.lon, TRUNCATED, { kind: 'inSign' })}`
    expect(noonFindings(stray, slow)).toContainEqual({ graha: 'Sa', format: 'D°MM′SS″ in sign', found: angleText(slow.bodies.Sa.lon, TRUNCATED, { kind: 'inSign' }) })
    expect(e2eScanNoon(stray, scan)).toEqual(noonFindings(stray, slow))
  })

  it('a value inside a longer figure is not a finding (6°28′ inside 16°28′)', () => {
    const p: PlanetId = 'Mo'
    const x = angleText(unknown.bodies[p].lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    expect(noonFindings(`${written(unknown)} 1${x}`, unknown).filter((f) => f.format === 'D°MM′ in sign' && f.graha === p)).toEqual([])
  })
})

describe('grid boundaries (R-D)', () => {
  it('are written from integer arc-seconds', () => {
    expect(GRID_SEC).toEqual({ sign: 108000, nak: 48000, pada: 12000, navamsa: 12000 })
    expect(gridSpan('nak', 16)).toBe('213°20′–226°40′')
    expect(gridSpan('nak', 26)).toBe('346°40′–360°00′')
    expect(gridBound('pada', 1)).toBe('3°20′')
    expect(gridBound('pada', 1, { seconds: 'always' })).toBe('3°20′00″')
    expect(gridSpan('pada', 8, { inSign: true })).toBe('26°40′–30°00′')
    expect(gridSpan('pada', 9, { inSign: true })).toBe('0°00′–3°20′')
    expect(gridStep(9)).toBe(12000)
    expect(gridStep(60)).toBe(1800)
    expect(gridBound(60, 1)).toBe('0°30′')
    expect(gridBound(150, 1)).toBe('0°12′')
    expect(boundDms(3600 * 13 + 60 * 20 + 1)).toBe('13°20′01″')
    expect(() => gridStep(7)).toThrow(RangeError)
  })
})

describe("a check's figures: never a float's tail, never in exponent notation", () => {
  it('decimalText: at most d decimals, trailing zeros dropped, U+2212 for minus', () => {
    expect(decimalText(6 + 10 + 7 + 18 + 16 + 19 + 17 + 7 + 19.9999999, 10)).toBe('119.9999999')
    expect(decimalText(0.1 + 0.2, 10)).toBe('0.3')
    expect(decimalText(120, 10)).toBe('120')
    expect(decimalText(120.0000000015, 10)).toBe('120.0000000015')
    expect(decimalText(-0.5, 3)).toBe('−0.5')
    expect(decimalText(-0.00001, 3)).toBe('0')
    expect(decimalText(1e-7, 10)).toBe('0.0000001')
    expect(decimalText(1e22, 2)).toBe('10000000000000000000000')
    expect(decimalText(Number.NaN, 2)).toBe('NaN')
  })

  it('sigText: n significant figures, rounded once, at every scale', () => {
    expect(sigText(1.01e-9 * 3600, 3)).toBe('0.00000364')
    expect(sigText(2.8440000000001, 3)).toBe('2.84')
    expect(sigText(2.8, 3)).toBe('2.80')
    expect(sigText(1234.5, 3)).toBe('1230')
    expect(sigText(9.996, 3)).toBe('10.0')
    expect(sigText(99960, 3)).toBe('100000')
    expect(sigText(-0.0123456, 3)).toBe('−0.0123')
    expect(sigText(0, 3)).toBe('0.00')
    expect(sigText(3.6e25, 2)).toBe('36000000000000000000000000')
    for (const x of [1e-12, 3.3e-8, 0.5, 7, 1000, 123456789, 1e21, 1e300]) expect(sigText(x, 3)).not.toMatch(/e/i)
  })
})

describe('the trial offset (A6)', () => {
  it('is ±m:ss, h:mm:ss from an hour on, .mmm only when the seconds are not whole, U+2212 for minus, never rounded up', () => {
    expect(offsetText(252_000)).toBe('+4:12')
    expect(offsetText(-7_250)).toBe('−0:07.250')
    expect(offsetText(3_723_000)).toBe('+1:02:03')
    expect(offsetText(-3_600_000)).toBe('−1:00:00')
    expect(offsetText(0)).toBe('+0:00')
    expect(offsetText(59_999)).toBe('+0:59.999')
    expect(offsetText(59_999.9)).toBe('+0:59.999')
    expect(trialChipText(252_000)).toBe('Trial +4:12')
    expect(trialStatusText(-7_250)).toBe('Trial −0:07.250 · not the recorded time')
  })

  it('takes its sign from the whole milliseconds it writes: never −0:00; the smallest held trial is ±0:00.001', () => {
    expect(offsetText(-0.4)).toBe('+0:00')
    expect(offsetText(-0)).toBe('+0:00')
    expect(offsetText(-0.999)).toBe('+0:00')
    expect(offsetText(1)).toBe('+0:00.001')
    expect(offsetText(-1)).toBe('−0:00.001')
    expect(offsetText(-400)).toBe('−0:00.400')
    expect(offsetText(-400.7)).toBe('−0:00.400')
    for (const ms of [-0.4, -0.001, -1e-9]) expect(offsetText(ms)).not.toMatch(/^−0:00$/)
  })
})
