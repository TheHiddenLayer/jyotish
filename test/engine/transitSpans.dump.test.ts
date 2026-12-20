/**
 * IR-GO §8 (docs/spec/redesign/IR-GO.md): the cross-check section "transit-spans-ext". It is present and not null in
 * every case's dump, with §8.1's keys in order at every level; its window is [jd_ut, jd_ut + 730.5); its lists keep the
 * order of §8.1, the contacts in the dump order of §8.1 (D10); on the reference chart it equals the four engine
 * entries, GO5's reply re-sorted into that order; a departure is not listed even when the scan reports it more than
 * 1 ms after t0 (F3), by the departure rule alone (D9) when the point carries no time of birth; it is null when the
 * window, with GO5's lookback, leaves the ephemeris range.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import type { InstantCase } from '@engine/index'
import { computeChart, computeChartForInstant, DEFAULT_CALC_SETTINGS } from '@engine/index'
import { ephemerisRange, initEphemeris, sweDeltaTSeconds, withUserDeltaT } from '@engine/ephemeris'
import { ONE_MS_DAYS, scanTransits } from '@engine/transits'
import { CONTACT_LOOKBACK_DAYS, doubleTransitSpans, gocaraAspectSpans, transitContacts, transitContactsAt, transitSignSpans } from '@engine/transitSpans'
import { TRANSIT_SPANS_EXT_WINDOW_DAYS, transitSpansExtDump, type DumpTransitSpansExt } from '@engine/dumpExt/transitSpans'
import { caseCalcSettings, dumpCases, EPHE_DIR, type DumpCase } from '../integration/dump-runner'

const CASES: DumpCase[] = [
  { id: 'J2000-Ujjain', jd_ut: 2451545.0, lat: 23.1765, lon: 75.7885, alt: 0, tz_offset_hours: 5.5 },
  { id: 'south-west', jd_ut: 2433282.75, lat: -33.87, lon: -70.65, alt: 500, tz_offset_hours: -4.5 },
  { id: 'polar-69', jd_ut: 2449889.5624999315, lat: 69.6489, lon: 18.95508, alt: 0, tz_offset_hours: 2 },
  {
    id: 'topocentric-true-nodes',
    jd_ut: 2447030.473605839,
    lat: 13.0878,
    lon: 80.2785,
    alt: 6,
    tz_offset_hours: 5.5,
    dump_settings: { calc: { core: { positions: { topocentric: true }, nodes: { type: 'true', alwaysRetrograde: false } } } },
  },
  { id: 'true-pushya', jd_ut: 2461406.25, lat: 28.6139, lon: 77.209, alt: 216, tz_offset_hours: 5.5, dump_settings: { calc: { core: { ayanamsa: { mode: 'TRUE_PUSHYA' } } } } },
] satisfies (InstantCase & { dump_settings?: unknown })[]

const TOP_KEYS = ['window', 'sign_spans', 'aspect_spans', 'double_transit', 'contacts']
const SPAN_KEYS = ['start_jd', 'end_jd']
const SIGN_KEYS = ['start_jd', 'end_jd', 'sign', 'entered_by', 'left_by']
const ASPECT_KEYS = ['body', 'target_sign', 'occupy', 'aspect', 'tag', 'source']
const DOUBLE_KEYS = ['x', 'reference', 'variant', 'spans', 'unverified', 'source']
const CONTACT_KEYS = ['body', 'point', 'point_lon', 't_jd', 'motion', 'pass']
const POINTS: readonly (PlanetId | 'As')[] = ['As', ...PLANET_IDS]

function expectShape(x: DumpTransitSpansExt, label: string): void {
  expect(Object.keys(x), label).toEqual(TOP_KEYS)
  expect(Object.keys(x.window), label).toEqual(SPAN_KEYS)
  expect(Object.keys(x.sign_spans), label).toEqual(['basis', 'spans'])
  expect(Object.keys(x.sign_spans.basis), label).toEqual(['ayanamsa', 'nodes', 'topocentric'])
  expect(x.sign_spans.spans.map((s) => s.body), label).toEqual([...PLANET_IDS])
  for (const s of x.sign_spans.spans) {
    expect(Object.keys(s), `${label} ${s.body}`).toEqual(['body', 'signs', 'vakra'])
    for (const r of s.signs) expect(Object.keys(r), `${label} ${s.body}`).toEqual(SIGN_KEYS)
    for (const r of s.vakra) expect(Object.keys(r), `${label} ${s.body}`).toEqual(SPAN_KEYS)
    // the spans tile the window (INV-GO1-2)
    expect(s.signs[0]?.start_jd, `${label} ${s.body}`).toBe(x.window.start_jd)
    expect(s.signs[s.signs.length - 1]?.end_jd, `${label} ${s.body}`).toBe(x.window.end_jd)
    s.signs.forEach((r, i) => i === 0 || expect(r.start_jd, `${label} ${s.body} #${i}`).toBe(s.signs[i - 1]?.end_jd))
  }
  expect(x.aspect_spans.map((a) => a.body), label).toEqual(['Ju', 'Ju', 'Sa', 'Sa'])
  for (const a of x.aspect_spans) {
    expect(Object.keys(a), label).toEqual(ASPECT_KEYS)
    for (const r of a.occupy) expect(Object.keys(r), label).toEqual(SPAN_KEYS)
    for (const r of a.aspect) expect(Object.keys(r), label).toEqual(['start_jd', 'end_jd', 'nth'])
  }
  expect(x.double_transit.map((d) => [d.x, d.reference, d.variant]), label).toEqual([
    [7, 'lagna', 'x'],
    [7, 'lagna', 'xOrLordSign'],
    [10, 'moon', 'x'],
    [10, 'moon', 'xOrLordSign'],
  ])
  for (const d of x.double_transit) {
    expect(Object.keys(d), label).toEqual(DOUBLE_KEYS)
    expect(d.unverified, label).toBe(true)
    for (const r of d.spans) expect(Object.keys(r), label).toEqual(SPAN_KEYS)
  }
  for (const c of x.contacts) {
    expect(Object.keys(c), label).toEqual(CONTACT_KEYS)
    expect(['Ju', 'Sa', 'Ra', 'Ke'], label).toContain(c.body)
    expect(POINTS, label).toContain(c.point)
    expect(c.t_jd > x.window.start_jd && c.t_jd < x.window.end_jd, label).toBe(true)
  }
  // §8.1 dump order (F2, D10): by body, then point, then point longitude, then instant
  x.contacts.forEach((c, i) => {
    const p = x.contacts[i - 1]
    if (p === undefined) return
    const k0 = dumpKey(p)
    const k1 = dumpKey(c)
    const j = k0.findIndex((v, n) => v !== k1[n])
    expect(j >= 0 && (k0[j] as number) < (k1[j] as number), `${label} contact #${i}`).toBe(true)
  })
}

/** 1 s in days: IR-GO INV-GO5-4's bound on a departure's delay after t0. */
const ONE_SECOND_DAYS = 1 / 86_400

