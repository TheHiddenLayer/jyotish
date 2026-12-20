/**
 * Instrument formatting (INSTRUMENTS-PORT §4.11, the closing pass's "unknown time" and "grid bounds"; R-K, R-D):
 *
 * - with the time unknown, a graha's longitude follows the Grahas table's rule (`DayRange`): its day path or range
 *   wherever the two ends print differently in the format, however little it moves (Saturn on 1980-01-10), one value
 *   only where they print alike (the reference chart's Jupiter and Saturn; a station day); its motion is the table's
 *   cell (SCOPE C15): `undetermined` wherever the day changes it, the mean nodes' known value, never a longitude path;
 * - the noon scan holds a graha's position forms that change over the day (seconds forms included) and its motion
 *   forms wherever `cellVaries` says the day changes it, whatever its day path (Jupiter and Saturn on the reference
 *   chart, Saturn's station on 2023-06-17); a planted noon value fails it in each of its ten formats, and the e2e's
 *   scan (the registered `noonScan`, read by test/e2e/lib/instruments.mjs `scanNoon`) finds exactly what the kit's
 *   does, a graha that moves 1′ to 2′ over the day (whose noon value reads as an end of its own path) included;
 * - the scan holds each graha's distance from the Sun (the Sun's own left out) and each war's separation, in the
 *   seconds form and in words; one of each planted in a title fails both scans (S17's request; SCOPE C85), and their
 *   minute forms are not held (Śukra's 0°00′ inside a day range is no finding);
 * - a scan built with no format holds every format the display can set (Devanagari numerals, rounding, decimals), so
 *   a caller that passes none still finds `Mo २२°२५′`;
 * - grid boundaries are written from integer arc-seconds (checks.test.ts holds every engine boundary on its grid);
 * - a check's figures (`decimalText`, `sigText`): never a float's tail, never in exponent notation;
 * - an instrument's own words said with their angles in words (`spokenAngles`, DESIGN §6);
 * - the trial offset's words.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { toNumerals } from '@shared/format'
import { PLANET_IDS, type CalcSettings, type ChartInput, type ChartResult, type Place, type PlanetId } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { angleSpoken, angleText, arcShown, cellVaries, motionText, TRUNCATED, type AngleFmt } from '../../../../src/renderer/src/components/planetFacts'
import { UNDETERMINED } from '../../../../src/renderer/src/model/vargaView'
import {
  GRID_SEC,
  boundDms,
  dayArc,
  decimalText,
  FIGURE_FORMS,
  gridBound,
  gridSpan,
  gridStep,
  lonShown,
  lonSpoken,
  NOON_FORMS,
  noonFindings,
  noonInstants,
  noonScan,
  noonScanAt,
  offsetText,
  type InstantFinding,
  type NoonFinding,
  type NoonScan,
  scanInstants,
  scanNoon,
  shownText,
  sigText,
  spokenAngles,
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
/** Chennai with the time unknown on another date (the local noon anchor, the default settings). */
const onDay = (year: number, month: number, day: number): ChartResult => computeChart({ ...INPUT, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 } }, SETTINGS)
const moving = PLANET_IDS.filter((p) => dayArc(unknown, p) !== null)

/** The scan in the default display's rule (truncated whole seconds, Latin digits, English abbreviations, IAST). */
const exact = (c: ChartResult): NoonScan => noonScan(c, TRUNCATED, 'en', 'iast')!
const findings = (text: string, c: ChartResult): NoonFinding[] => noonFindings(text, c, TRUNCATED, 'en', 'iast')

// The e2e's own scan (test/e2e/lib/instruments.mjs, plain JS): imported at run time, typed here.
let e2eScanNoon: (text: string, scan: NoonScan) => NoonFinding[]
let e2eScanInstants: (text: string, scan: NoonScan) => InstantFinding[]
beforeAll(async () => {
  ;({ scanNoon: e2eScanNoon, scanInstants: e2eScanInstants } = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as {
    scanNoon: typeof e2eScanNoon
    scanInstants: typeof e2eScanInstants
  })
})

/** A graha's Motion / day as the Grahas table prints it (PlanetTable, SCOPE C15): `undetermined` where the day changes it. */
const tableMotion = (chart: ChartResult, p: PlanetId): string => (cellVaries(chart, p, 'mot') ? UNDETERMINED : motionText(chart.bodies[p].speedLon, TRUNCATED))

