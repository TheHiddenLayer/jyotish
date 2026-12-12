/**
 * The shell's identity facts (shell/identity.ts) over real engine charts: on an unknown birth time the chart header,
 * the chart tabs and the palette's preview state nothing the birth time decides (`chart.indeterminate`, unknown-time
 * UT-7), and write the working moment on the clock the engine's TIME_UNKNOWN banner reads (UT-9), never the UT1 JD
 * read as UTC (INT-R cohesion blocker: Chennai 1987-08-23, UT1 − UTC = −0.456 s, local noon read as 11:59:59.544).
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, Place, UnknownTimeAnchor } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { computeChart, initEphemeris, mergeCalcSettings, resolveChartTime } from '@engine/index'
import { formatClock, instantMs } from '@shared/format'
import { chartZone, wallParts } from '../../src/renderer/src/model/time'
import { lagnaFact, moonFact, portholePhase, tabMeta, timeUnknown, varaStated, workingMoment, workingWords } from '../../src/renderer/src/shell/identity'

initEphemeris(resolve('resources/ephe'))

const CHENNAI: Place = { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' }
const settingsFor = (anchor: UnknownTimeAnchor): CalcSettings => mergeCalcSettings({ core: { time: { unknownAnchor: anchor } } })
const unknownInput = (y: number, m: number, d: number, place: Place = CHENNAI): ChartInput => ({
  name: 'Unknown time',
  dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 },
  place,
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown: false,
})
const clockOf = (p: { hour: number; minute: number; second: number }): string => formatClock(p, { showSeconds: true })
/** The engine banner's clock of the working moment (UT-9 `<T>`), and the words before it. */
const BANNER = /computed for (local noon|sunrise|the first reading of \S+ after the jump), (\d{2}:\d{2}:\d{2}) \(/

describe('the working moment of an unknown birth time', () => {
  it('reads 12:00:00 at local noon on a date where UT1 − UTC < 0 (Chennai 1987-08-23)', () => {
    const chart = computeChart(unknownInput(1987, 8, 23), settingsFor('localNoon'))
    const zone = chartZone(chart.input, chart.time)
    const ut = chart.unknownTime
    expect(ut?.workingJdUt).toBe(chart.time.jdUt)
    // the precondition: the UT1 JD read as UTC is under a second before noon, the clock the inspector wrote as 11:59
    expect(Date.parse(chart.time.utcIso ?? '') - instantMs(chart.time.jdUt)).toBe(456)
    expect(clockOf(wallParts(chart.time.jdUt, zone))).toBe('11:59:59')
    const w = workingMoment(chart, zone)
    expect(w && clockOf(w.wall)).toBe('12:00:00')
    expect(w && formatClock(w.wall)).toBe('12:00')
    expect(w && workingWords(w)).toBe('computed for local noon')
    expect(BANNER.exec(chart.warnings[0]?.message ?? '')?.[2]).toBe('12:00:00')
  })

  it('reads the sunrise to the second the banner names under the sunrise anchor', () => {
    const chart = computeChart(unknownInput(1987, 8, 23), settingsFor('sunrise'))
    const w = workingMoment(chart, chartZone(chart.input, chart.time))
    expect(w?.anchor).toBe('sunrise')
    expect(w && workingWords(w)).toBe('computed for sunrise')
    expect(w && clockOf(w.wall)).toBe(BANNER.exec(chart.warnings[0]?.message ?? '')?.[2])
  })

  it('is null for a known birth time', () => {
    const chart = computeChart({ ...unknownInput(1987, 8, 23), timeKnown: true }, settingsFor('localNoon'))
    expect(workingMoment(chart, chartZone(chart.input, chart.time))).toBeNull()
  })

  /**
   * Property (seeded, 240 dates 1972–2035 at nine places on both anchors): the working moment's clock is the banner's,
   * to the second, and its words are the banner's. The UT1 JD read as UTC (the old reading) differs from the banner on
   * every day UT1 ran behind UTC at local noon; the count is asserted so the property is known to see the defect.
   */
  it('matches the TIME_UNKNOWN banner to the second over 240 seeded dates and places', () => {
    const places: Place[] = [
      CHENNAI,
      { name: 'New York', lat: 40.7128, lon: -74.006, elevation: null, tz: 'America/New_York', countryCode: 'US' },
      { name: 'London', lat: 51.5074, lon: -0.1278, elevation: null, tz: 'Europe/London', countryCode: 'GB' },
      { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: null, tz: 'Australia/Sydney', countryCode: 'AU' },
      { name: 'Kathmandu', lat: 27.7172, lon: 85.324, elevation: null, tz: 'Asia/Kathmandu', countryCode: 'NP' },
      { name: 'Los Angeles', lat: 34.0522, lon: -118.2437, elevation: null, tz: 'America/Los_Angeles', countryCode: 'US' },
      { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: null, tz: 'Europe/Oslo', countryCode: 'NO' },
      { name: 'St. John’s', lat: 47.5615, lon: -52.7126, elevation: null, tz: 'America/St_Johns', countryCode: 'CA' },
      { name: 'Chatham', lat: -43.95, lon: -176.55, elevation: null, tz: 'Pacific/Chatham', countryCode: 'NZ' },
    ]
    let seed = 0x5eed1987
    const rnd = (): number => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const from = Date.UTC(1972, 0, 1)
    const to = Date.UTC(2035, 11, 31)
    let checked = 0
    let oldWrong = 0
    const bad: string[] = []
    for (let i = 0; i < 240; i++) {
      const day = new Date(from + Math.floor(rnd() * ((to - from) / 86_400_000)) * 86_400_000)
      const place = places[i % places.length] as Place
      const anchor: UnknownTimeAnchor = i % 2 === 0 ? 'localNoon' : 'sunrise'
      const input = unknownInput(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), place)
      const rec = resolveChartTime(input, settingsFor(anchor))
      const note = rec.warnings[0]
      const data = note?.data
      const m = BANNER.exec(note?.message ?? '')
      if (note?.code !== 'TIME_UNKNOWN' || !data || !m) {
        bad.push(`${place.name} ${day.toISOString().slice(0, 10)} ${anchor}: no TIME_UNKNOWN banner clock (“${note?.message ?? ''}”)`)
        continue
      }
      const ut = { anchorUsed: data['anchorUsed'] as UnknownTimeAnchor, noonResolution: (data['noonResolution'] ?? null) as 'single' | 'firstOfTwo' | 'afterGap' | null, workingJdUt: data['workingJdUt'] as number }
      const zone = chartZone(input, rec)
      const w = workingMoment({ time: rec, unknownTime: ut }, zone)
      const words = w ? workingWords(w) : ''
      const wantWords = m[1] === 'local noon' ? 'computed for local noon' : m[1] === 'sunrise' ? 'computed for sunrise' : 'computed for the first reading after the jump'
      if (!w || clockOf(w.wall) !== m[2] || words !== wantWords) bad.push(`${place.name} ${day.toISOString().slice(0, 10)} ${anchor}: ${w ? clockOf(w.wall) : 'none'} “${words}”, banner ${m[2]} “${m[1]}”`)
      if (clockOf(wallParts(ut.workingJdUt, zone)) !== m[2]) oldWrong += 1
      checked += 1
    }
    expect(bad).toEqual([])
    expect(checked).toBe(240)
    // the UT1 JD read as UTC misses the banner's clock on a large share of these dates (UT1 − UTC < 0)
    expect(oldWrong).toBeGreaterThan(40)
  })
})

