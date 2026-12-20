/**
 * The Gocara Strands (T1-03; docs/spec/redesign/IN-strands.md; INSTRUMENTS-PORT §6.6 S14 unit tests). Every chart,
 * ledger, series and contact list is the engine's own (computeChart, transitLedger, transitSeries and transitContacts
 * on test/fixtures/instrument-states.json's reference, second-chart and unknown-time inputs); every expected value is
 * the engine's.
 *
 * - F5: y(λ) = y_ref − k·wrap180(λ − λ_ref) with k = H/390 (1.415 px/° at H = 552); the scale prints `1 px = 0.70°`
 *   (truncated, IN-strands §3).
 * - T-ANG: at 200 random instants per strand the drawn path's y is the engine's λ within 0.01°·k; every strand path
 *   breaks at the wrap seam (no segment longer than half the turn).
 * - T-TIME: station circles and sign entries stand at x(jdUt), x⁻¹ within 1 s; the entry vertex carries the boundary λ.
 * - Vakra stretches dashed exactly over the ledger's retrograde spans; Rāhu and Ketu two hairlines 2 px apart about an
 *   unstroked centre path; contacts = GO5's, every one numbered by its pass (rings closer than 12 px one group with
 *   one numeral, beside or on a leader; two grahas' differing passes named by graha); BAV chips = `bav[g][sign]`; the Śani lane's Sāṛhe Sātī spans = `saturn.sadeSati.merged`;
 *   the station letters in the label script (`व`, `मा` under Devanagari).
 * - The words: the rule line (the split's one Unverified Badge, the degree-window and Lagna-Kaṇṭaka variants as the
 *   Badge, one width under an unknown time), the title case, the accessible name's reference.
 * - The unknown time (IN-strands §9): the Moon range's staff label placed; the contacts with its edges worded by the
 *   edge; Śani's zones undetermined where the engine says their reference varies (no span drawn or spoken).
 * - T-FAIL: Ketu ≠ Rāhu + 180° and a station outside the series window each fail closed.
 * - The kit's audit passes on the base and its state at 1440 and 1280; S14-A1 (no leader behind a label, a chip or a
 *   pill); S14-A2 (the unknown-time kakṣyā dots and no noon value).
 * - The ledger's budget: the shipped transitLedger over the default 36-month window, all nine grahas (the figure is
 *   printed; a loaded machine's figure is noisy, the lead re-measures).
 * - A kept reply (IN-strands §5) stands in only for another request: mounted on the fake document (kit fixtures) in
 *   `<Activity>`, a card shown again after the cache was emptied pends.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, Activity, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { computeChart, initEphemeris, mergeCalcSettings, transitContacts, transitLedger, transitSeries } from '@engine/index'
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { citedNumerals, toNumerals } from '@shared/format'
import type { ChartInput, ChartResult, PlanetId, TransitCrossing, TransitLedger, TransitSeries } from '@shared/types'
import { auditPasses, auditScene, TEXT_GAP_PX } from '../../../src/renderer/src/instruments/kit/audit'
import type { Joint } from '../../../src/renderer/src/instruments/kit/cache'
import { INSTANT_END, INSTANT_MIN, instantInRange } from '../../../src/renderer/src/instruments/kit/bus'
import { checkState, firstFailure } from '../../../src/renderer/src/instruments/kit/checks'
import { lonSpoken, noonScan, scanNoon, TRUNCATED } from '../../../src/renderer/src/instruments/kit/format'
import { lonY, lonYInv, scaleText, timeX, timeXInv, wrap180 } from '../../../src/renderer/src/instruments/kit/frames'
import { LEFT_LEAD } from '../../../src/renderer/src/instruments/kit/leftOut'
import { ruleLadder, tagSaid } from '../../../src/renderer/src/instruments/kit/rule'
import { ASCENT, DESCENT, grow, type Box, type Mark, type Pt, type Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { CAP_H, testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { DAY_MARKS_DAYS, LANE_H, leftWords, plotHeight, shiftFrame, shiftTarget, stBase, stGeom, stState, strandRuns, type AxisTick, type DayTick, type StInput, type StGeom } from '../../../src/renderer/src/instruments/strands/layout'
import {
  ariaLabel,
  birthClock,
  bySignLines,
  canGoOn,
  canStep,
  clampInstant,
  contactPoints,
  contactWords,
  defaultWindow,
  edgesSaid,
  eventPast,
  eventSaid,
  fetchFor,
  followChange,
  followInstant,
  gutterRows,
  instantSaid,
  INSTANT_LAST,
  isRefused,
  kakshyaDots,
  layerKey,
  layersOf,
  MONTH,
  moonSignWhen,
  moonSignWords,
  panOutWindow,
  pendingSeries,
  phaseWords,
  refLon,
  refSaid,
  resumeWords,
  returnsIn,
  returnWords,
  RULE_SOURCE,
  ruleShort,
  ruleShown,
  ruleTags,
  rowInstant,
  ruleWhat,
  selectionSaid,
  signAt,
  shownBodies,
  spokenLines,
  staffLines,
  strandChecks,
  strandData,
  unverifiedKeys,
  windowContacts,
  windowEvents,
  windowLimitSaid,
  windowSaid,
  zoomNext,
  zonePassage,
  zonesOpen,
  type MoonEdges,
  type StrandData,
  type Win,
  type Words,
} from '../../../src/renderer/src/instruments/strands/model'
import { useKept } from '../../../src/renderer/src/instruments/strands/kept'
import { firstRequests, ledgerBodies, ledgerReq, reqCtx } from '../../../src/renderer/src/instruments/strands/requests'
import { gocharaAlts, gocharaRows, verdictKey, type GocharaAlt, type GocharaViewRow } from '../../../src/renderer/src/model/gochara'
import { VARIES_SR } from '../../../src/renderer/src/components/planetFacts'
import { chartZone, fmtTime, type ZoneSpec } from '../../../src/renderer/src/model/time'
import { DATE_RANGE_MESSAGE } from '../../../src/renderer/src/model/parseInput'
import { ZONES } from '../../../src/renderer/src/model/saturnCycle'
import { pointAbbr, pointName, signAbbr, signName } from '../../../src/renderer/src/model/names'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { gochara } from '@shared/astro/gochara'
import { houseFrom } from '@shared/astro/houseFrom'
import type { JyotishApi } from '@shared/api'
import { installDom } from './kit/fixtures/fakeDom'

const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
const settings = mergeCalcSettings({})

/** 1 December 2026 0h UT: the instant the default window is laid out about. */
const NOW = 2461375.5
/**
 * The drawing's boxes (IN-strands §2): 1440 × 900 and 1280 × 800 (the e2e's 629 × 608 and 469 × 508 cards), less the
 * card's chrome and the body's 18 px note line (`.st-note`, transits.css; review 2: always there, the Moon's caption
 * under an unknown time and what the drawing left out); and the least, a 1280-wide card at its least height (449 px,
 * 1280 × 720), whose plot is 300 px and its ghost bands 11.5 px.
 */
const BODY = { '1440': { w: 606, h: 536 - 18 }, '1280': { w: 446, h: 433 - 18 }, least: { w: 446, h: 355 } } as const

const words: Words = { date: (jd) => `JD ${jd.toFixed(2)}`, graha: (g) => g, sign: (s) => `sign ${s + 1}`, num: (s) => s, moonRange: null, moonEdges: null, moonSign: (i) => `moon sign ${i}` }

interface Built {
  chart: ChartResult
  win: Win
  ledger: TransitLedger
  series: Map<PlanetId, TransitSeries>
  strands: StrandData[]
  inp: StInput
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** A UT date's parts at a JD. */
const utParts = (jd: number): { year: number; month: number; day: number } => {
  const d = new Date(Math.round((jd - 2440587.5) * 86400) * 1000)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() }
}

/**
 * The axis's ticks over a window on the UT clock, as the card's `monthTicks` and `dayTicks` give them on a UTC zone: each
 * month's first day, and each other day where the window is DAY_MARKS_DAYS or shorter.
 */
function utTicks(win: Win): { ticks: AxisTick[]; days: DayTick[] } {
  const ticks: AxisTick[] = []
  const days: DayTick[] = []
  for (let t = Math.ceil(win.start - 0.5) + 0.5; t < win.end; t++) {
    const p = utParts(t)
    if (p.day === 1) ticks.push({ t, month: p.month, year: p.year })
    else if (t > win.start && win.end - win.start <= DAY_MARKS_DAYS) days.push({ t, ...p })
  }
  return { ticks, days }
}

/** The engine's data for a chart over a window, as `useStrands` asks for it, and the layout's input. */
function build(chart: ChartResult, win: Win, bodies: readonly PlanetId[], o: { pins?: PlanetId[]; kakshya?: boolean; selected?: PlanetId | null; hi?: boolean } = {}): Built {
  const fw = fetchFor(win, null)
  const shown = shownBodies(bodies, (win.end - win.start) / MONTH)
  const ledger = transitLedger(chart.input, chart.settings, fw.start, fw.end, ledgerBodies(shown))
  const series = new Map(shown.map((b) => [b, transitSeries({ input: chart.input, settings: chart.settings, bodies: [b], startJdUt: fw.start, endJdUt: fw.end })]))
  const strands = shown.map((b) => strandData(chart, ledger, series.get(b)!, b, win)).filter((d): d is StrandData => !isRefused(d))
  const staff = staffLines(chart, o.pins ?? [])
  const contacts = transitContacts({ input: chart.input, settings: chart.settings, bodies: [...shown], natalPoints: contactPoints(staff), startJdUt: fw.start, endJdUt: fw.end }).contacts
  const { ticks, days } = utTicks(win)
  const inp: StInput = {
    win,
    ref: 'candra',
    lonRef: refLon(chart, 'candra'),
    strands,
    pending: [],
    ledgerPending: false,
    contacts: windowContacts(contacts, shown, win),
    staff,
    gutter: gutterRows(chart, 'candra'),
    dots: o.kakshya ? { focus: 'Sa', dots: kakshyaDots(chart, 'Sa') } : null,
    zones: ledger.saturn,
    zonesOpen: zonesOpen(chart, ledger, win),
    ticks,
    days,
    selected: o.selected ?? null,
    labels: {
      graha: (g) => g,
      sign: (s) => ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'][s]!,
      num: (s) => s,
      refKey: 'Mo',
      zone: (z) => ({ text: z }),
      month: (m) => MONTHS[m]!,
      station: (st) => (o.hi ? { text: st === 'retrograde' ? 'व' : 'मा', lang: 'sa-Deva' } : { text: st === 'retrograde' ? 'R' : 'D' }),
      avTerm: o.hi ? { text: 'अष्टकवर्ग', lang: 'sa-Deva' } : { text: 'aṣṭakavarga', lang: 'sa-Latn' },
    },
    titles: { graha: (g) => g, sign: (s) => `sign ${s + 1}`, date: words.date, contact: (c) => contactWords(c, words), contactSaid: (c) => contactWords(c, words), moonSign: words.moonSign },
  }
  return { chart, win, ledger, series, strands, inp }
}

const scene = (b: Built, size: { w: number; h: number }): { g: StGeom; s: Scene } => {
  const g = stGeom(size.w, size.h, b.win, b.inp.lonRef)
  return { g, s: stBase(b.inp, g, measure) }
}
const marks = (s: Scene): Mark[] => [...s.static, ...s.dynamic]
/** The card's label words under Devanagari labels, as Strands.tsx builds them from the display settings. */
const HI = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' as const } }
const hiLabels = (l: StInput['labels']): StInput['labels'] => ({ ...l, graha: (g) => pointAbbr(g, HI), sign: (s) => signAbbr(s, 'hi'), refKey: pointAbbr('Mo', HI), lang: 'sa-Deva' })
/** The Śani lane's undetermined zones' names, each its own text, in order. */
const openNames = (s: Scene): Scene['text'][number][] => s.text.filter((x) => /^zn-open-z\d+$/.test(x.id))
const paths = (s: Scene, cls: string, g?: PlanetId): (Mark & { t: 'path' })[] => marks(s).filter((m): m is Mark & { t: 'path' } => m.t === 'path' && m.cls.split(' ').includes(cls) && (g === undefined || m.data?.g === g))
const audited = (s: Scene): void => {
  const a = auditScene(s)
  expect(a.problems, a.problems.join('\n')).toEqual([])
  expect(auditPasses(a)).toBe(true)
}

/** The y values of a set of polyline pieces at x. */
function ysAt(pieces: readonly (readonly Pt[])[], x: number): number[] {
  const out: number[] = []
  for (const pc of pieces)
    for (let i = 0; i + 1 < pc.length; i++) {
      const [ax, ay] = pc[i]!
      const [bx, by] = pc[i + 1]!
      if (x < Math.min(ax, bx) || x > Math.max(ax, bx) || ax === bx) continue
      out.push(ay + ((by - ay) * (x - ax)) / (bx - ax))
    }
  return out
}

/** A seeded uniform generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The engine's chart of an instant (whole seconds) at the natal place, in UTC. */
function chartAt(natal: ChartResult, jd: number): ChartResult {
  const d = new Date(Math.round((jd - 2440587.5) * 86400) * 1000)
  const input: ChartInput = {
    name: 'Transit',
    dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() },
    place: natal.input.place,
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: 0,
    offsetChoice: null,
  }
  return computeChart(input, natal.settings, { sensitivity: false })
}

/** The engine's sidereal λ of a body at an instant (whole seconds), from a UTC chart at the natal place. */
const engineLon = (natal: ChartResult, body: PlanetId, jd: number): number => chartAt(natal, jd).bodies[body].lon

/** Whether a segment enters a box shrunk by `inset` (touching an edge is not entering). */
function segEnters(p: Pt, q: Pt, b: Box, inset = 0.5): boolean {
  const x0 = b.x0 + inset
  const x1 = b.x1 - inset
  const y0 = b.y0 + inset
  const y1 = b.y1 - inset
  if (x1 <= x0 || y1 <= y0) return false
  let t0 = 0
  let t1 = 1
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  for (const [pp, qq] of [
    [-dx, p[0] - x0],
    [dx, x1 - p[0]],
    [-dy, p[1] - y0],
    [dy, y1 - p[1]],
  ] as const) {
    if (pp === 0) {
      if (qq < 0) return false
      continue
    }
    const r = qq / pp
    if (pp < 0) t0 = Math.max(t0, r)
    else t1 = Math.min(t1, r)
    if (t0 > t1) return false
  }
  return t1 - t0 > 1e-9
}

/** The gap between two boxes (negative where they overlap). */
const boxGapOf = (a: Box, b: Box): number => Math.max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1)

const charts = {} as Record<'ref' | 'second' | 'unknown', ChartResult>
const built = {} as Record<'ref' | 'refMoon' | 'second2032' | 'partner' | 'unknown', Built>

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  charts.ref = computeChart(states.reference!.input, settings)
  charts.second = computeChart(states.secondChart!.input, settings)
  charts.unknown = computeChart(states.unknownTime!.input, settings)
  built.ref = build(charts.ref, defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke', 'Ma', 'Su'], { pins: ['Ju'], selected: 'Ma' })
  built.refMoon = build(charts.ref, { start: NOW - MONTH, end: NOW + 2 * MONTH }, ['Sa', 'Ju', 'Ra', 'Ke', 'Mo', 'Me', 'Ve'])
  // the second chart about 8 June 2032 (the e2e's crowded cakra)
  built.second2032 = build(charts.second, defaultWindow(2463391.5), ['Sa', 'Ju', 'Ra', 'Ke'])
  // the same chart over the month from JD 2462795.5 (2030-09-14): Śani, retrograde, stands 1.16° to 1.2° from Ketu all
  // month (the engine's λ: 1.36° at 2462780, 1.16° at 2462800, 1.49° at 2462820), under 1.5 px at every plot height,
  // so where the left-end labels stand the two strands read as one ink and Śani is named by a partner label
  // (IN-strands §4). (The 2032 window above holds them 16° to 108° apart.)
  built.partner = build(charts.second, { start: 2462795.5, end: 2462795.5 + MONTH }, ['Sa', 'Ju', 'Ra', 'Ke'])
  built.unknown = build(charts.unknown, defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke'], { kakshya: true })
}, 240_000)

describe('F5: the frame', () => {
  it('k = H/390 (1.415 px/° at H = 552); the plot height is floor(h) − 55 within 300 and 552; the scale truncates to 1 px = 0.70°', () => {
    expect(plotHeight(607)).toBe(552)
    expect(plotHeight(900)).toBe(552)
    expect(plotHeight(507)).toBe(452)
    expect(plotHeight(300)).toBe(300)
    const g = stGeom(1040, 607, defaultWindow(NOW), 100)
    expect(g.k).toBeCloseTo(552 / 390, 12)
    expect(g.k.toFixed(3)).toBe('1.415')
    expect(scaleText(1 / g.k)).toBe('1 px = 0.70°')
    expect(ruleWhat('candra', false, g.k)).toBe('Longitude ↑ · centred on natal Candra · 1 px = 0.70° · BAV width split at 4')
    // y(λ) = y_ref − k·wrap180(λ − λ_ref)
    for (const lon of [100, 100 + 179.9, 100 - 179.9, 0, 359.99]) expect(lonY(g.lf, lon)).toBeCloseTo(g.yRef - g.k * wrap180(lon - 100), 9)
  })
})

describe('T-ANG and the seams', () => {
  it('at 200 random instants per strand the drawn y is the engine λ within 0.01°·k; no strand segment crosses the seam', () => {
    for (const [name, b] of [
      ['ref', built.ref],
      ['refMoon', built.refMoon],
    ] as const) {
      const { g, s } = scene(b, BODY['1440'])
      const r = rng(4242)
      for (const d of b.strands) {
        const cls = d.node ? 'st-nc' : 'st-sd'
        const main = paths(s, cls, d.body).filter((m) => !m.cls.includes('st-gh') && !m.cls.includes('st-sel'))
        const pieces = main.flatMap((m) => m.pieces)
        expect(pieces.length, `${name} ${d.body}: drawn`).toBeGreaterThan(0)
        let worst = 0
        for (let i = 0; i < 200; i++) {
          const t = Math.round((b.win.start + (b.win.end - b.win.start) * (0.001 + 0.998 * r())) * 86400) / 86400
          const x = timeX(g.tf, t)
          const want = lonY(g.lf, engineLon(b.chart, d.body, t))
          const ys = ysAt(pieces, x)
          expect(ys.length, `${name} ${d.body} at JD ${t}: a y at x`).toBeGreaterThan(0)
          const err = Math.min(...ys.flatMap((y) => [Math.abs(y - want), Math.abs(y - want - 360 * g.k), Math.abs(y - want + 360 * g.k)]))
          worst = Math.max(worst, err)
        }
        expect(worst, `${name} ${d.body}: worst |Δy| ${worst.toFixed(5)} px`).toBeLessThanOrEqual(0.01 * g.k)
        // the seam: every segment shorter than half the turn, every main piece inside the main band
        for (const pc of pieces) {
          for (let i = 0; i + 1 < pc.length; i++) expect(Math.abs(pc[i + 1]![1] - pc[i]![1])).toBeLessThan(180 * g.k)
          for (const [, y] of pc) {
            expect(y).toBeGreaterThanOrEqual(g.mainTop - 1e-6)
            expect(y).toBeLessThanOrEqual(g.mainBot + 1e-6)
          }
        }
      }
    }
  }, 240_000)
})

describe('T-TIME: stations, sign entries and the vakra stretches', () => {
  it('station circles at x(jdUt), x⁻¹ within 1 s; each sign entry a vertex at x(jdUt) on the boundary λ', () => {
    const b = built.ref
    const { g, s } = scene(b, BODY['1440'])
    let stations = 0
    for (const d of b.strands) {
      for (const st of d.stations) {
        const c = marks(s).find((m) => m.t === 'circle' && m.cls.startsWith('st-stn') && Math.abs(m.cx - timeX(g.tf, st.jdUt)) < 1e-6)
        expect(c, `${d.body} station at JD ${st.jdUt}`).toBeDefined()
        if (c?.t !== 'circle') continue
        expect(Math.abs(timeXInv(g.tf, c.cx) - st.jdUt) * 86400).toBeLessThan(1)
        stations++
      }
      const pieces = paths(s, d.node ? 'st-nc' : 'st-sd', d.body)
        .filter((m) => !m.cls.includes('st-gh'))
        .flatMap((m) => m.pieces)
      for (const e of d.entries) {
        const x = timeX(g.tf, e.jdUt)
        const v = pieces.flat().find((p) => Math.abs(p[0] - x) < 1e-6)
        expect(v, `${d.body} enters sign ${e.to} at JD ${e.jdUt}: a vertex`).toBeDefined()
        expect(Math.abs(timeXInv(g.tf, v![0]) - e.jdUt) * 86400).toBeLessThan(1)
        const boundary = 30 * (e.motion === 'direct' ? e.to : e.from)
        const want = lonY(g.lf, boundary)
        const dy = Math.min(Math.abs(v![1] - want), Math.abs(v![1] - want - 360 * g.k), Math.abs(v![1] - want + 360 * g.k))
        expect(dy, `${d.body} entry y`).toBeLessThanOrEqual(0.01 * g.k)
      }
    }
    expect(stations).toBeGreaterThan(0)
    // T-COUNT: the scene's counts are the ledger's events in the window for the shown strands
    const evs = b.ledger.events.filter((e) => b.strands.some((d) => d.body === e.body) && e.jdUt >= b.win.start && e.jdUt < b.win.end)
    expect(s.counts.stations ?? 0).toBe(evs.filter((e) => e.kind === 'station' && e.body !== 'Ra' && e.body !== 'Ke').length)
    expect(s.counts.crossings ?? 0).toBe(evs.filter((e) => e.kind === 'sign').length)
  })

  it('the dashed stretches are exactly the ledger’s retrograde spans in the window', () => {
    const b = built.ref
    const { g, s } = scene(b, BODY['1440'])
    for (const d of b.strands) {
      if (d.node) continue
      const vk = paths(s, 'st-vk', d.body).filter((m) => !m.cls.includes('st-gh') && !m.cls.includes('st-sel'))
      const xs = vk.flatMap((m) => m.pieces.flat().map((p) => p[0]))
      const spans = d.retro.map((r) => [Math.max(r.start, b.win.start), Math.min(r.end, b.win.end)] as const).filter(([a, z]) => z > a)
      if (!spans.length) {
        expect(vk.length, `${d.body}: no retrograde span, no dash`).toBe(0)
        continue
      }
      // every dashed vertex inside a span; each span's ends are dashed vertices (within 1 s)
      for (const x of xs) expect(spans.some(([a, z]) => x >= timeX(g.tf, a) - 1e-6 && x <= timeX(g.tf, z) + 1e-6)).toBe(true)
      for (const [a, z] of spans) {
        for (const t of [a, z]) expect(xs.some((x) => Math.abs(timeXInv(g.tf, x) - t) * 86400 < 1)).toBe(true)
      }
      // every solid vertex outside the spans' interiors
      const solid = paths(s, 'st-sd', d.body).filter((m) => !m.cls.includes('st-vk') && !m.cls.includes('st-gh') && !m.cls.includes('st-sel'))
      for (const x of solid.flatMap((m) => m.pieces.flat().map((p) => p[0]))) expect(spans.some(([a, z]) => x > timeX(g.tf, a) + 1e-6 && x < timeX(g.tf, z) - 1e-6)).toBe(false)
    }
  })
})