/**
 * A graha's Longitude as the Grahas table prints it (PlanetTable `DayRange`): a path joined by `to`, one value where its
 * ends print alike; a range by an en dash, one value where its ends print alike (the collapse IK.md §14 asks of it).
 */
function tableLon(chart: ChartResult, p: PlanetId): string {
  const arc = chart.unknownTime?.arcs[p]
  if (!arc) return shownText(lonShown(chart, p, TRUNCATED, 'en'))
  const a = arcShown(arc, TRUNCATED, 'en')
  if (a.kind === 'range') return a.lo === a.hi ? a.lo : `${a.lo}–${a.hi}`
  return a.from === a.to ? a.from : `${a.from} to ${a.to}`
}

/** Everything the kit and the table write of a chart's grahas: the longitude in figures and words, the table's motion. */
function written(chart: ChartResult): string {
  return PLANET_IDS.map((p) => [shownText(lonShown(chart, p, TRUNCATED, 'en')), tableMotion(chart, p), lonSpoken(chart, p, TRUNCATED, 'iast')].join(' · ')).join('\n')
}

/** Each format T-STATE scans, as the kit's angle formatter writes the working moment's value. */
const planted = (c: ChartResult, p: PlanetId, f: AngleFmt = TRUNCATED): [string, string][] => {
  const lon = c.bodies[p].lon
  const sp = c.bodies[p].speedLon
  return [
    ['D°MM′ in sign', angleText(lon, f, { unit: 'dm', kind: 'inSign' })],
    ['D°MM′SS″ in sign', angleText(lon, f, { kind: 'inSign' })],
    ['D°MM′', angleText(lon, f, { unit: 'dm', kind: 'lon' })],
    ['D°MM′SS″', angleText(lon, f, { kind: 'lon' })],
    ['words in sign', angleSpoken(lon, f, { unit: 'dm', kind: 'inSign' })],
    ['words', angleSpoken(lon, f, { unit: 'dm', kind: 'lon' })],
    ['motion D°MM′SS″', motionText(sp, f)],
    ['motion D°MM′', angleText(sp, f, { unit: 'dm', signed: true })],
    ['motion words', angleSpoken(sp, f, { signed: true })],
    ['motion words D°MM′', angleSpoken(sp, f, { unit: 'dm', signed: true })],
  ]
}

/** The position and motion forms the exact scan holds for a graha (`NOON_FORMS`; the figures that are no longitude, `FIGURE_FORMS`, are held apart). */
const formsOf = (c: ChartResult, p: PlanetId): string[] =>
  exact(c)
    .values.filter((v) => v.graha === p && (NOON_FORMS as readonly string[]).includes(v.format))
    .map((v) => v.format)

/** Plants each form `formsOf` holds for `p` beside what the kit writes: each is found, by both scans alike. */
function plantsFound(c: ChartResult, p: PlanetId): void {
  const scan = exact(c)
  const held = formsOf(c, p)
  for (const [format, x] of planted(c, p)) {
    const text = `${written(c)}\nInspector: ${x}`
    const found = findings(text, c)
    if (held.includes(format)) expect(found, `${p} ${format}`).toContainEqual({ graha: p, format, found: x })
    expect(e2eScanNoon(text, scan), `${p} ${format}`).toEqual(found)
  }
}