/** IR-GO §8.1 (D10): the dump's sort key of a contact. */
function dumpKey(y: DumpTransitSpansExt['contacts'][number]): number[] {
  return [PLANET_IDS.indexOf(y.body), POINTS.indexOf(y.point), y.point_lon, y.t_jd]
}

describe('transit-spans-ext (IR-GO §8)', () => {
  const entries = dumpCases(CASES)

  it('is present and not null in every case, with the §8.1 keys at every level, its window and its targets', () => {
    expect(entries).toHaveLength(CASES.length)
    entries.forEach((e, n) => {
      if ('error' in e) throw new Error(`${e.id}: ${e.error}`)
      const x = e['transit-spans-ext']
      if (x === undefined || x === null) throw new Error(`${e.id}: transit-spans-ext is ${String(x)}`)
      expectShape(x, e.id)
      const c = CASES[n] as DumpCase
      expect([x.window.start_jd, x.window.end_jd], e.id).toEqual([c.jd_ut, c.jd_ut + TRANSIT_SPANS_EXT_WINDOW_DAYS])
      const s = caseCalcSettings(c)
      expect(x.sign_spans.basis, e.id).toEqual({ ayanamsa: s.core.ayanamsa.mode, nodes: s.core.nodes.type, topocentric: s.core.positions.topocentric })
      const moon = Math.floor(e.bodies.Mo.lon / 30)
      const lagna = Math.floor(e.bodies.As.lon / 30)
      expect(x.aspect_spans.map((a) => a.target_sign), e.id).toEqual([moon, lagna, moon, lagna])
    })
  })

  it('on the reference chart equals the four engine entries over [jdUt, jdUt + 730.5)', () => {
    initEphemeris(EPHE_DIR)
    const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
    const input = states.reference?.input
    if (input === undefined) throw new Error('no reference state')
    const settings: CalcSettings = DEFAULT_CALC_SETTINGS
    const chart = computeChart(input, settings, { sensitivity: false })
    const x = transitSpansExtDump({ id: 'reference', chart, dumpSettings: undefined, case: null })
    if (x === null) throw new Error('reference: transit-spans-ext is null')
    expectShape(x, 'reference')
    const w = { startJdUt: chart.time.jdUt, endJdUt: chart.time.jdUt + TRANSIT_SPANS_EXT_WINDOW_DAYS }
    const span = (s: { start: number; end: number }) => ({ start_jd: s.start, end_jd: s.end })

    const go1 = transitSignSpans({ input, settings, bodies: [...PLANET_IDS], ...w })
    expect(x.sign_spans).toEqual({
      basis: go1.basis,
      spans: go1.spans.map((b) => ({
        body: b.body,
        signs: b.signs.map((s) => ({ start_jd: s.start, end_jd: s.end, sign: s.sign, entered_by: s.enteredBy, left_by: s.leftBy })),
        vakra: b.vakra.map(span),
      })),
    })
    const targets = [chart.bodies.Mo.sign, chart.lagna.sign]
    expect(x.aspect_spans).toEqual(
      (['Ju', 'Sa'] as const).flatMap((body) =>
        targets.map((targetSign) => {
          const g = gocaraAspectSpans({ input, settings, body, targetSign, ...w })
          return { body, target_sign: targetSign, occupy: g.occupy.map(span), aspect: g.aspect.map((a) => ({ ...span(a), nth: a.nth })), tag: g.tag, source: g.source }
        }),
      ),
    )
    expect(x.double_transit).toEqual(
      x.double_transit.map(({ x: n, reference, variant }) => {
        const d = doubleTransitSpans({ input, settings, x: n, reference, variant, ...w })
        return { x: n, reference, variant, spans: d.spans.map(span), unverified: d.unverified, source: d.source }
      }),
    )
    // GO5's reply, in time order (§5.2 step 6), re-sorted into the dump order (§8.1, D10)
    const go5 = transitContacts({ input, settings, bodies: ['Sa', 'Ju', 'Ra', 'Ke'], natalPoints: [...POINTS], ...w })
    const reply = go5.contacts.map((c) => ({ body: c.body, point: c.point, point_lon: c.pointLon, t_jd: c.jdUt, motion: c.motion, pass: c.pass }))
    const resorted = [...reply].sort((a, b) => {
      const ka = dumpKey(a)
      const kb = dumpKey(b)
      const j = ka.findIndex((v, n) => v !== kb[n])
      return j < 0 ? 0 : (ka[j] as number) - (kb[j] as number)
    })
    expect(x.contacts).toEqual(resorted)
    expect(x.contacts.length).toBeGreaterThan(0)
    // the reference chart has Jupiter and the mean nodes retrograde at birth: their departures are not listed (F2)
    expect([chart.bodies.Ju.speedLon < 0, chart.bodies.Ra.speedLon < 0, settings.core.nodes.type]).toEqual([true, true, 'mean'])
    expect(x.contacts.filter((c) => c.body === c.point && c.t_jd - x.window.start_jd <= ONE_SECOND_DAYS)).toEqual([])
  })

  it('F3: case R0091 of the 500-case run (seed 4242): Ketu’s departure lies past t0 + 1 ms and is still not listed, by D9 alone too', () => {
    const R0091: DumpCase = { id: 'R0091', jd_ut: 2487486.755070573, lat: 43.51950516922916, lon: 136.17345909311945, alt: 0, tz_offset_hours: 9, delta_t: 0.001073614012305994 }
    const [e] = dumpCases([R0091])
    if (e === undefined || 'error' in e) throw new Error(`R0091: ${e === undefined ? 'no entry' : e.error}`)
    const x = e['transit-spans-ext']
    if (x === undefined || x === null) throw new Error(`R0091: transit-spans-ext is ${String(x)}`)
    const t0 = x.window.start_jd
    expect(x.contacts.filter((c) => c.body === c.point && c.t_jd - t0 <= ONE_SECOND_DAYS)).toEqual([])
    // in the dump's frame, the scan reports that departure 1.006 ms after t0: SE's mean node holds Ketu's natal longitude
    // for a while after t0 (IR-GO §5.2 step 5)
    const dt = R0091.delta_t as number
    const { departure, plain } = withUserDeltaT(dt, () => {
      const chart = computeChartForInstant(R0091, DEFAULT_CALC_SETTINGS, () => dt * 86400)
      expect(chart.time.jdUt).toBe(t0)
      const P = chart.bodies.Ke.lon
      const end = t0 + TRANSIT_SPANS_EXT_WINDOW_DAYS
      const [scan] = scanTransits(chart.settings, chart.input.place, ['Ke'], t0 - CONTACT_LOOKBACK_DAYS, t0, end, { kind: 'arc', b0: [P] })
      expect(scan?.initial.lon).toBe(P)
      // Ketu's natal longitude as a plain point, without its time of birth, so that only the departure rule (D9) can
      // drop the departure (IR-GO §5.2 step 5)
      return {
        departure: scan?.crossings[0]?.find((c) => c.jdUt > t0 && c.from === 0 && c.to === 11),
        plain: transitContactsAt(chart.settings, chart.input.place, ['Ke'], [{ point: 'Ke', lon: P }], t0, end).contacts,
      }
    })
    expect(departure?.motion).toBe('retrograde')
    const delay = (departure?.jdUt ?? t0) - t0
    expect(delay > ONE_MS_DAYS && delay < ONE_SECOND_DAYS, `delay ${delay * 86_400_000} ms`).toBe(true)
    expect(plain.filter((c) => c.jdUt - t0 <= ONE_SECOND_DAYS)).toEqual([])
    expect(plain.map((c) => ({ body: c.body, point: c.point, point_lon: c.pointLon, t_jd: c.jdUt, motion: c.motion, pass: c.pass }))).toEqual(
      x.contacts.filter((c) => c.body === 'Ke' && c.point === 'Ke'),
    )
  })

  it('is null when the window, with the 400-day lookback, leaves the ephemeris range, and not null just inside it', () => {
    initEphemeris(EPHE_DIR)
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const at = (jd: number) => {
      const c: InstantCase = { id: `edge ${jd}`, jd_ut: jd, lat: 13.0878, lon: 80.2785, alt: 6, tz_offset_hours: 5.5 }
      const chart = computeChartForInstant(c, DEFAULT_CALC_SETTINGS, sweDeltaTSeconds)
      return { jd: chart.time.jdUt, x: transitSpansExtDump({ id: c.id, chart, dumpSettings: undefined, case: null }) }
    }
    const early = at(jdUtMin + CONTACT_LOOKBACK_DAYS - 1)
    expect(early.jd - CONTACT_LOOKBACK_DAYS).toBeLessThan(jdUtMin)
    expect(early.x).toBeNull()
    const late = at(jdUtMax - TRANSIT_SPANS_EXT_WINDOW_DAYS + 1)
    expect(late.jd + TRANSIT_SPANS_EXT_WINDOW_DAYS).toBeGreaterThan(jdUtMax)
    expect(late.x).toBeNull()
    for (const inside of [at(jdUtMin + CONTACT_LOOKBACK_DAYS + 1), at(jdUtMax - TRANSIT_SPANS_EXT_WINDOW_DAYS - 1)]) {
      expect(inside.x).not.toBeNull()
      expect(inside.x?.window.start_jd).toBe(inside.jd)
    }
  })
})