describe('Marks', () => {
  it('Rāhu and Ketu: two 0.75 px hairlines 2 px apart about an unstroked centre path that carries the frame; no stations', () => {
    const { s } = scene(built.ref, BODY['1440'])
    for (const body of ['Ra', 'Ke'] as const) {
      const centre = paths(s, 'st-nc', body).filter((m) => !m.cls.includes('st-gh'))
      const hair = paths(s, 'st-nd', body).filter((m) => !m.cls.includes('st-gh'))
      expect(centre.length).toBeGreaterThan(0)
      expect(centre.every((m) => m.stroked === false && m.frame?.name === 'lon')).toBe(true)
      expect(hair.length).toBe(2 * centre.length)
      for (let i = 0; i < centre.length; i++) {
        const c = centre[i]!.pieces
        const up = hair[2 * i]!.pieces
        const down = hair[2 * i + 1]!.pieces
        c.forEach((pc, j) =>
          pc.forEach(([x, y], k) => {
            expect(up[j]![k]).toEqual([x, y - 1])
            expect(down[j]![k]).toEqual([x, y + 1])
          }),
        )
      }
      expect(marks(s).some((m) => m.t === 'circle' && m.cls.startsWith('st-stn') && m.data?.g === body)).toBe(false)
    }
  })

  it('the width classes follow bav[g][sign]; the BAV chips are bav[g][sign] at the entries; contacts are GO5’s with their passes', () => {
    const b = built.ref
    const { s } = scene(b, BODY['1440'])
    for (const d of b.strands) {
      if (d.node) continue
      const bav = b.chart.ashtakavarga.bav[d.body as 'Sa']
      expect(d.bav).toEqual(bav)
      const g = stGeom(BODY['1440'].w, BODY['1440'].h, b.win, b.inp.lonRef)
      for (const r of strandRuns(d, g)) {
        const v = bav[r.sign]!
        expect(r.cls).toBe(v < 4 ? 'w1' : v === 4 ? 'w2' : 'w3')
      }
    }
    const chips = s.text.filter((t) => t.cls === 'st-chipt')
    expect(chips.length).toBeGreaterThan(0)
    for (const c of chips) {
      const g = c.data!.g as PlanetId
      expect(Number(c.text)).toBe(b.chart.ashtakavarga.bav[g as 'Sa'][c.data!.sign as number])
      expect(b.strands.find((d) => d.body === g)!.entries.some((e) => e.jdUt === c.data!.t)).toBe(true)
    }
  })

  it('a BAV chip stands in the band of the sign it gives (data.sign), retrograde re-entries too (Śani’s 4 at 2027-10-20, Guru’s 5 at 2028-02-28)', () => {
    let retro = 0
    for (const b of [built.ref, built.second2032])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { g, s } = scene(b, size)
        const chips = s.text.filter((t) => t.cls === 'st-chipt')
        expect(chips.length).toBeGreaterThan(0)
        for (const c of chips) {
          const at = `${b.chart.input.name} ${size.w}: ${c.data!.g} chip ${c.text} at JD ${Number(c.data!.t).toFixed(2)}`
          const e = b.strands.find((d) => d.body === c.data!.g)!.entries.find((x) => x.jdUt === c.data!.t)!
          if (e.motion === 'retrograde') retro++
          // a re-entry against the graha's mean direction worded by the ledger's `contrary`, as the Traditional events
          // table words it (IN-strands §4)
          expect(c.title, at).toMatch(e.contrary ? /^\S+ enters sign \d+ JD [\d.]+, moving back: BAV \d+ in sign \d+$/ : /^\S+ enters sign \d+ JD [\d.]+: BAV \d+ in sign \d+$/)
          // the knock-out chip under the numeral: both its edges read as a longitude in the sign entered (it may touch
          // the boundary)
          const cx = (c.box.x0 + c.box.x1) / 2
          const cy = (c.box.y0 + c.box.y1) / 2
          const r = marks(s).find((m): m is Mark & { t: 'rect' } => m.t === 'rect' && m.cls === 'st-chip' && cx > m.x && cx < m.x + m.w && cy > m.y && cy < m.y + m.h)
          expect(r, at).toBeDefined()
          for (const y of [r!.y + 0.01, r!.y + r!.h - 0.01]) expect(Math.floor(lonYInv(g.lf, y) / 30), at).toBe(c.data!.sign)
        }
      }
    // the windows hold retrograde re-entries (the defect stood their chips in the sign being left)
    expect(retro).toBeGreaterThan(0)
  })

  it('contacts: one ring per GO5 contact, every one numbered by its pass at 1440 and 1280 (rings closer than 12 px one group, one numeral, beside or on a leader)', () => {
    let numbered = 0
    let multi = 0
    for (const b of [built.ref, built.second2032])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}`
        audited(s)
        const rings = marks(s).filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && m.cls === 'st-ct')
        expect(rings.length, at).toBe(b.inp.contacts!.length)
        expect(rings.length, `${at}: contacts in the window`).toBeGreaterThan(0)
        // review 2: the body's note line takes 18 px from the plot. At 1280 the reference's first passes of Sūrya and Guru
        // over the natal Candra and Lagna (four rings within 10 px, the two staff lines 0.5 px apart) find no slot: the
        // group is counted (C19) and named in the note's words (C21), the one contact numeral the note line costs
        const counted = b === built.ref && size === BODY['1280'] ? b.inp.contacts!.filter((c) => c.pass === 1 && (c.body === 'Su' || c.body === 'Ju') && (c.point === 'Mo' || c.point === 'As') && c.jdUt < NOW) : []
        expect(s.counts.contactsLeft ?? 0, `${at}: the contacts left unnumbered`).toBe(counted.length ? 1 : 0)
        if (counted.length) {
          expect(counted.length, `${at}: the group's four rings`).toBe(4)
          const named = leftWords(s).filter((w) => w.startsWith('the pass numeral of '))
          expect(named.length, `${at}: one group named in the note`).toBe(1)
          expect(named[0]!.slice('the pass numeral of '.length).split(' and ').sort(), `${at}: the group's contacts in its words`).toEqual(counted.map((c) => contactWords(c, words)).sort())
        }
        const nums = s.text.filter((t) => t.cls === 'st-ctt')
        expect(nums.length, at).toBe((s.counts.contactGroups ?? 0) - (counted.length ? 1 : 0))
        for (const c of b.inp.contacts!) {
          if (counted.includes(c)) continue
          const n = nums.find((t) => String(t.data!.g).split(' ').includes(c.body) && String(t.data!.ts).split(' ').map(Number).includes(c.jdUt))
          expect(n, `${at}: ${c.body} meets ${c.point} at JD ${c.jdUt} numbered`).toBeDefined()
          expect(String(n!.data!.passes).split(' ').map(Number)).toContain(c.pass)
          numbered++
        }
        for (const n of nums) {
          const gs = String(n.data!.g).split(' ')
          if (gs.length > 1) multi++
          // one pass list for every graha of the group: the numeral is it; else each graha's token with its passes
          const own = (g: string): string => [...new Set(b.inp.contacts!.filter((c) => c.body === g && String(n.data!.ts).split(' ').map(Number).includes(c.jdUt)).map((c) => c.pass))].join(' ')
          const same = gs.every((g) => own(g) === n.data!.passes)
          expect(n.text, at).toBe(same ? String(n.data!.passes) : gs.map((g) => `${g} ${own(g)}`).join(' '))
          // a numeral on a leader: the leader's far end 2 px from its box, its near end 1 px off a ring of the group
          if (!n.data!.lead) continue
          const grpRings = rings.filter((r) => r.data!.grp === n.data!.grp)
          const l = paths(s, 'inst-leader').find((m) => {
            const pc = m.pieces[0]!
            const e = pc[pc.length - 1]!
            return Math.abs(e[0] - (n.box.x0 + n.box.x1) / 2) < 0.01 && (Math.abs(e[1] - n.box.y1) < 2.01 || Math.abs(e[1] - n.box.y0) < 2.01)
          })
          expect(l, `${at}: numeral ${n.text} at x ${n.box.x0.toFixed(1)} on a leader`).toBeDefined()
          const p0 = l!.pieces[0]![0]!
          expect(grpRings.some((r) => Math.abs(Math.hypot(p0[0] - r.cx, p0[1] - r.cy) - 4) < 0.01)).toBe(true)
        }
        // rings closer than 12 px are of one group (a group chains rings each closer than 12 px to another of it)
        for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) if (Math.hypot(rings[i]!.cx - rings[j]!.cx, rings[i]!.cy - rings[j]!.cy) < 12) expect(rings[i]!.data!.grp, at).toBe(rings[j]!.data!.grp)
        const byGrp = new Map<number, (Mark & { t: 'circle' })[]>()
        for (const r of rings) byGrp.set(Number(r.data!.grp), [...(byGrp.get(Number(r.data!.grp)) ?? []), r])
        for (const list of byGrp.values()) if (list.length > 1) for (const r of list) expect(list.some((q) => q !== r && Math.hypot(q.cx - r.cx, q.cy - r.cy) < 12)).toBe(true)
      }
    expect(numbered).toBeGreaterThan(0)
    // the reference window holds rings of two grahas closer than 12 px (Śani, Sūrya and Maṅgala at the natal Guru, 2028)
    expect(multi).toBeGreaterThan(0)
  })

  it('contacts: a group of two grahas whose passes differ names each graha’s (`Sa 2 Su 1`)', () => {
    const b = built.second2032
    const c0 = b.inp.contacts![0]!
    const other = (['Su', 'Ma', 'Sa', 'Ju'] as const).find((g) => g !== c0.body)!
    const contacts = [c0, { ...c0, body: other, pass: c0.pass + 1, jdUt: c0.jdUt + 0.5 }]
    const g = stGeom(BODY['1440'].w, BODY['1440'].h, b.win, b.inp.lonRef)
    const s = stBase({ ...b.inp, contacts }, g, measure)
    const nums = s.text.filter((t) => t.cls === 'st-ctt')
    expect(nums.map((t) => t.text)).toEqual([`${c0.body} ${c0.pass} ${other} ${c0.pass + 1}`])
    expect(nums[0]!.data!.g).toBe(`${c0.body} ${other}`)
    expect(s.counts.contactsLeft ?? 0).toBe(0)
  })

  it('the station letters are R and D, and व and मा under Devanagari labels', () => {
    const { s } = scene(built.ref, BODY['1440'])
    const en = s.text.filter((t) => t.cls === 'st-stt')
    expect(en.length).toBeGreaterThan(0)
    expect(new Set(en.map((t) => t.text))).toEqual(new Set(['R', 'D']))
    const hi = build(charts.ref, defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke'], { hi: true })
    const h = scene(hi, BODY['1440']).s.text.filter((t) => t.cls === 'st-stt')
    expect(h.length).toBeGreaterThan(0)
    expect(new Set(h.map((t) => t.text))).toEqual(new Set(['व', 'मा']))
    expect(h.every((t) => t.lang === 'sa-Deva')).toBe(true)
  }, 120_000)

  it('the Śani lane’s Sāṛhe Sātī spans are saturn.sadeSati.merged within the window', () => {
    // the reference chart about 2032-06-08, its Sāṛhe Sātī from JD 2463383.4 by the engine (the default window holds none)
    const b = build(charts.ref, defaultWindow(2463391.5), ['Sa', 'Ju'])
    const { g, s } = scene(b, BODY['1440'])
    const drawn = marks(s).filter((m): m is Mark & { t: 'rect' } => m.t === 'rect' && m.cls.split(' ').includes('st-zn-sadeSati'))
    const want = b.ledger.saturn.sadeSati.merged.filter((m) => m.end > b.win.start && m.start < b.win.end)
    expect(want.length).toBeGreaterThan(0)
    expect(drawn.length).toBe(want.length)
    for (const m of want) {
      const r = drawn.find((x) => x.data?.start === m.start)!
      expect(r.x).toBeCloseTo(timeX(g.tf, Math.max(m.start, b.win.start)), 6)
      expect(r.x + r.w).toBeCloseTo(timeX(g.tf, Math.min(m.end, b.win.end)), 6)
    }
  })

  it('the gutter: each sign’s row in its own band, its SAV the engine’s sarvāṣṭakavarga and its house counted from the reference’s sign (T-EQ; review 1 of wave 3: unread), for the natal Candra, Lagna and Meṣa; no house column from a Moon whose sign varies (§9)', () => {
    // 1987-08-24: the Moon leaves Karka for Siṃha within the date, so the Candra reference has no sign
    const varies = build(computeChart({ ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }, settings), defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke'])
    expect(varies.chart.unknownTime?.moonSigns.length).toBe(2)
    let rows = 0
    let variesRows = 0
    for (const b of [built.ref, built.second2032, built.unknown, varies])
      for (const ref of ['candra', 'lagna', 'mesa'] as const)
        for (const size of Object.values(BODY)) {
          const c = b.chart
          const inp: StInput = { ...b.inp, ref, lonRef: refLon(c, ref), gutter: gutterRows(c, ref) }
          const g = stGeom(size.w, size.h, b.win, inp.lonRef)
          const s = stBase(inp, g, measure)
          const at = `${c.input.name} ${ref} ${size.w}×${size.h}`
          // the reference's sign from the chart itself: none for the Lagna under an unknown time, the Moon's where its
          // sign holds all day
          const moon = c.unknownTime ? (c.unknownTime.moonSigns.length === 1 ? c.unknownTime.moonSigns[0]!.value : null) : c.bodies.Mo.sign
          const rs = ref === 'mesa' ? 0 : ref === 'lagna' ? (c.unknownTime ? null : c.lagna.sign) : moon
          const lf = (s.frames.lon as { kind: 'lon'; f: Parameters<typeof lonY>[0] }).f
          const drawn = s.text.filter((t) => t.cls === 'st-gs')
          expect(drawn.length, at).toBeGreaterThan(0)
          for (const t of drawn) {
            const sign = Number(t.data!.sign)
            // the row's middle in its sign's band: the longitude there in the sign
            const mid = (t.box.y0 + t.box.y1) / 2
            expect(Math.floor((((lonYInv(lf, mid) % 360) + 360) % 360) / 30), `${at}: sign ${sign}'s row at ${mid.toFixed(1)}`).toBe(sign)
            const sav = s.text.find((x) => x.id === `gv-${sign}`)
            const house = s.text.find((x) => x.id === `gh-${sign}`)
            expect(sav?.text, `${at}: sign ${sign}'s SAV`).toBe(c.unknownTime ? undefined : String(c.ashtakavarga.sav[sign]))
            expect(house?.text, `${at}: sign ${sign}'s house`).toBe(rs === null ? undefined : String(((sign - rs + 12) % 12) + 1))
            for (const x of [sav, house]) if (x) expect(x.box.y1, at).toBeCloseTo(t.box.y1, 9)
            if (b === varies && ref === 'candra') variesRows++
            rows++
          }
        }
    expect(rows).toBeGreaterThan(0)
    // the varying Moon's rows were read, each without a house (rs null above)
    expect(variesRows).toBeGreaterThan(0)
  })

  it('the Śani lane’s spans are the ledger’s merged Sāṛhe Sātī, Aṣṭama and Kaṇṭaka passages in the window, each at its own times; where two overlap the lane splits in halves over the overlap alone (Sāṛhe Sātī upper, Aṣṭama lower, Kaṇṭaka the other half), each passage full height elsewhere; each named where a full-height stretch holds it, else counted and named in the note; Kaṇṭaka from the natal Lagna where the settings count it so (T-EQ; review 1 and review 2 of wave 3: overlapping Aṣṭama and Kaṇṭaka were painted one over the other, unnamed)', () => {
    const win = { start: NOW - 6 * MONTH, end: NOW + 54 * MONTH }
    // the second chart (its natal Lagna and Candra signs apart; the reference's share one)
    const fromLagna = build(computeChart(states.secondChart!.input, mergeCalcSettings({ transits: { kantaka: { reference: 'lagna' } } })), win, ['Sa', 'Ju'])
    const fromMoon = build(charts.second, win, ['Sa', 'Ju'])
    // the setting moves the spans: the test reads the Lagna's
    expect(fromLagna.ledger.saturn.kantaka.merged.map((m) => m.start)).not.toEqual(fromMoon.ledger.saturn.kantaka.merged.map((m) => m.start))
    // the reference chart's Sāṛhe Sātī (JD 2463383.4 to 2465982.4 by the engine), cut by the window's end and its start
    const ss = [defaultWindow(2463391.5), { start: 2465600, end: 2465600 + 36 * MONTH }].map((w) => build(charts.ref, w, ['Sa', 'Ju']))
    // the reference chart over 36 months from 2021-07-01: Śani's Aṣṭama (2022-04-29 to 2025-03-29) and Kaṇṭaka
    // (2020-01-24 to 2023-01-17) overlap, his retrograde return from the 8th into the 7th from the Moon (review 2 of wave 3)
    const overlap = build(charts.ref, { start: 2459396.5, end: 2459396.5 + 36 * MONTH }, ['Sa', 'Ju'])
    const halfOf = (z: string, other: string): 'top' | 'bottom' => (z === 'sadeSati' ? 'top' : z === 'ashtama' ? 'bottom' : other === 'ashtama' ? 'top' : 'bottom')
    const seen = { sadeSati: 0, ashtama: 0, kantaka: 0, half: 0, named: 0, away: 0 }
    for (const b of [built.ref, built.second2032, built.partner, built.unknown, fromLagna, fromMoon, ...ss, overlap])
      for (const size of Object.values(BODY)) {
        const { g, s } = scene(b, size)
        const open = b.inp.zonesOpen.map((o) => o.zone as string)
        const x0Of = (m: { start: number }): number => Math.max(56, timeX(g.tf, m.start))
        const x1Of = (m: { end: number }): number => Math.min(g.w, timeX(g.tf, m.end))
        const shown = (['sadeSati', 'ashtama', 'kantaka'] as const).flatMap((z) =>
          open.includes(z) ? [] : b.ledger.saturn[z].merged.filter((m) => m.end > b.win.start && m.start < b.win.end && x1Of(m) - x0Of(m) >= 0.5).map((m) => ({ z, m })),
        )
        const leftOut = leftWords(s)
        let namesLeft = 0
        for (const z of ['sadeSati', 'ashtama', 'kantaka'] as const) {
          const at = `${b.chart.input.name} ${b.win.start} ${size.w}×${size.h} ${z}`
          const drawn = marks(s).filter((m): m is Mark & { t: 'rect' } => m.t === 'rect' && m.cls.split(' ').includes(`st-zn-${z}`))
          const want = shown.filter((x) => x.z === z)
          expect([...new Set(drawn.map((r) => r.data!.start))], at).toEqual(want.map((x) => x.m.start))
          for (const { m } of want) {
            const parts = drawn.filter((r) => r.data!.start === m.start).sort((p, q) => p.x - q.x)
            // review 1 of wave 5: where Śani is out of the zone inside the passage (between its raw intervals, which the
            // merged passage bridges) no stretch is filled; its top and foot are dashed lines, titled with the passage
            const raws = b.ledger.saturn[z].raw.filter((r) => r.start < m.end && r.end > m.start).sort((p, q) => p.start - q.start)
            const gaps = raws
              .slice(1)
              .map((r, k) => [Math.max(x0Of(m), timeX(g.tf, raws[k]!.end)), Math.min(x1Of(m), timeX(g.tf, r.start))] as const)
              .filter(([a, c]) => c - a >= 0.5)
            const ptitle = zonePassage(z, m, b.ledger.saturn, words.date)
            const dashed = marks(s).filter((l): l is Mark & { t: 'line' } => l.t === 'line' && l.cls === 'st-ze st-ze-away' && l.title === ptitle)
            for (const [a, c] of gaps) {
              const over = dashed.filter((l) => l.p0[0] >= a - 1e-6 && l.p1[0] <= c + 1e-6)
              expect(over.reduce((n, l) => n + l.p1[0] - l.p0[0], 0), `${at}: the away stretch ${a.toFixed(1)}–${c.toFixed(1)} dashed, top and foot`).toBeCloseTo(2 * (c - a), 6)
              expect(parts.some((p) => p.x < (a + c) / 2 && p.x + p.w > (a + c) / 2), `${at}: no fill over the away stretch`).toBe(false)
              seen.away++
            }
            expect(dashed.reduce((n, l) => n + l.p1[0] - l.p0[0], 0), `${at}: dashed only where Śani is out of the zone`).toBeCloseTo(2 * gaps.reduce((n, [a, c]) => n + c - a, 0), 6)
            // the stretches and the away stretches run end to end over the passage's extent in the window
            const runs = [...parts.map((p) => [p.x, p.x + p.w] as const), ...gaps].sort((p, q) => p[0] - q[0])
            expect(runs[0]![0].toFixed(6), at).toBe(x0Of(m).toFixed(6))
            expect(runs.at(-1)![1].toFixed(6), at).toBe(x1Of(m).toFixed(6))
            runs.slice(1).forEach((r, k) => expect(r[0].toFixed(6), at).toBe(runs[k]![1].toFixed(6)))
            // each at the full height where it stands alone, its half where another passage meets it
            for (const p of parts) {
              const mid = p.x + p.w / 2
              const other = shown.find((o) => o.m !== m && x0Of(o.m) < mid && x1Of(o.m) > mid)
              const half = other ? halfOf(z, other.z) : 'full'
              expect([p.y, p.h].map((v) => v.toFixed(6)), `${at} at x ${mid.toFixed(1)}`).toEqual(
                [g.laneY + (half === 'bottom' ? LANE_H / 2 : 0), half === 'full' ? LANE_H : LANE_H / 2].map((v) => v.toFixed(6)),
              )
              expect(String(p.data!.half), at).toBe(half)
              if (half !== 'full') seen.half++
            }
            // one stretch at the full height uncut is one stroked rect; else the stretches are unstroked and the outline is
            // lines: each stretch's top and foot, a step where the height changes, the ends the window does not cut
            const cutLo = timeX(g.tf, m.start) < 56
            const cutHi = timeX(g.tf, m.end) > g.w
            if (parts.length === 1 && parts[0]!.data!.half === 'full' && !cutLo && !cutHi) expect(parts[0]!.stroked, at).toBe(true)
            else {
              const edges = marks(s).filter((l): l is Mark & { t: 'line' } => l.t === 'line' && l.cls === 'st-ze' && l.title === parts[0]!.title)
              const has = (a: Pt, c: Pt): boolean => edges.some((l) => Math.abs(l.p0[0] - a[0]) < 1e-9 && Math.abs(l.p0[1] - a[1]) < 1e-9 && Math.abs(l.p1[0] - c[0]) < 1e-9 && Math.abs(l.p1[1] - c[1]) < 1e-9)
              parts.forEach((p, k) => {
                expect(p.stroked, at).toBeFalsy()
                expect([has([p.x, p.y], [p.x + p.w, p.y]), has([p.x, p.y + p.h], [p.x + p.w, p.y + p.h])], `${at}: stretch ${k}'s top and foot`).toEqual([true, true])
                const q = parts[k + 1]
                if (q && Math.abs(p.x + p.w - q.x) < 1e-9)
                  for (const [a, c] of [
                    [p.y, q.y],
                    [p.y + p.h, q.y + q.h],
                  ] as const)
                    if (a !== c) expect(has([q.x, Math.min(a, c)], [q.x, Math.max(a, c)]), `${at}: the step at ${q.x.toFixed(1)}`).toBe(true)
              })
              const [f, l] = [parts[0]!, parts.at(-1)!]
              expect([has([f.x, f.y], [f.x, f.y + f.h]), has([l.x + l.w, l.y], [l.x + l.w, l.y + l.h])], `${at}: the ends closed where the window does not cut them`).toEqual([!cutLo, !cutHi])
            }
            // named in a full-height stretch, 2 px inside it; else counted, its words in the note (C21)
            const title = zonePassage(z, m, b.ledger.saturn, words.date)
            const full = parts.filter((p) => p.data!.half === 'full')
            const inFull = (t: Scene['text'][number]): boolean => full.some((p) => t.box.x0 >= p.x + 2 - 1e-6 && t.box.x1 <= p.x + p.w - 2 + 1e-6)
            if (z === 'sadeSati')
              for (const ph of m.phases) {
                if (Math.min(x1Of(m), timeX(g.tf, ph.end)) - Math.max(x0Of(m), timeX(g.tf, ph.start)) < 0.5) continue
                const t = s.text.find((x) => x.id === `zn-${m.start}-${ph.phase}`)
                const words1 = phaseWords(ph, m, b.ledger.saturn, words.date)
                if (t) {
                  expect(inFull(t), `${at}: phase ${ph.phase} in a full stretch`).toBe(true)
                  expect(t.title).toBe(words1)
                  seen.named++
                } else {
                  expect(leftOut, at).toContain(`the phase numeral of ${words1}`)
                  namesLeft++
                }
              }
            else {
              const t = s.text.find((x) => x.id === `zn-${m.start}`)
              if (t) {
                expect(inFull(t), `${at}: the name in a full stretch`).toBe(true)
                expect(t.title).toBe(title)
                seen.named++
              } else {
                expect(leftOut, at).toContain(`the name of ${title}`)
                namesLeft++
              }
            }
          }
          seen[z] += want.length
        }
        expect(s.counts.zoneNamesLeft ?? 0, `${b.chart.input.name} ${size.w}×${size.h}`).toBe(namesLeft)
        // the overlap of 2021–2023: Aṣṭama and Kaṇṭaka each named, at every size the kit checks
        if (b === overlap) {
          const a = b.ledger.saturn.ashtama.merged.find((m) => m.start < b.win.end && m.end > b.win.start)!
          const k = b.ledger.saturn.kantaka.merged.find((m) => m.start < a.end && a.start < m.end)!
          expect([a, k].map((m) => s.text.some((t) => t.id === `zn-${m.start}`)), `${size.w}×${size.h}: Aṣṭama and Kaṇṭaka named`).toEqual([true, true])
        }
      }
    expect(Object.values(seen).every((n) => n > 0), JSON.stringify(seen)).toBe(true)
  }, 120_000)

  it('Sāṛhe Sātī’s phases in words (IN-strands §4; review 2 of wave 3): each numeral titled with its phase and its house, each tick with the phase it starts, the spoken line and the passage’s title with rising, peak and setting by their starts as the Traditional Śani panel writes them; Aṣṭama and Kaṇṭaka with their houses; the lane key words the phases', () => {
    // the reference chart's Sāṛhe Sātī from JD 2463383.4 (2032), its three phases inside a 120-month window
    const b = build(charts.ref, { start: 2463200.5, end: 2463200.5 + 120 * MONTH }, ['Sa'])
    const sat = b.ledger.saturn
    const m = sat.sadeSati.merged.find((x) => x.start < b.win.end && x.end > b.win.start)!
    expect([m.phases.map((p) => p.phase), m.openStart, m.openEnd]).toEqual([[1, 2, 3], false, false])
    // the houses come from the raw intervals: the 12th, 1st and 2nd from the Moon under the sign basis
    const house = (p: number): number | null => sat.sadeSati.raw.find((r) => r.start >= m.start && r.end <= m.end && r.phase === p)!.house
    expect([1, 2, 3].map(house)).toEqual([12, 1, 2])
    const HOUSE = { 1: '12th', 2: '1st', 3: '2nd' } as const
    const PH = { 1: 'rising', 2: 'peak', 3: 'setting' } as const
    const { g, s } = scene(b, BODY['1440'])
    // review 1 of wave 5: Śani leaves the zone inside the setting phase (between two of its raw intervals), and the
    // phase's words say so; the passage's words after its phases
    const raws = sat.sadeSati.raw.filter((r) => r.start < m.end && r.end > m.start).sort((p, q) => p.start - q.start)
    const outs = raws.slice(1).flatMap((r, k) => (r.start > raws[k]!.end ? [`from ${words.date(raws[k]!.end)} to ${words.date(r.start)}`] : []))
    expect(outs).toEqual(['from JD 2465718.98 to JD 2465884.15'])
    expect(raws.every((r) => r.start >= m.phases.find((p) => p.phase === r.phase)!.start && r.end <= m.phases.find((p) => p.phase === r.phase)!.end)).toBe(true)
    const AWAY = { 1: '', 2: '', 3: `; out of it ${outs[0]}` } as const
    for (const ph of m.phases) {
      const want = `Sāṛhe Sātī phase ${ph.phase}, ${PH[ph.phase]} (${HOUSE[ph.phase]} from the Moon${AWAY[ph.phase]}), from ${words.date(ph.start)} to ${words.date(ph.end)}`
      expect(phaseWords(ph, m, sat, words.date)).toBe(want)
      expect(s.text.find((x) => x.id === `zn-${m.start}-${ph.phase}`)?.title, `phase ${ph.phase}'s numeral`).toBe(want)
      if (ph.phase === 1) continue
      const tick = s.static.find((x): x is Mark & { t: 'line' } => x.t === 'line' && x.cls === 'st-ph' && Math.abs(x.p0[0] - timeX(g.tf, ph.start)) < 1e-6)
      expect(tick?.title, `phase ${ph.phase}'s tick`).toBe(`Sāṛhe Sātī phase ${ph.phase}, ${PH[ph.phase]} (${HOUSE[ph.phase]} from the Moon), from ${words.date(ph.start)}`)
    }
    const passage = `Sāṛhe Sātī passage from ${words.date(m.start)} to ${words.date(m.end)}: ${m.phases.map((p) => `${PH[p.phase]} ${words.date(p.start)}`).join(' · ')}; out of it ${outs[0]}`
    expect(zonePassage('sadeSati', m, sat, words.date)).toBe(passage)
    expect(marks(s).find((x) => x.t === 'rect' && x.data?.start === m.start)?.title).toBe(passage)
    const spoken = spokenLines({ strands: b.strands, pending: [], contacts: null, zones: sat, open: [], ref: 'candra', unknown: false, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
    expect(spoken).toContain(`${passage}.`)
    // Aṣṭama names the 8th, Kaṇṭaka the 4th, 7th or 10th, from the Moon (this window, and the 36 months from 2021-07-01,
    // whose Aṣṭama and Kaṇṭaka overlap); Kaṇṭaka from the Lagna under that setting
    const cut = (p: { openStart: boolean; openEnd: boolean }): [string, string] => [p.openStart ? ' or earlier' : '', p.openEnd ? ' or later' : '']
    const said = { ashtama: 0, kantaka: 0 }
    for (const x of [b, build(charts.ref, { start: 2459396.5, end: 2459396.5 + 36 * MONTH }, ['Sa'])]) {
      const lines = spokenLines({ strands: x.strands, pending: [], contacts: null, zones: x.ledger.saturn, open: [], ref: 'candra', unknown: false, k: 1.4, w: x.win, words, checks: [], left: [], keys: [], kakshya: null })
      for (const z of ['ashtama', 'kantaka'] as const)
        for (const p of x.ledger.saturn[z].merged.filter((q) => q.start < x.win.end && q.end > x.win.start)) {
          const [lo, hi] = cut(p)
          const head = `${z === 'ashtama' ? 'Aṣṭama' : 'Kaṇṭaka'} passage from ${words.date(p.start)}${lo} to ${words.date(p.end)}${hi} (`
          expect(lines.find((l) => l.startsWith(head)), `${z} ${p.start}`).toMatch(z === 'ashtama' ? /\(8th from the Moon(; out of it from .+)?\)\.$/ : /\((4th|7th|10th) from the Moon(; out of it from .+)?\)\.$/)
          said[z]++
        }
    }
    expect(said.ashtama > 0 && said.kantaka > 0, JSON.stringify(said)).toBe(true)
    const lagnaK = build(computeChart(states.secondChart!.input, mergeCalcSettings({ transits: { kantaka: { reference: 'lagna' } } })), b.win, ['Sa'])
    const k = lagnaK.ledger.saturn.kantaka.merged.find((x) => x.start < b.win.end && x.end > b.win.start)!
    // from the Lagna all four kendras (transits §4.4: the 1st too, which no other output reports)
    expect(zonePassage('kantaka', k, lagnaK.ledger.saturn, words.date)).toMatch(/ \((1st|4th|7th|10th) from the Lagna(; out of it from .+)?\)$/)
    expect(s.text.find((x) => x.id === 'lane-k')?.title).toBe('Śani’s zones from the natal Moon: Sāṛhe Sātī (phases 1 rising, 2 peak, 3 setting), Aṣṭama, Kaṇṭaka')
  }, 120_000)

  it('a passage’s words say where Śani stands apart from it inside it, by the raw intervals (review 1 of wave 5: the merged passage and the phases, partitioned by first entry, claimed a house over months Śani spent elsewhere)', () => {
    const iso = (jd: number): string => {
      const p = utParts(jd)
      return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    }
    // the reference chart's Kaṇṭaka of 2027–2030 (the 10th from the Moon), Śani back in the 9th twice inside it
    const sat = built.ref.ledger.saturn
    const k = sat.kantaka.merged.find((m) => m.start < 2461700 && m.end > 2461700)!
    const kRaw = sat.kantaka.raw.filter((r) => r.start < k.end && r.end > k.start)
    expect(kRaw.map((r) => [iso(r.start), iso(r.end), r.house])).toEqual([
      ['2027-06-02', '2027-10-20', 10],
      ['2028-02-23', '2029-08-08', 10],
      ['2029-10-05', '2030-04-17', 10],
    ])
    expect(zonePassage('kantaka', k, sat, iso)).toBe('Kaṇṭaka passage from 2027-06-02 to 2030-04-17 (10th from the Moon; out of it from 2027-10-20 to 2028-02-23 and from 2029-08-08 to 2029-10-05)')
    // the polar chart's Sāṛhe Sātī: its setting phase (the 2nd from the Moon) holds Śani's return into the 1st
    const polar = build(computeChart(states.polar!.input, settings), { start: 2459580.5, end: 2459580.5 + 96 * MONTH }, ['Sa'])
    const ps = polar.ledger.saturn.sadeSati
    const m = ps.merged.find((x) => x.phases.length === 3)!
    const set = m.phases.find((p) => p.phase === 3)!
    const back = ps.raw.filter((r) => r.start >= set.start && r.end <= set.end && r.phase !== 3)
    expect(back.map((r) => [iso(r.start), iso(r.end), r.phase, r.house])).toEqual([['2027-10-20', '2028-02-23', 2, 1]])
    expect(phaseWords(set, m, polar.ledger.saturn, iso)).toBe(`Sāṛhe Sātī phase 3, setting (2nd from the Moon; in the 1st from 2027-10-20 to 2028-02-23; out of it from 2029-08-08 to 2029-10-05), from ${iso(set.start)} to ${iso(set.end)}`)
    // the tick says the phase it starts alone; the passage's line names, after its phases, where Śani stood apart from
    // them, each place once in time order of its first stretch
    expect(phaseWords(set, m, polar.ledger.saturn, iso, false)).toBe(`Sāṛhe Sātī phase 3, setting (2nd from the Moon), from ${iso(set.start)}`)
    expect(zonePassage('sadeSati', m, polar.ledger.saturn, iso)).toBe(
      'Sāṛhe Sātī passage from 2022-04-29 to 2030-04-17: rising 2022-04-29 · peak 2025-03-29 · setting 2027-06-02; out of it from 2022-07-12 to 2023-01-17 and from 2029-08-08 to 2029-10-05; in the 1st from 2027-10-20 to 2028-02-23',
    )
  }, 120_000)
})

describe('the words (IN-strands §8, T1-03 Accessibility, I9)', () => {
  it('the rule line: one settings tag and no Unverified Badge (SCOPE C118); `BAV split at 4` short; under an unknown time one width', () => {
    // SCOPE C118 (IK.md §11): a Badge whose subject is the statement never stands on the rule line. Wave 5 put the split's
    // Badge first among the tags, after the citation where the line draws it, and the two zone Badges there, heard with
    // words the line never drew; the line now passes no unverified tag in any state
    const nonDefault = mergeCalcSettings({ transits: { sadeSati: { basis: 'degreeWindow' }, kantaka: { reference: 'lagna' } } })
    const lagnaK = mergeCalcSettings({ transits: { kantaka: { reference: 'lagna' } } })
    for (const set of [settings, nonDefault, lagnaK]) {
      const tags = ruleTags(set)
      expect(tags.map((t) => t.kind)).toEqual(['variant'])
      // heard as a setting in force, never as `Unverified`
      expect(tags.map((t) => tagSaid(t))).not.toContainEqual(expect.stringMatching(/Unverified/))
      // every tag keeps its full words (no `SS:` or `K:`)
      for (const t of tags) expect(`${t.text} ${t.short ?? ''}`, t.text).not.toMatch(/(^|\s)(SS|K):/)
    }
    // the short statement names the width convention (review 2: `Rule [Unverified]` named nothing)
    expect(ruleShort('candra', false)).toBe('BAV split at 4')
    // review 1 of wave 5: under an unknown time the BAV varies with the birth time (the companion's BAV cells say
    // `varies`), so the rule says that, never `no BAV`
    expect(ruleWhat('candra', true, 1.4)).toBe('Longitude ↑ · centred on natal Candra range · 1 px = 0.71° · one strand width (BAV varies with the birth time)')
    // review 2 of wave 3: under an unknown time `one width` said neither what nor why. Wave 4 (the kit's whatShort list):
    // at every width the short forms are the statement without its scale (the axis prints it), then the reason in short
    expect(ruleShort('candra', true)).toEqual(['Longitude ↑ · centred on natal Candra range · one strand width (BAV varies with the birth time)', 'one width: BAV varies'])
    expect(ruleShort('mesa', true)).toEqual(['Longitude ↑ · centred on Meṣa 0° · one strand width (BAV varies with the birth time)', 'one width: BAV varies'])
    // the ladder tries them in that order after the statement, each before `Rule` alone
    const ladder = ruleLadder({ what: ruleWhat('candra', true, 1.4), whatShort: ruleShort('candra', true), source: 'Phaladīpikā 26 (gocara)', tags: ruleTags(settings), checks: [] })
    const order = [...new Set(ladder.map((r) => r.what))]
    expect(order.slice(-4)).toEqual([ruleWhat('candra', true, 1.4), ruleShort('candra', true)[0], 'one width: BAV varies', null])
    // the plain variants stand as one `settings` tag at every width (their words joined), so the ladder moves them as
    // one: no width draws the nodes without the Sāṛhe Sātī basis (review 2 of wave 5: folded at 1280 alone, the 1440 and
    // 1600 cards drew the nodes and put the basis in the title)
    expect(ruleTags(settings)).toEqual([{ text: 'nodes:\u00a0mean\u00a0·\u00a0Sāṛhe\u00a0Sātī:\u00a0by\u00a0sign', short: 'settings', kind: 'variant', title: 'Settings in force. Lunar nodes: Mean. Sāṛhe Sātī: By sign.' }])
    // the settings the engine raises as unverified join the one tag, its title saying which choice is unverified
    // (SCOPE C118, as the Kakṣyā's `nodes count`); their Badges stand on the note line (`unverifiedKeys`)
    expect(ruleTags(nonDefault)).toEqual([
      {
        text: 'nodes:\u00a0mean\u00a0·\u00a0Sāṛhe\u00a0Sātī:\u00a0degree\u00a0window\u00a0·\u00a0Kaṇṭaka:\u00a0from\u00a0Lagna',
        short: 'settings',
        kind: 'variant',
        title: 'Settings in force. Lunar nodes: Mean. Sāṛhe Sātī: Degree window, unverified. Kaṇṭaka Śani from: Lagna, unverified.',
      },
    ])
    expect(ruleTags(lagnaK)[0]!.text).toBe('nodes:\u00a0mean\u00a0·\u00a0Sāṛhe\u00a0Sātī:\u00a0by\u00a0sign\u00a0·\u00a0Kaṇṭaka:\u00a0from\u00a0Lagna')
  })

  it('the note line’s Unverified keys, each a Badge with words of its own: the split at a known time, the degree window and Kaṇṭaka from the Lagna where the lane draws their zones (SCOPE C118; IN-strands §8; where they stand on the drawn card is the e2e’s, strands.mjs)', () => {
    const nonDefault = mergeCalcSettings({ transits: { sadeSati: { basis: 'degreeWindow' }, kantaka: { reference: 'lagna' } } })
    const known = built.ref.chart
    const split = 'A convention, unverified: the strand widths split the BAV at 4 of 8 bindus (thin under 4, medium at 4, wide over 4), this instrument’s reading; no classical source located.'
    // the defaults at a known time: the split alone, its words the short statement's
    expect(unverifiedKeys(settings, known)).toEqual([{ words: 'BAV split at 4', short: 'BAV split at 4', title: split }])
    // under both settings at a known time: a key for each, a zone key's short words its zone's name, the title its whole
    // account (the Settings item's words)
    const both = computeChart(states.secondChart!.input, nonDefault)
    expect(both.unknownTime).toBeFalsy()
    expect(unverifiedKeys(nonDefault, both)).toEqual([
      { words: 'BAV split at 4', short: 'BAV split at 4', title: split },
      {
        words: 'Sāṛhe Sātī: degree window',
        short: 'Sāṛhe Sātī',
        title: 'Unverified: Sāṛhe Sātī by degree window (natal Moon ± 45°) (Sāṛhe Sātī: Degree window); no classical source located, and its three phases are an app convention.',
      },
      { words: 'Kaṇṭaka: from Lagna', short: 'Kaṇṭaka', title: 'Unverified: Kaṇṭaka Śani counted from the Lagna (Kaṇṭaka Śani from: Lagna); secondary sources only.' },
    ])
    // under an unknown time no key: one strand width, and the two zones undetermined (`zonesOpen`), so no figure shown
    // rests on either setting (as SCOPE C128 has the Kakṣyā's `nodes count`)
    const open = computeChart(states.unknownTime!.input, nonDefault)
    const b = build(open, { start: NOW - 6 * MONTH, end: NOW + 54 * MONTH }, ['Sa'])
    expect(b.inp.zonesOpen.map((o) => o.zone)).toEqual(['sadeSati', 'kantaka'])
    expect(unverifiedKeys(nonDefault, open)).toEqual([])
    expect(unverifiedKeys(settings, built.unknown.chart)).toEqual([])
    // the spoken list and Copy as text say each key's whole account after the statement, a line each, angles in words
    const lines = spokenLines({ strands: [], pending: [], contacts: null, zones: null, open: [], ref: 'candra', unknown: false, k: 1.4, w: built.ref.win, words, checks: [], left: [], keys: unverifiedKeys(nonDefault, both), kakshya: null })
    expect(lines.slice(1, 4)).toEqual([
      split,
      'Unverified: Sāṛhe Sātī by degree window (natal Moon ± 45 degrees) (Sāṛhe Sātī: Degree window); no classical source located, and its three phases are an app convention.',
      'Unverified: Kaṇṭaka Śani counted from the Lagna (Kaṇṭaka Śani from: Lagna); secondary sources only.',
    ])
  }, 120_000)

  it('the name is `Gocara Strands`; the accessible name says the reference in force', () => {
    const b = built.ref
    const lines = spokenLines({ strands: b.strands, pending: [], contacts: b.inp.contacts, zones: b.ledger.saturn, open: [], ref: 'candra', unknown: false, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
    expect(lines[0]).toMatch(/^Gocara Strands from /)
    expect(lines.some((l) => / passage from /.test(l))).toBe(true)
    expect(lines.some((l) => / before | and past /.test(l))).toBe(false)
    expect(ariaLabel(b.strands, 3, 'candra', false, b.win, words)).toMatch(/ against the natal Moon(: |$)/)
    expect(ariaLabel(b.strands, 3, 'lagna', false, b.win, words)).toMatch(/ against the natal Lagna(: |$)/)
    // review 1 of wave 5: a name is heard, so its angles are words (DESIGN §6), never `0°`
    expect(ariaLabel(b.strands, 3, 'mesa', false, b.win, words)).toMatch(/ against Meṣa 0 degrees(: |$)/)
    const { s } = scene(b, BODY['1440'])
    expect(s.hit.find((h) => h.key === 'plot')?.label).toBe('Gocara Strands plot')
  })
})

describe('the unknown time (IN-strands §9)', () => {
  it('the Moon’s day-range band is painted over the sign bands and under every rule, its edges after them: the kakṣyā hairlines, the year rules and the sign rules run through it, at rest and in a SHIFT frame (review 1 of wave 3: the opaque wash erased them)', () => {
    let through = 0
    for (const size of Object.values(BODY)) {
      const { s } = scene(built.unknown, size)
      const live = stState(s, { instant: NOW, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
      for (const [name, ms] of [
        ['at rest', s.static],
        ['the SHIFT at dy 0', shiftFrame(live, 0).marks ?? []],
        ['the SHIFT at dy 37.5', shiftFrame(live, 37.5).marks ?? []],
      ] as const) {
        const at = `${size.w}×${size.h} ${name}`
        const has = (m: Mark, c: string): boolean => m.cls.split(' ').includes(c)
        const band = ms.findIndex((m) => m.t === 'rect' && has(m, 'st-mr'))
        expect(band, at).toBeGreaterThanOrEqual(0)
        const r = ms[band] as Mark & { t: 'rect' }
        const idx = (c: string): number[] => ms.flatMap((m, i) => (has(m, c) ? [i] : []))
        for (const c of ['st-kx', 'st-yr', 'st-sb', 'st-sf-mr']) {
          expect(idx(c).length, `${at}: ${c}`).toBeGreaterThan(0)
          expect(Math.min(...idx(c)), `${at}: every ${c} after the band`).toBeGreaterThan(band)
        }
        expect(Math.max(...idx('st-band')), `${at}: the sign bands under it`).toBeLessThan(band)
        // and they run through it
        through += ms.filter((m) => m.t === 'line' && (has(m, 'st-kx') || has(m, 'st-yr') || has(m, 'st-sb')) && Math.max(m.p0[1], m.p1[1]) > r.y && Math.min(m.p0[1], m.p1[1]) < r.y + r.h).length
      }
    }
    expect(through).toBeGreaterThan(0)
  })

  const edgesOf = (c: ChartResult): MoonEdges => {
    const a = c.unknownTime!.arcs.Mo!
    return { lo: a.lo, hi: a.hi, loText: 'LO', hiText: 'HI' }
  }

  it('a Moon that changes sign within the date (1987-08-24): the Moon-counted zones a Moon sign gives in the window undetermined, none drawn, Sāṛhe Sātī (no sign gives it) not named; the Mo range label placed', () => {
    const input = { ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }
    const chart = computeChart(input, settings)
    expect(chart.indeterminate).toContain('bodies.Mo.sign')
    const b = build(chart, defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke'])
    // review 2 of wave 5: Sāṛhe Sātī was called undetermined though neither Moon sign gives it in the window
    // (transits §4.6: `saturnByMoonSign`)
    expect(b.ledger.saturnByMoonSign.map((e) => [e.moonSign, e.sadeSati!.merged.filter((m) => m.end > b.win.start && m.start < b.win.end).length])).toEqual([
      [3, 0],
      [4, 0],
    ])
    expect(b.inp.zonesOpen.map((o) => o.zone).sort()).toEqual(['ashtama', 'dhaiya', 'kantaka'])
    for (const size of [BODY['1440'], BODY['1280']]) {
      const { s } = scene(b, size)
      expect(marks(s).some((m) => m.t === 'rect' && m.cls.includes('st-zn'))).toBe(false)
      // the zones by name in the label words (L.zone), each its own text, then `undetermined`, one dotted rule under all
      // (W16)
      const zs = openNames(s)
      const t = s.text.find((x) => x.id === 'zn-open')!
      expect(t.text).toBe('undetermined')
      expect(t.title).toMatch(/natal Moon’s sign changes within the birth date/)
      const rule = marks(s).find((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls === 'st-vy')!
      expect(rule.p0[1]).toBeCloseTo(t.y + 3, 6)
      expect(rule.p1[0]).toBeCloseTo(t.box.x1, 6)
      if (zs.length) {
        expect(zs.map((z) => z.text)).toEqual(['ashtama,', 'kantaka'])
        expect(rule.p0[0]).toBeCloseTo(zs[0]!.box.x0, 6)
        // a word space between each two, on one baseline
        for (const [a, c] of [...zs, t].slice(1).map((x, i) => [[...zs, t][i]!, x] as const)) {
          expect(c.box.x0 - a.box.x1).toBeGreaterThanOrEqual(3 - 1e-6)
          expect(c.y).toBe(a.y)
        }
      } else expect(size.w, 'only a short lane drops the names').toBe(BODY['1280'].w)
      expect(s.counts.staffLeft ?? 0).toBe(0)
      expect(s.text.some((x) => x.id === 'sf-Mo' && x.text === 'Mo range')).toBe(true)
      // review 2: every strand stretch named (Rāhu's first, too short for `no aṣṭakavarga`, keeps its name) and every
      // contact numbered, a numeral inside the Moon range's caution band where its ink clears both edges by 2 px
      expect(s.counts.labelsLeft ?? 0, `${size.w}: labels left`).toBe(0)
      expect(
        s.text.some((x) => x.id === 'sl-Ra-0'),
        `${size.w}: Rāhu's first stretch named`,
      ).toBe(true)
      // every ring numbered at 1440; at 1280 (the drawing's box under the note line, review 2: this test read the body's
      // whole height, 18 px more than the card gives an unknown time) Guru's pass 3 of 2026-12-01 stands on the lower
      // edge between Ketu's hairlines, its own station and the far edge, and is counted, as the contacts-by-edge test
      // below finds it
      const rings = marks(s).filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && m.cls === 'st-ct')
      const nums = s.text.filter((x) => x.cls === 'st-ctt')
      const bare = rings.filter((r) => !nums.some((n) => String(n.data!.ts).split(' ').map(Number).includes(Number(r.data!.t))))
      expect(rings.length).toBeGreaterThan(0)
      const counted = size === BODY['1280'] ? ['Ju pass 3'] : []
      expect(
        bare.map((r) => `${String(r.data!.g)} pass ${String(r.data!.pass)}`),
        `${size.w}: contacts unnumbered`,
      ).toEqual(counted)
      expect(s.counts.contactsLeft ?? 0).toBe(counted.length)
      const mr = b.inp.staff.find((x) => x.kind === 'moonRange')!
      const g = stGeom(size.w, size.h, b.win, b.inp.lonRef)
      const [top, bot] = [lonY(g.lf, mr.kind === 'moonRange' ? mr.hi : 0), lonY(g.lf, mr.kind === 'moonRange' ? mr.lo : 0)]
      for (const n of s.text.filter((x) => x.cls === 'st-ctt' && x.data!.band === 1)) {
        expect(n.y - CAP_H * 10, `${n.text}: ink below the upper edge`).toBeGreaterThanOrEqual(top + 2 - 1e-6)
        expect(n.y, `${n.text}: ink above the lower edge`).toBeLessThanOrEqual(bot - 2 + 1e-6)
        // its box crosses an edge only where the band is too thin to hold the box whole (the edge breaks about it)
        if (n.box.y0 < top - 1e-6 || n.box.y1 > bot + 1e-6) expect(bot - top, `${n.text}: box across an edge`).toBeLessThan((ASCENT + DESCENT) * 10)
      }
      audited(s)
    }
    // the lane's words are the label words (L.zone, as the card gives them from ZONES), in their script, each name in its
    // own language (review 1 of wave 3: one text took the card's Sanskrit tag for the Hindi Sāṛhe Sātī too): in
    // 2002 … 2012, where both Moon signs give Sāṛhe Sātī and Kaṇṭaka and neither gives Aṣṭama
    const b02 = build(chart, { start: 2452275.5, end: 2452275.5 + 120 * MONTH }, ['Sa'])
    expect(b02.inp.zonesOpen.map((o) => o.zone)).toEqual(['sadeSati', 'kantaka', 'dhaiya'])
    for (const [script, want] of [
      ['deva', [['साढ़े साती,', 'hi'], ['कण्टक', 'sa-Deva']]],
      ['iast', [['Sāṛhe Sātī,', 'hi-Latn'], ['Kaṇṭaka', 'sa-Latn']]],
    ] as const) {
      const zone = (z: 'sadeSati' | 'ashtama' | 'kantaka'): { text: string; lang: string } => {
        const zz = ZONES.find((x) => x.key === z)!
        return script === 'deva' ? { text: zz.deva, lang: zz.langDeva } : { text: zz.iast, lang: zz.langLatn }
      }
      const h = stBase({ ...b02.inp, labels: { ...b02.inp.labels, zone, ...(script === 'deva' ? { lang: 'sa-Deva' } : {}) } }, stGeom(BODY['1440'].w, BODY['1440'].h, b02.win, b02.inp.lonRef), measure)
      expect(
        openNames(h).map((x) => [x.text, x.lang]),
        script,
      ).toEqual(want)
      expect(h.text.find((x) => x.id === 'zn-open')?.lang, `${script}: \`undetermined\` in the page's English`).toBeUndefined()
    }
    const spoken = spokenLines({ strands: b.strands, pending: [], contacts: b.inp.contacts, zones: b.ledger.saturn, open: b.inp.zonesOpen, ref: 'candra', unknown: true, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
    for (const z of ['Aṣṭama', 'Kaṇṭaka']) expect(spoken).toContain(`${z}: undetermined (the natal Moon’s sign changes within the birth date).`)
    expect(spoken.some((l) => /Sāṛhe Sātī/.test(l))).toBe(false)
    // a passage is said only after its Moon sign's condition
    expect(spoken.filter((l) => / passage from /.test(l)).every((l) => l.startsWith('If the natal Moon is in moon sign '))).toBe(true)
  }, 120_000)

  it('an open zone’s title and spoken lines give each Moon sign’s passages after its condition, the condition worded as the gocara rows word a Moon sign (IN-strands §9; transits §4.6: 1987-08-24, Karka before 03:14:27, Siṃha after)', () => {
    const input = { ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }
    const chart = computeChart(input, settings)
    const ms = chart.unknownTime!.moonSigns
    // the condition on the chart's own birth clock, StrandsCard's own words (`moonSignWords`; IST in zone mode)
    const moonSign = moonSignWords(chart, DEFAULT_DISPLAY_SETTINGS, 'iast')
    // dates on the chart's clock, IST, as the app prints them
    const ist = (jd: number): string => {
      const p = utParts(jd + 5.5 / 24)
      return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    }
    const b = build(chart, defaultWindow(NOW), ['Sa'])
    const said = { ...words, date: ist, moonSign }
    const lines = spokenLines({ strands: b.strands, pending: [], contacts: null, zones: b.ledger.saturn, open: b.inp.zonesOpen, ref: 'candra', unknown: true, k: 1.4, w: b.win, words: said, checks: [], left: [], keys: [], kakshya: null })
    const zoneLines = lines.slice(lines.findIndex((l) => l.startsWith('Aṣṭama: ')))
    expect(zoneLines.slice(0, 6)).toEqual([
      'Aṣṭama: undetermined (the natal Moon’s sign changes within the birth date).',
      'If the natal Moon is in Karka (born before 03:14:27): no Aṣṭama in the window.',
      'If the natal Moon is in Siṃha (born after 03:14:27): Aṣṭama passage from 2025-03-29 to 2028-02-23 (8th from the Moon; out of it from 2027-06-03 to 2027-10-20).',
      'Kaṇṭaka: undetermined (the natal Moon’s sign changes within the birth date).',
      'If the natal Moon is in Karka (born before 03:14:27): Kaṇṭaka passage from 2027-06-03 to 2030-04-17 (10th from the Moon; out of it from 2027-10-20 to 2028-02-23 and from 2029-08-08 to 2029-10-05).',
      'If the natal Moon is in Siṃha (born after 03:14:27): no Kaṇṭaka in the window.',
    ])
    // each sign's passage is that sign's own count: a known-time chart on its side of the change gives the same
    for (const [hour, i] of [
      [2, 0],
      [12, 1],
    ] as const) {
      const known = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute: 0, second: 0 } }, settings)
      expect(known.bodies.Mo.sign).toBe(ms[i]!.value)
      const kb = build(known, b.win, ['Sa'])
      for (const z of ['ashtama', 'kantaka'] as const) {
        const o = b.inp.zonesOpen.find((x) => x.zone === z)!
        expect(o.bySign![i]!.merged, `${z} under ${hour}:00`).toEqual(kb.ledger.saturn[z].merged.filter((m) => m.end > b.win.start && m.start < b.win.end))
      }
    }
    // the lane's title: each zone's reason, then its lines, in the display's numerals
    const { s } = scene({ ...b, inp: { ...b.inp, titles: { ...b.inp.titles, date: ist, moonSign } } }, BODY['1440'])
    expect(s.text.find((x) => x.id === 'zn-open')!.title).toBe(
      [
        'Aṣṭama undetermined: the natal Moon’s sign changes within the birth date.',
        zoneLines[1],
        zoneLines[2],
        'Kaṇṭaka undetermined: the natal Moon’s sign changes within the birth date.',
        zoneLines[4],
        zoneLines[5],
      ].join(' '),
    )
    // over 2005-06 … 2008-05 both signs give Sāṛhe Sātī: it stays open, each sign's passage said; Aṣṭama and Kaṇṭaka,
    // which neither gives, are not named
    const b05 = build(chart, { start: 2453522.5, end: 2453522.5 + 36 * MONTH }, ['Sa'])
    expect(b05.inp.zonesOpen.map((o) => o.zone)).toEqual(['sadeSati'])
    expect(bySignLines({ ...b05.inp.zonesOpen[0]!, zone: 'sadeSati' }, moonSign, ist).map((l) => l.slice(0, l.indexOf(': rising ')))).toEqual([
      'If the natal Moon is in Karka (born before 03:14:27): Sāṛhe Sātī passage from 2002-07-23 to 2009-09-10',
      'If the natal Moon is in Siṃha (born after 03:14:27): Sāṛhe Sātī passage from 2004-09-06 to 2012-08-04',
    ])
    // a Moon that keeps its sign over the date (1987-08-23): no count per sign, and no Moon-counted zone open
    const one = computeChart(states.unknownTime!.input, settings)
    expect(one.indeterminate).not.toContain('bodies.Mo.sign')
    const l1 = transitLedger(one.input, one.settings, b.win.start, b.win.end, ['Sa'])
    expect(l1.saturnByMoonSign).toEqual([])
    expect(zonesOpen(one, l1, b.win)).toEqual([])
  }, 240_000)

  it('the degree-window Sāṛhe Sātī and Kaṇṭaka from the Lagna are undetermined under an unknown time; Aṣṭama, whose sign holds, is drawn', () => {
    const s2 = mergeCalcSettings({ transits: { sadeSati: { basis: 'degreeWindow' }, kantaka: { reference: 'lagna' } } })
    const chart = computeChart(states.unknownTime!.input, s2)
    expect(chart.indeterminate).not.toContain('bodies.Mo.sign')
    const b = build(chart, { start: NOW - 6 * MONTH, end: NOW + 54 * MONTH }, ['Sa', 'Ju', 'Ra', 'Ke'])
    expect(b.inp.zonesOpen.map((o) => o.zone)).toEqual(['sadeSati', 'kantaka'])
    const { s } = scene(b, BODY['1440'])
    expect(marks(s).some((m) => m.t === 'rect' && /st-zn-(sadeSati|kantaka)/.test(m.cls))).toBe(false)
    expect(openNames(s).map((x) => x.text)).toEqual(['sadeSati,', 'kantaka'])
    expect(s.text.find((x) => x.id === 'zn-open')?.text).toBe('undetermined')
    const want = b.ledger.saturn.ashtama.merged.filter((m) => m.end > b.win.start && m.start < b.win.end).length
    expect(marks(s).filter((m) => m.t === 'rect' && m.cls.includes('st-zn-ashtama')).length).toBe(want)
    // the lane's key says Kaṇṭaka is counted from the Lagna
    expect(s.text.find((x) => x.id === 'lane-k')?.title).toMatch(/Kaṇṭaka from the natal Lagna/)
  }, 120_000)

  it('a contact with an edge of the Moon’s day range says the graha enters or leaves the range there, never that it meets the Moon', () => {
    const b = built.unknown
    const e = edgesOf(b.chart)
    const w: Words = { ...words, moonEdges: e }
    const mo = b.inp.contacts!.filter((c) => c.point === 'Mo')
    expect(mo.length).toBeGreaterThan(0)
    for (const c of mo) {
      const text = contactWords(c, w)
      const lower = Math.abs(wrap180(c.pointLon - e.lo)) < Math.abs(wrap180(c.pointLon - e.hi))
      const enters = lower === (c.motion === 'direct')
      // a planet's vakra pass says `retrograde`; a node in its mean (retrograde) motion nothing (IN-strands §4)
      const node = c.body === 'Ra' || c.body === 'Ke'
      const motion = node ? (c.motion === 'direct' ? ', moving forward' : '') : c.motion === 'retrograde' ? ', retrograde' : ''
      expect(text).toBe(`${c.body} ${enters ? 'enters' : 'leaves'} the natal Moon’s day range at ${lower ? 'LO' : 'HI'} ${words.date(c.jdUt)}, pass ${c.pass}${motion}`)
    }
  })

  it('the spoken list says the Moon’s range, its edges and the rule’s angles in words, never °′″ (DESIGN §6; IN-strands §9, wave 4)', () => {
    const b = built.unknown
    const range = lonSpoken(b.chart, 'Mo', TRUNCATED, 'en')
    expect(range).toMatch(/^from Cancer \d+ degrees \d+ minutes to Cancer \d+ degrees \d+ minutes over the birth day$/)
    // each edge said as the kit says that end of the range; in IAST under Devanagari labels
    const said = edgesSaid(edgesOf(b.chart), 'en')
    expect(range).toBe(`from ${said.loText} to ${said.hiText} over the birth day`)
    const iast = edgesSaid(edgesOf(b.chart), 'iast')
    expect(lonSpoken(b.chart, 'Mo', TRUNCATED, 'iast')).toBe(`from ${iast.loText} to ${iast.hiText} over the birth day`)
    expect(iast.loText).toMatch(/^Karka /)
    const lines = spokenLines({ strands: b.strands, pending: [], contacts: b.inp.contacts, zones: b.ledger.saturn, open: b.inp.zonesOpen, ref: 'candra', unknown: true, k: 1.4, w: b.win, words: { ...words, moonRange: range, moonEdges: said }, checks: [], left: [], keys: [], kakshya: null })
    expect(lines.filter((l) => /[°′″]/.test(l))).toEqual([])
    expect(lines).toContain(`natal Moon varies within the birth date: ${range}.`)
    expect(lines[0]).toMatch(/, Longitude ↑ · centred on natal Candra range · 1 px = 0\.71 degrees · one strand width \(BAV varies with the birth time\)\.$/)
    const edge = lines.filter((l) => /the natal Moon’s day range at /.test(l))
    expect(edge.length).toBeGreaterThan(0)
    for (const l of edge) expect(l).toMatch(new RegExp(`day range at (${said.loText}|${said.hiText}) JD `))
    // Meṣa's centre said too
    const mesa = spokenLines({ strands: [], pending: [], contacts: null, zones: null, open: [], ref: 'mesa', unknown: false, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
    expect(mesa[0]).toMatch(/centred on Meṣa 0 degrees · 1 px = 0\.71 degrees · /)
  })

  it('under Devanagari numerals a contact at an edge of the Moon’s day range writes and says the edge in the display’s digits, as its date and pass (SCOPE C173(a), INSTRUMENTS §1.10; the edges are written in TRUNCATED, Latin, and a title or the drawing’s name read `Cancer 16 degrees 28 minutes` beside Devanagari dates)', () => {
    const b = built.unknown
    const e = edgesOf(b.chart)
    // the words as Strands.tsx builds them under Devanagari numerals: dates and `num` in the display's digits
    const deva = (s: string): string => toNumerals(s, 'devanagari')
    const dw: Words = { ...words, date: (jd) => deva(words.date(jd)), num: deva }
    const printed: Words = { ...dw, moonEdges: { ...e, loText: 'Cn 16°28′', hiText: 'Cn 28°23′' } }
    const said: Words = { ...dw, moonEdges: edgesSaid(e, 'en') }
    const mo = b.inp.contacts!.filter((c) => c.point === 'Mo')
    expect(mo.length).toBeGreaterThan(0)
    for (const c of mo) {
      const [p, s] = [contactWords(c, printed), contactWords(c, said)]
      expect(p, p).toMatch(/day range at Cn [\u0966-\u096F]+°[\u0966-\u096F]{2}′ /)
      expect(s, s).toMatch(/day range at Cancer [\u0966-\u096F]+ degrees [\u0966-\u096F]+ minutes? /)
      expect([p, s].filter((x) => /[0-9]/.test(x))).toEqual([])
    }
  })

  it('what the drawing leaves out is shown in the titles’ printed words and said in words: a left-out contact’s Moon-range edge never °′″ in the name or the spoken list (wave 4)', () => {
    const b = built.unknown
    const e = edgesOf(b.chart)
    const printed: Words = { ...words, moonEdges: { ...e, loText: 'Cn 16°28′', hiText: 'Cn 28°23′' } }
    const said: Words = { ...words, moonEdges: edgesSaid(e, 'en') }
    const inp: StInput = { ...b.inp, titles: { ...b.inp.titles, contact: (c) => contactWords(c, printed), contactSaid: (c) => contactWords(c, said) } }
    let edges = 0
    for (const size of Object.values(BODY)) {
      const s = stBase(inp, stGeom(size.w, size.h, b.win, inp.lonRef), measure)
      const shown = leftWords(s)
      const told = leftWords(s, true)
      expect(told.length, `${size.w}`).toBe(shown.length)
      // a state over the base keeps both
      const live = stState(s, { instant: NOW, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
      expect([leftWords(live), leftWords(live, true)]).toEqual([shown, told])
      for (const [i, x] of shown.entries()) {
        if (!/day range at /.test(x)) {
          expect(told[i]).toBe(x)
          continue
        }
        edges++
        expect(x).toMatch(/day range at Cn \d+°\d\d′ /)
        expect(told[i]).not.toMatch(/[°′″]/)
        expect(told[i]).toBe(x.replaceAll(printed.moonEdges!.loText, said.moonEdges!.loText).replaceAll(printed.moonEdges!.hiText, said.moonEdges!.hiText))
      }
    }
    // the state reads one left out at a size (the e2e's 1440 card left three out on 2026-12-14)
    expect(edges).toBeGreaterThan(0)
  })
})

describe('T-FAIL', () => {
  it('Ketu not at Rāhu + 180° fails the Nodes check; a station outside the series window fails Stations', () => {
    const b = built.ref
    const series = [...b.series.values()].flatMap((x) => x.series)
    const shown = b.strands.map((d) => d.body)
    expect(firstFailure(strandChecks({ shown, strands: b.strands, series, ledger: b.ledger, w: b.win }))).toBeNull()
    const ke = series.find((x) => x.body === 'Ke')!
    const bent = series.map((x) => (x === ke ? { ...ke, patches: ke.patches.map((p) => ({ ...p, lon: p.lon.map((l, i) => (i === 3 ? l + 0.5 : l)) })) } : x))
    expect(firstFailure(strandChecks({ shown, strands: b.strands, series: bent, ledger: b.ledger, w: b.win }))?.name).toBe('Nodes')
    const sa = b.strands.find((d) => d.body === 'Sa')!
    const st = b.ledger.events.find((e) => e.kind === 'station' && e.body === 'Sa' && e.jdUt >= b.win.start && e.jdUt < b.win.end)!
    expect(st).toBeDefined()
    const short = { ...sa, series: { ...sa.series, at: (t: number) => (Math.abs(t - st.jdUt) < 1 ? null : sa.series.at(t)) } }
    expect(firstFailure(strandChecks({ shown: ['Sa'], strands: [short], series, ledger: b.ledger, w: b.win }))?.name).toBe('Stations')
  })

  it('the three checks stand from the first paint, pending until their numbers land, in the labels they land in (SCOPE C76)', () => {
    const b = built.ref
    const series = [...b.series.values()].flatMap((x) => x.series)
    const shown = b.strands.map((d) => d.body)
    expect(shown).toEqual(expect.arrayContaining(['Ra', 'Ke']))
    const state = (cs: ReturnType<typeof strandChecks>): string[] => cs.map((c) => `${c.name} ${c.label}: ${checkState(c)}`)
    const landed = strandChecks({ shown, strands: b.strands, series, ledger: b.ledger, w: b.win })
    expect(state(landed)).toEqual(['Nodes Ke = Ra + 180°: holds', 'Series series within 0.01°: holds', 'Stations stations = ledger: holds'])
    // nothing landed: each pending, in its final label, heard `computing`; none withheld
    const first = strandChecks({ shown, strands: [], series: [], ledger: null, w: b.win })
    expect(state(first)).toEqual(['Nodes Ke = Ra + 180°: computing', 'Series series within 0.01°: computing', 'Stations stations = ledger: computing'])
    expect(first.map((c) => c.text)).toEqual(['Ketu = Rāhu + 180 degrees: computing', 'series within 0.01 degrees: computing', 'stations = ledger: computing'])
    expect(firstFailure(first)).toBeNull()
    // the series landed and the strands not yet: Nodes computed, the rest pending; one strand short keeps Series pending
    expect(state(strandChecks({ shown, strands: [], series, ledger: b.ledger, w: b.win }))).toEqual(['Nodes Ke = Ra + 180°: holds', 'Series series within 0.01°: computing', 'Stations stations = ledger: computing'])
    expect(state(strandChecks({ shown, strands: b.strands.slice(1), series, ledger: b.ledger, w: b.win })).slice(1)).toEqual(['Series series within 0.01°: computing', 'Stations stations = ledger: computing'])
    // the strands landed and the ledger not: Stations alone pending
    expect(state(strandChecks({ shown, strands: b.strands, series, ledger: null, w: b.win })).at(-1)).toBe('Stations stations = ledger: computing')
    // no Nodes check while the nodes are not both shown
    const noNodes = shown.filter((g) => g !== 'Ke')
    expect(strandChecks({ shown: noNodes, strands: [], series: [], ledger: null, w: b.win }).map((c) => c.name)).toEqual(['Series', 'Stations'])
  })
})

describe('the kit’s audit, S14-A1 and S14-A2', () => {
  it('the base and its state pass the audit at 1440, 1280 and the least height (the instant, now and a preview drawn)', () => {
    for (const b of [built.ref, built.refMoon, built.second2032, built.partner, built.unknown])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        audited(s)
        const mid = (b.win.start + b.win.end) / 2
        audited(stState(s, { instant: mid, now: NOW, preview: mid + 40, selected: 'Sa', date: words.date, nowWord: 'now' }, measure))
      }
  })

  it('S14-A1 no leader runs behind a label, a chip or a pill (the partner and station leaders over the reference, the 2032 and the 2030 Śani–Ketu windows); Śani on Ketu named by partner labels', () => {
    let leaders = 0
    let partners = 0
    let partnerLeaders = 0
    /** Each leader segment that enters a text's box or a chip's (S14-A1), in words. */
    const behind = (st: Scene): string[] => {
      const boxes: Box[] = [...st.text.map((t) => t.box), ...marks(st).flatMap((m) => (m.t === 'rect' && /\b(st-chip|st-ko)\b/.test(m.cls) ? [{ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h }] : []))]
      const out: string[] = []
      for (const m of paths(st, 'inst-leader'))
        for (const pc of m.pieces) for (let i = 0; i + 1 < pc.length; i++) for (const bx of boxes) if (segEnters(pc[i]!, pc[i + 1]!, bx)) out.push(`a leader at x ${pc[i]![0].toFixed(1)} enters a box at (${bx.x0.toFixed(1)}, ${bx.y0.toFixed(1)})`)
      return out
    }
    for (const b of [built.ref, built.refMoon, built.second2032, built.partner, built.unknown])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        const st = stState(s, { instant: b.win.start + 30, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
        expect(behind(st), `${b.chart.input.name} ${size.w}×${size.h}`).toEqual([])
        // the partner labels: the two strands run as one line where each is named, its title says so
        for (const t of st.text.filter((x) => x.cls.split(' ').includes('st-sl-pt'))) {
          partners++
          expect(t.title, t.id).toMatch(/; runs with \w+ as one line here$/)
        }
        // Śani's label names Ketu as its partner, Ketu's Śani
        if (b === built.partner)
          expect(
            st.text.filter((x) => x.cls.split(' ').includes('st-sl-pt') && /^sl-(Sa|Ke)-0$/.test(x.id)).map((x) => `${String(x.data!.g)} with ${/runs with (\w+)/.exec(x.title ?? '')![1]}`),
            `${size.w}: Śani named as one line with Ketu (${st.text
              .filter((x) => x.id.startsWith('sl-'))
              .map((x) => `${x.id} ${x.cls} ${x.box.x0.toFixed(0)}`)
              .join('; ')})`,
          ).toContain('Sa with Ke')
        for (const m of paths(st, 'inst-leader')) {
          leaders++
          // review 2: the partner leaders counted as leaders (a leader to a partner label), not as labels
          if (st.text.some((t) => t.id === m.data!.for && t.cls.split(' ').includes('st-sl-pt'))) partnerLeaders++
        }
      }
    expect(leaders).toBeGreaterThan(0)
    expect(partners).toBeGreaterThan(0)
    expect(partnerLeaders, 'partner leaders read').toBeGreaterThan(0)
    // the check bites (review 1 of wave 3): a leader planted across a strand label, and one across a BAV chip, are found;
    // one that stops 0.5 px short of the label is not
    const st = scene(built.ref, BODY['1440']).s
    // a label after a seam crossing, clear of the gutter
    const label = st.text.find((t) => t.cls.split(' ').includes('st-sl') && t.box.x0 > 90)!
    const chip = marks(st).find((m): m is Mark & { t: 'rect' } => m.t === 'rect' && m.cls.split(' ').includes('st-chip'))!
    const ym = (label.box.y0 + label.box.y1) / 2
    const lead = (pts: Pt[]): Mark => ({ t: 'path', pieces: [pts], closed: false, cls: 'inst-leader', stroked: true, data: { for: 'planted' } })
    const plant = (m: Mark): Scene => ({ ...st, dynamic: [...st.dynamic, m] })
    expect(behind(plant(lead([[label.box.x0 - 4, ym], [label.box.x1 + 4, ym]])))).toHaveLength(1)
    expect(behind(plant(lead([[chip.x + chip.w / 2, chip.y - 6], [chip.x + chip.w / 2, chip.y + chip.h + 6]]))).length).toBeGreaterThan(0)
    expect(behind(plant(lead([[label.box.x0 - 3, ym], [label.box.x0 - 0.5, ym]])))).toEqual([])
  })

  it('S14-A2 under an unknown time with Background: Kakṣyā the focus graha’s dots follow T1-05’s rule per cell (ruling C9), and no noon value is written', () => {
    const b = built.unknown
    const c = b.chart
    /**
     * The dots against the engine's own lists for every focus of the seven: open exactly where the cell
     * `ashtakavarga.prastara.<P>.<C>.<s>` is listed (every cell where the record is flagged whole), else drawn as known.
     * Returns the cells whose contributor is listed (`ashtakavarga.prastara.<C>`) but which are fixed for the day.
     */
    const perCell = (chart: ChartResult): { fixed: string[]; open: number } => {
      const ind = chart.indeterminate ?? []
      const whole = ind.includes('ashtakavarga') && !ind.some((k) => k.startsWith('ashtakavarga.'))
      const fixed: string[] = []
      let open = 0
      for (const P of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
        const dots = kakshyaDots(chart, P)
        for (let s = 0; s < 12; s++)
          for (let k = 0; k < 8; k++) {
            const C = KAKSHYA_ORDER[k]!
            const dot = dots.find((d) => d.sign === s && d.k === k)
            const cell = ind.includes(`ashtakavarga.prastara.${P}.${C}.${s}`)
            if (whole || cell) {
              expect(dot?.state, `${P}.${C}.${s} listed`).toBe('open')
              open++
            } else {
              expect(dot?.state, `${P}.${C}.${s} fixed for the day`).toBe(chart.ashtakavarga.prastara[P][C][s] === 1 ? 'on' : undefined)
              if (ind.includes(`ashtakavarga.prastara.${C}`)) fixed.push(`${P}.${C}.${s}`)
            }
          }
      }
      return { fixed, open }
    }
    const a23 = perCell(c)
    expect(a23.open).toBeGreaterThan(0)
    // 1987-08-24 (the Moon leaves Karka for Siṃha within the date): Candra is a listed contributor, and some of its cells
    // are fixed for the whole day, so a per-contributor rule would draw them open (review 1: Śani's Mo cells in signs 0,
    // 3, 4, 7, 10 and 11, 0 all day). Each is drawn as known: no dot (bindu 0) or a filled dot (bindu 1), never open
    const c24 = computeChart({ ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }, settings)
    expect(c24.indeterminate).toContain('ashtakavarga.prastara.Mo')
    const a24 = perCell(c24)
    expect(a24.fixed.filter((x) => x.startsWith('Sa.Mo.')).length, `Śani's fixed Candra cells (${a24.fixed.filter((x) => x.startsWith('Sa.Mo.')).join(' ')})`).toBeGreaterThan(0)
    expect(a24.fixed).toContain('Ju.Mo.3')
    expect(kakshyaDots(c24, 'Ju').find((d) => d.sign === 3 && d.k === KAKSHYA_ORDER.indexOf('Mo'))).toBeUndefined()
    const dots = kakshyaDots(c, 'Sa')
    const { s } = scene(b, BODY['1440'])
    const open = marks(s).filter((m) => m.t === 'circle' && m.cls === 'st-kd-open')
    const on = marks(s).filter((m) => m.t === 'circle' && m.cls === 'st-kd')
    expect(open.length + on.length).toBeGreaterThan(0)
    expect(open.every((m) => m.stroked)).toBe(true)
    // each drawn dot is the model's, in its state, titled with its kakṣyā's lord, its sign and the focus graha's
    // prastāra (review 1: the dots had no words); the gutter's key names the focus over the sign column
    for (const m of [...open, ...on]) {
      expect(dots.find((x) => x.sign === m.data!.sign && x.k === m.data!.k)?.state).toBe(m.data!.state)
      expect(m.title).toBe(`${KAKSHYA_ORDER[Number(m.data!.k)]}’s kakṣyā of sign ${Number(m.data!.sign) + 1}, Sa’s prastāra: ${m.data!.state === 'open' ? 'may hold a point' : 'a point'}`)
    }
    const key = s.text.find((t) => t.id === 'gk-kx')
    expect(key?.text).toBe('Sa')
    // review 2: one form in one sentence, the fallback named as the title's other graha is (words.graha)
    expect(key?.title).toBe('Kakṣyā dots at the plot’s left edge: Sa’s prastāra (the selected graha of the seven, else Sa)')
    const kxLine = spokenLines({ strands: [], pending: [], contacts: null, zones: null, open: [], ref: 'candra', unknown: true, k: 1, w: b.win, words, checks: [], left: [], keys: [], kakshya: b.inp.dots })
    const nOn = dots.filter((d) => d.state === 'on').length
    expect(kxLine).toContain(`Kakṣyā dots: Sa’s prastāra, ${nOn} points, ${dots.length - nOn} may hold a point.`)
    // one strand width, no BAV chips, no gutter SAV, no Lagna staff
    expect(b.strands.every((d) => d.bav === null)).toBe(true)
    expect(s.text.some((t) => t.cls === 'st-chipt')).toBe(false)
    expect(s.text.some((t) => t.cls === 'st-gv')).toBe(false)
    expect(b.inp.staff.some((x) => x.kind === 'lagna')).toBe(false)
    // no single noon value of a moving graha or the Lagna in the drawing, its titles or the spoken list
    const scan = noonScan(c)!
    expect(scan.values.length).toBeGreaterThan(0)
    const said = [
      ...s.text.flatMap((t) => [t.text, t.title ?? '']),
      ...marks(s).map((m) => m.title ?? ''),
      ...spokenLines({ strands: b.strands, pending: [], contacts: b.inp.contacts, zones: b.ledger.saturn, open: b.inp.zonesOpen, ref: 'candra', unknown: true, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: b.inp.dots }),
    ]
    expect(said.flatMap((t) => scanNoon(t, scan))).toEqual([])
  })
})

describe('review 2: the axis, the furniture, the Layers and the gocara under each Moon sign', () => {
  it('the axis labels its months to the window’s end; the scale stands 2 em clear of them (IN-strands §3)', () => {
    // review 1 of wave 5: at 4 px the scale stood 6.5 to 9 px from the first month label, `1 px = 0.70° Apr` one run;
    // the day labels of the 1- and 3-month windows keep the same 20 px from it
    for (const b of [built.refMoon, built.partner])
      for (const size of [BODY['1440'], BODY['1280'], BODY.least]) {
        const { s } = scene(b, size)
        const scale = s.text.find((t) => t.id === 'ax-scale')!
        const axis = s.text.filter((t) => t.region === 'axis' && t !== scale)
        expect(axis.some((t) => t.id.startsWith('ax-d-')), `${size.w}: day labels drawn`).toBe(true)
        for (const t of axis) expect(boxGapOf(scale.box, t.box), `${b.chart.input.name} ${size.w}: ${t.text} 2 em from the scale`).toBeGreaterThanOrEqual(20 - 1e-6)
      }
    const janNear: string[] = []
    for (const b of [built.ref, built.second2032, built.unknown])
      for (const size of [BODY['1440'], BODY['1280'], BODY.least]) {
        const { s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}×${size.h}`
        const scale = s.text.find((t) => t.id === 'ax-scale')!
        const months = s.text.filter((t) => t.id.startsWith('ax-') && t.id !== 'ax-scale' && !t.id.endsWith('-y')).sort((p, q) => p.box.x0 - q.box.x0)
        expect(months.length, at).toBeGreaterThan(2)
        // 2 em clear of every label, but a January's where a January's label stands within 2 em of each end: the scale
        // then stands at the end whose nearest January is farthest, that January 4 px clear (its year never left out)
        for (const m of months) {
          const gap = Math.max(scale.box.x0 - m.box.x1, m.box.x0 - scale.box.x1)
          if (gap >= 20 - 1e-6) continue
          const ends = [
            { x0: 0, x1: scale.box.x1 - scale.box.x0 },
            { x0: size.w - 2 - (scale.box.x1 - scale.box.x0), x1: size.w - 2 },
          ].map((e) => Math.min(...months.filter((q) => q.cls === 'st-axy').map((q) => Math.max(e.x0 - q.box.x1, q.box.x0 - e.x1))))
          expect([m.cls, gap >= 4 - 1e-6, ends.every((d) => d < 20), Math.abs(gap - Math.max(...ends)) < 1e-6], `${at}: ${m.text} ${gap.toFixed(1)} px from the scale`).toEqual(['st-axy', true, true, true])
          janNear.push(`${at} ${m.text} ${gap.toFixed(1)}`)
        }
        // the labels' step, and the last label within two steps of the window's right end, or of the scale where the
        // scale stands there (review 2: in place of the labels it meets, where the left end would meet a January's)
        const step = Math.min(...months.slice(1).map((m, i) => m.box.x0 - months[i]!.box.x0))
        const end = scale.anchor === 'end' ? scale.box.x0 : size.w
        if (scale.anchor === 'end') {
          const leftEnd = { ...scale.box, x0: 0, x1: scale.box.x1 - scale.box.x0 }
          expect(months.filter((m) => boxGapOf(leftEnd, m.box) < 20).length, `${at}: the scale at the right end only where the left end meets a month label`).toBeGreaterThan(0)
        }
        expect(end - months[months.length - 1]!.box.x0, `${at}: months labelled to the end`).toBeLessThan(2 * step + 1)
        // review 3: the axis's first label names its year, a January's its own, any other month's in a year text after
        // it (`Apr 2026`), clear of the scale and of the next label; the window starting in July too
        for (const ticks of [b.inp.ticks, b.inp.ticks.map((t, i) => ({ ...t, month: (i + 6) % 12, year: 2026 + Math.floor((i + 6) / 12) }))]) {
          const ax = ticks === b.inp.ticks ? s : stBase({ ...b.inp, ticks }, stGeom(size.w, size.h, b.win, b.inp.lonRef), measure)
          const labels = ax.text.filter((t) => t.region === 'axis' && /^ax-\d/.test(t.id)).sort((p, q) => p.box.x0 - q.box.x0)
          const first = labels[0]!
          const own = first.cls === 'st-axy' ? first : labels.find((t) => t.id === `${first.id}-y`)
          // review 2 of the green-up: where the year after the first month would meet the next January's label or tick
          // (a word space, its four figures and 4 px), that January names the year
          const next = labels[1]
          const jan = next?.cls === 'st-axy' && next.box.x0 - first.box.x1 < 3 + measure(next.text, 10, 500) + 4 + 1e-6 ? next : undefined
          const year = own ?? jan
          expect(year, `${at}: the first axis label ${first.text} names its year, or the January after it`).toBeDefined()
          expect(year!.text).toMatch(/^20\d\d$/)
          expect(year!.weight).toBe(500)
          for (const t of labels) if (t !== year && t !== first) expect(boxGapOf(year!.box, t.box), `${at}: ${t.text} clear of the year`).toBeGreaterThanOrEqual(4 - 1e-6)
          const sc = ax.text.find((t) => t.id === 'ax-scale')!
          // the year after the first month 2 em from the scale; a January's label 4 px (the fallback above)
          expect(boxGapOf(year!.box, sc.box)).toBeGreaterThanOrEqual(year!.id.endsWith('-y') ? 20 - 1e-6 : 4 - 1e-6)
        }
      }
    // the fallback in these states (the test's measure, wider than the app's font): the default window at 1280, where
    // January 2026 stands under the scale at the left end and January 2028 19.1 px from it at the right
    expect(janNear).toEqual(['E2E Chennai 1987 446×415 2028 19.1', 'E2E Chennai 1987 446×355 2028 19.1', 'E2E Chennai 1987, time unknown 446×415 2028 19.1', 'E2E Chennai 1987, time unknown 446×355 2028 19.1'])
  })

  it('no furniture stub: a broken furniture line keeps no piece under 6 px (`-Mo-As-`)', () => {
    for (const b of [built.ref, built.unknown])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { s } = scene(b, size)
        const lines = marks(s).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && /\b(st-sf|st-sb|st-kx|st-yr)\b/.test(m.cls))
        const byLine = new Map<string, (Mark & { t: 'line' })[]>()
        for (const l of lines) {
          const k = l.p0[1] === l.p1[1] ? `h ${l.cls} ${l.p0[1].toFixed(3)}` : `v ${l.cls} ${l.p0[0].toFixed(3)}`
          byLine.set(k, [...(byLine.get(k) ?? []), l])
        }
        let broken = 0
        for (const [k, pcs] of byLine) {
          if (pcs.length < 2) continue
          broken++
          for (const l of pcs) expect(Math.hypot(l.p1[0] - l.p0[0], l.p1[1] - l.p0[1]), `${b.chart.input.name} ${size.w} ${k}`).toBeGreaterThanOrEqual(6 - 1e-6)
        }
        expect(broken, 'some furniture line is broken about a text').toBeGreaterThan(0)
      }
  })

  it('an instant set by a click, a key or the stepper is held to the transit chart’s span [1800-02-01, 2399-12-01) UT (ruling C90), which the tab’s instant takes', () => {
    expect(INSTANT_MIN).toBe(2378527.5)
    expect(INSTANT_END).toBe(2597610.5)
    expect(clampInstant(JD_UT_MAX + 400)).toBe(INSTANT_LAST)
    expect(clampInstant(INSTANT_END)).toBe(INSTANT_LAST)
    expect(clampInstant(JD_UT_MIN - 1e6)).toBe(INSTANT_MIN)
    expect(clampInstant(JD_UT_MIN)).toBe(INSTANT_MIN)
    // the last instant is 1 ms before the span's end, and inside it
    expect(Math.round((INSTANT_END - INSTANT_LAST) * 86_400_000)).toBe(1)
    for (const jd of [INSTANT_MIN, INSTANT_LAST, clampInstant(JD_UT_MAX), clampInstant(JD_UT_MIN)]) expect(instantInRange(jd)).toBe(true)
    expect(instantInRange(INSTANT_END)).toBe(false)
    expect(clampInstant(NOW)).toBe(NOW)
  })

  it('C90 at the span’s ends (review 1 of wave 5: clampInstant alone was tested): `[`/`]` step only to an event inside the span and go on past the ledger only while the span reaches past it; a Ledger row outside the span moves nothing; the Day stepper refuses a day past it', async () => {
    const bodies: PlanetId[] = ['Sa', 'Ju', 'Ra', 'Ke', 'Ma', 'Su']
    for (const [by, ledger] of [
      [1, transitLedger(charts.ref.input, charts.ref.settings, INSTANT_END - 400, JD_UT_MAX, ledgerBodies(bodies))],
      [-1, transitLedger(charts.ref.input, charts.ref.settings, JD_UT_MIN, INSTANT_MIN + 400, ledgerBodies(bodies))],
    ] as const) {
      const ev = windowEvents(ledger, bodies, { start: ledger.start, end: ledger.end })
      // the ephemeris runs some 31 days past the span at each end: the ledger holds events there
      const outside = ev.filter((e) => !instantInRange(e.jdUt))
      const inside = ev.filter((e) => instantInRange(e.jdUt))
      expect([outside.length > 0, inside.length > 0], `${by}`).toEqual([true, true])
      const edge = by > 0 ? inside.at(-1)! : inside[0]!
      // from the last event inside the span, none further that way, and the ledger already reaches past the span
      expect(eventPast(ev, by, edge.jdUt), `${by}: no event past the span`).toBeUndefined()
      expect(canGoOn(ledger, by)).toBe(false)
      expect(canStep(ev, ledger, by, edge.jdUt)).toBe(false)
      // the other way still steps, to the event before it
      expect(canStep(ev, ledger, by > 0 ? -1 : 1, edge.jdUt)).toBe(true)
      expect(eventPast(ev, by, by > 0 ? INSTANT_LAST : INSTANT_MIN)).toBeUndefined()
      // a ledger that stops short of the span's end goes on
      expect(canGoOn({ start: ledger.start + (by > 0 ? 0 : 800), end: ledger.end - (by > 0 ? 800 : 0) }, by)).toBe(true)
      // a Ledger row: inside the span its instant, outside it none (the card then says DATE_RANGE_MESSAGE)
      for (const e of outside) expect(rowInstant(e.jdUt)).toBeNull()
      expect(rowInstant(edge.jdUt)).toBe(edge.jdUt)
    }
    // the Transits view's Day stepper (views/Transits.tsx `dayStep`): a day past either end refused, the last day kept
    const { dayStep } = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Transits' + '.tsx')) as { dayStep: (jd: number, days: number) => number | null }
    expect(dayStep(INSTANT_LAST, 1)).toBeNull()
    expect(dayStep(INSTANT_END - 1.5, 1)).toBe(INSTANT_END - 0.5)
    expect(dayStep(INSTANT_MIN + 0.5, -1)).toBeNull()
    expect(dayStep(INSTANT_MIN + 7, -7)).toBe(INSTANT_MIN)
    expect(DATE_RANGE_MESSAGE).toBe('Dates from 1 February 1800 to 30 November 2399 are supported.')
  }, 120_000)

  it('the Layers live on the tab bus (`strands.strand.<g>`, `strands.pin.<g>`): the strands and pins round-trip, and the first requests ask for them', () => {
    expect(layersOf({})).toEqual({ bodies: ['Sa', 'Ju', 'Ra', 'Ke'], pins: [] })
    const open = { [layerKey('strand', 'Ma')]: true, [layerKey('strand', 'Ra')]: true, [layerKey('pin', 'Ju')]: true, [layerKey('pin', 'Ve')]: true }
    expect(layerKey('strand', 'Ma')).toBe('strands.strand.Ma')
    expect(layersOf(open)).toEqual({ bodies: ['Sa', 'Ju', 'Ke', 'Ma'], pins: ['Ju', 'Ve'] })
    // no more than three pins
    const four = Object.fromEntries((['Su', 'Ma', 'Me', 'Ju'] as const).map((g) => [layerKey('pin', g), true]))
    expect(layersOf(four).pins).toEqual(['Su', 'Ma', 'Me'])
    const c = reqCtx({} as JyotishApi, charts.ref, 'tab-1')
    const keys = (o: Record<string, boolean>): string[] => firstRequests(c, undefined, NOW, NOW, o).map((r) => r.key)
    const [ledger, series, contacts] = keys(open)
    expect(series).toContain('|SaJuKeMa|')
    expect(contacts).toMatch(/\|SaJuKeMa\|[A-Za-z]*JuVe[A-Za-z]*\|/)
    expect(ledger).toContain('strands|ledger|tab-1|')
    expect(keys({})[1]).toContain('|SaJuRaKe|')
    // the ledger is the one request on engine host B, and says so: its answer lets the prefetcher send (ruling C101); the
    // first window's three, then its pan-out window's
    expect(firstRequests(c, undefined, NOW, NOW, {}).map((r) => `${r.label} ${r.hostB === true}`)).toEqual(['ledger true', 'strands false', 'contacts false', 'ledger true', 'strands false', 'contacts false'])
    expect(ledgerReq(c, defaultWindow(NOW), ['Sa']).hostB).toBe(true)
  })

  it('the gocara under each Moon sign the birth date holds (W14, W16): the shared gochara with that sign; none where the Moon keeps its sign', () => {
    const t = chartAt(charts.ref, NOW)
    expect(gocharaAlts(charts.ref, t)).toBeNull()
    expect(gocharaAlts(charts.unknown, t)).toBeNull()
    const input = { ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }
    const c24 = computeChart(input, settings)
    const alts = gocharaAlts(c24, t)!
    expect(alts.map((a) => a.sign)).toEqual(c24.unknownTime!.moonSigns!.map((m) => m.value))
    expect(new Set(alts.map((a) => a.sign)).size).toBe(2)
    const signs = Object.fromEntries(alts[0]!.rows.map((r) => [r.body, t.bodies[r.body].sign])) as Record<PlanetId, number>
    for (const a of alts) {
      expect(a.rows).toEqual(gochara({ moonSign: a.sign, lagnaSign: c24.lagna.sign }, signs as never, c24.settings))
      for (const r of a.rows) expect(r.houseFromMoon).toBe(houseFrom(t.bodies[r.body].sign, a.sign))
    }
    // the verdicts that differ between the two signs are the ones the table marks; at least one holds under both
    const differ = alts[0]!.rows.filter((r, i) => verdictKey(r) !== verdictKey(alts[1]!.rows[i]!)).map((r) => r.body)
    expect(differ.length).toBeGreaterThan(0)
    expect(differ.length).toBeLessThan(9)
    expect(verdictKey({ favourable: false, obstructed: false, vedhaBy: [] })).toBe('not')
    expect(verdictKey({ favourable: true, obstructed: true, vedhaBy: ['Sa', 'Ma'] })).toBe('vedha Sa Ma')
    expect(verdictKey({ favourable: true, obstructed: false, vedhaBy: [] })).toBe('favourable')
  }, 120_000)
})

describe('review 3: the staff lines, the SHIFT frames, the instant line and the Moon range’s words', () => {
  it('no contact numeral or station letter stands across a staff line from its own mark (IN-strands §4): the 1987-08-24 range’s far edge among them', () => {
    const input = { ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }
    const b24 = build(computeChart(input, settings), defaultWindow(NOW), ['Sa', 'Ju', 'Ra', 'Ke'])
    let read = 0
    for (const b of [built.ref, built.second2032, built.unknown, b24])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { g, s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}`
        const staffYs = b.inp.staff.flatMap((x) => (x.kind === 'moonRange' ? [lonY(g.lf, x.lo), lonY(g.lf, x.hi)] : [lonY(g.lf, x.lon)]))
        const rings = marks(s).filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && m.cls === 'st-ct')
        // the staff lines between the text's box and its mark's near edge (a line through the mark itself is its own)
        const across = (box: Box, cy: number, r: number, ys: number[]): number[] => ys.filter((y) => (box.y1 <= cy && y > box.y1 && y < cy - r) || (box.y0 >= cy && y < box.y0 && y > cy + r))
        for (const n of s.text.filter((x) => x.cls === 'st-ctt' && !x.data!.lead && x.data!.band !== 1)) {
          const own = rings.filter((r) => r.data!.grp === n.data!.grp)
          const ys = staffYs.filter((y) => !own.some((r) => Math.abs(r.cy - y) < 0.5))
          const near = own.reduce((a, r) =>
            Math.hypot(Math.max(n.box.x0 - r.cx, 0, r.cx - n.box.x1), Math.max(n.box.y0 - r.cy, 0, r.cy - n.box.y1)) < Math.hypot(Math.max(n.box.x0 - a.cx, 0, a.cx - n.box.x1), Math.max(n.box.y0 - a.cy, 0, a.cy - n.box.y1)) ? r : a,
          )
          expect(across(n.box, near.cy, near.r, ys), `${at}: numeral ${n.text} at (${n.box.x0.toFixed(1)}, ${n.box.y0.toFixed(1)}) across a staff line from its ring at y ${near.cy.toFixed(1)}`).toEqual([])
          read++
        }
        const circles = marks(s).filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && /\bst-stn\b/.test(m.cls))
        for (const t of s.text.filter((x) => x.cls === 'st-stt')) {
          const c = circles.find((m) => m.data!.g === t.data!.g && m.data!.t === t.data!.t)!
          expect(across(t.box, c.cy, c.r, staffYs), `${at}: letter ${t.text} at y ${t.box.y0.toFixed(2)}–${t.box.y1.toFixed(2)} across a staff line from its circle at y ${c.cy.toFixed(2)}`).toEqual([])
        }
        // a group with no slot off the staff lines is counted, never set across one (§4)
        const bare = rings.filter((r) => !s.text.some((n) => n.cls === 'st-ctt' && String(n.data!.ts).split(' ').map(Number).includes(Number(r.data!.t))))
        const groups = new Set(bare.map((r) => r.data!.grp))
        expect(s.counts.contactsLeft ?? 0, `${at}: the unnumbered groups counted`).toBe(groups.size)
        if (b !== b24) continue
        // the 1987-08-24 range, where review 3 found Guru's pass 3 set across the far edge at 1280: every ring numbered
        // at 1440; at 1280 pass 3 sits on the lower edge, the far edge 11 px above it and Ketu's strand below, and the
        // band cannot hold the digits' ink 2 px clear of both edges, so it is counted
        const band = staffYs[1]! > staffYs[0]! ? staffYs[1]! - staffYs[0]! : staffYs[0]! - staffYs[1]!
        if (size === BODY['1440'] && b.chart.input.timeKnown === false)
          expect(
            bare.map((r) => `${String(r.data!.g)} ${String(r.data!.pass)}`),
            `${at}: every contact numbered`,
          ).toEqual([])
        else {
          expect(band, `${at}: the Moon range's band against the digits' ink and 2 px each side`).toBeLessThan(CAP_H * 10 + 4)
          expect(
            bare.map((r) => `${String(r.data!.g)} ${String(r.data!.pass)}`),
            `${at}: Guru's pass 3 counted`,
          ).toEqual(['Ju 3'])
        }
      }
    expect(read).toBeGreaterThan(0)
  }, 120_000)

  it('a SHIFT frame keeps the ghost margins as at rest: the strands, sign bands and sign rules a turn away as ghosts and no other moving ink there, the selected strand’s accent included; at dy 0 the ghosts are the rest scene’s (review 1 of wave 3: full-ink copies in the margins mid-tween, no ghosts, the plot’s ends flickering)', () => {
    /** The marks that stand through the tween: the year rules, the instant's and now's lines and their chips. */
    const STAND = ['st-yr', 'st-inst', 'st-now', 'st-ko']
    const ysOf = (m: Mark): number[] =>
      m.t === 'line' ? [m.p0[1], m.p1[1]] : m.t === 'path' ? m.pieces.flat().map((p) => p[1]) : m.t === 'rect' ? [m.y, m.y + m.h] : m.t === 'circle' ? [m.cy - m.r, m.cy + m.r] : []
    /** Merged [y0, y1] intervals, rounded. */
    const union = (iv: [number, number][]): string[] => {
      const out: [number, number][] = []
      for (const [a, b] of iv.sort((p, q) => p[0] - q[0])) {
        const last = out[out.length - 1]
        if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b)
        else out.push([a, b])
      }
      return out.map(([a, b]) => `${a.toFixed(4)}–${b.toFixed(4)}`)
    }
    const seen = { rules: 0, strands: 0 }
    for (const b of [built.ref, built.second2032, built.partner])
      for (const size of Object.values(BODY)) {
        const { g, s } = scene(b, size)
        const live = stState(s, { instant: (b.win.start + b.win.end) / 2, now: NOW, preview: null, selected: 'Sa', date: words.date, nowWord: 'now' }, measure)
        const plot = s.regions.plot!
        const top = g.mainTop
        const bot = g.mainBot
        const margins = [
          [plot.y0, top],
          [bot, plot.y1],
        ] as const
        // a node's hairlines stand 1 px either side of its centre, which keeps to the main band (§4)
        const inMargin = (m: Mark): boolean => {
          const ys = ysOf(m)
          const cls = m.cls.split(' ')
          const tol = cls.includes('st-nd') && !cls.includes('st-gh') ? 1.01 : 0.01
          return ys.length > 0 && margins.some(([a, c]) => Math.max(...ys) > a + tol && Math.min(...ys) < c - tol)
        }
        const moving = (ms: readonly Mark[]): Mark[] => ms.filter((m) => inMargin(m) && !m.cls.split(' ').some((c) => STAND.includes(c)))
        const rest = moving([...live.static, ...live.dynamic])
        expect(
          rest.filter((m) => !m.cls.split(' ').includes('st-gh')).map((m) => `${m.t}.${m.cls} ${ysOf(m).map((y) => y.toFixed(1)).slice(0, 4).join(' ')}`),
          `${b.chart.input.name} ${size.w}×${size.h}: at rest`,
        ).toEqual([])
        for (const dy of [0, 23.7, -131.4, 180 * g.k, -0.5 * g.hp]) {
          const f = shiftFrame(live, dy)
          const at = `${b.chart.input.name} ${size.w}×${size.h} dy ${dy.toFixed(1)}`
          const there = moving(f.marks ?? [])
          expect(
            there.filter((m) => !m.cls.split(' ').includes('st-gh')).map((m) => `${m.t}.${m.cls}`),
            `${at}: full ink in the ghost margins`,
          ).toEqual([])
          // the bands' ghosts fill the margins in every frame; the rules' and the strands' where they run there
          expect(there.some((m) => m.cls.split(' ').includes('st-band')), `${at}: the bands' ghosts`).toBe(true)
          seen.rules += there.filter((m) => m.cls.split(' ').includes('st-sb')).length
          seen.strands += there.filter((m) => m.t === 'path').length
          if (dy !== 0) continue
          // at dy 0, the rest scene's ghosts: each graha's ghost strand at the same y wherever it runs, each sign's ghost
          // band over the same span, the ghost rules at the same y
          for (const gr of new Set(rest.filter((m) => m.t === 'path').map((m) => String(m.data!.g)))) {
            const pcs = (ms: Mark[]): Pt[][] => ms.flatMap((m) => (m.t === 'path' && String(m.data?.g) === gr ? m.pieces.map((pc) => [...pc]) : []))
            for (let x = plot.x0 + 0.37; x < plot.x1; x += 7.3)
              expect(
                ysAt(pcs(there), x)
                  .map((y) => y.toFixed(4))
                  .sort(),
                `${at}: ${gr}'s ghost at x ${x.toFixed(1)}`,
              ).toEqual(
                ysAt(pcs(rest), x)
                  .map((y) => y.toFixed(4))
                  .sort(),
              )
          }
          for (let sign = 0; sign < 12; sign++) {
            const iv = (ms: Mark[]): string[] => union(ms.flatMap((m): [number, number][] => (m.t === 'rect' && m.cls.split(' ').includes('st-band') && m.data?.sign === sign ? [[m.y, m.y + m.h]] : [])))
            expect(iv(there), `${at}: sign ${sign}'s ghost band`).toEqual(iv(rest))
          }
          const ruleYs = (ms: Mark[]): string[] => [...new Set(ms.flatMap((m) => (m.t === 'line' && m.cls.split(' ').includes('st-sb') ? [m.p0[1].toFixed(4)] : [])))].sort()
          expect(ruleYs(there), `${at}: the ghost rules`).toEqual(ruleYs(rest))
        }
      }
    expect(seen.rules * seen.strands, JSON.stringify(seen)).toBeGreaterThan(0)
  })

  it('a SHIFT frame draws whole marks: each BAV chip and leader with its text, the gutter’s signs and SAV moving with their bands; the house column and the preview’s date wait for the commit, the instant and now lines stand whole with their dates (review 4)', () => {
    for (const b of [built.ref, built.second2032])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { g, s } = scene(b, size)
        const instant = (b.win.start + b.win.end) / 2
        const preview = b.win.start + (b.win.end - b.win.start) / 5
        const live = stState(s, { instant, now: NOW, preview, selected: 'Sa', date: words.date, nowWord: 'now' }, measure)
        const tf = (s.frames.time as { kind: 'time'; f: Parameters<typeof timeX>[0] }).f
        const plot = s.regions.plot!
        const lane = s.regions.lane!
        for (const dy of [0, 23.7, -131.4, 180 * g.k, -0.5 * g.hp]) {
          const f = shiftFrame(live, dy)
          const at = `${b.chart.input.name} ${size.w} dy ${dy.toFixed(1)}`
          const texts = f.texts ?? []
          for (const t of texts) {
            expect(t.box.y0, `${at}: ${t.id} inside the main band`).toBeGreaterThanOrEqual(g.mainTop - 1e-6)
            expect(t.box.y1, `${at}: ${t.id} inside the main band`).toBeLessThanOrEqual(g.mainBot + 1e-6)
          }
          for (const m of f.marks ?? []) {
            if (m.t === 'rect' && m.cls.split(' ').includes('st-chip'))
              expect(
                texts.some((t) => t.id === m.data!.for && t.box.x0 >= m.x - 1e-6 && t.box.x1 <= m.x + m.w + 1e-6 && Math.abs((t.box.y0 + t.box.y1) / 2 - (m.y + m.h / 2)) < 3),
                `${at}: a chip at (${m.x.toFixed(1)}, ${m.y.toFixed(1)}) with its digit`,
              ).toBe(true)
            if (m.t === 'path' && m.cls === 'inst-leader') {
              const e = m.pieces[0]![m.pieces[0]!.length - 1]!
              expect(
                texts.some((t) => t.id === m.data!.for && e[0] >= t.box.x0 - 4 && e[0] <= t.box.x1 + 4 && Math.min(Math.abs(e[1] - t.box.y0), Math.abs(e[1] - t.box.y1)) <= 2.01),
                `${at}: a leader at x ${e[0].toFixed(1)} with its text`,
              ).toBe(true)
            }
          }
          if (dy === 0) {
            // at the start the frame holds every sign and SAV of the gutter, each strand label, letter, numeral and chip
            const want = s.text
              .filter((t) => t.region === 'plot' && !t.id.startsWith('beyond-'))
              .map((t) => t.id)
              .sort()
            expect(
              texts
                .filter((t) => t.region === 'plot')
                .map((t) => t.id)
                .sort(),
              at,
            ).toEqual(want)
            expect(texts.filter((t) => /^g[sv]-/.test(t.id)).length, at).toBe(s.text.filter((t) => /^g[sv]-/.test(t.id)).length)
          }
          expect(
            texts.some((t) => /^gh-|^gk-h$/.test(t.id)),
            `${at}: the house column waits`,
          ).toBe(false)
          expect(f.hideTexts, at).toEqual(expect.arrayContaining(['st-pv-t', ...s.text.filter((t) => /^g[shv]-/.test(t.id)).map((t) => t.id)]))
          expect(f.hideTexts).not.toContain('gk-s')
          // the instant and now lines stand, each one unbroken line from the plot's top to the lane's foot at its x, with
          // its date chip's knock-out; their dates stay drawn (review 4: the instant line went for the whole tween)
          expect(f.hideTexts, at).not.toContain('st-inst-t')
          expect(f.hideTexts, at).not.toContain('st-now-t')
          for (const [cls, t] of [
            ['st-inst', instant],
            ['st-now', NOW],
          ] as const) {
            const inWin = t >= b.win.start && t <= b.win.end
            const lines = (f.marks ?? []).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls.split(' ').includes(cls))
            expect(
              lines.map((l) => [l.p0, l.p1]),
              `${at}: the ${cls} line whole`,
            ).toEqual(
              inWin
                ? [
                    [
                      [timeX(tf, t), plot.y0],
                      [timeX(tf, t), lane.y1],
                    ],
                  ]
                : [],
            )
            // a date drawn keeps its chip (the now's gives way where it would meet the instant's, IN-strands §6)
            const chip = live.text.find((x) => x.id === `${cls}-t`)?.chip
            if (chip)
              expect(
                (f.marks ?? []).some((m) => m.t === 'rect' && m.cls.split(' ').includes('st-ko') && m.x === chip.x0 && m.y === chip.y0),
                `${at}: the ${cls} date's chip`,
              ).toBe(true)
          }
          if (dy === 0)
            expect(
              (f.marks ?? []).some((m) => m.cls.split(' ').includes('st-inst')),
              `${at}: the instant line drawn`,
            ).toBe(true)
          expect(
            (f.marks ?? []).some((m) => m.cls.split(' ').includes('st-pv')),
            `${at}: the preview's line waits`,
          ).toBe(false)
          // the selected strand's accent moves with its strand
          expect(
            (f.marks ?? []).some((m) => m.cls.split(' ').includes('st-sel')),
            `${at}: the selected strand's accent`,
          ).toBe(true)
          // the year rules stand, each broken about the texts where they stand in this frame and nowhere else (a stub
          // under 6 px beside a text left out, a text's knock-out 1.5 px): review 4, a rule kept the holes of the labels
          // that had moved on and ran through them where they had come to
          const standing = [...texts, ...live.text.filter((t) => t.id.startsWith('beyond-'))]
          const rules = (f.marks ?? []).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls.split(' ').includes('st-yr'))
          const xs = [...new Set(s.static.flatMap((m) => (m.t === 'line' && m.cls.split(' ').includes('st-yr') ? [m.p0[0]] : [])))]
          expect(xs.length, `${at}: year rules in the window`).toBeGreaterThan(0)
          for (const x of xs) {
            const near = standing.filter((t) => x >= t.box.x0 - 1.5 && x <= t.box.x1 + 1.5)
            const ps = rules.filter((l) => l.p0[0] === x).map((l) => [Math.min(l.p0[1], l.p1[1]), Math.max(l.p0[1], l.p1[1])] as const)
            ps.sort((a, b) => a[0] - b[0])
            for (const [a, z] of ps) for (const t of near) expect(z <= t.box.y0 + 1e-6 || a >= t.box.y1 - 1e-6, `${at}: the year rule at x ${x.toFixed(1)} clear of ${t.id}`).toBe(true)
            const ends = [plot.y0, ...ps.flat(), plot.y1]
            for (let i = 0; i < ends.length; i += 2) {
              const [ga, gb] = [ends[i]!, ends[i + 1]!]
              if (gb - ga > 1e-6)
                expect(
                  near.some((t) => t.box.y0 - 1.5 - 6 <= gb && t.box.y1 + 1.5 + 6 >= ga),
                  `${at}: the year rule at x ${x.toFixed(1)} broken at ${ga.toFixed(1)}–${gb.toFixed(1)} where a text stands`,
                ).toBe(true)
            }
          }
        }
      }
  })

  it('the SHIFT’s frame at p = 1 is the target reference’s cold render, every layer on the motion layer in its order (C24)', () => {
    const b = built.ref
    const g = stGeom(BODY['1280'].w, BODY['1280'].h, b.win, refLon(b.chart, 'lagna'))
    const target = stState(stBase({ ...b.inp, ref: 'lagna', lonRef: refLon(b.chart, 'lagna'), gutter: gutterRows(b.chart, 'lagna') }, g, measure), { instant: NOW, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
    const f = shiftTarget(target)
    expect(f.replaces).toEqual(['static', 'dynamic', 'text'])
    expect(f.marks).toEqual([...target.static, ...target.dynamic])
    expect(f.texts).toEqual(target.text)
  })

  it('the instant, now and preview lines keep their clearances ink to ink: 1 px from a text’s box, a BAV chip’s border and a circle’s ink, 2 px from a leader’s (review 2 of wave 5: from the centre lines, the instant stood half a px from Śani’s `D` leader and from a chip’s border)', () => {
    // the stroke widths from the stylesheets: each line's ink and each mark's ink is half its width either side
    const sheet = readFileSync(resolve('src/renderer/src/styles/views/transits.css'), 'utf8') + readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const half = (cls: string): number => {
      const rule = new RegExp(`\\.${cls} \\{[^}]*stroke-width: ([\\d.]+);`).exec(sheet)
      expect(rule, cls).not.toBeNull()
      return Number(rule![1]) / 2
    }
    const LINE = { 'st-inst': half('st-inst'), 'st-now': half('st-now'), 'st-pv': half('st-pv') } as Record<string, number>
    expect(LINE).toEqual({ 'st-inst': 0.75, 'st-now': 0.5, 'st-pv': 0.5 })
    const [chipH, leaderH, stnH, ctH] = [half('st-chip'), half('inst-leader'), half('st-stn'), half('st-ct')]
    const bbox = (pc: readonly Pt[]): Box => ({ x0: Math.min(...pc.map((p) => p[0])), x1: Math.max(...pc.map((p) => p[0])), y0: Math.min(...pc.map((p) => p[1])), y1: Math.max(...pc.map((p) => p[1])) })
    let read = 0
    let probes = 0
    for (const b of [built.ref, built.second2032, built.unknown])
      for (const [at, size] of Object.entries(BODY)) {
        const { s } = scene(b, size)
        const tf = (s.frames.time as { kind: 'time'; f: Parameters<typeof timeXInv>[0] }).f
        // each mark's ink and the clearance the lines keep from it
        const inks: { box: Box; clear: number; what: string }[] = [
          ...s.text.map((t) => ({ box: t.box, clear: 1, what: `the text ${t.id}` })),
          ...s.static.flatMap((m) => {
            const cls = m.cls.split(' ')
            if (m.t === 'rect' && cls.includes('st-chip')) return [{ box: grow({ x0: m.x, x1: m.x + m.w, y0: m.y, y1: m.y + m.h }, chipH), clear: 1, what: `the chip ${m.title ?? ''}` }]
            if (m.t === 'circle') {
              const sw = !m.stroked ? 0 : cls.includes('st-stn') ? stnH : cls.includes('st-ct') ? ctH : 0.5
              return [{ box: grow({ x0: m.cx - m.r, x1: m.cx + m.r, y0: m.cy - m.r, y1: m.cy + m.r }, sw), clear: 1, what: `the circle ${m.cls} ${m.title ?? ''}` }]
            }
            if (m.t === 'path' && cls.includes('inst-leader')) return m.pieces.map((pc) => ({ box: grow(bbox(pc), leaderH), clear: 2, what: 'a leader' }))
            return []
          }),
        ]
        // the lines at each chip's, circle's and leader's ink edges and 1, 2, 2.4, 3 and 3.5 px beyond them, each line in
        // turn (the others at the window's start, where they are checked too)
        const xs = inks
          .filter((k) => !k.what.startsWith('the text'))
          .flatMap((k) => [(k.box.x0 + k.box.x1) / 2, ...[0, 1, 2, 2.4, 3, 3.5].flatMap((d) => [k.box.x0 - d, k.box.x1 + d])])
        const far = b.win.start + 1
        for (const x of xs) {
          const t = timeXInv(tf, x)
          if (t <= b.win.start + 2 || t >= b.win.end) continue
          probes++
          for (const st of [
            { instant: t, now: far, preview: null },
            { instant: far, now: t, preview: null },
            { instant: far, now: far, preview: t },
          ]) {
            const live = stState(s, { ...st, selected: null, date: words.date, nowWord: 'now' }, measure)
            for (const l of live.dynamic.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls in LINE))
              for (const k of inks) {
                read++
                if (segEnters(l.p0, l.p1, grow(k.box, k.clear + LINE[l.cls]!), 1e-6)) expect.fail(`${b.chart.input.name} ${at}: the ${l.cls} line at x ${l.p0[0].toFixed(2)} (y ${l.p0[1].toFixed(1)}–${l.p1[1].toFixed(1)}) within ${k.clear} px of ${k.what}'s ink`)
              }
          }
        }
      }
    expect(probes).toBeGreaterThan(500)
    expect(read).toBeGreaterThan(0)
  }, 120_000)

  it('under Devanagari labels the Moon range’s label is two texts: the graha’s name in sa-Deva, `range` in the page’s English', () => {
    const b = built.unknown
    const hi = { ...b.inp, labels: { ...b.inp.labels, graha: (g: PlanetId | 'As') => (g === 'Mo' ? 'चन्द्र' : g), lang: 'sa-Deva' } }
    const s = stBase(hi, stGeom(BODY['1440'].w, BODY['1440'].h, b.win, b.inp.lonRef), measure)
    const name = s.text.find((t) => t.id === 'sf-Mo')!
    const word = s.text.find((t) => t.id === 'sf-Mo-r')!
    expect([name.text, name.lang]).toEqual(['चन्द्र', 'sa-Deva'])
    expect([word.text, word.lang]).toEqual(['range', undefined])
    expect(word.y).toBe(name.y)
    // a word space apart: `range` ends where the whole `चन्द्र range` would
    expect(word.box.x1).toBeCloseTo(name.box.x0 + measure('चन्द्र range', 10, 600), 6)
    expect(word.box.x0 - name.box.x1).toBeCloseTo(measure('चन्द्र range', 10, 600) - measure('चन्द्र', 10, 600) - measure('range', 10, 600), 6)
    audited(s)
  })
})

describe('review 4: the sign rules, the cut zones, what is left out, the keys’ words and the SHIFT', () => {
  /** The y of every sign boundary in the scene's lon frame, a turn above and below included. */
  const ruleYs = (s: Scene): number[] => {
    const lf = (s.frames.lon as { kind: 'lon'; f: Parameters<typeof lonY>[0] }).f
    return [-360, 0, 360].flatMap((off) => Array.from({ length: 12 }, (_, k) => lonY(lf, 30 * k + off)))
  }
  const onRule = (s: Scene, cls: readonly string[]): string[] => {
    const ys = ruleYs(s)
    return s.text.filter((t) => cls.includes(t.cls) && ys.some((y) => y > t.box.y0 - 2 && y < t.box.y1 + 2)).map((t) => t.id)
  }

  it('station letters, contact numerals and BAV chips take a slot 2 px clear of every sign boundary first (review 2: Guru’s and Śani’s D on the rules)', () => {
    // the reference chart's default window at 1440, where review 2 found Guru's `D` on the Ge/Ta rule and Śani's `D` on
    // the Pi/Ar rule with free slots off them: every direct station's letter stands clear of the rules
    const ref = scene(built.ref, BODY['1440']).s
    const ys = ruleYs(ref)
    const direct = ref.text.filter((t) => t.cls === 'st-stt' && t.text === 'D' && (t.data!.g === 'Ju' || t.data!.g === 'Sa'))
    expect(direct.length).toBeGreaterThan(0)
    for (const t of direct)
      expect(
        ys.filter((y) => y > t.box.y0 - 2 && y < t.box.y1 + 2),
        `${t.id} clear of the sign rules`,
      ).toEqual([])
    // the second chart about 2032 and the unknown-time chart: no letter, numeral or chip on a rule at 1440 and 1280 but
    // one, Śani's D of 2032-02-16 at 1280, whose one slot off the rules is not free under the spacing of review 1 of
    // wave 3 (IN-strands §4: two texts on one baseline stand 2 em apart)
    const known: Record<string, string[]> = { 'Delhi 2000 (sample) 446': ['stn-Sa-2463278.804916747'] }
    for (const b of [built.second2032, built.unknown])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const at = `${b.chart.input.name} ${size.w}`
        expect(onRule(scene(b, size).s, ['st-stt', 'st-ctt', 'st-chipt']), at).toEqual(known[at] ?? [])
      }
    // why: under its circle, the slot the letter took before that spacing, it stands right of Ketu's left-end label, the
    // two baselines within half a line (5.5 px) and the boxes nearer than 2 em (22 px)
    const s32 = scene(built.second2032, BODY['1280']).s
    const stn = marks(s32).find((m): m is Mark & { t: 'circle' } => m.t === 'circle' && m.cls.split(' ').includes('st-stn') && m.data?.t === 2463278.804916747)!
    const ke = s32.text.find((t) => t.id === 'sl-Ke-0')!
    const below = { x0: stn.cx - 3, x1: stn.cx + 3, y0: stn.cy + 5, y1: stn.cy + 5 + (ASCENT + DESCENT) * 10 }
    expect(Math.abs(below.y1 - DESCENT * 10 - (ke.box.y1 - DESCENT * 11))).toBeLessThan(5.5)
    expect(below.x0 - ke.box.x1).toBeLessThan(22)
    expect(below.x0 - ke.box.x1).toBeGreaterThan(6)
  })

  it('a zone the window’s edge cuts is drawn open on that side, with ‹ or › inside the cut end and the passage’s own dates in its title (review 2)', () => {
    let cuts = 0
    for (const b of [built.ref, built.second2032, built.partner])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { g, s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}`
        const cut = s.static.filter((m): m is Mark & { t: 'rect' } => m.t === 'rect' && m.cls.split(' ').includes('st-zn-cut'))
        const edges = s.static.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls === 'st-ze')
        for (const r of cut) {
          expect(r.stroked, `${at}: a cut zone's fill carries no stroke`).toBeFalsy()
          const lo = Number(r.data!.start) < b.win.start
          const hi = Number(r.data!.end) > b.win.end
          expect(lo || hi, `${at}: a cut zone runs past the window`).toBe(true)
          const vertical = (x: number): boolean => edges.some((l) => l.p0[0] === x && l.p1[0] === x && l.p0[1] === r.y && l.p1[1] === r.y + r.h)
          // a passage split about an overlap is drawn in stretches: its ends are its first stretch's left and its last's right
          const parts = cut.filter((q) => q.data!.start === r.data!.start)
          if (r.x === Math.min(...parts.map((q) => q.x))) expect(vertical(r.x), `${at}: the left side ${lo ? 'open' : 'closed'}`).toBe(!lo)
          if (r.x + r.w === Math.max(...parts.map((q) => q.x + q.w))) expect(vertical(r.x + r.w), `${at}: the right side ${hi ? 'open' : 'closed'}`).toBe(!hi)
          expect(
            edges
              .filter((l) => l.p0[1] === l.p1[1] && l.p0[0] === r.x && l.p1[0] === r.x + r.w)
              .map((l) => l.p0[1])
              .sort((a, c) => a - c),
            `${at}: the top and foot drawn`,
          ).toEqual([r.y, r.y + r.h])
          for (const [open, glyph] of [
            [lo, '‹'],
            [hi, '›'],
          ] as const) {
            const t = s.text.find((x) => x.text === glyph && x.box.x0 >= r.x && x.box.x1 <= r.x + r.w)
            if (!open) {
              expect(t, `${at}: no ${glyph} at a closed side`).toBeUndefined()
              continue
            }
            // where the span holds it 2 px clear of the zone's name
            if (!t) continue
            expect(t.title, `${at}: ${glyph}'s title`).toBe(r.title)
            expect(glyph === '‹' ? t.box.x0 - r.x : r.x + r.w - t.box.x1, `${at}: ${glyph} 2 px inside the cut end`).toBeCloseTo(2, 6)
            cuts++
          }
          expect(r.x + r.w <= g.w + 1e-6 && r.x >= 0).toBe(true)
        }
      }
    expect(cuts, 'a cut zone with its mark read').toBeGreaterThan(0)
  })

  it('what the drawing leaves out is named in words, one for each one counted, and the state over it keeps them (ruling C21)', () => {
    let named = 0
    for (const b of Object.values(built))
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        const c = s.counts
        const words4 = leftWords(s)
        expect(words4.length, `${b.chart.input.name} ${size.w}×${size.h}`).toBe((c.labelsLeft ?? 0) + (c.stationLetters ?? 0) + (c.chipsLeft ?? 0) + (c.contactsLeft ?? 0) + (c.staffLeft ?? 0) + (c.laneLeft ?? 0))
        // one item a mark: the list is read at `; `, so no item holds one (a contact group's are joined by `and`)
        for (const w of words4) {
          expect(w).toMatch(/^the (station letter|pass numeral|BAV chip) of |^the natal .+ staff label$|^the staff label of natal .+ and natal .+$|^the .+ strand label from |^the Śani lane’s words .+ undetermined$/)
          expect(w).not.toContain('; ')
        }
        const live = stState(s, { instant: NOW, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
        expect(leftWords(live)).toBe(words4)
        named += words4.length
      }
    expect(named, 'a state with something left out').toBeGreaterThan(0)
    // the spoken list closes on them; with nothing left out, and before the checks have run, no empty line
    const o = { strands: built.ref.strands, pending: [], contacts: null, zones: null, open: [], ref: 'candra' as const, unknown: false, k: 1, w: built.ref.win, words, keys: [], kakshya: null }
    const bare = spokenLines({ ...o, checks: [], left: [] })
    expect(bare.filter((l) => l.trim() === '')).toEqual([])
    const left = spokenLines({ ...o, checks: [], left: ['the station letter of Sa turns direct JD 1.00', 'the natal Mo staff label'] })
    expect(left.at(-1)).toBe(`${LEFT_LEAD}: the station letter of Sa turns direct JD 1.00; the natal Mo staff label.`)
  })

  it('the keys say what they change (IN-strands §6): the instant, the event, the window, the selection and the reference', () => {
    expect(instantSaid('2027-01-05')).toBe('Instant 2027-01-05')
    expect(instantSaid(null)).toBe('Instant now')
    const ev = windowEvents(built.ref.ledger, ['Sa', 'Ju'], built.ref.win)
    const station = ev.find((e) => e.kind === 'station')!
    const entry = ev.find((e) => e.kind === 'sign')!
    const w = { graha: (g: PlanetId | 'As') => g, sign: (n: number) => `sign ${n + 1}`, date: words.date }
    expect(eventSaid(station, w)).toBe(`${station.body} turns ${station.kind === 'station' ? station.station : ''} ${words.date(station.jdUt)}`)
    expect(eventSaid(entry, w)).toBe(`${entry.body} enters sign ${entry.kind === 'sign' ? entry.to + 1 : 0} ${words.date(entry.jdUt)}${entry.kind === 'sign' && entry.contrary ? ', moving back' : ''}`)
    // the words follow the ledger's `contrary`, not `motion` (review 1 of wave 3; U5 f2 #8): a node's entry in its own
    // mean (retrograde) motion says nothing, its rare direct entry `moving forward`; another graha's retrograde re-entry
    // `moving back`, its direct entry nothing. The ledger's own node entries over the reference window are all in the
    // mean motion
    const nodeEntries = built.ref.ledger.events.filter((e): e is TransitCrossing => e.kind === 'sign' && (e.body === 'Ra' || e.body === 'Ke'))
    expect(nodeEntries.length).toBeGreaterThan(0)
    for (const e of nodeEntries) {
      expect([e.motion, e.contrary]).toEqual(['retrograde', false])
      expect(eventSaid(e, w)).toBe(`${e.body} enters sign ${e.to + 1} ${words.date(e.jdUt)}`)
    }
    const at = { kind: 'sign', jdUt: 2461015, from: 3, to: 2 } as const
    for (const [e, said] of [
      [{ ...at, body: 'Ra', motion: 'direct', from: 2, to: 3, contrary: true }, ', moving forward'],
      [{ ...at, body: 'Ke', motion: 'retrograde', contrary: false }, ''],
      [{ ...at, body: 'Ju', motion: 'retrograde', contrary: true }, ', moving back'],
      [{ ...at, body: 'Sa', motion: 'direct', from: 2, to: 3, contrary: false }, ''],
    ] as const) {
      expect(eventSaid(e, w), `${e.body} ${e.motion}`).toBe(`${e.body} enters sign ${e.to + 1} ${words.date(e.jdUt)}${said}`)
      const node = e.body === 'Ra' || e.body === 'Ke'
      const strand = { body: e.body, node, series: built.ref.strands[0]!.series, exact: [], entries: [e], stations: [], retro: [], bav: null, start: null } as StrandData
      expect(spokenLines({ strands: [strand], pending: [], contacts: null, zones: null, open: [], ref: 'candra', unknown: false, k: 1.4, w: built.ref.win, words, checks: [], left: [], keys: [], kakshya: null })[1], `${e.body} ${e.motion}: the spoken list`).toBe(
        `${e.body}${node ? ' (no aṣṭakavarga)' : ''}: enters sign ${e.to + 1} ${words.date(e.jdUt)}${said}.`,
      )
    }
    expect(windowSaid({ start: 2461000.5, end: 2461000.5 + 24 * MONTH }, words)).toBe(`Window 24 months, ${words.date(2461000.5)} to ${words.date(2461000.5 + 24 * MONTH)}`)
    expect(selectionSaid('Sa', words)).toBe('Sa strand selected')
    expect(selectionSaid(null, words)).toBe('Selection cleared')
    expect(['candra', 'lagna', 'mesa'].map((r) => refSaid(r as 'candra' | 'lagna' | 'mesa', false, words.num))).toEqual(['Centred on the natal Moon', 'Centred on the natal Lagna', 'Centred on Meṣa 0 degrees'])
    // under an unknown time the reference is the Moon's day range, in the drawing's name's words (review 1 of the green-up)
    expect(refSaid('candra', true, words.num)).toBe('Centred on the natal Moon’s day range')
    expect(ariaLabel([], null, 'candra', true, built.unknown.win, words)).toContain(refSaid('candra', true, words.num).replace('Centred on ', 'against '))
  })
})

describe('review 1 of the green-up: the kakṣyā dots’ room and order, the pending series, the state lines, the dashes and the selection', () => {
  /** The scenes with the kakṣyā dots: the unknown-time chart (open dots) and the reference (filled), every size. */
  const withDots = (): { b: Built; size: { w: number; h: number }; s: Scene }[] => {
    const ref = { ...built.ref, inp: { ...built.ref.inp, dots: { focus: 'Sa' as const, dots: kakshyaDots(built.ref.chart, 'Sa') } } }
    return [built.unknown, ref].flatMap((b) => Object.values(BODY).map((size) => ({ b, size, s: scene(b, size).s })))
  }

  it('no kakṣyā dot’s ink comes within 1 px of a sign rule, a kakṣyā hairline, a staff line or a Moon range edge (IN-strands §4)', () => {
    let near = 0
    for (const { size, s } of withDots()) {
      const dots = s.static.filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && /^st-kd(-open)?$/.test(m.cls))
      const lines = s.static.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && /\b(st-sb|st-kx|st-sf)\b/.test(m.cls) && !m.cls.includes('st-gh'))
      expect(dots.length).toBeGreaterThan(0)
      for (const d of dots) {
        const ink = d.r + (d.stroked ? 0.5 : 0)
        for (const l of lines) {
          // a horizontal line's ink (its half width at the widest, the Moon's 1.5 px staff line) against the dot's
          const half = l.cls.includes('st-sf') ? 0.75 : 0.5
          const dx = Math.max(0, Math.min(l.p0[0], l.p1[0]) - d.cx, d.cx - Math.max(l.p0[0], l.p1[0]))
          const dy = Math.abs(l.p0[1] - d.cy)
          const gap = Math.hypot(dx, dy) - ink - half
          if (Math.abs(dy) < 3.75 * (s.frames.lon as { f: { k: number } }).f.k) near++
          expect(gap, `${size.w}×${size.h}: a ${d.cls} dot at y ${d.cy.toFixed(2)} and a ${l.cls} line at y ${l.p0[1].toFixed(2)}`).toBeGreaterThanOrEqual(1 - 1e-6)
        }
      }
    }
    // the rule held where it bites: lines within a kakṣyā of a dot
    expect(near).toBeGreaterThan(0)
  })

  it('the kakṣyā dots are drawn under the strands, after the furniture (a strand passing there keeps its ink)', () => {
    for (const { s } of withDots()) {
      const at = (f: (m: Mark) => boolean): number[] => s.static.flatMap((m, i) => (f(m) ? [i] : []))
      const dots = at((m) => m.t === 'circle' && /^st-kd(-open)?$/.test(m.cls))
      const strands = at((m) => m.t === 'path' && /\b(st-sd|st-nd|st-nc)\b/.test(m.cls))
      const furniture = at((m) => m.t === 'line' && /\b(st-sb|st-kx|st-sf)\b/.test(m.cls))
      expect(Math.max(...dots)).toBeLessThan(Math.min(...strands))
      expect(Math.min(...dots)).toBeGreaterThan(Math.max(...furniture))
    }
  })

  it('the spoken list says each pending series in R-R’s order, the ledger and the contacts included; the drawing says the ledger’s and the strands’', () => {
    const b = built.ref
    const names = pendingSeries({ ledger: true, strands: ['Sa', 'Ju'], contacts: true }, words)
    expect(names).toEqual(['ledger', 'Sa strand', 'Ju strand', 'contacts'])
    const lines = spokenLines({ strands: [], pending: names, contacts: null, zones: null, open: [], ref: 'candra', unknown: false, k: null, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
    expect(lines.slice(1)).toEqual(['ledger: computing.', 'Sa strand: computing.', 'Ju strand: computing.', 'contacts: computing.'])
    // the ledger landed, the contacts not yet: said after the strands' events
    const later = spokenLines({
      strands: b.strands,
      pending: pendingSeries({ ledger: false, strands: [], contacts: true }, words),
      contacts: null,
      zones: b.ledger.saturn,
      open: [],
      ref: 'candra',
      unknown: false,
      k: 1,
      w: b.win,
      words,
      checks: [],
      left: [],
      keys: [],
      kakshya: null,
    })
    expect(later[1]).toBe('contacts: computing.')
    // in the drawing: the lane says the ledger's, the plot's middle the strands' while none has landed; neither moves a text
    for (const size of Object.values(BODY)) {
      const g = stGeom(size.w, size.h, b.win, b.inp.lonRef)
      const s = stBase({ ...b.inp, strands: [], pending: ['Sa', 'Ju', 'Ra', 'Ke'], ledgerPending: true, zones: null, zonesOpen: [], contacts: null }, g, measure)
      const lt = s.text.find((t) => t.id === 'pend-ledger')
      const pt = s.text.find((t) => t.id === 'pend-strands')
      expect(lt?.text).toBe('ledger: computing')
      expect(lt?.region).toBe('lane')
      expect(pt?.text).toBe('strands: computing')
      // SCOPE C76: each names its series in `data-pending`, so its leaving is the landing, not movement
      expect([lt?.data?.pending, pt?.data?.pending]).toEqual(['ledger', 'strands'])
      audited(s)
      const landed = stBase({ ...b.inp, strands: [], pending: ['Sa', 'Ju', 'Ra', 'Ke'], ledgerPending: false, contacts: null }, g, measure)
      expect(landed.text.some((t) => t.id === 'pend-ledger')).toBe(false)
      // the scene with nothing pending (and nothing drawn) places every other text where the pending scene does
      const rest = (x: Scene): string[] => x.text.filter((t) => !t.id.startsWith('pend-') && t.region !== 'lane').map((t) => `${t.id} ${t.x.toFixed(2)} ${t.y.toFixed(2)}`)
      expect(rest(s)).toEqual(rest(stBase({ ...b.inp, strands: [], pending: [], ledgerPending: false, zones: null, zonesOpen: [], contacts: null }, g, measure)))
    }
  })

  it('the instant, now and preview lines keep no piece under 6 px beside a text (IN-strands §4)', () => {
    let broken = 0
    for (const b of [built.ref, built.refMoon, built.second2032, built.unknown])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        for (let f = 0.05; f < 1; f += 0.05) {
          const t = b.win.start + f * (b.win.end - b.win.start)
          const st = stState(s, { instant: t, now: t + 9, preview: t + 20, selected: null, date: words.date, nowWord: 'now' }, measure)
          for (const cls of ['st-inst', 'st-now', 'st-pv']) {
            const pieces = st.dynamic.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls === cls)
            if (pieces.length > 1) broken++
            if (pieces.length > 1) for (const p of pieces) expect(p.p1[1] - p.p0[1], `${size.w}: ${cls} at ${f.toFixed(2)}`).toBeGreaterThanOrEqual(6)
          }
        }
      }
    expect(broken).toBeGreaterThan(0)
  })

  it('a vakra run after a vakra run carries the dash pattern on from where the last one ended (no sliver of a dash at the cut)', () => {
    let carried = 0
    for (const b of [built.ref, built.second2032, built.unknown])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        for (const g of ['Sa', 'Ju'] as const) {
          const runs = s.static.filter((m): m is Mark & { t: 'path' } => m.t === 'path' && m.data?.g === g && m.cls.split(' ').includes('st-sd') && !m.cls.includes('st-gh'))
          for (let i = 1; i < runs.length; i++) {
            const a = runs[i - 1]!
            const c = runs[i]!
            const dp = (m: Mark): number => Number(/\bst-dp(\d)\b/.exec(m.cls)?.[1] ?? 0)
            if (!(a.data!.vakra === 1 && c.data!.vakra === 1)) {
              if (c.data!.vakra === 1) expect(dp(c), `${g}: a vakra run after a direct one starts its pattern`).toBe(0)
              continue
            }
            const last = a.pieces.at(-1)!
            const len = last.reduce((acc, p, j) => (j ? acc + Math.hypot(p[0] - last[j - 1]![0], p[1] - last[j - 1]![1]) : 0), 0)
            expect(dp(c), `${g} ${size.w}: the run after a vakra run of ${len.toFixed(2)} px at offset ${dp(a)}`).toBe(Math.round((dp(a) + len) % 7) % 7)
            carried++
          }
        }
      }
    // Guru's Karka re-entry after its retrograde station in the default window is such a cut
    expect(carried).toBeGreaterThan(0)
  })

  it('the selected strand is marked by more than its colour: each of its labels underlined, the underline moving with it in a SHIFT', () => {
    const b = built.ref
    const { s } = scene(b, BODY['1440'])
    const st = stState(s, { instant: NOW, now: NOW, preview: null, selected: 'Sa', date: words.date, nowWord: 'now' }, measure)
    const labels = s.text.filter((t) => t.data?.g === 'Sa' && t.cls.split(' ').includes('st-sl'))
    const under = st.dynamic.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls === 'st-sel-u')
    expect(labels.length).toBeGreaterThan(0)
    expect(under.map((u) => u.data!.for).sort()).toEqual(labels.map((t) => t.id).sort())
    for (const u of under) {
      const t = labels.find((x) => x.id === u.data!.for)!
      expect([u.p0[0], u.p1[0], u.p0[1]]).toEqual([t.box.x0, t.box.x1, t.box.y1 + 1])
    }
    audited(st)
    // in a SHIFT frame an underline stands only with its label's copy
    const f = shiftFrame(st, 40)
    for (const m of f.marks ?? []) if (m.t === 'line' && m.cls === 'st-sel-u') expect((f.texts ?? []).some((t) => t.id === m.data!.for && Math.abs(t.box.y1 + 1 - m.p0[1]) < 1e-6)).toBe(true)
    expect(stState(s, { instant: NOW, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure).dynamic.some((m) => m.cls === 'st-sel-u')).toBe(false)
  })

  it('no hover title names a request id or an engine code (C46, C31)', () => {
    for (const b of [built.ref, built.unknown, built.second2032])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        const titles = [...s.text.map((t) => t.title ?? ''), ...marks(s).map((m) => m.title ?? '')]
        expect(titles.filter((t) => /\(GO\d|\b[A-Z]+_[A-Z_]+\b|§/.test(t))).toEqual([])
      }
  })
})

