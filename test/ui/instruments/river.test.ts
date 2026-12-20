/**
 * The Bhāva River (T1-02; docs/spec/redesign/IN-river.md; INSTRUMENTS-PORT §6.10 unit tests). Every chart, link table,
 * period and transit span is the engine's own (computeChart, bhavaLinks, expandDasha, transitSignSpans,
 * gocaraAspectSpans, doubleTransitSpans on test/fixtures/instrument-states.json's reference input); the layout is the
 * river's own pure function at the drawing widths W = 904 and 744 (the time axis, as the page has it at 1440 and 1280) and the four zooms §6.10 names.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import { lordRelation } from '@shared/astro/houseFrom'
import { bhavaLinks, computeChart, dashaBoundaryEnvelope, doubleTransitSpans, expandDasha, expandDashaWindow, gocaraAspectSpans, initEphemeris, mergeCalcSettings, transitSignSpans } from '@engine/index'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { BhavaLinks, BhavaLinkX, CalcSettings, ChartInput, ChartResult, DashaBoundaryEnvelope, DashaPeriod, DashaSystem, DashaTree, PlanetId, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { JUPITER_HI_ALT, POINT_NAMES } from '@shared/constants'
import { houseFocusKind } from '../../../src/renderer/src/components/planetFacts'
import { polarNote } from '../../../src/renderer/src/instruments/sandhi/model'
import { auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { INSTANT_END, onInstantRefused, setInstant, tabBus, type TimeWindow } from '../../../src/renderer/src/instruments/kit/bus'
import { timeX, timeXInv } from '../../../src/renderer/src/instruments/kit/frames'
import { leftOutAt } from '../../../src/renderer/src/instruments/kit/leftOut'
import { pendingText } from '../../../src/renderer/src/instruments/kit/pending'
import { noonInstants, scanInstants, type NoonScan } from '../../../src/renderer/src/instruments/kit/format'
import type { Mark, Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { ruleLadder, tagSaid, type RuleRung, type TagsForm } from '../../../src/renderer/src/instruments/kit/rule'
import { KEYMAP } from '../../../src/renderer/src/shell/keymap'
import { citedNumerals, elapsedFraction, formatCountdown, formatLeft, formatPercent, toNumerals } from '@shared/format'
import { AXIS_BAND_H, axisBand, BODY_MAX_H, bodyKey, CARD_SW, CTL_H, CUT_CLEAR, fadeMarks, FOLD_H, FOLD_TEXT_W, FOLD_W, foldCue, frameOf, G, isLinkBody, KEY_FOOT, OPT_ROW_Y, OPT_RULE_Y, optRowKey, optTop, pendingBoxes, QUAL_CLS, qualRun, RAIL_DOT_R, RIVER_H, RIVER_MIN_W, riverBase, riverH, riverState, ROW_H, rowTitleAt, sameBodies, type CardData, type CardRow, type OptBlock, type RiverFmt, type RiverInput } from '../../../src/renderer/src/instruments/river/layout'
import {
  allThreeSpans,
  ashtottariOpen,
  boundaries,
  boundaryGo,
  boundaryMove,
  noteRungs,
  boundaryInstants,
  boundarySaid,
  boundaryStep,
  boundaryStepSay,
  clampWindow,
  isNarrowest,
  isWholeLife,
  openWhy,
  rowArrowMiss,
  rowNoPeriod,
  rowFocusTo,
  stackHint,
  stackMissSay,
  vimRowOf,
  ashtottariVariesWhy,
  atTime,
  bandDates,
  bandIntervals,
  bandMode,
  bandNeed,
  bandsInView,
  bandsOf,
  bandWindow,
  BOTH_PROVENANCE,
  BOTH_UNVERIFIED,
  bracketSpans,
  cardOpen,
  charaGrahas,
  charaSay,
  charaVaries,
  chunks,
  contiguityCheck,
  DASHA_MAX_DAYS,
  defaultWindow,
  drawnShifts,
  emptyLaneWords,
  expectedShift,
  fitWindow,
  followWindow,
  FORCED_UNKNOWN,
  forcedRef,
  gocaraCaption,
  gocaraLegend,
  holdsAds,
  holdsOrder,
  holdsView,
  holdsWords,
  inWindow,
  jumpWords,
  LABEL,
  lagnaOff,
  lagnaSeeded,
  laneLabel,
  laneSpans,
  leftOutNames,
  LEG,
  LEVELS,
  legendColumns,
  legendFit,
  legendLadder,
  lifeSpan,
  linkCell,
  linkFor,
  linkOf,
  linkOpen,
  linkSay,
  matterVargaOpen,
  matterVargaOpenWhat,
  matterVargaTitle,
  mdCheck,
  medianDays,
  MIN_SPAN_DAYS,
  NOTHING_OPEN,
  openSigns,
  OPT_NAME,
  OPT_SYSTEMS,
  OPT_WITHHELD_UNKNOWN,
  optLevels,
  optLink,
  optOffer,
  optOpen,
  ord,
  ownPiece,
  ownReach,
  pdFetchWindow,
  pdLevel,
  pdNeeded,
  periodLink,
  pointerRuns,
  polarSeeded,
  qualKeyTitle,
  qualReading,
  qualsAt,
  qualWords,
  RAIL_RE,
  railSay,
  relationOf,
  relationOpen,
  relationSay,
  relationWords,
  riverOpen,
  riverRef,
  rowBands,
  rowRung,
  RIVER_KEYS,
  RULE_SOURCE,
  RULE_WHAT,
  RULE_WHAT_SHORT,
  ruleChecks,
  ruleTags,
  ruleTagsIn,
  rateFigure,
  rateWords,
  sameWindow,
  savOpen,
  pieceSpread,
  pointerPiece,
  pointerWindow,
  seedSpread,
  shiftFigure,
  spanSaid,
  shiftWords,
  spreadFigure,
  spreadSay,
  stackAds,
  stackNear,
  stackStep,
  transitsEnd,
  transitWindow,
  treeLevels,
  widestShift,
  windowKids,
  withReading,
  xFocus,
  ZOOM_FACTOR,
  zoomAbout,
  zoomAnchor,
  zoomStepSay,
  type Band,
  type Link,
  type OPeriod,
  type RowBands,
  type RowRung,
  type RPeriod,
  type TransitSpan,
} from '../../../src/renderer/src/instruments/river/model'
import { cardLines, rowName, spokenLines, summaryLine, type SpokenInput } from '../../../src/renderer/src/instruments/river/spoken'
import { ashtottariApplicabilityNote, COUNT_NAMES, expandRequest, flattenTree, LANE_VY_LIFT, layoutLanes, periodId, riverBodyRoom, runningChain, seedShift, TREE_MIN, VIEW_FIT, type LanesInput } from '../../../src/renderer/src/model/dasha'
import { msToJd } from '../../../src/renderer/src/model/time'
import { candidateInput, dashaCandidateState, seedBalanceOpen, seedMoon, type DashaCandidateRow } from '../../../src/renderer/src/model/dashaCandidates'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { settingPointer } from '../../../src/renderer/src/model/gochara'
import { pointName, type LabelMode } from '../../../src/renderer/src/model/names'

const states = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
/** A fixed view instant: 2026-12-11 00:00 UT. */
const NOW = 2440587.5 + Date.UTC(2026, 11, 11) / 86400000
const X = 10
/** The time field's width on the page (the card's body less 164 px): 904 at 1440 and 744 at 1280 (the e2e reads them). */
const W1440 = 904
const W1280 = 744
const WIDTHS = [W1440, W1280] as const
const SEC = 1 / 86400

let chart: ChartResult
let links: BhavaLinks
let house: BhavaLinkX
let md: RPeriod[]
let ad: RPeriod[]
const kids = new Map<string, DashaPeriod[]>()

const zooms = (): Record<string, TimeWindow> => {
  const life = lifeSpan(md)
  const a = atTime(ad, NOW)!
  return {
    '120 y': life,
    MD: defaultWindow(md, NOW),
    AD: fitWindow(a.s, a.e, life),
    '1 month': { start: NOW - MIN_SPAN_DAYS / 2, end: NOW + MIN_SPAN_DAYS / 2 },
  }
}

/** The engine's PDs of an AD (the shipped `expandDasha`, as the treegrid asks for them). */
function pdsOf(a: RPeriod): DashaPeriod[] {
  let k = kids.get(a.id)
  if (!k) {
    k = expandDasha(expandRequest(chart, a.p))
    kids.set(a.id, k)
  }
  return k
}

const fmt = (W: number, win: TimeWindow): RiverFmt => ({
  key: (g) => g,
  ym: (jd) => {
    const d = new Date((jd - 2440587.5) * 86400000)
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  },
  startVaries: () => null,
  segTitle: (p) => `${p.key} ${p.lvl}`,
  signAbbr: (s) => `S${s}`,
  laneTitle: (q) => `${q.body} ${q.kind}`,
  graha: (g) => g,
  ticks: (t0, t1) => [{ jd: (3 * t0 + t1) / 4, label: 'q1' }, { jd: (t0 + 3 * t1) / 4, label: 'q3' }],
  birthdays: () => [],
  ageAt: () => null,
  balance: null,
  scale: `1 px = ${((win.end - win.start) / W).toFixed(1)} d`,
  num: (s) => s,
})

/** The 2A-4 layers off (no caution band, no opt-in row), for the spoken list's tests of the 2A-3 layers. */
const NO_LAYERS = { band: () => null, bandsPending: false, failed: new Set(), bandsNote: null, opt: [], card: [], leftOut: [] } satisfies Pick<SpokenInput, 'band' | 'bandsPending' | 'failed' | 'bandsNote' | 'opt' | 'card' | 'leftOut'>

const card: CardData = { title: '10 Karma', titleTitle: 'x', sign: 'Ar Meṣa', signIndex: 0, signTitle: 's', from: 'from Lagna', notes: [], rows: [], linkRows: [] }

interface Built {
  input: RiverInput
  scene: Scene
  rows: [RPeriod[], RPeriod[], RPeriod[] | null]
  rungs: [RowRung, RowRung, RowRung]
  lanes: { Ju: TransitSpan[]; Sa: TransitSpan[] }
  bracket: [number, number][]
  spans: [number, number][]
}

const built = new Map<string, Built>()
function build(W: number, zoom: string): Built {
  const k = `${W}|${zoom}`
  const hit = built.get(k)
  if (hit) return hit
  const win = zooms()[zoom]!
  const span = win.end - win.start
  const want = pdNeeded(inWindow(ad, win), win, W, undefined)
  const pd = want ? pdLevel(inWindow(ad, win), pdsOf, periodId) : null
  const rungs: [RowRung, RowRung, RowRung] = [rowRung((medianDays(md, win) * W) / span, undefined), rowRung((medianDays(ad, win) * W) / span, undefined), pd ? rowRung((medianDays(pd, win) * W) / span, undefined) : 'mid']
  const tw = transitWindow(win, chart.dashas.vimshottari.jdBirthUt, lifeSpan(md))!
  const req = { input: chart.input, settings: chart.settings, startJdUt: tw.start, endJdUt: tw.end }
  const go1 = transitSignSpans({ ...req, bodies: ['Ju', 'Sa'] })
  const lanes = {
    Ju: laneSpans(go1, gocaraAspectSpans({ ...req, body: 'Ju', targetSign: house.sign })),
    Sa: laneSpans(go1, gocaraAspectSpans({ ...req, body: 'Sa', targetSign: house.sign })),
  }
  const bracket = bracketSpans(doubleTransitSpans({ ...req, x: X, reference: 'lagna', variant: 'x' }))
  const spans = allThreeSpans(pdLevel(stackAds(ad, house, chart.dashas.vimshottari.jdBirthUt), pdsOf, periodId), house, chart.dashas.vimshottari.jdBirthUt)
  const near = stackNear(spans, win)
  const input: RiverInput = {
    w: W + G.x0,
    win,
    birth: chart.dashas.vimshottari.jdBirthUt,
    instant: NOW,
    instantLabel: 'now 2026-12-11',
    x: X,
    ref: 'lagna',
    rows: [md, ad, pd],
    rungs,
    linkOf: (g) => linkFor(house, g),
    xOpen: false,
    open: () => false,
    relation: (a) => {
      const r = relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign)
      return { ...r, open: false, title: `${a.key} in ${a.parent!.key}` }
    },
    stack: { spans, open: () => false, pointer: near ? { dir: near.dir, runs: pointerRuns(near.dir, near.sp ? fmt(W, win).ym(near.sp[0]) : null, null), title: 'p', varies: false } : null, title: () => 'all three' },
    lanes,
    bracket,
    transitsFrom: chart.dashas.vimshottari.jdBirthUt,
    transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
    caption: gocaraCaption(X, 'lagna'),
    card,
    fmt: fmt(W, win),
    bands: [null, null, null],
    opt: [],
  }
  const b: Built = { input, scene: riverBase(input, measure), rows: [md, ad, pd], rungs, lanes, bracket, spans }
  built.set(k, b)
  return b
}

type PathMark = Extract<Mark, { t: 'path' }>
const paths = (s: Scene, cls: string): PathMark[] => s.static.filter((m): m is PathMark => m.t === 'path' && m.cls.split(' ').includes(cls))
/**
 * A class's rects, with a fill row's path of that class read back as the rects it is made of (C43: a fill row's link
 * bodies are one path per class and data, each run a closed four-point piece).
 */
const rects = (s: Scene, cls: string): Extract<Mark, { t: 'rect' }>[] => [
  ...s.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls.split(' ').includes(cls)),
  ...paths(s, cls)
    .filter((m) => m.closed)
    .flatMap((m) =>
      m.pieces.map((pc) => {
        const xs = pc.map((q) => q[0])
        const ys = pc.map((q) => q[1])
        const x = Math.min(...xs)
        const y = Math.min(...ys)
        return { t: 'rect' as const, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, cls: m.cls, stroked: m.stroked, ...(m.data ? { data: m.data } : {}) }
      }),
    ),
]
/** A class's lines, with a fill row's open path of that class read back as its two-point pieces (C43), each with its instant. */
const lines = (s: Scene, cls: string): Extract<Mark, { t: 'line' }>[] => [
  ...s.static.filter((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && m.cls.split(' ').includes(cls)),
  ...paths(s, cls)
    .filter((m) => !m.closed)
    .flatMap((m) =>
      m.pieces.map((pc, i) => {
        const f = m.frame && 'path' in m.frame ? m.frame.path[i]?.[0] : undefined
        return { t: 'line' as const, p0: pc[0]!, p1: pc[pc.length - 1]!, cls: m.cls, stroked: m.stroked, ...(m.data ? { data: m.data } : {}), ...(f ? { frame: { name: m.frame!.name, v: f.v } } : {}) }
      }),
    ),
]
/** A coordinate as the SVG writes it (8 decimals, kit/scene `num`). */
const svgX = (x: number): number => Number(x.toFixed(8))
/** How far a ringed run's first dot stands from its start (C5, `qualRun`): past the ring, 1 px clear, a dot's radius on. */
const RING_LEAD = qualRun(0, 100).d0
/**
 * The dotted rails' runs at y (C5): each line's from its ring's left edge where its run carries one (the ring centred
 * QUAL_R + 0.5 in, its line starting `RING_LEAD` in), else a dot's radius before the line, to a dot's radius past it.
 */
const dottedRuns = (s: Scene, y: number): [number, number][] => {
  const rings = s.static.filter((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && m.cls.split(' ').includes('br-lq') && Math.abs(m.cy - y) < 1e-9)
  return lines(s, 'br-dot-r')
    .filter((l) => Math.abs(l.p0[1] - y) < 1e-9)
    .map((l) => [rings.some((c) => Math.abs(c.cx - c.r - 0.5 + RING_LEAD - l.p0[0]) < 1e-9) ? l.p0[0] - RING_LEAD : l.p0[0] - RAIL_DOT_R, l.p1[0] + RAIL_DOT_R])
}

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  chart = computeChart(states.reference!.input, mergeCalcSettings({}))
  links = bhavaLinks({ input: chart.input, settings: chart.settings, reference: 'lagna' })
  house = links.houses[X - 1]!
  ;[md, ad] = treeLevels(chart.dashas.vimshottari, periodId)
}, 60_000)

describe('Bhāva River: time (T-TIME) and counts (T-COUNT)', () => {
  it('maps every boundary, span end and tick back to its engine instant within 1 s at W 904 and 744, zooms 120 y, MD, AD and 1 month', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene, input } = build(W, z)
        const tf = frameOf(input.w, input.win)
        let n = 0
        for (const m of scene.static) {
          if (!m.frame || m.frame.name !== 'time' || !('v' in m.frame)) continue
          const x = m.t === 'rect' ? m.x : m.t === 'line' ? m.p0[0] : null
          if (x === null) continue
          expect(Math.abs(timeXInv(tf, svgX(x)) - m.frame.v) / SEC, `${W} ${z} ${m.cls}`).toBeLessThanOrEqual(1)
          n++
        }
        expect(n, `${W} ${z}`).toBeGreaterThan(0)
        const a = auditScene(scene)
        expect(a.timeErrMax, `${W} ${z}`).toBeLessThanOrEqual(1)
        expect(a.problems, `${W} ${z}`).toEqual([])
      }
  })

  it('draws one segment per engine period in the window on each row that is not on its midline', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene, rows, rungs, input } = build(W, z)
        for (let lvl = 0; lvl < 3; lvl++) {
          const segs = scene.static.filter((m) => m.t === 'rect' && (m.cls === 'inst-seg-a' || m.cls === 'inst-seg-b') && m.data?.lvl === lvl)
          const level = rows[lvl]
          const want = rungs[lvl] === 'mid' || !level ? 0 : inWindow(level, input.win).length
          expect(segs.length, `${W} ${z} level ${lvl}`).toBe(want)
          expect(scene.counts[`seg${['MD', 'AD', 'PD'][lvl]}`] ?? 0).toBe(want)
        }
      }
  })

  it('stays under 1,500 nodes at the 120-year zoom (T-PERF)', () => {
    for (const W of WIDTHS) {
      const { scene } = build(W, '120 y')
      expect(scene.static.length + scene.text.length + scene.hit.length).toBeLessThan(1500)
    }
  })
})

describe('Bhāva River: links (DA1)', () => {
  it('solids are DA1 rules, occupies or a node with the lord; tints aspects, with the lord or aspecting it; rails rulesDusthanaFromX', () => {
    for (const g of Object.keys(house.lords) as PlanetId[]) {
      const lk = house.lords[g]!
      const l = linkOf(lk)
      expect(l.tier === 'solid', g).toBe(lk.rules || lk.occupies || lk.nodeWithLord)
      expect(l.tier === 'tint', g).toBe(!(lk.rules || lk.occupies || lk.nodeWithLord) && (lk.aspects || lk.conjunctLx || lk.aspectsLx))
      expect(l.rail, g).toBe(lk.rulesDusthanaFromX)
    }
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene, input } = build(W, z)
        for (const seg of scene.static) {
          if (seg.t !== 'rect' || !(seg.cls === 'inst-seg-a' || seg.cls === 'inst-seg-b') || seg.data?.id === undefined) continue
          const g = seg.data!.key as PlanetId
          const lk = house.lords[g]
          const solid = !!lk && (lk.rules || lk.occupies || lk.nodeWithLord)
          const tint = !!lk && !solid && (lk.aspects || lk.conjunctLx || lk.aspectsLx)
          if (seg.data!.link === 'before') continue
          expect(seg.data!.link, `${z} ${g}`).toBe(solid ? 'solid' : tint ? 'tint' : 'none')
          // the body under the segment's middle (from birth) is drawn in its tier, where the segment is wide enough to carry one
          const tf = frameOf(input.w, input.win)
          const lo = Math.max(seg.x, tf.x0 + ((input.birth - input.win.start) / (input.win.end - input.win.start)) * tf.W)
          const hi = seg.x + seg.w
          if (hi - lo < 8) continue
          const mid = (lo + hi) / 2
          const y = seg.y + G.LB
          const under = (cls: string): boolean => rects(scene, cls).some((r) => r.y === y && r.x <= mid && mid <= r.x + r.w)
          expect(under('br-ls'), `${z} ${g} solid`).toBe(solid)
          expect(under('br-lt'), `${z} ${g} tint`).toBe(tint)
          // the rail: a plain bar, or (qualified, C5) a dotted line; the qualifier read from the `dusthana` reason
          const ry = y + G.PZ + G.RG
          const plain = rects(scene, 'br-lr').some((r) => r.y === ry && r.x <= mid && mid <= r.x + r.w)
          const dotted = dottedRuns(scene, ry + G.RH / 2).some(([a, b]) => a <= mid && mid <= b)
          const d = lk?.reasons.find((r) => r.kind === 'dusthana')
          const q = d?.kind === 'dusthana' ? d.qualifier : null
          expect(plain || dotted, `${z} ${g} rail`).toBe((lk?.rulesDusthanaFromX ?? null) !== null)
          if (lk?.rulesDusthanaFromX) expect(dotted, `${z} ${g} rail qualified ${q}`).toBe(q !== null)
        }
      }
  })

  it('writes the rail as `L<n> from X` and never as a bare ordinal (R-P)', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene } = build(W, z)
        for (const t of scene.text.filter((t) => t.cls.includes('br-rl'))) expect(t.text).toMatch(RAIL_RE)
      }
    for (const g of Object.keys(house.lords) as PlanetId[]) {
      const l = linkFor(house, g)
      if (l.rail) {
        expect(linkCell(l, X)).toMatch(/ · L(6|8|12) from 10$/)
        expect(linkSay(l, X)).toMatch(new RegExp(`also rules the (6th|8th|12th) from 10${l.qual ? `, ${qualWords(l.qual, l.occupies, l.rules).replace(/[()§.]/g, '\\$&')}` : ''}$`))
      }
    }
    // each rail a lord notation of its own (review 1 item 6: `L6/8/12` read `L6/८/१२` under Devanagari numerals, the
    // first figure an identifier and the others plain figures)
    expect(legendLadder(house, X).every(([, , r]) => r === 'L6/L8/L12 from 10')).toBe(true)
    expect(citedNumerals('L6/L8/L12 from 10', 'devanagari')).toBe(`L6/L8/L12 from ${toNumerals('10', 'devanagari')}`)
    expect(citedNumerals('L6/8/12 from 10', 'devanagari')).toBe(`L6/${toNumerals('8/12', 'devanagari')} from ${toNumerals('10', 'devanagari')}`)
  })

  it('the tree and the inspector read the river’s words for each period (T-EQ): before birth, none, or the link cell', () => {
    const birth = chart.dashas.vimshottari.jdBirthUt
    for (const p of [...md, ...ad]) {
      const l = periodLink(house, X, p.p, birth)!
      if (p.e <= birth) expect(l.text).toBe('before birth')
      else expect(l.text).toBe(linkCell(linkFor(house, p.key), X))
    }
    expect(periodLink(house, X, { ...md[0]!.p, system: 'yogini' }, birth)).toBeNull()
  })
})

describe('Bhāva River: the window (keys)', () => {
  it('zooms about the selected period, else the view instant, else the middle, the anchor keeping its place', () => {
    const w = { start: 2_454_765, end: 2_462_070 }
    const sel = { s: 2_461_300, e: 2_461_440 }
    expect(zoomAnchor(w, sel, 2_461_000)).toBe((sel.s + sel.e) / 2)
    // a selected period that only reaches into the window: its middle kept within the window
    expect(zoomAnchor(w, { s: 2_450_000, e: 2_454_800 }, 2_461_000)).toBe(w.start)
    expect(zoomAnchor(w, { s: 2_470_000, e: 2_470_100 }, 2_461_000)).toBe(2_461_000)
    expect(zoomAnchor(w, null, 2_470_000)).toBe((w.start + w.end) / 2)
    // the anchor keeps its fraction of the window; a selected period in view stays in view down to one month
    let v = w
    const at = zoomAnchor(v, sel, 0)
    for (let i = 0; i < 8; i++) {
      const n = zoomAbout(v, ZOOM_FACTOR, zoomAnchor(v, sel, 0))
      expect((at - n.start) / (n.end - n.start)).toBeCloseTo((at - v.start) / (v.end - v.start), 9)
      expect((n.end - n.start) * ZOOM_FACTOR).toBeCloseTo(v.end - v.start, 6)
      expect(n.start <= (sel.s + sel.e) / 2 && (sel.s + sel.e) / 2 <= n.end).toBe(true)
      v = n
    }
    // out and in again is the window it started from
    const back = zoomAbout(zoomAbout(w, ZOOM_FACTOR, at), 1 / ZOOM_FACTOR, at)
    expect(back.start).toBeCloseTo(w.start, 6)
    expect(back.end).toBeCloseTo(w.end, 6)
  })
})

describe('Bhāva River: A1 rungs and the midline', () => {
  it('keys a segment narrower than its key as fill only (its words the plot’s pointer title over it, C43), and puts a row whose median is under 2 px on its midline', () => {
    const { scene, rungs, input } = build(W1280, '120 y')
    // the PD row at 120 years is far below resolution: no request, a 1 px midline and its words
    expect(rungs[2]).toBe('mid')
    expect(input.rows[2]).toBeNull()
    const mids = lines(scene, 'inst-mid').filter((m) => m.p0[1] === G.rows[2] + 11)
    expect(mids.length).toBeGreaterThan(0)
    expect(scene.text.some((t) => t.cls === 'inst-mid-t' && /below resolution/.test(t.text))).toBe(true)
    // on a labelled row, a segment (after birth) carries its key exactly when the key fits in it; no segment draws a
    // `<title>` (the row's hit lies over it): the pointer over it reads its period's title (`rowTitleAt`, C43)
    let fillOnly = 0
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        for (const seg of b.scene.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && (m.cls === 'inst-seg-a' || m.cls === 'inst-seg-b') && m.data?.id !== undefined)) {
          expect(seg.title).toBeUndefined()
          const lvl = seg.data!.lvl as number
          const p = b.rows[lvl]!.find((q) => q.id === seg.data!.id)!
          const tf = frameOf(b.input.w, b.input.win)
          expect(rowTitleAt(b.input, `row-${lvl}`, timeXInv(tf, seg.x + seg.w / 2)), `${W} ${z} ${seg.data!.id}`).toBe(b.input.fmt.segTitle(p))
          if (b.rungs[lvl] !== 'label' || seg.data!.link === 'before') continue
          const xs = Math.max(seg.x, tf.x0 + ((b.input.birth - b.input.win.start) / (b.input.win.end - b.input.win.start)) * tf.W) + 3
          const room = seg.x + seg.w - xs - 2
          const labelled = b.scene.text.some((t) => t.id === `lab-${seg.data!.id}`)
          const fits = room >= measure(String(seg.data!.key), 10.5, 600)
          // a key kept off by the pin or the window edge is not a fill-only segment; a fitting key is drawn
          if (!fits) {
            expect(labelled, `${W} ${z} ${seg.data!.id}`).toBe(false)
            fillOnly++
          } else expect(labelled, `${W} ${z} ${seg.data!.id}`).toBe(true)
        }
      }
    expect(fillOnly).toBeGreaterThan(0)
  })

  it('the hysteresis keeps a rung between its enter and exit widths', () => {
    expect(rowRung(1.9, undefined)).toBe('mid')
    expect(rowRung(2.5, 'mid')).toBe('mid')
    expect(rowRung(3, 'mid')).toBe('fill')
    expect(rowRung(2, 'fill')).toBe('fill')
    expect(rowRung(23, 'label')).toBe('label')
    expect(rowRung(23, 'fill')).toBe('fill')
    // idempotent under its own result (BhavaRiver keeps the rungs during render)
    for (const px of [0.5, 1.99, 2, 2.9, 3, 21.9, 22, 23.9, 24, 80]) for (const p of [undefined, 'mid', 'fill', 'label'] as const) expect(rowRung(px, rowRung(px, p))).toBe(rowRung(px, p))
  })

  it('the now pin passes beneath the knock-out chip of every label it crosses (the chip drawn after the pin; DESIGN §4.7 rule 3)', () => {
    let chips = 0
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene } = build(W, z)
        const pinAt = scene.static.findIndex((m) => m.t === 'pin')
        for (const t of scene.text) {
          if (!t.chip) continue
          const k = t.chip
          const at = scene.static.findIndex((m) => m.t === 'rect' && m.cls.split(' ').includes('inst-ko') && m.x === k.x0 && m.y === k.y0 && m.w === k.x1 - k.x0 && m.h === k.y1 - k.y0)
          expect(pinAt, `${W} ${z} ${t.id}: a chip with no pin`).toBeGreaterThanOrEqual(0)
          expect(at, `${W} ${z} ${t.id}: its chip drawn after the pin`).toBeGreaterThan(pinAt)
          chips++
        }
      }
    expect(chips).toBeGreaterThan(0)
  })
})

describe('Bhāva River: the relation strip (DA4) and all three', () => {
  it('reads n/m from DA4 lordRelation for every AD, ▾ for the 6th, 8th or 12th, ▵ for a kendra, trikoṇa or the 11th', () => {
    for (const a of ad) {
      const r = relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign)
      const d = lordRelation(chart.bodies[a.parent!.key].sign, chart.bodies[a.key].sign)
      expect([r.n, r.m]).toEqual([d.bFromA, d.aFromB])
      if (a.key === a.parent!.key) expect(r.glyph).toBeNull()
      else expect(r.glyph).toBe([6, 8, 12].includes(d.bFromA) ? 'down' : [1, 4, 5, 7, 9, 10, 11].includes(d.bFromA) ? 'up' : null)
    }
    const { scene } = build(W1440, 'MD')
    for (const m of scene.static.filter((m) => m.cls === 'br-rel-f' || m.cls === 'br-rel-o')) {
      const a = ad.find((p) => p.id === m.data!.id)!
      const d = lordRelation(chart.bodies[a.parent!.key].sign, chart.bodies[a.key].sign)
      expect([m.data!.n, m.data!.m]).toEqual([d.bFromA, d.aFromB])
    }
  })

  it('a relation glyph the now pin crosses stands on its own chip over the pin’s stem (S18 item 12)', () => {
    // the view instant at an AD start that carries a glyph: the pin's stem runs through the ▾ or ▵
    const b = build(W1440, 'MD')
    const glyphs = b.scene.static.filter((m) => m.cls === 'br-rel-f' || m.cls === 'br-rel-o')
    const at = ad.find((p) => glyphs.some((m) => m.data!.id === p.id))!
    const scene = riverBase({ ...b.input, instant: at.s }, measure)
    const order = scene.static.map((m) => m.cls)
    const g = scene.static.findIndex((m) => (m.cls === 'br-rel-f' || m.cls === 'br-rel-o') && m.data!.id === at.id)
    const pin = scene.static.findIndex((m) => m.t === 'pin')
    const chip = order.indexOf('inst-ko br-rel-ko')
    expect(scene.counts.relChips).toBe(1)
    expect(pin).toBeGreaterThanOrEqual(0)
    // the chip after the pin, the glyph after its chip: drawn over the stem, never under it
    expect(chip).toBeGreaterThan(pin)
    expect(g).toBeGreaterThan(chip)
    // every other glyph as it was, before the pin
    for (const [k, m] of scene.static.entries()) if ((m.cls === 'br-rel-f' || m.cls === 'br-rel-o') && k !== g) expect(k).toBeLessThan(pin)
    // with the pin elsewhere no chip
    expect(riverBase({ ...b.input, instant: b.input.win.end + 1 }, measure).counts.relChips ?? 0).toBe(0)
  })

  it('a rail’s qualifier ring the now pin crosses stands on its own chip over the pin’s stem, as a relation glyph does (S18 port-C review 1 item 23)', () => {
    // every ring of every zoom at both widths, the pin moved onto it (the reviewer's crop: a disputed ring at the PD
    // that starts under now, half under the stem)
    let tried = 0
    for (const W of WIDTHS)
      for (const z of ['MD', 'AD', '1 month']) {
        const b = build(W, z)
        const circles = (s: Scene): Extract<Mark, { t: 'circle' }>[] => s.static.filter((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && m.cls.split(' ').includes('br-lq') && !m.cls.split(' ').includes(CARD_SW))
        for (const r0 of circles(b.scene)) {
          tried++
          const scene = riverBase({ ...b.input, instant: timeXInv(frameOf(b.input.w, b.input.win), r0.cx) }, measure)
          const at = `${W} ${z} ${r0.cx.toFixed(1)}`
          const pin = scene.static.findIndex((m) => m.t === 'pin')
          const k = scene.static.findIndex((m) => m.t === 'circle' && m.cls === r0.cls && Math.abs(m.cx - r0.cx) < 1e-6 && Math.abs(m.cy - r0.cy) < 1e-9)
          const chip = scene.static.findIndex((m) => m.t === 'rect' && m.cls === 'inst-ko br-lq-ko' && m.x < r0.cx && m.x + m.w > r0.cx && m.y < r0.cy && m.y + m.h > r0.cy)
          expect(pin, at).toBeGreaterThanOrEqual(0)
          expect(scene.counts.qualChips ?? 0, at).toBeGreaterThanOrEqual(1)
          // the chip after the pin and wider than the ring with its stroke, the ring after its chip: over the stem
          expect(chip, at).toBeGreaterThan(pin)
          expect(k, at).toBeGreaterThan(chip)
          const ch = scene.static[chip] as Extract<Mark, { t: 'rect' }>
          expect(ch.x, at).toBeLessThanOrEqual(r0.cx - r0.r - 0.5)
          expect(ch.x + ch.w, at).toBeGreaterThanOrEqual(r0.cx + r0.r + 0.5)
          // the ring keeps its words
          expect((scene.static[k] as Extract<Mark, { t: 'circle' }>).title, at).toBe(r0.title)
        }
        // with the pin off the window no ring chip
        expect(riverBase({ ...b.input, instant: b.input.win.end + 1 }, measure).counts.qualChips, `${W} ${z}`).toBeUndefined()
      }
    expect(tried).toBeGreaterThan(0)
  })

  it('the all-three row marks exactly the spans where the MD, AD and PD lords all rule or occupy X, after birth', () => {
    const birth = chart.dashas.vimshottari.jdBirthUt
    const solid = (g: PlanetId): boolean => linkFor(house, g).tier === 'solid'
    const want: [number, number][] = []
    for (const a of ad) {
      if (!solid(a.parent!.key) || !solid(a.key)) continue
      for (const p of pdsOf(a)) {
        if (p.endJdUt <= birth || !solid(p.key as PlanetId)) continue
        const s = Math.max(p.startJdUt, birth)
        const l = want[want.length - 1]
        if (l && Math.abs(l[1] - s) < 1e-9) l[1] = p.endJdUt
        else want.push([s, p.endJdUt])
      }
    }
    want.sort((a, b) => a[0] - b[0])
    const { spans, scene, input } = build(W1440, '120 y')
    expect(spans).toEqual(want)
    const drawn = rects(scene, 'br-stk').filter((r) => r.h === 3)
    expect(drawn.length).toBe(spans.filter(([s, e]) => e > input.win.start && s < input.win.end).length)
  })

  it('the pointer reads `next YYYY-MM ±N d ›` / `‹ last YYYY-MM`, the spread only while the time is not exact, `−N d / +M d` where its sides differ (C44), else `none in this life`', () => {
    expect(pointerRuns(1, '2044-10', [58, 58])).toEqual(['next 2044-10', ' ±58\u00a0d', ' ›'])
    expect(pointerRuns(-1, '2001-03', null)).toEqual(['‹ last 2001-03', '', ''])
    expect(pointerRuns(-1, '2001-03', [7, 7])).toEqual(['‹ last 2001-03', ' ±7\u00a0d', ''])
    expect(pointerRuns(1, '2044-10', [3, 4])).toEqual(['next 2044-10', ' −3\u00a0d / +4\u00a0d', ' ›'])
    expect(pointerRuns(0, null, [12, 12])).toEqual(['none in this life', '', ''])
    // the sides at the shown precision: whole days rounded up, so a piece whose sides round alike reads ±
    expect(pieceSpread([-2.2, 2.9])).toEqual([3, 3])
    expect(spreadFigure(pieceSpread([-2.2, 3.1]))).toBe('−3\u00a0d / +4\u00a0d')
    expect(pieceSpread([0, 0])).toEqual([0, 0])
    expect(spreadSay([3, 3])).toBe('up to 3\u00a0d either way')
    expect(spreadSay([3, 4])).toBe('up to 3\u00a0d earlier or 4\u00a0d later')
    expect(stackNear([], { start: 0, end: 1 })).toEqual({ dir: 0, sp: null })
  })

  it('C44 (engine-derived): the pointer reads DA2’s own piece of the boundary its span starts at, from one depth-3 call over that instant, the piece a wide call gives that boundary', () => {
    const { spans } = build(W1440, '120 y')
    const uSec = chart.sensitivity!.uncertaintySec
    const birth = chart.dashas.vimshottari.jdBirthUt
    const ask = (a: number, b: number): DashaBoundaryEnvelope => dashaBoundaryEnvelope({ input: chart.input, settings: chart.settings, system: 'vimshottari', uncertaintySec: uSec, depth: 3, startJdUt: a, endJdUt: b })
    const starts = spans.map(([s0]) => s0).filter((s0) => s0 > birth)
    expect(starts.length).toBeGreaterThan(0)
    for (const s0 of starts) {
      const w = pointerWindow(s0)
      const pc = pointerPiece(ask(w.start, w.end), s0)
      expect(pc, `${s0}`).not.toBeNull()
      expect(pc![0]).toBeLessThanOrEqual(0)
      expect(pc![1]).toBeGreaterThanOrEqual(0)
      const wide = ask(s0 - 30, s0 + 30).boundaries.filter((q) => Math.abs(q.jdUt - s0) < 1 / 86400)
      expect(wide.length).toBeGreaterThan(0)
      for (const b of wide) expect(ownPiece(b), `${s0} level ${b.level}`).toEqual(pc)
      const sp = pieceSpread(pc!)
      expect(pointerRuns(1, '2044-10', sp)[1]).toBe(` ${spreadFigure(sp)}`)
    }
    // no boundary within the second: none (a span that starts at birth has none; the river asks nothing there)
    expect(pointerPiece(ask(birth + 1, birth + 1 + 2 / 86400), birth + 1 + 1 / 86400)).toBeNull()
  })

  it('A / ⇧A step from the span holding the selected PD while the window shows it, else from the middle, wrapping', () => {
    const spans: [number, number][] = [
      [100, 104],
      [110, 112],
      [130, 133],
      [300, 302],
    ]
    expect(stackStep([], { start: 0, end: 1 }, 1)).toBeNull()
    // from the middle (no selection, or one in no span)
    expect(stackStep(spans, { start: 90, end: 150 }, 1)).toEqual([130, 133])
    expect(stackStep(spans, { start: 90, end: 150 }, -1)).toEqual([110, 112])
    expect(stackStep(spans, { start: 90, end: 150 }, 1, 125)).toEqual([130, 133])
    expect(stackStep(spans, { start: 290, end: 310 }, 1)).toEqual([100, 104])
    expect(stackStep(spans, { start: 0, end: 60 }, -1)).toEqual([300, 302])
    // A reached [100, 104], its first PD selected, and the window fits the span's AD. From the middle alone ⇧A gave
    // the same span again (AD [99, 108], middle 103.5) and A skipped [110, 112] (AD [99, 125], middle 112); from the
    // span ⇧A goes back past it (wrapping) and A takes the next one
    const short = { start: 99, end: 108 }
    const long = { start: 99, end: 125 }
    expect(stackStep(spans, short, -1)).toEqual([100, 104])
    expect(stackStep(spans, short, -1, 100)).toEqual([300, 302])
    expect(stackStep(spans, long, 1)).toEqual([130, 133])
    expect(stackStep(spans, long, 1, 100)).toEqual([110, 112])
    expect(stackStep(spans, long, 1, 102.5)).toEqual([110, 112])
    expect(stackStep(spans, long, -1, 110)).toEqual([100, 104])
    // a span off the window does not hold the anchor: the middle does
    expect(stackStep(spans, { start: 200, end: 400 }, -1, 100)).toEqual([130, 133])
  })
})

describe('Bhāva River: gocara (GO1–GO3)', () => {
  it('draws each transit bar from its GO1/GO2 span start within 1 s and each double-transit bracket from GO3', () => {
    for (const W of WIDTHS)
      for (const z of ['120 y', 'MD', 'AD']) {
        const { scene, input, lanes, bracket } = build(W, z)
        const tf = frameOf(input.w, input.win)
        for (const g of ['Ju', 'Sa'] as const) {
          const bars = scene.static.filter((m) => (m.cls.startsWith('br-trs') || m.cls.startsWith('br-tro')) && m.data?.lane === g && m.t === 'rect')
          const inView = lanes[g].filter((q) => q.end > input.win.start && q.start < input.win.end)
          expect(bars.length, `${W} ${z} ${g}`).toBe(inView.length)
          for (const b of bars) if (b.t === 'rect' && b.frame && 'v' in b.frame) expect(Math.abs(timeXInv(tf, svgX(b.x)) - b.frame.v) / SEC).toBeLessThanOrEqual(1)
        }
        const brs = lines(scene, 'br-dt').filter((m) => m.p0[1] === m.p1[1] && m.data?.s !== undefined)
        expect(brs.length, `${W} ${z} brackets`).toBe(bracket.filter(([s, e]) => e > input.win.start && s < input.win.end).length)
      }
  })

  it('never asks the engine for more than its 120-year gocara window, from birth; the lanes past it are hatched', () => {
    const birth = chart.dashas.vimshottari.jdBirthUt
    const life = lifeSpan(md)
    for (const z of Object.values(zooms())) {
      const tw = transitWindow(z, birth, life)!
      expect(tw.start).toBeGreaterThanOrEqual(birth)
      expect(tw.end - tw.start).toBeLessThanOrEqual(120 * 365.25)
    }
    // the whole life runs past 120 years after birth (its tenth Mahādaśā): hatched there
    expect(life.end).toBeGreaterThan(transitsEnd(birth))
    expect(build(W1440, '120 y').scene.counts.beyondTransits).toBe(1)
  })

  it('past the transits’ reach the spoken list never says the lanes are empty (S18 item 25)', () => {
    const birth = chart.dashas.vimshottari.jdBirthUt
    const reach = transitsEnd(birth)
    const b = build(W1440, '120 y')
    const say = (win: { start: number; end: number }): string[] =>
      spokenLines({
        x: X,
        ref: 'lagna',
        forced: null,
        unknownBirth: null,
        unsure: null,
        xOpen: false,
        chain: [],
        linkOf: null,
        rows: b.rows,
        rungs: b.rungs,
        win,
        birth,
        transitsTo: reach,
        relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
        drawnGlyphs: new Set(),
        stack: null,
        lanes: { Ju: [], Sa: [] },
        bracket: [],
        uWithin: null,
        seedSpread: null,
        rate: null,
        rateVaries: null,
        balance: null,
        ...NO_LAYERS,
        fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
      })
    const d = String(Math.trunc(reach))
    // a window that holds the reach: the lanes' scope ends there, and the list says why nothing is said after it
    const across = say({ start: reach - 400, end: reach + 400 })
    expect(across).toContain(`Gocara: the transits are computed up to ${d}, 120 years after birth; after it the lanes are hatched and state nothing.`)
    expect(across).toContain(`Ju in gocara: no relation to ${X} in view up to ${d}.`)
    expect(across).toContain(`No double transit to ${X} in view up to ${d} (${BOTH_PROVENANCE}).`)
    // a window wholly past it: no lane line and no double-transit line, only why
    const past = say({ start: reach + 10, end: reach + 800 })
    expect(past.filter((l) => /in gocara|double transit/i.test(l))).toEqual([])
    expect(past).toContain(`Gocara: this view is past the transits' reach (${d}, 120 years after birth); they are not computed here and state nothing.`)
    // inside the reach: as ever
    expect(say({ start: reach - 800, end: reach - 10 })).toContain(`Ju in gocara: no relation to ${X} in view.`)
  })

  it('the gocara legend steps by width through every rung, longest first, never an ellipsis', () => {
    expect(gocaraLegend(X)[0]).toEqual(['in 10', 'aspects 10 in transit', 'double transit'])
    expect(gocaraLegend(X)[gocaraLegend(X).length - 1]).toEqual(['in 10', 'aspects 10', 'both'])
    // the caption band laid out from the 1440 drawing width down: the legend it sets at each width. By width alone (the
    // view instant outside the window, so no pin) every rung comes in its order; with the now pin, which the caption and
    // the keys step clear of (a push that can pass over a rung whose widths all meet the pin), the rungs still only
    // shorten as the width falls, never back
    const ladder = gocaraLegend(X).map((l) => l.join(' · '))
    for (const pinned of [false, true]) {
      const seen: number[] = []
      for (let W = W1440; W >= 300; W -= 2) {
        const b = build(W1440, '120 y')
        const scene = riverBase({ ...b.input, w: W + G.x0, ...(pinned ? {} : { instant: b.input.win.end + 1 }) }, measure)
        expect(scene.counts.nowMarks ?? 0).toBe(pinned ? 1 : 0)
        const leg = ['s', 'o', 'b'].map((k) => scene.text.find((t) => t.id === `leg-${k}`)?.text ?? '')
        const at = ladder.indexOf(leg.join(' · '))
        expect(at, `W ${W}: ${leg.join(' · ')}`).toBeGreaterThanOrEqual(0)
        if (seen[seen.length - 1] !== at) seen.push(at)
        for (const t of scene.text) expect(t.text.endsWith('…'), `${W} ${t.id}`).toBe(false)
      }
      if (pinned) expect(seen, 'pinned: shorter as the width falls').toEqual([...seen].sort((a, b) => a - b))
      else expect(seen, 'by width alone: each rung in its order').toEqual(ladder.map((_, i) => i))
    }
  })

  it('the gocara legend stays one group wherever the now pin stands: its keys 12 px apart, clear of the pin (S18 item 45)', () => {
    const b = build(W1440, '120 y')
    const { start, end } = b.input.win
    let crossed = 0
    for (let f = 0.005; f < 1; f += 0.005) {
      const scene = riverBase({ ...b.input, instant: start + f * (end - start) }, measure)
      const keys = (['s', 'o', 'b'] as const).map((k) => scene.text.find((t) => t.id === `leg-${k}`)!)
      // each key's swatch starts 18 px before its words; the next swatch 12 px after the words before it
      for (let k = 1; k < keys.length; k++) expect(keys[k]!.x - 18 - (keys[k - 1]!.x + measure(keys[k - 1]!.text, 10, 400)), `${f.toFixed(3)} ${keys[k]!.text}`).toBeCloseTo(12, 6)
      const pinX = timeX(frameOf(b.input.w, b.input.win), start + f * (end - start))
      const x0 = keys[0]!.x - 18
      const x1 = keys[2]!.x + measure(keys[2]!.text, 10, 400)
      // the pin never stands inside the legend
      expect(pinX < x0 - 4 || pinX > x1 + 4, `${f.toFixed(3)} pin ${pinX.toFixed(1)} in ${x0.toFixed(1)}–${x1.toFixed(1)}`).toBe(true)
      if (pinX < x0 && pinX > x0 - 40) crossed++
    }
    // some pin stood where the legend would have been and moved it whole
    expect(crossed).toBeGreaterThan(0)
  })

  it('C73: the ±U key stands at the caption band’s right end, its words ending at the drawing’s edge (else 4 px before the pin), the caption and legend 16 px or more before its swatch; else its short form; else it is counted left out', () => {
    const uKey = { text: 'assumed ±5 min: where a boundary can fall', short: 'assumed ±5 min', title: 'The wash over a row’s label band' }
    const seen: Record<string, number> = {}
    // the card's widths (1280 is its least, RIVER_MIN_W) and a narrower drawing, where the key gives way whole
    expect(RIVER_MIN_W - G.x0).toBe(W1280)
    for (const W of [W1440, W1280, 400])
      for (const z of ['MD', '120 y']) {
        const b = build(W1440, z)
        const { start, end } = b.input.win
        for (let f = -0.01; f < 1; f += 0.01) {
          const instant = start + f * (end - start)
          const input = { ...b.input, w: W + G.x0, fmt: fmt(W, b.input.win), instant, uKey }
          const scene = riverBase(input, measure)
          const at = `${W} ${z} ${f.toFixed(2)}`
          const key = scene.text.find((t) => t.id === 'ukey')
          const form = key ? String(key.data?.ukey) : 'left'
          seen[`${W} ${form}`] = (seen[`${W} ${form}`] ?? 0) + 1
          // the caption's untagged last rung only beside the key's short form or none (review 2 items 5 and 21: the
          // tagged rungs grew by `· aspects`, and the key was left out at 1280 in 36 of 202 instants, the pin pushing the
          // legend on)
          if (!scene.text.find((t) => t.id === 'cap')!.text.includes('gocara aspects')) {
            expect(form, at).not.toBe('full')
            seen[`${W} plain`] = (seen[`${W} plain`] ?? 0) + 1
          }
          // the caption band's Unverified Badge (IN-river §1), the card's one drawn mark that the double transit is
          // unverified: it gives way last, after the key's every form, and is then counted, so the note and the summary
          // name it (C21). Review 2 item 10: it gave way before the key's short form, at 1280 in 9 of 100 instants
          const ubDrawn = scene.text.some((t) => t.id === 'leg-ub')
          expect(scene.counts.ubLeft, at).toBe(ubDrawn ? undefined : 1)
          if (!ubDrawn) {
            expect(form, at).toBe('left')
            seen[`${W} ub left`] = (seen[`${W} ub left`] ?? 0) + 1
          }
          if (!key) {
            expect(scene.counts.uKeyLeft, at).toBe(1)
            continue
          }
          expect(scene.counts.uKeyLeft, at).toBeUndefined()
          expect(key.text, at).toBe(form === 'full' ? uKey.text : uKey.short)
          expect(key.title, at).toBe(uKey.title)
          const words = key.x + measure(key.text, 10, 400)
          const pinX = timeX(frameOf(input.w, input.win), instant)
          const pinIn = f >= 0 && pinX > key.x - 17 - 4 && pinX < input.w + 4
          // its words end at the drawing's edge, or 4 px before a pin that would cross the key
          if (!pinIn) expect(words, at).toBeCloseTo(input.w, 6)
          else expect(words, at).toBeLessThanOrEqual(pinX - 4 + 1e-6)
          // at 1440 the full words where no pin pushes the legend or the key (the instant outside the window)
          if (W === W1440 && f < 0) expect(form, at).toBe('full')
          // the swatch: a segment chip under the wash, 12 × 8, 18 px before the words, each end a dotted --caution line
          const sx = key.x - 17
          for (const cls of ['inst-seg-a', 'br-cau-w']) expect(rects(scene, cls).some((r) => Math.abs(r.x - sx) < 1e-9 && r.w === 12 && r.h === 8), `${at} ${cls}`).toBe(true)
          expect(lines(scene, 'br-cau-e').filter((l) => Math.abs(l.p0[0] - (sx + 0.5)) < 1e-9 || Math.abs(l.p0[0] - (sx + 11.5)) < 1e-9).length, at).toBe(2)
          expect(rects(scene, 'br-cau-w').find((r) => Math.abs(r.x - sx) < 1e-9)?.title, at).toBe(uKey.title)
          // the caption and the legend end 16 px or more before the swatch
          for (const t of scene.text.filter((t) => t.id === 'cap' || t.id.startsWith('leg-'))) expect(t.x + measure(t.text, 10, 400) + 16, `${at} ${t.id}`).toBeLessThanOrEqual(sx + 1e-6)
        }
      }
    // at 1440 from the running MD's window, the pin at now, the full words (the e2e's default state); the short form where
    // a pin pushes the legend into them, and at 1280 where the caption's last rung leaves no room; at 1440 never left
    // out; the narrow drawing leaves it out
    expect(riverBase({ ...build(W1440, 'MD').input, uKey }, measure).text.find((t) => t.id === 'ukey')?.data?.ukey).toBe('full')
    expect(seen[`${W1440} short`]).toBeGreaterThan(0)
    expect(seen[`${W1280} short`]).toBeGreaterThan(0)
    expect(seen[`${W1440} left`]).toBeUndefined()
    // the Badge stands at both card widths, the key's figure kept on the title row's chip where the key gives way
    expect([seen[`${W1440} ub left`], seen[`${W1280} ub left`]]).toEqual([undefined, undefined])
    expect(seen[`${W1280} plain`]).toBeGreaterThan(0)
    expect(seen['400 left']).toBeGreaterThan(0)
    // no key (an unknown time, U = 0): none drawn, none counted left out
    const none = riverBase(build(W1440, 'MD').input, measure)
    expect(none.text.some((t) => t.id === 'ukey')).toBe(false)
    expect(none.counts.uKeyLeft).toBeUndefined()
  })

  it('the card’s note takes the kit’s left-out ladder, each rung followed by the rate: the words, the count, +N; the rate alone where nothing is left out (C21, C64)', () => {
    const rate = 'boundaries move −4.0 d per +1 min'
    const left = ['the Unverified Badge after the double-transit key']
    const rungs = noteRungs(left, rate, (s) => s)
    expect(rungs).toEqual([`Not drawn for want of room: ${left[0]} · ${rate}`, `1 not drawn for want of room · ${rate}`, `1 not drawn · ${rate}`, `+1 · ${rate}`])
    expect(noteRungs([], rate, (s) => s)).toEqual([rate])
    // each part named where the scene counted it; the balance a picked seed's span moves carries the Varies words, as
    // the spoken list says it (R-K; S18 port-C review 2 item 12: the note and the summary said it as known)
    const parts = { pointer: 'next 2047-10', uKey: 'assumed ±5 min: where a boundary can fall', scale: '1 y', balance: { text: 'Me 14y 2m 3d', open: true } }
    expect(leftOutNames({ stkPtrLeft: 1, uKeyLeft: 1, ubLeft: 1, scaleLeft: 1, balLeft: 1 }, parts)).toEqual([
      'the all-three pointer, next 2047-10',
      'the ±U key, assumed ±5 min: where a boundary can fall',
      'the Unverified Badge after the double-transit key',
      'the scale, 1 y',
      'the balance at birth, Me 14y 2m 3d, which varies with the birth time',
    ])
    expect(leftOutNames({ balLeft: 1 }, { ...parts, balance: { ...parts.balance, open: false } })).toEqual(['the balance at birth, Me 14y 2m 3d'])
    expect(leftOutNames({}, parts)).toEqual([])
    expect(noteRungs(['a', 'b'], '', (s) => s)).toEqual(['Not drawn for want of room: a; b', '2 not drawn for want of room', '2 not drawn', '+2'])
    expect(noteRungs(['the scale, 1 px = 9.9 d'], '', (s) => s.replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]!))[1]).toBe('१ not drawn for want of room')
    // the polar state at 1280 (port-C run S18-w4-fix1-r1): the words and the rate in one line, 651 px in the note's
    // 398 px, were cut; the ladder draws a rung that fits, the whole note its title
    const w = (t: string): number => measure(t, 12, 400)
    expect(w(rungs[0]!)).toBeGreaterThan(398)
    const at = leftOutAt(rungs, 398, w)
    expect(at).toBeGreaterThan(0)
    expect(w(rungs[at]!)).toBeLessThanOrEqual(398)
  })

  it('the scale stands on the top axis at the right end, else the left, else between the now label and the balance, 16 px or more from each; with no room, counted left out, as is a balance with none (C21)', () => {
    // review 1 item 11: a window twice the running MD's, birth 0.05 to 1 y after its start (the balance at the left
    // end) and the pin near the right end (the now label there): neither end was free, and the scale was dropped with
    // no word
    const b = build(W1440, 'MD')
    const birth = b.input.birth
    const span = 2 * (b.input.win.end - b.input.win.start)
    const bal = { text: 'Me 14y 2m 3d', open: false, title: 'Birth: balance' }
    const seen: Record<string, number> = {}
    for (const W of [W1440, W1280, 260])
      for (let k = 0.05; k <= 1.001; k += 0.19)
        for (let f = 0; f < 1; f += 0.01) {
          const win = { start: birth - k * 365.25, end: birth - k * 365.25 + span }
          const f0 = fmt(W, win)
          const input = { ...b.input, w: W + G.x0, win, instant: win.start + f * span, fmt: { ...f0, ticks: () => [], balance: bal } }
          const scene = riverBase(input, measure)
          const at = `${W} ${k.toFixed(2)} ${f.toFixed(2)}`
          const sc = scene.text.find((t) => t.id === 'scale')
          const held = ['now', 'bal'].map((id) => scene.text.find((t) => t.id === id)).filter((t) => t !== undefined)
          expect(scene.counts.balLeft, at).toBe(held.some((t) => t.id === 'bal') ? undefined : 1)
          if (!sc) {
            expect(scene.counts.scaleLeft, at).toBe(1)
            seen[`${W} left out`] = (seen[`${W} left out`] ?? 0) + 1
            continue
          }
          expect(scene.counts.scaleLeft, at).toBeUndefined()
          expect(sc.text, at).toBe(f0.scale)
          expect(sc.title, at).toBe(`Scale of this zoom: ${f0.scale}`)
          expect(sc.box.x0, at).toBeGreaterThanOrEqual(G.x0 - 1e-6)
          expect(sc.box.x1, at).toBeLessThanOrEqual(input.w + 1e-6)
          for (const t of held) expect(Math.max(t.box.x0 - sc.box.x1, sc.box.x0 - t.box.x1), `${at} ${t.id}`).toBeGreaterThanOrEqual(16 - 1e-6)
          const where = Math.abs(sc.box.x1 - input.w) < 1e-6 ? 'right' : Math.abs(sc.box.x0 - G.x0) < 1e-6 ? 'left' : 'between'
          seen[`${W} ${where}`] = (seen[`${W} ${where}`] ?? 0) + 1
        }
    // at the card's widths the scale always stands, between the two where both ends are held; the narrow drawing
    // leaves it out
    for (const W of [W1440, W1280]) {
      expect(seen[`${W} left out`], `${W}`).toBeUndefined()
      expect(seen[`${W} right`], `${W}`).toBeGreaterThan(0)
      expect(seen[`${W} between`], `${W}`).toBeGreaterThan(0)
    }
    expect(seen['260 left out']).toBeGreaterThan(0)
    // the reviewer's windows: one `−` from the running MD's (twice its span), birth 0.1, 0.3, 0.6 and 1 y in, the pin at
    // the fixed now
    for (const W of WIDTHS)
      for (const k of [0.1, 0.3, 0.6, 1]) {
        const win = { start: birth - k * 365.25, end: birth - k * 365.25 + span }
        const scene = riverBase({ ...b.input, w: W + G.x0, win, fmt: { ...fmt(W, win), balance: bal } }, measure)
        expect(['now', 'bal', 'scale'].map((id) => scene.text.some((t) => t.id === id)), `${W} ${k}`).toEqual([true, true, true])
      }
    // the balance gives way where the now label stands on birth, and is counted
    const onBirth = riverBase({ ...b.input, win: { start: birth - 30, end: birth - 30 + span }, instant: birth, fmt: { ...b.input.fmt, balance: bal } }, measure)
    expect(onBirth.text.some((t) => t.id === 'bal')).toBe(false)
    expect(onBirth.counts.balLeft).toBe(1)
  })

  it('an empty lane keeps the window’s scope and steps by its room after birth, never an ellipsis', () => {
    // a window that holds birth near its right end: the room after birth narrows from the whole lane to a sliver; the
    // lanes as the layout reads them with no span in view (no pin: the instant is outside the window)
    const birth = chart.dashas.vimshottari.jdBirthUt
    const span = 400
    const words = emptyLaneWords(X, true)
    expect(words).toEqual(['no relation to 10 in view after birth', 'none in view after birth', 'none'])
    const seen: string[] = []
    for (let f = 0.995; f > 0.001; f -= 0.0025) {
      const win = { start: birth - span * (1 - f), end: birth + span * f }
      const b = build(W1280, 'MD')
      const scene = riverBase({ ...b.input, win, rows: [md, ad, null], rungs: ['fill', 'fill', 'mid'], lanes: { Ju: [], Sa: [] }, bracket: [], stack: null }, measure)
      const t = scene.text.find((q) => q.id === 'trn-Ju')
      for (const q of scene.text) expect(q.text.endsWith('…'), `${f} ${q.id}`).toBe(false)
      const now = t?.text ?? ''
      if (seen[seen.length - 1] !== now) seen.push(now)
      if (t) expect(words).toContain(t.text)
    }
    // the full scope, then shorter, then `none`, then no room for any (nothing set, never a clipped word)
    expect(seen).toEqual([...words, ''])
    // a window wholly after birth: the scope without `after birth`
    expect(emptyLaneWords(X, false)).toEqual(['no relation to 10 in view'])
  })
})

describe('Bhāva River: checks (T-FAIL)', () => {
  it('passes on the engine tree: Σ MD = 120 y and contiguous boundaries', () => {
    expect(mdCheck(md).ok).toBe(true)
    expect(contiguityCheck([md, ad]).ok).toBe(true)
  })

  it('fails when Σ MD ≠ 120 y', () => {
    const bad = md.map((p, i) => (i === 3 ? { ...p, p: { ...p.p, endYearsFromBirth: p.p.endYearsFromBirth + 0.5 } } : p))
    expect(mdCheck(bad).ok).toBe(false)
  })

  it('fails on a gap between contiguous boundaries', () => {
    const gap = ad.map((p, i) => (i === 20 ? { ...p, s: p.s + 1 / 1440 } : p))
    const r = contiguityCheck([md, gap])
    expect(r.ok).toBe(false)
  })

  /**
   * The card itself, server-rendered as the Daśā view mounts it (under the app and the workspace), on a tree: no effect
   * runs, so no engine series has landed, as at a cold mount's first paint.
   */
  const riverMarkup = async (): Promise<(tree: DashaTree) => string> => {
    type El = ReturnType<typeof createElement>
    const SRC = '../../../src/renderer/src/'
    const { AppProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ SRC + 'shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: El }) => El }
    const { BhavaRiver } = (await import(/* @vite-ignore */ SRC + 'instruments/river/BhavaRiver' + '.tsx')) as { BhavaRiver: (p: Record<string, unknown>) => El }
    const D = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as { dashaZone: (c: ChartResult) => unknown; birthAnchor: (c: ChartResult, t: DashaTree, z: unknown) => unknown }
    const zone = D.dashaZone(chart)
    return (tree) =>
      renderToStaticMarkup(
        createElement(AppProvider, {
          api: {} as JyotishApi,
          mock: true,
          initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
          children: createElement(WorkspaceProvider, {
            children: createElement(BhavaRiver, { chart, natal: chart, tabId: null, tree, childrenOf: (p: DashaPeriod) => p.children, load: async () => undefined, selected: null, onSelect: () => undefined, now: NOW, zone, birth: D.birthAnchor(chart, tree, zone), bodyRoom: null }),
          }),
        }),
      )
  }

  /**
   * T-FAIL rendered (review 1 item 18): the card on the engine's tree corrupted two ways. The drawing is not drawn; the
   * shared Withheld panel stands in its place, naming the failed check and its numbers and saying the tree below is the
   * engine's output; the card renders no table of its own, so the companion (the view's treegrid, given the tree and
   * never the card's checks) is left as it is.
   */
  it('renders the Withheld panel in the drawing’s place on a corrupted tree (Σ MD 120.5 y; an AD start moved 1 d), naming the check and its numbers', async () => {
    const cardOf = await riverMarkup()
    const t = chart.dashas.vimshottari
    const panel = (h: string): string | null => /<div class="empty-well inst-withheld"[^>]*>[^]*?<\/div>/.exec(h)?.[0] ?? null
    const words = (h: string): string => h.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'")
    // the engine's tree: the drawing's host, no panel
    const ok = cardOf(t)
    expect(ok).toContain('class="br-river')
    expect(panel(ok)).toBeNull()
    // Σ MD 120.5 y
    const sum = cardOf({ ...t, periods: t.periods.map((p, i) => (i === 3 ? { ...p, endYearsFromBirth: p.endYearsFromBirth + 0.5 } : p)) })
    expect(sum).not.toContain('class="br-river')
    expect(panel(sum)).toContain(`data-withheld="${mdCheck(md).name}"`)
    expect(words(panel(sum)!)).toBe(`Instrument withheld: the mahādaśā years sum to 120.5, expected 120. The table below is the engine's output.`)
    // an AD's start moved 1 d off its neighbour's end
    const moved = t.periods.map((p, i) => (i === 2 ? { ...p, children: p.children!.map((c, j) => (j === 3 ? { ...c, startJdUt: c.startJdUt + 1 } : c)) } : p))
    const gap = cardOf({ ...t, periods: moved })
    expect(gap).not.toContain('class="br-river')
    const [, gapAd] = treeLevels({ ...t, periods: moved }, periodId)
    const want = contiguityCheck([md, gapAd])
    expect(want.ok).toBe(false)
    expect(panel(gap)).toContain(`data-withheld="${want.name}"`)
    expect(words(panel(gap)!)).toBe(`Instrument withheld: ${want.withheldText}. The table below is the engine's output.`)
    expect(want.withheldText).toMatch(/\d/)
    // the card holds no table: the companion is the view's, never the card's
    for (const h of [sum, gap]) expect(h).not.toMatch(/<table/)
  }, 60_000)

  /**
   * R-R (IN-river §4): the control row's link legend reads DA1 (its keys' words and qualifier rings, and so whether it
   * takes one line or two), so it is drawn with the link bodies, never before them. Drawn from no links it took one line
   * and moved to two when DA1 landed (e2e S18-w3-fix1-r1's held switch: `ul.br-leg.two 26,223 513×15 → 26,215 438×31`).
   */
  it('R-R: before DA1 lands the link bodies are pending and the control row draws no link legend; the key groups stand', async () => {
    const cardOf = await riverMarkup()
    const cold = cardOf(chart.dashas.vimshottari)
    // the spoken list says the series is on its way (the drawing itself is drawn once measured, after the first paint)
    expect(cold).toContain('<li>Link bodies: computing</li>')
    expect(cold).not.toContain('class="br-leg')
    expect(cold).not.toContain('aria-label="Link legend"')
    expect(cold).toMatch(/<div class="br-ctl"[^>]*><span class="grow"><\/span><span class="br-keys">/)
  }, 60_000)

  it('S18 2A-4 one contiguity check over every system shown: a gap in an opt-in row fails it, naming the system', () => {
    const [om, oa] = optLevels(chart.dashas.yogini, periodId)
    const gap = oa.map((p, i) => (i === 5 ? { ...p, s: p.s + 1 / 1440 } : p))
    const r = contiguityCheck([md, ad], [{ name: OPT_NAME.yogini, levels: [om, gap] }])
    expect(r.ok).toBe(false)
    expect(r.label).toBe('boundaries contiguous')
    expect(r.withheldText?.startsWith('Yoginī: ')).toBe(true)
  })
})

const MODES: readonly LabelMode[] = ['en', 'iast', 'hi']
/**
 * Every word a graha is written with in any label mode (display §2.1): its key, its names by `pointName` (each word of
 * `Guru (Bṛhaspati)`) and its Devanagari abbreviations, Guru's alternative `बृ` included.
 */
const GRAHA_WORDS = [
  ...new Set(
    PLANET_IDS.flatMap((g) => [
      g,
      POINT_NAMES[g].abbrHi,
      ...MODES.flatMap((m) =>
        pointName(g, m)
          .split(/[\s()]+/)
          .filter(Boolean),
      ),
    ]).concat(JUPITER_HI_ALT),
  ),
]
/** A figure in either script (the numerals setting). */
const FIG = '[0-9०-९]'
/** A number in Devanagari digits. */
const toDeva = (n: number): string => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)]!)
/**
 * R-P: an ordinal or a bare `6/8/12` straight after a graha (key or name, in any label mode) or a link verb reads as the
 * graha's placement: the river writes `L8 from 10` and says `also rules the 8th from 10`. A word starts where no letter,
 * mark or figure stands before it (`\b` is ASCII's, so `\bŚukra` never matched). After a link verb the one house number
 * allowed is X's (`rules 10` at X = 10, `rules 7` at X = 7), so the pattern is X's.
 */
const bare = (x: number): RegExp =>
  new RegExp(
    String.raw`(?<![\p{L}\p{M}\p{N}])(?:${[...GRAHA_WORDS, 'rules', 'occupies', 'aspects', 'with'].join('|')})\s+(?:${FIG}{1,2}(?:st|nd|rd|th)(?![\p{L}])|6\/8\/12|${FIG}{1,2}(?:\/${FIG}{1,2})+)|(?<!L)6\/8\/12|(?<![\p{L}\p{M}\p{N}])(?:${[...GRAHA_WORDS, 'rules', 'occupies', 'aspects', 'with'].join('|')})\s+(?!the\s)\S+\s+${FIG}{1,2}(?:st|nd|rd|th)(?![\p{L}])(?!\s+from\b)|(?<![\p{L}\p{M}\p{N}])(?:rules|occupies|aspects|with)\s+(?!(?:${x}|${toDeva(x)})(?![\p{N}/]))${FIG}{1,2}(?![\p{L}\p{N}])(?!\s+from\b)`,
    'u',
  )
const BARE = bare(X)

describe('Bhāva River: words (S18-A1)', () => {
  it('S18-A1: no bare ordinal or bare 6/8/12 after a graha or a link verb in the drawing, the legend, the tree cells or the spoken list, in each label mode', () => {
    const words: string[] = []
    const isGraha = (g: unknown): g is PlanetId => (PLANET_IDS as readonly unknown[]).includes(g)
    for (const mode of MODES)
      for (const W of WIDTHS)
        for (const z of Object.keys(zooms())) {
          const b = build(W, z)
          // the graha's key and name as the label mode writes them (the river's keys are Devanagari abbreviations in hi)
          const name = (g: PlanetId): string => pointName(g, mode)
          const key = (g: RPeriod['key']): string => (isGraha(g) && mode === 'hi' ? POINT_NAMES[g].abbrHi : String(g))
          const sc = riverBase({ ...b.input, fmt: { ...b.input.fmt, key, graha: name } }, measure)
          words.push(...sc.text.map((t) => t.text), ...sc.text.map((t) => t.title ?? ''))
          const s: SpokenInput = {
            x: X,
            ref: 'lagna',
            forced: null,
            unknownBirth: null,
            unsure: null,
            xOpen: false,
            chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
            linkOf: (g) => linkFor(house, g),
            rows: b.rows,
            rungs: b.rungs,
            win: b.input.win,
            birth: chart.dashas.vimshottari.jdBirthUt,
            transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
            relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
            drawnGlyphs: new Set(ad.map((a) => a.id)),
            stack: { spans: b.spans, near: stackNear(b.spans, b.input.win), chain: () => 'Ve › Ve › Ve', spread: [57, 58], within: '±15\u00a0min', singleKeys: true },
            lanes: b.lanes,
            bracket: b.bracket,
            uWithin: '±15\u00a0min',
            seedSpread: null,
            rate: 'boundaries move −3.8 d per +1 min',
            rateVaries: null,
            balance: null,
            ...NO_LAYERS,
            fmt: { name, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: name },
          }
          words.push(summaryLine(s), ...spokenLines(s))
        }
    for (const l of legendLadder(house, X)) words.push(...l)
    for (const p of [...md, ...ad]) {
      const l = periodLink(house, X, p.p, chart.dashas.vimshottari.jdBirthUt)
      if (l) words.push(l.text, `${p.key} ${l.say}`)
    }
    const bad = words.filter((w) => BARE.test(w))
    expect(bad).toEqual([])
    // the check is not vacuous
    expect(BARE.test('Ve 8th')).toBe(true)
    expect(BARE.test('rules 6/8/12')).toBe(true)
    expect(BARE.test('aspect-in-transit (Ju 5/7/9, Sa 3/7/10)')).toBe(true)
    expect(BARE.test('Ve also rules the 8th from 10')).toBe(false)
    expect(BARE.test('L6/8/12 from 10')).toBe(false)
    expect(BARE.test('L6/L8/L12 from 10')).toBe(false)
    // the two forms the frozen prototype's notation audit rejects (ORD_AFTER, NUM_AFTER; S18 item 28): a bare house
    // number after a link verb (X itself allowed), and an ordinal one word after a graha or a verb
    for (const w of ['rules 8', 'Ma occupies 12', 'with 2', 'Ju 2018-12 12th', 'Ve AD 8th', 'rules १२']) expect(BARE.test(w), w).toBe(true)
    for (const w of ['rules 10', 'aspects 10 in transit', 'Ve rules १०', 'Guru aspects the 5th, 7th and 9th signs from its own', 'Ve also rules the 8th from 10', 'within ±5 min']) expect(BARE.test(w), w).toBe(false)
    // and in every label mode: the names and the Devanagari keys, figures in either script (`\b` missed `Śukra 8th`)
    for (const w of ['Śukra 8th', 'Venus 8th', 'Bṛhaspati 5/7/9', 'Guru 7th', 'शुक्र 8th', 'शु ८th', 'बृ 5/7/9', 'Rāhu 12th']) expect(BARE.test(w), w).toBe(true)
    for (const w of ['Śukra also rules the 8th from 10', 'शुक्र also rules the 8th from 10', 'Mahādaśā 8th']) expect(BARE.test(w), w).toBe(false)
  })

  it('S18-A1 at the X the picker sets (1, 7, 12): the one house number allowed after a link verb is X’s own, so the drawing, the legend, the tree cells and the spoken list are read with X’s pattern', () => {
    const jd = chart.dashas.vimshottari.jdBirthUt
    for (const x of [1, 7, 12]) {
      const hx = links.houses[x - 1]!
      const bx = bare(x)
      const words: string[] = []
      for (const z of Object.keys(zooms())) {
        const b = build(W1440, z)
        const linkOfX = (g: RPeriod['key']): Link => linkFor(hx, g as PlanetId)
        const sc = riverBase({ ...b.input, x, linkOf: linkOfX, caption: gocaraCaption(x, 'lagna') }, measure)
        words.push(...sc.text.map((t) => t.text), ...sc.text.map((t) => t.title ?? ''))
        const s: SpokenInput = {
          x,
          ref: 'lagna',
          forced: null,
          unknownBirth: null,
          unsure: null,
          xOpen: false,
          chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
          linkOf: linkOfX,
          rows: b.rows,
          rungs: b.rungs,
          win: b.input.win,
          birth: jd,
          transitsTo: transitsEnd(jd),
          relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
          drawnGlyphs: new Set(ad.map((a) => a.id)),
          stack: null,
          lanes: b.lanes,
          bracket: b.bracket,
          uWithin: '±15\u00a0min',
          seedSpread: null,
          rate: 'boundaries move −3.8 d per +1 min',
          rateVaries: null,
          balance: null,
          ...NO_LAYERS,
          fmt: { name: (g) => pointName(g as PlanetId, 'iast'), path: (p) => p.key, date: (t) => String(Math.trunc(t)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => pointName(g, 'iast') },
        }
        words.push(summaryLine(s), ...spokenLines(s))
      }
      for (const l of legendLadder(hx, x)) words.push(...l)
      for (const p of [...md, ...ad]) {
        const l = periodLink(hx, x, p.p, jd)
        if (l) words.push(l.text, `${p.key} ${l.say}`)
      }
      // X's links are said with X itself (`rules 7`), so the check reads them
      expect(words.some((w) => new RegExp(`(?:rules|occupies|aspects) ${x}(?![0-9])`).test(w)), `X ${x}`).toBe(true)
      expect(words.filter((w) => bx.test(w)), `X ${x}`).toEqual([])
      // the house number allowed is X's alone: at X = 7 `rules 7` passes and `rules 10` does not
      expect(bx.test(`rules ${x}`)).toBe(false)
      expect(bx.test(`rules ${toDeva(x)}`)).toBe(false)
      expect(bx.test('rules 10')).toBe(true)
    }
  })

  it('C21: an all-three pointer with no room (within life, beside the now pin) is counted, never dropped silently, and the summary names it in words', () => {
    // a zoom whose window holds no span, so the pointer is drawn
    const z = Object.keys(zooms()).find((k) => build(W1440, k).input.stack?.pointer && build(W1440, k).scene.text.some((t) => t.id === 'stk-ptr'))!
    const b = build(W1440, z)
    expect(b.scene.counts.stkPtrLeft, z).toBeUndefined()
    // the birth 20 px before the window's end: from birth to the end there is no room for its words
    const span = b.input.win.end - b.input.win.start
    const late = riverBase({ ...b.input, birth: b.input.win.end - (20 * span) / W1440 }, measure)
    expect(late.counts.stkPtrLeft, z).toBe(1)
    expect(late.text.filter((t) => t.id.startsWith('stk-ptr')).map((t) => t.id)).toEqual([])
    const said = summaryLine({
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: null,
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      leftOut: ['the all-three pointer, next 2047-10 ±5\u00a0d'],
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    })
    expect(said.endsWith(' Not drawn for want of room: the all-three pointer, next 2047-10 ±5\u00a0d.')).toBe(true)
  })

  it('the summary says each level’s link; the relation strip is spoken in Between the lords’ words, never its glyphs', () => {
    const b = build(W1440, 'MD')
    const s = spokenLines({
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(ad.map((a) => a.id)),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: null,
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    })
    // the levels in running text after the head's colon, lower case (C46)
    expect(s[0]).toMatch(/^Daśā links to bhāva 10 from Lagna: mahādaśā /)
    expect(s.join('\n')).not.toMatch(/[▾▵]/)
    // W17: the count named as Between the lords names it (COUNT_NAMES): `same sign`, `duḥsthāna`, `kendra`, …
    let said = 0
    const adLines = s.filter((l) => l.startsWith('Antardaśā '))
    const inView = inWindow(ad, b.input.win)
    expect(adLines.length).toBe(inView.length)
    for (const [i, a] of inView.entries()) {
      const r = relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign)
      if (!r.glyph || a.e <= chart.dashas.vimshottari.jdBirthUt) continue
      const line = adLines[i]!
      expect(line).toContain(`on the relation strip, ${relationWords(r.n)}`)
      if (r.n !== 1 && COUNT_NAMES[r.n] !== `${r.n}th`) expect(line).toContain(`, a ${COUNT_NAMES[r.n]}`)
      said++
    }
    expect(said).toBeGreaterThan(0)
    expect(relationWords(1)).toBe('in the same sign as the mahādaśā lord')
    expect(relationWords(8)).toBe('the 8th from the mahādaśā lord, a duḥsthāna')
    expect(relationWords(4)).toBe('the 4th from the mahādaśā lord, a kendra')
    expect(relationWords(11)).toBe('the 11th from the mahādaśā lord')
    expect(relationSay({ n: 8, glyph: 'down', open: true })).toBe('on the relation strip, the 8th from the mahādaśā lord, a duḥsthāna, which varies with the birth time')
  })

  it('the summary for a time recorded as exact names the rate and says no spread is drawn, never that no boundary depends on it', () => {
    const b = build(W1440, 'MD')
    const base: SpokenInput = {
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: 'boundaries move −3.8 d per +1 min',
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    }
    const s = summaryLine(base)
    expect(s).toContain(' The birth time is recorded as exact, so no spread is drawn (boundaries move −3.8 d per +1 min).')
    // past the tree's end no period runs: said, never an empty clause (`from Lagna: .`, run S18-w3-r1)
    expect(summaryLine({ ...base, chain: [] })).toMatch(/^Daśā links to bhāva \d+ from \S+: no period runs at the view instant\. /)
    expect(s).not.toMatch(/no boundary depends/)
    // an unknown time: the spread over the picked seed's span
    expect(summaryLine({ ...base, unknownBirth: '1987-08-23 14:05', seedSpread: [9, 9] })).toContain("Over the seed's span every boundary can fall up to 9\u00a0d either way.")
    expect(summaryLine({ ...base, unknownBirth: '1987-08-23 14:05', seedSpread: [4, 9] })).toContain("Over the seed's span every boundary can fall up to 4\u00a0d earlier or 9\u00a0d later.")
    // C145: the rate at the birth the periods assume, and where the seed's span moves it as printed, how (spoken.ts
    // `rateVaries`; the working seed Ketu on New Delhi 2025-10-08)
    const ke = { ...base, unknownBirth: '2025-10-08 12:00', seedSpread: [4, 9] as [number, number], rate: 'boundaries move −2.0 d per +1 min' }
    expect(summaryLine(ke)).toContain("later. At that birth boundaries move −2.0 d per +1 min.")
    expect(summaryLine({ ...ke, rateVaries: "varying with the birth time over the seed's span, between −2.0 and −1.9 d per +1 min" })).toContain(
      "later. At that birth boundaries move −2.0 d per +1 min, varying with the birth time over the seed's span, between −2.0 and −1.9 d per +1 min.",
    )
    expect(summaryLine({ ...ke, rate: null })).not.toMatch(/At that birth/)
  })

  it('S18 R-K: an unknown birth time has no Lagna: Ref is forced to Candra and says so, a link a seed’s span leaves open is said dotted, never an exact birth', () => {
    // the tab's time unknown: Candra, whatever the tab's reference and whatever the seed's chart (a known time) says
    expect(lagnaOff({ sensitivity: null }, { input: { timeKnown: false } })).toBe('unknown')
    expect(lagnaOff({ sensitivity: { lagnaComputed: true } }, { input: { timeKnown: false } })).toBe('unknown')
    expect(riverRef(lagnaOff({ sensitivity: null }, { input: { timeKnown: false } }) === null, { reference: 'lagna' })).toBe('moon')
    // polar: Candra; known and computed: the tab's
    expect(lagnaOff({ sensitivity: { lagnaComputed: false } }, { input: { timeKnown: true } })).toBe('polar')
    expect(lagnaOff({ sensitivity: { lagnaComputed: true } }, { input: { timeKnown: true } })).toBeNull()
    expect(riverRef(true, { reference: 'lagna' })).toBe('lagna')
    // the span's open signs: the `bodies.<P>.sign` keys only (a nakṣatra or the Lagna is not a sign of a link's graha)
    expect(openSigns(['bodies.Mo.nakshatra', 'bodies.Mo.pada', 'bodies.Me.sign', 'houses', 'lagna'])).toEqual(['Me'])
    expect(openSigns(['bodies.Mo.sign', 'bodies.Su.sign'])).toEqual(['Su', 'Mo'])
    expect(openSigns([])).toEqual([])
    const b = build(W1440, 'MD')
    const base: SpokenInput = {
      x: X,
      ref: 'moon',
      forced: FORCED_UNKNOWN.title,
      unknownBirth: '1987-08-23 14:05, the middle of the span of seed Budha (from 05:12 to 23:40)',
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(ad.map((a) => a.id)),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: null,
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    }
    const s = spokenLines(base)[0]!
    expect(s.startsWith(`${FORCED_UNKNOWN.title}. Daśā links to bhāva 10 from Candra: `)).toBe(true)
    expect(s).toContain('The birth time is unknown: these periods are for a birth at 1987-08-23 14:05, the middle of the span of seed Budha (from 05:12 to 23:40).')
    expect(s).not.toMatch(/recorded as exact|Lagna:/)
    const u = spokenLines({ ...base, unsure: 'Budha changes sign within the picked seed’s span, so its links change with the birth time' })[0]!
    expect(u).toContain(' Links drawn dotted: Budha changes sign')
    expect(u).not.toContain('itself depends')
  })
})

describe('Bhāva River: the bhāva focus, the polar note and the spread', () => {
  it('the X picker’s focus is house X from the reference with its 1-based lagna sign: the D1 bhāva of X’s sign from the Lagna, the Candra chart’s house from the Moon', () => {
    // the reference chart has its Moon in the Lagna's sign (both Karka), where the two references give the same signs;
    // the second chart (Lagna Mithuna, Moon Tulā) tells them apart: a swapped reference fails there
    const second = computeChart(states.secondChart!.input, mergeCalcSettings({}))
    expect([chart.lagna.sign, chart.bodies.Mo.sign]).toEqual([3, 3])
    expect([second.lagna.sign, second.bodies.Mo.sign]).toEqual([2, 6])
    for (const c of [chart, second]) {
      const lagnaLinks = bhavaLinks({ input: c.input, settings: c.settings, reference: 'lagna' })
      const moonLinks = bhavaLinks({ input: c.input, settings: c.settings, reference: 'moon' })
      const signs = { lagna: c.lagna.sign, moon: c.bodies.Mo.sign }
      for (let x = 1; x <= 12; x++) {
        const l = xFocus('lagna', x, signs)
        const fl = houseFocusKind(c, l.h, l.lagnaSign, l.chartId)
        expect([fl.kind, fl.sign], `${c.input.name} Lagna X ${x}`).toEqual(['bhava', lagnaLinks.houses[x - 1]!.sign])
        const m = xFocus('moon', x, signs)
        const fm = houseFocusKind(c, m.h, m.lagnaSign, m.chartId)
        expect([fm.kind, fm.sign, fm.fromMoon], `${c.input.name} Candra X ${x}`).toEqual(['rasi', moonLinks.houses[x - 1]!.sign, true])
      }
    }
    // the second chart, X = 10: Mīna from the Lagna (Mithuna), Karka from Candra (Tulā)
    const s2 = { lagna: second.lagna.sign, moon: second.bodies.Mo.sign }
    expect(houseFocusKind(second, 10, xFocus('lagna', 10, s2).lagnaSign, 'ov-D1')).toMatchObject({ kind: 'bhava', sign: 11 })
    expect(houseFocusKind(second, 10, xFocus('moon', 10, s2).lagnaSign, 'ov-moon')).toMatchObject({ kind: 'rasi', sign: 3 })
    // the reference chart (Lagna Karka): X = 10 is Meṣa (0), the review's vector (the 0-based lagna read as 1-based gave Mīna)
    expect(houseFocusKind(chart, 10, xFocus('lagna', 10, { lagna: chart.lagna.sign, moon: chart.bodies.Mo.sign }).lagnaSign, 'ov-D1')).toMatchObject({ kind: 'bhava', sign: 0 })
  })

  it('polar: the note and the Ref title read the engine’s SENSITIVITY_LAGNA_POLAR message, never that the Lagna is not computed (W4)', () => {
    const polar = computeChart(states.polar!.input, mergeCalcSettings({}))
    expect(lagnaOff(polar, polar)).toBe('polar')
    const msg = polarNote(polar.warnings)
    expect(msg).toBe('Lagna stability windows are not computed this close to the pole: the Lagna can move backwards or jump')
    const f = forcedRef('polar', msg)
    expect(f.title).toBe(`X is counted from Candra. ${msg}`)
    expect(f.note).toBe('Candra: the Lagna can move backwards or jump this close to the pole')
    expect(`${f.note} ${f.title}`).not.toMatch(/Lagna is not computed/)
  })

  it('an unknown time’s pointer and summary carry the spread over the picked seed’s span, the engine’s earliest and latest first Mahādaśā end, each side kept (C44)', () => {
    const natal = computeChart(states.unknownTime!.input, mergeCalcSettings({}))
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    let n = 0
    for (const row of st.rows) {
      const cand = computeChart(candidateInput(natal, row.at), natal.settings, { sensitivity: false })
      const [m] = treeLevels(cand.dashas.vimshottari, periodId)
      const { md1EndEarliest: lo, md1EndLatest: hi } = row.c
      if (lo === null || hi === null) continue
      const sp = seedSpread(m[0]!.e, lo, hi)!
      // the tree's first Mahādaśā ends inside the engine's range; each side of the spread is kept, rounded up (C44)
      expect(m[0]!.e).toBeGreaterThanOrEqual(lo - 1e-6)
      expect(m[0]!.e).toBeLessThanOrEqual(hi + 1e-6)
      expect(sp).toEqual([Math.ceil(Math.max(0, m[0]!.e - lo) - 1e-9), Math.ceil(Math.max(0, hi - m[0]!.e) - 1e-9)])
      expect(Math.max(...sp)).toBeGreaterThan(0)
      expect(pointerRuns(1, '2047-10', sp).join('')).toBe(sp[0] === sp[1] ? `next 2047-10 ±${sp[0]}\u00a0d ›` : `next 2047-10 −${sp[0]}\u00a0d / +${sp[1]}\u00a0d ›`)
      n++
    }
    expect(n).toBeGreaterThan(0)
  })

  /**
   * R-K, IN-river §8 (review 1 items 1, 8, 15; provenance: engine-derived): the E2E Chennai 1987 chart, time unknown,
   * each Viṃśottarī seed. The engine's trees at the two ends of the seed's span are the working: each of their
   * boundaries is the seed tree's moved by the same shift as the first mahādaśā's end (`seedShift`), so the range the
   * river says for a boundary holds it at every birth of the span. The spoken list then says every start and end as
   * the months it can fall between, and the kit's scan of the registered dates (`noonInstants`) finds none standing as
   * known; the same lines with the known time's dates are found (the scan can fail).
   */
  it('under a picked seed every boundary moves as the first mahādaśā’s end does; the river says each as its months, and the scan finds none said as known (R-K, IN-river §8)', () => {
    const natal = computeChart(states.unknownTime!.input, mergeCalcSettings({}))
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const ym = (jd: number): string => {
      const d = new Date((jd - 2440587.5) * 86400000)
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    }
    const date = (jd: number): string => new Date((jd - 2440587.5) * 86400000).toISOString().slice(0, 10)
    let n = 0
    for (const row of st.rows) {
      const tree = computeChart(candidateInput(natal, row.at), natal.settings, { sensitivity: false }).dashas.vimshottari
      const [m, a] = treeLevels(tree, periodId)
      const shift = seedShift(m[0]!.e, row.c.md1EndEarliest, row.c.md1EndLatest)
      if (!shift) continue
      expect(shift[0]).toBeLessThanOrEqual(0)
      expect(shift[1]).toBeGreaterThanOrEqual(0)
      // the trees at the span's two ends: each AD boundary is the seed tree's moved as the first end moved, inside the range
      for (const t of [row.c.utWindow.start + SEC, row.c.utWindow.end - SEC]) {
        const [m2, a2] = treeLevels(computeChart(candidateInput(natal, t), natal.settings, { sensitivity: false }).dashas.vimshottari, periodId)
        const moved = m2[0]!.e - m[0]!.e
        expect(moved).toBeGreaterThanOrEqual(shift[0] - 1e-6)
        expect(moved).toBeLessThanOrEqual(shift[1] + 1e-6)
        for (const [i, p] of a.entries()) expect(Math.abs(a2[i]!.s - (p.s + moved)), `${String(row.c.seedLord)} ${p.id} at JD ${t}`).toBeLessThan(1e-6)
      }
      // the words: a boundary as its months, a span as its two ends; the known time's dates without a seed
      const later = a.find((p) => p.s > tree.jdBirthUt + 400)!
      const [lo, hi] = [ym(later.s + shift[0]), ym(later.s + shift[1])]
      expect(boundarySaid(later.s, shift, ym)).toBe(lo === hi ? `in ${lo}` : `between ${lo} and ${hi}`)
      expect(boundarySaid(later.s, null, ym)).toBeNull()
      expect(spanSaid(later.s, later.e, date, shift, ym)).toBe(`starting ${boundarySaid(later.s, shift, ym)}, ending ${boundarySaid(later.e, shift, ym)}`)
      expect(spanSaid(later.s, later.e, date, null, ym)).toBe(`${date(later.s)} to ${date(later.e)}`)
      // the registered dates: each point once, its range the shift's, in ms
      const win = { start: later.s - 3650, end: later.s + 3650 }
      const pts = [m, a].flatMap((level, lvl) => inWindow(level, win).flatMap((p) => [{ jd: p.s, what: `${p.key} ${LEVELS[lvl]} start` }, { jd: p.e, what: `${p.key} ${LEVELS[lvl]} end` }]))
      const xs = boundaryInstants(pts, shift)
      expect(new Set(xs.map((x) => x.at)).size).toBe(xs.length)
      expect(xs.length).toBe(new Set(pts.map((q) => q.jd)).size)
      expect(boundaryInstants(pts, null)).toEqual([])
      for (const x of xs) expect(msToJd(x.latest) - msToJd(x.earliest)).toBeCloseTo(shift[1] - shift[0], 6)
      const scan: NoonScan = { ends: [], values: [], instants: noonInstants(xs, (ms) => ym(msToJd(ms))) }
      expect(scan.instants.length).toBeGreaterThan(0)
      // each registered date's words are the river's for that boundary, word for word: the kit's range (IK wave 4
      // problem 10), `in <month>` where its two ends fall in one month and the kit registers nothing
      for (const x of xs) {
        const reg = noonInstants([x], (ms) => ym(msToJd(ms)))[0]
        expect(boundarySaid(msToJd(x.at), shift, ym)).toBe(reg ? reg.rangeSaid : `in ${ym(msToJd(x.earliest))}`)
      }
      // the spoken list's period lines under the seed: nothing found; with the known time's dates: found
      const lines = (span: (s: number, e: number) => string): string =>
        spokenLines({
          x: X,
          ref: 'moon',
          forced: null,
          unknownBirth: null,
          unsure: null,
          xOpen: false,
          chain: [],
          linkOf: null,
          rows: [m, a, null],
          rungs: ['label', 'label', 'mid'],
          win,
          birth: tree.jdBirthUt,
          transitsTo: transitsEnd(tree.jdBirthUt),
          relation: () => ({ n: 1, glyph: null, open: false }),
          drawnGlyphs: new Set(),
          stack: null,
          lanes: { Ju: [], Sa: [] },
          bracket: [],
          uWithin: null,
          seedSpread: null,
          rate: null,
          rateVaries: null,
          balance: null,
          ...NO_LAYERS,
          fmt: { name: (g) => g, path: (p) => p.key, date, span, sign: (k) => `S${k}`, graha: (g) => g },
        }).join('\n')
      expect(scanInstants(lines((s, e) => spanSaid(s, e, date, shift, ym)), scan)).toEqual([])
      expect(scanInstants(lines((s, e) => spanSaid(s, e, date, null, ym)), scan).length).toBeGreaterThan(0)
      n++
    }
    expect(n).toBeGreaterThan(0)
  }, 120_000)

  /**
   * R-K, IN-river §8 (review 1 items 1, 8, 15): the river's companions mark the same dates. The period inspector, on
   * the working seed's own tree (E2E Chennai 1987, time unknown): its Starts and Ends in the shared Varies mark, titled
   * with the range the engine's ends give (`boundaryVary`), and every instant of its derivation too; the same period
   * with the time known marks none.
   */
  it('under a picked seed the period inspector’s Starts, Ends and derivation are marked Varies, the range in the title; a known time marks none (R-K, IN-river §8)', async () => {
    type El = ReturnType<typeof createElement>
    const SRC = '../../../src/renderer/src/'
    const { AppProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { PeriodInspector } = (await import(/* @vite-ignore */ SRC + 'components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const D = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as {
      dashaZone: (c: ChartResult) => unknown
      dashaDate: (jd: number, z: unknown, d: typeof DEFAULT_DISPLAY_SETTINGS) => string
      dashaDateTime: (jd: number, z: unknown, d: typeof DEFAULT_DISPLAY_SETTINGS, seconds?: boolean, birth?: unknown) => string
      birthAnchor: (c: ChartResult, t: DashaTree, z: unknown) => unknown
    }
    const render = (c: ChartResult, p: DashaPeriod): string =>
      renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: c.settings, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(PeriodInspector, { chart: c, p }) }))
    const natal = computeChart(states.unknownTime!.input, mergeCalcSettings({}))
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const row = st.rows.find((r) => r.working)!
    const tree = natal.dashas.vimshottari
    const shift = seedShift(tree.periods[0]!.endJdUt, row.c.md1EndEarliest, row.c.md1EndLatest)!
    const zone = D.dashaZone(natal)
    const p = tree.periods.find((q) => !q.zeroLength && q.startJdUt > tree.jdBirthUt)!
    const html = render(natal, p)
    const mark = (dt: string): { title: string; text: string } | null => {
      const m = new RegExp(`<dt>${dt}</dt><dd><span class="num"><span class="vy" title="([^"]*)">([^<]*)<span class="visually-hidden sr-text">, varies with birth time</span></span></span>`).exec(html)
      return m ? { title: m[1]!, text: m[2]! } : null
    }
    for (const [dt, jd] of [['Starts', p.startJdUt], ['Ends', p.endJdUt]] as const) {
      const m = mark(dt)
      expect(m, dt).not.toBeNull()
      expect(m!.text).toBe(D.dashaDateTime(jd, zone, DEFAULT_DISPLAY_SETTINGS, false, D.birthAnchor(natal, tree, zone)))
      expect(m!.title).toBe(`The birth time is unknown: over the span of seed ${pointName(row.c.seedLord as PlanetId, 'iast')} this boundary falls between ${D.dashaDate(jd + shift[0], zone, DEFAULT_DISPLAY_SETTINGS)} and ${D.dashaDate(jd + shift[1], zone, DEFAULT_DISPLAY_SETTINGS)}, and it changes with the birth time.`)
    }
    // the derivation: its MD step's two instants
    const why = /<ol class="why">([\s\S]*?)<\/ol>/.exec(html)?.[1] ?? ''
    expect(why.split(', varies with birth time').length - 1).toBeGreaterThanOrEqual(2)
    // the time known: no mark
    const known = computeChart({ ...states.unknownTime!.input, timeKnown: true }, mergeCalcSettings({}))
    const kp = known.dashas.vimshottari.periods.find((q) => !q.zeroLength && q.startJdUt > known.dashas.vimshottari.jdBirthUt)!
    expect(render(known, kp)).not.toContain(', varies with birth time</span></span></span>')
  }, 120_000)
})

/**
 * R-K, W8, IN-river §8 (S18 port-C review 2 items 1, 2, 3 and 13; provenance: engine-derived). E15-V02, New Delhi
 * 2025-10-08, time unknown: the Viṃśottarī seed Budha (the Moon in Revatī, 00:00 to 01:28 IST) and its tree, the
 * engine's chart at the seed's birth. Over the seed's span every boundary moves by one shift, from the engine's earliest
 * first mahādaśā end less the tree's to its latest less the tree's (`seedShift`), and every value worked out from the
 * boundaries (an age, a phase, a countdown, a share, now's place) only moves on with it, so its forms at the shift's two
 * ends hold every form between. The working is in the tests: each mark is held against what the shift's two ends do to
 * the boundary, read from the dates themselves, and the same tree with the time known marks none.
 */
describe('Bhāva River companions: what a picked seed’s boundaries move (R-K, W8)', () => {
  type El = ReturnType<typeof createElement>
  type V = { id: string; input: { place: { lat: number; lon: number; elevation: number; tz: string }; date: string } }
  const E15 = JSON.parse(readFileSync(resolve('test/fixtures/external/E15.json'), 'utf8')) as { vectors: V[] }
  const v = E15.vectors.find((q) => q.id === 'E15-V02')!
  const [yy, mm, dd] = v.input.date.split('-').map(Number) as [number, number, number]
  const input: ChartInput = { name: 'E15-V02', dateTime: { year: yy, month: mm, day: dd, hour: 12, minute: 0, second: 0 }, place: { name: 'E15-V02', ...v.input.place }, timeMode: 'zone', timeKnown: false }
  const SRC = '../../../src/renderer/src/'
  /** The seed Budha's tree, its shift and the components, once. */
  const setup = async () => {
    const s = mergeCalcSettings({})
    const natal = computeChart(input, s, { sensitivity: false })
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const me = st.rows.find((r) => r.c.seedLord === 'Me')!
    const cand = computeChart(candidateInput(natal, me.at), s, { sensitivity: false })
    const tree = cand.dashas.vimshottari
    const shift = seedShift(tree.periods.find((p) => !p.zeroLength)!.endJdUt, me.c.md1EndEarliest, me.c.md1EndLatest)!
    const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
      NowProvider: (p: { fixedJd?: number; children: El }) => El
    }
    const D = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as {
      DashaTreeGrid: (p: Record<string, unknown>) => El
      notePeriodChart: (p: DashaPeriod, c: ChartResult) => void
      dashaZone: (c: ChartResult) => LanesInput['zone']
      dashaDate: (jd: number, z: unknown, d: typeof DEFAULT_DISPLAY_SETTINGS) => string
      dashaDateTime: (jd: number, z: unknown, d: typeof DEFAULT_DISPLAY_SETTINGS, seconds?: boolean, birth?: unknown) => string
      birthAnchor: (c: ChartResult, t: DashaTree, z: unknown) => unknown
      boundaryVary: (row: unknown, tree: DashaTree, zone: unknown, display: typeof DEFAULT_DISPLAY_SETTINGS, mode: LabelMode) => { range: (jd: number) => readonly [string, string] } | null
      spokenPeriod: (p: DashaPeriod, zone: unknown, display: typeof DEFAULT_DISPLAY_SETTINGS, birth?: unknown, vary?: unknown) => string
    }
    const { PeriodInspector } = (await import(/* @vite-ignore */ SRC + 'components/DashaInspector' + '.tsx')) as { PeriodInspector: (p: { chart: ChartResult; p: DashaPeriod }) => El }
    const wrap = (children: El, now: number): string => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NowProvider, { fixedJd: now, children }) }))
    return { s, natal, me, cand, tree, shift, D, PeriodInspector, wrap }
  }
  /** The shared Varies mark's title for a value worked out from the boundaries (Dasha.tsx `boundaryVary` `derived`). */
  const derived = (lo: string, hi: string, what = 'it'): string => `The birth time is unknown: over the span of seed Budha ${what} is ${lo} at the earliest boundaries and ${hi} at the latest, and it changes with the birth time.`
  const SR = '<span class="visually-hidden sr-text">, varies with birth time</span>'
  /** A period's phase with every boundary moved d days, from its dates alone. */
  const phase = (p: DashaPeriod, d: number): 'past' | 'running' | 'still to come' => (p.endJdUt + d <= NOW ? 'past' : p.startJdUt + d <= NOW ? 'running' : 'still to come')

  /**
   * The River's card server-rendered as the Daśā view mounts it under a picked seed: `chart` is the seed's birth (the tab's
   * chart itself for the working moment's seed), `natal` the tab's unknown-time chart. Its title note (the rate ends every
   * rung; before the room is read, the last rung stands), the shared Varies mark in it (title, figure, spoken words) or
   * null, and the spoken list's first line, its tags dropped.
   */
  const seedCard = async (natal: ChartResult, chart: ChartResult, s: CalcSettings): Promise<{ note: string; mark: { title: string; fig: string; sr: string } | null; summary: string }> => {
    const { AppProvider, NowProvider } = (await import(/* @vite-ignore */ SRC + 'state' + '.tsx')) as {
      AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El
      NowProvider: (p: { fixedJd?: number; children: El }) => El
    }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ SRC + 'shell/workspace' + '.tsx')) as { WorkspaceProvider: (p: { children: El }) => El }
    const { BhavaRiver } = (await import(/* @vite-ignore */ SRC + 'instruments/river/BhavaRiver' + '.tsx')) as { BhavaRiver: (p: Record<string, unknown>) => El }
    const D = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as { dashaZone: (c: ChartResult) => unknown; birthAnchor: (c: ChartResult, t: DashaTree, z: unknown) => unknown }
    const tree = chart.dashas.vimshottari
    const zone = D.dashaZone(chart)
    const river = createElement(BhavaRiver, { chart, natal, tabId: null, tree, childrenOf: (p: DashaPeriod) => p.children, load: async () => undefined, selected: null, onSelect: () => undefined, now: NOW, zone, birth: D.birthAnchor(chart, tree, zone), bodyRoom: null })
    const html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: s, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(NowProvider, { fixedJd: NOW, children: createElement(WorkspaceProvider, { children: river }) }) }))
    const note = /<span class="inst-note">([\s\S]*?)<\/span><span class="inst-grow">/.exec(html)?.[1] ?? ''
    const m = /<span class="vy" title="([^"]*)">([^<]*)<span class="visually-hidden sr-text">([^<]*)<\/span><\/span>/.exec(note)
    const first = /class="visually-hidden inst-spoken"><li>([\s\S]*?)<\/li>/.exec(html)?.[1] ?? ''
    return { note, mark: m ? { title: m[1]!, fig: m[2]!, sr: m[3]! } : null, summary: first.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'") }
  }

  it('C145: the header’s rate is drawn in the Varies mark under seed Ketu, whose least and greatest over its span print otherwise at one place (−2.0 and −1.9), its title and spoken words naming the birth and the range; plain under Śukra (−5.7 at both ends)', async () => {
    const { s, natal } = await setup()
    const Dr = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as {
      seedRate: (row: Pick<DashaCandidateRow, 'c'> | null, system: string, text: (x: number) => string) => { open: boolean; ends: readonly [string, string] | null } | null
    }
    // the header's figure: signed, one place, truncated
    expect([-3.846, -2.003844, -1.997154, 0.25].map(rateFigure)).toEqual(['−3.8', '−2.0', '−1.9', '+0.2'])
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const [budha, ketu, sukra] = st.rows
    expect([budha, ketu, sukra].map((r) => String(r!.c.seedLord))).toEqual(['Me', 'Ke', 'Ve'])
    expect([budha, ketu, sukra].map((r) => r!.working)).toEqual([false, true, false])
    // UT-6.5 vector (pyswisseph, derived): Ketu −2.003844 to −1.997154, Budha −4.851223 to −4.848668, Śukra −5.726357 to
    // −5.726023
    expect(Dr.seedRate(ketu!, 'vimshottari', rateFigure)).toEqual({ open: true, ends: ['−2.0', '−1.9'] })
    expect(Dr.seedRate(budha!, 'vimshottari', rateFigure)).toEqual({ open: false, ends: ['−4.8', '−4.8'] })
    expect(Dr.seedRate(sukra!, 'vimshottari', rateFigure)).toEqual({ open: false, ends: ['−5.7', '−5.7'] })
    // The drawn card under the working seed Ketu: the rate's figure and unit in the mark, its title the birth and the
    // range, a screen reader hearing that it varies, and the summary giving the range after the rate.
    const ke = await seedCard(natal, natal, s)
    expect(rateFigure(natal.dashas.vimshottari.seedSensitivity!.daysPerMinute)).toBe('−2.0')
    expect(ke.mark).toEqual({
      title: 'The birth time is unknown: this is the value for a birth at 2025-10-08 12:00, the working moment, in the span of seed Ketu, and it changes with the birth time; over that span it is between −2.0 d per +1 min and −1.9 d per +1 min.',
      fig: '−2.0 d per +1 min',
      sr: ', varies with birth time',
    })
    expect(ke.note).toContain('boundaries move <span class="vy"')
    expect(ke.summary).toContain("At that birth boundaries move −2.0 d per +1 min, varying with the birth time over the seed's span, between −2.0 and −1.9 d per +1 min.")
    // Under seed Śukra (its own birth, the middle of its span): the same rate, plain, and the summary says it alone.
    const ve = await seedCard(natal, computeChart(candidateInput(natal, sukra!.at), s, { sensitivity: false }), s)
    expect(ve.mark).toBeNull()
    expect(ve.note).not.toContain('class="vy"')
    expect(ve.note).toContain('boundaries move −5.7 d per +1 min')
    expect(ve.summary).toContain('At that birth boundaries move −5.7 d per +1 min. ')
    expect(ve.summary).not.toContain('varying with the birth time over the seed')
  })

  it('C150: under a year that is not linear the engine gives no range, so the rate is marked under every seed with a span, and its title says the range is not worked out under that year, named as Settings names it (C158)', async () => {
    const Dr = (await import(/* @vite-ignore */ SRC + 'components/Dasha' + '.tsx')) as {
      seedRate: (row: Pick<DashaCandidateRow, 'c'> | null, system: string, text: (x: number) => string) => { open: boolean; ends: readonly [string, string] | null } | null
    }
    const year = { calendarYear: '“Calendar years (birth anniversaries)”', trueSolarSidereal: '“True solar return”' } as const
    for (const y of ['calendarYear', 'trueSolarSidereal'] as const) {
      const s = mergeCalcSettings({ dasha: { dasha: { yearLength: y } } } as Parameters<typeof mergeCalcSettings>[0])
      const natal = computeChart(input, s, { sensitivity: false })
      const st = dashaCandidateState(natal, 'vimshottari')
      if (st.kind !== 'choose') throw new Error(st.kind)
      const [, ketu, sukra] = st.rows
      expect([ketu, sukra].map((r) => [String(r!.c.seedLord), r!.c.sensitivityRange]), y).toEqual([['Ke', null], ['Ve', null]])
      expect(Dr.seedRate(sukra!, 'vimshottari', rateFigure), y).toEqual({ open: true, ends: null })
      for (const [row, chart, birth] of [
        [ketu!, natal, '12:00, the working moment, in the span of seed Ketu'],
        [sukra!, computeChart(candidateInput(natal, sukra!.at), s, { sensitivity: false }), '23:22, the middle of the span of seed Śukra'],
      ] as const) {
        const card = await seedCard(natal, chart, s)
        const fig = `${rateFigure(chart.dashas.vimshottari.seedSensitivity!.daysPerMinute)} d per +1 min`
        expect(card.mark, `${y} ${String(row.c.seedLord)}`).toEqual({
          title: `The birth time is unknown: this is the value for a birth at 2025-10-08 ${birth}, and it changes with the birth time; its range over that span is not worked out under the Daśā year length ${year[y]}.`,
          fig,
          sr: ', varies with birth time',
        })
        expect(card.summary).toContain(`At that birth boundaries move ${fig}, varying with the birth time over the seed's span. `)
      }
    }
  })

  it('the tree marks the Age at start, the Status and now’s place exactly where the seed’s shift changes them; the time known marks none (review 2 items 1 and 13)', async () => {
    const { natal, me, cand, tree, shift, D, wrap } = await setup()
    // the engine's shift over seed Budha's span: −214.47 to +213.37 d (427.84 d, the 17 years of Revatī's 13°20′ over the
    // Moon's last 0.92° in it)
    expect([shift[0].toFixed(2), shift[1].toFixed(2)]).toEqual(['-214.47', '213.37'])
    const grid = (c: ChartResult, birthChart: ChartResult, t: DashaTree, seed: ReturnType<typeof seedMoon> | null): Map<string, string> => {
      const rows = flattenTree(t, new Set(t.periods.map(periodId)), (p) => p.children)
      const running = runningChain(t.periods, NOW, (p) => p.children, 2).map(periodId)
      const html = wrap(createElement(D.DashaTreeGrid, { chart: c, birthChart, seed, tree: t, rows, now: NOW, zone: D.dashaZone(birthChart), running, selectedId: null, label: 'periods', onToggle: () => undefined, onSelect: () => undefined, scroll: [] }), NOW)
      return new Map([...html.matchAll(/<tr [^>]*data-id="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [m[1]!, m[2]!]))
    }
    const html = grid(natal, cand, tree, seedMoon(natal, me))
    const periods = tree.periods.flatMap((p) => [p, ...(p.children ?? [])])
    expect(html.size).toBe(periods.length)
    let ages = 0
    let stats = 0
    let ticks = 0
    for (const p of periods) {
      const row = html.get(periodId(p))!
      const at = `${p.path.join('/')}`
      const cells = [...row.matchAll(/<td role="gridcell"( class="([^"]*)")?[^>]*>([\s\S]*?)<\/td>/g)]
      // Age at start (the fourth `num` cell, after Start, End and Duration): marked wherever the later end of the shift
      // puts the start after the birth (a 427-day shift changes any age, or the words `before birth`)
      const age = cells.filter((c) => c[2] === 'num')[3]![3]!
      const ageVaries = p.startJdUt + shift[1] >= tree.jdBirthUt
      expect(age.includes(' vy"') || age.startsWith('<span class="vy"'), `${at} age ${age}`).toBe(ageVaries)
      if (ageVaries) expect(age, at).toContain(SR)
      ages += ageVaries ? 1 : 0
      // Status: marked where the period's phase differs at the shift's ends, or where it is still to come at both
      // (its countdown moves with the start); a period past at both ends, or running at both, is plain
      const st = cells.find((c) => /class="(stt|nowtag)/.test(c[3]!))![3]!
      const [p0, p1] = [phase(p, shift[0]), phase(p, shift[1])]
      const stVaries = p0 !== p1 || p0 === 'still to come'
      expect(/class="stt[^"]*\bvy\b/.test(st), `${at} status ${p0}/${p1} ${st}`).toBe(stVaries)
      if (p0 !== p1) expect(st, at).toContain(`title="${derived(p0, p1, 'this period')}"`)
      stats += stVaries ? 1 : 0
      // now's place within the parent: a tick on a running period's bar, dotted where its whole percent at the ends
      // differs (the parent moves with it, so only now's place within them moves)
      const bar = cells.find((c) => c[3]!.includes('span-bar'))![3]!
      const parent = p.level === 1 ? [tree.periods[0]!.startJdUt, tree.periods[tree.periods.length - 1]!.endJdUt] : [tree.periods.find((q) => (q.children ?? []).includes(p))!.startJdUt, tree.periods.find((q) => (q.children ?? []).includes(p))!.endJdUt]
      const place = (d: number): string => (p.startJdUt + d <= NOW && NOW < p.endJdUt + d ? String(Math.floor(Math.round(((NOW - parent[0]! - d) / (parent[1]! - parent[0]!)) * 1000) / 10)) : 'out')
      const tick = /<b /.test(bar)
      expect(tick, `${at} tick`).toBe(p.startJdUt <= NOW && NOW < p.endJdUt)
      const tickVaries = tick && place(shift[0]) !== place(shift[1])
      expect(bar.includes('class="vy-tick"'), `${at} tick ${place(shift[0])} ${place(shift[1])}`).toBe(tickVaries)
      ticks += tickVaries ? 1 : 0
    }
    // the counts, engine-derived, of the 100 rows (10 MDs, 90 ADs): the age of every row but the first mahādaśā and its 9
    // antardaśās, which start before the birth at either end; the status of every row but those 10, past at both ends,
    // and Ketu's MD, running at both; the ticks of Ketu's MD and Ketu–Śukra's AD, the two running periods
    expect([ages, stats, ticks]).toEqual([90, 89, 2])
    // the time known (the seed's birth, 00:43 IST, entered as known): the same tree, nothing marked
    const known = computeChart({ ...input, dateTime: { ...input.dateTime, hour: 0, minute: 43 }, timeKnown: true }, mergeCalcSettings({}))
    const plain = grid(known, known, known.dashas.vimshottari, null)
    expect(plain.size).toBe(periods.length)
    for (const [id, row] of plain) expect(/class="[^"]*\bvy(-tick)?\b|varies with birth time/.test(row), id).toBe(false)
  }, 120_000)

  it('the period inspector marks NOW, the countdowns, % elapsed, Remaining and the bar where the seed’s shift changes them, each titled with its two ends; the time known marks none (review 2 items 1 and 13)', async () => {
    const { natal, cand, tree, shift, D, PeriodInspector, wrap } = await setup()
    const zone = D.dashaZone(cand)
    const cd = (jd: number): string => formatCountdown(NOW, jd, zone, { yearsMonths: true }).text
    const share = (p: DashaPeriod, d: number): string => `${formatPercent(elapsedFraction(NOW, p.startJdUt + d, p.endJdUt + d) ?? 0)} elapsed`
    const left = (p: DashaPeriod, d: number): string => formatLeft(NOW, p.endJdUt + d, zone) ?? 'none'
    const head = (h: string): string => h.slice(0, h.indexOf('</section>'))
    // Ketu's MD runs at both ends of the shift (it starts 2026-05-10, 2026-12-09 at the latest): NOW plain; its Ends
    // countdown, share, Remaining and bar marked. Ketu–Śukra's AD runs at the earlier end and is still to come at the
    // later: NOW marked too
    const md = tree.periods.find((p) => p.key === 'Ke')!
    const ad = (md.children ?? []).find((p) => p.key === 'Ve')!
    for (const [p, nowVaries] of [[md, false], [ad, true]] as const) {
      expect([phase(p, 0), phase(p, shift[0]), phase(p, shift[1])], p.path.join('/')).toEqual(nowVaries ? ['running', 'running', 'still to come'] : ['running', 'running', 'running'])
      D.notePeriodChart(p, cand)
      const h = head(wrap(createElement(PeriodInspector, { chart: natal, p }), NOW))
      const at = p.path.join('/')
      expect(h.includes(`<span class="nowtag"><span><span class="vy" title="${derived('running', 'still to come', 'this period')}">NOW${SR}</span></span></span>`), `${at} NOW`).toBe(nowVaries)
      expect(h.includes('<span class="nowtag">NOW</span>'), `${at} NOW plain`).toBe(!nowVaries)
      expect(h, `${at} Ends`).toContain(`<span class="t3 num cd vy" title="${derived(cd(p.endJdUt + shift[0]), cd(p.endJdUt + shift[1]))}">${cd(p.endJdUt)}${SR}</span>`)
      expect(h, `${at} share`).toContain(`<span class="t3 num vy" title="${derived(share(p, shift[0]), share(p, shift[1]))}">${share(p, 0)}${SR}</span>`)
      expect(h, `${at} Remaining`).toContain(`<span class="num vy" title="${derived(left(p, shift[0]), left(p, shift[1]))}">${left(p, 0)}${SR}</span>`)
      expect(h, `${at} bar`).toContain(`class="mbar vy-bar" role="img" aria-label="${share(p, 0)}, varies with birth time" title="${derived(share(p, shift[0]), share(p, shift[1]))}"`)
    }
    // the time known: the same periods, nothing in the head marked
    const known = computeChart({ ...input, dateTime: { ...input.dateTime, hour: 0, minute: 43 }, timeKnown: true }, mergeCalcSettings({}))
    const kmd = known.dashas.vimshottari.periods.find((p) => p.key === 'Ke')!
    for (const p of [kmd, (kmd.children ?? []).find((q) => q.key === 'Ve')!]) {
      const h = head(wrap(createElement(PeriodInspector, { chart: known, p }), NOW))
      expect(h, p.path.join('/')).toContain('elapsed')
      expect(/class="[^"]*\bvy(-bar)?\b|varies with birth time/.test(h), p.path.join('/')).toBe(false)
    }
  }, 120_000)

  it('a period said after a key moves the focus gives each end as the dates the seed’s span moves it between; the time known says its instants (review 2 items 3 and 12)', async () => {
    const { me, cand, tree, shift, D } = await setup()
    const zone = D.dashaZone(cand)
    const display = DEFAULT_DISPLAY_SETTINGS
    const vary = D.boundaryVary(me, tree, zone, display, 'iast')!
    const birth = D.birthAnchor(cand, tree, zone)
    const ad = (tree.periods.find((p) => p.key === 'Ke')!.children ?? []).find((p) => p.key === 'Ve')!
    const date = (jd: number): string => D.dashaDate(jd, zone, display)
    expect(D.spokenPeriod(ad, zone, display, birth, vary)).toBe(`Antardaśā Ketu, Venus: starting between ${date(ad.startJdUt + shift[0])} and ${date(ad.startJdUt + shift[1])}, ending between ${date(ad.endJdUt + shift[0])} and ${date(ad.endJdUt + shift[1])}`)
    expect(D.spokenPeriod(ad, zone, display, birth)).toBe(`Antardaśā Ketu, Venus: ${D.dashaDateTime(ad.startJdUt, zone, display, false, birth)} to ${D.dashaDateTime(ad.endJdUt, zone, display, false, birth)}`)
  }, 120_000)

  it('the Periods lanes draw a zoomed lane’s date in the Varies mark where the seed’s shift changes it, its dotted rule under the date alone and inside the lane; plain without a seed (review 2 items 2 and 7)', async () => {
    const { cand, tree, shift, D } = await setup()
    const zone = D.dashaZone(cand)
    const md = tree.periods.find((p) => p.key === 'Ke')!
    const lanesIn = (sh: readonly [number, number] | null): LanesInput => ({
      W: 1100,
      now: NOW,
      jdBirth: tree.jdBirthUt,
      zone,
      lanes: [
        { periods: tree.periods, t0: tree.periods[0]!.startJdUt, t1: tree.periods[tree.periods.length - 1]!.endJdUt, gutter: ['Life', 'Mahādaśā'] },
        { periods: md.children ?? [], t0: md.startJdUt, t1: md.endJdUt, gutter: ['Ke MD', 'Antardaśā'] },
      ],
      forms: (p) => [String(p.key)],
      title: (p) => `${String(p.key)} AD`,
      preTitle: () => 'Before birth',
      nowText: 'now 2026-12-11 05:30',
      nowYear: '2026',
      measure: (t, px, w) => measure(t, px, w),
      shift: sh,
    })
    const out = layoutLanes(lanesIn(shift))
    expect(out.errors).toEqual([])
    const rows = out.prims.flatMap((q) => (q.k === 'label' ? q.rows : []))
    const dates = rows.filter((r) => r.cls.split(' ').includes('seg-d'))
    expect(dates.length).toBeGreaterThan(0)
    const rules = out.prims.filter((q): q is Extract<typeof q, { k: 'line' }> => q.k === 'line' && q.cls === 'seg-vy')
    const bottoms = out.prims.filter((q): q is Extract<typeof q, { k: 'line' }> => q.k === 'line' && q.cls === 'lane-o' && q.y1 === q.y2).map((q) => q.y1)
    // a 427-day shift moves every AD's month: every date of the zoomed lane marked, one rule under each, 1 px or more
    // clear of its lane's bottom edge (the labels stand LANE_VY_LIFT higher)
    for (const d of dates) {
      expect(d.cls, d.text).toBe('seg-d vy')
      const w = measure(d.text, 10, 400)
      const rule = rules.find((r) => Math.abs(r.x1 - d.x) < 0.06 && Math.abs(r.x2 - (d.x + w)) < 0.06)
      expect(rule, d.text).toBeDefined()
      const below = Math.min(...bottoms.filter((y) => y > rule!.y1))
      expect(below - rule!.y1, d.text).toBeGreaterThanOrEqual(1)
    }
    expect(rules.length).toBe(dates.length)
    // no seed: the same dates plain, no rule, the labels LANE_VY_LIFT lower
    const known = layoutLanes(lanesIn(null))
    expect(known.errors).toEqual([])
    const kd = known.prims.flatMap((q) => (q.k === 'label' ? q.rows : [])).filter((r) => r.cls.split(' ').includes('seg-d'))
    expect(kd.map((r) => [r.text, r.cls, r.y - LANE_VY_LIFT])).toEqual(dates.map((r) => [r.text, 'seg-d', r.y]))
    expect(known.prims.some((q) => q.k === 'line' && q.cls === 'seg-vy')).toBe(false)
  }, 120_000)
})

/**
 * W8 / R-K vector (provenance: engine-derived): Chennai 2025-08-17, time unknown. The Viṃśottarī seed Sūrya spans JD
 * 2460904.2708–2460904.4645 (00:00–04:39 IST) and its UT-6.4 keys leave only `bodies.Su.sign` open. The engine's own
 * charts at three moments of the span are the working: every lord's link to X = 10 from Candra (the Moon held in
 * Vṛṣabha, so X is Kumbha, L_X Śani) but the Sun's is the same at all three, and the Sun's changes; every MD–AD count
 * without the Sun is the same, and counts with it change.
 */
describe('Bhāva River: only what the birth time can change is marked (W8, R-K)', () => {
  const input: ChartInput = { ...states.unknownTime!.input, name: 'River W8 Chennai 2025-08-17', dateTime: { year: 2025, month: 8, day: 17, hour: 12, minute: 0, second: 0 }, timeKnown: false }
  it('seed Sūrya: the Sun’s links and its MD–AD counts are open, every other link and count certain, as the engine’s charts across the span show', () => {
    const settings = mergeCalcSettings({})
    const natal = computeChart(input, settings)
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const row = st.rows.find((r) => r.c.seedLord === 'Su')!
    expect(row.c.utWindow.start).toBeCloseTo(2460904.2708, 4)
    expect(row.c.utWindow.end).toBeCloseTo(2460904.4645, 4)
    const cand = computeChart(candidateInput(natal, row.at), settings, { sensitivity: false })
    const ro = riverOpen(cand, natal, 'moon')
    expect(ro.row?.id).toBe(row.id)
    expect(ro.open).toEqual({ ref: false, signs: ['Su'] })
    const at = (t: number): ChartResult => computeChart(candidateInput(natal, t), settings, { sensitivity: false })
    const moments = [row.c.utWindow.start + 5 / 1440, row.at, row.c.utWindow.end - 4 / 1440].map(at)
    const houses = moments.map((c) => bhavaLinks({ input: c.input, settings, reference: 'moon' }).houses[X - 1]!)
    const house10 = bhavaLinks({ input: cand.input, settings, reference: 'moon' }).houses[X - 1]!
    expect([house10.sign, house10.lord]).toEqual([10, 'Sa'])
    const open = PLANET_IDS.filter((g) => linkOpen(house10, g, ro.open))
    expect(open).toEqual(['Su'])
    for (const g of PLANET_IDS) {
      const seen = new Set(houses.map((h) => JSON.stringify(linkFor(h, g))))
      if (!open.includes(g)) expect(seen.size, `${g}'s link is the same over the span`).toBe(1)
    }
    expect(new Set(houses.map((h) => JSON.stringify(linkFor(h, 'Su')))).size).toBeGreaterThan(1)
    // the relation strip: a count with the Sun is open (and some change), one without it the same at every moment
    const [m, a] = treeLevels(cand.dashas.vimshottari, periodId)
    let flips = 0
    for (const p of a) {
      const counts = new Set(moments.map((c) => relationOf(p.parent!.key, p.key, (g) => c.bodies[g].sign).n))
      if (relationOpen(p.parent!.key, p.key, ro.open)) flips += counts.size > 1 ? 1 : 0
      else expect(counts.size, `${p.parent!.key} › ${p.key}`).toBe(1)
    }
    expect(flips).toBeGreaterThan(0)
    expect(m.length).toBeGreaterThan(0)
    // nothing open: nothing marked
    expect(PLANET_IDS.some((g) => linkOpen(house10, g, NOTHING_OPEN))).toBe(false)
  }, 60_000)

  it('the drawing dots only an open lord’s bodies and marks only an open count, its title and spoken line saying it varies', () => {
    const b = build(W1440, 'AD')
    const open = (g: PlanetId): boolean => g === 'Ve'
    const scene = riverBase({ ...b.input, open, relation: (p) => {
      const r = relationOf(p.parent!.key, p.key, (g) => chart.bodies[g].sign)
      const o = relationOpen(p.parent!.key, p.key, { ref: false, signs: ['Ve'] })
      return { ...r, open: o, title: o ? 'varies with the birth time' : 'x' }
    } }, measure)
    const segs = scene.static.filter((s): s is Extract<Mark, { t: 'rect' }> => s.t === 'rect' && (s.cls === 'inst-seg-a' || s.cls === 'inst-seg-b') && s.data?.id !== undefined)
    const under = (x0: number, x1: number, y: number): RPeriod['key'] | undefined => segs.find((s) => s.y + G.LB === y && s.x <= x0 + 1.5 && x1 - 1.5 <= s.x + s.w)?.data!.key as PlanetId | undefined
    const dots = lines(scene, 'br-perf').concat(lines(scene, 'br-dot').filter((l) => !l.cls.includes('br-dot-r')))
    expect(dots.length).toBeGreaterThan(0)
    for (const d of dots) expect(under(Math.min(d.p0[0], d.p1[0]), Math.max(d.p0[0], d.p1[0]), Math.floor(d.p0[1] - (d.cls.includes('br-perf') ? G.PZ / 2 : 0.75)))).toBe('Ve')
    const glyphs = scene.static.filter((s) => s.cls === 'br-rel-f' || s.cls === 'br-rel-o')
    const marked = lines(scene, 'br-rel-v')
    expect(marked.length).toBe(glyphs.filter((g) => g.data?.open === 1).length)
    for (const g of glyphs) {
      const p = ad.find((q) => q.id === g.data!.id)!
      expect(g.data?.open === 1, `${p.parent!.key} › ${p.key}`).toBe(p.key === 'Ve' || p.parent!.key === 'Ve')
    }
  })

  it('the card’s rows: holds, dṛṣṭi and lord are marked exactly where the engine’s charts across the seed’s span change them (X 3 holds, X 9 dṛṣṭi, X 4 lord), every other row certain', () => {
    const settings = mergeCalcSettings({})
    const natal = computeChart(input, settings)
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const row = st.rows.find((r) => r.c.seedLord === 'Su')!
    const cand = computeChart(candidateInput(natal, row.at), settings, { sensitivity: false })
    const ro = riverOpen(cand, natal, 'moon')
    // the engine's keys: the Sun from Karka (3) into Siṃha (4) within the span
    expect(ro.occ).toEqual([3, 4])
    const ends = ro.reads
    expect(ends.length).toBe(2)
    expect(ends[0]).toBeCloseTo(row.c.utWindow.start + 2 / 86400, 9)
    expect(ends[1]).toBeCloseTo(row.c.utWindow.end - 2 / 86400, 9)
    const linksAt = (t: number): BhavaLinks => bhavaLinks({ input: candidateInput(natal, t), settings, reference: 'moon' })
    const endLinks = ends.map(linksAt)
    const mid = bhavaLinks({ input: cand.input, settings, reference: 'moon' })
    // the working: the engine at twelve instants of the span (as the review's probe read it)
    const N = 12
    const { start, end } = row.c.utWindow
    const over = Array.from({ length: N }, (_, i) => linksAt(start + 1 / 1440 + (i / (N - 1)) * (end - start - 2 / 1440)))
    const marked: string[] = []
    for (let x = 1; x <= 12; x++) {
      const h = mid.houses[x - 1]!
      const co = cardOpen(h, ro, endLinks.map((l) => l.houses[x - 1]!))
      const varies = (f: (hh: BhavaLinkX) => string): boolean => new Set(over.map((l) => f(l.houses[x - 1]!))).size > 1
      expect(co.holds, `X ${x} holds`).toBe(varies((hh) => hh.occupants.join(' ')))
      expect(co.drishti, `X ${x} dṛṣṭi`).toBe(varies((hh) => hh.fullDrishti.join(' ')))
      expect(co.lord, `X ${x} lord`).toBe(varies((hh) => `${hh.lord} ${hh.lordHouse}`))
      for (const k of ['holds', 'drishti', 'lord'] as const) if (co[k]) marked.push(`${x} ${k}`)
    }
    expect(marked).toEqual(expect.arrayContaining(['3 holds', '9 drishti', '4 lord']))
    // the review's cases, drawn plain before: X 3 holds `Me` (`Me Su` then `Me`), X 9 dṛṣṭi `Me` (`Su Me` then `Me`)
    expect(mid.houses[2]!.occupants).toEqual(['Me'])
    expect(mid.houses[8]!.fullDrishti).toEqual(['Me'])
    // X itself open: every row is; nothing open: none is, and no ends are read
    expect(cardOpen(mid.houses[0]!, { open: { ref: true, signs: ['Mo'] }, occ: [] }, null)).toEqual({ lord: true, holds: true, drishti: true })
    expect(cardOpen(mid.houses[0]!, { open: NOTHING_OPEN, occ: [] }, null)).toEqual({ lord: false, holds: false, drishti: false })
    expect(riverOpen(cand, natal, 'moon').unknown).toBe(true)
    // the balance chip: the span moves the first Mahādaśā's end, so the chip carries the Varies mark (as the fact line's)
    expect(seedBalanceOpen(row, 'vimshottari', (jd) => String(Math.floor(jd)))).toBe(true)
    expect(Math.max(...seedSpread(row.c.md1EndEarliest! + 1, row.c.md1EndEarliest, row.c.md1EndLatest)!)).toBeGreaterThan(0)
  }, 120_000)

  /**
   * Review 1 item 5 (provenance: engine-derived, the reviewer's probe): Chennai 2000-01-16, time unknown, the second
   * Viṃśottarī seed (Sūrya, JD 2451559.9859–2451560.2708): only the Moon's sign is open in its span, so X itself is
   * (Ref Candra), and every link and card row was marked. At X = 1 (Meṣa, then Vṛṣabha) the engine at 49 instants of the
   * span keeps the Sun's, the Moon's and the nodes' links, and changes the others' and every card row.
   */
  it('X itself open: each link and card row is marked where DA1 at the seed span’s two ends differs, and the engine across the span agrees (Chennai 2000-01-16, seed Sūrya, X 1: Su Mo Ra Ke certain)', () => {
    const settings = mergeCalcSettings({})
    const natal = computeChart({ ...input, name: 'River X open Chennai 2000-01-16', dateTime: { year: 2000, month: 1, day: 16, hour: 12, minute: 0, second: 0 } }, settings)
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const row = st.rows[1]!
    expect(row.c.seedLord).toBe('Su')
    expect(row.c.utWindow.start).toBeCloseTo(2451559.9859, 4)
    expect(row.c.utWindow.end).toBeCloseTo(2451560.2708, 4)
    const cand = computeChart(candidateInput(natal, row.at), settings, { sensitivity: false })
    const ro = riverOpen(cand, natal, 'moon')
    expect(ro.open).toEqual({ ref: true, signs: ['Mo'] })
    // the Moon the one sign open: each end holds one of X's two signs
    expect(ro.reads).toEqual([row.c.utWindow.start + 2 / 86400, row.c.utWindow.end - 2 / 86400])
    const linksAt = (t: number): BhavaLinks => bhavaLinks({ input: candidateInput(natal, t), settings, reference: 'moon' })
    const mid = bhavaLinks({ input: cand.input, settings, reference: 'moon' })
    const ends = ro.reads.map(linksAt)
    const N = 49
    const { start, end } = row.c.utWindow
    const over = Array.from({ length: N }, (_, i) => linksAt(start + 2 / 86400 + (i / (N - 1)) * (end - start - 4 / 86400)))
    let certain = 0
    for (let x = 1; x <= 12; x++) {
      const h = mid.houses[x - 1]!
      const at = ends.map((l) => l.houses[x - 1]!)
      const varies = (f: (hh: BhavaLinkX) => string): boolean => new Set(over.map((l) => f(l.houses[x - 1]!))).size > 1
      for (const g of PLANET_IDS) {
        const open = linkOpen(h, g, ro.open, at)
        expect(open, `X ${x} ${g}`).toBe(varies((hh) => JSON.stringify(linkFor(hh, g))))
        if (!open) certain++
      }
      const co = cardOpen(h, ro, at)
      expect(co.lord, `X ${x} lord`).toBe(varies((hh) => `${hh.lord} ${hh.lordHouse}`))
      expect(co.holds, `X ${x} holds`).toBe(varies((hh) => [...hh.occupants].sort().join(' ')))
      expect(co.drishti, `X ${x} dṛṣṭi`).toBe(varies((hh) => hh.fullDrishti.join(' ')))
    }
    expect(certain).toBeGreaterThan(0)
    // the review's case: X 1 is Meṣa at the seed's birth and Vṛṣabha by the span's end
    const h1 = mid.houses[0]!
    const at1 = ends.map((l) => l.houses[0]!)
    expect([h1.sign, ...at1.map((e) => e.sign)]).toEqual([0, 0, 1])
    expect(PLANET_IDS.filter((g) => !linkOpen(h1, g, ro.open, at1))).toEqual(['Su', 'Mo', 'Ra', 'Ke'])
    expect(cardOpen(h1, ro, at1)).toEqual({ lord: true, holds: true, drishti: true })
    // the tree's cells and the inspector read the same (`periodLink` with the same instants)
    const suMd = treeLevels(cand.dashas.vimshottari, periodId)[0].find((p) => p.key === 'Su' && p.e > cand.dashas.vimshottari.jdBirthUt)!
    expect(periodLink(h1, 1, suMd.p, cand.dashas.vimshottari.jdBirthUt, ro.open, null, at1)?.open).toBe(false)
    expect(periodLink(h1, 1, suMd.p, cand.dashas.vimshottari.jdBirthUt, ro.open, null, null)?.open).toBe(true)
  }, 120_000)

  /**
   * SCOPE C80 (review 1 item 4; provenance: engine-derived): the E2E Chennai 1987 chart, time unknown, its second
   * Viṃśottarī seed (Budha): X = 2 from Candra (Siṃha) holds Sūrya, Śukra, Maṅgala and Budha, which DA1 lists by
   * longitude (`Su Ve Ma Me` at the seed's birth, `Ve Su Ma Me` in the span's first half). The holds row writes them in
   * graha order, the basis in its title.
   */
  it('C80: under an unknown time the card’s holds row is in graha order (`Su Ma Me Ve`), its title stating the basis; with the time known, DA1’s order', () => {
    const settings = mergeCalcSettings({})
    const natal = computeChart(states.unknownTime!.input, settings)
    const st = dashaCandidateState(natal, 'vimshottari')
    if (st.kind !== 'choose') throw new Error(st.kind)
    const row = st.rows[1]!
    expect(row.c.seedLord).toBe('Me')
    const linksAt = (t: number): BhavaLinkX => bhavaLinks({ input: candidateInput(natal, t), settings, reference: 'moon' }).houses[1]!
    const h = linksAt(row.at)
    expect(h.sign).toBe(4)
    expect(h.occupants).toEqual(['Su', 'Ve', 'Ma', 'Me'])
    expect(linksAt(row.c.utWindow.start + 2 / 86400).occupants).toEqual(['Ve', 'Su', 'Ma', 'Me'])
    expect(holdsOrder(h.occupants, true)).toEqual({ gs: ['Su', 'Ma', 'Me', 'Ve'], basis: 'graha order: birth time unknown' })
    expect(holdsOrder(['Ve', 'Su', 'Ma', 'Me'], true).gs).toEqual(['Su', 'Ma', 'Me', 'Ve'])
    // one graha has no order to state; a known time keeps DA1's
    expect(holdsOrder(['Ju'], true)).toEqual({ gs: ['Ju'], basis: null })
    expect(holdsOrder(h.occupants, false)).toEqual({ gs: h.occupants, basis: null })
  }, 120_000)
})

describe('Bhāva River: the qualified rail (C5), the rail-only cell (W15), the card and the pointer', () => {
  /** The spoken list of a built view, in a label mode (`graha`), with a balance chip. */
  const spokenAt = (b: Built, graha: (g: PlanetId) => string, balance: SpokenInput['balance'] = null): string[] =>
    spokenLines({
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(ad.map((a) => a.id)),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: null,
      rateVaries: null,
      balance,
      ...NO_LAYERS,
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha },
    })

  it('C5 (engine-derived, the reference chart, Ref Lagna): X 10 Ma excepted, Me none, Ju disputed (in X and the 9th lord from it, IR-DA §5 step 3); X 7 Su excepted, Me and Ju disputed; read from the `dusthana` reason’s qualifier', () => {
    const q = (x: number, g: PlanetId): ReturnType<typeof linkFor> => linkFor(links.houses[x - 1]!, g)
    expect([q(10, 'Ma').qual, q(10, 'Me').qual, q(10, 'Ju').qual]).toEqual(['excepted', null, 'disputed'])
    expect([q(7, 'Su').qual, q(7, 'Me').qual, q(7, 'Ju').qual]).toEqual(['excepted', 'disputed', 'disputed'])
    for (const h of links.houses)
      for (const g of PLANET_IDS) {
        const d = h.lords[g]?.reasons.find((r) => r.kind === 'dusthana')
        expect(linkFor(h, g).qual, `X ${h.x} ${g}`).toBe(d?.kind === 'dusthana' ? d.qualifier : null)
      }
    expect(linkCell(q(10, 'Ma'), 10)).toBe('rules · L8 from 10')
    expect(linkSay(q(10, 'Ma'), 10)).toBe('rules 10 and also rules the 8th from 10, excepted (BPHS 34.2–7)')
    expect(linkSay(q(7, 'Ju'), 7)).toBe('has no link to 7 and also rules the 12th from 7, disputed (lordship alone)')
    expect(linkSay(q(10, 'Me'), 10)).toBe('is with the lord of 10 and also rules the 6th from 10')
    // the companions' cell and sentence carry it (the tree's Link column, the inspector's Link rows)
    const maMd = md.find((p) => p.key === 'Ma' && p.e > chart.dashas.vimshottari.jdBirthUt)!
    expect(periodLink(house, X, maMd.p, chart.dashas.vimshottari.jdBirthUt)).toMatchObject({ text: 'rules · L8 from 10', qual: 'excepted' })
    expect(periodLink(house, X, maMd.p, chart.dashas.vimshottari.jdBirthUt)!.say).toContain(qualWords('excepted', false, true))
  })

  it('C54 (engine-derived, IR-DA §5 and §12 item 8(b)): a disputed rail’s words by the entry’s occupies and rules, its reading in the titles by occupies, rules and k; book citations only, no developer id', () => {
    const q = (x: number, g: PlanetId): ReturnType<typeof linkFor> => linkFor(links.houses[x - 1]!, g)
    const own = 'PD 15.1 names a bhāva’s own lord in that bhāva for its good results if the bhāva is free from malefics’ association and aspect, says the same of a malefic that owns the bhāva, and asks that the planet be neither in depression, eclipsed nor in an inimical sign; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is the bhāva’s own lord, in it, and rules the 6th or 12th counted from it.'
    const kona = 'BPHS 34.2–7 says the lord of a koṇa (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and makes the 12th lord’s effects depend on its association; PD 15.5 names the lord of a bhāva’s 6th, 8th or 12th, in that bhāva, for its annihilation, and a benefic’s aspect on such a bhāva for its flourishing. This graha is in the bhāva and, counted from it, rules both its 5th or 9th and its 6th or 12th.'
    const six = 'BPHS 34.2–7 says the lord of a koṇa (the 1st, 5th or 9th) gives auspicious results and the 6th lord evil ones, and this graha is both, counted from the bhāva; BPHS 34’s lines for each Lagna differ, so the rail shows the lordship alone.'
    const twelve = 'BPHS 34.2–7 makes the 12th lord’s effects depend on its association; the rail shows the lordship alone.'
    // the reference chart, Ref Lagna: x = 10 Jupiter in X, not its lord (step 3, the lord of its 5th or 9th); x = 7
    // Jupiter outside it (lordship alone, k = 12)
    expect(q(10, 'Ju')).toMatchObject({ occupies: true, rules: false, rail: 12 })
    expect(linkSay(q(10, 'Ju'), 10)).toBe('occupies 10 and also rules the 12th from 10, disputed (BPHS 34.2–7 against PD 15.5)')
    expect(linkSay(q(7, 'Ju'), 7)).toBe('has no link to 7 and also rules the 12th from 7, disputed (lordship alone)')
    expect(qualReading(q(10, 'Ju'))).toBe(kona)
    expect(qualReading(q(7, 'Ju'))).toBe(twelve)
    expect(qualReading(q(10, 'Ma')), 'an excepted rail has no reading').toBeNull()
    // the polar state: Ref Lagna x = 11 and Ref Candra x = 3, Venus rules X and is in it (step 3, the bhāva's own lord)
    const polar = computeChart(states.polar!.input, mergeCalcSettings({}))
    for (const [ref, x] of [['lagna', 11], ['moon', 3]] as const) {
      const ve = linkFor(bhavaLinks({ input: polar.input, settings: polar.settings, reference: ref }).houses[x - 1]!, 'Ve')
      expect(ve, `${ref} ${x}`).toMatchObject({ occupies: true, rules: true })
      expect(linkSay(ve, x), `${ref} ${x}`).toBe(`rules ${x} and also rules the 6th from ${x}, disputed (PD 15.1 against PD 15.5)`)
      expect(qualReading(ve), `${ref} ${x}`).toBe(own)
    }
    // k = 6 by lordship alone (step 5): x = 5 Mars, X's lord outside it, and x = 1 Jupiter (IR-DA §5's examples)
    for (const [x, g, said] of [[5, 'Ma', 'rules 5'], [1, 'Ju', 'has no link to 1']] as const) {
      expect(linkSay(q(x, g), x), `${x} ${g}`).toBe(`${said} and also rules the 6th from ${x}, disputed (lordship alone)`)
      expect(qualReading(q(x, g))).toBe(six)
    }
    // every disputed rail of both charts, both references: never k = 8, and a reading by occupies, rules and k alone
    const all = [chart, polar].flatMap((c) => (['lagna', 'moon'] as const).flatMap((ref) => bhavaLinks({ input: c.input, settings: c.settings, reference: ref }).houses.flatMap((h) => PLANET_IDS.map((g) => linkFor(h, g)))))
    for (const l of all.filter((l) => l.qual === 'disputed')) {
      expect(l.rail).not.toBe(8)
      expect(qualReading(l)).toBe(l.occupies ? (l.rules ? own : kona) : l.rail === 6 ? six : twelve)
      expect(qualWords('disputed', l.occupies, l.rules)).toBe(!l.occupies ? 'disputed (lordship alone)' : l.rules ? 'disputed (PD 15.1 against PD 15.5)' : 'disputed (BPHS 34.2–7 against PD 15.5)')
    }
    // the legend's disputed key stands for every disputed rail at X: its three words in its title
    for (const w of ['disputed (PD 15.1 against PD 15.5)', 'disputed (BPHS 34.2–7 against PD 15.5)', 'disputed (lordship alone)']) expect(qualKeyTitle('disputed')).toContain(w)
    expect(qualKeyTitle('excepted')).toContain('excepted (BPHS 34.2–7)')
    // the tree's cell and the inspector's row carry the reading (`periodLink`), the drawing's segment title too
    const juMd = md.find((p) => p.key === 'Ju' && p.e > chart.dashas.vimshottari.jdBirthUt)!
    expect(periodLink(house, X, juMd.p, chart.dashas.vimshottari.jdBirthUt)).toMatchObject({ qual: 'disputed', occupies: true, rules: false, reading: kona })
    // no developer id, no section sign in any of the words (C31, C46)
    for (const w of [qualWords('excepted', false, false), qualWords('disputed', true, true), qualWords('disputed', true, false), qualWords('disputed', false, false), qualKeyTitle('disputed'), own, kona, six, twelve]) expect(w).not.toMatch(/§|IR-DA|Q\d/)
  })

  it('C5: a qualified rail is drawn dotted with its ring (titled in words) at each run’s start and a dot clear of it, a plain rail a bar, at every width and zoom', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene } = build(W, z)
        for (const r of rects(scene, 'br-lr')) expect(r.data?.qual, `${W} ${z}`).toBeUndefined()
        const dotted = lines(scene, 'br-dot-r')
        const rings = scene.static.filter((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && m.cls.split(' ').includes('br-lq'))
        for (const c of rings) {
          // its words by the qualifier and the entry's occupies and rules, a disputed ring's reading after them (C31, C54)
          const qv = c.data!.qual as 'excepted' | 'disputed'
          const facts = [true, false].flatMap((occupies) => [true, false].map((rules) => ({ qual: qv, occupies, rules, rail: Number(c.data!.rail) as 6 | 8 | 12 })))
          const said = facts.map((f) => withReading(`The lord ${railSay(f.rail, X, f)}`, f))
          expect(said, `${W} ${z} ${c.title}`).toContain(c.title)
          // the qualifier's shape class, and the link body's (the fade's) on a row's ring
          expect(c.cls, `${W} ${z} ring class`).toBe(`${QUAL_CLS[c.data!.qual as 'excepted' | 'disputed']} br-lb`)
          // the ring at its run's start (centred QUAL_R + 0.5 in), its line's first dot `RING_LEAD` in: at least one dot
          // stands outside the ring's box, 0.99 px clear of its stroke (1 px less the dot's own dash; review 1 item 10:
          // the dots ran under the ring)
          const xa = c.cx - c.r - 0.5
          const on = dotted.find((l) => l.data?.qual === c.data!.qual && Math.abs(l.p0[1] - c.cy) < 1e-9 && Math.abs(l.p0[0] - (xa + RING_LEAD)) < 1e-9)
          expect(!!on, `${W} ${z} ring on its run`).toBe(true)
          expect(on!.p0[0] - RAIL_DOT_R, `${W} ${z} a dot clear of the ring`).toBeGreaterThanOrEqual(c.cx + c.r + 0.5 + 0.99 - 1e-9)
          expect(on!.p1[0], `${W} ${z} the line at least one dot`).toBeGreaterThanOrEqual(on!.p0[0])
        }
        // every qualified run 8 px or wider carries its ring; a narrower one its dots alone
        for (const l of dotted.filter((d) => d.data?.qual)) {
          const ringed = rings.some((c) => Math.abs(c.cy - l.p0[1]) < 1e-9 && Math.abs(c.cx - c.r - 0.5 + RING_LEAD - l.p0[0]) < 1e-9)
          if (!ringed) expect(l.p1[0] - l.p0[0] + 2 * RAIL_DOT_R, `${W} ${z} a ringless qualified run`).toBeLessThan(8)
        }
        if (z === '120 y') expect(rings.filter((c) => c.data!.qual === 'excepted').length, `${W} Ma's rails`).toBeGreaterThan(0)
      }
  })

  it('W15: no Link cell starts with `—` followed by words; a lord with no link whose rail is on is the rail alone (`L8 from 7`)', () => {
    const second = computeChart(states.secondChart!.input, mergeCalcSettings({}))
    let railOnly = 0
    for (const c of [chart, second])
      for (const ref of ['lagna', 'moon'] as const) {
        const L = bhavaLinks({ input: c.input, settings: c.settings, reference: ref })
        for (const h of L.houses)
          for (const g of PLANET_IDS) {
            const l = linkFor(h, g)
            const cell = linkCell(l, h.x)
            expect(cell, `${c.input.name} ${ref} X ${h.x} ${g}`).not.toMatch(/^—./)
            if (!l.why && l.rail) {
              expect(cell).toBe(`L${l.rail} from ${h.x}`)
              expect(linkSay(l, h.x)).toMatch(new RegExp(`^has no link to ${h.x} and also rules the`))
              railOnly++
            }
          }
      }
    expect(railOnly).toBeGreaterThan(0)
    expect(linkCell(linkFor(links.houses[6]!, 'Su'), 7)).toBe('L8 from 7')
  })

  it('±U: the matter-varga row varies where the engine’s sensitivity leaves the varga’s Lagna open (the reference chart, D9 at X 7), and a graha’s sign by its D1 cell', () => {
    const ro = riverOpen(chart, chart, 'lagna')
    const d9 = chart.sensitivity!.facts.find((f) => f.fact === 'lagna' && f.varga === 'D9')!
    expect(d9.status).toBe('unstable')
    const mv7 = links.houses[6]!.matterVarga!
    expect([mv7.varga, mv7.lord, mv7.house]).toEqual(['D9', 'Me', 7])
    expect(matterVargaOpen(mv7, 'lagna', ro)).toBe(true)
    const mv10 = links.houses[9]!.matterVarga!
    const lagnaOpen = (k: VargaKey): boolean => chart.sensitivity!.facts.some((f) => f.fact === 'lagna' && f.varga === k && f.status !== 'stable')
    const cellOpen = (k: VargaKey, g: PlanetId): boolean => (chart.sensitivity!.vargaCells ?? []).some((c) => c.varga === k && c.body === g && c.changes.length > 0)
    expect(matterVargaOpen(mv10, 'lagna', ro)).toBe(lagnaOpen(mv10.varga) || cellOpen(mv10.varga, mv10.lord))
    expect(ro.open.signs).toEqual(PLANET_IDS.filter((g) => cellOpen('D1', g) || (g === 'Mo' && chart.sensitivity!.facts.some((f) => f.fact === 'moonSign' && f.status !== 'stable'))))
    expect(ro.span).toEqual({ start: chart.time.jdUt - 300 / 86400, end: chart.time.jdUt + 300 / 86400 })
  })

  it('the card: a value the birth time can change carries the Varies rule; a qualified rail swatch is dotted with its ring; the DA1 rows wait in the `cardPending` region', () => {
    const b = build(W1440, 'MD')
    const rows: CardRow[] = [
      { k: 'lord', v: 'Ma in 10', sw: 'solid', rail: true, qual: { q: 'excepted', title: qualWords('excepted', false, false) }, vy: true, title: 'lord', data: { pc: 'lord', g: 'Ma' } },
      { k: 'holds', v: 'Ju', sw: 'solid', rail: true, qual: null, title: 'holds', data: { pc: 'holds' } },
    ]
    const sc = riverBase({ ...b.input, card: { ...card, rows, linkRows: null } }, measure)
    const vy = lines(sc, 'br-vy')
    expect(vy.map((l) => l.data?.vy)).toEqual(['lord'])
    const lordText = sc.text.find((t) => t.id === 'pc-v-lord-0')!
    expect(vy[0]!.p0[1]).toBeCloseTo(lordText.y + 3, 9)
    expect([vy[0]!.p0[0], vy[0]!.p1[0]]).toEqual([lordText.box.x0, lordText.box.x1])
    const cardRings = sc.static.filter((m) => m.t === 'circle' && m.cls === `${QUAL_CLS.excepted} ${CARD_SW}` && m.data?.pc === 'lord')
    expect(cardRings.length).toBe(1)
    // the ring's title is the row's qualifier words (C31)
    expect(cardRings[0]!.title).toBe('excepted (BPHS 34.2–7)')
    // the holds row's plain rail: a bar with no data (the river's rails carry theirs)
    expect(rects(sc, 'br-lr').filter((r) => r.data === undefined).length).toBe(1)
    const box = sc.regions.cardPending!
    expect(box.y0).toBeGreaterThan(sc.text.find((t) => t.id === 'pc-v-holds-0')!.box.y1)
    expect(box.y1).toBeLessThanOrEqual(G.axB - 8)
    expect(riverBase({ ...b.input, card: { ...card, rows, linkRows: [] } }, measure).regions.cardPending).toBeUndefined()
  })

  it('the card’s values take the prototype’s weights: a graha list and the SAV figure 600, a `graha in house` phrase in runs (its graha 600, its words 400 in --text-2), a phrase 400; an empty value `—` is the shared None, 400 in its own class (S18 item 70; review 2 item 22)', () => {
    const b = build(W1440, 'MD')
    const rows: CardRow[] = [
      { k: 'lord', v: 'Ma in 10', runs: ['', 'Ma', ' in 10'], sw: 'solid', rail: false, vy: true, title: 'lord', data: { pc: 'lord', g: 'Ma' } },
      { k: 'holds', v: '—', sw: null, rail: false, title: 'holds', data: { pc: 'holds' } },
    ]
    const linkRows: CardRow[] = [
      { k: 'dṛṣṭi', v: '—', sw: null, rail: false, title: 'dṛṣṭi' },
      { k: 'SAV', v: '28', sw: null, rail: false, sav: { v: 28, mean: 28 }, title: 'SAV' },
      { k: 'D10', v: 'L10 Me in 2', runs: ['L10 ', 'Me', ' in 2'], sw: null, rail: false, title: 'D10', data: { pc: 'varga' } },
      { k: 'D9', v: 'varies', sw: null, rail: false, vy: true, title: 'D9' },
    ]
    const sc = riverBase({ ...b.input, card: { ...card, rows, linkRows } }, measure)
    const vals = sc.text.filter((t) => t.id.startsWith('pc-v-'))
    expect(vals.map((t) => [t.text, t.weight, t.cls])).toEqual([
      ['Ma', 600, 'br-pc-v'],
      ['in 10', 400, 'br-pc-v br-pc-r'],
      ['—', 400, 'br-pc-v br-pc-none'],
      ['—', 400, 'br-pc-v br-pc-none'],
      ['28', 600, 'br-pc-v'],
      ['L10', 400, 'br-pc-v br-pc-r'],
      ['Me', 600, 'br-pc-v'],
      ['in 2', 400, 'br-pc-v br-pc-r'],
      ['varies', 400, 'br-pc-v'],
    ])
    // the runs on one baseline from the value column, one word space apart (the page's measurer gives an end space no
    // width, so the space is a gap); the graha's text carries the row's data, every run its title
    const space = measure('0 0', 12, 400) - measure('00', 12, 400)
    for (const k of ['lord', 'D10']) {
      const rs = vals.filter((t) => t.id.startsWith(`pc-v-${k}-0`)).sort((p, q) => p.box.x0 - q.box.x0)
      expect(rs[0]!.box.x0, k).toBe(48)
      for (let i = 1; i < rs.length; i++) {
        expect(rs[i]!.box.x0 - rs[i - 1]!.box.x1, `${k} run ${i}`).toBeCloseTo(space, 9)
        expect(rs[i]!.y, `${k} run ${i}`).toBe(rs[0]!.y)
      }
      expect(rs.every((t) => t.title === k)).toBe(true)
      expect(rs.filter((t) => t.data?.pc !== undefined).map((t) => t.text)).toEqual([k === 'lord' ? 'Ma' : 'Me'])
    }
    // the Varies rule under the three runs, as under one text
    const lord = vals.filter((t) => t.id.startsWith('pc-v-lord-0'))
    const vy = lines(sc, 'br-vy').find((l) => l.data?.vy === 'lord')!
    expect([vy.p0[0], vy.p1[0]]).toEqual([Math.min(...lord.map((t) => t.box.x0)), Math.max(...lord.map((t) => t.box.x1))])
    expect(auditScene(sc).problems).toEqual([])
  })

  it('the pointer’s spread is its own --caution run between its words and its tail; the balance chip under a seed carries the Varies rule and is spoken so', () => {
    const b = build(W1440, '1 month')
    const far = b.input.win.end + 4000
    // the page's measurer gives a space at either end of a text no width (kit/measure `kitMeasure`): the runs' spaces
    // are drawn as gaps under both measurers
    const endless: typeof measure = (t, size, weight, ls) => measure(t.trim(), size, weight, ls)
    for (const mm of [measure, endless]) {
      const sc = riverBase({ ...b.input, stack: { spans: [[far, far + 30]], open: () => false, pointer: { dir: 1, runs: pointerRuns(1, '2044-10', [20, 20]), title: 'p', varies: false }, title: () => 'all three' } }, mm)
      const ptr = sc.text.filter((t) => t.id.startsWith('stk-ptr'))
      expect(ptr.map((t) => [t.text, t.cls.includes('br-cau')])).toEqual([
        ['next 2044-10', false],
        ['±20\u00a0d', true],
        ['›', false],
      ])
      // one line of words, a word space between its runs (texts 1 px apart or more)
      const space = mm('0 0', 10, 500) - mm('00', 10, 500)
      for (let i = 1; i < ptr.length; i++) expect(ptr[i]!.box.x0 - ptr[i - 1]!.box.x1).toBeCloseTo(space, 6)
      expect(space).toBeGreaterThanOrEqual(1)
      expect(auditScene(sc).problems).toEqual([])
      // under a picked seed (IN-river §8; S18 port-C review 2 item 20) the date alone is in the Varies mark, its dotted
      // rule under the date's box and nowhere under the word before it (`next`, `‹ last`), which stays plain; the runs
      // keep their word space; the words and their places are those of the plain pointer
      for (const dir of [1, -1] as const) {
        const at = dir > 0 ? far : b.input.win.start - 4000
        const runs = pointerRuns(dir, '2044-10', [20, 31])
        const vs = riverBase({ ...b.input, stack: { spans: [[at, at + 30]], open: () => false, pointer: { dir, runs, title: 'p', varies: true }, title: () => 'all three' } }, mm)
        const ps = vs.text.filter((t) => t.id.startsWith('stk-ptr')).sort((p, q) => p.box.x0 - q.box.x0)
        const word = dir > 0 ? 'next' : '‹ last'
        expect(ps.map((t) => [t.id, t.text, t.cls]), `${dir}`).toEqual([
          ['stk-ptr', word, 'br-stk-p'],
          ['stk-ptr-d', '2044-10', 'br-stk-p vy'],
          ['stk-ptr-1', runs[1]!.trim(), 'br-stk-p br-cau'],
          ...(runs[2] ? [['stk-ptr-2', runs[2].trim(), 'br-stk-p']] : []),
        ])
        for (let i = 1; i < ps.length; i++) expect(ps[i]!.box.x0 - ps[i - 1]!.box.x1, `${dir} ${ps[i]!.id}`).toBeCloseTo(space, 6)
        const rule = lines(vs, 'br-vy').filter((l) => l.data?.vy === 'stk-ptr')
        const d = ps[1]!
        expect(rule.map((l) => [l.p0[0], l.p1[0], l.p0[1]]), `${dir}`).toEqual([[d.box.x0, d.box.x1, d.box.y1 + 0.5]])
        expect(rule[0]!.p0[0], `${dir}`).toBeGreaterThan(ps[0]!.box.x1)
        expect(auditScene(vs).problems, `${dir}`).toEqual([])
        // the last pointer, at the drawing's left, stands 4 px after the row's key `all 3`, plain or marked (this test
        // found it 0.5 px from the key, whose words run past the time field's edge under this measurer)
        const key = vs.text.find((t) => t.id === 'key-stk')!
        if (dir < 0) expect(ps[0]!.box.x0 - key.box.x1, 'last').toBeGreaterThanOrEqual(4 - 1e-9)
        const plain = riverBase({ ...b.input, stack: { spans: [[at, at + 30]], open: () => false, pointer: { dir, runs, title: 'p', varies: false }, title: () => 'all three' } }, mm)
        expect(auditScene(plain).problems, `${dir} plain`).toEqual([])
      }
    }
    const life = build(W1440, '120 y')
    const bal = { text: 'Me 14y 2m 3d', open: true, title: 'Birth: balance … changes with the birth time' }
    const s2 = riverBase({ ...life.input, fmt: { ...life.input.fmt, balance: bal } }, measure)
    const t = s2.text.find((x) => x.id === 'bal')!
    expect(t.data?.open).toBe(1)
    expect(lines(s2, 'br-vy').some((l) => l.data?.vy === 'bal' && Math.abs(l.p0[1] - (t.y + 3)) < 1e-9)).toBe(true)
    const s3 = riverBase({ ...life.input, fmt: { ...life.input.fmt, balance: { ...bal, open: false } } }, measure)
    expect(lines(s3, 'br-vy').length).toBe(0)
    const said = (open: boolean): string | undefined => spokenAt(life, (g) => g, { text: bal.text, open }).find((l) => l.startsWith('Birth: '))
    expect(said(true)).toBe('Birth: the balance of the first mahādaśā is Me 14y 2m 3d, which varies with the birth time.')
    expect(said(false)).toBe('Birth: the balance of the first mahādaśā is Me 14y 2m 3d.')
    // the window without birth: no balance chip drawn, none spoken
    expect(spokenAt(build(W1440, 'MD'), (g) => g, { text: bal.text, open: true }).some((l) => l.startsWith('Birth: '))).toBe(false)
  })

  it('the running gocara span always carries its sign, beside the pin where the span lies under it', () => {
    for (const W of WIDTHS) {
      const { scene, input } = build(W, 'MD')
      for (const g of ['Ju', 'Sa'] as const) {
        const run = input.lanes[g]!.find((q) => q.start <= input.instant && input.instant < q.end && q.end > input.win.start && q.start < input.win.end)
        if (run && run.sign !== null) expect(scene.text.some((t) => t.id === `tr-${g}-${run.start}`), `${W} ${g}`).toBe(true)
      }
    }
    // a narrow span under the pin (the review's Ju in Siṃha at 1440): its label beside the pin, clear of it
    const b = build(W1440, 'MD')
    const narrow: TransitSpan = { body: 'Ju', kind: 'aspect', start: NOW - 3, end: NOW + 3, nth: 9, sign: 4, enteredBy: null, leftBy: null }
    const sc = riverBase({ ...b.input, lanes: { Ju: [narrow], Sa: b.input.lanes.Sa } }, measure)
    const t = sc.text.find((x) => x.id === `tr-Ju-${narrow.start}`)!
    expect(t.text).toBe('S4')
    const px = frameOf(b.input.w, b.input.win).x0 + ((NOW - b.input.win.start) / (b.input.win.end - b.input.win.start)) * frameOf(b.input.w, b.input.win).W
    expect(t.box.x1 + 3 <= px || t.box.x0 - 3 >= px).toBe(true)
  })

  it('one list says one name: the double transit’s words and titles follow the label mode', () => {
    const b = build(W1440, '120 y')
    const en = (g: PlanetId): string => ({ Ju: 'Jupiter', Sa: 'Saturn' })[g as 'Ju' | 'Sa'] ?? g
    const sc = riverBase({ ...b.input, fmt: { ...b.input.fmt, graha: en } }, measure)
    const titles = sc.text.filter((t) => t.id === 'key-both' || t.id === 'cap' || t.id === 'leg-b').map((t) => t.title ?? '')
    expect(titles.length).toBeGreaterThan(1)
    for (const t of titles) expect(t).toMatch(/Jupiter and Saturn/)
    // the lane's key and the legend's item say the rule's provenance and that it is unverified (review 1 item 3)
    for (const id of ['key-both', 'leg-b']) expect(sc.text.find((t) => t.id === id)?.title ?? '', id).toMatch(/\(K\. N\. Rao, modern; unverified: the source book was not read\)$/)
    const said = spokenAt(b, en)
    // the rule said with its provenance and its unverified state (review 1 item 3: the source book was not read)
    expect(BOTH_PROVENANCE).toBe('K. N. Rao, modern; unverified: the source book was not read')
    expect(said.find((l) => l.startsWith('Double transit'))).toMatch(/^Double transit \(Jupiter and Saturn both occupy or aspect 10; K\. N\. Rao, modern; unverified: the source book was not read\): /)
    expect(said.join('\n')).not.toMatch(/Guru|Śani/)
  })
})

/**
 * INSTRUMENTS T1-02 Link body: solids must stay the exception. Over generated charts (the seed below: 24 births, 1930–
 * 2024, five places), both references and X 1–12 (576 cases a level), the share of each level's time from birth whose
 * lord is solid by DA1. IN-river §3 fixes the threshold: a level's mean share at most 1/3, and a share above 1/2 in at
 * most 10 % of the cases. Measured 2026-12-12: means 0.223 (MD), 0.218 (AD), 0.219 (PD); above 1/2 in 26, 16, 16.
 */
describe('Bhāva River: solids are the exception (INSTRUMENTS T1-02 Link body)', () => {
  const PLACES = [
    { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' },
    { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
    { name: 'London', lat: 51.5072, lon: -0.1276, elevation: 11, tz: 'Europe/London' },
    { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York' },
    { name: 'Sydney', lat: -33.8688, lon: 151.2093, elevation: 58, tz: 'Australia/Sydney' },
  ]
  it('the solid share of each level’s time from birth, over 24 generated charts × both references × X 1–12, is the minority', () => {
    const settings = mergeCalcSettings({})
    let seed = 4242
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    const shares: number[][] = [[], [], []]
    for (let i = 0; i < 24; i++) {
      const place = PLACES[i % PLACES.length]!
      const c = computeChart({ name: `River share ${i}`, dateTime: { year: 1930 + rnd(95), month: 1 + rnd(12), day: 1 + rnd(28), hour: rnd(24), minute: rnd(60), second: 0 }, place, timeMode: 'zone', offsetChoice: null }, settings)
      const tree = c.dashas.vimshottari
      const [m, a] = treeLevels(tree, periodId)
      const p = pdLevel(a, (q) => expandDasha(expandRequest(c, q.p)), periodId)
      for (const ref of ['lagna', 'moon'] as const) {
        const l = bhavaLinks({ input: c.input, settings: c.settings, reference: ref })
        for (let x = 1; x <= 12; x++) {
          const h = l.houses[x - 1]!
          ;[m, a, p].forEach((level, li) => {
            let solid = 0
            let all = 0
            for (const q of level) {
              const s = Math.max(q.s, tree.jdBirthUt)
              if (q.e <= s) continue
              all += q.e - s
              if (linkFor(h, q.key).tier === 'solid') solid += q.e - s
            }
            shares[li]!.push(solid / all)
          })
        }
      }
    }
    for (const [li, sh] of shares.entries()) {
      expect(sh.length).toBe(576)
      const mean = sh.reduce((u, v) => u + v, 0) / sh.length
      expect(mean, `${['MD', 'AD', 'PD'][li]} mean solid share`).toBeLessThanOrEqual(1 / 3)
      expect(sh.filter((v) => v > 0.5).length / sh.length, `${['MD', 'AD', 'PD'][li]} cases over half solid`).toBeLessThanOrEqual(0.1)
    }
  }, 120_000)
})

describe('Bhāva River: review 3 (the SAV under ±U, the C5 rings, the selected key, the fade, numerals, the caption, W9)', () => {
  it('±U: the card’s SAV varies exactly where the engine’s SAV of X changes within ±U (Chennai 1987-08-23 01:12, U 300 s: the Lagna changes sign, so under Ref Candra X holds and its SAV moves)', () => {
    const settings = mergeCalcSettings({})
    const base = states.reference!.input
    const input: ChartInput = { ...base, dateTime: { ...base.dateTime, hour: 1, minute: 12, second: 0 } }
    const c = computeChart(input, settings)
    expect(c.sensitivity!.uncertaintySec).toBe(300)
    expect(c.sensitivity!.facts.find((f) => f.fact === 'lagna' && f.varga === 'D1')!.status).not.toBe('stable')
    const linksAt = (t: number, ref: 'lagna' | 'moon'): BhavaLinks => bhavaLinks({ input: candidateInput(c, t), settings, reference: ref })
    // Ref Lagna: X itself is open; each link and the lord, holds, dṛṣṭi and SAV rows are read at the other stretches too
    // and marked exactly where the engine across ±U changes them (IN-river §8; review 1 item 5: every one was marked;
    // review 2 item 1: the SAV and the matter varga were marked whenever X was open), every one of them but the matter
    // varga while those reads are not to be had; the matter varga as the varga's signs leave it (the D1 X does not enter it)
    const roL = riverOpen(c, c, 'lagna')
    expect(roL.open.ref).toBe(true)
    expect(roL.reads.length).toBeGreaterThan(0)
    expect(savOpen(links.houses[9]!, roL, null)).toBe(true)
    const midL = bhavaLinks({ input, settings, reference: 'lagna' })
    const atL = roL.reads.map((t) => linksAt(t, 'lagna'))
    const overL = Array.from({ length: 41 }, (_, i) => linksAt(roL.span!.start + 1 / 86400 + (i / 40) * (roL.span!.end - roL.span!.start - 2 / 86400), 'lagna'))
    let certain = 0
    let savHeld = 0
    for (let x = 1; x <= 12; x++) {
      const h = midL.houses[x - 1]!
      const at = atL.map((l) => l.houses[x - 1]!)
      const varies = (f: (hh: BhavaLinkX) => string): boolean => new Set(overL.map((l) => f(l.houses[x - 1]!))).size > 1
      const co = cardOpen(h, roL, at)
      expect(co.lord, `Lagna X ${x} lord`).toBe(varies((hh) => `${hh.lord} ${hh.lordHouse}`))
      expect(co.holds, `Lagna X ${x} holds`).toBe(varies((hh) => [...hh.occupants].sort().join(' ')))
      expect(co.drishti, `Lagna X ${x} dṛṣṭi`).toBe(varies((hh) => hh.fullDrishti.join(' ')))
      const savVaries = varies((hh) => String(hh.sav))
      expect(savOpen(h, roL, at), `Lagna X ${x} SAV`).toBe(savVaries)
      expect(savOpen(h, roL, null), `Lagna X ${x} SAV unread`).toBe(true)
      if (!savVaries) savHeld++
      if (h.matterVarga) expect(matterVargaOpen(h.matterVarga, 'lagna', roL), `Lagna X ${x} ${h.matterVarga.varga}`).toBe(varies((hh) => JSON.stringify(hh.matterVarga)))
      expect(cardOpen(h, roL, null), `Lagna X ${x} unread`).toEqual({ lord: true, holds: true, drishti: true })
      for (const g of PLANET_IDS) {
        const open = linkOpen(h, g, roL.open, at)
        expect(open, `Lagna X ${x} ${g}`).toBe(varies((hh) => JSON.stringify(linkFor(hh, g))))
        expect(linkOpen(h, g, roL.open, null), `Lagna X ${x} ${g} unread`).toBe(true)
        if (!open) certain++
      }
    }
    expect(certain).toBeGreaterThan(0)
    // X itself open, yet the SAV of X held across ±U for some X (X = 10: 30 at both signs X takes)
    expect(savHeld).toBeGreaterThan(0)
    // Ref Candra: the Moon's sign holds, the D1 Lagna (one of the SAV's contributors) changes: one read per other stretch
    const ro = riverOpen(c, c, 'moon')
    expect(ro.open.ref).toBe(false)
    expect(ro.unknown).toBe(false)
    expect(ro.reads.length).toBeGreaterThan(0)
    for (const t of ro.reads) expect(t > ro.span!.start && t < ro.span!.end).toBe(true)
    const mid = bhavaLinks({ input, settings, reference: 'moon' })
    const reads = ro.reads.map((t) => linksAt(t, 'moon'))
    // the working: the engine every 15 s across ±U, 1 s inside each end
    const { start, end } = ro.span!
    const N = 41
    const over = Array.from({ length: N }, (_, i) => linksAt(start + 1 / 86400 + (i / (N - 1)) * (end - start - 2 / 86400), 'moon'))
    const marked: number[] = []
    for (let x = 1; x <= 12; x++) {
      const h = mid.houses[x - 1]!
      const sav = new Set(over.map((l) => l.houses[x - 1]!.sav)).size > 1
      expect(savOpen(h, ro, reads.map((l) => l.houses[x - 1]!)), `X ${x} SAV`).toBe(sav)
      const dr = new Set(over.map((l) => l.houses[x - 1]!.fullDrishti.join(' '))).size > 1
      expect(cardOpen(h, ro, reads.map((l) => l.houses[x - 1]!)).drishti, `X ${x} dṛṣṭi`).toBe(dr)
      if (sav) marked.push(x)
    }
    // the review's case: X 10 from Candra is Meṣa, its SAV 24 at the birth and 30 within +5 min
    expect(mid.houses[9]!.sign).toBe(0)
    expect(mid.houses[9]!.sav).toBe(24)
    expect(marked).toContain(10)
    // while the reads are on their way, open; a known time with nothing changing reads nothing and marks nothing
    expect(savOpen(mid.houses[9]!, ro, null)).toBe(true)
    const calm = riverOpen(chart, chart, 'moon')
    expect(savOpen(links.houses[9]!, { ...calm, reads: [] }, null)).toBe(false)
  }, 120_000)

  it('X itself open leaves the matter varga to the varga’s signs: at an odd-to-even Lagna crossing the D10 row holds `L10 Ju in 4` (Chennai 1987-08-23 03:28, U 300 s; review 2 item 1)', () => {
    // the working (derived, from the engine's own facts): the D1 Lagna goes from Mithuna to Karka 27.3 s before the
    // birth, so X = 10 from the Lagna is Mīna, then Meṣa; the D10 Lagna holds Mīna across it (Mithuna's last tenth,
    // an odd sign, is counted from Mithuna itself: the 10th sign from it, Mīna; Karka's first tenth, an even sign, from
    // the 9th from Karka, Mīna), so the 10th from it is Dhanus, its lord Guru stands in D10 Mithuna, the 4th from Mīna
    const settings = mergeCalcSettings({})
    const base = states.reference!.input
    const input: ChartInput = { ...base, dateTime: { ...base.dateTime, hour: 3, minute: 28, second: 0 } }
    const c = computeChart(input, settings)
    const lagna = (k: VargaKey) => c.sensitivity!.facts.find((f) => f.fact === 'lagna' && f.varga === k)!
    expect(lagna('D1').status).toBe('unstable')
    expect(lagna('D1').changes!.map((q) => [q.from, q.to])).toEqual([[2, 3]])
    expect(lagna('D10').status).toBe('stable')
    expect(c.vargas.charts.D10!.positions.As!.sign).toBe(11)
    const ro = riverOpen(c, c, 'lagna')
    expect(ro.open.ref).toBe(true)
    const h = bhavaLinks({ input, settings, reference: 'lagna' }).houses[9]!
    expect([h.matterVarga!.varga, h.matterVarga!.lord, h.matterVarga!.house]).toEqual(['D10', 'Ju', 4])
    expect(matterVargaOpen(h.matterVarga!, 'lagna', ro)).toBe(false)
    // the engine across ±U, 1 s inside each end: X takes two signs, its matter varga one value
    const over = Array.from({ length: 41 }, (_, i) => bhavaLinks({ input: candidateInput(c, ro.span!.start + SEC + (i / 40) * (ro.span!.end - ro.span!.start - 2 * SEC)), settings, reference: 'lagna' }).houses[9]!)
    expect([...new Set(over.map((q) => q.sign))].sort((a, b) => a - b)).toEqual([0, 11])
    expect([...new Set(over.map((q) => JSON.stringify(q.matterVarga)))]).toEqual([JSON.stringify(h.matterVarga)])
  }, 60_000)

  it('C5: the two qualifiers are told by shape, excepted an open ring (br-lq-x) and disputed a filled one (br-lq-d), and the legend keys each one X holds', () => {
    const b = build(W1440, '120 y')
    const h7 = links.houses[6]!
    const sc = riverBase({ ...b.input, x: 7, linkOf: (g) => linkFor(h7, g) }, measure)
    const rings = sc.static.filter((m) => m.t === 'circle' && m.cls.split(' ').includes('br-lq'))
    const by = (q: 'excepted' | 'disputed'): Mark[] => rings.filter((r) => r.data?.qual === q)
    expect(by('excepted').length).toBeGreaterThan(0)
    expect(by('disputed').length).toBeGreaterThan(0)
    for (const r of by('excepted')) expect(r.cls).toBe('br-lq br-lq-x br-lb')
    for (const r of by('disputed')) expect(r.cls).toBe('br-lq br-lq-d br-lb')
    expect(qualsAt(h7)).toEqual(['excepted', 'disputed'])
    expect(qualsAt(house)).toEqual(['excepted', 'disputed'])
    expect(qualsAt(null)).toEqual([])
  })

  it('the selected period’s key takes the accent (br-lab-sel) with its wash and outline; no other key does, and a selection off the window marks none', () => {
    const b = build(W1440, 'MD')
    const a = atTime(ad, NOW)!
    const st = riverState(b.scene, { id: a.id, s: a.s, e: a.e, y: G.rows[1], rung: b.rungs[1] }, b.input.w, b.input.win, measure)
    expect(st.text.filter((t) => t.cls.split(' ').includes('br-lab-sel')).map((t) => t.id)).toEqual([`lab-${a.id}`])
    expect(st.counts.selectedKey).toBe(1)
    // the base's other texts are kept as they are (the same objects, so only the selected label is drawn again)
    expect(st.text.filter((t) => t.id !== `lab-${a.id}`).every((t) => b.scene.text.includes(t))).toBe(true)
    const first = md[0]!
    const off = riverState(b.scene, { id: first.id, s: first.s, e: first.e, y: G.rows[0], rung: b.rungs[0] }, b.input.w, b.input.win, measure)
    expect(off.text.some((t) => t.cls.split(' ').includes('br-lab-sel'))).toBe(false)
  })

  it('an X or Ref change cross-fades the rows’ link bodies and the rails’ rings, never the promise card’s swatches, which snap with the card’s text', () => {
    const b = build(W1440, '120 y')
    const rows: CardRow[] = [
      { k: 'lord', v: 'Ma in 10', sw: 'solid', rail: true, qual: { q: 'excepted', title: qualWords('excepted', false, false) }, open: true, title: 'lord', data: { pc: 'lord', g: 'Ma' } },
      { k: 'dṛṣṭi', v: 'Sa', sw: 'tint', rail: true, title: 'd', data: { pc: 'drishti' } },
    ]
    const sc = riverBase({ ...b.input, card: { ...card, rows } }, measure)
    const sw = sc.static.filter((m) => m.cls.split(' ').includes(CARD_SW))
    expect(new Set(sw.map((m) => m.cls.split(' ')[0]))).toEqual(new Set(['br-ls', 'br-perf', 'br-dot', 'br-lq', 'br-lt', 'br-ltr', 'br-lr']))
    expect(sw.some(isLinkBody)).toBe(false)
    const rings = sc.static.filter((m) => m.t === 'circle' && m.cls.split(' ').includes('br-lq') && !m.cls.split(' ').includes(CARD_SW))
    expect(rings.length).toBeGreaterThan(0)
    expect(rings.every(isLinkBody)).toBe(true)
    expect(sc.static.filter((m) => /^br-(ls|lt|ltr|lr|perf|dot)\b/.test(m.cls) && !m.cls.split(' ').includes(CARD_SW)).every(isLinkBody)).toBe(true)
  })

  it('every figure the drawing writes follows the numerals setting: the rail notes, the caption, the gocara legend, an empty lane, the keys and the rings’ titles', () => {
    const deva = (t: string): string => toNumerals(t, 'devanagari')
    const rails: string[] = []
    for (const z of Object.keys(zooms())) {
      const b = build(W1440, z)
      const sc = riverBase({ ...b.input, fmt: { ...b.input.fmt, num: deva } }, measure)
      const ascii = sc.text.filter((t) => /^(rl-|cap|leg-|trn-|key-)/.test(t.id) && /\d/.test(`${t.text} ${t.title ?? ''}`))
      expect(ascii.map((t) => `${z} ${t.id}: ${t.text} | ${t.title ?? ''}`)).toEqual([])
      const ringTitles = sc.static.filter((m) => m.t === 'circle' && /\d/.test(m.title ?? ''))
      expect(ringTitles.length, z).toBe(0)
      rails.push(...sc.text.filter((t) => t.id.startsWith('rl-')).map((t) => t.text))
    }
    expect(rails.length).toBeGreaterThan(0)
    for (const r of rails) expect(r).toMatch(/^L(६|८|१२) from १०$/)
    // every text and title the layout writes itself: with the formatter's own figures in Devanagari (as BhavaRiver's,
    // which wraps ym, the ticks, the scale and the titles in `num`), no Latin digit is left anywhere in the scene
    for (const z of Object.keys(zooms())) {
      const b = build(W1440, z)
      const f = b.input.fmt
      const dfmt: RiverFmt = { ...f, num: deva, ym: (jd) => deva(f.ym(jd)), segTitle: (p) => deva(f.segTitle(p)), laneTitle: (q) => deva(f.laneTitle(q)), signAbbr: (s) => deva(f.signAbbr(s)), ticks: (t0, t1, px) => f.ticks(t0, t1, px).map((t) => ({ ...t, label: deva(t.label) })), scale: deva(f.scale) }
      // the card's words and the pointer's runs come formatted from BhavaRiver (through `num`)
      const st = b.input.stack!
      const ptr = st.pointer
      const stack = { ...st, pointer: ptr ? { ...ptr, runs: [deva(ptr.runs[0]), deva(ptr.runs[1]), deva(ptr.runs[2])] as const } : null }
      const sc = riverBase({ ...b.input, instantLabel: deva(b.input.instantLabel), card: { ...b.input.card, title: deva(b.input.card.title) }, stack, fmt: dfmt }, measure)
      const said = [...sc.text.flatMap((t) => [{ id: t.id, s: t.text }, { id: `${t.id} title`, s: t.title ?? '' }]), ...sc.static.flatMap((m) => ('title' in m && m.title ? [{ id: `${m.t} title`, s: m.title }] : []))]
      expect(said.filter((q) => /\d/.test(q.s)).map((q) => `${z} ${q.id}: ${q.s}`)).toEqual([])
    }
  })

  it('the gocara caption names the reference at every rung, and the lane keys’ titles count from it (classical gocara is read from Candra, so `Gocara to 10` alone read as Candra’s)', () => {
    for (const ref of ['lagna', 'moon'] as const)
      for (const cap of gocaraCaption(10, ref)) {
        expect(cap.startsWith(`Gocara to 10 from ${ref === 'lagna' ? 'Lagna' : 'Candra'}`)).toBe(true)
        // the transit aspects in the rule line's tag's words, full then short, no bracket (W17, IK §11; review 1 items 6
        // and 12: `aspect-in-transit [modern]`), never named without them (review 2 items 5 and 21: the last rung
        // `Gocara to 10 from Candra [modern]` tagged classical gocara modern)
        expect(cap).not.toMatch(/[[\]]/)
        if (cap.includes('gocara aspects')) expect(cap, `${ref}: ${cap}`).toMatch(/ · gocara aspects(: K\. N\. Rao)?$/)
        else expect(cap, ref).toBe(`Gocara to 10 from ${ref === 'lagna' ? 'Lagna' : 'Candra'}`)
      }
    const tag = ruleTags('moon', 'seventh')[0]!
    expect(gocaraCaption(10, 'moon')).toEqual([`Gocara to 10 from Candra · whole sign · ${tag.text}`, `Gocara to 10 from Candra · ${tag.text}`, `Gocara to 10 from Candra · ${tag.short}`, 'Gocara to 10 from Candra'])
    const b = build(W1280, 'MD')
    const cap = b.scene.text.find((t) => t.id === 'cap')!
    expect(cap.text.startsWith('Gocara to 10 from Lagna')).toBe(true)
    expect(cap.title).toBe('Gocara of Ju and Sa to 10, counted from the Lagna: whole sign; the gocara aspects follow K. N. Rao, a modern convention: Ju aspects the 5th, 7th and 9th signs from its own; Sa the 3rd, 7th and 10th from its own')
    expect(b.scene.text.find((t) => t.id === 'key-Ju')!.title).toBe('Ju in gocara to 10, counted from the Lagna')
  })

  /**
   * IN-river §1 (review 1 items 5, 13, 18; review 2 items 4, 14 and 19): the shared Unverified Badge drawn after the
   * caption band's double-transit key, so the component it marks stands beside it on screen (the rule line carries
   * none: the kit draws an unverified tag as its word alone): at both widths and every zoom, 6 px after the key's words,
   * its box round its words at the band's size (10 px words, a 13 px box, as the Kakṣyā Field's `kx-ub`), titled with
   * the lane and the book, the caption band's texts never overlapping.
   */
  it('the Unverified Badge stands after the caption band’s double-transit key, its box round its words, titled with the lane and the book (IN-river §1)', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const { scene, input } = build(W, z)
        const at = `${W} ${z}`
        const key = scene.text.find((t) => t.id === 'leg-b')
        const ub = scene.text.find((t) => t.id === 'leg-ub')
        expect(!!key, at).toBe(true)
        expect(ub?.text, at).toBe('Unverified')
        expect(ub!.weight, at).toBe(600)
        expect(ub!.cls, at).toBe('br-ub-t')
        expect(ub!.title, at).toBe(BOTH_UNVERIFIED)
        expect(ub!.box.x0 - key!.box.x1, at).toBeCloseTo(6 + 4, 6)
        const box = scene.static.find((m) => m.t === 'rect' && m.cls === 'br-ub')
        expect(box && box.t === 'rect' ? [box.x <= ub!.box.x0 - 3, box.x + box.w >= ub!.box.x1 + 3, box.y <= ub!.box.y0, box.y + box.h >= ub!.box.y1] : null, at).toEqual([true, true, true, true])
        // the band's size: 10 px words, the box 1 px past the words' box (review 2 item 19: the HTML badge's 17 px box
        // would fill the band's 20 px from its rule to the Guru lane)
        expect(ub!.size, at).toBe(10)
        expect(box && box.t === 'rect' ? box.h : null, at).toBeCloseTo(ub!.box.y1 - ub!.box.y0 + 1, 6)
        // the band's texts, the Badge's among them, apart
        const band = scene.text.filter((t) => t.cls.includes('br-cap-t') || t.id === 'leg-ub').sort((a, b) => a.box.x0 - b.box.x0)
        for (let i = 1; i < band.length; i++) expect(band[i]!.box.x0, `${at} ${band[i - 1]!.id} ${band[i]!.id}`).toBeGreaterThanOrEqual(band[i - 1]!.box.x1)
        expect(ub!.box.x1, at).toBeLessThanOrEqual(input.w)
      }
  })

  /**
   * IN-river §8 (review 1 items 1, 8, 15): under a picked seed a label's date is drawn in the Varies mark, its months in
   * its title, its rule under the date alone; a known time's labels are plain.
   */
  it('under a picked seed each Viṃśottarī label’s date is in the Varies mark, titled with its months, its rule under it; plain without one (IN-river §8)', () => {
    const b = build(W1440, 'MD')
    const startVaries = (jd: number): string => `Starts between ${b.input.fmt.ym(jd - 40)} and ${b.input.fmt.ym(jd + 40)} over the span of seed Śani: varies with birth time`
    const sc = riverBase({ ...b.input, fmt: { ...b.input.fmt, startVaries } }, measure)
    const dates = sc.text.filter((t) => t.id.startsWith('dat-'))
    expect(dates.length).toBeGreaterThan(0)
    for (const t of dates) {
      expect(t.cls, t.id).toBe('inst-lane-date vy')
      expect(t.title, t.id).toMatch(/^Starts between \d{4}-\d{2} and \d{4}-\d{2} over the span of seed Śani: varies with birth time$/)
      const rule = sc.static.find((m) => m.t === 'line' && m.cls === 'br-vy' && m.data?.vy === t.id)
      expect(rule && rule.t === 'line' ? [rule.p0[0], rule.p1[0], rule.p0[1] > t.box.y1] : null, t.id).toEqual([t.box.x0, t.box.x1, true])
    }
    for (const t of b.scene.text.filter((q) => q.id.startsWith('dat-'))) expect([t.cls, t.title], t.id).toEqual(['inst-lane-date', undefined])
    expect(b.scene.static.some((m) => m.cls === 'br-vy' && String(m.data?.vy ?? '').startsWith('dat-'))).toBe(false)
  })

  it('W9, W10: the summary says ±U as the chip does (`assumed` from Settings); a pending gocara lane is named in the label mode', () => {
    const b = build(W1440, 'MD')
    const s: SpokenInput = {
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: chart.dashas.vimshottari.jdBirthUt,
      transitsTo: transitsEnd(chart.dashas.vimshottari.jdBirthUt),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(ad.map((a) => a.id)),
      stack: null,
      lanes: { Ju: null, Sa: null },
      bracket: b.bracket,
      uWithin: 'the assumed ±5 min',
      seedSpread: null,
      rate: 'boundaries move −3.8 d per +1 min',
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => (g === 'Ju' ? 'Jupiter' : 'Saturn') },
    }
    // C44: the rate, never a symmetric rate × U figure
    expect(summaryLine(s)).toContain(' Within the assumed ±5 min of the birth time, boundaries move −3.8 d per +1 min.')
    expect(summaryLine(s)).not.toMatch(/±\d+\u00a0d/)
    const lines = spokenLines(s)
    expect(lines).toContain(`${laneLabel('Jupiter')}: computing`)
    expect(lines).toContain('Saturn in gocara: computing')
  })
})

describe('Bhāva River: the 2A-4 layers (IN-river §11)', () => {
  const birth = (): number => chart.dashas.vimshottari.jdBirthUt

  it('S18 2A-4 DA3 (T-EQ): the PD row from one expandDashaWindow call per ≤ 120-year chunk is the tree’s PDs of every AD in view, ids and instants identical, at the four zooms; a pan of less than one AD asks nothing new', () => {
    let ads = 0
    for (const [z, win] of Object.entries(zooms())) {
      const inView = inWindow(ad, win)
      const f = pdFetchWindow(ad, inView)!
      const parts = chunks(f)
      for (const w of parts) expect(w.end - w.start).toBeLessThanOrEqual(DASHA_MAX_DAYS)
      expect([parts[0]!.start, parts[parts.length - 1]!.end]).toEqual([f.start, f.end])
      const got = windowKids(
        parts.map((w) => expandDashaWindow({ input: chart.input, settings: chart.settings, system: 'vimshottari', startJdUt: w.start, endJdUt: w.end, depth: 3 })),
        periodId,
      )
      for (const a of inView) {
        const want = pdsOf(a)
        const g = got.get(a.id)
        expect(g?.map(periodId), `${z} ${a.id}`).toEqual(want.map(periodId))
        expect(g!.map((p) => [p.startJdUt, p.endJdUt]), `${z} ${a.id}`).toEqual(want.map((p) => [p.startJdUt, p.endJdUt]))
        ads++
      }
      expect(contiguityCheck([md, ad, pdLevel(inView, (a) => got.get(a.id), periodId)]).ok, z).toBe(true)
      expect(holdsAds(f, inView)).toBe(true)
      // a pan left by half the AD before the first in view keeps the window (no new call)
      const i0 = ad.indexOf(inView[0]!)
      if (i0 > 0) {
        const d = (ad[i0 - 1]!.e - ad[i0 - 1]!.s) / 2
        expect(holdsAds(f, inWindow(ad, { start: win.start - d, end: win.end - d })), z).toBe(true)
      }
    }
    expect(ads).toBeGreaterThan(9)
  }, 120_000)

  // DA2 over each zoom's band window at a system's deepest drawn level, as BhavaRiver asks for it (`bandWindow` widened
  // by `bandNeed`, `chunks`; asked again, wider, while a returned own piece reaches past the window's need)
  const envCache = new Map<string, DashaBoundaryEnvelope[]>()
  const envsFor = (c: ChartResult, sy: DashaSystem, depth: 1 | 2 | 3, win: TimeWindow, uSec = c.sensitivity!.uncertaintySec): { envs: DashaBoundaryEnvelope[]; asks: number } => {
    const life = lifeSpan(treeLevels(c.dashas.vimshottari, periodId)[0])
    let reach = 0
    for (let asks = 1; ; asks++) {
      const need = bandNeed(expectedShift(c.dashas[sy], uSec), reach)
      const bw = bandWindow(win, life, need)
      expect(holdsView(bw, win, life, need)).toBe(true)
      const k = `${c.input.dateTime.hour}:${c.input.dateTime.minute}|${sy}|${depth}|${uSec}|${bw.start}|${bw.end}`
      let envs = envCache.get(k)
      if (!envs) {
        envs = chunks(bw).map((w) => dashaBoundaryEnvelope({ input: c.input, settings: c.settings, system: sy, uncertaintySec: uSec, depth, startJdUt: w.start, endJdUt: w.end }))
        envCache.set(k, envs)
      }
      const r = ownReach(envs)
      if (bandNeed(0, r) <= need + 1e-9) return { envs, asks }
      reach = r
    }
  }
  const TEXT = { within: 'the assumed ±5 min', date: (jd: number) => String(jd), dateTime: (jd: number) => `${jd}T`, pathAt: () => null, num: (x: string) => x }
  const rbOf = (bands: readonly Band[], win: TimeWindow, kpx: number, what: string): RowBands => rowBands(bands, win, birth(), kpx, { ...TEXT, what })
  /** The opt-in blocks as BhavaRiver builds them; their bands DA2's at depth 2 (1 with the AD row on its midline). */
  const optBlocks = (W: number, win: TimeWindow, withBands = false): OptBlock[] =>
    OPT_SYSTEMS.map((sy) => {
      const [om, oa] = optLevels(chart.dashas[sy], periodId)
      const span = win.end - win.start
      const rungs: [RowRung, RowRung] = [rowRung((medianDays(om, win) * W) / span, undefined), rowRung((medianDays(oa, win) * W) / span, undefined)]
      const envs = withBands ? envsFor(chart, sy, rungs[1] !== 'mid' ? 2 : 1, win).envs : null
      const rb = (lvl: 0 | 1): RowBands | null => (envs && rungs[lvl] !== 'mid' ? rbOf(bandsOf(envs, lvl + 1), win, W / span, `${OPT_NAME[sy]} ${['Mahādaśā', 'Antardaśā'][lvl]}`) : null)
      return {
        sys: sy,
        name: OPT_NAME[sy],
        reading: sy === 'chara' ? ['by lord and occupants', 'a convention'] : ['by its lord'],
        readingTitle: 'r',
        notes: [],
        varies: false,
        vary: null,
        rows: [om, oa],
        rungs,
        link: (p: OPeriod) => optLink(house, links, p),
        open: () => false,
        label: (p: OPeriod) => (p.g ?? `S${p.sign}`),
        title: (p: OPeriod) => `${sy} ${String(p.key)}`,
        bands: [rb(0), rb(1)],
      } satisfies OptBlock
    })
  const withBands = (b: Built): { input: RiverInput; bands: Band[][]; kpx: number; lifePx: number } => {
    const win = b.input.win
    const depth = b.rungs[2] !== 'mid' && b.rows[2] ? 3 : b.rungs[1] !== 'mid' ? 2 : 1
    const { envs } = envsFor(chart, 'vimshottari', depth, win)
    const kpx = (b.input.w - G.x0) / (win.end - win.start)
    const lifePx = Math.max(0, win.end - Math.max(win.start, birth())) * kpx
    const bands = [1, 2, 3].map((l) => bandsOf(envs, l))
    const rb = (lvl: number): RowBands | null => (b.rungs[lvl] === 'mid' || !b.rows[lvl] ? null : rbOf(bands[lvl]!, win, kpx, ['Mahādaśā', 'Antardaśā', 'Pratyantardaśā'][lvl]!))
    return { input: { ...b.input, bands: [rb(0), rb(1), rb(2)] }, bands, kpx, lifePx }
  }
  /** The row mode's rule, written again from IN-river §11.2: cover, average pitch, or crowded ends. */
  const modeOf = (iv: readonly [number, number][], n: number, kpx: number, lifePx: number): 'each' | 'row' | null => {
    if (!iv.length) return null
    const px = iv.map(([p, q]) => [p * kpx, q * kpx] as const)
    const cov = px.reduce((t, [p, q]) => t + q - p, 0) / lifePx
    const ends = px.filter(([p, q]) => q - p >= 3)
    const crowded = px.filter(([p, q], i) => q - p >= 3 && ((i > 0 && p - px[i - 1]![1] < 6) || (i < px.length - 1 && px[i + 1]![0] - q < 6))).length
    return cov > 0.5 || (n >= 6 && lifePx / n <= 12) || (ends.length > 0 && crowded >= 2 && crowded / ends.length >= 0.25) ? 'row' : 'each'
  }
  /** The dotted ends a chip covers that stand just outside a label's box (the case that left a sliver), counted by checkRow. */
  let beside = 0
  /** The chips inside a band with the wash laid back over them (`br-ko-w`), counted by checkRow. */
  let washedBack = 0
  /** One row's washes against the engine's pieces (IN-river §11.2, T-TIME): ends, half-widths, the mode, no hull, the chips. */
  const checkRow = (sc: Scene, input: RiverInput, keyId: string, r: RowBands, bands: readonly Band[], kpx: number, lifePx: number, where: string): { exact: number; cut: number; mode: 'each' | 'row' | null } => {
    let exact = 0
    let cut = 0
    const tf = frameOf(input.w, input.win)
    const washes = rects(sc, 'br-cau-w').filter((m) => m.data?.band === keyId)
    const n = bands.filter((bd) => bd.jd >= Math.max(input.win.start, birth()) && bd.jd < input.win.end).length
    expect(r.mode, where).toBe(modeOf(r.iv, n, kpx, lifePx))
    // the figure and the title's range read the pieces as drawn (clipped to the window from birth), never a piece not drawn
    expect(r.widest, where).toBe(shiftFigure(widestShift(drawnShifts(bands, input.win, birth()))))
    // the row key turns --caution in row mode, `±` after it, as the prototype draws it (S18 review 2); else the keys' ink
    expect(sc.text.find((t) => t.id === keyId)?.cls.split(' ').includes('br-cau'), `${where} key`).toBe(r.mode === 'row')
    if (r.mode === 'row') {
      expect(washes, where).toEqual([])
      expect(sc.text.find((t) => t.id === `${keyId}-pm`)?.text).toBe('±')
      expect(sc.text.find((t) => t.id === `${keyId}-gn`)?.text).toBe(r.widest)
      return { exact, cut, mode: r.mode }
    }
    if (r.mode !== 'each') return { exact, cut, mode: r.mode }
    expect(washes.length, where).toBe(r.iv.length)
    for (const w of washes) {
      const [p, q] = [Number(w.data!.a), Number(w.data!.b)]
      // no `<title>` on a wash (the row's hit lies over it): the pointer over it reads its period's title, a line break,
      // then the band's words (IN-river §11.2, C97 fewer nodes, as the segments', C43)
      expect(w.title, where).toBeUndefined()
      expect(rowTitleAt(input, keyId.replace(/^key-/, 'row-'), (p + q) / 2)?.split('\n').at(-1), where).toBe(r.title(p, q))
      if (p > input.win.start) expect(Math.abs(timeXInv(tf, svgX(w.x)) - p) / SEC).toBeLessThanOrEqual(1)
      if (q < input.win.end) expect(Math.abs(timeXInv(tf, svgX(w.x + w.w)) - q) / SEC).toBeLessThanOrEqual(1)
      // a wash that is one boundary's piece, unclipped and unmerged: its half-widths are the shifts
      for (const bd of bands)
        for (const [lo, hi] of bd.pieces) {
          if (bd.jd + lo !== p || bd.jd + hi !== q || lo > 0 || hi < 0) continue
          const xB = G.x0 + (bd.jd - input.win.start) * kpx
          expect(Math.abs(xB - w.x - Math.abs(lo) * kpx), where).toBeLessThanOrEqual(0.25)
          expect(Math.abs(w.x + w.w - xB - hi * kpx), where).toBeLessThanOrEqual(0.25)
          exact++
        }
    }
    // every piece in the window lies inside one wash, and no wash holds a stretch no piece covers (never a hull)
    const pieces = bands.flatMap((bd) => bd.pieces.map(([lo, hi]) => [Math.max(bd.jd + lo, input.win.start, birth()), Math.min(bd.jd + hi, input.win.end)] as const)).filter(([p, q]) => q > p)
    for (const [p, q] of pieces) expect(r.iv.some(([u, v]) => u <= p && q <= v)).toBe(true)
    for (const [u, v] of r.iv) {
      const inside = pieces.filter(([p, q]) => p < v && q > u).sort((m, k) => m[0] - k[0])
      let reach = u
      for (const [p, q] of inside) {
        expect(p, `${where} a gap inside a wash`).toBeLessThanOrEqual(reach + 1e-9)
        reach = Math.max(reach, q)
      }
      expect(reach).toBeGreaterThanOrEqual(v - 1e-9)
    }
    // a label a wash's end cuts sits on a knock-out chip of its segment's tone, and the chip covers every dotted end
    // stroke (1 px, centred on the end) within CUT_CLEAR (2 px) of the words whole: no end stands against a glyph
    const edges = washes.flatMap((w) => [w.x, w.x + w.w])
    const chips = rects(sc, 'br-lab-ko')
    const row = washes[0]?.y
    const ends = lines(sc, 'br-cau-e').filter((l) => row !== undefined && l.p0[1] >= row - 1 && l.p1[1] <= row + G.LB + 1)
    for (const l of ends) expect(l.title, `${where} a dotted end's title`).toBeUndefined()
    const strokes = ends.map((l) => l.p0[0])
    for (const t of sc.text.filter((t2) => t2.cls.split(' ').includes('br-lab') && row !== undefined && t2.box.y0 >= row - 1 && t2.box.y1 <= row + G.LB + 1)) {
      const near = strokes.filter((e) => e + 0.5 > t.box.x0 - CUT_CLEAR && e - 0.5 < t.box.x1 + CUT_CLEAR)
      if (!edges.some((e) => e > t.box.x0 && e < t.box.x1) && !near.length) continue
      const k = t.chip
      expect(k && k.x0 < t.box.x0 && k.x1 > t.box.x1, `${where} ${t.id}`).toBe(true)
      expect(chips.some((c) => c.x === k!.x0 && c.w === k!.x1 - k!.x0 && c.y === k!.y0), `${where} ${t.id}`).toBe(true)
      for (const e of near) {
        expect(k!.x0, `${where} ${t.id}: the end at ${e} shows left of the chip`).toBeLessThanOrEqual(e - 0.5)
        expect(k!.x1, `${where} ${t.id}: the end at ${e} shows right of the chip`).toBeGreaterThanOrEqual(e + 0.5)
        if (e < t.box.x0 || e > t.box.x1) beside++
      }
      // the wash laid back over the chip, after it, wherever a band covers it: the words read on the wash, never on a
      // box of the segment's tone (S18 review 2: `Su 2025-11`'s date stood on a grey box, its key on the wash)
      const chipAt = sc.static.findIndex((m) => m.t === 'rect' && m.cls.split(' ').includes('br-lab-ko') && m.x === k!.x0 && m.y === k!.y0 && m.w === k!.x1 - k!.x0)
      for (const w of washes) {
        const [x0, x1] = [Math.max(w.x, k!.x0), Math.min(w.x + w.w, k!.x1)]
        if (x1 <= x0) continue
        const [y0, y1] = [Math.max(w.y, k!.y0), Math.min(w.y + w.h, k!.y1)]
        const at = sc.static.findIndex((m) => m.t === 'rect' && m.cls === 'br-ko-w' && Math.abs(m.x - x0) < 1e-9 && Math.abs(m.x + m.w - x1) < 1e-9 && Math.abs(m.y - y0) < 1e-9 && Math.abs(m.y + m.h - y1) < 1e-9)
        expect(at, `${where} ${t.id}: the wash over its chip from ${x0} to ${x1}`).toBeGreaterThan(chipAt)
        washedBack++
      }
      cut++
    }
    return { exact, cut, mode: r.mode }
  }

  it('S18 2A-4 DA2 (T-TIME): each caution band’s ends map back to the engine’s boundary + piece within 1 s, its half-widths are |shift|·W/(t₁ − t₀) ± 0.25 px, one band per piece, at W 904 and 744 and the four zooms, on the Viṃśottarī rows and each opt-in row', () => {
    let exact = 0
    let cut = 0
    beside = 0
    washedBack = 0
    const modes: Record<string, number> = {}
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        const { input: vin, bands, kpx, lifePx } = withBands(b)
        const opt = optBlocks(W, vin.win, true)
        const input = { ...vin, opt }
        const sc = riverBase(input, measure)
        const a = auditScene(sc)
        expect(a.problems, `${W} ${z}`).toEqual([])
        expect(a.timeErrMax, `${W} ${z}`).toBeLessThanOrEqual(1)
        for (let lvl = 0; lvl < 3; lvl++) {
          const r = input.bands[lvl]
          if (!r) {
            expect(rects(sc, 'br-cau-w').filter((m) => m.data?.band === `key-${lvl}`), `${W} ${z} ${lvl}`).toEqual([])
            continue
          }
          const q = checkRow(sc, input, `key-${lvl}`, r, bands[lvl]!, kpx, lifePx, `${W} ${z} vimshottari ${lvl}`)
          exact += q.exact
          cut += q.cut
          modes[`vimshottari ${q.mode}`] = (modes[`vimshottari ${q.mode}`] ?? 0) + 1
        }
        for (const blk of opt) {
          const sy = blk.sys as DashaSystem
          const { envs } = envsFor(chart, sy, blk.rungs[1] !== 'mid' ? 2 : 1, input.win)
          for (const lvl of [0, 1] as const) {
            const r = blk.bands[lvl]
            const keyId = `key-${sy}-${lvl}`
            if (!r) {
              expect(blk.rungs[lvl], `${W} ${z} ${sy} ${lvl}`).toBe('mid')
              expect(rects(sc, 'br-cau-w').filter((m) => m.data?.band === keyId)).toEqual([])
              continue
            }
            const q = checkRow(sc, input, keyId, r, bandsOf(envs, lvl + 1), kpx, lifePx, `${W} ${z} ${sy} ${lvl}`)
            exact += q.exact
            cut += q.cut
            modes[`${sy} ${q.mode}`] = (modes[`${sy} ${q.mode}`] ?? 0) + 1
          }
        }
      }
    expect(exact).toBeGreaterThan(0)
    expect(cut).toBeGreaterThan(0)
    // the chips met ends just outside a label's box (within half a pixel of it), where a chip of the box ± 1 px left a sliver
    expect(beside).toBeGreaterThan(0)
    expect(washedBack).toBeGreaterThan(0)
    // each system's rows are drawn one by one somewhere, and every system's rows take row mode somewhere
    for (const sy of ['vimshottari', ...OPT_SYSTEMS]) expect(Object.keys(modes).filter((k) => k.startsWith(`${sy} `)).sort(), `${sy} ${JSON.stringify(modes)}`).toEqual(expect.arrayContaining([`${sy} each`, `${sy} row`]))
  }, 600_000)

  it('a row’s focus ring clears every text it does not hold by more than 2 px (the kit’s ring check, IN-river §6): the row-mode notes end NOTE_CLEAR before the rows’ left edge and the all-three row’s texts stand under the PD row’s foot, at W 1440 and 1280, the four zooms, with the caution bands and the opt-in rows', () => {
    let notes = 0
    let ptrs = 0
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        const vin = withBands(b).input
        for (const sc of [b.scene, riverBase({ ...vin, opt: optBlocks(W, vin.win, true) }, measure)])
          for (const h of sc.hit.filter((q) => q.key.startsWith('row-'))) {
            const r = h.box
            for (const t of sc.text) {
              const tb = t.box
              // a text the ring holds whole is its row's own (the kit leaves it aside)
              if (tb.x0 >= r.x0 && tb.x1 <= r.x1 && tb.y0 >= r.y0 && tb.y1 <= r.y1) continue
              const [x0, y0, x1, y1] = [tb.x0 - 2, tb.y0 - 2, tb.x1 + 2, tb.y1 + 2]
              const acrossX = x0 <= r.x1 && x1 >= r.x0
              const acrossY = y0 <= r.y1 && y1 >= r.y0
              const meets = (acrossX && ((y0 <= r.y0 && y1 >= r.y0) || (y0 <= r.y1 && y1 >= r.y1))) || (acrossY && ((x0 <= r.x0 && x1 >= r.x0) || (x0 <= r.x1 && x1 >= r.x1)))
              expect(meets, `${W} ${z} ${h.key}: the ring meets ${t.id} “${t.text}”`).toBe(false)
              if (/-(pm|gn)$/.test(t.id) && acrossY) notes++
              if (t.id.startsWith('stk-ptr') && acrossX && h.key === 'row-2') ptrs++
            }
          }
      }
    // the notes beside a row and the pointer under the PD row were read (they stood within 2 px of the ring before)
    expect(notes).toBeGreaterThan(0)
    expect(ptrs).toBeGreaterThan(0)
  }, 600_000)

  it('the now pin’s chip stands as it stood when the caution bands land: every knock-out chip drawn with the bands pending is drawn again, its class and box the same, once they land, and an end that comes to cut a label the pin crosses brings a chip of its own (R-R, IN-river §11.2), at W 1440 and 1280, the four zooms, with the opt-in rows, over a year of view instants', () => {
    const kos = (sc: Scene): string[] => sc.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls.split(' ').includes('inst-ko')).map((m) => `${m.cls} ${m.x} ${m.y} ${m.w} ${m.h}`)
    let both = 0
    let kept = 0
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        const vin = withBands(b).input
        const blocks = [optBlocks(W, vin.win), optBlocks(W, vin.win, true)] as const
        // the view instant over a year in 5-day steps: a label the pin and an end both cross stands at some of them
        for (let d = 0; d < 365; d += 5) {
          const instant = NOW - 180 + d
          for (const [pending, landed] of [
            [{ ...b.input, instant }, { ...vin, instant }],
            [{ ...b.input, instant, opt: blocks[0] }, { ...vin, instant, opt: blocks[1] }],
          ] as const) {
            const before = riverBase(pending, measure)
            const after = riverBase(landed, measure)
            const landedKos = kos(after)
            const now = new Set(landedKos)
            for (const k of kos(before)) {
              expect(now.has(k), `${W} ${z} ${instant}: ${k} moved as the bands landed`).toBe(true)
              kept++
            }
            const pinned = new Set(before.text.filter((t) => t.chip).map((t) => t.id))
            both += after.text.filter((t) => pinned.has(t.id) && t.chip && landedKos.some((k) => k.includes('br-lab-ko') && k.endsWith(`${t.chip!.x0} ${t.chip!.y0} ${t.chip!.x1 - t.chip!.x0} ${t.chip!.y1 - t.chip!.y0}`))).length
          }
        }
      }
    // the case R-R caught: a pinned label an end comes to cut (its chip grown to hold both moved)
    expect(kept).toBeGreaterThan(0)
    expect(both).toBeGreaterThan(0)
  }, 600_000)

  it('T-PERF with the 2A-4 layers, counted as the kit counts (every SVG element the drawing renders, titles and spans included): under §6.10’s 1,500 at the 120-year zoom with the caution bands and the PD row, and under the kit’s 2,500 with the three opt-in blocks at the running Mahādaśā (IN-river §11.3 Nodes)', async () => {
    // MeasuredMount registers `svg.querySelectorAll('*').length + 1`: the scene's marks, their <title>s, the texts and
    // their spans, the layers' groups and the hits (a count of the scene's items left out the titles); the module is a
    // .tsx one, so it is loaded as the other render tests load theirs
    type SvgProps = { scene: Scene; label: string; roleDescription: string }
    const { SceneSvg } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { SceneSvg: (p: SvgProps) => ReturnType<typeof createElement> }
    const dom = (sc: Scene): number => (renderToStaticMarkup(createElement(SceneSvg, { scene: sc, label: 'river', roleDescription: 'bhāva river' })).match(/<[a-z]/gi) ?? []).length
    for (const W of WIDTHS) {
      const { input } = withBands(build(W, '120 y'))
      expect(input.bands.some((r) => r !== null), `${W}: bands drawn`).toBe(true)
      expect(dom(riverBase(input, measure)), `${W}: the layers at 120 y`).toBeLessThanOrEqual(1500)
      const md = withBands(build(W, 'MD'))
      const opt = optBlocks(W, md.input.win, true)
      expect(opt.every((blk) => blk.bands.some((r) => r !== null)), `${W}: the blocks' bands`).toBe(true)
      expect(dom(riverBase({ ...md.input, opt }, measure)), `${W}: the layers and three blocks at the running MD`).toBeLessThanOrEqual(2500)
    }
  }, 120_000)

  it('C45: an opt-in row is a stop of the roving focus as a main row is (one hit per row whose rung is not mid, naming its system and level), and a selected opt-in period takes the wash and the accent key on its own row', () => {
    for (const W of WIDTHS)
      for (const z of ['MD', 'AD'] as const) {
        const b = build(W, z)
        const opt = optBlocks(W, b.input.win)
        const sc = riverBase({ ...b.input, opt }, measure)
        let sel = 0
        opt.forEach((blk, k) => {
          for (const lvl of [0, 1] as const) {
            const key = optRowKey(blk.sys, lvl)
            const hs = sc.hit.filter((t) => t.key === key)
            if (blk.rungs[lvl] === 'mid') {
              expect(hs, `${W} ${z} ${key}`).toEqual([])
              continue
            }
            expect(hs.map((h) => h.data), `${W} ${z} ${key}`).toEqual([{ lvl, sys: blk.sys }])
            const y = optTop(k) + OPT_ROW_Y[lvl]
            expect(hs[0]!.box.y0).toBeLessThanOrEqual(y)
            expect(hs[0]!.box.y1).toBeGreaterThanOrEqual(y + ROW_H)
            // the key the fold cue counts by (IN-river §11.3): capitals, so its ink ends on its baseline, KEY_FOOT under
            // the row's top
            const kt = sc.text.find((t) => t.id === `key-${blk.sys}-${lvl}`)!
            expect([kt.text, kt.y], `${W} ${z} ${key}`).toEqual([LEVELS[lvl], y + KEY_FOOT])
            expect(kt.text).toMatch(/^[A-Z]+$/)
            const p = blk.rows[lvl].find((q) => sc.text.some((t) => t.id === `lab-${q.id}`))
            if (!p) continue
            const st = riverState(sc, { id: p.id, s: p.s, e: p.e, y, rung: blk.rungs[lvl] }, b.input.w, b.input.win, measure)
            const wash = st.dynamic.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls === 'br-sel-w')
            expect(wash.map((m) => m.y), `${W} ${z} ${key}`).toEqual([y])
            expect(st.text.filter((t) => t.cls.split(' ').includes('br-lab-sel')).map((t) => t.id)).toEqual([`lab-${p.id}`])
            sel++
          }
        })
        expect(sel, `${W} ${z}: an opt-in period selected`).toBeGreaterThan(0)
        // the main rows' stops are kept, and come first (↓ from the deepest main row goes on to the first opt-in row)
        const keys = sc.hit.map((h) => h.key).filter((k) => /^row-/.test(k))
        expect(keys.slice(0, keys.findIndex((k) => /^row-[a-z]/.test(k)))).toEqual(b.rungs.flatMap((r, i) => (r === 'mid' ? [] : [`row-${i}`])))
      }
  })

  it('C45: an opt-in period’s Link rows read as the river draws it (Yoginī on her graha, Aṣṭottarī on its lord, Cara by its sign’s lord and occupants), before birth reads as no link, and without the opt-in facts there is none', () => {
    const facts = { links, occ: [], caraVaries: false, name: (g: PlanetId) => g }
    let n = 0
    for (const sy of OPT_SYSTEMS)
      for (const p of optLevels(chart.dashas[sy], periodId).flat()) {
        const got = periodLink(house, X, p.p, birth(), NOTHING_OPEN, facts)
        expect(periodLink(house, X, p.p, birth(), NOTHING_OPEN, null), `${sy} ${p.id}`).toBeNull()
        if (p.e <= birth()) {
          expect(got?.text, `${sy} ${p.id}`).toBe('before birth')
          continue
        }
        const l = optLink(house, links, p)
        expect(got?.text, `${sy} ${p.id}`).toBe(linkCell(l, X))
        expect(got?.qual).toBe(l.qual)
        if (sy === 'yogini') expect(got?.say).toBe(`her graha ${p.g!} ${linkSay(l, X)}`)
        else if (sy === 'ashtottari') expect(got?.say).toBe(`${p.g!} ${linkSay(l, X)}`)
        else {
          expect(got?.say).toBe(charaSay(house, links, p.sign!, X, (g) => g))
          // a Cara period is Varies wherever the birth time can change its sign's reading
          expect(periodLink(house, X, p.p, birth(), NOTHING_OPEN, { ...facts, caraVaries: true })?.open).toBe(true)
        }
        expect(BARE.test(got!.say), got!.say).toBe(false)
        n++
      }
    expect(n).toBeGreaterThan(30)
  })

  it('C43: the whole life with the three opt-in rows and the caution bands keeps the kit’s budgets, 2,500 nodes as the kit counts them and a frame’s layout under 8 ms p95; a fill row draws its boundaries as one path, each piece at its engine instant, and its link bodies as one path per class, with no title on any', async () => {
    type SvgProps = { scene: Scene; label: string; roleDescription: string }
    const { SceneSvg } = (await import(/* @vite-ignore */ '../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { SceneSvg: (p: SvgProps) => ReturnType<typeof createElement> }
    const dom = (sc: Scene): number => (renderToStaticMarkup(createElement(SceneSvg, { scene: sc, label: 'river', roleDescription: 'bhāva river' })).match(/<[a-z]/gi) ?? []).length
    for (const W of WIDTHS) {
      const { input } = withBands(build(W, '120 y'))
      const opt = optBlocks(W, input.win, true)
      const all: RiverInput = { ...input, opt }
      expect(opt.every((blk) => blk.bands.some((r) => r !== null)), `${W}: the blocks' bands`).toBe(true)
      const sc = riverBase(all, measure)
      // the rows as drawn: their tops and rungs, the fill rows among them (the AD rows at the whole life)
      const rows = [...[0, 1, 2].map((l) => ({ y: G.rows[l]!, rung: input.rungs[l]! })), ...opt.flatMap((blk, k) => ([0, 1] as const).map((l) => ({ y: optTop(k) + OPT_ROW_Y[l], rung: blk.rungs[l] })))]
      const fills = rows.filter((r) => r.rung === 'fill')
      expect(fills.length, `${W}: fill rows`).toBeGreaterThanOrEqual(4)
      const inRow = (y: number, r: { y: number }): boolean => y >= r.y - 1e-9 && y <= r.y + ROW_H + 1e-9
      const yOf = (m: Mark): number => (m.t === 'rect' ? m.y : m.t === 'line' ? m.p0[1] : m.t === 'path' ? m.pieces[0]![0]![1] : m.t === 'circle' ? m.cy : -1)
      for (const r of fills) {
        const here = sc.static.filter((m) => inRow(yOf(m), r))
        // the boundaries: one path, no line; each piece a vertical across the label band at its boundary's instant
        expect(here.filter((m) => m.t === 'line' && m.cls === 'inst-fu'), `${W} ${r.y}`).toEqual([])
        const fu = here.filter((m): m is PathMark => m.t === 'path' && m.cls === 'inst-fu')
        expect(fu.length, `${W} ${r.y} boundaries`).toBe(1)
        expect(fu[0]!.frame && 'path' in fu[0]!.frame ? fu[0]!.frame.path.length : 0).toBe(fu[0]!.pieces.length)
        // the link bodies: no rect or line of their own, one path per class and data (the rings stay circles)
        const bodies = here.filter((m) => isLinkBody(m) && m.t !== 'circle')
        expect(bodies.filter((m) => m.t !== 'path').map((m) => m.cls), `${W} ${r.y}`).toEqual([])
        const keys = bodies.map((m) => `${m.cls}|${JSON.stringify(m.data ?? null)}`)
        expect(new Set(keys).size, `${W} ${r.y}`).toBe(keys.length)
        // no segment, boundary, body or caution band draws a title (the pointer title says each period's words and the
        // band's, C97); a qualified rail's ring keeps its
        expect(here.filter((m) => m.title !== undefined && m.t !== 'circle').map((m) => m.cls), `${W} ${r.y} titles`).toEqual([])
      }
      // a labelled row's boundaries too: one path, no line (C97: fewer nodes per block); its link bodies a mark each
      const labels = rows.filter((r) => r.rung === 'label')
      expect(labels.length, `${W}: labelled rows`).toBeGreaterThan(0)
      let labelled = 0
      for (const r of labels) {
        const here = sc.static.filter((m) => inRow(yOf(m), r))
        expect(here.filter((m) => m.t === 'line' && m.cls === 'inst-fu'), `${W} ${r.y}`).toEqual([])
        const fu = here.filter((m) => m.t === 'path' && m.cls === 'inst-fu')
        expect(fu.length, `${W} ${r.y} boundaries`).toBeLessThanOrEqual(1)
        labelled += fu.length
      }
      expect(labelled, `${W}: a labelled row's boundary path`).toBeGreaterThan(0)
      // every piece's instant reads back within 1 s (the kit's audit reads a path's frame per point)
      const a = auditScene(sc)
      expect(a.problems, `${W}`).toEqual([])
      expect(a.timeErrMax).toBeLessThanOrEqual(1)
      const n = dom(sc)
      expect(n, `${W}: nodes at the whole life with the three rows`).toBeLessThanOrEqual(2500)
      // a frame's layout (riverBase, then the selection over it), the p95 of 40 after 5 to warm up
      const a0 = atTime(ad, NOW)!
      const t: number[] = []
      for (let i = 0; i < 45; i++) {
        const t0 = performance.now()
        riverState(riverBase(all, measure), { id: a0.id, s: a0.s, e: a0.e, y: G.rows[1], rung: input.rungs[1] }, all.w, all.win, measure)
        if (i >= 5) t.push(performance.now() - t0)
      }
      t.sort((x, y) => x - y)
      const p95 = t[Math.ceil(0.95 * t.length) - 1]!
      expect(p95, `${W}: a frame's layout p95 ${p95.toFixed(2)} ms (${n} nodes)`).toBeLessThanOrEqual(8)
    }
  }, 120_000)

  it('S18 2A-4 DA2: a boundary whose counterpart jumps within ±U is drawn one band per piece, never the hull; the words name each piece', () => {
    const jd = 2460000.5
    const two: Band = { jd, level: 1, pieces: [[-1.5, 0.25], [30, 32]] }
    expect(bandIntervals([two], { start: jd - 100, end: jd + 100 }, jd - 200)).toEqual([[jd - 1.5, jd + 0.25], [jd + 30, jd + 32]])
    expect(bandDates(two, (t) => String(t - jd), (t) => `${t - jd}T`)).toBe('from -1.5 to 0.25, or from 30 to 32')
    expect(shiftWords(-1.56, 0.29)).toBe('1.5\u00a0d earlier to 0.2\u00a0d later')
    expect(widestShift(drawnShifts([two], { start: jd - 100, end: jd + 100 }, jd - 200))).toBe(32)
    expect(shiftFigure(32)).toBe('32\u00a0d')
    // clipped from birth: a piece before birth is not washed
    expect(bandIntervals([two], { start: jd - 100, end: jd + 100 }, jd + 10)).toEqual([[jd + 30, jd + 32]])
  })

  it('S18 2A-4 opt-in rows: Yoginī reads DA1 on her graha, Aṣṭottarī on its lord with the rail, Cara by its sign’s lord and occupants (the strongest tier, no rail); MD and AD contiguous', () => {
    for (const sy of OPT_SYSTEMS) {
      const [om, oa] = optLevels(chart.dashas[sy], periodId)
      expect(om.length, sy).toBeGreaterThan(0)
      expect(oa.length, sy).toBeGreaterThan(om.length)
      expect(contiguityCheck([md, ad], [{ name: OPT_NAME[sy], levels: [om, oa] }]).ok, sy).toBe(true)
      for (const p of [...om, ...oa]) {
        const l = optLink(house, links, p)
        if (sy === 'yogini') {
          expect(p.g).toBe(p.p.planet)
          expect(l).toEqual(linkFor(house, p.p.planet as PlanetId))
        } else if (sy === 'ashtottari') {
          expect(p.g).toBe(p.key)
          expect(l).toEqual(linkFor(house, p.key as PlanetId))
        } else {
          expect(p.sign).toBe(p.key)
          // the sign's lord (DA1's row of that sign) and the grahas the chart puts in it
          const gs = charaGrahas(links, p.sign!)
          const inSign = PLANET_IDS.filter((g) => chart.bodies[g].sign === p.sign)
          expect(new Set(gs.slice(1))).toEqual(new Set(inSign.filter((g) => g !== gs[0])))
          const tiers = gs.map((g) => linkFor(house, g).tier)
          expect(l.tier).toBe(tiers.includes('solid') ? 'solid' : tiers.includes('tint') ? 'tint' : null)
          expect(l.rail).toBeNull()
          const said = charaSay(house, links, p.sign!, X, (g) => g)
          expect(BARE.test(said), said).toBe(false)
          if (l.tier) expect(said).toMatch(gs[0] && linkFor(house, gs[0]).tier ? /^its lord / : /, in it, /)
        }
        expect(optOpen(house, links, p, { ref: false, signs: [], lagna: false } as never, [])).toBe(false)
      }
    }
    expect(ruleTags('lagna', 'none', null, true).some((t) => t.kind === 'convention' && t.text === 'Cara by lord and occupants')).toBe(true)
    expect(ruleTags('lagna', 'none', null, false).some((t) => t.kind === 'convention')).toBe(false)
  })

  it('S18 2A-4 opt-in rows drawn: each block 82 px under the bracket (MD at +2, AD at +42), its segments the engine’s periods in view with their links, the axis moved down, the body scrolling past 483 px, at W 904 and 744 and the four zooms', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        const opt = optBlocks(W, b.input.win)
        const sc = riverBase({ ...b.input, opt }, measure)
        expect(sc.h, `${W} ${z}`).toBe(riverH(3))
        const a = auditScene(sc)
        expect(a.problems, `${W} ${z}`).toEqual([])
        expect(a.timeErrMax).toBeLessThanOrEqual(1)
        opt.forEach((blk, k) => {
          for (const lvl of [0, 1] as const) {
            const segs = sc.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && /^inst-seg-[ab]$/.test(m.cls) && m.data?.sys === blk.sys && m.data?.lvl === lvl)
            const want = blk.rungs[lvl] === 'mid' ? 0 : inWindow(blk.rows[lvl], b.input.win).length
            expect(segs.length, `${W} ${z} ${blk.sys} ${lvl}`).toBe(want)
            for (const m of segs) {
              expect(m.y).toBe(optTop(k) + OPT_ROW_Y[lvl])
              const p = blk.rows[lvl].find((q) => q.id === m.data!.id)!
              expect(m.data!.link).toBe(p.e <= birth() ? 'before' : (optLink(house, links, p).tier ?? 'none'))
            }
          }
          // Cara draws no rail; its name sits in the card column level with its MD row
          if (blk.sys === 'chara') expect(rects(sc, 'br-lr').filter((m) => m.y > optTop(k) && m.y < optTop(k) + 82)).toEqual([])
          const name = sc.text.find((t) => t.id === `opt-${blk.sys}`)!
          expect(name.text).toBe(OPT_NAME[blk.sys as keyof typeof OPT_NAME])
          expect(name.box.y0).toBeGreaterThanOrEqual(optTop(k) + OPT_ROW_Y[0] - 1)
          expect(name.box.x1).toBeLessThanOrEqual(G.cardR)
        })
        // the section opens with the caption band's 1 px rule (IN-river §2, §11.3): from the time axis to the end, with
        // air to the bracket's last ink above it and to the first block's MD row below it; the keys `both` and `MD` stand
        // the lanes' pitch apart, near enough (they stood 11 px apart against 27)
        const rule = lines(sc, 'br-cap-r').filter((l) => l.p0[1] > G.brY)
        expect(rule.map((l) => [l.p0[0], l.p0[1], l.p1[0], l.p1[1]]), `${W} ${z}`).toEqual([[G.x0, OPT_RULE_Y, b.input.w, OPT_RULE_Y]])
        expect(OPT_RULE_Y - 0.5 - (G.brY + 0.5), 'air above the rule').toBeGreaterThanOrEqual(4)
        expect(optTop(0) + OPT_ROW_Y[0] - 0.5 - (OPT_RULE_Y + 0.5), 'air below the rule').toBeGreaterThanOrEqual(4)
        const both = sc.text.find((t) => t.id === 'key-both')!
        const md0 = sc.text.find((t) => t.id === `key-${opt[0]!.sys}-0`)
        expect(md0?.text, `${W} ${z} the first block's MD key`).toBe('MD')
        expect(md0!.box.y0 - both.box.y0, `${W} ${z}`).toBeGreaterThanOrEqual(24)
        expect(sc.text.filter((t) => t.box.y0 < OPT_RULE_Y + 0.5 && t.box.y1 > OPT_RULE_Y - 0.5 && t.box.x1 > G.x0).map((t) => t.id), `${W} ${z}: no text on the rule`).toEqual([])
        // the axis sits below the last block; nothing is drawn past the drawing
        const axis = sc.text.filter((t) => /^(age-|key-age$)/.test(t.id))
        expect(axis.length).toBeGreaterThan(0)
        expect(axis.filter((t) => t.box.y0 <= optTop(2) + OPT_ROW_Y[1] + G.LB).map((t) => t.id), `${W} ${z}`).toEqual([])
        expect(sc.text.every((t) => t.box.y1 <= riverH(3) + 0.5), `${W} ${z}`).toBe(true)
        // no two texts overlap
        const ts = sc.text
        for (let i = 0; i < ts.length; i++)
          for (let j = i + 1; j < ts.length; j++) {
            const p = ts[i]!.box
            const q = ts[j]!.box
            expect(p.x0 < q.x1 - 0.5 && q.x0 < p.x1 - 0.5 && p.y0 < q.y1 - 0.5 && q.y0 < p.y1 - 0.5, `${W} ${z} ${ts[i]!.id} × ${ts[j]!.id}`).toBe(false)
          }
      }
    expect(riverH(2) + CTL_H).toBeLessThanOrEqual(BODY_MAX_H)
    expect(riverH(3) + CTL_H).toBeGreaterThan(BODY_MAX_H)
    // the pending boxes: one link box and one band box for the Viṃśottarī rows and one more per block
    const boxes = pendingBoxes(W1440 + G.x0, 3)
    expect([boxes.links.length, boxes.bands.length, boxes.pd.length]).toEqual([4, 4, 1])
  })

  it('S18 2A-4 spoken: each opt-in period in view is said with its system, name, path, dates and link words, a band’s words after its link; S18-A1 over the new words', () => {
    const b = build(W1440, 'MD')
    const opt = optBlocks(W1440, b.input.win)
    const lines = spokenLines({
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: birth(),
      transitsTo: transitsEnd(birth()),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: 'the assumed ±5 min',
      seedSpread: null,
      rate: 'Viṃśottarī boundaries move −3.8 d per +1 min',
      rateVaries: null,
      balance: null,
      band: (p) => (p.lvl === 0 ? 'within the assumed ±5 min its start can fall from A to B' : null),
      bandsPending: false,
      failed: new Set(),
      bandsNote: null,
      opt: opt.map((o) => ({
        name: o.name,
        reading: `${o.name} rows, ${o.reading[0]}: ${o.readingTitle}.`,
        notes: [],
        rows: o.rows,
        rungs: o.rungs,
        title: (p) => String(p.key),
        path: (p) => p.p.path.join(' › '),
        say: (p) => (p.sign !== null ? charaSay(house, links, p.sign, X, (g) => g) : `${p.g} ${linkSay(linkFor(house, p.g!), X)}`),
        band: () => null,
      })),
      card: [],
      leftOut: [],
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    })
    // each block's reading (hidden text in the drawing) is said before its periods
    for (const o of opt) {
      const at = lines.indexOf(`${o.name} rows, ${o.reading[0]}: ${o.readingTitle}.`)
      expect(at, o.sys).toBeGreaterThan(0)
      expect(lines.findIndex((l) => l.startsWith(`${o.name} mahādaśā `) || l.startsWith(`${o.name} mahādaśās`)), o.sys).toBeGreaterThan(at)
    }
    expect(lines[0]).toContain('Viṃśottarī boundaries move −3.8 d per +1 min')
    for (const o of opt)
      for (const lvl of [0, 1] as const) {
        // the level a common noun after the system's name, lower case (C46)
        const head = (['mahādaśā', 'antardaśā'] as const)[lvl]
        const said = lines.filter((l) => l.startsWith(`${o.name} ${head} `))
        // a row on its midline is one line
        if (o.rungs[lvl] === 'mid') expect(lines, `${o.sys} ${lvl}`).toContain(`${o.name} ${head}s are below resolution at this zoom; zoom in to list them.`)
        else expect(said.length, `${o.sys} ${lvl}`).toBe(inWindow(o.rows[lvl], b.input.win).length)
      }
    expect(lines.filter((l) => l.startsWith('Mahādaśā ') && !l.endsWith('before birth')).every((l) => l.endsWith('; within the assumed ±5 min its start can fall from A to B'))).toBe(true)
    expect(lines.filter((l) => BARE.test(l))).toEqual([])
    // C46: a level's name is a common noun, a capital only where a line, a sentence or a title starts, in the spoken list
    // and in every title and text of the drawing with the three blocks
    const sc = riverBase({ ...b.input, opt }, measure)
    const words = [...lines, ...sc.static.flatMap((m) => (m.title ? [m.title] : [])), ...sc.text.flatMap((t) => [t.text, ...(t.title ? [t.title] : [])])]
    const midCap = /(?<!^|[.!?] )(?:Mahā|Antar|Pratyantar)daśā/u
    expect(words.filter((w) => midCap.test(w))).toEqual([])
    expect(words.some((w) => /mahādaśā|antardaśā/.test(w))).toBe(true)
  })

  it('no stroke of the drawing reaches past W (a scrolling drawing’s box clips there): the rows’ outlines and the outlined gocara bars end 0.5 px inside it, with the rows off and with the three blocks', () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        for (const [rows, sc] of [['off', b.scene], ['on', riverBase({ ...b.input, opt: optBlocks(W, b.input.win) }, measure)]] as const) {
          const past = sc.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.stroked && m.x + m.w + 0.5 > b.input.w + 1e-9)
          expect(past.map((m) => `${m.cls} to ${m.x + m.w}`), `${W} ${z} rows ${rows}`).toEqual([])
        }
        // the rows' outlines are there to be checked, and end at W − 0.5
        expect(rects(b.scene, 'inst-lane').length, `${W} ${z}`).toBeGreaterThan(0)
        for (const r of rects(b.scene, 'inst-lane')) expect(r.x + r.w).toBe(b.input.w - 0.5)
      }
  })

  it("a gocara bar that starts within W's last px keeps its 1 px least width at its instant (clamped to W it had a negative width, which the SVG rejects); one 3 px before the end stops 0.5 px inside W", () => {
    for (const W of WIDTHS)
      for (const z of Object.keys(zooms())) {
        const b = build(W, z)
        const tf = frameOf(b.input.w, b.input.win)
        const dpx = (b.input.win.end - b.input.win.start) / (b.input.w - G.x0)
        for (const [px, inside] of [[0.2, false], [3, true]] as const) {
          const s = b.input.win.end - px * dpx
          const q: TransitSpan = { body: 'Ju', kind: 'aspect', start: s, end: b.input.win.end + 400, nth: null, sign: null, enteredBy: null, leftBy: null }
          const sc = riverBase({ ...b.input, lanes: { ...b.input.lanes, Ju: [q] } }, measure)
          const bar = sc.static.find((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && m.cls.startsWith('br-tro') && m.data?.s === s)
          const at = `${W} ${z} ${px} px before the end`
          expect(bar, at).toBeDefined()
          expect(bar!.w, at).toBeGreaterThanOrEqual(1)
          expect(Math.abs(timeXInv(tf, svgX(bar!.x)) - s) / SEC, at).toBeLessThanOrEqual(1)
          if (inside) expect(bar!.x + bar!.w, at).toBeCloseTo(b.input.w - 0.5, 9)
        }
      }
  })
})

describe('Bhāva River: 2A-4 review 1 (IN-river §11.2, §11.3)', () => {
  const S = (): ReturnType<typeof mergeCalcSettings> => mergeCalcSettings({})
  /** The reference chart's input at another local time on 1987-08-23 (Chennai, the reference place), or another U. */
  const refAt = (day: number, hour: number, minute: number, extra: Partial<ChartInput> = {}): ChartResult => computeChart({ ...states.reference!.input, ...extra, dateTime: { year: 1987, month: day < 23 ? 9 : 8, day, hour, minute, second: 0 } }, S())
  const lifeOf = (c: ChartResult): TimeWindow => lifeSpan(treeLevels(c.dashas.vimshottari, periodId)[0])
  /** DA2 for one system over a window, asked again wider while an own piece reaches past it (as BhavaRiver asks). */
  const envs = (c: ChartResult, sy: DashaSystem, depth: 1 | 2 | 3, win: TimeWindow): { envs: DashaBoundaryEnvelope[]; asks: number; need: number } => {
    const uSec = c.sensitivity!.uncertaintySec
    let reach = 0
    for (let asks = 1; ; asks++) {
      const need = bandNeed(expectedShift(c.dashas[sy], uSec), reach)
      const out = chunks(bandWindow(win, lifeOf(c), need)).map((w) => dashaBoundaryEnvelope({ input: c.input, settings: c.settings, system: sy, uncertaintySec: uSec, depth, startJdUt: w.start, endJdUt: w.end }))
      const r = ownReach(out)
      if (bandNeed(0, r) <= need + 1e-9) return { envs: out, asks, need }
      reach = r
    }
  }
  const TEXT = { within: 'the assumed ±5 min', date: (jd: number) => String(jd), dateTime: (jd: number) => `${jd}T`, pathAt: () => null, num: (x: string) => x }
  const birth = (): number => chart.dashas.vimshottari.jdBirthUt

  it('polar: DA2 refuses a system the Lagna seeds (Cara; Viṃśottarī under seed `lagna`) and answers the others, so the river asks only those and one refusal never holds another system’s bands', () => {
    const c = computeChart(states.polar!.input, S())
    expect(lagnaOff(c, c)).toBe('polar')
    const t0 = c.dashas.vimshottari.jdBirthUt
    const ask = (sy: DashaSystem, cc: ChartResult = c): (() => DashaBoundaryEnvelope) => () => dashaBoundaryEnvelope({ input: cc.input, settings: cc.settings, system: sy, uncertaintySec: cc.sensitivity!.uncertaintySec, depth: 2, startJdUt: t0, endJdUt: t0 + 30 * 365.25 })
    for (const sy of ['vimshottari', 'yogini', 'ashtottari'] as const) {
      expect(lagnaSeeded(sy, c.settings.dasha.vimshottari.seed), sy).toBe(false)
      expect(ask(sy)().maxDevDays, sy).toBeGreaterThan(0)
    }
    expect(lagnaSeeded('chara', c.settings.dasha.vimshottari.seed)).toBe(true)
    expect(ask('chara')).toThrow(/polar rule/)
    // Viṃśottarī seeded by the Lagna: refused there too, and the river does not ask for it
    const lagnaSeed = computeChart(states.polar!.input, mergeCalcSettings({ dasha: { vimshottari: { seed: 'lagna' } } } as Parameters<typeof mergeCalcSettings>[0]))
    expect(lagnaSeeded('vimshottari', lagnaSeed.settings.dasha.vimshottari.seed)).toBe(true)
    expect(ask('vimshottari', lagnaSeed)).toThrow(/polar rule/)
    // every Cara period there varies with the birth time (the Lagna's stability is not computed), and Cara is offered
    expect(charaVaries(c, 'polar')).toBe(true)
    expect(optOffer('polar').every((q) => q.why === null)).toBe(true)
  })

  it('the DA2 window reaches past the view by the widest shift: at U 15 min and 1 h, the one-month and AD zooms draw every wash the engine gives over a wide window (it missed one at U 15 min)', () => {
    for (const min of [15, 60] as const) {
      const c = computeChart({ ...states.reference!.input, timeAccuracyMin: min }, S())
      expect(c.sensitivity!.uncertaintySec).toBe(min * 60)
      const [cmd, cad] = treeLevels(c.dashas.vimshottari, periodId)
      const life = lifeSpan(cmd)
      const a = atTime(cad, NOW)!
      // the review's view: one month ending 43 d before the running AD's end (a boundary just past the old window)
      const views: Record<string, TimeWindow> = { '1 month': { start: NOW - MIN_SPAN_DAYS / 2, end: NOW + MIN_SPAN_DAYS / 2 }, 'review 1 month': { start: a.e - 43 - MIN_SPAN_DAYS, end: a.e - 43 }, AD: fitWindow(a.s, a.e, life) }
      for (const [z, win] of Object.entries(views)) {
        const birth = c.dashas.vimshottari.jdBirthUt
        const got = envs(c, 'vimshottari', 2, win)
        const r = ownReach(got.envs)
        const wide = dashaBoundaryEnvelope({ input: c.input, settings: c.settings, system: 'vimshottari', uncertaintySec: min * 60, depth: 2, startJdUt: Math.max(life.start, win.start - 3 * r - 30), endJdUt: Math.min(life.end, win.end + 3 * r + 30) })
        for (const lvl of [1, 2]) {
          const want = bandIntervals(bandsOf([wide], lvl), win, birth)
          const iv = bandIntervals(bandsOf(got.envs, lvl), win, birth)
          expect(iv.length, `U ${min} ${z} L${lvl}`).toBe(want.length)
          iv.forEach(([p, q], i) => {
            expect(Math.abs(p - want[i]![0]) / SEC, `U ${min} ${z}`).toBeLessThanOrEqual(1)
            expect(Math.abs(q - want[i]![1]) / SEC, `U ${min} ${z}`).toBeLessThanOrEqual(1)
          })
        }
        // the window held reaches past the view by at least every own piece's reach
        expect(got.need, `U ${min} ${z}`).toBeGreaterThanOrEqual(r)
        if (min === 15 && z === 'review 1 month') {
          // the old window (the view's span on each side) drew none of the wash the engine gives over the view's last 14.7 d
          const old = chunks(bandWindow(win, life)).map((w) => dashaBoundaryEnvelope({ input: c.input, settings: c.settings, system: 'vimshottari', uncertaintySec: 900, depth: 2, startJdUt: w.start, endJdUt: w.end }))
          expect(bandIntervals(bandsOf(old, 2), win, birth)).toEqual([])
          expect(bandIntervals(bandsOf(got.envs, 2), win, birth).length).toBeGreaterThan(0)
        }
      }
    }
  }, 300_000)

  it('row mode reads the pieces as drawn: 2 min after the Moon enters Aśleṣā the AD row says 21 d, never the cycle’s jump before birth (43822 d); Yoginī 2 min after it enters Aśvinī says the jump in view apart from the own range', () => {
    // Chennai 1987-08-23 00:26 IST, U 300 s: the Moon entered Aśleṣā at 00:24
    const c = refAt(23, 0, 26)
    const birth = c.dashas.vimshottari.jdBirthUt
    const life = lifeOf(c)
    const kpx = W1440 / (life.end - life.start)
    const ads = bandsOf(envs(c, 'vimshottari', 2, life).envs, 2)
    const far = ads.filter((b) => b.pieces.some(([lo]) => b.jd + lo < birth && lo < -40000))
    expect(far.length).toBeGreaterThan(0)
    const rb = rowBands(ads, life, birth, kpx, { ...TEXT, what: 'antardaśā' })
    expect(rb.mode).toBe('row')
    expect(rb.widest).toBe('21 d')
    expect(rb.rowTitle).not.toMatch(/4382\d/)
    expect(rb.rowTitle).toMatch(/moves from 1\d\.\d\u00a0d earlier to 20\.5\u00a0d later:/)
    // each band's own title still names the far piece (`, or from …`)
    expect(bandDates(far[0]!, (jd) => String(Math.round(jd)), (jd) => String(jd))).toMatch(/, or from /)
    // Yoginī: Chennai 1987-09-10 17:24 IST, the Moon entered Aśvinī at 17:22; each boundary's other cycle falls in view
    const y = refAt(10, 17, 24)
    expect(y.bodies.Mo.lon).toBeLessThan(0.1)
    const yb = y.dashas.vimshottari.jdBirthUt
    const yl = lifeOf(y)
    const yAds = bandsOf(envs(y, 'yogini', 2, yl).envs, 2)
    const shifts = drawnShifts(yAds, yl, yb)
    const own = shifts.filter((q) => q.own)
    const jumps = shifts.filter((q) => !q.own)
    expect(jumps.length).toBeGreaterThan(0)
    expect(Math.max(...own.map((q) => Math.max(-q.lo, q.hi)))).toBeLessThan(10)
    const yr = rowBands(yAds, yl, yb, W1440 / (yl.end - yl.start), { ...TEXT, what: 'Yoginī antardaśā' })
    expect(yr.rowTitle).toMatch(/moves from \d\.\d\u00a0d earlier to \d\.\d\u00a0d later, or jumps to another cycle as far as /)
    expect(yr.widest).toBe(shiftFigure(widestShift(shifts)))
    expect(jumpWords(-5476.4, 7677)).toBe('as far as 5476.4 d earlier or 7677.0 d later')
    expect(jumpWords(0, 7677)).toBe('as far as 7677.0 d later')
  }, 120_000)

  it('Cara’s boundaries move by U alone: at the whole life its row note says 5 min and its title 5 min earlier to 5 min later; a sub-day piece is said by its ends’ times', () => {
    const life = lifeSpan(md)
    const kpx = W1440 / (life.end - life.start)
    const bands = bandsOf(envs(chart, 'chara', 2, life).envs, 2)
    const rb = rowBands(bands, life, birth(), kpx, { ...TEXT, what: 'Cara antardaśā' })
    expect(rb.mode).toBe('row')
    expect(rb.widest).toBe('5 min')
    expect(rb.rowTitle).toContain('5 min earlier to 5 min later')
    const b = bands.find((q) => q.jd > birth())!
    expect(bandDates(b, (jd) => `D${jd}`, (jd) => `T${jd}`)).toBe(`from T${b.jd + b.pieces[0]![0]} to T${b.jd + b.pieces[0]![1]}`)
    expect(shiftFigure(5 / 1440)).toBe('5 min')
    expect(shiftFigure(3.2 / 24)).toBe('4 h')
    expect(shiftWords(-5 / 1440, 5 / 1440)).toBe('5 min earlier to 5 min later')
    expect(shiftWords(-0.5, 2)).toBe('0.5 d earlier to 2.0 d later')
  }, 120_000)

  it('Cara has no other cycle: where the Lagna changes sign within ±U (Chennai 1987-08-23 05:35, Karka to Siṃha at 05:37) its row says the whole sequence changes, with the reach in years; the other systems keep “another cycle”', () => {
    const c = refAt(23, 5, 35)
    const b0 = c.dashas.vimshottari.jdBirthUt
    const life = lifeOf(c)
    const bands = bandsOf(envs(c, 'chara', 2, life).envs, 2)
    const jumps = drawnShifts(bands, life, b0).filter((q) => !q.own)
    expect(jumps.length).toBeGreaterThan(0)
    const kpx = W1440 / (life.end - life.start)
    const rb = rowBands(bands, life, b0, kpx, { ...TEXT, what: 'Cara antardaśā', sequence: true })
    expect(rb.rowTitle).toMatch(/, or, where the Lagna changes sign within the assumed ±5 min, the whole sequence changes and it moves as far as \d+\.\d\u00a0d \(\d+\.\d\u00a0y\) earlier/)
    expect(rb.rowTitle).not.toContain('another cycle')
    // the same bands without the Cara words read as a cycle's jump (Viṃśottarī, Yoginī and Aṣṭottarī)
    expect(rowBands(bands, life, b0, kpx, { ...TEXT, what: 'Cara antardaśā' }).rowTitle).toContain('or jumps to another cycle as far as')
    // the probe's figure (22280.6 d, 61.0 y): years beside the days from a year up, never under it
    expect(jumpWords(-22280.6, 22280.6, true)).toBe('as far as 22280.6\u00a0d (61.0\u00a0y) earlier or 22280.6\u00a0d (61.0\u00a0y) later')
    expect(jumpWords(-200, 0, true)).toBe('as far as 200.0\u00a0d earlier')
    expect(jumpWords(-22280.6, 22280.6)).toBe('as far as 22280.6\u00a0d earlier or 22280.6\u00a0d later')
  }, 120_000)

  it('row mode by local density: the PD row whose short periods crowd (1 px = 4.2 d and 6.7 d, the zoom from the running MD) is a row note, though its average pitch is over 12 px; the AD row at the AD zoom is drawn one by one', () => {
    const life = lifeSpan(md)
    const d0 = defaultWindow(md, NOW)
    const zin = zoomAbout(d0, ZOOM_FACTOR, NOW)
    const views: Record<string, TimeWindow> = { in: zin, '25 %': { start: zin.start + (d0.start - zin.start) * 0.25, end: zin.end + (d0.end - zin.end) * 0.25 } }
    const pd = bandsOf(envs(chart, 'vimshottari', 3, life).envs, 3)
    let local = 0
    for (const [z, win] of Object.entries(views)) {
      const kpx = W1440 / (win.end - win.start)
      const lifePx = (win.end - Math.max(win.start, birth())) * kpx
      const iv = bandIntervals(pd, win, birth())
      const n = bandsInView(pd, win, birth())
      expect(bandMode(iv, n, kpx, lifePx), z).toBe('row')
      const cov = iv.reduce((t, [p, q]) => t + (q - p) * kpx, 0) / lifePx
      if (cov <= 0.5 && lifePx / n > 12) local++
    }
    // the local rule decided at least one of them (the average rule said `each`)
    expect(local).toBeGreaterThan(0)
    const a = atTime(ad, NOW)!
    const win = fitWindow(a.s, a.e, life)
    const adb = bandsOf(envs(chart, 'vimshottari', 2, win).envs, 2)
    const kpx = W1440 / (win.end - win.start)
    expect(bandMode(bandIntervals(adb, win, birth()), bandsInView(adb, win, birth()), kpx, (win.end - Math.max(win.start, birth())) * kpx)).toBe('each')
  }, 120_000)

  it('an unknown time offers no opt-in row (each says why): over a Kṛttikā seed’s span the Aṣṭottarī boundaries move further than the Viṃśottarī spread the summary says (Chennai 2000-01-16, seed Sūrya)', () => {
    expect(optOffer('unknown').map((q) => q.why)).toEqual(OPT_SYSTEMS.map((sy) => OPT_WITHHELD_UNKNOWN[sy]))
    expect(optOffer(null).every((q) => q.why === null)).toBe(true)
    const natal = computeChart({ ...states.unknownTime!.input, name: 'River Kṛttikā 2000', dateTime: { year: 2000, month: 1, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false }, S())
    const cand = natal.unknownTime!.dashaCandidates.find((q) => q.system === 'vimshottari' && q.nakshatras[0] === 2)!
    expect(cand.seedLord).toBe('Su')
    const mid = computeChart(candidateInput(natal, (cand.utWindow.start + cand.utWindow.end) / 2), S())
    const N = Math.max(...seedSpread(mid.dashas.vimshottari.periods[0]!.endJdUt, cand.md1EndEarliest, cand.md1EndLatest)!)
    const ends = [cand.utWindow.start + 2 / 86400, cand.utWindow.end - 2 / 86400].map((t) => computeChart(candidateInput(natal, t), S()))
    const move = (sy: DashaSystem): number => Math.max(...ends.map((e) => Math.abs(e.dashas[sy].periods[3]!.startJdUt - mid.dashas[sy].periods[3]!.startJdUt)))
    expect(move('vimshottari')).toBeLessThanOrEqual(N)
    expect(move('ashtottari')).toBeGreaterThan(N + 30)
  }, 120_000)

  it('Cara varies where the Lagna changes sign within ±U (Chennai 1987-08-23 05:35, Karka to Siṃha at 05:37): every Cara period is open and every label carries the Varies rule, under either reference; not at the reference chart’s 04:52', () => {
    const c = refAt(23, 5, 35)
    const p5 = refAt(23, 5, 40)
    expect([c.dashas.chara.periods[0]!.key, p5.dashas.chara.periods[0]!.key]).toEqual([3, 4])
    expect(c.dashas.chara.periods.slice(0, 3).map((p) => p.key)).not.toEqual(p5.dashas.chara.periods.slice(0, 3).map((p) => p.key))
    expect(charaVaries(c, lagnaOff(c, c))).toBe(true)
    expect(charaVaries(chart, lagnaOff(chart, chart))).toBe(false)
    expect(charaVaries(c, 'unknown')).toBe(false)
    // drawn: every Cara segment after birth marked open, every Cara label with its Varies rule
    const b = build(W1440, 'MD')
    const [om, oa] = optLevels(c.dashas.chara, periodId)
    const win = b.input.win
    const span = win.end - win.start
    const blk: OptBlock = {
      sys: 'chara',
      name: 'Cara',
      reading: ['by lord and occupants', 'a convention'],
      readingTitle: 'r',
      notes: [{ text: 'varies with birth time', title: 'Every Cara period … depends on the birth time' }],
      varies: true,
      vary: null,
      rows: [om, oa],
      rungs: [rowRung((medianDays(om, win) * W1440) / span, undefined), rowRung((medianDays(oa, win) * W1440) / span, undefined)],
      link: (p) => optLink(house, links, p),
      open: () => true,
      label: (p) => `S${p.sign}`,
      title: (p) => `cara ${String(p.key)}`,
      bands: [null, null],
    }
    const sc = riverBase({ ...b.input, opt: [blk] }, measure)
    expect(auditScene(sc).problems).toEqual([])
    const labs = sc.text.filter((t) => t.id.startsWith('lab-') && t.data?.sys === 'chara')
    expect(labs.length).toBeGreaterThan(0)
    const vys = lines(sc, 'br-vy')
    for (const t of labs) {
      const l = vys.find((q) => q.data?.vy === t.id)
      expect(l, t.id).toBeDefined()
      // under the words, inside the label band
      expect(l!.p0[1]).toBeGreaterThan(t.box.y1)
      expect(l!.p0[1]).toBeLessThan(t.box.y0 + G.LB)
    }
    const segs = sc.static.filter((m) => m.t === 'rect' && /^inst-seg-[ab]$/.test(m.cls) && m.data?.sys === 'chara' && m.data?.link !== 'before')
    expect(segs.length).toBeGreaterThan(0)
    expect(segs.every((m) => m.data?.open === 1)).toBe(true)
    const note = sc.text.find((t) => t.id === 'opt-chara-n0')!
    expect(note.text).toBe('varies with birth time')
    expect(note.cls.split(' ')).toContain('br-cau')
    expect(note.box.y1).toBeLessThanOrEqual(optTop(0) + 82)
  }, 120_000)

  it('the card body’s room keeps the view inside its region; the sticky top axis holds the now label, the scale and the year ticks, never the card column', () => {
    expect(riverBodyRoom(800, 500, 300)).toBe(Math.floor(800 - VIEW_FIT.gap - TREE_MIN - 200))
    expect(TREE_MIN).toBe(202)
    const { scene } = build(W1440, 'MD')
    const band = axisBand(scene)
    expect(AXIS_BAND_H).toBe(G.rows[0] - 3)
    const ids = band.text.map((t) => t.id)
    expect(ids).toContain('now')
    expect(ids).toContain('scale')
    expect(ids.some((i) => i.startsWith('tk-'))).toBe(true)
    expect(band.text.every((t) => t.box.x0 >= G.keyX && t.box.y0 < AXIS_BAND_H)).toBe(true)
    expect(band.marks.some((m) => m.cls === 'br-tick')).toBe(true)
    expect(scene.text.filter((t) => t.box.y0 < AXIS_BAND_H && t.box.x0 < G.keyX).every((t) => !ids.includes(t.id))).toBe(true)
    // the base drawing never scrolls: the room keeps at least it
    expect(Math.max(CTL_H + RIVER_H, Math.min(BODY_MAX_H, 200))).toBe(CTL_H + RIVER_H)
  })
})

describe('Bhāva River: the control row (IN-river §1, §6)', () => {
  it('the link legend never runs under the key groups: the first rung that fits on one line, else on two lines (a key under a key), at every room; with qualifiers too', () => {
    const m = (w: string): number => measure(w, LEG.font, 400)
    // the spec's measures: a key is its 14 px swatch slot (a qualifier's ring and dots in it too, so a column's words
    // start at one x; review 2 item 11), 4 px and its words; 16 px between keys or columns; on two lines the solid key
    // over the tint key, then the rail key over the qualifier keys, both side by side under it (review 2 item 11: they
    // stood split, `disputed` in a column of its own; then, in a column of their own, they overran the row at 1280)
    expect(LEG.sw).toBe(14)
    expect(legendColumns(0)).toEqual([[[0], [1]], [[2]]])
    expect(legendColumns(1)).toEqual([[[0], [1]], [[2], [3]]])
    expect(legendColumns(2)).toEqual([[[0], [1]], [[2], [3, 4]]])
    const keyW = (t: readonly string[], qs: readonly string[]): number[] => [...t, ...qs].map((w) => 14 + 4 + m(w))
    const oneW = (t: readonly string[], qs: readonly string[]): number => keyW(t, qs).reduce((a, w) => a + w, 0) + (t.length + qs.length - 1) * 16
    const twoW = (t: readonly string[], qs: readonly string[]): number => {
      const k = keyW(t, qs)
      const quals = qs.length ? k.slice(3).reduce((a, w) => a + w, 0) + (qs.length - 1) * 16 : 0
      return Math.max(k[0]!, k[1]!) + 16 + Math.max(k[2]!, quals)
    }
    const h7 = links.houses[6]!
    let twoSeen = 0
    for (const [h, x] of [[house, X], [h7, 7]] as const) {
      const rungs = legendLadder(h, x)
      const qs = qualsAt(h)
      expect(qs.length, `X ${x}: a qualifier key`).toBeGreaterThan(0)
      let last = { rank: -1 }
      for (let room = 120; room <= 1100; room += 1) {
        const f = legendFit(rungs, qs, room, m)
        const i = rungs.indexOf(f.keys as [string, string, string])
        const firstOne = rungs.findIndex((t) => oneW(t, qs) <= room)
        const firstTwo = rungs.findIndex((t) => twoW(t, qs) <= room)
        if (firstOne >= 0) expect([f.two, i], `X ${x}, room ${room}: one line, the first rung that fits`).toEqual([false, firstOne])
        else if (firstTwo >= 0) expect([f.two, i], `X ${x}, room ${room}: two lines, the first rung that fits`).toEqual([true, firstTwo])
        else expect([f.two, i], `X ${x}, room ${room}: the last rung on two lines`).toEqual([true, rungs.length - 1])
        if (firstOne >= 0 || firstTwo >= 0) expect((f.two ? twoW : oneW)(f.keys, qs), `X ${x}, room ${room}: within the room`).toBeLessThanOrEqual(room)
        // a wider room never takes a shorter form (two lines rank under one; a later rung under an earlier)
        const rank = (f.two ? 0 : 100) + (rungs.length - i)
        expect(rank, `X ${x}, room ${room}`).toBeGreaterThanOrEqual(last.rank)
        last = { rank }
        if (f.two && firstOne < 0 && oneW(rungs[rungs.length - 1]!, qs) > room && twoW(rungs[rungs.length - 1]!, qs) <= room) twoSeen++
      }
    }
    // the room the narrowest rung missed on one line (1280 with the `All three` caps) takes two lines within it
    expect(twoSeen).toBeGreaterThan(0)
    // the e2e's 1280 room with the three rows on (354 px, run S18-w3-b3fix-r1), at X = 10 with both qualifiers: two lines
    // within it (in a column of their own the qualifiers took 360)
    const at1280 = legendFit(legendLadder(house, X), qualsAt(house), 354, m)
    expect(at1280.two).toBe(true)
    expect(twoW(at1280.keys, qualsAt(house))).toBeLessThanOrEqual(354)
  })
})

describe('Bhāva River: 2A-4 review 2 (the rule line, C23, the rate, the fade, the card ring, casing, keys)', () => {
  const checksOf = (): ReturnType<typeof mdCheck>[] => [mdCheck(md), contiguityCheck([md, ad])]

  it('the rule line keeps its source until the tags have gone to the title (C72): the checks fold, then count; the tags shorten, then go; then the source, the tags back in the room it leaves; then the short `what`, the tags back again; `Rule` alone last', () => {
    expect(RULE_WHAT_SHORT).not.toContain(RULE_SOURCE)
    const cited = `${RULE_WHAT} · ${RULE_SOURCE}`
    const savs = [null, { variant: 'bphs', bav: 'BPHS', bavItem: 'Bhinnāṣṭakavarga tables' }, { variant: 'other', bav: 'other', bavItem: 'Bhinnāṣṭakavarga tables' }] as const
    for (const ref of ['lagna', 'moon'] as const)
      for (const sav of savs)
        for (const cara of [false, true]) {
          const tags = ruleTags(ref, 'seventh', sav, cara)
          const rungs = ruleLadder({ what: RULE_WHAT, whatShort: RULE_WHAT_SHORT, source: RULE_SOURCE, tags, checks: checksOf() })
          const at = `${ref} ${sav?.variant ?? 'none'} cara ${cara}`
          for (const r of rungs) expect((r.what ?? '').split(RULE_SOURCE).length - 1, `${at}: ${r.what}`).toBeLessThanOrEqual(1)
          // the full line, then the checks folded behind the first, then as their count, the tags and the source kept
          expect(rungs.slice(0, 3), at).toEqual([
            { what: cited, tags: 'full', checks: 'all' },
            { what: cited, tags: 'full', checks: 'first' },
            { what: cited, tags: 'full', checks: 'count' },
          ])
          // the tags in their short forms where one has a short form, then moved to the title one at a time from the
          // last (the kit keeps the first `kept` drawn; the rule line has no Unverified Badge, IN-river §1), the source
          // still drawn; then
          // the source to the title and the tags back in the room it leaves (in their words, short, gone one at a
          // time), the long `what` before any rung of the short one, which takes the tags the same way (IK §11 rungs
          // 6–11). The river's moving tags: gocara, the reference and the nodes, the BAV tables when not BPHS's, Cara
          const short = tags.some((t) => t.short !== undefined && t.short !== t.text)
          const m = tags.length
          expect(m, at).toBe(3 + (sav?.variant === 'other' ? 1 : 0) + (cara ? 1 : 0))
          const gone: TagsForm[] = [...Array.from({ length: m - 1 }, (_, j) => ({ kept: m - 1 - j })), 'none']
          const back = (what: string): RuleRung[] => [{ what, tags: 'full', checks: 'count' }, ...(short ? [{ what, tags: 'short' as const, checks: 'count' as const }] : []), ...gone.map((g) => ({ what, tags: g, checks: 'count' as const }))]
          expect(rungs.slice(3), at).toEqual([
            ...(short ? [{ what: cited, tags: 'short', checks: 'count' }] : []),
            ...gone.map((g) => ({ what: cited, tags: g, checks: 'count' })),
            ...back(RULE_WHAT),
            ...back(RULE_WHAT_SHORT),
            { what: null, tags: 'none', checks: 'count' },
          ])
          // the citation is drawn on every rung before the first whose tags are all gone (C72: it outranks them)
          const allGone = rungs.findIndex((r) => r.tags === 'none')
          expect(rungs.slice(0, allGone + 1).every((r) => r.what === cited), at).toBe(true)
        }
  })

  it('a rule-line tag’s words, full and short, hold no bracket: the chip is the bracket and the kit says the kind (IK §11; T-AUDIT failed `gocara [modern]` and `Cara [convention]`, run S18-w3-r3), over both references, the nodes, three BAV settings and the Cara tag; no tag is unverified', () => {
    const savs = [null, { variant: 'bphs', bav: 'BPHS', bavItem: 'Bhinnāṣṭakavarga tables' }, { variant: 'other', bav: 'other', bavItem: 'Bhinnāṣṭakavarga tables' }] as const
    let n = 0
    for (const ref of ['lagna', 'moon'] as const)
      for (const nodes of ['seventhOnly', 'none', 'jupiterLike'])
        for (const sav of savs)
          for (const cara of [false, true])
            for (const t of ruleTags(ref, nodes, sav, cara))
              for (const w of [t.text, t.short ?? t.text]) {
                expect(w, `${ref} ${nodes} ${sav?.variant ?? 'none'} cara ${cara}`).not.toMatch(/[[\]]/)
                n++
              }
    expect(n).toBeGreaterThan(0)
    expect(ruleTags('lagna', 'seventhOnly', null, true).map((t) => [t.text, t.short ?? null, t.kind])).toEqual([
      ['gocara aspects: K. N. Rao', 'gocara aspects', 'modern'],
      ['ref Lagna', null, 'variant'],
      ['node dṛṣṭi seventh only', 'nodes seventh only', 'variant'],
      ['Cara by lord and occupants', 'Cara: lord, occupants', 'convention'],
    ])
    // no rule-line tag is unverified (S18 port-C review 2 items 4 and 14): the kit draws an unverified tag as the bare
    // word `Unverified` on every rung, which right after the dashed `gocara aspects: K. N. Rao` chip read as that tag's;
    // the double transit's Badge stands beside its own key in the caption band ("the Unverified Badge stands after the
    // caption band’s double-transit key …")
    for (const ref of ['lagna', 'moon'] as const)
      for (const nodes of ['seventhOnly', 'none', 'jupiterLike'])
        for (const sav of savs)
          for (const cara of [false, true]) {
            const tags = ruleTags(ref, nodes, sav, cara)
            expect(tags.filter((t) => t.kind === 'unverified'), `${ref} ${nodes} ${sav?.variant ?? 'none'} cara ${cara}`).toEqual([])
            expect(tags.map(tagSaid).some((w) => /Unverified/.test(w)), `${ref} ${nodes}`).toBe(false)
          }
    // the nodes' tag names where the setting is, in the catalogue's path (review 2 item 16: `Settings › Jaimini`, no such
    // section)
    expect(ruleTags('lagna', 'seventhOnly').find((t) => t.text.startsWith('node'))?.title).toBe('Rāhu and Ketu dṛṣṭi in force (Settings › Dignity, aspects, Jaimini › Node aspects)')
    // the Lagna seed's words name the setting the same way, in the card and the Daśā view (`Settings › Daśā seed` and
    // `Settings › Daśā` named no section)
    expect(settingPointer('dasha.vimshottari.seed')).toBe('Daśā systems › Viṃśottarī seed')
    for (const f of ['src/renderer/src/instruments/river/BhavaRiver.tsx', 'src/renderer/src/views/Dashas.tsx']) {
      const src = readFileSync(resolve(f), 'utf8')
      expect(src, f).toContain("Settings › ${settingPointer('dasha.vimshottari.seed')}")
      expect(src, f).not.toMatch(/Settings › (Daśā seed|Daśā\)|Jaimini\))/)
    }
    // the short forms keep what is modern, the transit aspects, never gocara as a whole (review 2 item 21: `gocara: K. N.
    // Rao` named the classical occupation K. N. Rao's)
    for (const t of ruleTags('lagna', 'none').filter((q) => q.kind === 'modern')) expect(t.short ?? t.text).toMatch(/aspects/)
    expect(BOTH_UNVERIFIED).toMatch(/double transit.*K\. N\. Rao.*was not read$/)
    expect(BOTH_UNVERIFIED).not.toMatch(/GO\d/)
    // the tags as the card sets them, their figures in the numerals setting (`ruleTagsIn`; e2e S18-w3-fix1-r1 found a
    // tag title's year raw under Devanagari numerals); the words, the short forms and the kinds stay as they are
    const deva = (t: string): string => citedNumerals(t, 'devanagari')
    const raw = ruleTags('lagna', 'seventhOnly', { variant: 'x', bav: 'BAV 7', bavItem: 'tables' }, true)
    const set = ruleTagsIn(raw, deva)
    expect(set.flatMap((t) => [t.text, t.short ?? '', t.title ?? ''])).toEqual(raw.flatMap((t) => [deva(t.text), t.short === undefined ? '' : deva(t.short), t.title === undefined ? '' : deva(t.title)]))
    expect(set.map((t) => [t.kind, t.short === undefined])).toEqual(raw.map((t) => [t.kind, t.short === undefined]))
    expect(set.every((t) => !/[0-9]/.test(`${t.text} ${t.short ?? ''} ${t.title ?? ''}`))).toBe(true)
  })

  it('C23: a citation keeps its Latin digits under Devanagari numerals (BPHS, PD, C31’s words, a varga key); every other figure follows the setting', () => {
    const deva = (t: string): string => citedNumerals(t, 'devanagari')
    const d = (t: string): string => toNumerals(t, 'devanagari')
    // the source cites BPHS 26.2–5 and chapters 52–60 (review 1 item 2: `26.2–5, 52–60` read as verses 52–60 of ch. 26)
    expect(RULE_SOURCE).toBe('BPHS 26.2–5; ch. 52–60')
    expect(deva(`Rule · ${RULE_WHAT} · ${RULE_SOURCE}`)).toBe(`Rule · ${RULE_WHAT} · BPHS 26.2–5; ch. 52–60`)
    expect(deva('(BPHS ch. 52–60; one condition among several)')).toBe('(BPHS ch. 52–60; one condition among several)')
    expect(deva(`Ju occupies 10 and also rules the 12th from 10, ${qualWords('disputed', true, false)}`)).toBe(`Ju occupies ${d('10')} and also rules the ${d('12')}th from ${d('10')}, disputed (BPHS 34.2–7 against PD 15.5)`)
    expect(deva(`Ve rules 11 and also rules the 6th from 11, ${qualWords('disputed', true, true)}`)).toBe(`Ve rules ${d('11')} and also rules the ${d('6')}th from ${d('11')}, disputed (PD 15.1 against PD 15.5)`)
    expect(deva(`rules 10 and also rules the 8th from 10, ${qualWords('excepted', false, false)}`)).toBe(`rules ${d('10')} and also rules the ${d('8')}th from ${d('10')}, excepted (BPHS 34.2–7)`)
    // a reading's chapter (`BPHS 34’s lines`) keeps its digits; its ordinals follow the setting
    expect(deva(qualReading({ qual: 'disputed', occupies: false, rules: false, rail: 6 })!)).toBe(`BPHS 34.2–7 says the lord of a koṇa (the ${d('1')}st, ${d('5')}th or ${d('9')}th) gives auspicious results and the ${d('6')}th lord evil ones, and this graha is both, counted from the bhāva; BPHS 34’s lines for each Lagna differ, so the rail shows the lordship alone.`)
    expect(deva('Each yoginī’s period reads the link to 10 of the graha born of her (BPHS 46.195–199)')).toBe(`Each yoginī’s period reads the link to ${d('10')} of the graha born of her (BPHS 46.195–199)`)
    // a verse it is read against is a citation too (`15.5` names PD 15.5), with or without its book repeated
    expect(deva('PD 15.1 against 15.5')).toBe('PD 15.1 against 15.5')
    expect(deva('disputed (occupies 10, PD 15.1 against PD 15.5)')).toBe(`disputed (occupies ${d('10')}, PD 15.1 against PD 15.5)`)
    // an identifier, a figure joined to a letter before it, keeps its digits: a varga key, the river's lord notation (the
    // river's own helper wrote `L७`, the shared one does not; display §4.4)
    expect(deva('D9: the 7th from the Lagna there, L7 Me in 7')).toBe(`D9: the ${d('7')}th from the Lagna there, L7 Me in ${d('7')}`)
    expect(deva('L8 from 10')).toBe(`L8 from ${d('10')}`)
    expect(deva('L10 Me in 2')).toBe(`L10 Me in ${d('2')}`)
    expect(deva('BPHS 11, R. Santhanam tr. · 10 Karma')).toBe(`BPHS 11, R. Santhanam tr. · ${d('10')} Karma`)
    // a figure beside a citation is still converted; Latin numerals and a second pass change nothing
    expect(deva('MD years 120 · BPHS ch. 52–60')).toBe(`MD years ${d('120')} · BPHS ch. 52–60`)
    expect(citedNumerals(`10 · ${RULE_SOURCE}`, 'latin')).toBe(`10 · ${RULE_SOURCE}`)
    const once = deva(`MD years 120 · ${RULE_SOURCE} · D10`)
    expect(deva(once)).toBe(once)
    // toNumerals alone turns the citation's digits (the defect)
    expect(d(RULE_SOURCE)).not.toBe(RULE_SOURCE)
  })

  it('the rule line’s checks take the numerals setting (label and text), as the Sandhi Ladder’s do; the rest of each check is kept', () => {
    const cs = checksOf()
    const got = ruleChecks(cs, (t) => citedNumerals(t, 'devanagari'))
    expect(got.map((c) => c.label)).toEqual(cs.map((c) => toNumerals(c.label, 'devanagari')))
    expect(got[0]!.label).toBe(`MD years ${toNumerals('120', 'devanagari')}`)
    got.forEach((c, i) => expect({ ...c, label: cs[i]!.label, text: cs[i]!.text }).toEqual(cs[i]))
    expect(ruleChecks(cs, (t) => citedNumerals(t, 'latin'))).toEqual(cs)
  })

  it('the rate names Viṃśottarī while an opt-in row shows another system, and is dropped where Viṃśottarī is seeded by the Lagna beyond the polar rule', () => {
    const t = { seedSensitivity: { daysPerMinute: -3.846 } } as unknown as Parameters<typeof rateWords>[0]
    expect(rateWords(t, false, false)).toBe('boundaries move −3.8 d per +1 min')
    expect(rateWords(t, true, false)).toBe('Viṃśottarī boundaries move −3.8 d per +1 min')
    expect(rateWords(t, true, true)).toBeNull()
    expect(rateWords({ seedSensitivity: null } as unknown as Parameters<typeof rateWords>[0], false, false)).toBeNull()
    // polar, seed Lagna: no spread and no rate (engine-derived: the polar fixture with seed `lagna`, whose rate is the
    // Lagna's, flagged SENSITIVITY_LAGNA_POLAR)
    const c = computeChart(states.polar!.input, mergeCalcSettings({ dasha: { vimshottari: { seed: 'lagna' } } } as Parameters<typeof mergeCalcSettings>[0]))
    const off = lagnaOff(c, c)
    expect(off).toBe('polar')
    expect(polarNote(c.warnings)).not.toBeNull()
    const tree = c.dashas.vimshottari
    expect(tree.seedSensitivity!.daysPerMinute).toBeLessThan(-20)
    expect(polarSeeded(off, c.settings.dasha.vimshottari.seed)).toBe(true)
    expect(rateWords(tree, false, polarSeeded(off, c.settings.dasha.vimshottari.seed))).toBeNull()
    // unguarded, the card said −23.2 d per +1 min (and ±117 d, rate × U) beside `no caution bands`
    expect(rateWords(tree, false, false)).toBe('boundaries move −23.2 d per +1 min')
    // the default seed (the Moon) at the same place, and a Lagna seed off the pole, keep their rate
    const moon = computeChart(states.polar!.input, mergeCalcSettings({}))
    expect(polarSeeded(lagnaOff(moon, moon), moon.settings.dasha.vimshottari.seed)).toBe(false)
    expect(polarSeeded(null, 'lagna')).toBe(false)
    expect(polarSeeded('unknown', 'lagna')).toBe(false)
  })

  it('the fade frame keeps the static order: the marks before the first body, the old bodies, the new ones, then the pin and chips where the static layer has them; at p = 1 it is the committed marks', () => {
    const b = build(W1440, '120 y')
    const now = b.scene.static
    const h7 = links.houses[6]!
    const was = riverBase({ ...b.input, x: 7, linkOf: (g) => linkFor(h7, g) }, measure).static
    const from = was.filter(isLinkBody)
    const at = Math.max(0, was.findIndex(isLinkBody))
    expect(from.length).toBeGreaterThan(0)
    expect(fadeMarks(now, from, at, 1)).toEqual(now)
    const i0 = now.findIndex(isLinkBody)
    const pin = now.findIndex((m) => m.t === 'pin')
    expect(pin).toBeGreaterThan(i0)
    // the old bodies the new scene does not draw alike fade out; a body both draw alike stands (`bodyKey`)
    const kept = new Set(now.filter(isLinkBody).map(bodyKey))
    const was7 = new Set(from.map(bodyKey))
    const gone = from.filter((m) => !kept.has(bodyKey(m)))
    expect(gone.length).toBeGreaterThan(0)
    expect(gone.length).toBeLessThan(from.length)
    for (const p of [0, 0.3, 0.5, 0.9]) {
      const f = fadeMarks(now, from, at, p)
      expect(f.length).toBe(now.length + gone.length)
      // the old bodies stand together just before the first new body, fading out
      expect(f.slice(i0, i0 + gone.length)).toEqual(gone.map((m) => ({ ...m, opacity: 1 - p })))
      // without them the frame is the static layer in its order, the new bodies fading in and nothing else touched
      const rest = [...f.slice(0, i0), ...f.slice(i0 + gone.length)]
      expect(rest).toEqual(now.map((m) => (isLinkBody(m) && !was7.has(bodyKey(m)) ? { ...m, opacity: p } : m)))
      // so the now pin is set after every body, old and new (the frame once set them over it)
      const fp = f.findIndex((m) => m.t === 'pin')
      expect(f.slice(fp + 1).some(isLinkBody)).toBe(false)
    }
    // a scene with no body (the new X links nothing) takes the old bodies where the old scene had them
    const bare = now.filter((m) => !isLinkBody(m))
    expect(fadeMarks(bare, from, at, 0.5).slice(at, at + from.length)).toEqual(from.map((m) => ({ ...m, opacity: 0.5 })))
  })

  it('a body both scenes draw alike stands at full opacity through the fade, and a change that moves no body fades nothing (a Ref change on a chart whose Moon is in the Lagna’s sign)', () => {
    const b = build(W1440, '120 y')
    const now = b.scene.static
    const bodies = now.filter(isLinkBody)
    expect(bodies.length).toBeGreaterThan(0)
    // the reference chart's Moon is in the Lagna's sign (Karka): from Candra DA1 gives X 10 the same sign, lord and links
    expect(chart.bodies.Mo.sign).toBe(chart.lagna.sign)
    const moonLinks = bhavaLinks({ input: states.reference!.input, settings: mergeCalcSettings({}), reference: 'moon' })
    const fromMoon = riverBase({ ...b.input, ref: 'moon', linkOf: (g) => linkFor(moonLinks.houses[9]!, g) }, measure).static.filter(isLinkBody)
    expect(sameBodies(bodies, fromMoon)).toBe(true)
    // at p = 0.5 every unchanged body is drawn once, at full opacity, and no old copy stands under it
    const f = fadeMarks(now, fromMoon, Math.max(0, now.findIndex(isLinkBody)), 0.5)
    expect(f).toEqual(now)
    expect(f.filter(isLinkBody).every((m) => m.opacity === undefined)).toBe(true)
    // X 7's bodies are not X 10's: the sets differ, so the change fades
    const h7 = links.houses[6]!
    expect(sameBodies(bodies, riverBase({ ...b.input, x: 7, linkOf: (g) => linkFor(h7, g) }, measure).static.filter(isLinkBody))).toBe(false)
    // the key leaves out what is not drawn (title, data, opacity), and counts each body as often as it is drawn
    const m0 = bodies[0]!
    expect(bodyKey({ ...m0, title: 'other', data: { id: 'x' }, opacity: 0.4 })).toBe(bodyKey(m0))
    expect(sameBodies([m0, m0], [m0])).toBe(false)
  })

  it('only the rows’ link bodies carry br-lb: the lanes’ perforations and the all-three row’s dots take the drawing classes without it', () => {
    const lanePerf: Mark[] = []
    const stackDots: Mark[] = []
    let bodies = 0
    for (const z of Object.keys(zooms())) {
      const b = build(W1440, z)
      // every all-three span open, and one span over the view's middle wide enough to dot
      const mid = (b.input.win.start + b.input.win.end) / 2
      const span = (b.input.win.end - b.input.win.start) / 10
      const stack = { ...b.input.stack!, spans: [...b.input.stack!.spans, [mid - span, mid + span] as [number, number]], open: () => true }
      const sc = riverBase({ ...b.input, xOpen: true, stack }, measure)
      lanePerf.push(...sc.static.filter((m) => m.cls === 'br-perf'))
      stackDots.push(...sc.static.filter((m) => m.cls === 'br-dot'))
      bodies += sc.static.filter((m) => /^br-(ls|lt|perf|dot)\b/.test(m.cls) && isLinkBody(m)).length
    }
    expect(lanePerf.length, 'lane perforations').toBeGreaterThan(0)
    expect(stackDots.length, 'all-three dots').toBeGreaterThan(0)
    expect(bodies).toBeGreaterThan(0)
    expect([...lanePerf, ...stackDots].some(isLinkBody)).toBe(false)
  })

  it('the promise card’s qualified rail keeps its ring 1 px clear of the swatch, and a note under it keeps its gap', () => {
    const b = build(W1440, '120 y')
    const rows: CardRow[] = [{ k: 'dṛṣṭi', v: 'Ju', sw: 'tint', rail: true, qual: { q: 'disputed', title: qualWords('disputed', false, false) }, title: 'd', note: 'partial not drawn', data: { pc: 'drishti' } }]
    const sc = riverBase({ ...b.input, card: { ...card, rows, linkRows: [] } }, measure)
    const mine = (m: Mark): boolean => m.cls.split(' ').includes(CARD_SW)
    const sw = sc.static.find((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && mine(m) && m.cls.startsWith('br-lt ') && m.h === 8)!
    const ring = sc.static.find((m): m is Extract<Mark, { t: 'circle' }> => m.t === 'circle' && mine(m))!
    const rail = sc.static.find((m): m is Extract<Mark, { t: 'line' }> => m.t === 'line' && mine(m) && m.cls.split(' ').includes('br-dot-r'))!
    // the ring's 1 px stroke reaches r + 0.5 from its centre; it overlapped the swatch by 0.5 px
    expect(ring.cy - ring.r - 0.5 - (sw.y + sw.h)).toBeGreaterThanOrEqual(1)
    expect(rail.p0[1]).toBe(ring.cy)
    // the rail's round dots (radius RAIL_DOT_R) stand within the swatch's width: its first dot reached 1 px left of it
    expect(rail.p0[0] - RAIL_DOT_R).toBeGreaterThanOrEqual(sw.x)
    expect(rail.p1[0] + RAIL_DOT_R).toBeLessThanOrEqual(sw.x + sw.w)
    // and one dot stands right of the ring's box, clear of its stroke (review 1 item 10: the swatch drew the ring alone,
    // its dots under it)
    expect(rail.p0[0] - RAIL_DOT_R).toBeGreaterThanOrEqual(ring.cx + ring.r + 0.5 + 0.99 - 1e-9)
    expect(rail.p1[0]).toBeGreaterThan(rail.p0[0])
    const note = sc.text.find((t) => t.id === 'pc-n-dṛṣṭi')!
    expect(note.box.y0 - (ring.cy + ring.r + 0.5)).toBeGreaterThanOrEqual(1)
    // the note drops 3 px more than under a plain rail, a whole pixel
    const plain = riverBase({ ...b.input, card: { ...card, rows: [{ ...rows[0]!, qual: null }], linkRows: [] } }, measure)
    expect(note.y - plain.text.find((t) => t.id === 'pc-n-dṛṣṭi')!.y).toBe(3)
  })

  it('the level names are lower case in running prose (the relation words, the all-three key’s title, the river’s strings) and capitalised only as a label', () => {
    expect(relationWords(8)).toBe('the 8th from the mahādaśā lord, a duḥsthāna')
    const stk = build(W1440, '120 y').scene.text.find((t) => t.id === 'key-stk')!
    expect(stk.title).toBe(`Where the mahādaśā, antardaśā and pratyantardaśā lords all rule or occupy ${X}, from birth`)
    // the river's own sources: no capitalised level name after an article, a determiner, a conjunction or a comma
    const prose = /(?:\b(?:the|a|an|first|every|each|of|and|or)|,) (?:Mahā|Antar|Pratyantar)daśā/
    for (const f of ['BhavaRiver.tsx', 'spoken.ts', 'model.ts', 'layout.ts']) {
      const code = readFileSync(resolve('src/renderer/src/instruments/river', f), 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(?:\*|\/\/|\/\*)/.test(l))
      expect(code.filter((l) => prose.test(l)), f).toEqual([])
    }
  })

  it('the keymap’s Bhāva River group lists every key the river handles: the gated keys, Enter or Space on a row, the arrows on an opt-in row (C45) and the scrolled drawing’s keys', () => {
    const group = KEYMAP.filter((k) => k.group === 'Bhāva River')
    expect(group.flatMap((k) => k.keys.split(' '))).toEqual(['bracketleft', 'bracketright', '+', '=', '-', 'a', 'shift+a', 'enter', 'space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'pageup', 'pagedown', 'space', 'home', 'end'])
    // the card's gated keys as the card binds them (`RIVER_KEYS`, the table its handler is built from; review 1 item 24:
    // a list typed in the test alone could not fail, and `=` was bound but not listed), each written as a keymap chord
    const chord = (k: string): string => ({ '[': 'bracketleft', ']': 'bracketright', A: 'shift+a' })[k] ?? k
    for (const id of ['river.boundary', 'river.zoom', 'river.allThree'] as const) {
      expect(group.find((k) => k.id === id)!.keys.split(' '), id).toEqual(RIVER_KEYS.filter((b) => b.id === id).flatMap((b) => b.keys.map(chord)))
    }
    expect(new Set(RIVER_KEYS.map((b) => b.act)).size).toBe(RIVER_KEYS.length)
    expect(Object.fromEntries(group.map((k) => [k.id, k.gated === true]))).toEqual({ 'river.boundary': true, 'river.zoom': true, 'river.allThree': true, 'river.select': false, 'river.rows': false, 'river.scroll': false })
    expect(group.every((k) => k.scope === 'instrument' && k.handler === 'element')).toBe(true)
  })
})

describe('Bhāva River: 2A-4 review 3 (the card and the readings spoken, the polar Lagna seed, the fold cue)', () => {
  const birth = (): number => chart.dashas.vimshottari.jdBirthUt
  it('the spoken list says the promise card after the summary: its head, each row’s facts (the SAV mean as the card sets it), and the DA1 rows’ pending line while DA1 is on its way', () => {
    const rows: CardRow[] = [{ k: 'lord', v: 'Ma in 2', sw: 'solid', rail: true, title: 'Mars, lord of 10, stands in the 2nd from the Lagna: its periods are drawn solid (it rules 10)' }]
    const linkRows: CardRow[] = [
      { k: 'dṛṣṭi', v: '—', sw: null, rail: false, title: 'none: no full graha dṛṣṭi on 10 (BPHS 26.2–5). No partial dṛṣṭi' },
      { k: 'SAV', v: '29', sw: null, rail: false, sav: { v: 29, mean: 337 / 12 }, title: 'Sarvāṣṭakavarga: 29 bindus of 56; the tick is the mean, 337 / 12 (BPHS tables)', note: 'mean 28.0' },
    ]
    const head = 'Promise card: bhāva 10, Karma, Meṣa, the 10th from the Lagna: royalty, profession, honour, father (BPHS 11, R. Santhanam tr.).'
    expect(cardLines(head, rows, linkRows, LABEL.card, false)).toEqual([
      head,
      'Promise card, lord: Mars, lord of 10, stands in the 2nd from the Lagna: its periods are drawn solid (it rules 10).',
      'Promise card, dṛṣṭi: none: no full graha dṛṣṭi on 10 (BPHS 26.2–5). No partial dṛṣṭi.',
      'Promise card, SAV: Sarvāṣṭakavarga: 29 bindus of 56; the tick is the mean, 337 / 12 (BPHS tables); mean 28.0.',
    ])
    expect(cardLines(head, rows, null, LABEL.card, false).at(-1)).toBe('Promise card: computing')
    const b = build(W1440, 'MD')
    const said = spokenLines({
      x: X,
      ref: 'lagna',
      forced: null,
      unknownBirth: null,
      unsure: null,
      xOpen: false,
      chain: [atTime(md, NOW)!],
      linkOf: (g) => linkFor(house, g),
      rows: b.rows,
      rungs: b.rungs,
      win: b.input.win,
      birth: birth(),
      transitsTo: transitsEnd(birth()),
      relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
      drawnGlyphs: new Set(),
      stack: null,
      lanes: b.lanes,
      bracket: b.bracket,
      uWithin: null,
      seedSpread: null,
      rate: null,
      rateVaries: null,
      balance: null,
      ...NO_LAYERS,
      card: cardLines(head, rows, linkRows, LABEL.card, false),
      fmt: { name: (g) => g, path: (p) => p.key, date: (jd) => String(Math.trunc(jd)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => g },
    })
    expect(said.slice(1, 5)).toEqual(cardLines(head, rows, linkRows, LABEL.card, false))
  })

  it('Viṃśottarī seeded by the Lagna beyond the polar rule: every label of its rows carries the Varies rule (W8), as Cara’s; none otherwise', () => {
    for (const z of ['MD', 'AD'] as const) {
      const b = build(W1440, z)
      const on = riverBase({ ...b.input, vimVaries: true }, measure)
      const labs = on.text.filter((t) => t.cls.split(' ').includes('br-lab') && t.data?.sys === undefined)
      const rules = new Set(lines(on, 'br-vy').map((l) => String(l.data?.vy)))
      expect(labs.length, z).toBeGreaterThan(0)
      expect(labs.filter((t) => !rules.has(t.id)).map((t) => t.id), z).toEqual([])
      // each rule under its words, clear of their descenders and within the label band
      for (const l of lines(on, 'br-vy')) {
        const t = labs.find((q) => q.id === l.data?.vy)!
        expect(l.p0[1], z).toBeGreaterThan(t.box.y1)
        expect(l.p0[0], z).toBe(t.box.x0)
      }
      expect(lines(b.scene, 'br-vy'), z).toEqual([])
    }
  })

  it('the fold cue names exactly the opt-in rows whose key is not wholly above the cue (their lane then above the body’s foot), by block, and follows the scroll; none at the end', () => {
    const names = ['Yoginī', 'Aṣṭottarī', 'Cara']
    const id = (t: string): string => t
    // its words end 8 px short of the key column, never under a key just above the cue (S18 review 2), while its box
    // still covers the key column's foot
    expect(FOLD_TEXT_W).toBe(G.keyX - 8)
    expect(FOLD_W).toBeGreaterThan(G.keyX)
    /** The cue's words as its ladder sets them: `more rows` and the names, `rows` and the names, the count alone. */
    const ladder = (groups: string, n: number): string => [`↓ ${n} more rows: ${groups}`, `↓ ${n} rows: ${groups}`].find((t) => measure(t, 10, 400) <= FOLD_TEXT_W) ?? `↓ ${n} more rows`
    const drawH = riverH(3)
    // a key above the cue leaves its lane's foot above the body's foot: the lane's labels on the time axis are in view
    expect(G.LB - KEY_FOOT).toBeLessThan(FOLD_H)
    // the rows each block draws (MD at +2, AD at +42), and whose key (the C45 test holds its drawn baseline, its ink's
    // foot, to KEY_FOOT) or lane lies below the cue at `seen`, from the geometry itself: a row whose key and lane are in
    // view is not named, though its body or rail is cut
    const rowsBelow = (seen: number): string[] =>
      names.flatMap((n, k) => OPT_ROW_Y.flatMap((y, lvl) => (optTop(k) + y + KEY_FOOT > seen + 0.5 || optTop(k) + y + G.LB > seen + FOLD_H + 0.5 ? [`${n} ${['mahādaśā', 'antardaśā'][lvl]}`] : [])))
    for (let top = 0; top <= drawH; top += 7) {
      for (const shown of [326, 358 - CTL_H, 268]) {
        const seen = Math.min(top, drawH - shown) + shown - FOLD_H
        const c = foldCue(names, seen, id, measure)
        const want = rowsBelow(seen)
        if (!want.length) {
          expect(c, `${top} ${shown}`).toBeNull()
          continue
        }
        expect(c!.below, `${top} ${shown}`).toEqual(want)
        expect(c!.title).toBe(`Below the fold: ${want.join(', ')}`)
        const count = `↓ ${want.length} more ${want.length === 1 ? 'row' : 'rows'}`
        // every rung counts rows and says so (IK wave 4 problem 40: `↓ 4 more: Aṣṭottarī, Cara` counted rows beside two names)
        expect(c!.text === count || c!.text.startsWith(`${count}: `) || c!.text.startsWith(`↓ ${want.length} ${want.length === 1 ? 'row' : 'rows'}: `), c!.text).toBe(true)
        expect(measure(c!.text, 10, 400)).toBeLessThanOrEqual(FOLD_TEXT_W)
      }
    }
    // at the top of a 326 px view (1440 × 900 with the three rows): Yoginī's AD row is cut below its lane, its key and
    // labels in view, the two blocks under it hidden
    const first = foldCue(names, 326 - FOLD_H, id, measure)!
    expect(optTop(0) + OPT_ROW_Y[1] + KEY_FOOT).toBeLessThan(326 - FOLD_H)
    // the levels lower case after the system's name (C46)
    expect(first.below).toEqual(['Aṣṭottarī mahādaśā', 'Aṣṭottarī antardaśā', 'Cara mahādaśā', 'Cara antardaśā'])
    // the shot's case (S18 fix 1): Yoginī's AD lane's foot 7 px under the cue's top, over the key column alone, its key
    // above the cue: not named (counted by the lane it was, `↓ 5 more rows`)
    const yAd = optTop(0) + OPT_ROW_Y[1]
    expect(foldCue(names, yAd + G.LB - 7, id, measure)!.below).toEqual(['Aṣṭottarī mahādaśā', 'Aṣṭottarī antardaśā', 'Cara mahādaśā', 'Cara antardaśā'])
    expect(foldCue(names, yAd + KEY_FOOT - 1, id, measure)!.below[0]).toBe('Yoginī antardaśā')
    // the names where they fit, the count alone where they do not
    expect(foldCue(['Cara'], optTop(0) + 10, id, measure)!.text).toBe('↓ 2 more rows: Cara')
    expect(foldCue(names, optTop(2) + 1, id, measure)!.text).toBe('↓ 2 more rows: Cara')
    expect(foldCue(names, optTop(2) + OPT_ROW_Y[1] + 1, id, measure)!.text).toBe('↓ 1 more row: Cara AD')
    expect(first.text).toBe(ladder('Aṣṭottarī, Cara', 4))
    // the middle rung: the names kept without `more` where only that fits, the count still of rows and saying so
    expect(measure('↓ 2 more rows: Aṣṭottarī', 10, 400)).toBeGreaterThan(FOLD_TEXT_W)
    expect(foldCue(['Aṣṭottarī'], optTop(0) + 10, id, measure)!.text).toBe('↓ 2 rows: Aṣṭottarī')
    const five = foldCue(names, yAd + KEY_FOOT - 1, id, measure)!
    expect(five.text).toBe(ladder('Yoginī AD, Aṣṭottarī, Cara', 5))
    // the figure in the numerals setting
    expect(foldCue(['Cara'], optTop(0) + 10, (t) => citedNumerals(t, 'devanagari'), measure)!.text).toBe('↓ २ more rows: Cara')
    // at the end of the scroll nothing is below
    expect(foldCue(names, drawH - FOLD_H, id, measure)).toBeNull()
    // the review's case (the polar place, Cara alone): Cara AD's lane in view and only its rail under the cue is not named;
    // nor with its key just above the cue; its key 1 px under the cue's top, it is
    const caraAd = optTop(0) + OPT_ROW_Y[1]
    expect(foldCue(['Cara'], caraAd + ROW_H - 1, id, measure)).toBeNull()
    expect(foldCue(['Cara'], caraAd + KEY_FOOT, id, measure)).toBeNull()
    expect(foldCue(['Cara'], caraAd + KEY_FOOT - 1, id, measure)!.below).toEqual(['Cara antardaśā'])
  })

  it('Aṣṭottarī’s applicability varies where the engine reads another value within ±U (Chennai 1987-08-23 05:35, U 300 s: it applies at the birth; from 05:37 the Lagna is Siṃha and it does not): the word carries the Varies rule, its title why; held pending while read; the Daśā view’s note marks the same word; nothing read at 04:52', () => {
    const c = computeChart({ ...states.reference!.input, dateTime: { year: 1987, month: 8, day: 23, hour: 5, minute: 35, second: 0 } }, mergeCalcSettings({}))
    expect(c.sensitivity!.uncertaintySec).toBe(300)
    expect([c.lagna.sign, c.dashas.ashtottari.applicable, c.dashas.ashtottari.applicabilityRule]).toEqual([3, true, 'rahuFromLagnaLord'])
    const plan = ashtottariOpen(c, lagnaOff(c, c))
    expect(plan.kind).toBe('read')
    const at = plan.kind === 'read' ? plan.at : []
    expect(at.length).toBeGreaterThan(0)
    // each read is a trial chart at its instant (data.ts `applicableAtRequest`), within ±U, never in the birth's stretch
    const reads = at.map((t) => computeChart(c.input, c.settings, { sensitivity: false, trialOffsetMs: Math.round((t - c.time.jdUt) * 86400000) }))
    for (const t of at) expect(Math.abs(t - c.time.jdUt) * 86400).toBeLessThan(300)
    expect(reads.map((r) => [r.lagna.sign, r.dashas.ashtottari.applicable])).toContainEqual([4, false])
    const others = [...new Set(reads.map((r) => r.dashas.ashtottari.applicable ?? null).filter((v) => v !== true))]
    expect(others).toEqual([false])
    const within = 'the assumed ±5\u00a0min'
    const why = ashtottariVariesWhy({ state: 'done', others }, within, 'P')
    expect(why).toBe(`It varies with the birth time: within ${within}, at some instants it does not apply.`)
    expect(ashtottariVariesWhy({ state: 'done', others: [] }, within, 'P')).toBeNull()
    expect(ashtottariVariesWhy({ state: 'pending' }, within, 'P')).toBeNull()
    expect(ashtottariVariesWhy({ state: 'polar' }, within, 'The polar words.')).toBe("It can change with the birth time: the rule reads the Lagna's sign. The polar words.")
    // nothing read where no D1 sign changes within ±U (the reference chart's 04:52), nor where the river does not decide
    expect(ashtottariOpen(chart, lagnaOff(chart, chart))).toEqual({ kind: 'read', at: [] })
    expect(ashtottariOpen(c, 'polar')).toEqual({ kind: 'polar' })
    expect(ashtottariOpen(c, 'unknown')).toEqual({ kind: 'none' })
    expect(ashtottariOpen({ ...c, sensitivity: { ...c.sensitivity!, uncertaintySec: 0 } }, null)).toEqual({ kind: 'none' })
    for (const rule of ['always', 'pakshaDayNight']) expect(ashtottariOpen({ ...c, dashas: { ...c.dashas, ashtottari: { ...c.dashas.ashtottari, applicabilityRule: rule } } }, null), rule).toEqual({ kind: 'none' })
    // drawn: the word with the shared Varies rule under it; pending, its place held (`applPending`); else neither
    const b = build(W1440, 'MD')
    const [om, oa] = optLevels(c.dashas.ashtottari, periodId)
    const win = b.input.win
    const span = win.end - win.start
    const blk = (vary: OptBlock['vary']): OptBlock => ({
      sys: 'ashtottari',
      name: 'Aṣṭottarī',
      reading: ['by its lord', 'applies'],
      readingTitle: `r. ${why!}`,
      notes: [],
      varies: false,
      vary,
      rows: [om, oa],
      rungs: [rowRung((medianDays(om, win) * W1440) / span, undefined), rowRung((medianDays(oa, win) * W1440) / span, undefined)],
      link: (p) => optLink(house, links, p),
      open: () => false,
      label: (p) => String(p.key),
      title: (p) => String(p.key),
      bands: [null, null],
    })
    const open = riverBase({ ...b.input, opt: [blk({ line: 1, state: 'open' })] }, measure)
    expect(auditScene(open).problems).toEqual([])
    const word = open.text.find((t) => t.id === 'opt-ashtottari-r1')!
    expect([word.text, word.title]).toEqual(['applies', `r. ${why!}`])
    const rule = lines(open, 'br-vy').filter((l) => l.data?.vy === word.id)
    expect(rule.length).toBe(1)
    expect([rule[0]!.p0[0], rule[0]!.p1[0]]).toEqual([word.box.x0, word.box.x1])
    expect(rule[0]!.p0[1]).toBeGreaterThan(word.box.y1)
    expect(open.regions.applPending).toBeUndefined()
    const held = riverBase({ ...b.input, opt: [blk({ line: 1, state: 'pending' })] }, measure)
    const hw = held.text.find((t) => t.id === 'opt-ashtottari-r1')!
    expect(lines(held, 'br-vy').filter((l) => l.data?.vy === hw.id)).toEqual([])
    expect(held.regions.applPending).toEqual({ x0: hw.box.x0, y0: hw.box.y0, x1: hw.box.x1, y1: rule[0]!.p0[1] + 1 })
    const plain = riverBase({ ...b.input, opt: [blk(null)] }, measure)
    expect(lines(plain, 'br-vy')).toEqual([])
    expect(plain.regions.applPending).toBeUndefined()
    expect(pendingBoxes(W1440 + G.x0, 1).appl).toEqual([])
    // the Daśā view's note: the known time's words unchanged, its value in the shared Varies mark titled why
    const names = { point: (id: PlanetId | 'As') => id }
    const known = ashtottariApplicabilityNote(c.dashas.ashtottari, 'rahuFromLagnaLord', names, null)!
    const marked = ashtottariApplicabilityNote(c.dashas.ashtottari, 'rahuFromLagnaLord', names, { title: why! })!
    expect(marked.text).toBe(known.text)
    expect(known.open).toBeUndefined()
    expect(marked.text.slice(marked.open!.start, marked.open!.end)).toBe('applies')
    expect(marked.open!.title).toBe(why)
    const no = ashtottariApplicabilityNote({ applicable: false, applicabilityRule: 'rahuFromLagnaLord' }, 'rahuFromLagnaLord', names, { title: 'w' })!
    expect([no.text.slice(no.open!.start, no.open!.end), no.text]).toEqual(['does not apply', ashtottariApplicabilityNote({ applicable: false, applicabilityRule: 'rahuFromLagnaLord' }, 'rahuFromLagnaLord', names, null)!.text])
  }, 120_000)

  it('a row whose periods are on their way (the PD row while DA3 is pending) is named by its pending label and names no key, since Enter or Space there selects nothing; a drawn row names its keys', () => {
    const pd = rowName('PD', null, pendingText(LABEL.pd))
    expect(pd).toBe('PD row: Pratyantardaśā row: computing')
    expect(pd).not.toMatch(/Enter|Space|selects/)
    // a period selected there before DA3 came back is not said either: the row has no period to select yet
    expect(rowName('PD', 'Ve › Ju › Sa, 2019-01-01 to 2019-05-01', pendingText(LABEL.pd))).toBe(pd)
    expect(rowName('AD', null, null)).toBe('AD row. Enter or Space selects the period at the view instant')
    expect(rowName('MD', 'Ve, 2010-03-01 to 2030-03-01', null)).toBe('MD row: Ve, 2010-03-01 to 2030-03-01. Enter or Space selects the period at the view instant')
  })
})

describe('Bhāva River: the window steps, the focus and the hints (S18 fix 1)', () => {
  /** A level with the given boundaries, its periods the first MD's with new ends. */
  const level = (bs: number[]): RPeriod[] => bs.slice(0, -1).map((s, i) => ({ ...md[0]!, id: `b${i}`, s, e: bs[i + 1]!, parent: null }))

  it('the window clamps to the tree: never wider than the life, never narrower than a month, its middle kept where the span allows', () => {
    const life = lifeSpan(md)
    const full = life.end - life.start
    expect(clampWindow({ start: life.start - 500, end: life.end + 500 }, life)).toEqual(life)
    // narrower than a month: a month about the same middle
    const m = (life.start + life.end) / 2
    const narrow = clampWindow({ start: m - 1, end: m + 1 }, life)
    expect(narrow.end - narrow.start).toBeCloseTo(MIN_SPAN_DAYS, 9)
    expect((narrow.start + narrow.end) / 2).toBeCloseTo(m, 9)
    // off either end: its span kept, its edge on the life's
    expect(clampWindow({ start: life.start - 100, end: life.start + 900 }, life)).toEqual({ start: life.start, end: life.start + 1000 })
    const late = clampWindow({ start: life.end - 900, end: life.end + 100 }, life)
    expect(late.end).toBeCloseTo(life.end, 9)
    expect(late.end - late.start).toBeCloseTo(1000, 9)
    // the caps' thresholds: the whole life within 1e-6 d, the narrowest within 1e-6 d of a month
    expect(isWholeLife(life, life)).toBe(true)
    expect(isWholeLife({ start: life.start, end: life.start + full - 5e-7 }, life)).toBe(true)
    expect(isWholeLife({ start: life.start, end: life.start + full - 1e-4 }, life)).toBe(false)
    expect(isNarrowest(narrow)).toBe(true)
    expect(isNarrowest({ start: m, end: m + MIN_SPAN_DAYS + 5e-7 })).toBe(true)
    expect(isNarrowest({ start: m, end: m + MIN_SPAN_DAYS + 1e-4 })).toBe(false)
  })

  it('C74: boundaryStep sets the instant to the last boundary before it or the first after it, the deepest drawn level read while the instant lies within it; followWindow centres a boundary the window does not hold, its span kept', () => {
    const mdL = level([0, 100, 500, 1000])
    const adL = level([100, 120, 200, 500])
    const pdL = level([120, 130, 150, 200])
    const levels = [pdL, adL, mdL]
    expect(boundaries(pdL)).toEqual([120, 130, 150, 200])
    // within the PDs the PD row holds: its boundaries, each way
    expect(boundaryStep(levels, 140, 1)).toEqual({ at: 150, starts: pdL[2] })
    expect(boundaryStep(levels, 140, -1)).toEqual({ at: 130, starts: pdL[1] })
    // on a boundary (to a millisecond) the step passes it
    expect(boundaryStep(levels, 130, 1)?.at).toBe(150)
    expect(boundaryStep(levels, 130 + 1e-9, -1)?.at).toBe(120)
    // the PD row's last boundary starts an AD whose PDs it does not hold: the AD row's period is the one that starts
    expect(boundaryStep(levels, 190, 1)).toEqual({ at: 200, starts: adL[2] })
    // from there, and past the PDs the row holds, the AD row; outside the ADs, the MD row
    expect(boundaryStep(levels, 200, 1)).toEqual({ at: 500, starts: mdL[2] })
    expect(boundaryStep(levels, 300, -1)?.at).toBe(200)
    expect(boundaryStep(levels, 50, 1)?.at).toBe(100)
    expect(boundaryStep(levels, 600, -1)?.at).toBe(500)
    // the tree's end starts nothing; at or past the tree's ends there is no step; before its start `]` goes to it
    expect(boundaryStep(levels, 600, 1)).toEqual({ at: 1000, starts: null })
    for (const t of [0, -10]) expect(boundaryStep(levels, t, -1), `${t}`).toBeNull()
    for (const t of [1000, 1010]) expect(boundaryStep(levels, t, 1), `${t}`).toBeNull()
    expect(boundaryStep(levels, -10, 1)).toEqual({ at: 0, starts: mdL[0] })
    // the window follows only where it does not hold the boundary: centred on it, its span kept, clamped to the tree
    const life = { start: 0, end: 1000 }
    const w = { start: 100, end: 200 }
    expect(followWindow(w, 150, life)).toBe(w)
    expect(followWindow(w, 250, life)).toEqual({ start: 200, end: 300 })
    expect(followWindow(w, 200, life), 'a boundary on the window’s edge is brought in').toEqual({ start: 150, end: 250 })
    expect(followWindow(w, 990, life)).toEqual({ start: 900, end: 1000 })
    // the shipped tree, from now with the AD row drawn: the running antardaśā's start and end
    const run = atTime(ad, NOW)!
    expect(boundaryStep([ad, md], NOW, 1)).toEqual({ at: run.e, starts: atTime(ad, run.e) })
    expect(boundaryStep([ad, md], NOW, -1)).toEqual({ at: run.s, starts: run })
  })

  it('C90: a boundary step the tab bus refuses (past 2399-12-01 00:00 UT) leaves the instant and the window where they were, and the River says nothing of its own (the bus’s refusal, which the kit’s status says, the one message); one within the range moves the instant, the window following, and is named (a chart of 2399-11-30, whose next antardaśā boundary is years past the range)', () => {
    const late = computeChart({ ...states.reference!.input, dateTime: { ...states.reference!.input.dateTime, year: 2399, month: 11, day: 30, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
    const [lmd, lad] = treeLevels(late.dashas.vimshottari, periodId)
    const birth = late.dashas.vimshottari.jdBirthUt
    const life = lifeSpan(lmd)
    // a month's window after birth: the step back to the running antardaśā's start lies outside it
    const win = { start: birth + 1, end: birth + 31 }
    const tab = 'river-c90'
    expect(setInstant(tab, birth)).toBe(true)
    const heard: string[] = []
    const off = onInstantRefused((t) => heard.push(t))
    // the words the handler hands the live region, as BhavaRiver binds them
    const words = (dir: -1 | 1) => (step: Parameters<typeof boundaryStepSay>[1]): string => boundaryStepSay(dir, step, (jd) => `jd ${jd}`, (p) => p.key)
    try {
      // `]` from the birth: the running antardaśā's end lies past INSTANT_END, so the bus refuses it once and keeps the
      // birth; the window stays and the River says nothing
      const next = boundaryStep([lad, lmd], birth, 1)!
      expect(next.at).toBeGreaterThanOrEqual(INSTANT_END)
      expect(boundaryMove(next, (at) => setInstant(tab, at), win, life, words(1))).toEqual({ to: null, say: null })
      expect(tabBus(tab).instant).toBe(birth)
      expect(heard).toEqual([tab])
      // `[` from the birth: the running antardaśā's start, within the range, is set and named, the window centred on it
      const prev = boundaryStep([lad, lmd], birth, -1)!
      expect(prev.at).toBeLessThan(birth)
      const back = boundaryMove(prev, (at) => setInstant(tab, at), win, life, words(-1))
      expect(tabBus(tab).instant).toBe(prev.at)
      expect(back.to).toEqual(followWindow(win, prev.at, life))
      expect(back.to).not.toEqual(win)
      expect(back.say).toBe(`Instant jd ${prev.at}, where ${prev.starts!.key} begins`)
      expect(heard).toEqual([tab])
      // a boundary inside the window: the instant moves, the window stays
      const inside = { start: prev.at - 10, end: prev.at + 10 }
      expect(boundaryMove(prev, (at) => setInstant(tab, at), inside, life, words(-1)).to).toBeNull()
      // no boundary that way: nothing handed to the bus, the window stays, and the River says why
      const none = boundaryMove(null, () => { throw new Error('handed to the bus') }, win, life, words(1))
      expect(none).toEqual({ to: null, say: 'No later boundary: the instant is at the last mahādaśā’s end or after it' })
      expect(boundaryGo(null, () => true)).toBeNull()
    } finally {
      off()
    }
  })

  it('an opt-in row’s arrow that selects nothing says so (review 2 item 25): past its first or last period in the Viṃśottarī step’s words, past the first or last row, and a row with no period at the instant by its name', () => {
    expect(rowArrowMiss('ArrowLeft')).toBe('No earlier period at this level')
    expect(rowArrowMiss('ArrowRight')).toBe('No later period at this level')
    expect(rowArrowMiss('ArrowUp')).toBe('No row above')
    expect(rowArrowMiss('ArrowDown')).toBe('No row below')
    expect(rowArrowMiss('ArrowDown', 'Aṣṭottarī AD')).toBe('The Aṣṭottarī AD row has no period at this instant')
    // Enter or Space on such a row says the same (review 2 item 26: it was silent), from the one sentence
    expect(rowNoPeriod('Yoginī MD')).toBe('The Yoginī MD row has no period at this instant')
    expect(rowArrowMiss('ArrowUp', 'Yoginī MD')).toBe(rowNoPeriod('Yoginī MD'))
    expect(readFileSync(resolve('src/renderer/src/instruments/river/BhavaRiver.tsx'), 'utf8')).toContain('else announce(rowNoPeriod(nameOf(h.key)))')
    // the Viṃśottarī rows' words are the Daśā view's step (views/Dashas.tsx), the same two lines
    const dashas = readFileSync(resolve('src/renderer/src/views/Dashas.tsx'), 'utf8')
    for (const k of ['ArrowLeft', 'ArrowRight'] as const) expect(dashas).toContain(`'${rowArrowMiss(k)}'`)
  })

  it('the row focus is read from the page at each commit: the running row when the rows change under a focused row, or when the focused row is removed (no focus or blur events in an unfocused window); never taken from elsewhere', () => {
    const at = (o: Partial<Parameters<typeof rowFocusTo>[0]>): string | null => rowFocusTo({ onKey: null, cur: 'row-0', moved: false, held: false, heldGone: false, onPage: true, ...o })
    // the PD row goes to its midline while it holds the focus: the row is gone, the page's focus on the body
    expect(at({ held: true, heldGone: true })).toBe('row-0')
    // the rows changed under a focused row that is not the running one
    expect(at({ onKey: 'row-1', moved: true })).toBe('row-0')
    // nothing changed, or the focus is on the running row: left where it is
    expect(at({ onKey: 'row-1' })).toBeNull()
    expect(at({ onKey: 'row-0', moved: true })).toBeNull()
    // the focus never was on a row, the held row still stands, or the focus went to another control: not taken
    expect(at({})).toBeNull()
    expect(at({ held: true })).toBeNull()
    expect(at({ held: true, heldGone: true, onPage: false })).toBeNull()
    // no running row (the window holds none): nothing to go to
    expect(at({ cur: '', held: true, heldGone: true })).toBeNull()
    // the Viṃśottarī row a selection is on: a sūkṣmadaśā stays on the PD row; other systems' rows are their own
    expect(vimRowOf(null)).toBeNull()
    expect(vimRowOf({ system: 'vimshottari', level: 0 })).toBeNull()
    expect([1, 2, 3, 4].map((level) => vimRowOf({ system: 'vimshottari', level }))).toEqual([0, 1, 2, 2])
    expect(vimRowOf({ system: 'ashtottari', level: 2 })).toBeNull()
  })

  it('D29: the way to the next all-three span is said as the keys stand: `press A` with single keys on, the cap’s button with them off; the spoken line says the same', () => {
    expect(stackHint(1, true, 'Shift')).toBe('press A')
    expect(stackHint(-1, true, '⇧')).toBe('press A with ⇧')
    expect(stackHint(1, false, 'Shift')).toBe('the Next span button under All three')
    expect(stackHint(-1, false, 'Shift')).toBe('the Last span button under All three')
    const z = Object.keys(zooms()).find((k) => {
      const b = build(W1440, k)
      return (stackNear(b.spans, b.input.win)?.dir ?? 0) !== 0
    })!
    expect(z).toBeDefined()
    const b = build(W1440, z)
    const jd = chart.dashas.vimshottari.jdBirthUt
    const say = (singleKeys: boolean): string[] =>
      spokenLines({
        x: X,
        ref: 'lagna',
        forced: null,
        unknownBirth: null,
        unsure: null,
        xOpen: false,
        chain: [atTime(md, NOW)!, atTime(ad, NOW)!],
        linkOf: (g) => linkFor(house, g),
        rows: b.rows,
        rungs: b.rungs,
        win: b.input.win,
        birth: jd,
        transitsTo: transitsEnd(jd),
        relation: (a) => ({ ...relationOf(a.parent!.key, a.key, (g) => chart.bodies[g].sign), open: false }),
        drawnGlyphs: new Set(ad.map((a) => a.id)),
        stack: { spans: b.spans, near: stackNear(b.spans, b.input.win), chain: () => 'Ve › Ve › Ve', spread: null, within: '±15 min', singleKeys },
        lanes: b.lanes,
        bracket: b.bracket,
        uWithin: '±15 min',
        seedSpread: null,
        rate: 'boundaries move −3.8 d per +1 min',
        rateVaries: null,
        balance: null,
        ...NO_LAYERS,
        fmt: { name: (g) => pointName(g as PlanetId, 'iast'), path: (p) => p.key, date: (t) => String(Math.trunc(t)), span: (a, b) => `${Math.trunc(a)} to ${Math.trunc(b)}`, sign: (n) => `S${n}`, graha: (g) => pointName(g, 'iast') },
      })
    const line = (singleKeys: boolean): string => say(singleKeys).find((l) => l.startsWith('All three levels linked to'))!
    expect(line(true)).toMatch(/\(press A(?: with Shift)?\)\.$/)
    expect(line(false)).toMatch(/\(the (?:Next|Last) span button under All three\)\.$/)
    expect(line(false)).not.toMatch(/press A/)
  })

  it('the open reference is named as the sentence counts from it, one name in every label mode (`Candra`, never `the Moon` beside `X from Candra`)', () => {
    for (const mode of MODES) {
      expect(openWhy({ ref: true, signs: [] }, 'moon', 'the assumed ±5 min', mode)).toBe('Candra changes sign within the assumed ±5 min, so X from Candra changes with the birth time')
      expect(openWhy({ ref: true, signs: [] }, 'lagna', 'the assumed ±5 min', mode)).toBe('the Lagna changes sign within the assumed ±5 min, so X from the Lagna changes with the birth time')
      expect(openWhy({ ref: true, signs: [] }, 'moon', 'the assumed ±5 min', mode)).not.toMatch(/the Moon/)
    }
  })

  it('±U at a polar birth: the card’s SAV of X is marked varies (the Lagna, one of its contributors, is not computed there), as the polar rule marks the rows', () => {
    const calm = riverOpen(chart, chart, 'moon')
    expect(savOpen(links.houses[9]!, { ...calm, reads: [] }, null)).toBe(false)
    expect(savOpen(links.houses[9]!, { ...calm, reads: [] }, null, true)).toBe(true)
    // the polar fixture (the e2e's polar place): Ref Candra, the Moon's sign held over ±U, so the SAV is marked by the
    // polar rule alone (the card's title the polar one)
    const settings = mergeCalcSettings({})
    const polar = computeChart(states.polar!.input, settings)
    expect(lagnaOff(polar, polar)).toBe('polar')
    const ro = riverOpen(polar, polar, 'moon')
    expect(ro.open.ref).toBe(false)
    const pl = bhavaLinks({ input: states.polar!.input, settings, reference: 'moon' })
    expect(savOpen(pl.houses[9]!, { ...ro, reads: [] }, null)).toBe(false)
    expect(savOpen(pl.houses[9]!, { ...ro, reads: [] }, null, true)).toBe(true)
  })

  it('T-TIME (GO1/GO2): each transit bar that ends inside the window ends at its span’s end within 1 s, at W 904 and 744 and three zooms', () => {
    for (const W of WIDTHS)
      for (const z of ['120 y', 'MD', 'AD']) {
        const { scene, input } = build(W, z)
        const tf = frameOf(input.w, input.win)
        const bars = scene.static.filter((m): m is Extract<Mark, { t: 'rect' }> => m.t === 'rect' && (m.cls.startsWith('br-trs') || m.cls.startsWith('br-tro')) && typeof m.data?.e === 'number')
        // an end inside the window, the bar more than its 1 px least width, short of W's last half pixel (the outline's inset)
        const ends = bars.filter((m) => (m.data!.e as number) < input.win.end && timeX(tf, m.data!.e as number) - timeX(tf, Math.max(m.data!.s as number, input.win.start)) >= 1 && timeX(tf, m.data!.e as number) < input.w - 0.5)
        expect(ends.length, `${W} ${z}`).toBeGreaterThan(0)
        for (const m of ends) expect(Math.abs(timeXInv(tf, svgX(m.x + m.w)) - (m.data!.e as number)) / SEC, `${W} ${z} ${String(m.data!.lane)} ${String(m.data!.e)}`).toBeLessThanOrEqual(1)
      }
  })
})

describe('Bhāva River: S18 review 2 (the window said, the card titles)', () => {
  const life = (): TimeWindow => lifeSpan(md)
  const ym = fmt(W1440, { start: 0, end: 1 }).ym

  it('zoomStepSay: a zoom key or cap says the window it moved to, or why it did not move (IN-river §6)', () => {
    const l = life()
    const id = (t: string): string => t
    // a moved window: its ends' yyyy-mm, its span to one place truncated from a year up, else whole days
    const w = { start: NOW - 400, end: NOW + 450 }
    expect(zoomStepSay(1, w, l, ym, id)).toBe(`Window ${ym(w.start)} to ${ym(w.end)}, 2.3 years`)
    const m = { start: NOW - MIN_SPAN_DAYS / 2, end: NOW + MIN_SPAN_DAYS / 2 }
    expect(zoomStepSay(1, m, l, ym, id)).toBe(`Window ${ym(m.start)} to ${ym(m.end)}, 30 days`)
    expect(zoomStepSay(-1, l, l, ym, id)).toBe(`Window ${ym(l.start)} to ${ym(l.end)}, the whole life`)
    // a span on a tenth is not read a tenth short (1.1 years read back from the window's ends as 1.0999…, truncated 1.0)
    for (const y of [1.1, 2, 3.7]) expect(zoomStepSay(1, { start: NOW, end: NOW + y * 365.25 }, l, ym, id), `${y}`).toMatch(new RegExp(`, ${y.toFixed(1).replace('.', '\\.')} years$`))
    // the figures in the numerals setting
    expect(zoomStepSay(1, m, l, ym, (t) => citedNumerals(t, 'devanagari'))).toMatch(/, ३० days$/)
    // a press that moved nothing says why, by key
    expect(zoomStepSay(1, null, l, ym, id)).toBe('No zoom in: the window is one month, the narrowest')
    expect(zoomStepSay(-1, null, l, ym, id)).toBe('No zoom out: the window is the whole life')
  })

  it('C74: boundaryStepSay says the instant a boundary key or cap set and the period that starts there, or why the instant did not move (IN-river §6)', () => {
    const starts: RPeriod = { ...md[0]!, id: 'b2', s: 150, e: 200, parent: null }
    const dt = (jd: number): string => `T${jd}`
    const path = (p: RPeriod): string => p.id
    expect(boundaryStepSay(1, { at: 150, starts }, dt, path)).toBe('Instant T150, where b2 begins')
    expect(boundaryStepSay(1, { at: 1000, starts: null }, dt, path)).toBe('Instant T1000, where the last mahādaśā ends')
    expect(boundaryStepSay(-1, null, dt, path)).toBe('No earlier boundary: the instant is at the first mahādaśā’s start or before it')
    expect(boundaryStepSay(1, null, dt, path)).toBe('No later boundary: the instant is at the last mahādaśā’s end or after it')
    // under a picked seed (R-K; S18 port-C review 2 items 3 and 12): the instant set is the tab's, said as it is; the
    // boundary there is the seed's birth's, said with the months the seed's span moves it between (`boundarySaid`),
    // never as a known date; a known time (no shift) says it as before
    const ym = (jd: number): string => `M${Math.floor(jd / 30)}`
    const seed = (jd: number): string | null => boundarySaid(jd, [-40, 60], ym)
    expect(boundaryStepSay(1, { at: 150, starts }, dt, path, seed)).toBe("Instant T150, where b2 begins for the picked seed's birth; over the seed's span it begins between M3 and M7")
    expect(boundaryStepSay(-1, { at: 1000, starts: null }, dt, path, seed)).toBe("Instant T1000, where the last mahādaśā ends for the picked seed's birth; over the seed's span it ends between M32 and M35")
    expect(boundaryStepSay(1, { at: 165, starts }, dt, path, (jd) => boundarySaid(jd, [-1, 1], ym))).toBe("Instant T165, where b2 begins for the picked seed's birth; over the seed's span it begins in M5")
    expect(boundaryStepSay(1, { at: 150, starts }, dt, path, (jd) => boundarySaid(jd, null, ym))).toBe('Instant T150, where b2 begins')
    expect(boundaryStepSay(1, null, dt, path, seed)).toBe('No later boundary: the instant is at the last mahādaśā’s end or after it')
  })

  it('the keys’ no-ops: `[` at the tree’s start and `]` at its end set no instant; `+` at a month and `−` at the whole life leave the window where it is', () => {
    // `A` with no span to go to says why (review 2 item 23: the spec said `pending`, the kit says `computing`)
    expect(stackMissSay(null, X)).toBe('All three levels: computing')
    expect(stackMissSay(null, X)).toBe(pendingText(LABEL.stack))
    expect(stackMissSay([], X)).toBe('No all-three span: no period of this life links to 10 at every level')
    const l = life()
    expect(boundaryStep([ad, md], l.start, -1)).toBeNull()
    expect(boundaryStep([ad, md], l.end, 1)).toBeNull()
    // one step in from either end moves
    expect(boundaryStep([ad, md], l.start, 1)?.at).toBe(ad[0]!.e)
    expect(boundaryStep([ad, md], l.end, -1)?.at).toBe(ad[ad.length - 1]!.s)
    // the whole life: `−` leaves it; `+` at a month leaves it
    expect(sameWindow(clampWindow(zoomAbout(l, 1 / ZOOM_FACTOR, (l.start + l.end) / 2), l), l)).toBe(true)
    const month = clampWindow({ start: NOW - 1, end: NOW + 1 }, l)
    expect(sameWindow(clampWindow(zoomAbout(month, ZOOM_FACTOR, NOW), l), month)).toBe(true)
    expect(sameWindow(clampWindow(zoomAbout(month, 1 / ZOOM_FACTOR, NOW), l), month)).toBe(false)
  })

  it('the card’s holds and matter-varga titles: the holds row agrees in number, and the varga lord’s ordinal names what it counts from (S18-A1)', () => {
    // the reference chart at X = 10: Guru alone holds Meṣa (the engine's occupants)
    expect(house.occupants).toEqual(['Ju'])
    expect(holdsWords(house.occupants.length, X)).toBe('its periods are drawn solid (it occupies 10)')
    expect(holdsWords(2, X)).toBe('their periods are drawn solid (they occupy 10)')
    const mv = house.matterVarga!
    expect(matterVargaTitle(mv, X, 'lagna', 'Budha')).toBe(`The 10th from the Lagna in D10; its lord Budha stands there in the ${ord(mv.house)} from the Lagna (${mv.source})`)
    expect(matterVargaTitle(mv, X, 'moon', 'Budha')).toMatch(/^The 10th from Candra in D10; its lord Budha stands there in the \d{1,2}(st|nd|rd|th) from Candra \(/)
    expect(matterVargaOpenWhat(mv.varga, X, 'lagna')).toBe('The 10th from the Lagna in D10, or where its lord stands there,')
    const titles = [matterVargaTitle(mv, X, 'lagna', 'Budha'), matterVargaTitle(mv, X, 'moon', 'Budha'), matterVargaOpenWhat(mv.varga, X, 'lagna'), matterVargaOpenWhat(mv.varga, X, 'moon')]
    for (const t of titles) {
      // every ordinal is followed by what it counts from
      expect(t.match(/\d{1,2}(st|nd|rd|th)(?! from )/g), t).toBeNull()
      // the spoken line is `Promise card, D10: <title>`: a title headed by its key said it twice (`D10: D10: the 10th …`)
      expect(t.startsWith(mv.varga), t).toBe(false)
    }
  })
})