describe('identity facts of an unknown birth time', () => {
  const unknown = computeChart(unknownInput(1987, 8, 23), settingsFor('localNoon'))
  const known = computeChart({ ...unknownInput(1987, 8, 23), timeKnown: true, dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 } }, settingsFor('localNoon'))
  // Latin labels (the default display's labels; the label mode is the third argument)
  const display = { labels: DEFAULT_DISPLAY_SETTINGS.labels }

  it('states no lagna, pāda or vāra the birth time decides; the Moon is the day’s nakṣatras in order', () => {
    const ind = new Set(unknown.indeterminate ?? [])
    expect(timeUnknown(unknown)).toBe(true)
    expect(ind.has('lagna') && ind.has('bodies.Mo.nakshatra') && ind.has('bodies.Mo.pada') && ind.has('panchanga.vara')).toBe(true)
    expect(lagnaFact(unknown)).toEqual({ kind: 'varies' })
    const m = moonFact(unknown)
    expect(m.nakshatras).toEqual((unknown.unknownTime?.moonNakshatras ?? []).map((a) => a.value))
    expect(m.nakshatras.length).toBe(2)
    expect(m.pada).toBeNull()
    expect(varaStated(unknown)).toBe(false)
  })

  it('writes the tab meta as the Moon alone where the lagna varies, and the full pair for a known time', () => {
    const moon = unknown.bodies.Mo.sign
    expect(unknown.indeterminate?.includes('bodies.Mo.sign')).toBe(false)
    const u = tabMeta(unknown, display, 'iast')
    expect(u.text).toBe(`Mo ${['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'][moon]}`)
    expect(u.said).toMatch(/^Lagna varies with the birth time, Moon in \w+\.$/)
    const k = tabMeta(known, display, 'iast')
    expect(k.text).toMatch(/^[A-Z][a-z] · [A-Z][a-z]$/)
    // Updated (Cohesion #23): `Lagna` is capitalised in prose and tooltips, as the intake, the option labels and the
    // `Lagna varies` line beside it write it (it read `Scorpio lagna, Moon in …`).
    expect(k.said).toMatch(/^\w+ Lagna, Moon in \w+\.$/)
    expect(k.title).toMatch(/^\S+ Lagna, Moon in \S+$/)
    expect(u.title).toMatch(/^Lagna varies with the birth time, Moon in \S+$/)
    // In Devanagari the tooltip writes the term as the header's sub line does (`मीन लग्न`), never `मीन Lagna`.
    expect(tabMeta(known, display, 'hi').title).toMatch(/^[\u0900-\u097F]+ लग्न, Moon in [\u0900-\u097F]+$/)
    expect(tabMeta(unknown, display, 'hi').title).toMatch(/^लग्न varies with the birth time, Moon in [\u0900-\u097F]+$/)
    expect(tabMeta(known, display, 'en').title).toMatch(/^[A-Z][a-z]+ Lagna, Moon in [A-Z][a-z]+$/)
  })

  it('keeps every fact of a known birth time', () => {
    expect(timeUnknown(known)).toBe(false)
    expect(lagnaFact(known)).toEqual({ kind: 'known', sign: known.lagna.sign, degInSign: known.lagna.degInSign })
    expect(moonFact(known)).toEqual({ nakshatras: [known.bodies.Mo.nakshatra.index], pada: known.bodies.Mo.nakshatra.pada, signs: [known.bodies.Mo.sign] })
    expect(varaStated(known)).toBe(true)
    expect(portholePhase(known)).toEqual(known.bodies.Mo.phase)
  })
})