describe('review 2 of the green-up: the window, the dots, the axis, the staff and the strand labels', () => {
  it('the window follows a change of the instant only: a pan that leaves the instant outside it lasts across a minute’s tick of now, a re-show and a remount (IN-strands §6)', () => {
    const w = defaultWindow(NOW)
    // a pan 400 days later: the instant (now) before the window's start
    const panned: Win = { start: w.start + 400, end: w.end + 400 }
    const now = { t: NOW, now: true }
    expect(NOW < panned.start).toBe(true)
    // a re-show or a remount sees the instant it saw: the window stands
    expect(followChange(panned, now, now)).toBe(panned)
    // a minute's tick of now with now outside the window: the window stands
    expect(followChange(panned, now, { t: NOW + 1 / 1440, now: true })).toBe(panned)
    // a tick that carries now out of the window it was in: the window follows (now a third in)
    const atEnd: Win = { start: NOW - 300, end: NOW + 0.5 / 1440 }
    expect(followChange(atEnd, now, { t: NOW + 1 / 1440, now: true })).toEqual(followInstant(atEnd, NOW + 1 / 1440))
    // an instant set (a click, a key, the date field) outside the window: the window follows
    expect(followChange(panned, now, { t: NOW + 3, now: false })).toEqual(followInstant(panned, NOW + 3))
    expect(followChange(panned, now, { t: NOW + 3, now: false }).start).toBeCloseTo(NOW + 3 - (w.end - w.start) / 3, 9)
    // one set inside it: the window stands
    expect(followChange(panned, now, { t: panned.start + 10, now: false })).toBe(panned)
    // the first sight of a tab's instant outside its window (a tab the strands never drew): the window follows
    expect(followChange(panned, null, now)).toEqual(followInstant(panned, NOW))
  })

  it('no two kakṣyā dots’ inks come within 1 px: alternate kakṣyās in two columns at x₀ + 3 and x₀ + 7.5 (IN-strands §4)', () => {
    const every = (state: (sign: number, k: number) => 'on' | 'open') => Array.from({ length: 96 }, (_, i) => ({ sign: Math.floor(i / 8), k: i % 8, state: state(Math.floor(i / 8), i % 8) }))
    const sets = { engine: kakshyaDots(built.unknown.chart, 'Sa'), 'every dot on': every(() => 'on'), 'every dot open': every(() => 'open'), mixed: every((sign, k) => ((sign + k) % 3 === 0 ? 'open' : 'on')) }
    let pairs = 0
    for (const [name, dots] of Object.entries(sets))
      for (const size of Object.values(BODY)) {
        const s = stBase({ ...built.unknown.inp, dots: { focus: 'Sa', dots } }, stGeom(size.w, size.h, built.unknown.win, built.unknown.inp.lonRef), measure)
        const drawn = s.static.filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && /^st-kd(-open)?$/.test(m.cls))
        expect(drawn.length, `${name} ${size.w}×${size.h}`).toBeGreaterThan(0)
        for (const d of drawn) expect(d.cx, `${name}: kakṣyā ${String(d.data!.k)}'s column`).toBeCloseTo(56 + (Number(d.data!.k) % 2 ? 7.5 : 3), 9)
        for (let i = 0; i < drawn.length; i++)
          for (let j = i + 1; j < drawn.length; j++) {
            const [a, b] = [drawn[i]!, drawn[j]!]
            const gap = Math.hypot(a.cx - b.cx, a.cy - b.cy) - (a.r + (a.stroked ? 0.5 : 0)) - (b.r + (b.stroked ? 0.5 : 0))
            if (gap < 3) pairs++
            expect(gap, `${name} ${size.w}×${size.h}: sign ${String(a.data!.sign)} k ${String(a.data!.k)} and sign ${String(b.data!.sign)} k ${String(b.data!.k)}`).toBeGreaterThanOrEqual(1 - 1e-6)
          }
      }
    // the rule held where it bites: neighbouring dots
    expect(pairs).toBeGreaterThan(0)
  })

  it('every January whose year fits before the plot’s end is labelled with its year at its tick, 500 (IN-strands §3)', () => {
    let read = 0
    for (const b of [built.ref, built.second2032, built.unknown])
      for (const size of Object.values(BODY))
        for (const ticks of [b.inp.ticks, b.inp.ticks.map((t, i) => ({ ...t, month: (i + 6) % 12, year: 2026 + Math.floor((i + 6) / 12) })), b.inp.ticks.map((t, i) => ({ ...t, month: (i + 2) % 12, year: 2026 + Math.floor((i + 2) / 12) }))]) {
          const g = stGeom(size.w, size.h, b.win, b.inp.lonRef)
          const s = stBase({ ...b.inp, ticks }, g, measure)
          for (const t of ticks.filter((x) => x.month === 0)) {
            const x = timeX(s.frames.time!.f as Parameters<typeof timeX>[0], t.t)
            if (x + 2 + measure(String(t.year), 10, 500) > size.w - 1) continue
            const label = s.text.find((u) => u.id === `ax-${t.year}-0`)
            expect(
              label?.text,
              `${b.chart.input.name} ${size.w}×${size.h}: January ${t.year} (axis ${s.text
                .filter((u) => u.region === 'axis')
                .map((u) => u.text)
                .join(' ')})`,
            ).toBe(String(t.year))
            expect(label!.cls).toBe('st-axy')
            expect(label!.weight).toBe(500)
            expect(label!.x).toBeCloseTo(x + 2, 9)
            read++
          }
        }
    expect(read).toBeGreaterThan(20)
  })

  it('day marks on windows of 100 days or less: one of the prototype’s sets, labels 4 px clear, the first before any month label naming its month (IN-strands §3)', () => {
    expect(built.ref.inp.days).toEqual([])
    expect(scene(built.ref, BODY['1440']).s.counts.dayMarks ?? 0).toBe(0)
    const sets = [[6, 11, 16, 21, 26], [8, 15, 22], [15]]
    for (const b of [built.partner, built.refMoon])
      for (const size of Object.values(BODY)) {
        const at = `${((b.win.end - b.win.start) / MONTH).toFixed(0)} months ${size.w}×${size.h}`
        const { s } = scene(b, size)
        const axis = s.text.filter((t) => t.region === 'axis').sort((p, q) => p.box.x0 - q.box.x0)
        const days = axis.filter((t) => t.id.startsWith('ax-d-'))
        expect(days.length, at).toBeGreaterThan(0)
        expect(s.counts.dayMarks, at).toBe(days.length)
        const nums = days.map((t) => Number(t.id.split('-').at(-1)))
        expect(
          sets.some((set) => nums.every((n) => set.includes(n))),
          `${at}: days ${nums.join(' ')} of one set`,
        ).toBe(true)
        // (a month label and the year after it a word space apart, one span)
        for (let i = 1; i < axis.length; i++) if (axis[i]!.id !== `${axis[i - 1]!.id}-y`) expect(boxGapOf(axis[i - 1]!.box, axis[i]!.box), `${at}: ${axis[i - 1]!.text} and ${axis[i]!.text}`).toBeGreaterThanOrEqual(4 - 1e-6)
        // the first day label before any month label names its month (`Mar 8`); the others are its numeral alone
        const firstMonth = axis.find((t) => /^ax-\d+-\d+$/.test(t.id))
        for (const [i, d] of days.entries()) {
          const [, , y, m, day] = d.id.split('-')
          const named = i === 0 && (!firstMonth || firstMonth.box.x0 > d.box.x0)
          expect(d.text, at).toBe(named ? `${MONTHS[Number(m)]} ${day}` : day)
          expect(d.title, at).toBe(words.date(b.inp.days.find((q) => q.year === Number(y) && q.month === Number(m) && q.day === Number(day))!.t))
        }
        // a 3 px tick at each day labelled
        const ticks = marks(s).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.p0[0] === m.p1[0] && Math.abs(m.p1[1] - m.p0[1] - 3) < 1e-9)
        for (const d of days)
          expect(
            ticks.some((t) => Math.abs(t.p0[0] + 2 - d.x) < 1e-9),
            `${at}: ${d.text}'s tick`,
          ).toBe(true)
      }
  })

  it('staff lines under 2.5 px apart are one: the reference’s line drawn, each other an end-tick to 2 px short of the group’s label, which names them all (IN-strands §4)', () => {
    for (const size of Object.values(BODY)) {
      const { s } = scene(built.ref, size)
      const at = `${size.w}×${size.h}`
      const lines = marks(s).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls.split(' ').includes('st-sf') && (m.data?.staff === 'Mo' || m.data?.staff === 'As'))
      const ticks = lines.filter((l) => l.cls.includes('st-sf-tick'))
      // the natal Candra (the reference's) drawn across in its pieces; the Lagna, 0.5 px from it, an end-tick
      expect(
        ticks.map((l) => String(l.data!.staff)),
        at,
      ).toEqual(['As'])
      expect(lines.filter((l) => l.data!.staff === 'Mo' && !l.cls.includes('st-sf-tick')).length, at).toBeGreaterThan(0)
      const label = s.text.filter((t) => t.cls.includes('st-sft') && t.data!.staff === 'Mo')
      expect(
        label.map((t) => t.text),
        `${at}: the group's label, the drawn line's name last`,
      ).toEqual(['As', 'Mo'])
      expect(label[0]!.title).toMatch(/^Natal As, Natal Mo: their staff lines are 0\.\d px apart, so the Mo line is drawn and the other is the short tick at the left$/)
      const tick = ticks[0]!
      expect(tick.p0[0]).toBe(56)
      // 2 px short of the label, or of its leader where it stands off the line
      const lead = paths(s, 'inst-leader').find((m) => m.data!.for === `sf-As`)
      expect(tick.p1[0], at).toBeCloseTo((lead ? lead.pieces[0]![0]![0] : label[0]!.box.x0) - 2, 9)
      expect(s.counts.staffLeft ?? 0, at).toBe(0)
    }
  })

  it('an end-tick is 10 px long (18 past the kakṣyā dots’ columns) whatever its group’s label’s x, 2 px short of where the label may first stand (review 1 of wave 3: under Meṣa the tick ran to `As Mo` 230 px in, a two-tone stripe)', () => {
    let far = 0
    let read = 0
    for (const ref of ['candra', 'lagna', 'mesa'] as const)
      for (const dots of [false, true])
        for (const size of Object.values(BODY))
          for (const b of [built.ref, built.refMoon, built.second2032, built.partner]) {
          const inp: StInput = { ...b.inp, ref, lonRef: refLon(b.chart, ref), gutter: gutterRows(b.chart, ref), dots: dots ? { focus: 'Sa', dots: kakshyaDots(b.chart, 'Sa') } : null }
          const s = stBase(inp, stGeom(size.w, size.h, b.win, inp.lonRef), measure)
          const at = `${b.chart.input.name} ${ref}${dots ? ' with the dots' : ''} ${size.w}×${size.h}`
          const ticks = marks(s).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls.split(' ').includes('st-sf-tick'))
          // a tick, broken about the kakṣyā dots as every furniture line is, runs from the plot's edge to its end
          const byStaff = new Map<string, (Mark & { t: 'line' })[]>()
          for (const t of ticks) {
            const key = `${String(t.data!.staff)} ${t.p0[1]}`
            byStaff.set(key, [...(byStaff.get(key) ?? []), t])
          }
          for (const [name, pieces] of byStaff) {
            expect([Math.min(...pieces.map((t) => t.p0[0])) >= 56, Math.max(...pieces.map((t) => t.p1[0]))], `${at}: the ${name} tick`).toEqual([true, 56 + (dots ? 18 : 10)])
            if (!dots) expect(pieces.map((t) => [t.p0[0], t.p1[0]]), `${at}: the ${name} tick whole`).toEqual([[56, 66]])
            const t = pieces.at(-1)!
            // every label and leader on the tick's line starts 2 px past its end at least
            const y = t.p0[1]
            const on = s.text.filter((x) => x.cls.split(' ').includes('st-sft') && x.box.y0 <= y && x.box.y1 >= y)
            // a leader from the group's outer line (its ink's half width and 0.5 px off it; the lines under 2.5 px apart)
            const leads = paths(s, 'inst-leader').filter((m) => String(m.data!.for).startsWith('sf-') && Math.abs(m.pieces[0]![0]![1] - y) < 2.5 + 1.25)
            const first = Math.min(...on.map((o) => o.box.x0), ...leads.map((m) => m.pieces[0]![0]![0]))
            expect(Number.isFinite(first), `${at}: the ${name} group's label on its line or its leader`).toBe(true)
            expect(first, at).toBeGreaterThanOrEqual(t.p1[0] + 2 - 1e-9)
            // where the label stands 20 px or more along, the tick that ran up to it was 30 px or longer
            if (first > t.p1[0] + 20) far++
            read++
          }
        }
    expect(read).toBeGreaterThan(0)
    // the defect it holds: a group's label standing along its line (the reference chart's three months about NOW, the
    // Moon's strand at the left end), its tick still 10 px
    expect(far, 'a group’s label along its line').toBeGreaterThan(0)
  })

  it('a node’s `no aṣṭakavarga`: `no` in the page’s English, the term in the label script, each its own text (IN-strands §4)', () => {
    let read = 0
    for (const hi of [false, true]) {
      const b = hi ? { ...built.ref, inp: { ...built.ref.inp, labels: { ...built.ref.inp.labels, avTerm: { text: 'अष्टकवर्ग', lang: 'sa-Deva' } } } } : built.ref
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        for (const no of s.text.filter((t) => /^sl-(Ra|Ke)-\d+-x$/.test(t.id))) {
          const term = s.text.find((t) => t.id === `${no.id}t`)!
          expect(no.text).toBe('no')
          expect(no.lang).toBeUndefined()
          expect(term.text).toBe(hi ? 'अष्टकवर्ग' : 'aṣṭakavarga')
          expect(term.lang).toBe(hi ? 'sa-Deva' : 'sa-Latn')
          expect(term.box.x0 - no.box.x1).toBeCloseTo(3, 9)
          read++
        }
      }
    }
    expect(read).toBeGreaterThan(0)
  })

  it('two grahas’ strand labels within a line of each other stand 2 em apart; each graha’s later stretches are named apart by their start (IN-strands §4)', () => {
    let near = 0
    for (const b of Object.values(built))
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}×${size.h}`
        const labels = s.text.filter((t) => /^sl-[A-Z][a-z]-\d+$/.test(t.id))
        for (let i = 0; i < labels.length; i++)
          for (let j = i + 1; j < labels.length; j++) {
            const [p, q] = [labels[i]!, labels[j]!]
            if (p.data!.g === q.data!.g || Math.abs(p.box.y1 - q.box.y1) >= 11) continue
            near++
            expect(Math.max(p.box.x0 - q.box.x1, q.box.x0 - p.box.x1), `${at}: ${p.id} and ${q.id}`).toBeGreaterThanOrEqual(22 - 1e-6)
          }
        const names = s.hit.filter((h) => h.key.startsWith('sl-')).map((h) => h.label)
        expect(new Set(names).size, `${at}: ${names.join(', ')}`).toBe(names.length)
        for (const n of names) expect(n).toMatch(/^\w+ strand( from JD \d+\.\d\d)?$/)
      }
    expect(near).toBeGreaterThan(0)
  })

  it('a broken furniture line keeps no piece under 12 px cut at both ends or running from a cut to the plot’s edge; year rules under the sign rules (IN-strands §4)', () => {
    let broken = 0
    for (const b of [built.ref, built.unknown, built.second2032])
      for (const size of Object.values(BODY)) {
        const { s } = scene(b, size)
        const at = `${b.chart.input.name} ${size.w}×${size.h}`
        const lines = marks(s).filter((m): m is Mark & { t: 'line' } => m.t === 'line' && /\b(st-sf|st-sb|st-kx|st-yr)\b/.test(m.cls) && !m.cls.includes('st-sf-tick'))
        const byLine = new Map<string, (Mark & { t: 'line' })[]>()
        for (const l of lines) {
          const k = l.p0[1] === l.p1[1] ? `h ${l.cls} ${l.p0[1].toFixed(3)}` : `v ${l.cls} ${l.p0[0].toFixed(3)}`
          byLine.set(k, [...(byLine.get(k) ?? []), l])
        }
        for (const [k, pcs] of byLine) {
          if (pcs.length < 2) continue
          broken++
          for (const l of pcs) expect(Math.hypot(l.p1[0] - l.p0[0], l.p1[1] - l.p0[1]), `${at} ${k}`).toBeGreaterThanOrEqual(12 - 1e-6)
        }
        const idx = (re: RegExp): number[] => s.static.flatMap((m, i) => (m.t === 'line' && re.test(m.cls) ? [i] : []))
        const yr = idx(/\bst-yr\b/)
        if (yr.length) expect(Math.max(...yr), `${at}: the year rules painted before the sign rules`).toBeLessThan(Math.min(...idx(/\bst-sb\b/)))
      }
    expect(broken).toBeGreaterThan(0)
  })
})

describe('wave 3: the kakṣyā key at x 0 (ruling C78)', () => {
  /** Whether a point stands inside a closed polygon (even-odd). */
  const inPoly = (pt: Pt, poly: readonly Pt[]): boolean => {
    let inside = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]!
      const [xj, yj] = poly[j]!
      if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
  /** Whether a mark's geometry (a stroke's half hairline included) enters a box. */
  const enters = (m: Mark, b: Box): boolean => {
    const ink = m.stroked ? 0.5 : 0
    const overlaps = (r: Box): boolean => Math.min(r.x1, b.x1) - Math.max(r.x0, b.x0) > -ink && Math.min(r.y1, b.y1) - Math.max(r.y0, b.y0) > -ink
    const pieces = (ps: readonly (readonly Pt[])[], closed: boolean): boolean =>
      ps.some((pc) => pc.some((p, i) => i > 0 && segEnters(pc[i - 1]!, p, b, -ink)) || (closed && pc.length > 2 && (segEnters(pc[pc.length - 1]!, pc[0]!, b, -ink) || inPoly([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], pc))))
    switch (m.t) {
      case 'line':
        return segEnters(m.p0, m.p1, b, -ink)
      case 'path':
        return pieces(m.pieces, m.closed)
      case 'sector':
        return pieces(m.outline, true)
      case 'circle':
        return Math.hypot(Math.max(b.x0 - m.cx, 0, m.cx - b.x1), Math.max(b.y0 - m.cy, 0, m.cy - b.y1)) < m.r + ink
      case 'rect':
        return overlaps({ x0: m.x, y0: m.y, x1: m.x + m.w, y1: m.y + m.h })
      case 'pin':
        return overlaps(m.stem) || overlaps(m.head)
    }
  }

  it('the key covers no label, ring or stroke: every built chart, each of the seven foci, Latin and Devanagari labels, every size the kit checks, base and state', () => {
    let seen = 0
    for (const b of [built.ref, built.refMoon, built.second2032, built.partner, built.unknown])
      for (const focus of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const)
        for (const hi of [false, true]) {
          const inp: StInput = { ...b.inp, dots: { focus, dots: kakshyaDots(b.chart, focus) }, labels: hi ? hiLabels(b.inp.labels) : b.inp.labels }
          for (const size of Object.values(BODY)) {
            const base = stBase(inp, stGeom(size.w, size.h, b.win, inp.lonRef), measure)
            // the state at the window's left end (the instant and the preview there, the selection on), where its lines
            // stand nearest the gutter
            const state = stState(base, { instant: b.win.start, now: NOW, preview: b.win.start, selected: 'Sa', date: words.date, nowWord: 'now' }, measure)
            for (const s of [base, state]) {
              const at = `${b.chart.input.name} ${focus} ${hi ? 'hi' : 'en'} ${size.w}×${size.h}`
              const key = s.text.find((t) => t.id === 'gk-kx')!
              expect([key.text, key.x, key.anchor], at).toEqual([inp.labels.graha(focus), 0, 'start'])
              const near = s.text.filter((t) => t !== key && boxGapOf(key.box, t.box) < TEXT_GAP_PX).map((t) => `“${t.text}” ${boxGapOf(key.box, t.box).toFixed(2)} px`)
              expect(near, `${at}: a label within ${TEXT_GAP_PX} px of the key`).toEqual([])
              const under = marks(s)
                .filter((m) => enters(m, key.box))
                .map((m) => `${m.t}.${m.cls}`)
              expect(under, `${at}: a mark in the key’s box`).toEqual([])
              seen++
            }
          }
        }
    expect(seen).toBe(5 * 7 * 2 * Object.values(BODY).length * 2)
    // the check bites: a hairline across the box, a ring whose ink reaches it; not a ring whose ink stops at its edge
    const kb = { x0: 0, y0: 0, x1: 10, y1: 10 }
    const ring = (cx: number, r: number): Mark => ({ t: 'circle', cx, cy: 5, r, cls: 'x', stroked: true })
    expect([enters({ t: 'line', p0: [-5, 5], p1: [15, 5], cls: 'x', stroked: true }, kb), enters(ring(12, 1.6), kb), enters(ring(12.5, 2), kb)]).toEqual([true, true, false])
  })
})

describe('review 1 of wave 3: two texts on one baseline (IN-strands §4)', () => {
  /** A text's label: a staff group's words one label, a strand label with its `no aṣṭakavarga` one, else the text. */
  const labelOf = (t: Scene['text'][number]): string => (t.cls.split(' ').includes('st-sft') ? `sft ${String(t.data!.staff)}` : t.id.replace(/^(sl-\w+-\d+)-xt?$/, '$1'))
  /** The pairs of texts of the plot, of two labels, on one baseline (within a line of the larger) nearer than 2 em of the larger; a BAV chip's digit aside (its knock-out frame parts it). */
  const beside = (s: Scene): string[] => {
    const ts = s.text.filter((t) => t.region === 'plot' && !t.id.startsWith('beyond-') && !t.id.startsWith('pend-') && t.cls !== 'st-chipt')
    const out: string[] = []
    ts.forEach((a, i) => {
      for (const b of ts.slice(i + 1)) {
        if (labelOf(a) === labelOf(b)) continue
        const em = Math.max(a.size, b.size)
        const gap = Math.max(a.box.x0 - b.box.x1, b.box.x0 - a.box.x1)
        if (Math.abs(a.y - b.y) < em && gap < 2 * em) out.push(`“${a.text}” (${a.id}) and “${b.text}” (${b.id}) ${gap.toFixed(1)} px apart, baselines ${Math.abs(a.y - b.y).toFixed(1)} px`)
      }
    })
    return out
  }

  it('two texts of two labels on one baseline stand 2 em of the larger apart, whatever their kinds: every built chart, Latin and Devanagari labels, every size the kit checks (`1 Ke`, `D Ju`, `गु मा 5` and `श व` stood 6 to 7 px apart)', () => {
    let texts = 0
    for (const b of [built.ref, built.refMoon, built.second2032, built.partner, built.unknown])
      for (const hi of [false, true])
        for (const size of Object.values(BODY)) {
          const inp: StInput = hi ? { ...b.inp, labels: hiLabels(b.inp.labels) } : b.inp
          const s = stBase(inp, stGeom(size.w, size.h, b.win, inp.lonRef), measure)
          expect(beside(s), `${b.chart.input.name} ${hi ? 'hi' : 'en'} ${size.w}×${size.h}`).toEqual([])
          texts += s.text.filter((t) => t.region === 'plot').length
        }
    expect(texts).toBeGreaterThan(0)
    // the check bites: a station letter set 6 px right of a strand label on its baseline, as review 1 found `D Ju`
    const s = scene(built.ref, BODY['1440']).s
    const sl = s.text.find((t) => t.cls.split(' ').includes('st-sl'))!
    const planted = { ...sl, id: 'stn-planted', text: 'D', size: 10, cls: 'st-stt', box: { ...sl.box, x0: sl.box.x1 + 6, x1: sl.box.x1 + 12 } }
    expect(beside({ ...s, text: [...s.text, planted] })).toEqual([`“${sl.text}” (${sl.id}) and “D” (stn-planted) 6.0 px apart, baselines 0.0 px`])
    // and a numeral 6 px over a label's baseline, 7 px to its left, as review 2 of wave 3 found `2` beside `Sa` (half a
    // line, the rule before, let it pass)
    const num = { ...sl, id: 'ct-planted', text: '2', size: 10, cls: 'st-ctn', y: sl.y - 6, box: { x0: sl.box.x0 - 13, x1: sl.box.x0 - 7, y0: sl.box.y0 - 6, y1: sl.box.y1 - 6 } }
    expect(Math.abs(num.y - sl.y)).toBeGreaterThanOrEqual(Math.max(sl.size, num.size) / 2)
    expect(beside({ ...s, text: [...s.text, num] })).toContain(`“${sl.text}” (${sl.id}) and “2” (ct-planted) 7.0 px apart, baselines 6.0 px`)
  })
})

describe('wave 3: the plot’s keyboard ring (IN-strands §6)', () => {
  /** A path's pieces (`M x yLx y…`, `Z` closing), as points. */
  const piecesOf = (d: string): Pt[][] =>
    d
      .split('M')
      .filter(Boolean)
      .map((pc) => {
        const pts = pc
          .replace('Z', '')
          .split('L')
          .map((xy) => xy.trim().split(' ').map(Number) as unknown as Pt)
        return pc.includes('Z') ? [...pts, pts[0]!] : pts
      })
  /** The ring's centreline, a point a pixel (as the kit's ring check samples it). */
  const sampled = (pieces: Pt[][]): Pt[] =>
    pieces.flatMap((pc) =>
      pc.slice(1).flatMap((q, i) => {
        const p = pc[i]!
        const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])))
        return Array.from({ length: n + 1 }, (_, k): Pt => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
      }),
    )
  /** A point's distance from a box (0 inside it). */
  const off = (p: Pt, b: Box): number => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1))
  const holds = (outer: Box, b: Box): boolean => b.x0 >= outer.x0 && b.x1 <= outer.x1 && b.y0 >= outer.y0 && b.y1 <= outer.y1
  const xy = (p: readonly number[]): string => `${p[0]!.toFixed(2)} ${p[1]!.toFixed(2)}`

  it('one closed rectangle, never broken: its top 5 px over the plot, its foot 2 px under (its 2 px stroke 0.5 px clear of the lane’s top edge, its line 3.8 px from the lane’s words; review 2 of wave 3: at 2.5 px the strokes met), its right side 1 px in, its left on the plot’s edge or 3 px past the gutter’s widest text; every text of the plot inside it, every other text’s box 3 px from its line, each date chip’s box 3 px in from it (review 2 of wave 3: at the right edge the chip ended on the line) (Latin and Devanagari labels, every size the kit checks, the date chips past the plot’s edge at HP 300 included)', () => {
    let past = 0
    let states = 0
    let clamped = 0
    let lane = 0
    const lefts = { en: new Set<number>(), hi: new Set<number>() }
    for (const b of [built.ref, built.refMoon, built.second2032, built.partner, built.unknown])
      for (const hi of [false, true]) {
        const inp: StInput = hi ? { ...b.inp, labels: hiLabels(b.inp.labels) } : b.inp
        for (const size of Object.values(BODY)) {
          const g = stGeom(size.w, size.h, b.win, inp.lonRef)
          const s = stBase(inp, g, measure)
          const mid = (b.win.start + b.win.end) / 2
          // the instant, now and a preview mid-window (their date chips past the plot's edges at HP 300); all three at
          // the window's left end, where the chips stand nearest the gutter, and at its right end, nearest the ring's right
          // side; none of them in the window
          for (const [instant, now, preview] of [
            [mid, NOW, mid + 40],
            [b.win.start, b.win.start + 1, b.win.start],
            [b.win.end, b.win.end - 1, b.win.end],
            [b.win.end + 10, b.win.end + 20, null],
          ] as const) {
            const st = stState(s, { instant, now, preview, selected: 'Sa', date: words.date, nowWord: 'now' }, measure)
            const at = `${b.chart.input.name} ${hi ? 'hi' : 'en'} ${size.w}×${size.h} instant ${instant.toFixed(1)}`
            const plot = st.hit.find((h) => h.key === 'plot')!
            const left = Math.max(56, ...st.text.filter((t) => t.region === 'gutter').map((t) => t.box.x1 + 3))
            lefts[hi ? 'hi' : 'en'].add(left)
            const ring = { x0: left, y0: plot.box.y0 - 5, x1: plot.box.x1 - 1, y1: plot.box.y1 + 2 }
            // the foot's 2 px stroke and the lane's 1 px top edge 0.5 px apart; the foot's line 3.8 px over the lane's words
            expect(g.laneY - 0.5 - (ring.y1 + 1), at).toBeCloseTo(0.5, 9)
            const laneWords = st.text.filter((t) => t.region === 'lane' && t.id !== 'lane-k')
            if (laneWords.length) {
              expect(Math.min(...laneWords.map((t) => t.box.y0)) - ring.y1, at).toBeGreaterThanOrEqual(3.8)
              lane++
            }
            // each date chip's box 3 px in from the ring's line
            for (const t of st.text.filter((x) => x.region === 'chips'))
              expect([t.chip!.x0 - ring.x0, ring.x1 - t.chip!.x1].map((d) => d >= 3 - 1e-9), `${at}: ${t.id} ${t.chip!.x0.toFixed(2)}–${t.chip!.x1.toFixed(2)} in ${ring.x0}–${ring.x1}`).toEqual([true, true])
            if (st.text.some((x) => x.region === 'chips' && Math.abs(ring.x1 - x.chip!.x1 - 3) < 1e-9)) clamped++
            // one piece, closed: `M` once, `Z` at its end, through the rectangle's four corners
            expect(plot.outline!.match(/M/g)!.length, at).toBe(1)
            expect(plot.outline, at).toMatch(/Z$/)
            expect(piecesOf(plot.outline!)[0]!.map(xy), at).toEqual(
              [
                [ring.x0, ring.y0],
                [ring.x1, ring.y0],
                [ring.x1, ring.y1],
                [ring.x0, ring.y1],
                [ring.x0, ring.y0],
              ].map(xy),
            )
            const line = sampled(piecesOf(plot.outline!))
            const bad = st.text.flatMap((t) => {
              if (t.region === 'plot' || t.region === 'chips')
                return holds(ring, t.box) && t.box.x0 >= left + 0.5 - 1e-9 ? [] : [`“${t.text}” (${t.id}) of the plot outside the ring, x0 ${t.box.x0.toFixed(2)}`]
              const d = Math.min(...line.map((p) => off(p, t.box)))
              return d >= 3 - 1e-9 ? [] : [`“${t.text}” (${t.id}) ${d.toFixed(2)} px from the ring`]
            })
            expect(bad, at).toEqual([])
            // the defect it holds: a date chip past the plot's edge, the ring about it
            if (st.text.some((t) => t.region === 'chips' && (t.chip!.y1 > plot.box.y1 || t.chip!.y0 < plot.box.y0))) past++
            states++
          }
        }
      }
    expect(states).toBe(5 * 2 * Object.values(BODY).length * 4)
    expect(past, 'a date chip past the plot’s edge').toBeGreaterThan(0)
    expect(clamped, 'a date chip held at the ring’s right side').toBeGreaterThan(0)
    expect(lane, 'the lane’s words under the foot').toBeGreaterThan(0)
    // the left side: on the plot's edge under Latin labels; under Devanagari 3 px past the SAV column where that stands
    // at 54.5 (the signs' wider words), else on the edge
    expect([...lefts.en]).toEqual([56])
    expect([...lefts.hi].sort()).toEqual([56, 57.5])
  })
})

describe('review 2 of wave 3: the fetched window, the vakra dates, the motion words and the chips’ numerals', () => {
  it('a first window’s pan-out window is one span more on each side, inside the ephemeris range; a pan of 1 px or of nearly a span asks it, a pan past it the visible window and one more each side, a zoom inside the held window the held one (IN-strands §5)', () => {
    const w0 = defaultWindow(NOW)
    const span = w0.end - w0.start
    const held = fetchFor(w0, null)
    expect(held).toEqual(w0)
    const out = panOutWindow(held, span)!
    expect(out).toEqual({ start: w0.start - span, end: w0.end + span })
    // the plot is W = w − 56 px wide: a pan of 1 px at 1280 and one of nearly a span
    const px = span / (BODY['1280'].w - 56)
    for (const d of [px, -px, 0.99 * span, -0.99 * span]) expect(fetchFor({ start: w0.start + d, end: w0.end + d }, held), `a pan of ${(d / px).toFixed(1)} px`).toEqual(out)
    expect(fetchFor({ start: w0.start + 1.5 * span, end: w0.end + 1.5 * span }, held)).toEqual({ start: w0.start + 0.5 * span, end: w0.end + 2.5 * span })
    const inner = { start: w0.start + 10, end: w0.end - 10 }
    expect(fetchFor(inner, held)).toBe(held)
    // only a first window has one (the window that window asks is three spans wide); held at the ephemeris's ends
    expect(panOutWindow(out, span)).toBeNull()
    expect(panOutWindow({ start: JD_UT_MIN + 10, end: JD_UT_MIN + 10 + span }, span)).toEqual({ start: JD_UT_MIN, end: JD_UT_MIN + 10 + 2 * span })
    expect(panOutWindow({ start: JD_UT_MAX - 10 - span, end: JD_UT_MAX - 10 }, span)).toEqual({ start: JD_UT_MAX - 10 - 2 * span, end: JD_UT_MAX })
  })

  it('the prefetch asks the first window and then its pan-out window, each the ledger, the series and the contacts: what the card asks after its first pan (IN-strands §5; review 2 of wave 3: every pan waited on the engine)', () => {
    const c = reqCtx({} as JyotishApi, charts.ref, 'tab-pan')
    const w0 = defaultWindow(NOW)
    const span = w0.end - w0.start
    const first = firstRequests(c, w0, NOW, NOW, {}, null).map((r) => r.key)
    expect(first.length).toBe(6)
    expect(first.slice(0, 3).map((k) => k.split('|')[1])).toEqual(['ledger', 'series', 'contacts'])
    expect(first.slice(0, 3).every((k) => k.endsWith(`|${w0.start}|${w0.end}`))).toBe(true)
    expect(first.slice(3).every((k) => k.endsWith(`|${w0.start - span}|${w0.end + span}`))).toBe(true)
    // the card after a pan of 1 px from that window asks the keys the prefetch asked second
    const px = span / (BODY['1440'].w - 56)
    const panned = { start: w0.start + px, end: w0.end + px }
    const card = firstRequests(c, panned, NOW, NOW, {}, fetchFor(w0, null))
      .slice(0, 3)
      .map((r) => r.key)
    expect(card).toEqual(first.slice(3))
    // once the card holds the pan-out window it is no first window: nothing more is asked ahead
    expect(firstRequests(c, panned, NOW, NOW, {}, fetchFor(panned, fetchFor(w0, null))).length).toBe(3)
  })

  it('the vakra words name the ledger’s stations, or its window’s ends with `or earlier` / `or later` where a retrograde span runs past them (IN-strands §6; review 2 of wave 3: the window’s ends were said as stations)', () => {
    const b = built.ref
    const label = ariaLabel(b.strands, null, 'candra', false, b.win, words)
    let said = 0
    for (const d of b.strands) {
      if (d.node) continue
      const stations = b.ledger.events.filter((e) => e.kind === 'station' && e.body === d.body).map((e) => e.jdUt)
      for (const r of d.retro) {
        expect(r.openStart ? r.start === b.ledger.start : stations.includes(r.start), `${d.body} from ${r.start}`).toBe(true)
        expect(r.openEnd ? r.end === b.ledger.end : stations.includes(r.end), `${d.body} to ${r.end}`).toBe(true)
        if (r.end <= b.win.start || r.start >= b.win.end) continue
        expect(label).toContain(`${d.body} retrograde ${words.date(r.start)}${r.openStart ? ' or earlier' : ''} to ${words.date(r.end)}${r.openEnd ? ' or later' : ''}`)
        said++
      }
      // a graha retrograde at the ledger's start is open there, its first station direct
      const init = b.ledger.initial.find((x) => x.body === d.body)!
      expect(d.retro[0]?.openStart ?? false, d.body).toBe(init.retrograde)
    }
    expect(said).toBeGreaterThan(0)
    // the default window about 2026-12-01: Śani's retrograde runs past its end, Guru's began before its start
    expect(label).toMatch(/Sa retrograde JD [\d.]+ to JD [\d.]+ or later(;|$)/)
    expect(label).toMatch(/Ju retrograde JD [\d.]+ or earlier to JD [\d.]+(;|$)/)
  })

  it('a contact’s motion words are against the mean direction: `, retrograde` for a planet’s vakra pass, `, moving forward` for Rāhu or Ketu moving direct, nothing in the mean direction (IN-strands §4; review 2 of wave 3: every node contact said retrograde)', () => {
    const c = built.ref.inp.contacts!.find((x) => x.body === 'Ra' || x.body === 'Ke')!
    expect(c).toBeDefined()
    const said = (body: PlanetId, motion: 'direct' | 'retrograde'): string => contactWords({ ...c, body, motion }, words)
    for (const body of ['Ra', 'Ke'] as const) {
      expect(said(body, 'retrograde')).toMatch(new RegExp(`^${body} .*, pass ${c.pass}$`))
      expect(said(body, 'direct')).toMatch(new RegExp(`^${body} .*, pass ${c.pass}, moving forward$`))
    }
    for (const body of ['Sa', 'Ju', 'Ma'] as const) {
      expect(said(body, 'direct')).toMatch(new RegExp(`^${body} .*, pass ${c.pass}$`))
      expect(said(body, 'retrograde')).toMatch(new RegExp(`^${body} .*, pass ${c.pass}, retrograde$`))
    }
    // the engine's node contacts in the built windows: none says retrograde
    const nodes = [built.ref, built.second2032, built.partner].flatMap((b) => b.inp.contacts!.filter((x) => x.body === 'Ra' || x.body === 'Ke'))
    expect(nodes.length).toBeGreaterThan(0)
    expect(nodes.filter((x) => /retrograde/.test(contactWords(x, words))).map((x) => contactWords(x, words))).toEqual([])
  })

  it('a BAV chip’s title gives the figure in the display’s numerals, as its text (IN-strands §4; review 2 of wave 3: `BAV 4` under a Devanagari `४`)', () => {
    const DEVA = '०१२३४५६७८९'
    const deva = (x: string): string => x.replace(/\d/g, (d) => DEVA[Number(d)]!)
    const inp: StInput = { ...built.ref.inp, labels: { ...built.ref.inp.labels, num: deva } }
    const s = stBase(inp, stGeom(BODY['1440'].w, BODY['1440'].h, built.ref.win, inp.lonRef), measure)
    const chips = s.text.filter((t) => t.cls === 'st-chipt')
    expect(chips.length).toBeGreaterThan(0)
    for (const c of chips) {
      const v = built.ref.chart.ashtakavarga.bav[c.data!.g as 'Sa'][c.data!.sign as number]!
      expect(c.text).toBe(deva(String(v)))
      expect(c.title).toMatch(new RegExp(`: BAV ${deva(String(v))} in sign \\d+$`))
    }
  })

  it('under Devanagari numerals the axis scale, the lane key’s and a staff group’s titles, the rule line and the note line’s key draw no Latin figure but the citation (INSTRUMENTS §1.10, SCOPE C23; detail-QA round 2: `1 px = 0.84°` beside `२०२६`)', () => {
    const DEVA = '०१२३४५६७८९'
    const deva = (x: string): string => x.replace(/\d/g, (d) => DEVA[Number(d)]!)
    // the axis scale on the axis's baseline, in the labels' numerals as the years beside it, measured as drawn
    for (const size of [BODY['1440'], BODY['1280']]) {
      const inp: StInput = { ...built.ref.inp, labels: { ...built.ref.inp.labels, num: deva } }
      const g = stGeom(size.w, size.h, built.ref.win, inp.lonRef)
      const s = stBase(inp, g, measure)
      const scale = s.text.find((t) => t.id === 'ax-scale')!
      expect(scale.text, `${size.w}`).toBe(deva(scaleText(1 / g.k)))
      expect(scale.text).not.toMatch(/[0-9]/)
      expect(scale.w).toBeCloseTo(measure(scale.text, scale.size, 400), 6)
      expect(s.text.some((t) => t.region === 'axis' && t.cls === 'st-axy' && /^[०-९]{4}$/.test(t.text))).toBe(true)
      // the titles the layout words itself (detail-QA round 3's e2e scan): the Śani lane key's phases, a staff group's
      // spacing (the natal Lagna's and Moon's lines under 2.5 px apart)
      expect(s.text.find((t) => t.id === 'lane-k')!.title, `${size.w}`).toMatch(/phases १ rising, २ peak, ३ setting/)
      const group = s.text.filter((t) => /px apart/.test(t.title ?? ''))
      expect(group.length, `${size.w}`).toBeGreaterThan(0)
      for (const t of group) expect(t.title, `${size.w}`).toMatch(/their staff lines are [०-९]\.[०-९] px apart/)
    }
    // the rule line's statement, its short form, the checks and the Unverified key, as the card draws them
    const b = built.ref
    const series = [...b.series.values()].flatMap((x) => x.series)
    const checks = strandChecks({ shown: b.strands.map((d) => d.body), strands: b.strands, series, ledger: b.ledger, w: b.win })
    const keys = unverifiedKeys(b.chart.settings, b.chart)
    const shown = ruleShown({ ref: 'candra', unknown: false, k: 1 / 0.84, checks, keys }, (x) => citedNumerals(x, 'devanagari'))
    expect(shown.what).toBe('Longitude ↑ · centred on natal Candra · १ px = ०.८४° · BAV width split at ४')
    expect(shown.whatShort).toBe('BAV split at ४')
    expect(shown.checks.map((c) => c.label)).toEqual(['Ke = Ra + १८०°', 'series within ०.०१°', 'stations = ledger'])
    expect(shown.checks.map((c) => c.text)).toEqual(['Ketu = Rāhu + १८० degrees: holds', 'series within ०.०१ degrees: holds', 'stations = ledger: holds'])
    expect(shown.keys.map((k) => k.words)).toEqual(['BAV split at ४'])
    expect(shown.keys[0]!.title).toMatch(/split the BAV at ४ of ८ bindus \(thin under ४, medium at ४, wide over ४\)/)
    for (const t of [shown.what, ...[shown.whatShort].flat(), ...shown.checks.flatMap((c) => [c.label, c.text]), ...shown.keys.flatMap((k) => [k.words, k.short, k.title])]) expect(t).not.toMatch(/[0-9]/)
    // a citation keeps its Latin figures (the shared helper), and under Latin numerals nothing changes
    expect(citedNumerals(`${shown.what} · ${RULE_SOURCE}`, 'devanagari')).toMatch(/ · Phaladīpikā 26 \(gocara\)$/)
    const latin = ruleShown({ ref: 'candra', unknown: false, k: 1 / 0.84, checks, keys }, (x) => citedNumerals(x, 'latin'))
    expect([latin.what, latin.whatShort, latin.checks, latin.keys]).toEqual([ruleWhat('candra', false, 1 / 0.84), ruleShort('candra', false), checks, keys])
    // under an unknown time each short form too
    const unk = ruleShown({ ref: 'candra', unknown: true, k: 1 / 0.84, checks, keys: [] }, (x) => citedNumerals(x, 'devanagari'))
    expect(unk.whatShort).toEqual(['Longitude ↑ · centred on natal Candra range · one strand width (BAV varies with the birth time)', 'one width: BAV varies'])
    expect(unk.what).toMatch(/ · १ px = ०.८४° · /)
  })
})

describe('the ledger’s budget (INSTRUMENTS-PORT §5.4)', () => {
  it('the shipped transitLedger over the default 36-month window, all nine grahas, within 150 ms', () => {
    const w = defaultWindow(NOW)
    const input = charts.ref.input
    transitLedger(input, settings, w.start, w.end)
    const times: number[] = []
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now()
      transitLedger(input, settings, w.start, w.end)
      times.push(performance.now() - t0)
    }
    const median = times.sort((a, b) => a - b)[2]!
    console.log(`S14 ledger: transitLedger 36 months, nine grahas: median ${median.toFixed(1)} ms of 5 (${times.map((t) => t.toFixed(1)).join(', ')})`)
    expect(median).toBeLessThanOrEqual(150)
  })
})

/** Draws what `useKept` gives for a request: the kept reply's words and the tag it was asked under, or `pending`. */
function KeptProbe({ j, k }: { j: Joint<[string]>; k: string }): React.JSX.Element {
  const kept = useKept(j, k, k)
  return createElement('i', null, kept ? `${kept.value} for ${kept.tag}` : 'pending')
}

describe('review 2 of the green-up: a kept reply stands in only for another request (IN-strands §5, R-R)', () => {
  it('a card shown again after the cache was emptied pends until its reply lands; a reply kept for another request still stands in', () => {
    const dom = installDom()
    try {
      const root = createRoot(dom.container as unknown as Element)
      const show = (mode: 'visible' | 'hidden', j: Joint<[string]>, k: string): string => {
        act(() => root.render(createElement(Activity, { mode, children: createElement(KeptProbe, { j, k }) })))
        return dom.container.textContent
      }
      const done = (v: string): Joint<[string]> => ({ status: 'done', values: [v] })
      const pending: Joint<[string]> = { status: 'pending', labels: ['ledger'] }
      expect(show('visible', pending, 'A')).toBe('pending')
      expect(show('visible', done('reply A'), 'A')).toBe('reply A for A')
      // another request (a strand turned on; the card draws a kept reply only for the bodies of its own fetched window,
      // and a pan out of that window asks the pan-out window the prefetch has asked, IN-strands §5): the last reply stands
      // in, under the tag it was asked with
      expect(show('visible', pending, 'B')).toBe('reply A for A')
      expect(show('visible', done('reply B'), 'B')).toBe('reply B for B')
      // the card hidden (another view) while the cache still holds the reply: a hidden card renders again
      expect(show('hidden', done('reply B'), 'B')).toBe('reply B for B')
      // the kit's cold start empties the cache while the card is hidden; shown again, the same request pends (it drew the
      // kept reply at once before, so the cold switch never timed the ledger or the strands)
      show('hidden', pending, 'B')
      expect(show('visible', pending, 'B')).toBe('pending')
      expect(show('visible', done('reply B again'), 'B')).toBe('reply B again for B')
      act(() => root.unmount())
    } finally {
      dom.uninstall()
    }
  })
})

describe('review 1 of wave 5', () => {
  it('the spoken list says where each strand stands at the window’s start and that sign’s BAV (C11: the width drawn is said), a node no BAV, an unknown time `BAV varies`', () => {
    for (const b of [built.ref, built.partner, built.unknown]) {
      const lines = spokenLines({ strands: b.strands, pending: [], contacts: null, zones: null, open: [], ref: 'candra', unknown: b.chart.unknownTime !== null, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })
      const at = chartAt(b.chart, b.win.start)
      for (const st of b.strands) {
        const sign = at.bodies[st.body].sign
        expect(st.start, `${b.chart.input.name} ${st.body}`).toEqual({ t: b.win.start, sign })
        const bav = st.node ? '' : b.chart.unknownTime ? ' (BAV varies with the birth time)' : ` (BAV ${b.chart.ashtakavarga.bav[st.body as 'Sa'][sign]})`
        expect(lines.find((l) => l.startsWith(`${st.body}${st.node ? ' (no aṣṭakavarga)' : ''}: `)), `${b.chart.input.name} ${st.body}`).toMatch(new RegExp(`^${st.body}( \\(no aṣṭakavarga\\))?: in sign ${sign + 1} at the window’s start${bav.replace(/[()]/g, '\\$&')}; `))
      }
    }
    // a ledger that starts after the window's start: the sign from the ledger's start, so said
    const b = built.ref
    expect(signAt(b.ledger, 'Sa', b.ledger.start - 30)).toEqual(signAt(b.ledger, 'Sa', b.ledger.start))
    const late = { ...b.strands[0]!, start: { t: b.win.start + 10, sign: b.strands[0]!.start!.sign } }
    expect(spokenLines({ strands: [late], pending: [], contacts: null, zones: null, open: [], ref: 'candra', unknown: false, k: 1.4, w: b.win, words, checks: [], left: [], keys: [], kakshya: null })[1]).toMatch(new RegExp(`^Sa: in sign \\d+ from ${words.date(b.win.start + 10)} \\(BAV \\d\\); `))
  })

  it('the drawing’s name says an entry into the Moon’s sign against the mean direction (`, moving back`), as the Ledger does; no name or announcement holds °′″', () => {
    const st = built.ref.strands.find((x) => x.body === 'Ju')!
    const moon = charts.ref.bodies.Mo.sign
    const e = { kind: 'sign', body: 'Ju', jdUt: built.ref.win.start + 40, from: (moon + 1) % 12, to: moon, motion: 'retrograde', contrary: true } as TransitCrossing
    expect(ariaLabel([{ ...st, entries: [e], retro: [] }], moon, 'candra', false, built.ref.win, words)).toContain(`Ju enters the natal Moon's sign ${words.date(e.jdUt)}, moving back`)
    expect(ariaLabel([{ ...st, entries: [{ ...e, motion: 'direct', contrary: false, from: (moon + 11) % 12 }], retro: [] }], moon, 'candra', false, built.ref.win, words)).toMatch(new RegExp(`enters the natal Moon's sign ${words.date(e.jdUt)}$`))
    for (const r of ['candra', 'lagna', 'mesa'] as const)
      for (const u of [false, true]) {
        expect(refSaid(r, u, words.num), `${r} ${u}`).not.toMatch(/[°′″]/)
        expect(ariaLabel(built.ref.strands, moon, r, u, built.ref.win, words), `${r} ${u}`).not.toMatch(/[°′″]/)
      }
  })

  it('the window in words: `1 month`, never `1 months`; a zoom at its limit says the limit, as the cap does, and changes nothing', () => {
    expect(windowSaid({ start: 2461000.5, end: 2461000.5 + MONTH }, words)).toBe(`Window 1 month, ${words.date(2461000.5)} to ${words.date(2461000.5 + MONTH)}`)
    expect([windowLimitSaid(120, true, words), windowLimitSaid(1, false, words)]).toEqual(['Window 120 months: the longest', 'Window 1 month: the shortest'])
    expect([zoomNext(120, true), zoomNext(1, false), zoomNext(36, true), zoomNext(36, false), zoomNext(1, true), zoomNext(120, false)]).toEqual([null, null, 60, 24, 3, 60])
  })

  it('the instant line breaks about every circle (a station, a contact ring), 1 px clear of its ink (review 1 of wave 5: the line through a station read as `⊖`)', () => {
    let read = 0
    for (const b of [built.ref, built.second2032])
      for (const size of [BODY['1440'], BODY['1280']]) {
        const { s } = scene(b, size)
        const circles = s.static.filter((m): m is Mark & { t: 'circle' } => m.t === 'circle' && /\b(st-stn|st-ct)\b/.test(m.cls))
        for (const c of circles) {
          const t = Number(c.data!.t)
          const live = stState(s, { instant: t, now: NOW, preview: null, selected: null, date: words.date, nowWord: 'now' }, measure)
          const line = live.dynamic.filter((m): m is Mark & { t: 'line' } => m.t === 'line' && m.cls === 'st-inst')
          expect(line.length, `${c.cls} at ${t}`).toBeGreaterThan(0)
          const x = line[0]!.p0[0]
          // only where the line passes the circle's ink (a contact's frame x is its own instant: the line through it)
          if (Math.abs(x - c.cx) > c.r + 0.5) continue
          const lo = c.cy - c.r - 0.5 - 1
          const hi = c.cy + c.r + 0.5 + 1
          for (const l of line) expect(Math.max(l.p0[1], l.p1[1]) <= lo + 1e-6 || Math.min(l.p0[1], l.p1[1]) >= hi - 1e-6, `${b.chart.input.name} ${size.w}: ${c.title} at y ${c.cy.toFixed(1)}`).toBe(true)
          read++
        }
      }
    expect(read).toBeGreaterThan(20)
  })

  it('a node’s ghost is its two hairlines, 2 px apart as in the main band (review 1 of wave 5: one line, a third form of the node)', () => {
    let pairs = 0
    for (const size of Object.values(BODY)) {
      const { g, s } = scene(built.ref, size)
      const ghosts = s.static.filter((m): m is Mark & { t: 'path' } => m.t === 'path' && m.cls.split(' ').includes('st-nd') && m.cls.split(' ').includes('st-gh'))
      expect(ghosts.length, `${size.w}×${size.h}`).toBeGreaterThan(0)
      for (const gh of ghosts)
        for (const pc of gh.pieces) {
          const x = (pc[0]![0] + pc[pc.length - 1]![0]) / 2
          const ys = ysAt(gh.pieces, x)
            .filter((y) => y > g.top + 1 && y < g.top + g.hp - 1)
            .sort((a, b) => a - b)
          if (ys.length < 2) continue
          for (let i = 0; i + 1 < ys.length; i += 2) expect(ys[i + 1]! - ys[i]!, `${size.w} ${gh.data?.g} at x ${x.toFixed(1)}`).toBeCloseTo(2, 6)
          pairs++
        }
    }
    expect(pairs).toBeGreaterThan(0)
  })

  it('the gocara rows’ birth-time words name each Moon sign change by its second (1987-08-24: Karka before 03:14:27, Siṃha after it); the worked example of IN-strands §9 by the engine', async () => {
    const input = { ...states.unknownTime!.input, dateTime: { ...states.unknownTime!.input.dateTime, day: 24 } }
    const c24 = computeChart(input, settings)
    const ms = c24.unknownTime!.moonSigns
    expect(ms.map((m) => m.value)).toEqual([3, 4])
    const clock = birthClock(c24, DEFAULT_DISPLAY_SETTINGS)
    expect(ms.map((_, i) => moonSignWhen(ms, i, clock))).toEqual(['born before 03:14:27', 'born after 03:14:27'])
    expect(moonSignWhen([...ms, { start: ms[1]!.end, end: ms[1]!.end + 0.1 }], 1, clock)).toMatch(/^born after 03:14:27 and before \d\d:\d\d:\d\d$/)
    // the worked example's spans, from known-time charts on either side of the change (02:00, the Moon in Karka; 12:00,
    // in Siṃha), each date on the chart's own clock (IST, UT + 5:30 all year), as the app prints it: from 2025-03-29
    // Aṣṭama's passage (to 2028-02-23) under Siṃha alone, under Karka it ends that day; Kaṇṭaka's from 2027-06-03
    // (2027-06-02 23:58 UT) under Karka alone; no Sāṛhe Sātī in 2025 … 2030 under either
    const day = (p: ReturnType<typeof utParts>): string => `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    const iso = (jd: number): string => day(utParts(jd + 5.5 / 24))
    const at = (hour: number, start = 2460676.5, end = 2462502.5): TransitLedger => {
      const c = computeChart({ ...input, timeKnown: true, dateTime: { ...input.dateTime, hour, minute: 0, second: 0 } }, settings)
      expect(c.bodies.Mo.sign, `${hour}:00`).toBe(hour < 3 ? 3 : 4)
      return transitLedger(c.input, c.settings, start, end, ['Sa'])
    }
    const [karka, simha] = [at(2), at(12)]
    const spans = (l: TransitLedger, z: 'ashtama' | 'kantaka' | 'sadeSati'): string[] => l.saturn[z].merged.map((m) => `${iso(m.start)} ${iso(m.end)}`)
    expect([spans(simha, 'ashtama'), spans(karka, 'ashtama')]).toEqual([['2025-03-29 2028-02-23'], ['2022-04-29 2025-03-29']])
    const kStart = karka.saturn.kantaka.merged.find((m) => iso(m.start) === '2027-06-03')
    expect(kStart, 'Kaṇṭaka from 2027-06-03 IST under Karka').toBeDefined()
    // the clock's hours, minutes and seconds at a JD (UT; IST with 5:30 added)
    const hms = (jd: number): string => new Date(Math.round((jd - 2440587.5) * 86400) * 1000).toISOString().slice(11, 19)
    expect(`${day(utParts(kStart!.start))} ${hms(kStart!.start).slice(0, 5)}`).toBe('2027-06-02 23:58')
    expect(spans(simha, 'kantaka').some((x) => x.startsWith('2027-06-0'))).toBe(false)
    expect([spans(karka, 'sadeSati'), spans(simha, 'sadeSati')]).toEqual([[], []])
    // Sāṛhe Sātī's stretches under both signs (Śani in Karka or Siṃha), 2002 … 2040: where the raw intervals of both
    // charts overlap, a stretch running on where the next begins (review 2 of wave 5: the paragraph said
    // 2005-05-27 … 2009-09-10 and 2034-07-13 … 2038-10-23); the 2009-09-10 end is 00:00:45 IST, by the second
    const [wk, ws] = [at(2, 2452275.5, 2466154.5), at(12, 2452275.5, 2466154.5)]
    const both: [number, number][] = []
    for (const a of wk.saturn.sadeSati.raw)
      for (const b of ws.saturn.sadeSati.raw) {
        const lo = Math.max(a.start, b.start)
        const hi = Math.min(a.end, b.end)
        if (hi <= lo) continue
        const last = both.at(-1)
        if (last && Math.abs(last[1] - lo) < 1e-9) last[1] = hi
        else both.push([lo, hi])
      }
    expect(both.map(([a, b]) => `${iso(a)} ${iso(b)}`)).toEqual(['2004-09-06 2005-01-13', '2005-05-26 2009-09-10', '2034-07-13 2038-10-22', '2039-04-05 2039-07-13'])
    expect(hms(both[1]![1] + 5.5 / 24)).toBe('00:00:45')
  }, 120_000)

  // review 1 of wave 5 #4 (IR-AV §14 item 16; ruling C9): the Transits view's kakṣyā cell is one prastāra cell,
  // `prastara.<body>.<lord>.<sign>`, and under an unknown time it carries the Varies mark by that cell's own key, never by
  // the lord's contributor key. AV6-CHN16 (Chennai 1980-03-16, time unknown) lists `prastara.Mo` (the Moon leaves Kumbha
  // that day) but not `prastara.Su.Mo.8`: Su←Mo gives houses 3, 6, 10 and 11, and Dhanu is the 11th from Kumbha and the
  // 10th from Mīna, a point all day
  it('the gocara table’s kakṣyā cell under an unknown time is marked by its own prastāra key: AV6-CHN16’s Sun in Dhanu in the Moon’s kakṣyā stands plain, each listed cell is marked with its words', async () => {
    type El = ReturnType<typeof createElement>
    type TableProps = { rows: GocharaViewRow[]; transit: ChartResult; natal: ChartResult; alts: GocharaAlt[] | null; nodes: ChartResult['settings']['transits']['gochara']['nodes'] }
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Transits' + '.tsx')) as { GocharaTable: (p: TableProps) => El; transitInput: (place: ChartInput['place'], jd: number) => ChartInput }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const natal = computeChart({ ...states.unknownTime!.input, name: 'Chennai 1980, time unknown', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, settings)
    const listed = new Set(natal.indeterminate ?? [])
    expect([listed.has('ashtakavarga.prastara.Mo'), listed.has('ashtakavarga.prastara.Su.Mo.8'), natal.ashtakavarga.prastara.Su.Mo[8]]).toEqual([true, false, 1])
    // 2027-01-08 12:00 UT: the Sun near 23° of Dhanu, in the Moon's kakṣyā (the seventh, 22°30′–26°15′)
    const transit = computeChart(view.transitInput(natal.input.place, Date.UTC(2027, 0, 8, 12) / 86_400_000 + 2440587.5), natal.settings)
    const rows = gocharaRows(natal, transit, DEFAULT_DISPLAY_SETTINGS)
    const su = rows.find((r) => r.body === 'Su')!
    expect([su.sign, su.kakshya.lord, su.kakshya.bindu]).toEqual([8, 'Mo', 1])
    const html = renderToStaticMarkup(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
        children: createElement(view.GocharaTable, { rows, transit, natal, alts: gocharaAlts(natal, transit), nodes: natal.settings.transits.gochara.nodes }),
      }),
    )
    // each row's kakṣyā cell, from its `Kakṣyā n of 8` title to the cell's end
    const cell = (body: string): string => {
      const tr = html.slice(html.indexOf(`<tr data-body="${body}"`))
      const row = tr.slice(0, tr.indexOf('</tr>'))
      const at = row.indexOf('title="Kakṣyā ')
      expect(at, body).toBeGreaterThan(0)
      return row.slice(at, row.indexOf('</td>', at))
    }
    const marked = rows.filter((r) => r.kakshya.bindu !== null && listed.has(`ashtakavarga.prastara.${r.body}.${r.kakshya.lord}.${r.sign}`))
    expect(marked.length).toBeGreaterThan(0)
    for (const r of rows) {
      const c = cell(r.body)
      const want = marked.includes(r)
      expect(c.includes('class="vy"'), `${r.body} in sign ${r.sign}, kakṣyā lord ${r.kakshya.lord}`).toBe(want)
      if (want) {
        expect(c).toContain(`title="Whether the kakṣyā lord gave ${pointName(r.body, 'en')} a point in ${signName(r.sign, 'iast')} changes within the birth day (the unknown birth time).`)
        expect(c).toContain(`<span class="visually-hidden sr-text">${VARIES_SR}</span>`)
      }
    }
    expect(cell('Su')).not.toContain('class="vy"')
  }, 60_000)

  // review 1 of the close-out wave (IN-strands §9): a Moon sign's condition is named on the chart's own birth clock (the
  // zone's clock, the birthplace's LMT or the fixed offset), the clock the birth time is entered on and the unknown-time
  // date is defined on (unknown-time UT-2), never on the place's IANA zone read alone. The two differ in an LMT era under
  // the default lmtPolicy, under timeMode `lmt` and at a fixed offset; StrandsCard's lane words (`moonSignWords`, its
  // `Words.moonSign`) and the gocara rows both read `birthClock`
  it('a Moon sign’s condition is on the chart’s own birth clock, in the lane’s words and the gocara rows’: an LMT-era date in zone mode, timeMode lmt, a fixed offset (IN-strands §9)', async () => {
    type El = ReturnType<typeof createElement>
    type TableProps = { rows: GocharaViewRow[]; transit: ChartResult; natal: ChartResult; alts: GocharaAlt[] | null; nodes: ChartResult['settings']['transits']['gochara']['nodes'] }
    const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Transits' + '.tsx')) as { GocharaTable: (p: TableProps) => El; transitInput: (place: ChartInput['place'], jd: number) => ChartInput }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const D = DEFAULT_DISPLAY_SETTINGS
    const base = states.unknownTime!.input
    const on24 = { ...base, dateTime: { ...base.dateTime, day: 24 } }
    // a JD UT read as UTC to the millisecond, `off` minutes east, its seconds truncated (display §9.6.0)
    const read = (jd: number, off: number): string => new Date(Math.floor((Math.round((jd - 2440587.5) * 86_400_000) + Math.round(off * 60_000)) / 1000) * 1000).toISOString().slice(11, 19)
    // λ 80.2785° E: the birthplace's LMT is 321.114 minutes east (5:21:06.84)
    const cases: [string, ChartInput, number[], number, string, string, string, [string, string]][] = [
      // Chennai's birthplace LMT before Asia/Kolkata's clock begins (offsetSource birthplaceLmt): Kanyā, then Tulā
      ['1850-03-01 in zone mode, the LMT era', { ...base, dateTime: { ...base.dateTime, year: 1850, month: 3, day: 1 } }, [5, 6], 321.114, 'LMT UTC+05:21:07', '20:48:14', '21:20:35', ['Kanyā', 'Tulā']],
      // Karka, then Siṃha
      ['1987-08-24 under timeMode lmt', { ...on24, timeMode: 'lmt' }, [3, 4], 321.114, 'LMT UTC+05:21:07', '03:05:34', '03:14:27', ['Karka', 'Siṃha']],
      ['1987-08-24 at a fixed +05:00', { ...on24, timeMode: 'fixedOffset', fixedOffsetMinutes: 300 }, [3, 4], 300, 'UTC+05:00', '02:44:27', '03:14:27', ['Karka', 'Siṃha']],
    ]
    for (const [name, input, signs, off, label, want, onIana, names] of cases) {
      const natal = computeChart(input, settings)
      const ms = natal.unknownTime!.moonSigns
      expect(ms.map((m) => m.value), name).toEqual(signs)
      expect(chartZone(natal.input, natal.time).label, name).toBe(label)
      expect(natal.time.offsetMinutes, name).toBeCloseTo(off, 9)
      const born = birthClock(natal, D)
      // the change read on the chart's offset by hand, and by the helper both surfaces use
      expect(read(ms[0]!.end, natal.time.offsetMinutes!), name).toBe(want)
      expect(ms.map((_, i) => moonSignWhen(ms, i, born)), name).toEqual([`born before ${want}`, `born after ${want}`])
      // the lane's words, as StrandsCard's titles, spoken list and Copy as text say each sign (`moonSignWords`, IAST under
      // Devanagari labels as in English sentences), never the IANA reading
      const say = moonSignWords(natal, D, 'iast')
      const lane = ms.map((_, i) => say(i))
      expect(lane, name).toEqual([`${names[0]} (born before ${want})`, `${names[1]} (born after ${want})`])
      expect(lane.some((x) => x.includes(onIana)), `${name}: the lane's words name ${onIana}`).toBe(false)
      // the place's IANA zone read alone gives another time: the test tells the clocks apart
      const iana: ZoneSpec = { kind: 'iana', zone: input.place.tz, label: input.place.tz }
      expect(fmtTime(ms[0]!.end, iana, D, true), name).toBe(onIana)
      expect(onIana).not.toBe(want)
      // in the LMT era the birth date begins at midnight on the chart's clock, not on the zone's (00:32:21 there)
      if (name.startsWith('1850')) expect([born(ms[0]!.start), fmtTime(ms[0]!.start, iana, D, true)]).toEqual(['00:00:00', '00:32:21'])
      // the gocara rows: each row's title names the house from the Moon with each sign's condition on the same clock
      const transit = computeChart(view.transitInput(natal.input.place, Date.UTC(2027, 0, 8, 12) / 86_400_000 + 2440587.5), natal.settings)
      const html = renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: D },
          children: createElement(view.GocharaTable, { rows: gocharaRows(natal, transit, D), transit, natal, alts: gocharaAlts(natal, transit), nodes: natal.settings.transits.gochara.nodes }),
        }),
      )
      expect(html.split(`(born before ${want})`).length - 1, `${name}: rows naming the change`).toBeGreaterThanOrEqual(9)
      expect(html.split(`(born after ${want})`).length - 1, name).toBeGreaterThanOrEqual(9)
      expect(html.includes(onIana), `${name}: the IANA reading ${onIana}`).toBe(false)
    }
  }, 60_000)
})