describe('unknown birth time (R-K)', () => {
  it('the reference chart has an unknown time and grahas that move 1′ or more over the day (the Moon among them)', () => {
    expect(unknown.unknownTime).toBeTruthy()
    expect(moving).toContain('Mo')
    expect(moving.length).toBeGreaterThanOrEqual(5)
  })

  it('every graha that moves 1′ or more is written as its day path or range in figures and words; a path by `to`, a range by an en dash', () => {
    for (const p of moving) {
      const lon = lonShown(unknown, p, TRUNCATED, 'en')
      expect(lon.kind, p).not.toBe('point')
      expect(lon).toEqual(arcShown(unknown.unknownTime!.arcs[p], TRUNCATED, 'en'))
      expect(lonSpoken(unknown, p, TRUNCATED, 'iast')).toMatch(/^(from .+ to .+|between .+ and .+) over the birth day$/)
    }
    const mo = lonShown(unknown, 'Mo', TRUNCATED, 'en')
    expect(shownText(mo)).toMatch(mo.kind === 'path' ? /^\S+ \S+ to \S+ \S+$/ : /^\S+ \S+–\S+ \S+$/)
    expect(written(unknown)).not.toContain('→')
  })

  it('the longitude follows the Grahas table’s rule: a path wherever the ends print differently, however little the graha moves; one value where they print alike (T-EQ)', () => {
    // Saturn on 1980-01-10 moves 0.4′ (Vi 3°26′10″ to Vi 3°25′48″): the ends print differently, so the path, never noon's Vi 3°26′
    const sat = onDay(1980, 1, 10)
    const sa = sat.unknownTime!.arcs.Sa
    expect((sa.hi - sa.lo) * 60).toBeLessThan(1)
    expect(dayArc(sat, 'Sa')).toBeNull()
    expect(shownText(lonShown(sat, 'Sa', TRUNCATED, 'en'))).toBe('Vi 3°26′ to Vi 3°25′')
    // U2 §2's words for the day (the chart's spoken path says `over the birth day`: one wording, W17)
    expect(lonSpoken(sat, 'Sa', TRUNCATED, 'iast')).toBe('from Kanyā 3 degrees 26 minutes to Kanyā 3 degrees 25 minutes over the birth day')
    // the reference chart's Jupiter (Ar 6°01′15″–6°01′56″) and Saturn (Sc 20°51′31″–20°51′53″) print alike all day
    for (const p of ['Ju', 'Sa'] as const) {
      expect(lonShown(unknown, p, TRUNCATED, 'en').kind, p).toBe('point')
      expect(lonSpoken(unknown, p, TRUNCATED, 'iast'), p).not.toMatch(/over the (birth )?day/)
    }
    // a station day whose range prints alike (Jupiter on 1981-05-28, Vi 6°51′06″–6°51′11″): one value, not `Vi 6°51′–Vi 6°51′`
    const st = onDay(1981, 5, 28)
    expect(st.unknownTime!.arcs.Ju.stations.length).toBe(1)
    expect(shownText(lonShown(st, 'Ju', TRUNCATED, 'en'))).toBe('Vi 6°51′')
    // the kit and the table write one form for every graha on each of these days
    for (const c of [unknown, sat, st, known]) for (const p of PLANET_IDS) expect(shownText(lonShown(c, p, TRUNCATED, 'en')), p).toBe(tableLon(c, p))
    for (const p of PLANET_IDS) expect(lonShown(known, p, TRUNCATED, 'en').kind).toBe('point')
  })

  it('the motion is the table’s cell: `undetermined` wherever the day changes it (Jupiter and Saturn too), the mean nodes’ known value, never a longitude path (SCOPE C15)', () => {
    expect(unknown.settings.core.nodes.type).toBe('mean')
    for (const p of PLANET_IDS) {
      const m = tableMotion(unknown, p)
      if (p === 'Ra' || p === 'Ke') expect(m, p).toBe(motionText(unknown.bodies[p].speedLon, TRUNCATED))
      else expect(m, p).toBe(UNDETERMINED)
      expect(m, p).not.toMatch(/ to |–/)
    }
  })

  it("the kit's own text holds no noon value; a known-time chart has nothing to find", () => {
    expect(findings(written(unknown), unknown)).toEqual([])
    expect(noonFindings(written(unknown), unknown)).toEqual([])
    expect(findings(written(known), known)).toEqual([])
    for (const c of [onDay(1980, 1, 10), onDay(2023, 6, 17), onDay(1981, 5, 28)]) expect(findings(written(c), c)).toEqual([])
  })

  it('the scan covers the ten forms, each planted below', () => {
    expect(planted(unknown, 'Mo').map(([f]) => f)).toEqual([...NOON_FORMS])
    expect(NOON_FORMS).toHaveLength(10)
  })

  it('a planted noon value fails the T-STATE scan in each format, for every graha that moves 1′ or more; the e2e scan finds the same', () => {
    const scan = exact(unknown)
    for (const p of moving.filter((q) => q !== 'Ra' && q !== 'Ke')) {
      expect(formsOf(unknown, p), p).toEqual([...NOON_FORMS])
      plantsFound(unknown, p)
    }
    expect(e2eScanNoon(written(unknown), scan)).toEqual([])
    expect(noonScan(known)).toBeNull()
  })

  it('Jupiter and Saturn on the reference chart move under 1′: their motion and seconds forms are scanned, their minutes (alike all day) are not', () => {
    for (const p of ['Ju', 'Sa'] as const) {
      expect(dayArc(unknown, p), p).toBeNull()
      expect(cellVaries(unknown, p, 'mot'), p).toBe(true)
      expect(formsOf(unknown, p), p).toEqual(['D°MM′SS″ in sign', 'D°MM′SS″', 'motion D°MM′SS″', 'motion D°MM′', 'motion words', 'motion words D°MM′'])
      plantsFound(unknown, p)
    }
    // the noon speeds the probe of review 1 found printed as known: −0°00′41″ and +0°00′22″
    expect(findings(`Jupiter −0°00′41″, Saturn +0°00′22″`, unknown)).toEqual([
      { graha: 'Ju', format: 'motion D°MM′SS″', found: '−0°00′41″' },
      { graha: 'Ju', format: 'motion D°MM′', found: '−0°00′' },
      { graha: 'Sa', format: 'motion D°MM′SS″', found: '+0°00′22″' },
      { graha: 'Sa', format: 'motion D°MM′', found: '+0°00′' },
    ])
    // the seconds of noon (Ar 6°01′37″, which in Aries is its absolute form too; Sc 20°51′41″)
    expect(findings('Ju Ar 6°01′37″ · Sa Sc 20°51′41″', unknown).map((f) => `${f.graha} ${f.format}`)).toEqual(['Ju D°MM′SS″ in sign', 'Ju D°MM′SS″', 'Sa D°MM′SS″ in sign'])
  })

  it('Saturn’s station on 2023-06-17: one longitude value (Aq 13°01′), its noon motion +0°00′02″ scanned in every motion form', () => {
    const c = onDay(2023, 6, 17)
    const sa = c.unknownTime!.arcs.Sa
    expect(sa.stations.length).toBe(1)
    expect(shownText(lonShown(c, 'Sa', TRUNCATED, 'en'))).toBe('Aq 13°01′')
    expect(formsOf(c, 'Sa')).toEqual(['D°MM′SS″ in sign', 'D°MM′SS″', 'motion D°MM′SS″', 'motion D°MM′', 'motion words', 'motion words D°MM′'])
    expect(tableMotion(c, 'Sa')).toBe(UNDETERMINED)
    plantsFound(c, 'Sa')
    expect(findings('Saturn +0°00′02″', c)).toContainEqual({ graha: 'Sa', format: 'motion D°MM′SS″', found: '+0°00′02″' })
  })

  it('a graha whose motion holds all day (the mean nodes, SCOPE C15): its motion is no finding, its position is; under true nodes both are', () => {
    const trueNodes = computeChart(INPUT, mergeCalcSettings({ core: { time: { unknownAnchor: 'localNoon' }, nodes: { type: 'true' } } }))
    for (const p of ['Ra', 'Ke'] as const) {
      // each node moves 1′ or more over the day, so its longitude is a day path under either node type
      expect(dayArc(unknown, p), p).not.toBeNull()
      expect(dayArc(trueNodes, p), p).not.toBeNull()
      expect(formsOf(unknown, p), p).toEqual(NOON_FORMS.filter((f) => !f.startsWith('motion')))
      expect(formsOf(trueNodes, p), p).toEqual([...NOON_FORMS])
      const scan = exact(unknown)
      for (const [format, x] of planted(unknown, p)) {
        const text = `${written(unknown)}\nInspector: ${x}`
        const found = findings(text, unknown).filter((f) => f.graha === p && f.format === format)
        // the mean node's motion is printed as known: a motion form of it stands in the text and is no finding
        expect(found, `${p} ${format}`).toEqual(format.startsWith('motion') ? [] : [{ graha: p, format, found: x }])
        expect(e2eScanNoon(text, scan), `${p} ${format}`).toEqual(findings(text, unknown))
      }
      const tx = motionText(trueNodes.bodies[p].speedLon, TRUNCATED)
      expect(findings(`${written(trueNodes)}\nInspector: ${tx}`, trueNodes), p).toContainEqual({ graha: p, format: 'motion D°MM′SS″', found: tx })
    }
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
    const scan = exact(slow)
    const noonInSign = angleText(slow.bodies.Sa.lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    // the noon value is written inside the path's end, in figures and in words
    expect(shownText(lonShown(slow, 'Sa', TRUNCATED, 'en'))).toContain(noonInSign)
    expect(findings(text, slow)).toEqual([])
    expect(e2eScanNoon(text, scan)).toEqual([])
    // were the ends not removed first, both forms would be found (the e2e's false positive)
    const unstripped = e2eScanNoon(text, { ...scan, ends: [] }).filter((f) => f.graha === 'Sa')
    expect(unstripped.map((f) => f.format)).toEqual(expect.arrayContaining(['D°MM′ in sign', 'words in sign']))
    // and a stray noon value of it is still found, by both, written bare or after its sign (the end `Sc 20°01′` is
    // removed only where no digit follows it, so it never hides a seconds figure)
    const secs = angleText(slow.bodies.Sa.lon, TRUNCATED, { kind: 'inSign' })
    for (const stray of [`${text}\nInspector: Saturn ${secs}`, `${text}\nInspector: Saturn Sc ${secs}`]) {
      expect(findings(stray, slow)).toContainEqual({ graha: 'Sa', format: 'D°MM′SS″ in sign', found: secs })
      expect(e2eScanNoon(stray, scan)).toEqual(findings(stray, slow))
    }
    expect(scanNoon(`Saturn Sc ${secs}`, scan)).toContainEqual({ graha: 'Sa', format: 'D°MM′SS″ in sign', found: secs })
  })

  it('the Lagna and the time lagnas have no day path: a planted working-moment position of each is found by both scans', () => {
    const sl = unknown.specialLagnas
    const points: [NoonFinding['graha'], number | null][] = [
      ['As', unknown.lagna.lon],
      ['HL', sl.hora],
      ['GL', sl.ghati],
      ['BL', sl.bhava],
      ['SL', sl.sree],
      ['PP', sl.pranapada],
    ]
    const scan = exact(unknown)
    for (const [k, at] of points) {
      // the reference chart has each of them (a null would leave the point out of the scan)
      if (at === null || !Number.isFinite(at)) throw new Error(`${k}: the reference chart has no longitude for it`)
      const lon = at
      const forms: [string, string][] = [
        ['D°MM′ in sign', angleText(lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })],
        ['D°MM′SS″ in sign', angleText(lon, TRUNCATED, { kind: 'inSign' })],
        ['D°MM′', angleText(lon, TRUNCATED, { unit: 'dm', kind: 'lon' })],
        ['D°MM′SS″', angleText(lon, TRUNCATED, { kind: 'lon' })],
        ['words in sign', angleSpoken(lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })],
        ['words', angleSpoken(lon, TRUNCATED, { unit: 'dm', kind: 'lon' })],
      ]
      for (const [format, x] of forms) {
        const text = `${written(unknown)}\nInspector: ${x}`
        const found = findings(text, unknown)
        expect(found, `${k} ${format}`).toContainEqual({ graha: k, format, found: x })
        expect(e2eScanNoon(text, scan), `${k} ${format}`).toEqual(found)
      }
      // a lagna has no motion the kit writes: none of its values is a motion form
      expect(scan.values.filter((v) => v.graha === k).map((v) => v.format)).toEqual(forms.map(([f]) => f))
    }
  })

  it('a readout of the view instant named by its instrument is set aside as the ends are; a birth value stays found (S15: Hora Lagna 5°19′)', () => {
    const scan = exact(unknown)
    const hl = unknown.specialLagnas.hora!
    const value = angleText(hl, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    // the readout at the view instant prints what the birth day's noon value prints: a coincidence, found by both scans
    const readout = `Hora Lagna at the view instant ${value}`
    const text = `${written(unknown)}\n${readout}`
    expect(scanNoon(text, scan)).toContainEqual({ graha: 'HL', format: 'D°MM′ in sign', found: value })
    const at = noonScanAt(scan, [readout, ''])
    expect(at.ends).toContain(readout)
    expect(at.ends).not.toContain('')
    expect(at.ends).toEqual([...at.ends].sort((a, b) => b.length - a.length))
    expect(scanNoon(text, at)).toEqual([])
    expect(e2eScanNoon(text, at)).toEqual([])
    // the same value written anywhere else is still a noon value
    const stray = `${text}\nInspector: ${value}`
    expect(scanNoon(stray, at)).toContainEqual({ graha: 'HL', format: 'D°MM′ in sign', found: value })
    expect(e2eScanNoon(stray, at)).toEqual(scanNoon(stray, at))
    // the scan's values and instants are its own
    expect([at.values, at.instants]).toEqual([scan.values, scan.instants])
  })

  it('the distance from the Sun and a war’s separation: every graha’s distance but the Sun’s, each war’s separation under both its grahas, in the seconds form and in words; a planted one of each in a title fails both scans (S17’s request; SCOPE C85)', () => {
    const scan = exact(unknown)
    const figures = (p: PlanetId, what: string): string[] => scan.values.filter((v) => v.graha === p && v.format.startsWith(what)).map((v) => `${v.format}: ${v.text}`)
    const cb = unknown.dignity.combustion
    for (const p of PLANET_IDS.filter((q) => q !== 'Su'))
      expect(figures(p, 'distance from the Sun'), p).toEqual([`distance from the Sun D°MM′SS″: ${angleText(cb[p].distanceDeg, TRUNCATED)}`, `distance from the Sun words: ${angleSpoken(cb[p].distanceDeg, TRUNCATED)}`])
    // the Sun's own distance is 0 all day, a known value
    expect(figures('Su', 'distance from the Sun')).toEqual([])
    // the reference chart's war (Maṅgala and Śukra), its separation under both
    expect(unknown.dignity.yuddha.map((y) => [y.a, y.b])).toEqual([['Ma', 'Ve']])
    const war = unknown.dignity.yuddha[0]!
    for (const p of ['Ma', 'Ve'] as const) expect(figures(p, 'war separation'), p).toEqual([`war separation D°MM′SS″: ${angleText(war.separationDeg, TRUNCATED)}`, `war separation words: ${angleSpoken(war.separationDeg, TRUNCATED)}`])
    expect(PLANET_IDS.filter((p) => figures(p, 'war separation').length > 0)).toEqual(['Ma', 'Ve'])
    expect(new Set(scan.values.filter((v) => !(NOON_FORMS as readonly string[]).includes(v.format)).map((v) => v.format))).toEqual(new Set(FIGURE_FORMS))
    // the old Grahas table's titles under an unknown time (before U3's fix): each figure found, by both scans
    const dist = angleText(cb.Ma.distanceDeg, TRUNCATED)
    const sep = angleText(war.separationDeg, TRUNCATED)
    const titles = `${written(unknown)}
Combust: ${dist} from the Sun, orb 17°
Graha yuddha with Śukra, ${sep} apart: lost`
    const found = findings(titles, unknown)
    expect(found).toEqual([
      { graha: 'Ma', format: 'distance from the Sun D°MM′SS″', found: dist },
      { graha: 'Ma', format: 'war separation D°MM′SS″', found: sep },
      { graha: 'Ve', format: 'war separation D°MM′SS″', found: sep },
    ])
    expect(e2eScanNoon(titles, scan)).toEqual(found)
    // spoken, and in Devanagari numerals through the scan with no format
    expect(findings(`Śukra ${angleSpoken(cb.Ve.distanceDeg, TRUNCATED)} from the Sun`, unknown)).toEqual([{ graha: 'Ve', format: 'distance from the Sun words', found: angleSpoken(cb.Ve.distanceDeg, TRUNCATED) }])
    const devaDist = toNumerals(dist, 'devanagari')
    expect(scanNoon(`Combust: ${devaDist} from the Sun`, noonScan(unknown)!)).toContainEqual({ graha: 'Ma', format: 'distance from the Sun D°MM′SS″', found: devaDist })
    // the minute forms are not held: Śukra stands 0°00′03″ from the Sun at the working moment, and a day range of its
    // distance from 0°00′ (IK.md §9) is no finding
    expect([angleText(cb.Ve.distanceDeg, TRUNCATED), angleText(cb.Ve.distanceDeg, TRUNCATED, { unit: 'dm' })]).toEqual(['0°00′03″', '0°00′'])
    expect(findings(`From Sun 0°00′–0°08′`, unknown)).toEqual([])
    expect(scan.values.some((v) => !(NOON_FORMS as readonly string[]).includes(v.format) && !/″|second/.test(v.text))).toBe(false)
    // a known time holds no scan at all
    expect(noonScan(known)).toBeNull()
  })

  it('a value inside a longer figure is not a finding (6°28′ inside 16°28′)', () => {
    const p: PlanetId = 'Mo'
    const x = angleText(unknown.bodies[p].lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    expect(findings(`${written(unknown)} 1${x}`, unknown).filter((f) => f.format === 'D°MM′ in sign' && f.graha === p)).toEqual([])
  })

  it('a scan built for the display’s numerals finds a Devanagari noon value; one built with no format holds every format the display can set', () => {
    const deva: AngleFmt = { ...TRUNCATED, numerals: 'devanagari' }
    const moon = `Mo ${toNumerals(angleText(unknown.bodies.Mo.lon, TRUNCATED, { unit: 'dm', kind: 'inSign' }), 'devanagari')}`
    expect(moon).toBe('Mo २२°२५′')
    // review 1's probe: the Latin scan never sees it; the display's scan and the scan with no format do
    expect(scanNoon(moon, exact(unknown))).toEqual([])
    expect(scanNoon(moon, noonScan(unknown, deva, 'en', 'iast')!)).toEqual([{ graha: 'Mo', format: 'D°MM′ in sign', found: '२२°२५′' }])
    expect(scanNoon(moon, noonScan(unknown)!)).toContainEqual({ graha: 'Mo', format: 'D°MM′ in sign', found: '२२°२५′' })
    expect(e2eScanNoon(moon, noonScan(unknown)!)).toEqual(scanNoon(moon, noonScan(unknown)!))
    // the scan with no format holds every display rule's values and ends, in both scripts and every label mode
    const all = noonScan(unknown)!
    const key = (v: NoonScan['values'][number]): string => `${v.graha} ${v.format} ${v.text}`
    const allValues = new Set(all.values.map(key))
    const allEnds = new Set(all.ends)
    for (const numerals of ['latin', 'devanagari'] as const)
      for (const f of [
        { rounding: 'truncate', decimals: 0, numerals },
        { rounding: 'truncate', decimals: 2, numerals },
        { rounding: 'round-sec-keep-sign', decimals: 0, numerals },
      ] as const)
        for (const script of ['en', 'hi'] as const)
          for (const mode of ['en', 'iast', 'hi'] as const) {
            const one = noonScan(unknown, f, script, mode)!
            for (const v of one.values) expect(allValues.has(key(v)), `${JSON.stringify(f)} ${key(v)}`).toBe(true)
            for (const e of one.ends) expect(allEnds.has(e), `${JSON.stringify(f)} ${script} ${mode}: ${e}`).toBe(true)
          }
    // and what the kit writes in any of them is still no finding
    expect(scanNoon(written(unknown), all)).toEqual([])
  })

  it('under Devanagari numerals the kit says an angle in the display’s digits, and the display’s scan holds the words the page says: a noon value in them is found, the Moon’s spoken day path is not (SCOPE C173(a): `angleSpoken` wrote Latin digits under every setting, so the Devanagari scan held Latin words the page then said)', () => {
    const deva: AngleFmt = { ...TRUNCATED, numerals: 'devanagari' }
    const latin = angleSpoken(unknown.bodies.Mo.lon, TRUNCATED, { unit: 'dm', kind: 'inSign' })
    const said = angleSpoken(unknown.bodies.Mo.lon, deva, { unit: 'dm', kind: 'inSign' })
    expect([latin, said]).toEqual(['22 degrees 25 minutes', '२२ degrees २५ minutes'])
    const path = lonSpoken(unknown, 'Mo', deva, 'iast')
    expect(path).toBe(toNumerals(lonSpoken(unknown, 'Mo', TRUNCATED, 'iast'), 'devanagari'))
    expect(path).toMatch(/^from Karka [\u0966-\u096F]+ degrees [\u0966-\u096F]+ minutes? to Karka [\u0966-\u096F]+ degrees [\u0966-\u096F]+ minutes? over the birth day$/)
    // the display's scan: the noon value said as the page says it is a finding, the day path the kit says is none
    const scan = noonScan(unknown, deva, 'en', 'iast')!
    expect(scanNoon(`Candra ${said}`, scan)).toEqual([{ graha: 'Mo', format: 'words in sign', found: said }])
    expect(scanNoon(`Candra ${path}`, scan)).toEqual([])
    expect(e2eScanNoon(`Candra ${said}; Candra ${path}`, scan)).toEqual(scanNoon(`Candra ${said}; Candra ${path}`, scan))
    // the scan with no format holds the words in both numeral systems
    for (const x of [latin, said]) expect(scanNoon(`Candra ${x}`, noonScan(unknown)!)).toContainEqual({ graha: 'Mo', format: 'words in sign', found: x })
  })
})

describe('dates the birth time moves (IK.md §9; review 2: the River’s period starts printed as known)', () => {
  // format-only instants (ruling I3): hand-set to exercise the scan, never engine values; the host's `yyyy-mm` print
  const ym = (ms: number): string => new Date(ms).toISOString().slice(0, 7)
  const DAY = 86_400_000
  const on = (iso: string): number => Date.parse(`${iso}T00:00:00Z`)
  const moved = (what: string, iso: string, before: number, after: number): { what: string; at: number; earliest: number; latest: number } => ({ what, at: on(iso), earliest: on(iso) - before * DAY, latest: on(iso) + after * DAY })
  // −56 d / +48 d: 2011-08-20 to 2011-12-02; ±3 d inside one month; the working month the range's own last
  const ve = moved('Ve mahādaśā start', '2011-10-15', 56, 48)
  const mo = moved('Mo antardaśā start', '2016-02-10', 3, 3)
  const ra = moved('Ra antardaśā start', '2018-12-20', 56, 5)

  it('keeps a date whose ends print differently, with its working form and its range in figures and words; one that prints alike is known', () => {
    expect(noonInstants([ve, mo, ra], ym)).toEqual([
      { what: 'Ve mahādaśā start', text: '2011-10', range: '2011-08 – 2011-12', rangeSaid: 'between 2011-08 and 2011-12' },
      { what: 'Ra antardaśā start', text: '2018-12', range: '2018-10 – 2018-12', rangeSaid: 'between 2018-10 and 2018-12' },
    ])
    expect(noonScan(unknown)!.instants).toEqual([])
  })

  it('finds a working date standing alone, never inside its range, a longer figure or before the spoken mark; the e2e scan finds the same', () => {
    const scan: NoonScan = { ...noonScan(unknown, TRUNCATED, 'en', 'iast')!, instants: noonInstants([ve, mo, ra], ym) }
    const cases: [string, string[]][] = [
      ['Ve 2011-10', ['2011-10']],
      // a day of a month that varies varies too
      ['Ve 2011-10-15', ['2011-10']],
      ['Ve 2011-08 – 2011-12 · Ra 2018-10 – 2018-12', []],
      ['Venus from between 2011-08 and 2011-12; Rāhu between 2018-10 and 2018-12', []],
      ['Venus from 2011-10, varies with birth time', []],
      ['Ra 2018-12', ['2018-12']],
      // known to the month shown
      ['Mo 2016-02', []],
      ['12011-10 · 2011-101', []],
    ]
    for (const [text, found] of cases) {
      expect(scanInstants(text, scan).map((f) => f.found), text).toEqual(found)
      expect(e2eScanInstants(text, scan), text).toEqual(scanInstants(text, scan))
    }
    expect(scanInstants('Ve 2011-10 · Ra 2018-12', scan)).toEqual([
      { what: 'Ve mahādaśā start', found: '2011-10' },
      { what: 'Ra antardaśā start', found: '2018-12' },
    ])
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

describe('spoken angles (DESIGN §6: spoken degrees never use °′″)', () => {
  it('says each printed angle in words, leaving the rest of the text as it is', () => {
    expect(spokenAngles('Kakṣyā 8 × 3°45′')).toBe('Kakṣyā 8 × 3 degrees 45 minutes')
    expect(spokenAngles('Lagna within 0.01°')).toBe('Lagna within 0.01 degrees')
    expect(spokenAngles('Ke = Ra + 180°')).toBe('Ke = Ra + 180 degrees')
    expect(spokenAngles('Cn 16°28′ to Cn 28°23′')).toBe('Cn 16 degrees 28 minutes to Cn 28 degrees 23 minutes')
    expect(spokenAngles('Vi 6°51′–Vi 6°52′')).toBe('Vi 6 degrees 51 minutes–Vi 6 degrees 52 minutes')
    // seconds, decimals of a second, a bare figure in seconds; leading zeros dropped, 1 singular
    expect(spokenAngles('5°38′27.25″')).toBe('5 degrees 38 minutes 27.25 seconds')
    expect(spokenAngles('off by 2.84″')).toBe('off by 2.84 seconds')
    expect(spokenAngles('1°01′01″')).toBe('1 degree 1 minute 1 second')
    expect(spokenAngles('0°00′05″')).toBe('0 degrees 0 minutes 5 seconds')
    // U+2212 before the figure is said; a minus standing apart is not the figure's
    expect(spokenAngles('−0°00′05″')).toBe('minus 0 degrees 0 minutes 5 seconds')
    expect(spokenAngles('λ − 3°')).toBe('λ − 3 degrees')
    // Devanagari numerals keep their digits
    expect(spokenAngles('Mo २२°०५′')).toBe('Mo २२ degrees ५ minutes')
    expect(spokenAngles('१°')).toBe('१ degree')
    // nothing to say: the text as it is
    expect(spokenAngles('SAV sum 337 · BPHS 7.17–27')).toBe('SAV sum 337 · BPHS 7.17–27')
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