describe('review 2 of wave 5: the staff group’s colours, the Śani lane’s returns, the station letter Ketu’s words took, the numerals', () => {
  it('each name in a staff group’s label keeps its own point’s colour, whichever line the group draws: the Lagna’s `--lagna`, the Moon’s and a pin’s `--text-2` (IN-strands §4)', () => {
    const sheet = readFileSync(resolve('src/renderer/src/styles/views/transits.css'), 'utf8')
    expect(sheet).toMatch(/\.view-transits \.inst-svg \.st-sft-lagna \{\s*fill: var\(--lagna\);\s*\}/)
    // only the Lagna's word has a colour of its own; every other word takes `.st-sft`'s --text-2
    expect(sheet.match(/\.st-sft-\w+/g)).toEqual(['.st-sft-lagna'])
    let lagna = 0
    for (const b of [built.ref, built.second2032, built.unknown])
      for (const ref of ['candra', 'lagna'] as const)
        for (const [at, size] of Object.entries(BODY)) {
          const g = stGeom(size.w, size.h, b.win, refLon(b.chart, ref))
          const s = stBase({ ...b.inp, ref, lonRef: refLon(b.chart, ref), gutter: gutterRows(b.chart, ref) }, g, measure)
          const words = s.text.filter((t) => t.cls.split(' ').includes('st-sft'))
          expect(words.length, `${b.chart.input.name} ${ref} ${at}`).toBeGreaterThan(0)
          for (const t of words) {
            const id = /^sf-([A-Z][a-z])(?:-[nr])?$/.exec(t.id)?.[1]
            const kind = b.inp.staff.find((q) => q.id === id)?.kind
            expect(kind, t.id).toBeDefined()
            expect(t.cls.split(' ').filter((c) => c.startsWith('st-sft-')), `${b.chart.input.name} ${ref} ${at}: ${t.id} ${t.text}`).toEqual([`st-sft-${kind}`])
            if (kind === 'lagna') lagna++
          }
          // the reference chart's Lagna, 0.5 px from its Moon, is named in the Moon's group under either reference
          if (b === built.ref) {
            const group = words.filter((t) => t.data!.staff === words.find((x) => x.id === 'sf-As')!.data!.staff)
            expect(group.map((t) => [t.text, t.cls.split(' ').at(-1)]), `${ref} ${at}`).toEqual(expect.arrayContaining([['As', 'st-sft-lagna'], ['Mo', 'st-sft-moon']]))
          }
        }
    expect(lagna).toBeGreaterThan(0)
  })

  it('the Śani lane: a phase’s numeral never stands over a return; each return has its ticks, the phase Śani is back in at its start and the one he resumes at its end, and its own numeral where it fits (IN-strands §4; the polar chart’s 2027-10-20 … 2028-02-23)', () => {
    const iso = (jd: number): string => {
      const p = utParts(jd)
      return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    }
    const polar = computeChart(states.polar!.input, settings)
    const b = build(polar, { start: 2459580.5, end: 2459580.5 + 96 * MONTH }, ['Sa'])
    const raws = b.inp.zones!.sadeSati.raw
    const m = b.inp.zones!.sadeSati.merged.find((x) => x.phases.length === 3)!
    const set = m.phases.find((p) => p.phase === 3)!
    const rets = returnsIn(raws, set)
    expect(rets.map((r) => [iso(r.start), iso(r.end), r.raw.phase, r.raw.house])).toEqual([['2027-10-20', '2028-02-23', 2, 1]])
    const r = rets[0]!
    expect(returnWords(r, iso)).toBe('Sāṛhe Sātī phase 2, peak (1st from the Moon), back from 2027-10-20 to 2028-02-23')
    expect(resumeWords(set, m, b.inp.zones!, r.end, iso)).toBe('Sāṛhe Sātī phase 3, setting (2nd from the Moon), again from 2028-02-23')
    for (const [at, size] of Object.entries(BODY)) {
      const { s } = scene(b, size)
      const tf = (s.frames.time as { kind: 'time'; f: Parameters<typeof timeX>[0] }).f
      const [ra, rb] = [timeX(tf, r.start), timeX(tf, r.end)]
      const nums = s.text.filter((t) => t.cls.split(' ').includes('st-znt') && t.data?.phase !== undefined)
      // phase 3's numeral stands clear of the return
      const three = nums.find((t) => t.id === `zn-${m.start}-3`)
      expect(three, at).toBeDefined()
      expect(three!.box.x1 <= ra || three!.box.x0 >= rb, `${at}: phase 3's numeral at ${three!.box.x0.toFixed(1)}–${three!.box.x1.toFixed(1)}, the return ${ra.toFixed(1)}–${rb.toFixed(1)}`).toBe(true)
      // the return's own numeral, `2`, inside it, titled by it
      const own = nums.find((t) => t.id === `zn-${m.start}-3-r${r.start}`)
      expect([own?.text, own?.data?.phase, own?.title], at).toEqual(['2', 2, returnWords(r, words.date)])
      expect(own!.box.x0 >= ra && own!.box.x1 <= rb, at).toBe(true)
      // the ticks at its ends: the phase he is back in, the phase he resumes
      const ticks = s.static.filter((x): x is Mark & { t: 'line' } => x.t === 'line' && x.cls === 'st-ph')
      const tickAt = (t: number): (Mark & { t: 'line' }) | undefined => ticks.find((x) => Math.abs(x.p0[0] - timeX(tf, t)) < 1e-9)
      expect([tickAt(r.start)?.data?.phase, tickAt(r.start)?.title], at).toEqual([2, returnWords(r, words.date)])
      expect([tickAt(r.end)?.data?.phase, tickAt(r.end)?.title], at).toEqual([3, resumeWords(set, m, b.inp.zones!, r.end, words.date)])
      audited(s)
    }
  }, 120_000)

  it('every Sāṛhe Sātī numeral stands only where the raw intervals hold its phase, and every phase tick where its phase begins (transits §4.3: the raw intervals are authoritative)', () => {
    const polar = computeChart(states.polar!.input, settings)
    const cases: [string, Built][] = [
      ['polar 2022', build(polar, { start: 2459580.5, end: 2459580.5 + 96 * MONTH }, ['Sa'])],
      ['polar 2026', build(polar, defaultWindow(NOW), ['Sa'])],
      ['polar 2028', build(polar, { start: 2461771.5, end: 2461771.5 + 36 * MONTH }, ['Sa'])],
      ['reference 2002', build(charts.ref, { start: 2452275.5, end: 2452275.5 + 120 * MONTH }, ['Sa'])],
      ['second 1990', build(charts.second, { start: 2447892.5, end: 2447892.5 + 120 * MONTH }, ['Sa'])],
      ['second 2032', built.second2032],
    ]
    let read = 0
    let rets = 0
    for (const [name, b] of cases) {
      const raws = b.inp.zones!.sadeSati.raw
      for (const [at, size] of Object.entries(BODY)) {
        const { s } = scene(b, size)
        const tf = (s.frames.time as { kind: 'time'; f: Parameters<typeof timeXInv>[0] }).f
        for (const t of s.text.filter((x) => x.cls.split(' ').includes('st-znt') && x.data?.phase !== undefined)) {
          const phase = Number(t.data!.phase)
          if (t.id.includes('-r')) rets++
          // across the numeral's box, every quarter px: a raw interval of its phase
          for (let x = t.box.x0; x <= t.box.x1; x += 0.25) {
            const jd = timeXInv(tf, x)
            const held = raws.filter((q) => q.start <= jd && jd <= q.end)
            expect(
              held.map((q) => q.phase),
              `${name} ${at}: ${t.id} (${t.text}, phase ${phase}) at x ${x.toFixed(2)}`,
            ).toEqual([phase])
            read++
          }
        }
        // each tick where a raw interval of its phase begins and the one before it ends
        for (const k of s.static.filter((x): x is Mark & { t: 'line' } => x.t === 'line' && x.cls === 'st-ph')) {
          const f = k.frame!
          expect('v' in f, 'a phase tick is tagged with its instant').toBe(true)
          const jd = 'v' in f ? f.v : NaN
          const starts = raws.filter((q) => Math.abs(q.start - jd) < 1e-9)
          expect(
            starts.map((q) => q.phase),
            `${name} ${at}: the tick at ${jd}`,
          ).toEqual([Number(k.data!.phase)])
          expect(raws.some((q) => Math.abs(q.end - jd) < 1e-9 && q.phase !== starts[0]!.phase)).toBe(true)
        }
      }
    }
    expect(read).toBeGreaterThan(0)
    expect(rets).toBeGreaterThan(0)
  }, 240_000)

  it('at 1280 Guru’s `R` of 2026-12-13 (JD 2461387.52) on the instant line is placed: a strand label’s words never take the last slot a station letter or a BAV chip has (IN-strands §4; review 2 of wave 5: Ketu’s words took it, and the letter was left out)', () => {
    const b = build(charts.ref, defaultWindow(2461389.75), ['Sa', 'Ju', 'Ra', 'Ke'])
    const ju = b.strands.find((x) => x.body === 'Ju')!.stations.find((x) => Math.abs(x.jdUt - 2461387.52) < 0.01)!
    expect(ju.station).toBe('retrograde')
    for (const [at, size] of Object.entries(BODY)) {
      const { s } = scene(b, size)
      const letter = s.text.find((t) => t.id === `stn-Ju-${ju.jdUt}`)
      expect(letter?.text, at).toBe('R')
      expect(s.counts.stationLetters, at).toBe(0)
      // Ketu's words still stand
      expect(s.text.find((t) => t.id === 'sl-Ke-0-xt')?.text, at).toBe('aṣṭakavarga')
      expect(leftWords(s).some((w) => w.startsWith('the station letter')), at).toBe(false)
      audited(s)
    }
  }, 120_000)

  it('the reference said in the display’s numerals: `Centred on Meṣa ० degrees` under Devanagari numerals, in the announcement and the drawing’s name alike (IN-strands §6)', () => {
    const DEVA = '०१२३४५६७८९'
    const deva = (x: string): string => x.replace(/\d/g, (d) => DEVA[Number(d)]!)
    expect(refSaid('mesa', false, deva)).toBe('Centred on Meṣa ० degrees')
    expect(refSaid('mesa', true, deva)).toBe('Centred on Meṣa ० degrees')
    expect(refSaid('candra', false, deva)).toBe('Centred on the natal Moon')
    expect(ariaLabel([], null, 'mesa', false, built.ref.win, { ...words, num: deva })).toContain('against Meṣa ० degrees')
    expect(ariaLabel([], null, 'mesa', false, built.ref.win, words)).toContain('against Meṣa 0 degrees')
  })
})

describe('review 2 of the close-out wave: the wheel beside the strands', () => {
  // the Strands view's first paint on the reference chart (IN-strands §11): an in-browser profile of its cold mounts put
  // about 80 ms of each in the nakṣatra wheel's transit ring (`placeRing`), laid out afresh on every mount while the
  // natal ring came from its cache. The wheel now keeps the transit layout as it keeps the natal one
  it('the nakṣatra wheel lays a transit ring out once: mounted again with the same charts (a view switched, Traditional ⇄ Strands) it draws the same from the kept layout; a new transit chart is laid out afresh', async () => {
    type El = ReturnType<typeof createElement>
    const WHEEL_MODEL = '../../../src/renderer/src/model/wheel'
    const real = await vi.importActual<typeof import('../../../src/renderer/src/model/wheel')>(WHEEL_MODEL)
    let laid = 0
    vi.resetModules()
    vi.doMock(WHEEL_MODEL, () => ({
      ...real,
      placeRing: (...a: Parameters<typeof real.placeRing>) => {
        laid++
        return real.placeRing(...a)
      },
    }))
    vi.stubGlobal('window', { devicePixelRatio: 2 })
    try {
      const { NakshatraWheel } = (await import(/* @vite-ignore */ '../../../src/renderer/src/components/NakshatraWheel' + '.tsx')) as { NakshatraWheel: (p: { natal: ChartResult; transit: ChartResult | null; title: string }) => El }
      const { AppProvider } = (await import(/* @vite-ignore */ '../../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
      const view = (await import(/* @vite-ignore */ '../../../src/renderer/src/views/Transits' + '.tsx')) as { transitInput: (place: ChartInput['place'], jd: number) => ChartInput }
      const natal = charts.ref
      const at = (jd: number): ChartResult => computeChart(view.transitInput(natal.input.place, jd), natal.settings)
      const draw = (transit: ChartResult): string =>
        renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NakshatraWheel, { natal, transit, title: 'wheel' }) }))
      const first = draw(at(NOW))
      expect(laid).toBe(1)
      expect(first).toContain('transit Saturn in ')
      // the same transit, computed again as a view mounted again computes it: the kept layout, the same drawing
      expect(draw(at(NOW))).toBe(first)
      expect(laid).toBe(1)
      // another instant: laid out afresh
      const later = draw(at(NOW + 40))
      expect(laid).toBe(2)
      expect(later).not.toBe(first)
    } finally {
      vi.unstubAllGlobals()
      vi.doUnmock(WHEEL_MODEL)
      vi.resetModules()
    }
  }, 60_000)
})
