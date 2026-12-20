/**
 * Chart scene (model/chartScene.ts, DESIGN.md §4, plan-final U2 tests): the size-class table and the D26 deltas,
 * pixel snapping at DPR 1 and 2, the minimum chart font on every text (markers included), the ↑ / ↓ marks from size
 * class S, no ring on transit tokens, no East lagna fill, the fixed R / C order, and verify() on the engine's charts.
 *
 * The packer is exercised on the real Inter advances (fixtures/interAdvances.ts: the bundled tnum-patched Inter,
 * measured in Electron's Chromium with an SVG <text> and getComputedTextLength(), DESIGN §4.3), so the DESIGN §4.4
 * test vectors and sweeps run here exactly as the app measures them. A lookup that is not in the table throws: no
 * width is guessed.
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS } from '@shared/settings'
import { toNumerals } from '@shared/format'
import type { ChartInput, ChartResult, DisplaySettings, VargaKey } from '@shared/types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import {
  SIZE_TABLE,
  avRuleDepth,
  buildScene,
  detailLadder,
  DOT_CLEAR,
  DOT_PITCH,
  DOT_R,
  dotWindow,
  doubleTileEdge,
  doubleTileSpan,
  doubleTileSpanAt,
  drawsWhole,
  CTR_NAME_EAST,
  CTR_NAME_SOUTH,
  faceWidthFallback,
  fallbackInk,
  fitCentreLagna,
  hangsBelow,
  HOVER_W,
  isFitSquare,
  joinWindows,
  KO_JOIN,
  KO_PAD,
  LAGNA_RUN_H,
  markParts,
  MU_LL_GAP,
  LAGNA_RUN_V,
  MU_SUP_Y,
  MIN_CHART_FONT,
  NUM_CLEAR,
  NUM_RISE_MAX,
  numClearance,
  PILL_CLEAR,
  PILL_HALF,
  PILL_MIN,
  PILL_PAD,
  RULE_GLYPH_MIN,
  sizeClass,
  snapBase,
  snapStroke,
  stageEdges,
  textInkBox,
  TILE_DOUBLE_EDGE,
  TILE_DOUBLE_MAX,
  TILE_DOUBLE_MAX_W,
  TILE_EDGE,
  verifyScene,
  VU_Y,
  DOT_RULE,
  LL_DOTS,
  ringDash,
  wholeDashes,
  type Audit,
  type Box,
  type CentreCaption,
  type InkOf,
  type Scene,
  type SceneOptions,
  type SceneText,
} from '../../src/renderer/src/model/chartScene'
import { eastCell, houseOfSign, inConvex, pointInPolygon, polyPoints, r2, signOfHouse, type Pt } from '../../src/renderer/src/model/geometry'
import { arrowWords, CANDRA_NAME, cellOrder, cellTokens, centreLagna, chartKey, chartText, chartTokenSet, degreeText, EXALT_OPEN_WORDS, focusFlags, GRAHA_ORDER_SPOKEN, GRAHA_ORDER_TITLE, grahaOrderSpoken, houseLabel, inGrahaOrder, NO_OPTIONAL_GROUPS, VARGA_IAST, VARIES, type ChartFrom, type ChartTokenSet, type FocusObject, type OptionalGroups } from '../../src/renderer/src/model/labels'
import { ARROW_W, baselineRise, CAP_H, DENSE_GAP, HANG_DESC, LINE_CLEAR, LL_W, LL_Y, MK_GAP, MK_LEAD_BASE, MK_LEAD_SUP, ruleOffset, SEP_DASH, SEP_RULE_CLEAR, SEP_W, SUP_RISE, supInkTop, testMeasure, testTextWidth, type PackLogEntry, type TextWidth } from '../../src/renderer/src/model/layout'
import { signAbbr, signEnglish, signName } from '../../src/renderer/src/model/names'
import { VARIES_SR, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'
import { savBand } from '../../src/renderer/src/model/ashtakavarga'
import { savStrip } from '../../src/renderer/src/model/gochara'
import { colorIn, contrastRatio, deltaE76, opaque, SCHEMES } from '../../src/renderer/src/model/tokens'
import { interAny, interTW } from './fixtures/interAdvances'
import { devaTW } from './fixtures/devaAdvances'
import { horaHalves, searchTileEdge } from '../../src/renderer/src/model/vargaView'
import { randomCases } from '../unknown-time/helpers'

initEphemeris(resolve('resources/ephe'))

/** CHART1 of the design (DESIGN §9): Chennai, 23 Aug 1987 04:52 IST. */
const CHART1: ChartInput = {
  name: 'CHART1',
  dateTime: { year: 1987, month: 8, day: 23, hour: 4, minute: 52, second: 0 },
  place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 6, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
}
const TRANSIT: ChartInput = { ...CHART1, name: 'now', dateTime: { year: 2026, month: 12, day: 7, hour: 10, minute: 48, second: 0 } }
const c1 = computeChart(CHART1, mergeCalcSettings({}))
const tr = computeChart(TRANSIT, mergeCalcSettings({}))
const D: DisplaySettings = DEFAULT_DISPLAY_SETTINGS
const ALL_GROUPS: OptionalGroups = { specialLagnas: true, arudhas: true, upagrahas: true }
const SHODASA: readonly VargaKey[] = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
const STYLES = ['north', 'south', 'east'] as const

interface Opts {
  style?: SceneOptions['style']
  s?: number
  /** A double tile's height edge (`SceneOptions.sh`); square where absent. */
  sh?: number
  dpr?: number
  varga?: VargaKey
  from?: ChartFrom
  focus?: FocusObject
  transit?: ChartResult | null
  groups?: OptionalGroups
  cap?: SceneOptions['detailCap']
  tw?: TextWidth
  set?: ChartTokenSet
  letters?: { R: string; C: string }
  log?: PackLogEntry[]
  /** The aṣṭakavarga chart form (display §8.4 c): one number per sign, optionally banded. */
  numbers?: readonly number[]
  bands?: boolean
  /** Unknown birth time: per sign index 0..11, the number the engine leaves open (`SceneOptions.numbersVaries`). */
  numbersVaries?: readonly boolean[]
  /** The ink of a run (`SceneOptions.ink`); `fallbackInk` where absent. */
  ink?: InkOf
  /** `fixedSign.showSignLabels` (default on here: the DESIGN drawing) and the East frame (`east.frame`). */
  signLabels?: boolean
  frame?: boolean
  numeral?: (n: number) => string
  hoverHatch?: Map<number, string[]>
  /** The chart the focus reads (CHART1 unless given) and the East / South centre caption. */
  chart?: ChartResult
  centre?: CentreCaption | null
  /** A varga tile's floor (`SceneOptions.floor`). */
  floor?: number
  /** The cells' order (`display.labels.order`); longitude where absent. */
  order?: SceneOptions['order']
}

function tokenSet(o: Opts): ChartTokenSet {
  const set = o.set ?? chartTokenSet(c1, o.varga ?? 'D1', o.from ?? 'lagna', D, o.groups ?? NO_OPTIONAL_GROUPS, o.transit ?? null)
  if (!set) throw new Error('varga not computed')
  return set
}

function scene(o: Opts = {}): Scene {
  const set = tokenSet(o)
  const style = o.style ?? 'north'
  return buildScene({
    style,
    s: o.s ?? 324,
    ...(o.sh !== undefined ? { sh: o.sh } : {}),
    pad: 1,
    dpr: o.dpr ?? 2,
    dark: true,
    set,
    focus: focusFlags(o.chart ?? c1, set, o.focus ?? null, { kind: 'graha', grades: 'full-only', on: true }),
    extraHatch: [],
    lit: [],
    hoverHatch: o.hoverHatch ?? new Map(),
    kbdSign: null,
    southVariant: 'regular',
    southLagnaMarker: 'corner-slash',
    signLabels: o.signLabels ?? true,
    frame: o.frame ?? true,
    lagnaLordUnderline: true,
    moonRing: true,
    centre: o.centre !== undefined ? o.centre : style === 'north' ? null : { key: chartKey(set.varga, set.from, D), iast: 'Rāśi', deva: null, lagna: 'Lagna' },
    detailCap: o.cap ?? 'dm',
    order: o.order ?? 'longitude',
    markerLetters: o.letters ?? { R: 'R', C: 'C' },
    degText: (deg, d) => degreeText(deg, d, 'latin'),
    signAbbr: (sign) => signAbbr(sign - 1, 'en'),
    numeral: o.numeral ?? ((n) => String(n)),
    numbers: o.numbers ?? null,
    ...(o.numbersVaries ? { numbersVaries: o.numbersVaries } : {}),
    bands: o.numbers && o.bands ? savBand : null,
    tw: o.tw ?? interTW,
    ...(o.ink ? { ink: o.ink } : {}),
    packLog: o.log,
    ...(o.floor !== undefined ? { floor: o.floor } : {}),
  })
}

/** Every text size a scene draws, with what it is. */
function textSizes(sc: Scene): { what: string; size: number }[] {
  const out: { what: string; size: number }[] = []
  for (const t of [...sc.numerals, ...sc.furniture, ...sc.centre, ...sc.av]) {
    out.push({ what: `${t.cls} "${t.text}"`, size: t.size })
    if (t.tail) out.push({ what: `${t.tail.cls} "${t.tail.text}"`, size: t.tail.size ?? t.size })
  }
  for (const t of sc.tokens) {
    out.push({ what: `token ${t.id}`, size: t.abbr.size })
    if (t.mk) out.push({ what: `marker ${t.id} "${t.mk.text}"`, size: t.mk.size })
    if (t.deg) out.push({ what: `degree ${t.id}`, size: t.deg.size })
  }
  return out
}

const houseOfLog = (log: PackLogEntry[], ids: string): PackLogEntry | undefined => log.find((e) => e.ids === ids)
/** The declarations chart.css gives `sel`: the bodies of every rule whose selector list names it (comments stripped). */
function chartCssRule(sel: string): string {
  const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bodies = [...css.matchAll(new RegExp(`(?:^|[}\\s,])${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, 'gm'))].map((m) => m[1]!)
  if (!bodies.length) throw new Error(`no rule for ${sel}`)
  return bodies.join('\n')
}
const r = (v: number): number => Math.round(v * 100) / 100

/**
 * A dotted rule of whole dashes (QA U2-q1 item 3, chartScene `wholeDashes`): its length k·(dash + gap) + dash for a whole
 * k ≥ 1, its start on the device grid wherever one fits (DPR 2: every dash on it too), inside `lo … hi`, centred under
 * the ink `x0 … x1` (to the grid's half step) and the dash count nearest the ink's length that fits. Problems, none
 * where whole.
 */
function dashProblems(u: { x1: number; x2: number }, ink: { x0: number; x1: number }, lo: number, hi: number, dots: { dash: number; gap: number }, dpr = 2): string[] {
  const out: string[] = []
  const p = dots.dash + dots.gap
  const len = u.x2 - u.x1
  const k = (len - dots.dash) / p
  if (Math.abs(k - Math.round(k)) > 1e-6 || Math.round(k) < 1) out.push(`length ${r(len)} is not k·${p} + ${dots.dash} (k = ${r(k)})`)
  // on the grid wherever a start on the grid fits the room
  if (Math.ceil(lo * dpr - 1e-9) / dpr + len <= hi + 1e-9 && Math.abs(u.x1 * dpr - Math.round(u.x1 * dpr)) > 1e-6) out.push(`starts off the device grid at ${u.x1}`)
  if (u.x1 < lo - 1e-6 || u.x2 > hi + 1e-6) out.push(`${r(u.x1)}…${r(u.x2)} leaves its room ${r(lo)}…${r(hi)}`)
  const room = hi - lo
  // centred under the ink, unless the room pushed it (a rule at the room's edge)
  const atEdge = Math.abs(u.x1 - lo) < 1 / dpr + 1e-6 || Math.abs(u.x2 - hi) < 1 / dpr + 1e-6
  if (!atEdge && Math.abs((u.x1 + u.x2) / 2 - (ink.x0 + ink.x1) / 2) > 0.5 / dpr + 1e-6) out.push(`centre ${r((u.x1 + u.x2) / 2)} off the ink's ${r((ink.x0 + ink.x1) / 2)}`)
  // the nearest count that fits: one more dash would be farther from the ink's length, or not fit
  const inkLen = ink.x1 - ink.x0
  if (len + p <= room + 1e-6 && Math.abs(len + p - inkLen) < Math.abs(len - inkLen) - 1e-6) out.push(`${r(len)} for an ink of ${r(inkLen)}: a dash more fits and is nearer`)
  if (Math.round(k) > 1 && Math.abs(len - p - inkLen) < Math.abs(len - inkLen) - 1e-6) out.push(`${r(len)} for an ink of ${r(inkLen)}: a dash fewer is nearer`)
  return out
}

/** The e2e chart (test/e2e: Chennai, 15 Mar 1980 06:45 IST): Ma, Ju, Sa retrograde in Leo with Ra; Sa and Ju in its D9. */
const E2E = computeChart({ name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' }, mergeCalcSettings({}))
/** The Devanagari label script over the default display settings (the e2e's `setMode('hi')`). */
const HI_LABELS: DisplaySettings = { ...D, labels: { ...D.labels, script: 'hi' } }

/**
 * The Vargas grid's chart tiles in DOM order (Vargas.tsx, as vargaGrid.property.test.ts reads them): the sixteen, the
 * extras; the Parāśara D2 is its two horās, not a chart.
 */
function gridTiles(chart: ChartResult, d: DisplaySettings): VargaKey[] {
  const d2 = chart.vargas.charts.D2
  const hora = d2 ? horaHalves(chartTokenSet(chart, 'D2', 'lagna', d), d2.method, d.labels.order) !== null : false
  return [...SHODASHAVARGA_KEYS.filter((k) => chart.vargas.charts[k] && !(k === 'D2' && hora)), ...EXTRA_VARGA_KEYS.filter((k) => chart.vargas.charts[k])]
}

/**
 * A chart scene as ChartView builds it for its host (`sceneBase`): the display settings' marks, aids and order, the
 * label script's marker letters and abbreviations, the measured advances of that script (Inter, and Noto Sans
 * Devanagari for a Devanagari run: fixtures/devaAdvances.ts), no focus; a compact tile with no degrees and the tile
 * floor. The South / East centre's lagna line is its word alone: it is set where no house is, so it never decides
 * whether the houses' tokens are whole (as vargaGrid.property.test.ts judges a tile).
 */
function hostScene(o: { chart: ChartResult; varga: VargaKey; from?: ChartFrom; d: DisplaySettings; style: (typeof STYLES)[number]; s: number; dpr: number; compact?: boolean; transit?: ChartResult }): Scene {
  const { chart, varga, d, style } = o
  const from = o.from ?? 'lagna'
  const set = chartTokenSet(chart, varga, from, d, NO_OPTIONAL_GROUPS, o.transit ?? null)
  if (!set) throw new Error(`${varga} not computed`)
  const nm = from === 'moon' ? CANDRA_NAME : VARGA_IAST[varga]
  const hi = d.labels.script === 'hi'
  return buildScene({
    style,
    s: o.s,
    pad: 1,
    dpr: o.dpr,
    dark: true,
    set,
    focus: focusFlags(chart, set, null, { kind: d.aspects.kind, grades: d.aspects.grades, on: d.aspects.mode !== 'off' }),
    extraHatch: [],
    lit: [],
    hoverHatch: new Map(),
    kbdSign: null,
    southVariant: d.south.variant,
    southLagnaMarker: d.south.lagnaMarker,
    signLabels: d.fixedSign.showSignLabels,
    frame: style !== 'east' || d.east.frame,
    lagnaLordUnderline: d.chartAids.lagnaLordUnderline,
    moonRing: d.chartAids.moonRing,
    centre: style === 'north' ? null : { key: chartKey(varga, from, d), iast: nm.iast, deva: nm.deva, lagna: 'Lagna' },
    detailCap: o.compact ? 'none' : d.labels.chartDegrees,
    order: cellOrder(chart, d.labels.order),
    markerLetters: hi ? { R: 'व', C: 'अ' } : { R: 'R', C: 'C' },
    degText: (deg, x) => degreeText(deg, x, d.format.numerals),
    signAbbr: (sign) => signAbbr(sign - 1, d.labels.script),
    numeral: (n) => String(n),
    numbers: null,
    bands: null,
    tw: hi ? devaTW : interAny,
    ...(o.compact ? { floor: TILE_EDGE } : {}),
  })
}

/**
 * Seeded births for the property tests (generated skies, never pinned instants): mulberry32 from `seed`, years 1850 to
 * 2099, any day and minute, at ten places on every inhabited continent and from 34° S to 64° N.
 */
function seededBirths(seed: number, n: number): ChartInput[] {
  let a = seed
  const rnd = (): number => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const places = [
    ['Chennai', 13.0827, 80.2707, 'Asia/Kolkata'],
    ['London', 51.5074, -0.1278, 'Europe/London'],
    ['New York', 40.7128, -74.006, 'America/New_York'],
    ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
    ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
    ['Oslo', 59.9139, 10.7522, 'Europe/Oslo'],
    ['Buenos Aires', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'],
    ['Kathmandu', 27.7172, 85.324, 'Asia/Kathmandu'],
    ['Nairobi', -1.2921, 36.8219, 'Africa/Nairobi'],
    ['Reykjavik', 64.1466, -21.9426, 'Atlantic/Reykjavik'],
  ] as const
  return Array.from({ length: n }, (_, i) => {
    const [name, lat, lon, tz] = places[Math.floor(rnd() * places.length)]!
    const dateTime = { year: 1850 + Math.floor(rnd() * 250), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28), hour: Math.floor(rnd() * 24), minute: Math.floor(rnd() * 60), second: 0 }
    return { name: `g${seed}-${i}`, dateTime, place: { name, lat, lon, elevation: 0, tz }, timeMode: 'zone' as const }
  })
}

// ---------------------------------------------------------------------------------------------------
describe('size classes (DESIGN §4.1, D26)', () => {
  it('the table is DESIGN §4.1 verbatim', () => {
    expect(SIZE_TABLE.map((r) => [r.k, r.below, r.ab, r.dg, r.mk, r.sn, r.row, r.gap, r.minGap, r.ngap, r.nminGap, r.details.join(' ')])).toEqual([
      ['XS', 216, 10, 0, 7, 8.5, 12, 4, 3, 5, 3, 'none'],
      ['S', 324, 11, 0, 7.5, 9, 13, 5, 3, 4, 3, 'none'],
      ['M', 444, 12, 10, 8.2, 10, 15, 6, 4, 3, 2, 'deg none'],
      ['L', 600, 13, 11, 8.8, 11, 17, 7, 4, 3, 2, 'dm deg none'],
      ['XL', Infinity, 14, 12, 9.5, 12, 18, 8, 5, 3, 2, 'dm deg none'],
    ])
  })

  it('class boundaries: XS < 216 ≤ S < 324 ≤ M < 444 ≤ L < 600 ≤ XL', () => {
    const k = (s: number): string => sizeClass(s).k
    expect([199, 200, 215, 216, 266, 270, 299, 323, 324, 443, 444, 599, 600, 900].map(k)).toEqual(['XS', 'XS', 'XS', 'S', 'S', 'S', 'S', 'S', 'M', 'M', 'L', 'L', 'XL', 'XL'])
  })

  it('SCOPE I4: no chart text under 10 CSS px at any DPR; markers max(min, mk), secondary max(min, 0.85 ab)', () => {
    // updated (SCOPE I4, DESIGN §2.2 Floor, superseding D26's 9 px at DPR 2): one 10 px floor at every device scale
    expect(MIN_CHART_FONT).toBe(10)
    for (const dpr of [1, 2]) {
      const m = MIN_CHART_FONT
      for (const r of SIZE_TABLE) {
        const z = sizeClass(r.below === Infinity ? 700 : r.below - 1, dpr)
        expect(z.mk).toBe(Math.max(m, r.mk))
        expect(z.sec).toBe(Math.max(m, Math.round(0.85 * r.ab * 100) / 100))
        expect(z.sn).toBe(Math.max(m, r.sn))
        for (const v of [z.ab, z.mk, z.sec, z.chip, z.sn, z.southFurn, z.eastFurn, ...(z.dg ? [z.dg] : [])]) expect(v).toBeGreaterThanOrEqual(m)
      }
    }
    for (const dpr of [1, 2]) expect(sizeClass(200, dpr)).toMatchObject({ mk: 10, sn: 10, sec: 10, ab: 10, eastFurn: 10 })
  })

  it('D26: superscript markers from M up (baseline in XS, S); ↑ / ↓ from S up; XS draws R only', () => {
    expect(['XS', 'S', 'M', 'L', 'XL'].map((k, i) => sizeClass([200, 300, 400, 500, 700][i] as number).k === k)).toEqual([true, true, true, true, true])
    expect([200, 300, 400, 500, 700].map((s) => sizeClass(s).superscript)).toEqual([false, false, true, true, true])
    // a Devanagari run is a superscript in every class (issue U2-w2c-1); the type and the rest of the class are the same
    for (const dpr of [1, 2]) {
      for (const s of [200, 300, 400, 500, 700]) {
        const [lat, dev] = [sizeClass(s, dpr), sizeClass(s, dpr, true)]
        expect(dev.superscript, `s=${s}`).toBe(true)
        expect({ ...dev, mkGap: lat.mkGap }, `s=${s}`).toEqual({ ...lat, superscript: true, supTop: supInkTop(lat.ab, lat.mk, lat.snapPad), mkLead: MK_LEAD_SUP })
        // a superscript keeps the class's gap to the next token (the suffix's MK_GAP is the Latin baseline run's)
        expect(dev.mkGap, `s=${s}`).toBeUndefined()
      }
    }
    expect([200, 300, 400, 500, 700].map((s) => sizeClass(s).arrows)).toEqual([false, true, true, true, true])
    expect([200, 300, 400].map((s) => sizeClass(s).marks)).toEqual(['R', 'RC', 'RC'])
  })

  it('labels.chartDegrees caps the ladder; dms is tried first only where the class draws minutes', () => {
    const M = sizeClass(324)
    const L = sizeClass(500)
    const S = sizeClass(300)
    expect(detailLadder(M, 'none')).toEqual(['none'])
    expect(detailLadder(M, 'deg')).toEqual(['deg', 'none'])
    expect(detailLadder(M, 'dm')).toEqual(['deg', 'none'])
    expect(detailLadder(M, 'dms')).toEqual(['deg', 'none'])
    expect(detailLadder(L, 'dm')).toEqual(['dm', 'deg', 'none'])
    expect(detailLadder(L, 'dms')).toEqual(['dms', 'dm', 'deg', 'none'])
    expect(detailLadder(L, 'deg')).toEqual(['deg', 'none'])
    expect(detailLadder(S, 'dm')).toEqual(['none'])
  })
})

// ---------------------------------------------------------------------------------------------------
describe('pixel snapping (DESIGN §4.1), DPR 1 and 2', () => {
  const onGrid = (v: number, dpr: number, odd: boolean): boolean => {
    const d = v * dpr - (odd ? 0.5 : 0)
    return Math.abs(d - Math.round(d)) < 1e-6
  }

  it('snapStroke: odd device widths at floor + ½ device px, even widths rounded; snapBase rounds', () => {
    expect(snapStroke(10.3, 1, 1)).toBe(10.5)
    expect(snapStroke(10.9, 1, 1)).toBe(10.5)
    expect(snapStroke(10.3, 1, 2)).toBe(10.5)
    expect(snapStroke(10.2, 1, 2)).toBe(10)
    expect(snapStroke(10.3, 1.5, 2)).toBe(10.25)
    expect(snapStroke(10.3, 1.5, 1)).toBe(10)
    expect(snapStroke(10.3, 2, 1)).toBe(10)
    expect(snapBase(10.3, 2)).toBe(10.5)
    expect(snapBase(10.2, 2)).toBe(10)
    expect(snapBase(10.6, 1)).toBe(11)
    for (const dpr of [1, 2]) for (let v = 0; v < 20; v += 0.13) expect(onGrid(snapStroke(v, 1, dpr), dpr, dpr === 1)).toBe(true)
  })

  for (const dpr of [1, 2]) {
    for (const style of STYLES) {
      it(`${style} at DPR ${dpr}: frame, ortho lines, baselines and rules on the device grid`, () => {
        for (const s of [200, 270, 299, 324]) {
          const sc = scene({ style, s, dpr })
          const odd1 = dpr === 1
          const fr = sc.frame!
          expect(onGrid(fr.x, dpr, odd1)).toBe(true)
          expect(onGrid(fr.x + fr.w, dpr, odd1)).toBe(true)
          // fills, hatches and lines are clipped to the frame's centre line (pad … pad + s, snapped): nothing past the frame;
          // a square chart's frame is as high as it is wide (a double tile's is its span's rectangle, issue U2-q2-3)
          expect(onGrid(fr.y + fr.h, dpr, odd1)).toBe(true)
          expect(sc.clip).toEqual({ x: fr.x, y: fr.y, w: fr.w, h: fr.w })
          if (sc.ortho) {
            for (const m of sc.ortho.matchAll(/M([\d.]+) ([\d.]+)([HV])([\d.]+)/g)) {
              const across = m[3] === 'H' ? Number(m[2]) : Number(m[1])
              expect(onGrid(across, dpr, odd1), `${style} s=${s} ${m[0]}`).toBe(true)
            }
          }
          for (const t of sc.tokens) {
            expect(onGrid(t.base, dpr, false), `${t.id} base ${t.base}`).toBe(true)
            if (t.ll) expect(onGrid(t.ll.y, dpr, Math.round(1.5 * dpr) % 2 === 1), `${t.id} rule ${t.ll.y}`).toBe(true)
          }
          for (const t of [...sc.numerals, ...sc.furniture]) expect(onGrid(t.y, dpr, false), `${t.cls} ${t.text} y ${t.y}`).toBe(true)
          for (const l of sc.lagnaLines.filter((q) => q.y1 === q.y2)) expect(onGrid(l.y1, dpr, odd1)).toBe(true)
        }
      })
    }
  }
})

// ---------------------------------------------------------------------------------------------------
describe('D26 marks on the engine chart', () => {
  it('every text a scene draws, markers included, is at least the minimum chart font (all styles, XS to XL, DPR 1 and 2)', () => {
    for (const dpr of [1, 2]) {
      for (const style of STYLES) {
        for (const s of [200, 270, 324, 444, 600]) {
          for (const o of [{}, { transit: tr }, { groups: ALL_GROUPS }, { varga: 'D9' as VargaKey }]) {
            const sc = scene({ style, s, dpr, tw: testTextWidth, ...o })
            const min = MIN_CHART_FONT
            const small = textSizes(sc).filter((t) => t.size < min)
            expect(small, `${style} s=${s} dpr=${dpr}`).toEqual([])
          }
        }
      }
    }
  })

  it('markers are superscripts from M up; in XS and S the run is raised to its token’s cap line, so `MeC` never reads `Mec` (issue U2-qa2-2)', () => {
    for (const dpr of [1, 2]) {
      for (const [s, sup] of [
        [200, false],
        [300, false],
        [324, true],
        [500, true],
      ] as const) {
        const z = sizeClass(s, dpr)
        expect(z.superscript, `s=${s}`).toBe(sup)
        const sc = scene({ s, dpr, tw: testTextWidth })
        const marked = sc.tokens.filter((t) => t.mk)
        expect(marked.length, `s=${s}`).toBeGreaterThan(0)
        for (const t of marked) {
          const tag = `${t.id}${t.mk!.text} s=${s} dpr ${dpr}`
          const rise = t.base - t.mk!.y
          if (sup) expect(rise, tag).toBe(t.base - snapBase(t.base - SUP_RISE * z.ab, dpr))
          else {
            // raised at least a pixel off the baseline; where the token's type is larger, its capital's top on the
            // token's cap line (to the device grid)
            expect(rise, tag).toBeGreaterThanOrEqual(1)
            expect(rise, tag).toBe(t.base - snapBase(t.base - baselineRise(z.ab, z.mk), dpr))
            if (CAP_H * (t.abbr.size - t.mk!.size) >= 1) expect(Math.abs(t.mk!.y - CAP_H * t.mk!.size - (t.base - CAP_H * t.abbr.size)), tag).toBeLessThanOrEqual(0.5 / dpr + 1e-9)
          }
        }
      }
    }
    // the rise is the cap-height difference, never under a pixel (9 px run beside a 10 px token: 1 px, not 0.73)
    expect(baselineRise(10, 9)).toBe(1)
    expect(baselineRise(12, 9)).toBeCloseTo(CAP_H * 3, 9)
  })

  // Updated (QA U2-q1 item 1): the guard filtered every "+n" chip out of verify() without a trace, so it did not check
  // what it said: 19 of its 240 scenes (s = 200, below every host's edge, on 0.6 em a code point) folded grahas into a
  // chip, the e2e D1 at XS among them with Saturn, the graha of the issue, inside it. The scenes are now built as the
  // hosts build them (`hostScene`), on the measured Noto Sans Devanagari advances (fixtures/devaAdvances.ts): XS as the
  // Vargas grid draws every tile, at its one edge (the least from the tile floor at which every tile is whole,
  // `vargaView.searchTileEdge`, U8.md §3); S and up at the Overview's, Jaimini's and the Transit view's edges, the
  // transit overlay where the Transit view draws it. Nothing is filtered: every scene is whole, and every graha whose
  // mark its class draws draws it, its run exactly the expected one.
  it('a Devanagari marker run is a superscript in every class and style, at the edges the hosts draw: every scene whole, every retrograde graha’s व drawn, its baseline above the graha’s, its headline clear of the graha’s, 10 px or more and never larger than the graha (issue U2-w2c-1)', () => {
    // The e2e chart (Chennai, 15 Mar 1980 06:45): Saturn and Jupiter are retrograde in its D9, which the Jaimini view's
    // S-class card drew as `शव` and `गुव` (the व raised 1 px, its headline 0.4 px off Saturn's: one word).
    const hi = HI_LABELS
    // the Devanagari headline per em (fallbackInk: a letter with no sign above it): letters joined along it read as a word
    const head = fallbackInk('व', 1).top
    // the least step between the two headlines that reads as a raised mark: 4 device px at DPR 2, 2 at DPR 1
    const STEP = 2
    const bad: string[] = []
    const classes = new Set<string>()
    let marks = 0
    const judge = (tag: string, sc: Scene, set: ChartTokenSet, s: number, dpr: number): void => {
      for (const p of verifyScene(sc.audit)) bad.push(`${tag}: ${p}`)
      if (!drawsWhole(sc.audit)) bad.push(`${tag}: not whole`)
      const z = sizeClass(s, dpr, true)
      for (const t of [...set.tokens, ...set.transit]) {
        const want = (t.retro ? 'व' : '') + (t.combust && z.marks === 'RC' ? 'अ' : '')
        const drawn = sc.tokens.find((d) => d.id === t.id && !d.chip)
        if (!drawn) bad.push(`${tag} ${t.abbr}: not drawn`)
        else if ((drawn.mk?.text ?? '') !== want) bad.push(`${tag} ${t.abbr}: marks "${drawn.mk?.text ?? ''}", expected "${want}"`)
      }
      for (const t of sc.tokens) {
        if (!t.mk) continue
        marks += 1
        classes.add(sizeClass(s, dpr).k)
        const at = `${tag} ${t.abbr.text}${t.mk.text}`
        const rise = t.base - t.mk.y
        // the superscript rule of every class (DESIGN §4.3), to the device grid
        if (rise !== t.base - snapBase(t.base - SUP_RISE * t.abbr.size, dpr)) bad.push(`${at}: rise ${r(rise)} px, not SUP_RISE·ab`)
        if (rise + head * t.mk.size - head * t.abbr.size < STEP) bad.push(`${at}: the mark's headline ${r(rise + head * t.mk.size - head * t.abbr.size)} px above the graha's`)
        if (t.mk.size < MIN_CHART_FONT || t.mk.size > t.abbr.size) bad.push(`${at}: the mark at ${t.mk.size} px beside a ${t.abbr.size} px graha`)
      }
    }
    const edges: string[] = []
    for (const [name, chart] of [
      ['e2e', E2E],
      ['CHART1', c1],
    ] as const) {
      for (const dpr of [1, 2]) {
        for (const style of STYLES) {
          // XS: the Vargas grid, every tile at the grid's one edge (the Home brief and the intake preview draw D1 at 202
          // and 204, or grown where it is not whole there: the next test)
          const tiles = gridTiles(chart, hi)
          const grid = searchTileEdge(tiles, (tile, e) => drawsWhole(hostScene({ chart, varga: tile as VargaKey, d: hi, style, s: e, dpr, compact: true }).audit))
          edges.push(`${name} ${style} dpr ${dpr}: ${grid.edge}`)
          for (const tile of tiles) {
            const varga = tile as VargaKey
            const set = chartTokenSet(chart, varga, 'lagna', hi)!
            judge(`${style} s=${grid.edge} dpr=${dpr} ${name} ${varga} (tile)`, hostScene({ chart, varga, d: hi, style, s: grid.edge, dpr, compact: true }), set, grid.edge, dpr)
          }
          // S and up: the Overview's slots (D1, Candra lagna, D9; 270 and 300 at 1280, 324 at 1440), Jaimini's D9 (310)
          // and D1 (340), the Transit view's D1 with its overlay and the enlarged varga (400), and L and XL for the class
          for (const s of [270, 300, 310, 324, 340, 400, 444, 600]) {
            for (const [varga, from] of [
              ['D1', 'lagna'],
              ['D1', 'moon'],
              ['D9', 'lagna'],
            ] as const) {
              const set = chartTokenSet(chart, varga, from, hi)!
              judge(`${style} s=${s} dpr=${dpr} ${name} ${from === 'moon' ? 'Candra' : varga}`, hostScene({ chart, varga, from, d: hi, style, s, dpr }), set, s, dpr)
            }
            if (s !== 400) continue
            const set = chartTokenSet(chart, 'D1', 'lagna', hi, NO_OPTIONAL_GROUPS, tr)!
            judge(`${style} s=${s} dpr=${dpr} ${name} D1 +transit`, hostScene({ chart, varga: 'D1', d: hi, style, s, dpr, transit: tr }), set, s, dpr)
          }
        }
      }
    }
    // every class drew a mark: the Vargas grid's XS tiles, the Jaimini view's S card among them, to XL
    expect([...classes].sort()).toEqual(['L', 'M', 'S', 'XL', 'XS'])
    expect(marks).toBeGreaterThan(1000)
    expect(bad).toEqual([])
    // the edges the scenes above were drawn at (the grid's search on the measured advances; pinned in the next test)
    expect(edges.length).toBe(12)
    // the Latin suffix rule this replaces, applied to the Devanagari run, is the defect: at S its headline sits 0.4 px
    // over Saturn's, in XS 1 px (the rise is 1 px, the run as tall as its graha)
    for (const ab of [10, 11]) expect(baselineRise(ab, MIN_CHART_FONT) + head * MIN_CHART_FONT - head * ab).toBeLessThan(STEP)
  })

  // QA U2-q1 item 1, second part: the cost recorded in U2.md §5 deviation 22, at the real tile floors, on the measured
  // advances. The superscript lifts the e2e chart's retrograde run in Leo (`रा मंव गुव शव`, North D1 house 6) above
  // the row under it, so that D1 is not whole at 202 and 203 in North at DPR 2, and the Vargas grid takes the next edge,
  // 204: the app draws its Devanagari D2 frame at 204 where every w2a log drew 202 (w2c U2-q1.log line 1067), and its
  // Latin North grid at 202 and East grid at 206 (line 952), as these searches find.
  it('the Devanagari cost at the tile floors (U2.md §5 deviation 22), measured: the e2e chart’s Vargas grid edge per style and DPR, Latin and Devanagari, and which tiles hold it up', () => {
    const got: Record<string, string> = {}
    for (const [script, d] of [
      ['en', D],
      ['hi', HI_LABELS],
    ] as const) {
      for (const style of STYLES) {
        for (const dpr of [2, 1]) {
          const tiles = gridTiles(E2E, d)
          const grid = searchTileEdge(tiles, (tile, e) => drawsWhole(hostScene({ chart: E2E, varga: tile as VargaKey, d, style, s: e, dpr, compact: true }).audit))
          got[`${script} ${style} ${dpr}`] = `${grid.edge}${grid.log.filter((l) => l.not.length).map((l) => ` ${l.e}:${l.not.join('+')}`).join('')}`
        }
      }
    }
    expect(got).toEqual({
      'en north 2': '202',
      'en north 1': '202',
      'en south 2': '202',
      'en south 1': '202',
      'en east 2': '206 202:D1+D3 203:D1+D3 204:D1 205:D1',
      'en east 1': '207 202:D1+D3 203:D1+D3 204:D1+D3 205:D1+D3 206:D1',
      'hi north 2': '204 202:D1 203:D1',
      'hi north 1': '209 202:D1 203:D1 204:D1 205:D1 206:D1 207:D1 208:D1',
      'hi south 2': '202',
      'hi south 1': '205 202:D1 203:D1 204:D1',
      'hi east 2': '202',
      'hi east 1': '206 202:D1 203:D1 204:D1 205:D1',
    })
    // the floors the Home brief (202) and the intake preview (204) judge the e2e D1 at, Devanagari: not whole at 202 in
    // North at DPR 2 (the brief grows it, ChartView `onFit`), whole at 204; at DPR 1 neither in North
    const d1 = (style: (typeof STYLES)[number], s: number, dpr: number): boolean => drawsWhole(hostScene({ chart: E2E, varga: 'D1', d: HI_LABELS, style, s, dpr, compact: true }).audit)
    expect(STYLES.flatMap((style) => [2, 1].flatMap((dpr) => [202, 204].map((s) => `${style} ${dpr} ${s} ${d1(style, s, dpr) ? 'whole' : 'not whole'}`)))).toEqual([
      'north 2 202 not whole',
      'north 2 204 whole',
      'north 1 202 not whole',
      'north 1 204 not whole',
      'south 2 202 whole',
      'south 2 204 whole',
      'south 1 202 not whole',
      'south 1 204 not whole',
      'east 2 202 whole',
      'east 2 204 whole',
      'east 1 202 not whole',
      'east 1 204 not whole',
    ])
    // at that grid edge the D1 house that held it up packs whole, its व over Saturn's and Jupiter's headlines
    const sc = hostScene({ chart: E2E, varga: 'D1', d: HI_LABELS, style: 'north', s: 204, dpr: 2, compact: true })
    expect(verifyScene(sc.audit)).toEqual([])
    expect(
      sc.tokens
        .filter((t) => t.sign === E2E.bodies.Sa.sign + 1)
        .map((t) => `${t.abbr.text}${t.mk?.text ?? ''}`)
        .sort(),
    ).toEqual(['गुव', 'मंव', 'रा', 'शव'])
  })

  it('a superscript is ink of its token: its box holds the run, and the row above keeps clear of it (issue U2-r2-2)', () => {
    // CHART1 South s = 324, D1, degrees off, Venus focused: Mars' C sits in the row under Venus' pill (the prototype
    // overlapped by 0.4 px; D26's 9 px marker made it 0.35–0.85 px of ink inside the pill)
    const sc = scene({ style: 'south', s: 324, cap: 'none', focus: { kind: 'graha', code: 'Ve' } })
    const ve = sc.tokens.find((t) => t.id === 'Ve')!
    const ma = sc.tokens.find((t) => t.id === 'Ma')!
    expect(ma.sign).toBe(ve.sign)
    expect(ma.mk?.text).toBe('C')
    expect(ma.base).toBeGreaterThan(ve.base)
    expect(ma.box.x0 < ve.box.x1 && ve.box.x0 < ma.box.x1).toBe(true)
    // Inter's cap height is 0.7275 em: the C's ink starts here
    const capTop = ma.mk!.y - 0.7275 * ma.mk!.size
    expect(capTop - (ve.pill!.y + ve.pill!.h)).toBeGreaterThanOrEqual(0.5)
    expect(ma.box.y0).toBeLessThanOrEqual(capTop)
    expect(verifyScene(sc.audit)).toEqual([])
  })

  it('every superscript, M to XL, DPR 1 and 2, every style, D1 / Candra / D9, every focus: inside its box, 0.5 px under a pill, 1.5 under a rule', () => {
    const bad: string[] = []
    let seen = 0
    for (const dpr of [1, 2]) {
      for (const style of STYLES) {
        for (const s of [324, 360, 444, 520, 600]) {
          for (const o of [{ varga: 'D1' as VargaKey }, { from: 'moon' as ChartFrom }, { varga: 'D9' as VargaKey }]) {
            for (const cap of ['none', 'dm'] as const) {
              for (const focus of [null, ...(['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).map((code) => ({ kind: 'graha' as const, code }))]) {
                const sc = scene({ style, s, dpr, cap, focus, tw: testTextWidth, ...o })
                const tag = `${style} s=${s} dpr=${dpr} ${JSON.stringify(o)} ${cap} ${focus?.code ?? '-'}`
                for (const p of verifyScene(sc.audit)) if (!/overflow chip used/.test(p)) bad.push(`${tag}: ${p}`)
                for (const t of sc.tokens) {
                  if (!t.mk || t.mk.y === t.base) continue
                  seen += 1
                  const top = t.mk.y - 0.7275 * t.mk.size
                  const x0 = t.mk.x
                  const x1 = t.mk.x + t.mk.w - t.mk.ls
                  if (top < t.box.y0 - 1e-9) bad.push(`${tag}: ${t.id} superscript above its box`)
                  for (const u of sc.tokens) {
                    if (u === t || u.sign !== t.sign || u.base >= t.base || u.box.x1 <= x0 || u.box.x0 >= x1) continue
                    if (u.pill && top - (u.pill.y + u.pill.h) < 0.5 - 1e-9) bad.push(`${tag}: ${t.id}'s marker ${r(top - u.pill.y - u.pill.h)} px under ${u.id}'s pill`)
                    const rule = u.ll ?? u.vu
                    if (rule && rule.x2 > x0 && rule.x1 < x1 && top - (rule.y + 0.75) < 1.5 - 0.05) bad.push(`${tag}: ${t.id}'s marker ${r(top - rule.y - 0.75)} px under ${u.id}'s rule`)
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(1000)
    expect(bad).toEqual([])
  })

  it('verify() boxes the superscript run: a run outside its token box is reported', () => {
    const sc = scene({ s: 324, cap: 'none' })
    const b = sc.audit.regions.flatMap((g) => g.boxes).find((x) => x.sup)!
    expect(b).toBeDefined()
    expect(verifyScene(sc.audit)).toEqual([])
    b.sup = { ...b.sup!, y0: b.y0 - 1 }
    expect(verifyScene(sc.audit)).toEqual([`D1 north s=324: the superscript of ${b.id} leaves its token box`])
  })

  it('R / C order is fixed (R then C), in either script; XS draws R only', () => {
    const base = tokenSet({})
    const both = { ...base, tokens: base.tokens.map((t) => (t.id === 'Ve' ? { ...t, retro: true, combust: true } : t)) }
    const ve = (sc: Scene): string | undefined => sc.tokens.find((t) => t.id === 'Ve')?.mk?.text
    expect(ve(scene({ set: both, s: 324, tw: testTextWidth }))).toBe('RC')
    expect(ve(scene({ set: both, s: 300, tw: testTextWidth }))).toBe('RC')
    expect(ve(scene({ set: both, s: 324, tw: testTextWidth, letters: { R: 'व', C: 'अ' } }))).toBe('वअ')
    expect(ve(scene({ set: both, s: 200, tw: testTextWidth }))).toBe('R')
    // the engine's combust grahas of CHART1 (Ve, Ma, Me) carry C; Ju (retrograde) carries R
    const m = new Map(scene({ s: 324 }).tokens.map((t) => [t.id, t.mk?.text ?? '']))
    expect([m.get('Ve'), m.get('Ma'), m.get('Me'), m.get('Ju')]).toEqual(['C', 'C', 'C', 'R'])
  })

  it('↑ / ↓ dignity marks are drawn from size class S up, never in XS (D26)', () => {
    const base = tokenSet({})
    const set = { ...base, tokens: base.tokens.map((t) => (t.id === 'Su' ? { ...t, arrow: 'up' as const } : t.id === 'Sa' ? { ...t, arrow: 'down' as const } : t)) }
    for (const [s, on] of [
      [200, false],
      [270, true],
      [324, true],
      [500, true],
    ] as const) {
      for (const style of STYLES) {
        const sc = scene({ set, s, style })
        const su = sc.tokens.find((t) => t.id === 'Su')
        const sa = sc.tokens.find((t) => t.id === 'Sa')
        expect(!!su?.arrow, `${style} s=${s}`).toBe(on)
        expect(!!sa?.arrow, `${style} s=${s}`).toBe(on)
        expect(verifyScene(sc.audit), `${style} s=${s}`).toEqual([])
        if (on) {
          // the up arrow's shaft runs from the foot up to the head; the down arrow's head is at the foot
          expect(su!.arrow).toMatch(/^M[\d.]+ [\d.]+V[\d.]+M/)
          expect(sa!.arrow).toMatch(/^M[\d.]+ [\d.]+V[\d.]+M/)
          const [, y0, y1] = /^M[\d.]+ ([\d.]+)V([\d.]+)/.exec(su!.arrow!)!.map(Number)
          const [, z0, z1] = /^M[\d.]+ ([\d.]+)V([\d.]+)/.exec(sa!.arrow!)!.map(Number)
          expect(y1!).toBeLessThan(y0!)
          expect(z1!).toBeGreaterThan(z0!)
        }
      }
    }
  })

  it('transit tokens: weight 500, their own band under a dashed separator, never a ring (the ring is the Moon’s sign)', () => {
    // s = 400: the Transits view's chart (its `size`)
    for (const style of STYLES) {
      const set = tokenSet({ transit: tr })
      const sc = scene({ style, set, s: 400 })
      const tt = sc.tokens.filter((t) => t.kind === 'transit')
      expect(tt).toHaveLength(9)
      for (const t of tt) expect([t.abbr.weight, t.abbr.size]).toEqual([500, sc.z.ab])
      expect(sc.ring === null || style === 'north').toBe(true)
      // one separator per cell that holds both groups, between the natal ink above it and the transit ink below it
      const mixed = [...new Set(set.transit.map((t) => t.sign))].filter((g) => set.tokens.some((n) => n.sign === g))
      expect(sc.separators).toHaveLength(mixed.length)
      for (const g of mixed) {
        const nat = sc.tokens.filter((t) => t.kind === 'natal' && t.sign === g)
        const trs = sc.tokens.filter((t) => t.kind === 'transit' && t.sign === g)
        const sep = sc.separators.filter((l) => l.y > Math.max(...nat.map((t) => t.box.y1)) && l.y < Math.min(...trs.map((t) => t.box.y0)))
        expect(sep, `${style} sign ${g}`).toHaveLength(1)
      }
      expect(verifyScene(sc.audit), style).toEqual([])
    }
    // North: one ring, around the Moon's sign numeral; none in the Candra chart
    const n = scene({ style: 'north', transit: tr })
    const moonNum = n.numerals.find((t) => t.sign === c1.bodies.Mo.sign + 1)!
    expect(n.ring).not.toBeNull()
    expect(Math.abs(n.ring!.cx - moonNum.x)).toBeLessThan(0.01)
    expect(scene({ style: 'north', from: 'moon' }).ring).toBeNull()
  })

  it('East: the lagna is an inner edge of its cell, never a fill', () => {
    const sc = scene({ style: 'east' })
    const L = c1.lagna.sign + 1
    expect(sc.lagnaEdge).toBe(polyPoints(eastCell(L).poly.map(([u, v]) => [1 + u * 324, 1 + v * 324] as const)))
    expect(sc.cells.filter((c) => c.focus || c.lit || c.hatch)).toEqual([])
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8')
    expect(css).not.toMatch(/lagna-wash|fill-lagna/)
  })
})

// ---------------------------------------------------------------------------------------------------
describe('verify() on the real Inter advances (DESIGN §4.4 test vectors, §4.6)', () => {
  it('CHART1 D7 North, house 5 (Ve Su Ma Sa Me; Ve the D7 lagna lord): the DESIGN §4.4 vector at the D26 tile edge s = 202', () => {
    // DESIGN §4.4 records this vector at s = 200 with 8.5 px XS numerals. Updated (SCOPE I4): every chart text is at
    // least 10 px at every DPR, so the bhāva-5 numeral's box is 1.5 px wider than the table's and [Ma Sa] fits beside
    // it at s = 202 only on the crowded rung (the same 10 px type, the box's own pitch under a row without a rule). The
    // packing is the vector's rows; the pitch is 13 px under Ve (its lagna-lord rule) and 11 under [Ma Sa]
    const log: PackLogEntry[] = []
    const sc = scene({ varga: 'D7', s: 202, log })
    const set = tokenSet({ varga: 'D7' })
    const sign5 = signOfHouse(5, set.lagnaSign)
    const ids = sc.tokens.filter((t) => t.sign === sign5).map((t) => t.id)
    expect(ids).toEqual(['Ve', 'Su', 'Ma', 'Sa', 'Me'])
    const e = houseOfLog(log, 'Ve Su Ma Sa Me')!
    expect(e.rows.map((r) => r.ids)).toEqual(['Ve Su', 'Ma Sa', 'Me'])
    expect(e.rows.map((r) => r.y0)).toEqual([135.5, 148.5, 159.5])
    expect({ gap: e.gap, agap: e.agap, detail: e.detail, dense: e.dense }).toEqual({ gap: DENSE_GAP, agap: 3, detail: 'none', dense: true })
    const ve = sc.tokens.find((t) => t.id === 'Ve')!
    expect(sc.tokens.filter((t) => t.sign === sign5).map((t) => t.base)).toEqual([144.5, 144.5, 157.5, 157.5, 168.5])
    // the 1.5 px rule centred 2.5 px under Ve's baseline, snapped to the device grid (odd device width: floor + ½)
    expect(ve.ll?.y).toBe(147.25)
    expect(drawsWhole(sc.audit)).toBe(true)
    expect(verifyScene(sc.audit)).toEqual([])
    // from s = 206 the class's own ladder holds the vector at its 13 px pitch again, with no crowded rung
    const log206: PackLogEntry[] = []
    scene({ varga: 'D7', s: 206, log: log206 })
    const e206 = houseOfLog(log206, 'Ve Su Ma Sa Me')!
    expect([e206.rows.map((r) => r.ids), e206.pitch, e206.dense]).toEqual([['Ve Su', 'Ma Sa', 'Me'], 13, undefined])
    // and under the tile edge (s = 200, no host draws it) the cell still needs no chip: the crowded rung sets the five
    // at the same 10 px type, one a row, DENSE_GAP (3 px) apart from the numeral's own floor (nminGap, 3 px)
    const log200: PackLogEntry[] = []
    const sc200 = scene({ varga: 'D7', s: 200, log: log200 })
    const e200 = houseOfLog(log200, 'Ve Su Ma Sa Me')!
    expect(e200.dense).toBe(true)
    expect({ gap: e200.gap, agap: e200.agap }).toEqual({ gap: DENSE_GAP, agap: 3 })
    expect(e200.rows.map((r) => r.ids)).toEqual(['Ve', 'Su', 'Ma', 'Sa', 'Me'])
    expect(sc200.audit.chips).toBe(0)
    expect(verifyScene(sc200.audit)).toEqual([])
  })

  it('CHART1 D1 North, s = 324, house 1: one row [As Mo] at gap 6, agap 3, degrees', () => {
    const log: PackLogEntry[] = []
    scene({ s: 324, log })
    const e = houseOfLog(log, 'As Mo')!
    expect(e.rows).toEqual([{ y0: 69.64, ids: 'As Mo' }])
    expect({ gap: e.gap, agap: e.agap, detail: e.detail }).toEqual({ gap: 6, agap: 3, detail: 'deg' })
  })

  it('CHART1 D1, Candra and D9 at s = 324 with Mo focused: no chip, no problem, in every style', () => {
    for (const style of STYLES) {
      for (const o of [{ varga: 'D1' as VargaKey }, { from: 'moon' as ChartFrom }, { varga: 'D9' as VargaKey }]) {
        const sc = scene({ style, s: 324, focus: { kind: 'graha', code: 'Mo' }, ...o })
        expect(sc.audit.chips, `${style} ${JSON.stringify(o)}`).toBe(0)
        expect(verifyScene(sc.audit), `${style} ${JSON.stringify(o)}`).toEqual([])
        const mo = sc.tokens.find((t) => t.id === 'Mo')!
        expect(mo.sel && mo.pill !== null).toBe(true)
      }
    }
  })

  it('all sixteen vargas at the tile edge s = 202, North: no chip, no problem', () => {
    const bad: string[] = []
    for (const varga of SHODASA) bad.push(...verifyScene(scene({ style: 'north', varga, s: 202 }).audit))
    expect(bad).toEqual([])
  })

  it('South and East tiles at s = 202: capacity chips only where a cell holds more than its rows can (DESIGN §4.4 "Remaining"), and nothing else', () => {
    // DESIGN verified the 16-varga grid in North only. CHART1's Parāśara D2 puts eight tokens in Leo; a 50 px South
    // square or a 67 px East triangle holds three rows of 12 px. These chips are capacity, not geometry: the packer
    // never overlaps, never leaves a cell, never touches furniture. verify() still reports every chip.
    const chips: string[] = []
    const other: string[] = []
    for (const style of ['south', 'east'] as const) {
      for (const varga of SHODASA) {
        // advances scaled past the table where a size is not in it (`interAny`)
        for (const p of verifyScene(scene({ style, varga, s: 202, tw: interAny }).audit)) (/overflow chip used/.test(p) ? chips : other).push(p)
      }
    }
    expect(other).toEqual([])
    // the baseline marker's suffix setting (no lead, issue U2-qa1-5) let East D27 back into its rows; the crowded rung
    // (issue U2-cf1-0: the same type at the box's own pitch and the tightest legible gaps, over the cell's whole room)
    // drew South D7 / D40 and East D40 whole. CHART1's Parāśara D2 puts all ten tokens in two signs: neither South's
    // 50 px Leo square above its bhāva number's own band (issue U2-w2r-6) nor East's 67 px Leo triangle holds its eight
    // updated (SCOPE I4): XS's own type is the 10 px floor at every DPR, so no crowded rung sets a smaller one; D30, set
    // whole at 9 px before (issue U2-w2r-4), folds Ma and Me in South and East as D2 folds its four
    expect(chips.map((p) => p.split(':')[0])).toEqual(['D2 south s=202', 'D30 south s=202', 'D2 east s=202', 'D30 east s=202'])
    // the chip itself takes the crowded rung too, so it hides as few as the cell can hold
    expect(chips[2]).toBe('D2 east s=202: overflow chip used ((Sa) (Ju) (Ma) (Me))')
    // every tile that is not whole at its edge (`drawsWhole`, ChartView `onFit`) is drawn double by the grid, where the
    // same chart packs every body at its class's own type and verify() finds nothing (no chip, no mixed sizes ever
    // shipped: U2.md §6)
    const notWhole = (['south', 'east'] as const).flatMap((style) => SHODASA.filter((varga) => !drawsWhole(scene({ style, varga, s: TILE_EDGE, tw: interAny }).audit)).map((v) => `${style} ${v}`))
    expect(notWhole).toEqual(['south D2', 'south D30', 'east D2', 'east D30'])
    for (const sv of notWhole) expect(scene({ style: sv.split(' ')[0] as 'south' | 'east', varga: sv.split(' ')[1] as VargaKey, s: TILE_EDGE, tw: interAny }).audit.crowdAb, sv).toBeUndefined()
    for (const sv of notWhole) {
      const [style, varga] = sv.split(' ') as ['south' | 'east', VargaKey]
      const dbl = scene({ style, varga, s: TILE_DOUBLE_EDGE, tw: interAny })
      expect([drawsWhole(dbl.audit), dbl.audit.crowdAb, verifyScene(dbl.audit)], sv).toEqual([true, undefined, []])
    }
    // East XS lets a token share the bhāva number's band at the numeral gap, the token gap in a crowded cell, never less
    // (issue U2-qa1-9): the number's box carries 2 px of its own, so 6 px of ground or more separate them
    for (const varga of SHODASA) {
      const sc = scene({ style: 'east', varga, s: 202, tw: interAny })
      for (const r of sc.audit.regions) {
        for (const f of r.avoid) {
          for (const b of r.boxes) {
            if (b.y1 <= f.y0 || b.y0 >= f.y1) continue
            expect(Math.max(f.x0 - b.x1, b.x0 - f.x1), `${varga} ${b.id}`).toBeGreaterThanOrEqual(sizeClass(202).gap - 1e-9)
          }
        }
      }
    }
  })

  it('the workspace at s = 324 and every compact-tier edge 270 … 299, D1 / Candra / D9, focus none / Mo / bhāva 10: no problem', () => {
    const bad: string[] = []
    for (const style of STYLES) {
      for (let s = 270; s <= 324; s += s === 299 ? 25 : 1) {
        for (const o of [{ varga: 'D1' as VargaKey }, { from: 'moon' as ChartFrom }, { varga: 'D9' as VargaKey }]) {
          for (const focus of [null, { kind: 'graha', code: 'Mo' }, { kind: 'sign', sign: signOfHouse(10, c1.lagna.sign + 1), dimD1: true }] as FocusObject[]) {
            bad.push(...verifyScene(scene({ style, s, focus, ...o }).audit))
          }
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('the palette picture (s = 266) and the XS previews (196, 204): no problem', () => {
    const bad: string[] = []
    for (const style of STYLES) for (const s of [196, 204, 266]) bad.push(...verifyScene(scene({ style, s }).audit))
    expect(bad).toEqual([])
  })

  it('a chart drawn with the transit overlay keeps every natal and transit token inside its band', () => {
    for (const style of STYLES) {
      const sc = scene({ style, s: 400, transit: tr })
      expect(sc.audit.expected).toHaveLength(19)
      expect(verifyScene(sc.audit), style).toEqual([])
    }
  })

  it('a crowded mixed cell takes the crowded rung before any token folds; past it the transit group folds first, and no token is dropped silently', () => {
    // CHART1 East at s = 324: Leo holds Su Ma Me Ve and two transits in a 108 px triangle. The class's own ladder cannot
    // stack them (it folded the transits into "+2" before issue U2-q2-7); the crowded rung holds all six at the class's type
    const fits = scene({ style: 'east', s: 324, transit: tr, tw: interAny })
    expect(fits.audit.chips).toBe(0)
    expect(drawsWhole(fits.audit)).toBe(true)
    expect(verifyScene(fits.audit)).toEqual([])
    expect(fits.separators.length).toBe(fits.audit.regions.filter((g) => g.sep).length)
    // at s = 216 (S) even the crowded rungs (11 px at the box's pitch, then the 10 px floor) cannot hold the six in a
    // 72 px triangle: the transit group folds first, and a natal graha only once every transit of the cell is folded.
    // Updated (SCOPE I4): the floor is 10 px at every DPR, no longer 9 at DPR 2, so the triangle holds three natal
    // grahas, not four; it draws Ve Su Ma and folds Me with the two transits (one pack of both bands hides three where
    // the stack, natal "+2" over transit "+2", would hide four: packCell keeps the fewest hidden)
    for (const dpr of [1, 2]) {
      const sc = scene({ style: 'east', s: 216, dpr, transit: tr, tw: interAny })
      const chips = sc.tokens.filter((t) => t.chip)
      // Leo's transits are t:Ju and t:Ma: both fold before the natal Me
      expect(chips.flatMap((t) => t.chip!.hidden), `dpr ${dpr}`).toEqual(['Me', 't:Ju', 't:Ma'])
      expect(sc.tokens.filter((t) => !t.chip && t.sign === chips[0]!.sign).map((t) => t.id), `dpr ${dpr}`).toEqual(['Ve', 'Su', 'Ma'])
    }
    // and from s = 260 (DPR 1 and 2) the cell holds all six again, as it did from 250 at the 9 px floor
    for (const dpr of [1, 2]) expect(scene({ style: 'east', s: 260, dpr, transit: tr, tw: interAny }).audit.chips, `dpr ${dpr}`).toBe(0)
    const sc = scene({ style: 'east', s: 216, transit: tr, tw: interAny })
    const chips = sc.tokens.filter((t) => t.chip)
    const drawn = new Set([...sc.tokens.filter((t) => !t.chip).map((t) => t.id), ...chips.flatMap((t) => t.chip!.hidden)])
    expect([...drawn].sort()).toEqual([...sc.audit.expected].sort())
    expect(verifyScene(sc.audit).filter((p) => !/overflow chip used/.test(p))).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------
describe('the Transit view’s D1 at s = 400 (issue U2-q2-7): every natal and transit graha drawn on ordinary dates', () => {
  const CHN = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }
  const e2e = computeChart({ name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHN, timeMode: 'zone' }, mergeCalcSettings({}))
  const at = (y: number, m: number, d: number): ChartResult => computeChart({ name: 'now', dateTime: { year: y, month: m, day: d, hour: 12, minute: 0, second: 0 }, place: CHN, timeMode: 'zone' }, mergeCalcSettings({}))
  const whole = (chart: ChartResult, now: ChartResult, style: SceneOptions['style'], dpr: number, signLabels: boolean): string[] => {
    const set = chartTokenSet(chart, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, now)!
    const sc = scene({ style, s: 400, dpr, cap: 'none', tw: interAny, set, chart, signLabels })
    const out = verifyScene(sc.audit)
    // the class's own type throughout: no "+n" chip, nothing drawn without room, no chart set at the 9 px floor
    if (!drawsWhole(sc.audit)) out.push(`not whole (chips ${sc.audit.chips}, unfit ${sc.audit.unfit}, crowdAb ${sc.audit.crowdAb ?? '-'})`)
    // one separator per house that holds both groups: the stack is kept, not packed as one group
    const mixed = new Set(set.transit.map((t) => t.sign).filter((g) => set.tokens.some((n) => n.sign === g)))
    if (sc.separators.length !== mixed.size) out.push(`${sc.separators.length} separators for ${mixed.size} mixed houses`)
    return out
  }

  it('the QA’s cases: a natal stellium of four in Leo with two to four transits there, every style, DPR 1 and 2, sign labels off and on', () => {
    // e2e: natal Leo Ra MaR JuR SaR; 2025-09-03 tSu tMeC tKe join it (East folded tSu tKe), 2026-12-02 tMo tMa tJu tKe
    // (East and South folded tMa tMo), 2027-08-18 tSu tMeC tJuC tVeC (East folded three); CHART1 2027-08-18 (East folded tJu)
    const cases: [string, ChartResult, ChartResult][] = [
      ['e2e 2025-09-03', e2e, at(2025, 9, 3)],
      ['e2e 2026-12-02', e2e, at(2026, 12, 2)],
      ['e2e 2027-08-18', e2e, at(2027, 8, 18)],
      ['c1 2027-08-18', c1, at(2027, 8, 18)],
    ]
    const bad: string[] = []
    for (const [name, chart, now] of cases) for (const style of STYLES) for (const dpr of [1, 2]) for (const lab of [false, true]) bad.push(...whole(chart, now, style, dpr, lab).map((p) => `${name} ${style} dpr${dpr}${lab ? ' labels' : ''}: ${p}`))
    expect(bad).toEqual([])
  })

  it('CHART1 and the e2e chart under every fourth day of 2026: no chip, no smaller type, verify() clean (DPR 1 and 2)', () => {
    // a scratch sweep of twelve natal charts × every day of 2026 × three styles × DPR 1 and 2 × sign labels off and on
    // (52,992 scenes) found none at s = 400 (U2.md §6); this pins a quarter of the year for the two named charts
    const bad: string[] = []
    let n = 0
    for (let k = 0; k < 365; k += 4) {
      const day = new Date(Date.UTC(2026, 0, 1) + k * 86400000)
      const now = at(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate())
      for (const [name, chart] of [['c1', c1], ['e2e', e2e]] as const) {
        for (const style of STYLES) {
          for (const dpr of [1, 2]) {
            n++
            bad.push(...whole(chart, now, style, dpr, false).map((p) => `${name} ${day.toISOString().slice(0, 10)} ${style} dpr${dpr}: ${p}`))
          }
        }
      }
    }
    expect(n).toBe(1104)
    expect(bad).toEqual([])
  }, 120000)
})

// ---------------------------------------------------------------------------------------------------
describe('marker lead, frame clip, sign labels, knock-out mask, chips (U2 fix round 1)', () => {
  const lead = (t: Scene['tokens'][number]): number => Math.round((t.mk!.x - (t.abbr.x + t.abbr.w)) * 100) / 100

  it('CHART1 D1 North, s = 324, house 2 packs [Ve Su] [Ma] [Me] at gap 6 with degrees (the reference’s two rows before the 10 px floor)', () => {
    // the marker's trailing MK_LS (0.6 px a marked token) is no ink: counting it pushed [Ma Me] to 85.69 px in an 85.1 px
    // chord and the house into three rows
    const log: PackLogEntry[] = []
    const sc = scene({ s: 324, log })
    const e = houseOfLog(log, 'Ve Su Ma Me')!
    // updated (SCOPE I4): M's superscript markers are set at the 10 px floor at every DPR (8.2 px in the table, 9 at DPR
    // 2 before), and Ma's `R` run widens [Ma Me] past the chord again; the ladder keeps the class's 6 px gap and degrees
    // on a third row before it tightens the gap (DESIGN §4.4: agaps × gaps × details, fewest rows at each)
    expect(e.rows.map((r) => r.ids)).toEqual(['Ve Su', 'Ma', 'Me'])
    // the pitch is 16, not M's 15: a 10 px superscript (`supTop`) needs 1 px more under the row above it (`supExtra`)
    expect({ gap: e.gap, detail: e.detail, pitch: e.pitch }).toEqual({ gap: 6, detail: 'deg', pitch: 16 })
    expect(verifyScene(sc.audit)).toEqual([])
  })

  it('a baseline marker run (XS, S) is its token’s suffix: no lead, then MK_GAP or more to the next token; superscripts (M up) lead 1', () => {
    // Inter 600's sidebearings part `u` / `a` from a 9 px `R` by 1.4 px of ink at most (0.74 + 0.66), `e` from `C` by 0.9;
    // the run's own `R` / `C` and the next glyph add 0.2 px or more to MK_GAP: inter-token ink ≥ 3 × intra (issue U2-qa1-5)
    expect(MK_GAP + 0.2).toBeGreaterThanOrEqual(3 * 1.4)
    for (const style of STYLES) {
      for (const [s, want] of [
        [202, MK_LEAD_BASE],
        [266, MK_LEAD_BASE],
        [300, MK_LEAD_BASE],
        [324, MK_LEAD_SUP],
        [500, MK_LEAD_SUP],
      ] as const) {
        for (const varga of ['D1', 'D9', 'D7'] as VargaKey[]) {
          const sc = scene({ style, s, varga, cap: 'none' })
          const marked = sc.tokens.filter((t) => t.mk)
          for (const t of marked) expect(lead(t), `${style} s=${s} ${varga} ${t.id}`).toBe(want)
          if (want !== MK_LEAD_BASE) continue
          for (const t of marked) {
            const next = sc.tokens.filter((n) => n.sign === t.sign && n.base === t.base && n.box.x0 > t.box.x0).sort((p, q) => p.box.x0 - q.box.x0)[0]
            if (!next) continue
            const runEnd = t.mk!.x + t.mk!.w - t.mk!.ls
            expect(next.box.x0 - runEnd, `${style} s=${s} ${varga} ${t.id} → ${next.id}`).toBeGreaterThanOrEqual(MK_GAP - 1e-9)
          }
        }
      }
    }
  })

  it('fills, hatches and rings are cut to the frame: every cell’s visible part lies inside the frame’s centre line', () => {
    for (const style of STYLES) {
      for (const dpr of [1, 2]) {
        const sc = scene({ style, s: 324, dpr })
        const { x, y, w, h } = sc.clip
        // square: as high as wide (a double tile's rectangle is pinned below, issue U2-q2-3)
        expect(h).toBe(w)
        expect(sc.frame).toEqual({ x, y, w, h })
        // the frame and the cell lines are one geometry: its centre lines on pad and pad + s (to the device grid), the
        // lines' own extremes, never a pixel inside them (issue U2-qa2-3)
        expect([x, x + w]).toEqual([snapStroke(1, 1, dpr), snapStroke(1 + 324, 1, dpr)])
        for (const c of sc.cells) {
          const pts = c.vis.split(' ').map((q) => q.split(',').map(Number) as [number, number])
          for (const [px, py] of pts) expect(px >= x - 1e-9 && px <= x + w + 1e-9 && py >= y - 1e-9 && py <= y + h + 1e-9, `${style} sign ${c.sign} ${c.vis}`).toBe(true)
        }
      }
    }
    // `east.frame` off: no frame, the square itself is the clip
    const bare = scene({ style: 'east', s: 324, frame: false })
    expect(bare.frame).toBeNull()
    expect(bare.clip).toEqual({ x: 1, y: 1, w: 324, h: 324 })
    // the East lagna edge is the lagna cell cut to the frame (here the lagna cell touches no right or bottom edge)
    expect(scene({ style: 'east' }).lagnaEdge).toBe(scene({ style: 'east' }).cells.find((c) => c.sign === c1.lagna.sign + 1)!.vis)
  })

  it('`fixedSign.showSignLabels` off: South and East draw the bhāva numbers alone; verify() stays clean', () => {
    for (const style of ['south', 'east'] as const) {
      for (const s of [202, 266, 324]) {
        const on = scene({ style, s, signLabels: true })
        const off = scene({ style, s, signLabels: false })
        const abbr = (sc: Scene): number => sc.furniture.filter((f) => f.cls.includes('sabbr')).length
        expect(abbr(off), `${style} s=${s}`).toBe(0)
        expect(off.furniture.filter((f) => f.cls.includes('bnum') || f.tail?.cls === 'bnum').length, `${style} s=${s}`).toBe(12)
        if (s > 202 || style === 'east') expect(abbr(on), `${style} s=${s}`).toBe(style === 'east' && s === 202 ? 4 : 12)
        expect(verifyScene(off.audit), `${style} s=${s}`).toEqual(verifyScene(on.audit))
      }
    }
  })

  // issues U2-w2r-2, -10: the stroked glyph copies left the hatch running between the letters of `Ke Mo Me` and in their
  // counters (w1r/U6-cq3-crops/cq3-159-aq.png) and cut the band C dots in a ragged outline round each number. A window
  // round each row of tokens takes the hatch out behind the whole row on a straight edge.
  it('the knock-out is a mask of clean windows: each row of tokens (ink, chips, pill) and each numeral and piece of furniture lies KO_PAD inside one rect on the device grid; no text carries a ko class', () => {
    const base = tokenSet({})
    const set = { ...base, tokens: base.tokens.map((t) => (t.id === 'Su' ? { ...t, arrow: 'up' as const } : t)) }
    for (const style of STYLES) {
      for (const [s, dpr] of [[400, 2], [400, 1], [324, 2], [202, 2]] as const) {
        const tag = `${style} s=${s} dpr=${dpr}`
        const sc = scene({ style, set, s, dpr, focus: { kind: 'graha', code: 'Mo' } })
        const rects = sc.ko.flatMap((k) => (k.k === 'rect' ? [k] : []))
        expect(sc.ko.length - rects.length, tag).toBe(sc.ring ? 1 : 0)
        const holds = (k: (typeof rects)[number], b: Box): boolean =>
          k.x <= b.x0 - KO_PAD + 1e-9 && k.y <= b.y0 - KO_PAD + 1e-9 && k.x + k.w >= b.x1 + KO_PAD - 1e-9 && k.y + k.h >= b.y1 + KO_PAD - 1e-9
        for (const k of rects) for (const v of [k.x, k.y, k.x + k.w, k.y + k.h]) expect(Math.abs(v * dpr - Math.round(v * dpr)), `${tag} window edge ${v}`).toBeLessThan(1e-6)
        // one window per row: every token of a row, its chip and the focused graha's pill (to its stroke's outer edge)
        const rows = new Map<string, Box[]>()
        for (const t of sc.tokens) {
          const p = t.pill
          const b = p ? [t.ink, { x0: p.x - PILL_HALF, y0: p.y - PILL_HALF, x1: p.x + p.w + PILL_HALF, y1: p.y + p.h + PILL_HALF }] : [t.ink]
          rows.set(`${t.sign}|${t.base}`, [...(rows.get(`${t.sign}|${t.base}`) ?? []), ...b])
        }
        expect(sc.tokens.some((t) => t.pill), tag).toBe(true)
        for (const [key, bs] of rows) expect(rects.some((k) => bs.every((b) => holds(k, b))), `${tag} row ${key}`).toBe(true)
        for (const n of [...sc.numerals, ...sc.furniture]) expect(rects.some((k) => holds(k, textInkBox(n, 400, interTW, fallbackInk))), `${tag} ${n.cls} ${n.text}`).toBe(true)
        if (sc.ring) expect(sc.ko).toContainEqual({ k: 'disc', cx: sc.ring.cx, cy: sc.ring.cy, r: sc.ring.r + 0.5 + KO_PAD })
        // no dash of hatch between two windows of a cell (the upper runs down to the lower)
        for (const a of rects) {
          for (const b of rects) {
            const gap = b.y - (a.y + a.h)
            if (gap > 1e-9 && Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && sc.cells.some((c) => inConvex(c.poly, a.x + a.w / 2, a.y + a.h / 2, 0) && inConvex(c.poly, b.x + b.w / 2, b.y + b.h / 2, 0))) {
              expect(gap, `${tag} windows ${a.y}…${a.y + a.h} and ${b.y}…`).toBeGreaterThanOrEqual(KO_JOIN)
            }
          }
        }
        expect(sc.koDots, tag).toEqual([])
        for (const t of [...sc.numerals, ...sc.furniture, ...sc.centre, ...sc.av]) expect(t.cls.split(' ')).not.toContain('ko')
      }
    }
  })

  it('joinWindows runs a window down to the nearest one under it closer than KO_JOIN that overlaps it across, and leaves the rest', () => {
    const a = { x0: 10, y0: 10, x1: 40, y1: 20 }
    expect(joinWindows([{ x0: 12, y0: 23, x1: 30, y1: 33 }, a])).toEqual([{ ...a, y1: 23 }, { x0: 12, y0: 23, x1: 30, y1: 33 }])
    expect(joinWindows([a, { x0: 12, y0: 20 + KO_JOIN, x1: 30, y1: 33 }])[0]).toEqual(a)
    expect(joinWindows([a, { x0: 41, y0: 22, x1: 50, y1: 33 }])[0]).toEqual(a)
    expect(joinWindows([a, { x0: 12, y0: 24, x1: 30, y1: 33 }, { x0: 12, y0: 22, x1: 30, y1: 23 }])[0]).toEqual({ ...a, y1: 22 })
  })

  it('a chip carries its cell’s sign, counts in the chart’s numerals, and never folds As, the focused graha or the lagna lord', () => {
    const DEVA = '०१२३४५६७८९'
    const deva = (n: number): string => String(n).replace(/\d/g, (d) => DEVA[Number(d)] as string)
    // Inter's advances, and the 0.6·f rule for the Devanagari chip counts the table does not hold
    const devaTW: TextWidth = (text, size, weight, ls) => (/[०-९]/.test(text) ? testTextWidth(text, size, weight, ls) : interAny(text, size, weight, ls))
    let chips = 0
    for (const style of ['south', 'east'] as const) {
      for (const varga of SHODASA) {
        for (const focus of [null, { kind: 'graha', code: 'Ma' }] as FocusObject[]) {
          const set = tokenSet({ varga })
          const sc = scene({ style, varga, s: 202, focus, numeral: deva, tw: devaTW })
          for (const t of sc.tokens.filter((q) => q.chip)) {
            chips++
            expect(t.abbr.text).toMatch(/^\+[०-९]+$/)
            const cell = sc.cells.find((c) => c.sign === t.sign)!
            // where even the protected tokens do not pack (a focused pill in a 50 px South square: the app's tiles draw
            // no pill), they are drawn on the anchor anyway and verify() names them; elsewhere the chip sits in its cell
            // the tokens drawn without room are counted too, and a chart with a chip or one of them is not whole
            expect(sc.audit.unfit > 0, `${style} ${varga}`).toBe(sc.audit.notes.some((p) => /drawn without room/.test(p)))
            expect(drawsWhole(sc.audit), `${style} ${varga}`).toBe(false)
            if (sc.audit.notes.length) expect(verifyScene(sc.audit).some((p) => /drawn without room/.test(p)), `${style} ${varga}`).toBe(true)
            else expect(inConvex(cell.poly, (t.box.x0 + t.box.x1) / 2, (t.box.y0 + t.box.y1) / 2, 0), `${style} ${varga} chip in sign ${t.sign}`).toBe(true)
            const hidden = new Set(t.chip!.hidden)
            expect(hidden.has('As'), `${style} ${varga}`).toBe(false)
            expect(hidden.has(set.lagnaLord), `${style} ${varga} lagna lord`).toBe(false)
            if (focus?.kind === 'graha') expect(hidden.has(focus.code), `${style} ${varga} focused`).toBe(false)
          }
        }
      }
    }
    expect(chips).toBeGreaterThan(0)
    expect([drawsWhole({ chips: 0, unfit: 0 }), drawsWhole({ chips: 1, unfit: 0 }), drawsWhole({ chips: 0, unfit: 1 })]).toEqual([true, false, false])
  })
})

// ---------------------------------------------------------------------------------------------------
describe('the aṣṭakavarga chart form (display §8.4 c: "a Rasi Kundali with 12 Bhavas, including Lagna")', () => {
  const sav = c1.ashtakavarga.sav
  const SIGNS = Array.from({ length: 12 }, (_, i) => i + 1)

  it('one number per sign over the whole chart style: the numerals and the lagna mark stay, no graha and no ring', () => {
    expect(sav.reduce((a, b) => a + b, 0)).toBe(337)
    for (const style of STYLES) {
      for (const s of [266, 324, 340, 400]) {
        for (const bands of [false, true]) {
          const tag = `${style} s=${s} bands ${bands}`
          const sc = scene({ style, s, numbers: sav, bands })
          expect(sc.tokens, tag).toEqual([])
          expect(sc.ring, tag).toBeNull()
          expect(sc.av.map((t) => t.sign), tag).toEqual(expect.arrayContaining(SIGNS))
          expect(sc.av, tag).toHaveLength(12)
          for (const t of sc.av) expect(t.text, tag).toBe(String(sav[(t.sign as number) - 1]))
          if (style === 'north') {
            expect(sc.numerals.map((t) => t.sign).sort((a, b) => (a as number) - (b as number)), tag).toEqual(SIGNS)
            expect(sc.lagnaLines, tag).toHaveLength(2)
          }
          if (style === 'south') expect(sc.lagnaLines, tag).toHaveLength(2)
          if (style === 'east') expect(sc.lagnaEdge, tag).not.toBeNull()
          // every number inside its cell, clear of the numerals and the furniture (the audit boxes them like tokens)
          expect(sc.audit.regions.flatMap((r) => r.boxes.map((b) => b.id)), tag).toHaveLength(12)
          expect(verifyScene(sc.audit), tag).toEqual([])
        }
      }
    }
  })

  it('every number clears the furniture at every edge 202 … 600 in every style, DPR 1 and 2 (SCOPE I4 floor round)', () => {
    // SCOPE I4's 10 px floor widened East's S corner furniture (9 to 10 px at DPR 2) and a number fixed on the anchor
    // touched it in four triangles at s = 266; a number moves off the anchor to the nearest place that clears
    const bad: string[] = []
    for (const style of STYLES) {
      for (const dpr of [1, 2]) {
        for (let s = 202; s <= 600; s += 7) {
          for (const bands of [false, true]) bad.push(...verifyScene(scene({ style, s, dpr, numbers: sav, bands, tw: testTextWidth }).audit).map((p) => `${style} dpr=${dpr} ${p}`))
        }
      }
    }
    expect(bad).toEqual([])
  })

  // issue U2-w2r-2: the band C dots were cut in a ragged outline round each number (a stroked copy of the glyphs).
  // A clean window takes them out: on the dot grid, so every dot is whole or gone, never cut.
  it('text over a band B hatch or band C dots is cut out by clean windows, never stroked: KO_PAD round the ink, and for the dots on the dot grid, so no dot is cut', () => {
    for (const style of STYLES) {
      for (const [s, dpr] of [[340, 2], [340, 1], [270, 2]] as const) {
        const tag = `${style} s=${s} dpr=${dpr}`
        const sc = scene({ style, s, dpr, numbers: sav, bands: true })
        const band = new Map(sc.cells.map((c) => [c.sign, c.band]))
        expect(new Set(band.values()), tag).toEqual(new Set(['A', 'B', 'C']))
        const rects = sc.ko.flatMap((k) => (k.k === 'rect' ? [k] : []))
        expect(rects.length, tag).toBe(sc.ko.length)
        const pad = (b: Box, p: number): Box => ({ x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p })
        const holds = (k: (typeof rects)[number], b: Box): boolean => k.x <= b.x0 + 1e-9 && k.y <= b.y0 + 1e-9 && k.x + k.w >= b.x1 - 1e-9 && k.y + k.h >= b.y1 - 1e-9
        const texts = [...sc.av, ...sc.numerals, ...sc.furniture].map((t) => ({ t, ink: textInkBox(t, t.cls === 'av-num' ? 600 : 400, interTW, fallbackInk) }))
        expect(sc.av.length, tag).toBe(12)
        for (const { t, ink } of texts) {
          expect(rects.some((k) => holds(k, pad(ink, KO_PAD))), `${tag} ${t.cls} "${t.text}"`).toBe(true)
          expect(t.cls.split(' ')).not.toContain('ko')
        }
        // the dots' windows: on the dot grid, one per window of a band C cell
        const dots = sc.koDots.flatMap((k) => (k.k === 'rect' ? [k] : []))
        expect(dots.length, tag).toBe(sc.koDots.length)
        expect(dots.length, tag).toBeGreaterThan(0)
        for (const k of dots) for (const v of [k.x, k.y, k.x + k.w, k.y + k.h]) expect(v % DOT_PITCH, `${tag} dot window edge ${v}`).toBe(0)
        // every dot in a band C cell is whole or gone: none crosses one of its cell's windows' edges (a cell's dots take
        // only its own windows, a mask per cell), and none is left within KO_PAD of the cell's number, numeral or furniture
        for (const c of sc.cells.filter((q) => q.band === 'C')) {
          const xs = c.poly.map((p) => p[0])
          const ys = c.poly.map((p) => p[1])
          const mine = dots.filter((k) => k.sign === c.sign)
          for (let x = Math.floor(Math.min(...xs) / DOT_PITCH) * DOT_PITCH + DOT_PITCH / 2; x < Math.max(...xs); x += DOT_PITCH) {
            for (let y = Math.floor(Math.min(...ys) / DOT_PITCH) * DOT_PITCH + DOT_PITCH / 2; y < Math.max(...ys); y += DOT_PITCH) {
              if (!inConvex(c.poly, x, y, 0)) continue
              const disc = { x0: x - DOT_R, y0: y - DOT_R, x1: x + DOT_R, y1: y + DOT_R }
              const cut = mine.some((k) => k.x < disc.x1 && disc.x0 < k.x + k.w && k.y < disc.y1 && disc.y0 < k.y + k.h && !holds(k, disc))
              expect(cut, `${tag} sign ${c.sign} dot (${x}, ${y}) cut by a window edge`).toBe(false)
              const gone = mine.some((k) => holds(k, disc))
              for (const { t, ink } of texts.filter((q) => pointInPolygon([q.t.x, q.t.y - 2], c.poly))) {
                const near = pad(ink, KO_PAD)
                if (near.x0 < disc.x1 && disc.x0 < near.x1 && near.y0 < disc.y1 && disc.y0 < near.y1) expect(gone, `${tag} sign ${c.sign} dot (${x}, ${y}) within KO_PAD of "${t.text}"`).toBe(true)
              }
            }
          }
        }
      }
    }
    // dotWindow (updated, issue U2-q1-7: it took a KO_PAD window and snapped each side outward on its own, so `22` kept
    // 2 px of ground on one side and 7 on the other): from the ink, the edges on the grid midway between dots, each the
    // nearest that leaves DOT_CLEAR of ground to the dots beyond it (dots centred at 6k + 3, radius 1)
    expect(dotWindow({ x0: 10, y0: 10, x1: 20, y1: 16 })).toEqual({ x0: 6, y0: 6, x1: 24, y1: 18 })
    expect(dotWindow({ x0: 3.5, y0: 4.5, x1: 8.5, y1: 8.5 })).toEqual({ x0: 0, y0: 0, x1: 12, y1: 12 })
  })

  it('a text over band C dots sits centred in its clearing: DOT_CLEAR or more of ground to every dot left standing, the two sides of an axis within one pitch (issue U2-q1-7)', () => {
    let texts = 0
    for (const style of STYLES) {
      for (const [s, dpr] of [[340, 2], [340, 1], [270, 2], [324, 2]] as const) {
        // the SAV of CHART1, and the same numbers turned round the signs, so every cell takes band C in some chart
        for (const turn of [0, 4, 8]) {
          const nums = sav.map((_, i) => sav[(i + turn) % 12] as number)
          const tag = `${style} s=${s} dpr=${dpr} turn ${turn}`
          const sc = scene({ style, s, dpr, numbers: nums, bands: true })
          const holds = (k: { x: number; y: number; w: number; h: number }, b: Box): boolean => k.x <= b.x0 + 1e-9 && k.y <= b.y0 + 1e-9 && k.x + k.w >= b.x1 - 1e-9 && k.y + k.h >= b.y1 - 1e-9
          // every window belongs to a band C cell, and a cell's dots take only its own windows (ChartView: a mask per
          // cell), so a clearing that reaches past a line never takes a neighbour's dots (it would at turn 8, North 340)
          const cSigns = new Set(sc.cells.filter((q) => q.band === 'C').map((q) => q.sign))
          expect(sc.koDots.every((k) => cSigns.has(k.sign)), tag).toBe(true)
          for (const c of sc.cells.filter((q) => q.band === 'C')) {
            // the dots this cell draws, and those that stand (in none of its windows)
            const dots = sc.koDots.flatMap((k) => (k.k === 'rect' && k.sign === c.sign ? [k] : []))
            const xs = c.poly.map((p) => p[0])
            const ys = c.poly.map((p) => p[1])
            const standing: Box[] = []
            const own = [...sc.av, ...sc.numerals, ...sc.furniture].filter((q) => pointInPolygon([q.x, q.y - 2], c.poly))
            for (let x = Math.floor(Math.min(...xs) / DOT_PITCH) * DOT_PITCH + DOT_PITCH / 2; x < Math.max(...xs); x += DOT_PITCH) {
              for (let y = Math.floor(Math.min(...ys) / DOT_PITCH) * DOT_PITCH + DOT_PITCH / 2; y < Math.max(...ys); y += DOT_PITCH) {
                if (!inConvex(c.poly, x, y, DOT_R)) continue
                const disc = { x0: x - DOT_R, y0: y - DOT_R, x1: x + DOT_R, y1: y + DOT_R }
                if (!dots.some((k) => holds(k, disc))) standing.push(disc)
              }
            }
            for (const t of own) {
              const ink = textInkBox(t, t.cls === 'av-num' ? 600 : 400, interTW, fallbackInk)
              const across = standing.filter((d) => d.y1 > ink.y0 && d.y0 < ink.y1)
              const down = standing.filter((d) => d.x1 > ink.x0 && d.x0 < ink.x1)
              const L = Math.min(...across.filter((d) => d.x1 <= ink.x0).map((d) => ink.x0 - d.x1))
              const R = Math.min(...across.filter((d) => d.x0 >= ink.x1).map((d) => d.x0 - ink.x1))
              const T = Math.min(...down.filter((d) => d.y1 <= ink.y0).map((d) => ink.y0 - d.y1))
              const B = Math.min(...down.filter((d) => d.y0 >= ink.y1).map((d) => d.y0 - ink.y1))
              const ttag = `${tag} sign ${c.sign} "${t.text}" ground ${[L, R, T, B].map((v) => r2(v)).join(' / ')}`
              // no standing dot over the ink itself, and the least ground on every side
              expect(standing.some((d) => d.x1 > ink.x0 && d.x0 < ink.x1 && d.y1 > ink.y0 && d.y0 < ink.y1), ttag).toBe(false)
              for (const g of [L, R, T, B]) expect(g, ttag).toBeGreaterThanOrEqual(DOT_CLEAR - 1e-9)
              // centred within the grid: where dots stand on both sides of an axis, their grounds differ by under a pitch
              if (t.cls === 'av-num') {
                texts++
                if (Number.isFinite(L) && Number.isFinite(R)) expect(Math.abs(L - R), ttag).toBeLessThan(DOT_PITCH)
                if (Number.isFinite(T) && Number.isFinite(B)) expect(Math.abs(T - B), ttag).toBeLessThan(DOT_PITCH)
              }
            }
          }
        }
      }
    }
    expect(texts).toBeGreaterThan(50)
  })

  it('numbers that are not twelve finite values draw nothing and verify() says so (never a 0 in their place)', () => {
    for (const bad of [sav.slice(0, 11), [...sav.slice(0, 11), Number.NaN], [] as number[]]) {
      const sc = scene({ style: 'south', s: 340, numbers: bad, bands: true })
      expect(sc.av).toEqual([])
      expect(sc.cells.every((c) => c.band === null)).toBe(true)
      expect(verifyScene(sc.audit)).toEqual([`SAV south s=340: aṣṭakavarga numbers not computed (${bad.length} values)`.replace('SAV', 'D1')])
    }
  })

  // Converge request U6 → U2 (W14): on an unknown-time chart the form marked only its note, standing in for its numbers;
  // the engine now lists each value by its own key (`ashtakavarga.sav.<s>`, `ashtakavarga.bav.<P>.<s>`), so the form
  // dots the figure of each sign whose value the birth time moves, and only those.
  describe('unknown birth time: a number the engine leaves open carries the shared varies mark (W14, ChartView `numbersVaries`)', () => {
    // three open signs (index 0, 4, 9) and nine fixed: per sign, never the card as a whole
    const OPEN = [0, 4, 9]
    const flags = Array.from({ length: 12 }, (_, i) => OPEN.includes(i))

    it('the open numbers alone are grey (`av-num vy`) over a dotted rule of whole dashes, centred under the ink, VU_Y under the baseline, clear of the glyph', () => {
      for (const style of STYLES) {
        for (const [s, dpr] of [[340, 2], [340, 1], [266, 2], [324, 2]] as const) {
          for (const bands of [false, true]) {
            const tag = `${style} s=${s} dpr=${dpr} bands ${bands}`
            const sc = scene({ style, s, dpr, numbers: sav, bands, numbersVaries: flags })
            expect(sc.av, tag).toHaveLength(12)
            for (const t of sc.av) {
              const open = OPEN.includes((t.sign as number) - 1)
              expect(t.cls, `${tag} sign ${t.sign}`).toBe(open ? 'av-num vy' : 'av-num')
              expect(t.vu !== null, `${tag} sign ${t.sign}`).toBe(open)
              if (!t.vu) continue
              // the scene's ink here is `fallbackInk` (no sidebearings): the glyph spans the advance
              const ink = fallbackInk(t.text, t.size)
              const glyph = { x0: t.x - (t.w as number) / 2 + ink.lsb, x1: t.x + (t.w as number) / 2 - ink.rsb }
              expect(dashProblems(t.vu, glyph, t.x - (t.w as number) / 2, t.x + (t.w as number) / 2, DOT_RULE, dpr), `${tag} sign ${t.sign}`).toEqual([])
              // a Latin figure sits on the line: the rule at VU_Y, as a token's underline in its foot, on the device grid
              expect(t.vu.y - t.y, `${tag} sign ${t.sign}`).toBe(avRuleDepth(ink, dpr))
              expect(t.vu.y - 0.5 - (t.y + ink.foot), `${tag} sign ${t.sign}: ground between the figure and its rule`).toBeGreaterThanOrEqual(RULE_GLYPH_MIN - 1e-9)
              expect(Math.abs(t.vu.y * dpr - 0.5 * ((dpr % 2) as number) - Math.round(t.vu.y * dpr - 0.5 * ((dpr % 2) as number))), `${tag} sign ${t.sign}: on the device grid`).toBeLessThan(1e-6)
            }
            expect(verifyScene(sc.audit), tag).toEqual([])
          }
        }
      }
      // the depth: VU_Y for a figure on the line; under a hanging figure, RULE_GLYPH_MIN of ground below its ink, snapped
      // down (never up into that ground) to the stroke's device grid
      const at = (foot: number, dpr: number): number => avRuleDepth({ lsb: 0, rsb: 0, top: 10, foot }, dpr)
      expect([at(0, 2), at(0, 1), at(0.2, 2)]).toEqual([VU_Y, VU_Y, VU_Y])
      expect([at(0.9, 2), at(0.9, 1), at(1.2, 2), at(1.2, 1)]).toEqual([2.5, 2.5, 2.5, 2.5])
      expect(at(0.3, 2)).toBe(2)
    })

    it('every open number is placed and audited with its rule: verify() stays clean at every edge 202 … 600, every style, DPR 1 and 2, all twelve open', () => {
      const all = Array.from({ length: 12 }, () => true)
      const bad: string[] = []
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          for (let s = 202; s <= 600; s += 7) {
            for (const bands of [false, true]) {
              const sc = scene({ style, s, dpr, numbers: sav, bands, tw: testTextWidth, numbersVaries: all })
              if (sc.av.some((t) => !t.vu)) bad.push(`${style} dpr=${dpr} s=${s}: a number drawn without its rule`)
              // the audit box holds the rule, and the rule its glyph's ground (verify(): `rule`, `glyph`)
              for (const r of sc.audit.regions) for (const b of r.boxes) if (!b.rule || b.rule.y1 > b.y1 + 1e-9) bad.push(`${style} dpr=${dpr} s=${s} ${b.id}: the box does not hold the rule`)
              bad.push(...verifyScene(sc.audit).map((p) => `${style} dpr=${dpr} ${p}`))
            }
          }
        }
      }
      expect(bad.slice(0, 12), `${bad.length} problems`).toEqual([])
    })

    it('Devanagari numerals: a figure whose ink hangs below the line takes its rule deeper, RULE_GLYPH_MIN under that ink', () => {
      const hang = 0.12
      // a measured ink in which the Devanagari digits hang (the app measures the drawn face, ChartView `canvasInk`)
      const inkOf: InkOf = (text, size) => (/[०-९]/.test(text) ? { ...fallbackInk(text, size), foot: hang * size } : fallbackInk(text, size))
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          const sc = scene({ style, s: 340, dpr, numbers: sav, bands: true, numbersVaries: flags, numeral: (n) => toNumerals(String(n), 'devanagari'), tw: testTextWidth, ink: inkOf })
          for (const t of sc.av.filter((q) => q.vu)) {
            const foot = hang * t.size
            expect(t.vu!.y - 0.5 - (t.y + foot), `${style} dpr=${dpr} ${t.text}`).toBeGreaterThanOrEqual(RULE_GLYPH_MIN - 1e-9)
            expect(t.vu!.y - t.y, `${style} dpr=${dpr} ${t.text}`).toBeGreaterThan(VU_Y)
          }
          const open = sc.av.filter((q) => q.vu).sort((a, b) => (a.sign as number) - (b.sign as number))
          expect(open.map((q) => [(q.sign as number) - 1, q.text])).toEqual(OPEN.map((i) => [i, toNumerals(String(sav[i]), 'devanagari')]))
          expect(verifyScene(sc.audit), `${style} dpr=${dpr}`).toEqual([])
        }
      }
    })

    it('the knock-out windows hold the rule: no hatch line or band C dot runs through it', () => {
      const all = Array.from({ length: 12 }, () => true)
      for (const style of STYLES) {
        for (const [s, dpr] of [[340, 2], [340, 1], [270, 2]] as const) {
          for (const turn of [0, 4, 8]) {
            const nums = sav.map((_, i) => sav[(i + turn) % 12] as number)
            const tag = `${style} s=${s} dpr=${dpr} turn ${turn}`
            const sc = scene({ style, s, dpr, numbers: nums, bands: true, numbersVaries: all })
            const rule = (t: (typeof sc.av)[number]): Box => ({ x0: t.vu!.x1, y0: t.vu!.y - 0.5, x1: t.vu!.x2, y1: t.vu!.y + 0.5 })
            const holds = (k: { x: number; y: number; w: number; h: number }, b: Box): boolean => k.x <= b.x0 + 1e-9 && k.y <= b.y0 + 1e-9 && k.x + k.w >= b.x1 - 1e-9 && k.y + k.h >= b.y1 - 1e-9
            const band = new Map(sc.cells.map((c) => [c.sign, c.band]))
            for (const t of sc.av) {
              const u = rule(t)
              // the hatch (band B, the dṛṣṭi hatch) stops KO_PAD short of the rule
              expect(sc.ko.some((k) => k.k === 'rect' && holds(k, { x0: u.x0 - KO_PAD, y0: u.y0 - KO_PAD, x1: u.x1 + KO_PAD, y1: u.y1 + KO_PAD })), `${tag} sign ${t.sign} hatch window`).toBe(true)
              // the band C dots keep DOT_CLEAR of ground from it
              if (band.get(t.sign as number) === 'C') {
                const own = sc.koDots.filter((k) => k.sign === t.sign && k.k === 'rect') as unknown as { x: number; y: number; w: number; h: number }[]
                expect(own.some((k) => holds(k, { x0: u.x0 - (DOT_CLEAR - DOT_PITCH / 2 + DOT_R), y0: u.y0 - (DOT_CLEAR - DOT_PITCH / 2 + DOT_R), x1: u.x1 + (DOT_CLEAR - DOT_PITCH / 2 + DOT_R), y1: u.y1 + (DOT_CLEAR - DOT_PITCH / 2 + DOT_R) })), `${tag} sign ${t.sign} dot window`).toBe(true)
              }
            }
          }
        }
      }
    })

    it('none open, or no flags: the form is drawn exactly as before (no grey, no rule, the same places)', () => {
      for (const style of STYLES) {
        const plain = scene({ style, s: 340, numbers: sav, bands: true })
        for (const v of [undefined, Array.from({ length: 12 }, () => false)]) {
          const sc = scene({ style, s: 340, numbers: sav, bands: true, ...(v ? { numbersVaries: v } : {}) })
          expect(sc.av).toEqual(plain.av)
          expect(sc.ko).toEqual(plain.ko)
          expect(sc.koDots).toEqual(plain.koDots)
          expect(sc.av.every((t) => t.cls === 'av-num' && t.vu === null)).toBe(true)
        }
      }
    })

    it('chart.css: the open number greys at --text-2, ≥ 4.5:1 (7:1 under Increase Contrast) on every band and wash, where --text-3 is not; its rule is the chart’s dotted rule in the figure’s ink', () => {
      const fill = /fill:\s*var\(--([a-z0-9-]+)\);/.exec(chartCssRule('.chart-svg .av-num.vy'))?.[1]
      const vu = chartCssRule('.chart-svg .av-vu')
      expect(fill).toBe('text-2')
      expect(/stroke:\s*var\(--([a-z0-9-]+)\);/.exec(vu)?.[1]).toBe(fill)
      expect(/stroke-dasharray:\s*([^;]+);/.exec(vu)?.[1]).toBe(`${DOT_RULE.dash} ${DOT_RULE.gap}`)
      expect(vu).toMatch(/stroke-width: 1;/)
      // a number counted from an open lagna (C17): the chart's dotted rule in the number's own ink, --text-2 in the form
      const nv = chartCssRule('.chart-svg .num-vu')
      expect(/stroke:\s*var\(--([a-z0-9-]+)\);/.exec(nv)?.[1]).toBe('chart-num')
      expect(/stroke-dasharray:\s*([^;]+);/.exec(nv)?.[1]).toBe(`${DOT_RULE.dash} ${DOT_RULE.gap}`)
      expect(nv).toMatch(/stroke-width: 1;/)
      expect(/stroke:\s*var\(--([a-z0-9-]+)\);/.exec(chartCssRule('.chart-svg.chart-av .num-vu'))?.[1]).toBe(fill)
      let text3Fails = 0
      for (const scheme of SCHEMES) {
        for (const more of [false, true]) {
          const c = (n: string): string => colorIn(n, scheme, more)
          const ground = c('chart-fill')
          const bandA = opaque(c('ink-2'), ground)
          const bandB = opaque(c('ink-1'), ground)
          const grounds = { ground, focus: opaque(c('accent-wash-2'), ground), bandA, bandB, focusA: opaque(c('accent-wash-2'), bandA), focusB: opaque(c('accent-wash-2'), bandB) }
          for (const [g, bg] of Object.entries(grounds)) {
            expect(contrastRatio(c(fill as string), bg), `${scheme}${more ? ' more' : ''} on ${g}`).toBeGreaterThanOrEqual(more ? 7 : 4.5)
            if (contrastRatio(c('text-3'), bg) < 4.5) text3Fails++
          }
        }
      }
      // why not the tokens' --text-3: it falls under 4.5:1 on band A (and under the focus wash on it)
      expect(text3Fails).toBeGreaterThan(0)
    })

    it('ChartView: the open signs alone are marked in the drawing, named so on their house (title and words), and in “Show as table”', async () => {
      type El = ReturnType<typeof createElement>
      const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El; ChartTable: (p: Record<string, unknown>) => El }
      const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
      // the chart reads the device pixel ratio (ChartView), as the Aṣṭakavarga view's static render does
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      const render = (): string => {
        try {
          const chart = createElement(cv.ChartView, { chart: c1, varga: 'D1', chartId: 'av-test', title: 'SAV', numbers: sav, bands: true, numbersVaries: (s: number) => OPEN.includes(s) })
          return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: D }, children: chart }))
        } finally {
          vi.unstubAllGlobals()
        }
      }
      const html = render()
      const nums = [...html.matchAll(/<text [^>]*class="(av-num[^"]*)"[^>]*data-sign="(\d+)"[^>]*>(\d+)<\/text>/g)].map((m) => ({ cls: m[1], sign: Number(m[2]), v: m[3] }))
      expect(nums).toHaveLength(12)
      for (const n of nums) expect(n.cls, `sign ${n.sign}`).toBe(OPEN.includes(n.sign - 1) ? 'av-num vy' : 'av-num')
      const set = chartTokenSet(c1, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, null)!
      expect([...html.matchAll(/<line class="av-vu"[^>]*data-sign="(\d+)"/g)].map((m) => Number(m[1]) - 1).sort((a, b) => a - b)).toEqual(OPEN)
      // each house: its points, and for an open one the words and the unknown-time title on its hit
      const hits = [...html.matchAll(/<polygon class="cell-hit"[^>]*data-hit="(\d+)"[^>]*aria-label="([^"]*)"[^>]*?(?:\/>|>(.*?)<\/polygon>)/g)].map((m) => ({ sign: Number(m[1]), aria: m[2]!, inner: m[3] ?? '' }))
      expect(hits).toHaveLength(12)
      for (const h of hits) {
        const open = OPEN.includes(h.sign - 1)
        const house = houseOfSign(h.sign, set.lagnaSign)
        // a known lagna: the house number is said plain, in the token chart's words (`houseLabel`, W17)
        expect(set.lagnaVaries).toBe(false)
        expect(h.aria, `sign ${h.sign}`).toBe(`House ${house}, ${signName(h.sign - 1, 'iast')} (${signEnglish(h.sign - 1)}): ${sav[h.sign - 1]} points${open ? VARIES_SR : ''}`)
        expect(houseLabel(set, house), `sign ${h.sign}`).toMatch(new RegExp(`^${h.aria.split(': ')[0]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, lord `))
        expect(h.inner, `sign ${h.sign}`).toBe(open ? `<title>Points. ${VARIES_TITLE}</title>` : '')
      }
      // the house list a screen reader reads: the same words
      const list = /<ol class="visually-hidden"[^>]*>(.*?)<\/ol>/.exec(html)?.[1] ?? ''
      expect([...list.matchAll(/<li>([^<]*)<\/li>/g)].filter((m) => m[1]!.endsWith(VARIES_SR))).toHaveLength(OPEN.length)
      // “Show as table”: the open points marked, titled and said, the rest plain
      for (const numerals of ['latin', 'devanagari'] as const) {
        const table = renderToStaticMarkup(createElement(cv.ChartTable, { set, order: D.labels.order, numbers: sav, numbersVaries: flags, notComputed: false, W: 400, numerals, letters: { R: 'R', C: 'C' }, title: 'SAV' }))
        // a Devanagari figure carries its own lang on the mark itself (W18), a Latin one none
        const marked = [...table.matchAll(/<span class="ct-pts vy"( lang="[^"]*")? title="([^"]*)">([^<]*)<\/span><span class="visually-hidden"> \(varies with birth time\)<\/span>/g)]
        expect(marked.map((m) => m[3]).sort(), numerals).toEqual(OPEN.map((i) => toNumerals(String(sav[i]), numerals)).sort())
        for (const m of marked) {
          expect(m[2], numerals).toBe(`Points. ${VARIES_TITLE}`)
          expect(m[1] ?? '', numerals).toBe(numerals === 'devanagari' ? ' lang="sa-Deva"' : '')
        }
        expect([...table.matchAll(/class="ct-pts/g)], numerals).toHaveLength(OPEN.length)
      }
    })

    // QA w2r reqU2-f2 (W8, W17): with the lagna open, the token chart said `House 11 (varies with birth time), Meṣa
    // (Aries), …` and the form `House 11, Meṣa (Aries): 31 points, varies with birth time` for the same house, and a
    // fixed number's house said nothing open at all. Each fact is said by its own key: the house number by the lagna's,
    // in `houseLabel`'s words, the points by the number's.
    it('ChartView: an open lagna says every house number varies, in the token chart’s words, and a fixed number’s points stay plain', async () => {
      type El = ReturnType<typeof createElement>
      const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El }
      const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
      const ut = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      expect(ut.indeterminate, 'the engine leaves the lagna open on the day').toContain('lagna')
      const utSav = ut.ashtakavarga.sav
      const set = chartTokenSet(ut, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, null)!
      expect(set.lagnaVaries).toBe(true)
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      let html: string
      try {
        // nine numbers fixed (the case the form left unsaid), three open
        const chart = createElement(cv.ChartView, { chart: ut, varga: 'D1', chartId: 'av-ut', title: 'SAV', numbers: utSav, bands: true, numbersVaries: (s: number) => OPEN.includes(s) })
        html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: D }, children: chart }))
      } finally {
        vi.unstubAllGlobals()
      }
      const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const hits = [...html.matchAll(/<polygon class="cell-hit"[^>]*data-hit="(\d+)"[^>]*aria-label="([^"]*)"/g)].map((m) => ({ sign: Number(m[1]), aria: m[2]! }))
      expect(hits).toHaveLength(12)
      const byHouse: string[] = []
      for (const h of hits) {
        const open = OPEN.includes(h.sign - 1)
        const house = houseOfSign(h.sign, set.lagnaSign)
        const tag = `house ${house} sign ${h.sign}`
        expect(h.aria, tag).toBe(`House ${house} (${VARIES}), ${signName(h.sign - 1, 'iast')} (${signEnglish(h.sign - 1)}): ${utSav[h.sign - 1]} points${open ? VARIES_SR : ''}`)
        // one wording with the token chart's house (W17)
        expect(houseLabel(set, house), tag).toMatch(new RegExp(`^${esc(h.aria.split(': ')[0]!)}, lord `))
        // a fixed number: the house is said open once, its points never
        if (!open) expect(h.aria.match(/varies/g), tag).toHaveLength(1)
        byHouse[house - 1] = h.aria
      }
      // the house list a screen reader reads: the same words, house by house
      const list = /<ol class="visually-hidden"[^>]*>(.*?)<\/ol>/.exec(html)?.[1] ?? ''
      expect([...list.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1])).toEqual(byHouse)
      // the form's twelve numbers counted from the open lagna carry the dotted rule too (ruling C17)
      expect([...html.matchAll(/<line class="num-vu"/g)]).toHaveLength(12)
    })

    it('ChartView: an open lagna draws every number with its dotted rule (C17), in each style; the Candra chart of an unknown time names no Lagna and draws no As', async () => {
      type El = ReturnType<typeof createElement>
      const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El }
      const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
      const ut = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      const render = (chart: ChartResult, style: 'north' | 'south' | 'east', reference: 'lagna' | 'moon' = 'lagna'): string => {
        vi.stubGlobal('window', { devicePixelRatio: 2 })
        try {
          const display = { ...D, chartStyle: style }
          const el = createElement(cv.ChartView, { chart, varga: 'D1', chartId: `c17-${style}-${reference}`, title: 'Rāśi', reference })
          return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: el }))
        } finally {
          vi.unstubAllGlobals()
        }
      }
      for (const style of STYLES) {
        expect([...render(ut, style).matchAll(/<line class="num-vu"/g)], style).toHaveLength(12)
        expect([...render(c1, style).matchAll(/<line class="num-vu"/g)], `${style} known`).toHaveLength(0)
      }
      // the Candra chart: no As token, so its name says the Moon's sign alone (it read `…, Lagna Scorpio (varies with
      // birth time)` and spoke `As 2 degrees 44 minutes`); a known time keeps both
      const moonSet = chartTokenSet(ut, 'D1', 'moon', D)!
      expect(moonSet.tokens.some((t) => t.as)).toBe(false)
      const moon = render(ut, 'north', 'moon')
      const name = /<svg [^>]*aria-label="([^"]*)"/.exec(moon)?.[1] ?? ''
      expect(name).toMatch(/house 1 the Moon’s sign \w+( \(varies with birth time\))?$/)
      expect(name).not.toMatch(/Lagna/)
      expect(moon).not.toMatch(/Ascendant/)
      expect(/<svg [^>]*aria-label="([^"]*)"/.exec(render(c1, 'north', 'moon'))?.[1]).toMatch(/, Lagna \w+$/)
    })
  })
})

// ---------------------------------------------------------------------------------------------------
describe('chart.css (PR U2 acceptance 3, 7, 8; DESIGN §2.1 states)', () => {
  const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8')
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '')

  it('no legacy --c-* alias, no font shorthand, no dominant-baseline, no raw colour', () => {
    expect(body).not.toMatch(/var\(--c-/)
    expect(body).not.toMatch(/(^|[\s;{])font:/m)
    expect(body).not.toMatch(/dominant-baseline/)
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
  })

  it('lines are 1 px and non-scaling: ortho crisp, diagonals geometricPrecision', () => {
    expect(body).toMatch(/\.chart-svg \.ln \{[^}]*stroke-width: 1;[^}]*vector-effect: non-scaling-stroke;/)
    expect(body).toMatch(/\.chart-svg \.ortho \{\s*shape-rendering: crispEdges;/)
    expect(body).toMatch(/\.chart-svg \.diag \{\s*shape-rendering: geometricPrecision;/)
    expect(body).toMatch(/\.chart-svg \.frame \{[^}]*stroke-width: 1;[^}]*shape-rendering: crispEdges;[^}]*vector-effect: non-scaling-stroke;/)
  })

  it('hover paints from data-hover-* for every sign and token and the hover hatch for every graha; no text is stroked', () => {
    for (let s = 1; s <= 12; s++) expect(body).toContain(`.chart-svg[data-hover-sign='${s}'] .hvl[data-sign='${s}']`)
    for (const p of ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) expect(body).toContain(`.chart-svg[data-hover-point='${p}'] .lbl[data-kind='natal'][data-point='${p}'] .tk`)
    for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']) expect(body).toContain(`.chart-svg[data-hover-point='${p}'] .hh[data-from~='${p}']`)
    // the knock-out is the hatch layer's mask: no rule strokes a glyph in a ground colour (the white or black outline
    // that showed on the hover, wash and pill grounds)
    expect(body).not.toMatch(/paint-order|\.ko\b|\.oh\b|data-from~='[A-Za-z]+'\] text|sign-num\[data-from/)
    // nothing turns the hover layer off on an aspected or lagna house any more
    expect(body).not.toMatch(/~ \.fill-hover|fill-aspect/)
  })

  const decl = (sel: string, prop: string): string => {
    const m = new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{]*\\{([^}]*)\\}`).exec(body)
    const v = m ? new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+);`).exec(m[1]!) : null
    if (!v) throw new Error(`${sel} has no ${prop}`)
    return v[1]!.trim()
  }
  const tok = (v: string): string => /^var\(--([a-z0-9-]+)\)$/.exec(v)![1]!

  it('each state is its own token and shape: hover the house’s lines in --chart-frame, focus bhāva --accent-wash-2, focused pill --accent-wash on --accent, hatch --hatch', () => {
    // issue U2-cf1: hover was a --bg-hover fill, ΔE 2.90 (light) / 3.48 (dark) from the focus wash, under the 5 the pill
    // keeps; it is a shape, never a fill, so it cannot read as the focus bhāva. Issue U2-cq2: the shape is the house's
    // own lines, HOVER_W (2 px) wide with round joins (an acute corner never spikes past them), no longer an outline
    // inside the cell that crowded the tokens and, in East, read as the lagna's inner edge in another colour
    expect(tok(decl(`.chart-svg[data-hover-sign='12'] .hvl[data-sign='12']`, 'stroke'))).toBe('chart-frame')
    expect(decl('.chart-svg .hvl', 'fill')).toBe('none')
    expect(decl('.chart-svg .hvl', 'stroke')).toBe('none')
    expect(decl('.chart-svg .hvl', 'stroke-width')).toBe(String(HOVER_W))
    expect(decl('.chart-svg .hvl', 'stroke-linejoin')).toBe('round')
    expect(decl('.chart-svg .hvl', 'vector-effect')).toBe('non-scaling-stroke')
    expect(body).not.toMatch(/\.hvl?\[data-sign='\d+'\][^{]*\{[^}]*fill:/)
    // the fills layer's per-cell marker is never drawn
    expect(decl('.chart-svg .hv', 'display')).toBe('none')
    expect(tok(decl('.chart-svg .h-lit', 'fill'))).toBe('accent-wash-2')
    expect(tok(decl('.chart-svg .pill-sel', 'fill'))).toBe('accent-wash')
    expect(tok(decl('.chart-svg .pill-sel', 'stroke'))).toBe('accent')
    expect(tok(decl('.chart-svg .hatch-l', 'stroke'))).toBe('hatch')
    expect(tok(decl('.chart-svg .lagna-edge', 'stroke'))).toBe('lagna')
  })

  it('the hover: the house’s own lines, every vertex on its cell’s vertex and every straight run on the lines’ device grid (issue U2-cq2)', () => {
    const pts = (a: string): Pt[] => a.split(' ').map((q) => q.split(',').map(Number) as unknown as Pt)
    for (const style of STYLES) {
      for (const s of [202, 203, 324, 500]) {
        for (const dpr of [1, 2]) {
          const sc = scene({ style, s, dpr })
          for (const c of sc.cells) {
            const tag = `${style} s=${s} dpr ${dpr} sign ${c.sign}`
            const vis = pts(c.vis)
            const hv = pts(c.hover)
            // the cell's own outline (cut to the frame's square), never an inset copy of it: the same vertices, each moved
            // at most the ½ device px a 1 px line's snap takes, so the 2 px stroke lies over the drawn 1 px line
            expect(hv.length, tag).toBe(vis.length)
            for (let i = 0; i < hv.length; i++) {
              expect(Math.abs(hv[i]![0] - vis[i]![0]), `${tag} x ${i}`).toBeLessThanOrEqual(0.5 / dpr + 1e-9)
              expect(Math.abs(hv[i]![1] - vis[i]![1]), `${tag} y ${i}`).toBeLessThanOrEqual(0.5 / dpr + 1e-9)
            }
            // a horizontal or vertical run sits on the lines' own grid (snapStroke for 1 px): exactly over them
            for (let i = 0; i < hv.length; i++) {
              const a = hv[i]!
              const b = hv[(i + 1) % hv.length]!
              if (a[0] === b[0]) expect(snapStroke(a[0], 1, dpr), `${tag} x ${a[0]}`).toBe(a[0])
              if (a[1] === b[1]) expect(snapStroke(a[1], 1, dpr), `${tag} y ${a[1]}`).toBe(a[1])
            }
          }
        }
      }
    }
  })

  for (const scheme of SCHEMES) {
    for (const more of [false, true]) {
      it(`${scheme}${more ? ', high contrast' : ''}: every chart text token is legible on every house state, hover on focus included`, () => {
        const c = (n: string): string => colorIn(n, scheme, more)
        const ground = c('chart-fill')
        // the hover outline paints no ground: a hovered house is its own ground, a hovered focus bhāva the wash
        const hover = ground
        const focus = opaque(c('accent-wash-2'), ground)
        const both = focus
        const pill = opaque(c('accent-wash'), ground)
        const min = more ? 7 : 4.5
        // tokens text-1, transit / secondary / markers / degrees text-2, dimmed tokens and South sign abbreviations
        // text-3, numerals chart-num, the lagna, the hovered token accent-hi
        for (const t of ['text-1', 'text-2', 'chart-num', 'lagna', 'accent-hi']) {
          for (const [state, bg] of Object.entries({ ground, hover, focus, both })) expect(contrastRatio(c(t), bg), `${t} on ${state}`).toBeGreaterThanOrEqual(min)
        }
        for (const [state, bg] of Object.entries({ ground, hover, focus, both })) expect(contrastRatio(c('text-3'), bg), `text-3 on ${state}`).toBeGreaterThanOrEqual(more ? 7 : 4.5)
        expect(contrastRatio(c('text-1'), pill)).toBeGreaterThanOrEqual(min)
        expect(contrastRatio(c('accent-hi'), pill)).toBeGreaterThanOrEqual(min)
        // the pill is a different state from the house at a glance
        expect(deltaE76(pill, ground)).toBeGreaterThanOrEqual(5)
        // the hover outline is a non-text graphic: 3:1 on the ground and on the focus wash (WCAG 1.4.11)
        for (const [state, bg] of Object.entries({ ground, focus })) expect(contrastRatio(c('chart-frame'), bg), `hover outline on ${state}`).toBeGreaterThanOrEqual(3)
        // the transit separator likewise on the chart ground (issue U2-cf1: --line-strong was 1.5:1)
        expect(contrastRatio(c('chart-line'), ground), 'transit separator').toBeGreaterThanOrEqual(3)
      })
    }
  }
})

// ---------------------------------------------------------------------------------------------------
describe('unknown birth time (unknown-time UT-7): what the engine leaves open is drawn open (issue U2-r2-6)', () => {
  // the e2e unknown-time chart (Vargas step): Chennai, 15 Mar 1980, time unknown
  const ut = computeChart(
    { name: 'ut', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  const utScene = (style: SceneOptions['style'], s: number, varga: VargaKey, letters?: { R: string; C: string }): Scene =>
    scene({ style, s, cap: 'none', tw: testTextWidth, set: chartTokenSet(ut, varga, 'lagna', D)!, letters })

  it('a token whose sign is open: grey, with a dotted underline inside its glyph foot (no row pitch) or, for the lagna lord, its rule dotted', () => {
    for (const style of STYLES) {
      for (const varga of ['D1', 'D9', 'D30'] as VargaKey[]) {
        const sc = utScene(style, 324, varga)
        expect(sc.lagnaVaries).toBe(true)
        const open = sc.tokens.filter((t) => t.varies)
        expect(open.length, `${style} ${varga}`).toBeGreaterThan(0)
        for (const t of sc.tokens) {
          if (t.chip) continue
          if (!t.varies) expect(t.vu, `${style} ${varga} ${t.id}`).toBeNull()
          else if (t.ll) expect(t.ll.varies && t.vu === null, `${style} ${varga} ${t.id}`).toBe(true)
          else {
            // inside the glyph foot: between the baseline and the box's foot, under the abbreviation only
            expect(t.vu!.y - 0.5, `${t.id}`).toBeGreaterThan(t.base)
            expect(t.vu!.y + 0.5, `${t.id}`).toBeLessThanOrEqual(t.box.y1 + 1e-9)
            // whole dashes under the abbreviation's ink, inside its advance (QA U2-q1 item 3; it spanned the advance
            // exactly, and a length off the 2.5 px period ended in a part-dot)
            expect(dashProblems(t.vu!, { x0: t.abbr.x, x1: t.abbr.x + t.abbr.w }, t.abbr.x, t.abbr.x + t.abbr.w, DOT_RULE), `${style} ${varga} ${t.id}`).toEqual([])
            // its knock-out: the row's window holds the underline KO_PAD round its 1 px stroke (issue U2-w2r-10)
            const u = t.vu!
            expect(sc.ko.some((k) => k.k === 'rect' && k.x <= u.x1 - KO_PAD + 1e-9 && k.x + k.w >= u.x2 + KO_PAD - 1e-9 && k.y <= u.y - 0.5 - KO_PAD + 1e-9 && k.y + k.h >= u.y + 0.5 + KO_PAD - 1e-9), `${t.id} knock-out`).toBe(true)
          }
        }
        // the lagna lord's rule is dotted while the lagna is open, whether or not its own sign is
        for (const t of sc.tokens) if (t.ll) expect(t.ll.varies).toBe(true)
      }
    }
  })

  it('the marks cost no room: the same chips and verify() problems as the same chart drawn unmarked, every style, tile to slot', () => {
    const strip = (set: ChartTokenSet): ChartTokenSet => ({ ...set, lagnaVaries: false, tokens: set.tokens.map((t) => ({ ...t, varies: false })) })
    for (const style of STYLES) {
      for (const s of [202, 270, 324]) {
        for (const varga of SHODASA) {
          const set = chartTokenSet(ut, varga, 'lagna', D)!
          const a = verifyScene(scene({ style, s, cap: 'none', tw: testTextWidth, set }).audit)
          const b = verifyScene(scene({ style, s, cap: 'none', tw: testTextWidth, set: strip(set) }).audit)
          expect(a, `${style} ${varga} s=${s}`).toEqual(b)
        }
      }
    }
  })

  it('a number counted from an open lagna carries the varies mark (ruling C17, U2 §5 deviation 8): North’s sign numerals, South’s and East’s bhāva numbers, tile to slot, at DPR 1 and 2', () => {
    // before: no number was marked (deviation 8 then: "house numerals are not greyed for an open lagna"), so the twelve
    // numbers of an unknown-time chart, each the working moment's, read as fact
    const strip = (set: ChartTokenSet): ChartTokenSet => ({ ...set, lagnaVaries: false, tokens: set.tokens.map((t) => ({ ...t, varies: false })) })
    let rose = 0
    for (const style of STYLES) {
      for (const dpr of [1, 2]) {
        for (const s of [202, 270, 324]) {
          for (const varga of SHODASA) {
            const set = chartTokenSet(ut, varga, 'lagna', D)!
            const tag = `${style} dpr=${dpr} s=${s} ${varga}`
            const sc = scene({ style, s, dpr, cap: 'none', tw: testTextWidth, set })
            const plain = scene({ style, s, dpr, cap: 'none', tw: testTextWidth, set: strip(set) })
            expect(sc.lagnaVaries, tag).toBe(true)
            // the numbers counted from the lagna: North's numerals (which sign stands in each house), South's and East's
            // bhāva numbers (East's the tail of `Sg 1` where the sign label leads)
            const isNum = (t: SceneText): boolean => /\bbnum\b/.test(t.cls) || t.tail?.cls === 'bnum'
            const nums = style === 'north' ? sc.numerals : sc.furniture.filter(isNum)
            expect(nums.length, tag).toBe(12)
            for (const t of nums) {
              const at = `${tag} ${t.tail?.text ?? t.text}`
              const u = t.vu
              expect(u, at).toBeTruthy()
              if (!u) continue
              const num = t.tail ? t.tail.text : t.text
              const size = t.tail?.size ?? t.size
              const wNum = testTextWidth(num, size, 400)
              const all = t.tail ? testTextWidth(t.text, t.size, 400) + t.tail.dx + wNum : (t.w ?? wNum)
              const left = t.anchor === 'start' ? t.x : t.anchor === 'middle' ? t.x - all / 2 : t.x - all
              const lo = left + all - wNum
              const g = fallbackInk(num, size)
              // whole dashes under the number's ink, inside its advance, at the shared depth under its baseline
              expect(dashProblems(u, { x0: lo + g.lsb, x1: lo + wNum - g.rsb }, lo, lo + wNum, DOT_RULE, dpr), at).toEqual([])
              expect(u.y - t.y, at).toBe(avRuleDepth(g, dpr))
              // NUM_CLEAR from its cell's lines (the hover's 2 px line keeps 1 px of ground), in its knock-out window
              const cell = sc.cells.find((c) => pointInPolygon([(u.x1 + u.x2) / 2, u.y], c.poly))!
              expect(numClearance(cell.poly, (u.x1 + u.x2) / 2, u.y, (u.x2 - u.x1) / 2, 0.5, 0), at).toBeGreaterThanOrEqual(NUM_CLEAR - 0.01)
              const inWindow = sc.ko.some((k) => (k.k === 'rect' ? k.x <= u.x1 + 1e-9 && k.x + k.w >= u.x2 - 1e-9 && k.y <= u.y - 0.5 + 1e-9 && k.y + k.h >= u.y + 0.5 - 1e-9 : Math.hypot(u.x1 - k.cx, u.y + 0.5 - k.cy) <= k.r && Math.hypot(u.x2 - k.cx, u.y + 0.5 - k.cy) <= k.r))
              expect(inWindow, `${at} knock-out`).toBe(true)
            }
            expect(verifyScene(sc.audit).filter((p) => / rule only /.test(p)), tag).toEqual([])
            // a fixed lagna marks none
            expect([...plain.numerals, ...plain.furniture].filter((t) => t.vu), tag).toEqual([])
            if (style === 'north') continue
            // South and East: no room. The tokens stand where the unmarked chart has them, and a number only rises
            // inside its own furniture box, by NUM_RISE_MAX at most
            expect(sc.tokens.map((t) => [t.id, t.abbr.x, t.base]), tag).toEqual(plain.tokens.map((t) => [t.id, t.abbr.x, t.base]))
            sc.furniture.forEach((t, i) => {
              const p0 = plain.furniture[i]!
              expect(t.x, tag).toBe(p0.x)
              expect(p0.y - t.y, tag).toBeGreaterThanOrEqual(0)
              expect(p0.y - t.y, tag).toBeLessThanOrEqual(NUM_RISE_MAX)
              if (t.y !== p0.y) rose++
            })
          }
        }
      }
    }
    // the rise is needed somewhere (South's 202 px tile at DPR 1: its number 3.8 px over the cell's bottom line)
    expect(rose).toBeGreaterThan(0)
  })

  it('verify() names a marked number’s rule that crowds its cell’s lines', () => {
    const sc = utScene('north', 324, 'D1')
    const rule = sc.audit.numClear.find((n) => / rule$/.test(n.label))!
    expect(verifyScene(sc.audit).filter((p) => / rule only /.test(p))).toEqual([])
    // the same rule 1 px from its cell's nearest vertex
    const v = rule.poly.reduce((b, q) => (Math.hypot(q[0] - rule.x, q[1] - rule.y) < Math.hypot(b[0] - rule.x, b[1] - rule.y) ? q : b))
    const near = { ...rule, x: v[0] + (rule.x - v[0]) * 0.05, y: v[1] + (rule.y - v[1]) * 0.05 }
    expect(verifyScene({ ...sc.audit, numClear: [...sc.audit.numClear, near] }).filter((p) => / rule only /.test(p)).length).toBe(1)
  })

  it('under a Devanagari abbreviation (its u / ū signs hang below the line) the underline takes the rule’s slot, which the packer reserves', () => {
    // the first varga in which a hanging Devanagari abbreviation (सू बु गु शु) has an open sign
    const hi = { ...D, labels: { ...D.labels, script: 'hi' as const } }
    const found = SHODASA.map((varga) => scene({ style: 'north', s: 324, cap: 'none', tw: testTextWidth, set: chartTokenSet(ut, varga, 'lagna', hi)!, letters: { R: 'व', C: 'अ' } }))
      .map((sc) => ({ sc, t: sc.tokens.find((x) => x.varies && x.vu && hangsBelow(x.abbr.text)) }))
      .find((f) => f.t)
    expect(found).toBeDefined()
    const { sc, t } = found as { sc: Scene; t: Scene['tokens'][number] }
    // a sign that sits on the line keeps its dots inside its own foot (VU_Y), unless its row holds a rule: then the
    // row's one slot (issue U2-qa2-14)
    const rowRules = (o: Scene['tokens'][number]): number[] =>
      sc.tokens.filter((q) => q.sign === o.sign && q.base === o.base && q !== o && (q.ll || (q.vu && hangsBelow(q.abbr.text)))).map((q) => (q.ll ?? q.vu)!.y)
    let shared = 0
    for (const o of sc.tokens.filter((x) => x.varies && x.vu && !hangsBelow(x.abbr.text))) {
      const rules = rowRules(o)
      if (rules.length === 0) expect(o.vu!.y, o.id).toBe(snapStroke(o.base + VU_Y, 1, 2))
      else {
        // one slot, each line snapped to its own width (the 1.5 px rule on the half-device grid): within half a device pixel
        shared++
        expect(Math.abs(o.vu!.y - Math.max(...rules)), o.id).toBeLessThanOrEqual(0.25)
        expect(o.vu!.y, o.id).toBeGreaterThan(snapStroke(o.base + VU_Y, 1, 2))
      }
    }
    expect(shared, 'the hanging token shares its row with a sign on the line').toBeGreaterThan(0)
    // the slot sits past the hanging sign's ink (ruleOffset: 0.28 ab + 1.25 + 0.75), so the dots never strike the ु / ू
    expect(t.vu!.y).toBe(snapStroke(t.base + ruleOffset(true, t.abbr.size), 1, 2))
    expect(verifyScene(sc.audit).filter((p) => !/overflow chip used/.test(p))).toEqual([])
  })

  it('an open combustion greys its C alone, beside a fixed sign and a fixed R (QA U2-q1 item 3, ruling W8)', () => {
    // the Overview step's unknown-time chart (16 Mar 1980, the day before amāvasyā): the Moon is combust at the working
    // noon and not at the day's start, so its C is open (the engine's `dignity` key, as the Grahas table's State C)
    const ut16 = computeChart(
      { name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const set = chartTokenSet(ut16, 'D1', 'lagna', D)!
    const mo = set.tokens.find((t) => t.id === 'Mo')!
    expect([mo.combust, mo.combustVaries, mo.retro]).toEqual([true, true, false])
    // drawn at L (the class that draws C), its sign held fixed so that the C alone can be open; and once with a fixed R
    // before it: then only the C greys, a letter at a time
    const fixed = { ...set, lagnaVaries: false, tokens: set.tokens.map((t) => ({ ...t, varies: false })) }
    const withR = { ...fixed, tokens: fixed.tokens.map((t) => (t.id === 'Mo' ? { ...t, retro: true, retroVaries: false } : t)) }
    for (const style of STYLES) {
      for (const [letters, R, C] of [[{ R: 'R', C: 'C' }, 'R', 'C'], [{ R: 'व', C: 'अ' }, 'व', 'अ']] as const) {
        const a = scene({ style, s: 500, cap: 'none', tw: testTextWidth, set: fixed, letters, chart: ut16 }).tokens.find((t) => t.id === 'Mo')!
        expect(a.mk?.text, `${style} ${C}`).toBe(C)
        expect(a.mk?.parts, `${style} ${C}`).toEqual([{ text: C, vy: true }])
        // the whole run is open: the mark greys whole (the mkVaries path), the sign stays in ink
        expect([a.varies, a.mkVaries], `${style} ${C}`).toEqual([false, true])
        const b = scene({ style, s: 500, cap: 'none', tw: testTextWidth, set: withR, letters, chart: ut16 }).tokens.find((t) => t.id === 'Mo')!
        expect(b.mk?.text, `${style} ${R}${C}`).toBe(`${R}${C}`)
        expect(b.mk?.parts, `${style} ${R}${C}`).toEqual([{ text: R, vy: false }, { text: C, vy: true }])
        expect(b.mkVaries, `${style} ${R}${C}: a part-open run is not greyed whole`).toBe(false)
      }
    }
    // the split itself: each letter by its own key; a class that drops the C leaves the R alone
    expect(markParts('RC', { retro: true, retroVaries: true, combustVaries: false }, { R: 'R', C: 'C' })).toEqual([{ text: 'R', vy: true }, { text: 'C', vy: false }])
    expect(markParts('R', { retro: true, retroVaries: false, combustVaries: true }, { R: 'R', C: 'C' })).toEqual([{ text: 'R', vy: false }])
    expect(markParts('', { retro: false, retroVaries: false, combustVaries: true }, { R: 'R', C: 'C' })).toEqual([])
    // the C is the open fact, spoken where it is named
    expect(mo.spoken).toContain('combust (varies with birth time)')
  })

  it('an open mark on a fixed sign is grey over a dotted rule of its own, under its letters only (Wave 2A U2-f3 item 2)', () => {
    // colour is never the only signal: the grey of an open letter is 1.43:1 (light) and 1.52:1 (dark) against a fixed
    // one's, nothing under Increase Contrast (--text-3 is --text-2) and nothing on the focused pill (.lbl.sel .mk .vy is
    // --text-2). The rule is what says it there
    const ut16 = computeChart(
      { name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const set = chartTokenSet(ut16, 'D1', 'lagna', D)!
    const fixed = { ...set, lagnaVaries: false, tokens: set.tokens.map((t) => ({ ...t, varies: false })) }
    const moWith = (o: Partial<ChartTokenSet['tokens'][number]>): ChartTokenSet => ({ ...fixed, tokens: fixed.tokens.map((t) => (t.id === 'Mo' ? { ...t, ...o } : t)) })
    const plain = moWith({ combustVaries: false })
    let sup = 0
    let line = 0
    for (const style of STYLES) {
      for (const [letters, deva] of [[{ R: 'R', C: 'C' }, false], [{ R: 'व', C: 'अ' }, true]] as const) {
        for (const s of [270, 500]) {
          const z = sizeClass(s, 2, deva)
          // the C alone open (the whole run), the R fixed and the C open, both open
          for (const [name, st, open] of [
            ['C', fixed, [0, 1]],
            ['R C', moWith({ retro: true, retroVaries: false }), [1, 2]],
            ['R C both', moWith({ retro: true, retroVaries: true }), [0, 2]],
          ] as const) {
            const tag = `${style} s=${s} ${letters.C} ${name}`
            const sc = scene({ style, s, cap: 'none', tw: testTextWidth, set: st, letters, chart: ut16 })
            const t = sc.tokens.find((x) => x.id === 'Mo')!
            expect(t.mu, tag).toHaveLength(1)
            const u = t.mu[0]!
            const mk = t.mk!
            // under the open letters' advance (testTextWidth: no sidebearings), never under the gap beside them: whole
            // dashes centred under those letters (QA U2-q1 item 3)
            const run = [...mk.text]
            const x0 = mk.x + (open[0] ? testTextWidth(run.slice(0, open[0]).join(''), mk.size, 600, mk.ls) : 0)
            const x1 = mk.x + testTextWidth(run.slice(0, open[1]).join(''), mk.size, 600, mk.ls) - mk.ls
            expect(dashProblems(u, { x0, x1 }, x0, x1, DOT_RULE), tag).toEqual([])
            if (z.superscript) {
              // a superscript's under its own baseline, 2 px of ground under it as the table's underline has
              sup++
              expect(u.y, tag).toBe(snapStroke(mk.y + MU_SUP_Y, 1, 2))
              expect(u.y - 0.5 - mk.y, tag).toBe(2)
            } else {
              // a baseline run's on the row's line: the row's rule slot where it has one, else inside the glyph foot
              line++
              const rules = sc.tokens.filter((q) => q.sign === t.sign && q.base === t.base && q.ll).map((q) => q.ll!.y)
              if (rules.length) expect(Math.abs(u.y - Math.max(...rules)), tag).toBeLessThanOrEqual(0.25)
              else expect(u.y, tag).toBe(snapStroke(t.base + VU_Y, 1, 2))
            }
            // its letters' ink above it, its box holding it, its knock-out window round it
            expect(u.y - 0.5 - (mk.y + fallbackInk(letters.C, mk.size).foot), tag).toBeGreaterThanOrEqual(RULE_GLYPH_MIN - 0.01)
            expect(u.x1 >= t.box.x0 - 1e-9 && u.x2 <= t.box.x1 + 1e-9 && u.y + 0.5 <= t.box.y1 + 1e-9, tag).toBe(true)
            expect(sc.ko.some((k) => k.k === 'rect' && k.x <= u.x1 - KO_PAD + 1e-9 && k.x + k.w >= u.x2 + KO_PAD - 1e-9 && k.y <= u.y - 0.5 - KO_PAD + 1e-9 && k.y + k.h >= u.y + 0.5 + KO_PAD - 1e-9), `${tag} knock-out`).toBe(true)
            // nothing moves and verify() finds nothing new: the same chart with the C fixed
            const b = scene({ style, s, cap: 'none', tw: testTextWidth, set: name === 'C' ? plain : { ...st, tokens: st.tokens.map((q) => (q.id === 'Mo' ? { ...q, retroVaries: false, combustVaries: false } : q)) }, letters, chart: ut16 })
            expect(verifyScene(sc.audit), tag).toEqual(verifyScene(b.audit))
            expect(sc.tokens.map((q) => [q.id, q.base, q.abbr.x]), tag).toEqual(b.tokens.map((q) => [q.id, q.base, q.abbr.x]))
            expect(b.tokens.find((x) => x.id === 'Mo')!.mu, tag).toEqual([])
          }
          // selected: the pill draws round the rule (its ink), and the rule is still drawn
          const fo = scene({ style, s, cap: 'none', tw: testTextWidth, set: fixed, letters, chart: ut16, focus: { kind: 'graha', code: 'Mo' } }).tokens.find((x) => x.id === 'Mo')!
          expect(fo.sel && fo.pill !== null && fo.mu.length === 1, `${style} s=${s} selected`).toBe(true)
          const pu = fo.mu[0]!
          expect(fo.pill!.x <= pu.x1 && fo.pill!.x + fo.pill!.w >= pu.x2 && fo.pill!.y + fo.pill!.h >= pu.y + 0.5, `${style} s=${s} the pill holds the rule`).toBe(true)
          // and the letter is still classed open there (the whole run here: Mo draws a C alone), the class the e2e
          // verifyChartVaries keys the pill's rule from
          expect(fo.mkVaries && fo.mk!.parts.every((q) => q.vy), `${style} s=${s} selected: its C still open`).toBe(true)
        }
      }
    }
    expect(sup).toBeGreaterThan(0)
    expect(line).toBeGreaterThan(0)
    // the sign open: the token's own underline says it all, no mark rule beside it
    const open = scene({ style: 'north', s: 500, cap: 'none', tw: testTextWidth, set, chart: ut16 }).tokens.find((x) => x.id === 'Mo')!
    expect([open.varies, open.mu]).toEqual([true, []])
    // the stroke the chart draws: chart.css `.mu` is the underline's 1 px dotted --text-3, never overridden on the pill
    const mu = chartCssRule('.mu')
    expect(mu).toMatch(/stroke: var\(--text-3\);/)
    expect(mu).toMatch(/stroke-width: 1;/)
    expect(mu).toMatch(/stroke-dasharray: 1 1\.5;/)
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/\.sel[^{]*\.mu\b/)
    // on the focused pill an open letter keeps the mark's own ink (--text-3 falls under 4.5:1 on --accent-wash): the paint
    // of a plain `.mk`, so there the rule alone marks it, as under Increase Contrast (QA reopened: the e2e
    // verifyChartVaries demanded a grey there; it now takes the grey as unavailable on g.lbl.sel and requires the rule).
    // The arrow, a shape (3:1 on the pill, below), has no pill override and stays grey
    const fillOf = (sel: string): string | undefined => /fill: ([^;]+);/.exec(chartCssRule(sel))?.[1]
    expect(fillOf('.mk')).toBe('var(--text-2)')
    expect([fillOf('.lbl.sel .mk.vy'), fillOf('.lbl.sel .mk .vy')]).toEqual([fillOf('.mk'), fillOf('.mk')])
    expect(chartCssRule('.arw.vy')).toMatch(/stroke: var\(--text-3\);/)
    expect(css).not.toMatch(/\.sel[^{]*\.arw\b/)
    // it is visible where the grey is not: under Increase Contrast --text-3 is --text-2, ≥ 3:1 on the chart ground (WCAG
    // 1.4.11), and on the pill
    for (const scheme of SCHEMES) {
      for (const more of [false, true]) {
        const c = (n: string): string => colorIn(n, scheme, more)
        const ground = c('chart-fill')
        expect(contrastRatio(c('text-3'), ground), `${scheme}${more ? ' more' : ''}`).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(c('text-3'), opaque(c('accent-wash'), ground)), `${scheme}${more ? ' more' : ''} pill`).toBeGreaterThanOrEqual(3)
        if (more) expect(c('text-3'), scheme).toBe(c('text-2'))
      }
    }
  })

  it('an open arrow on a fixed sign takes its own dotted rule on the row’s line, under the arrow’s ink (Wave 2A U2-f3 item 2)', () => {
    // the D1 arrow reads the degree (its dignity class can change inside a sign): an exalted Moon whose class alone is open
    const set = chartTokenSet(c1, 'D1', 'lagna', D)!
    const withArrow = { ...set, tokens: set.tokens.map((t) => (t.id === 'Mo' ? { ...t, arrow: 'up' as const, arrowVaries: true } : t)) }
    for (const style of STYLES) {
      for (const s of [270, 500]) {
        const sc = scene({ style, s, cap: 'none', tw: testTextWidth, set: withArrow })
        const t = sc.tokens.find((x) => x.id === 'Mo')!
        expect(t.arrowVaries && t.arrow !== null, `${style} ${s}`).toBe(true)
        const u = t.mu.at(-1)!
        const rules = sc.tokens.filter((q) => q.sign === t.sign && q.base === t.base && q.ll).map((q) => q.ll!.y)
        if (rules.length) expect(Math.abs(u.y - Math.max(...rules))).toBeLessThanOrEqual(0.25)
        else expect(u.y, `${style} ${s}`).toBe(snapStroke(t.base + VU_Y, 1, 2))
        // under the arrow's ink (±2.3 px and its 0.65 px caps) by at least RULE_GLYPH_MIN: whole dashes centred under that
        // 5.9 px, inside the arrow's advance (QA U2-q1 item 3: 5.9 px ended in a 0.9 px part-dot)
        const acx = Number(/^M([\d.]+)/.exec(t.arrow!)![1])
        expect(u.x2 - u.x1, `${style} ${s}`).toBe(6)
        // (the room from the path's centre, written to 0.01 px; on the lagna lord's line it starts MU_LL_GAP past its rule:
        // CHART1's Moon is its lagna lord)
        const lo = Math.max(acx - 1.5 - ARROW_W / 2, t.ll && Math.abs(u.y - t.ll.y) < 1 ? t.ll.x2 + MU_LL_GAP : -Infinity)
        const near = (v: number): number => Math.round(v * 100) / 100
        expect(dashProblems({ x1: near(u.x1), x2: near(u.x2) }, { x0: near(Math.max(acx - 2.95, lo)), x1: near(acx + 2.95) }, near(lo), near(acx + ARROW_W / 2), DOT_RULE), `${style} ${s}`).toEqual([])
        expect(u.y - 0.5 - (t.base - t.abbr.size * 0.06 + 0.65), `${style} ${s}`).toBeGreaterThanOrEqual(RULE_GLYPH_MIN - 0.01)
        const plain = scene({ style, s, cap: 'none', tw: testTextWidth, set: { ...withArrow, tokens: withArrow.tokens.map((q) => (q.id === 'Mo' ? { ...q, arrowVaries: false } : q)) } })
        expect(verifyScene(sc.audit), `${style} ${s}`).toEqual(verifyScene(plain.audit))
      }
    }
  })

  it('an open degree on a fixed sign is grey over a dotted rule of its own under its figures, at the unit drawn, costing no room (Wave 2A residue U2 item 2)', () => {
    // Chennai 16 Mar 1980, time unknown (the Overview step's chart): at `deg` the Sun, Mars and Venus change their whole
    // degree over the day and Saturn reads 29° all day; at `dm` every fixed-sign graha's minutes change (labels.test.ts
    // works the day's two ends by hand)
    const ut16 = computeChart(
      { name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const set = chartTokenSet(ut16, 'D1', 'lagna', D)!
    const shut: ChartTokenSet = { ...set, tokens: set.tokens.map((t) => ({ ...t, degVaries: { deg: false, dm: false, dms: false } })) }
    const seen = { open: new Set<string>(), plain: new Set<string>() }
    for (const style of STYLES) {
      for (const s of [324, 500]) {
        for (const cap of ['deg', 'dm'] as const) {
          const tag = `${style} s=${s} ${cap}`
          const sc = scene({ style, s, cap, tw: testTextWidth, set, chart: ut16 })
          let drawn = 0
          for (const t of sc.tokens) {
            if (t.kind !== 'natal' || !t.deg) continue
            drawn++
            const tok = set.tokens.find((x) => x.id === t.id)!
            const unit = /″/.test(t.deg.text) ? 'dms' : /′/.test(t.deg.text) ? 'dm' : 'deg'
            const want = !tok.varies && tok.degVaries[unit]
            ;(want ? seen.open : seen.plain).add(`${t.id} ${unit}`)
            expect(t.degVaries, `${tag} ${t.id} ${t.deg.text}`).toBe(want)
            const rules = t.mu.filter((u) => u.deg)
            expect(rules, `${tag} ${t.id}`).toHaveLength(want ? 1 : 0)
            if (!want) continue
            const u = rules[0]!
            // whole dashes centred under the figures, inside their advance (testTextWidth: no sidebearings)
            expect(dashProblems(u, { x0: t.deg.x, x1: t.deg.x + t.deg.w }, t.deg.x, t.deg.x + t.deg.w, DOT_RULE), `${tag} ${t.id}`).toEqual([])
            // on the row's line: its rule slot where the row holds a rule, else inside the glyph foot (VU_Y)
            const row = sc.tokens.filter((q) => q.sign === t.sign && q.base === t.base && q.ll).map((q) => q.ll!.y)
            if (row.length) expect(Math.abs(u.y - Math.max(...row)), `${tag} ${t.id}`).toBeLessThanOrEqual(0.25)
            else expect(u.y, `${tag} ${t.id}`).toBe(snapStroke(t.base + VU_Y, 1, 2))
            // under the figures' ink by RULE_GLYPH_MIN, inside the token's box
            expect(u.y - 0.5 - (t.base + fallbackInk(t.deg.text, t.deg.size).foot), `${tag} ${t.id}`).toBeGreaterThanOrEqual(RULE_GLYPH_MIN - 0.01)
            expect(u.x1 >= t.box.x0 - 1e-9 && u.x2 <= t.box.x1 + 1e-9 && u.y + 0.5 <= t.box.y1 + 1e-9, `${tag} ${t.id}`).toBe(true)
          }
          // (a crowded cell may draw its degrees at a lower detail or none: each cell's own ladder)
          expect(drawn, tag).toBeGreaterThan(0)
          // nothing moves and verify() finds nothing new: the same chart with every degree fixed
          const b = scene({ style, s, cap, tw: testTextWidth, set: shut, chart: ut16 })
          expect(verifyScene(sc.audit), tag).toEqual(verifyScene(b.audit))
          expect(sc.tokens.map((q) => [q.id, q.base, q.abbr.x, q.deg?.x ?? null]), tag).toEqual(b.tokens.map((q) => [q.id, q.base, q.abbr.x, q.deg?.x ?? null]))
          expect(b.tokens.flatMap((q) => q.mu.filter((u) => u.deg)), tag).toEqual([])
        }
      }
    }
    for (const p of ['Su', 'Ma', 'Ve']) expect(seen.open.has(`${p} deg`), p).toBe(true)
    expect([seen.plain.has('Sa deg'), seen.open.has('Sa deg'), seen.open.has('Sa dm')]).toEqual([true, false, true])
    // an open sign draws its degree grey with its token (`varies`), over its own underline: no degree rule beside it
    const mo = scene({ style: 'north', s: 500, cap: 'dm', tw: testTextWidth, set, chart: ut16 }).tokens.find((t) => t.id === 'Mo')!
    expect([mo.varies, mo.degVaries, mo.mu]).toEqual([true, false, []])
  })

  it('chart.css: every dotted text rule of the varies mark is the shared one (W18), and the caption’s box holds its foot', () => {
    // W18: one shared depth, base.css's `--vy-offset` (3 px under Latin, 0.42em where the mark's line holds Devanagari);
    // no chart surface sets its own (the caption, the table and the chip's list wrote 2 px, which skip-ink cut round the
    // ु of `बु` into one stray dot, and stood 1 px above every other surface's rule)
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const decls = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => /text-decoration-style:\s*dotted/.test(m[2]!))
    expect(decls.length).toBeGreaterThanOrEqual(3)
    for (const [, sel, body] of decls) {
      expect(body, sel!.trim()).toMatch(/text-underline-offset: var\(--vy-offset\);/)
      expect(body, sel!.trim()).toMatch(/text-decoration-thickness: 1px;/)
    }
    expect(css).not.toMatch(/text-underline-offset:\s*\d/)
    expect(css).not.toMatch(/--vy-offset\s*:/)
    // the caption grows under its line for the rule's foot and gives it back: no layout moves
    const cap = chartCssRule('.chart-h .r2 .cap:has(.vy)')
    const pad = /padding-bottom: (\d+)px;/.exec(cap)?.[1]
    expect(pad).toBeDefined()
    expect(cap).toMatch(new RegExp(`margin-bottom: -${pad}px;`))
  })

  it('every drawn mark open on every fixed sign costs no room: the same layout and verify() problems, sixteen vargas, every style, tile to slot', () => {
    // a synthetic worst case: every R, C and arrow a class draws is open, on a sign that is fixed, so every token with a
    // mark carries a mark rule, in every row a cell packs (beside lagna-lord rules and hanging abbreviations too)
    const strip = (s: ChartTokenSet): ChartTokenSet => ({ ...s, lagnaVaries: false, tokens: s.tokens.map((t) => ({ ...t, varies: false, retroVaries: false, combustVaries: false, arrowVaries: false })) })
    const allOpen = (s: ChartTokenSet): ChartTokenSet => ({ ...strip(s), tokens: strip(s).tokens.map((t) => ({ ...t, retroVaries: t.retro, combustVaries: t.combust, arrowVaries: t.arrow !== null })) })
    let rules = 0
    for (const [label, d, letters] of [
      ['latin', D, { R: 'R', C: 'C' }],
      ['devanagari', { ...D, labels: { ...D.labels, script: 'hi' as const } }, { R: 'व', C: 'अ' }],
    ] as const) {
      for (const style of STYLES) {
        for (const s of [202, 270, 324, 500]) {
          for (const varga of SHODASA) {
            const base = chartTokenSet(ut, varga, 'lagna', d)!
            const a = scene({ style, s, cap: 'none', tw: testTextWidth, set: allOpen(base), letters })
            const b = scene({ style, s, cap: 'none', tw: testTextWidth, set: strip(base), letters })
            const tag = `${label} ${style} ${varga} s=${s}`
            expect(verifyScene(a.audit), tag).toEqual(verifyScene(b.audit))
            expect(a.tokens.map((q) => [q.id, q.base, q.abbr.x]), tag).toEqual(b.tokens.map((q) => [q.id, q.base, q.abbr.x]))
            for (const t of a.tokens) {
              const want = (t.mk ? 1 : 0) + (t.arrow ? 1 : 0)
              // a baseline run and its arrow both on the row's line stay two rules, one under each mark
              expect(t.mu.length, `${tag} ${t.id}`).toBe(want)
              rules += t.mu.length
            }
          }
        }
      }
    }
    expect(rules).toBeGreaterThan(500)
  })

  it('the Moon’s-sign ring is dashed exactly where the engine leaves the Moon’s sign of that chart open, as its token is (QA U2-q1 item 1, ruling W8)', () => {
    // 15 Mar (the Vargas step's): the Moon in Aquarius all day, open in D9 and most vargas; 16 Mar (the Overview step's):
    // Aquarius until 20:04, Pisces after, so open in D1 too. The ring drew every one solid beside a grey, dotted Moon
    const ut16 = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
    // Updated (U2 Wave 2 close): a varga's ring reads the Moon's sign-only key `vargas.<K>.Mo.sign` (UT-7.2), not the
    // sign-and-part key: on 16 Mar the Moon keeps Cancer in D2 all day (Aquarius' second half, then Pisces' first), its
    // D2 part open, so the D2 ring is solid (ruling W8: a fact that cannot vary is never marked)
    const want: Record<string, Partial<Record<VargaKey, boolean>>> = { '15': { D1: false, D9: true }, '16': { D1: true, D2: false, D9: true } }
    let open = 0
    let shut = 0
    for (const [day, chart] of [['15', ut], ['16', ut16]] as const) {
      const k = new Set(chart.indeterminate)
      const moKey = (varga: VargaKey): string => `vargas.${varga}.Mo${[...k].some((x) => /^vargas\.D\d+\.Mo\.sign$/.test(x)) ? '.sign' : ''}`
      if (day === '16') expect(k.has('vargas.D2.Mo') && !k.has('vargas.D2.Mo.sign'), 'the engine: the Moon’s D2 part open, its D2 sign fixed').toBe(true)
      for (const varga of SHODASA) {
        const set = chartTokenSet(chart, varga, 'lagna', D)!
        const sc = scene({ style: 'north', s: 324, cap: 'none', tw: testTextWidth, set, chart })
        const engine = varga === 'D1' ? k.has('bodies.Mo.sign') || k.has('vargas.D1.Mo') : k.has(moKey(varga))
        expect(sc.ring, `${day} ${varga}`).not.toBeNull()
        expect(sc.ring!.varies, `${day} ${varga}: the ring as the engine has the Moon's sign`).toBe(engine)
        expect(sc.ring!.varies, `${day} ${varga}: the ring as its Moon token`).toBe(set.tokens.find((t) => t.id === 'Mo')!.varies)
        if (want[day]![varga] !== undefined) expect(sc.ring!.varies, `${day} ${varga}`).toBe(want[day]![varga])
        if (sc.ring!.varies) open++
        else shut++
      }
      // the Candra lagna chart draws no ring (its house 1 is the Moon's sign; its lagna mark says it is open)
      expect(scene({ style: 'north', s: 324, set: chartTokenSet(chart, 'D1', 'moon', D)!, chart }).ring).toBeNull()
    }
    expect(open).toBeGreaterThan(20)
    expect(shut).toBeGreaterThan(0)
    // a known-time chart: every ring solid
    for (const varga of SHODASA) expect(scene({ style: 'north', s: 324, varga }).ring?.varies, varga).toBe(false)
    // the ring changes nothing else: the same layout and verify() problems as the same chart with its ring solid
    for (const varga of SHODASA) {
      const set = chartTokenSet(ut16, varga, 'lagna', D)!
      const a = scene({ style: 'north', s: 324, cap: 'none', tw: testTextWidth, set, chart: ut16 })
      const solid = { ...set, tokens: set.tokens.map((t) => (t.id === 'Mo' ? { ...t, varies: false } : t)) }
      const b = scene({ style: 'north', s: 324, cap: 'none', tw: testTextWidth, set: solid, chart: ut16 })
      expect([a.ring!.cx, a.ring!.cy, a.ring!.r], varga).toEqual([b.ring!.cx, b.ring!.cy, b.ring!.r])
      expect(a.numerals, varga).toEqual(b.numerals)
      expect(a.ko.filter((q) => q.k === 'disc'), varga).toEqual(b.ko.filter((q) => q.k === 'disc'))
    }
    // its dash: near the lagna mark's open 2 px, closing the circle in whole periods at every numeral size drawn
    for (let r0 = 9.2; r0 <= 16; r0 += 0.01) {
      const rr = Math.round(r0 * 100) / 100
      const dash = ringDash(rr)
      const periods = (2 * Math.PI * rr) / (2 * dash)
      expect(Math.abs(periods - Math.round(periods)), `r=${rr}`).toBeLessThan(1e-9)
      expect(Math.abs(dash - 2), `r=${rr}`).toBeLessThanOrEqual(0.15)
    }
    // chart.css: grey and dashed by `--ring-dash` (ChartView and the legend set it), the legend's sample sharing the rule;
    // no contrast rule takes the dashes away (Increase Contrast greys --text-3 to --text-2: the dashes alone say it)
    const ring = chartCssRule('.cring.vy')
    expect(ring).toMatch(/stroke: var\(--text-3\);/)
    expect(ring).toMatch(/stroke-dasharray: var\(--ring-dash\) var\(--ring-dash\);/)
    expect(chartCssRule('.chart-legend .lg-ring.vy')).toBe(ring)
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8')
    expect(css).not.toMatch(/prefers-contrast[\s\S]*cring/)
  })

  it('every dotted rule is whole dashes: the "varies" underline, the open lagna’s lord rule and every open mark’s rule (QA U2-q1 item 3)', () => {
    // a dotted rule whose length was not k·period + dash ended in a part-dot, anti-aliased under a device pixel: Mercury's
    // dotted lagna-lord rule on 12 Mar frayed after its sixth dot (visible at 2x). Over the unknown-time charts of 12, 15
    // and 16 Mar, Latin and Devanagari, every style, tile to slot, at DPR 1 and 2, and the synthetic worst case of every
    // drawn mark open on a fixed sign
    const day = (d: number): ChartResult => computeChart({ name: `ut${d}`, dateTime: { year: 1980, month: 3, day: d, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
    const charts = [day(12), ut, day(16)]
    const allOpen = (st: ChartTokenSet): ChartTokenSet => ({ ...st, tokens: st.tokens.map((t) => (t.varies ? t : { ...t, retroVaries: t.retro, combustVaries: t.combust, arrowVaries: t.arrow !== null })) })
    const hi = { ...D, labels: { ...D.labels, script: 'hi' as const } }
    const bad: string[] = []
    const n = { vu: 0, ll: 0, mu: 0 }
    for (const chart of charts) {
      for (const [d, letters] of [[D, { R: 'R', C: 'C' }], [hi, { R: 'व', C: 'अ' }]] as const) {
        for (const style of STYLES) {
          for (const s of [202, 270, 324, 500]) {
            for (const dpr of [1, 2]) {
              for (const varga of ['D1', 'D9', 'D30', 'D60'] as VargaKey[]) {
                for (const set of [chartTokenSet(chart, varga, 'lagna', d)!, allOpen(chartTokenSet(chart, varga, 'lagna', d)!)]) {
                  const sc = scene({ style, s, dpr, cap: 'none', tw: testTextWidth, set, letters, chart })
                  const tag = `${chart.input.name} ${letters.C} ${style} s=${s} dpr=${dpr} ${varga}`
                  for (const t of sc.tokens) {
                    const adv = { x0: t.abbr.x, x1: t.abbr.x + t.abbr.w }
                    if (t.vu) {
                      n.vu++
                      for (const p of dashProblems(t.vu, adv, adv.x0, adv.x1, DOT_RULE, dpr)) bad.push(`${tag} ${t.id} underline: ${p}`)
                    }
                    if (t.ll?.varies) {
                      n.ll++
                      for (const p of dashProblems(t.ll, adv, adv.x0, adv.x1, LL_DOTS, dpr)) bad.push(`${tag} ${t.id} lord rule: ${p}`)
                    }
                    for (const u of t.mu) {
                      n.mu++
                      const len = u.x2 - u.x1
                      const k = (len - DOT_RULE.dash) / (DOT_RULE.dash + DOT_RULE.gap)
                      if (Math.abs(k - Math.round(k)) > 1e-6 || Math.round(k) < 1) bad.push(`${tag} ${t.id} mark rule ${r(len)} px`)
                      if (u.x1 < t.box.x0 - 1e-6 || u.x2 > t.box.x1 + 1e-6) bad.push(`${tag} ${t.id} mark rule leaves its box`)
                    }
                  }
                  // RULE_GLYPH_MIN, the 2 px floor and the token box: verify() reports nothing of the rules
                  for (const p of verifyScene(sc.audit)) if (/rule/.test(p)) bad.push(`${tag}: ${p}`)
                }
              }
            }
          }
        }
      }
    }
    expect(bad.slice(0, 12), `${bad.length} problems`).toEqual([])
    expect(n.vu).toBeGreaterThan(500)
    expect(n.ll).toBeGreaterThan(200)
    expect(n.mu).toBeGreaterThan(500)
    // the dashes the scene counts in are chart.css's own
    const dash = (sel: string): string | undefined => /stroke-dasharray:\s*([^;]+);/.exec(chartCssRule(sel))?.[1]
    for (const sel of ['.vu', '.mu', '.chart-legend .lg-vu', '.chart-legend .lg-mu']) expect(dash(sel), sel).toBe(`${DOT_RULE.dash} ${DOT_RULE.gap}`)
    for (const sel of ['.ll.vy', '.chart-legend .lg-ll.vy']) expect(dash(sel), sel).toBe(`${LL_DOTS.dash} ${LL_DOTS.gap}`)
    // the rule itself: nearest count that fits, centred, on the grid; two dashes at least, else the span as given
    expect(wholeDashes(0, 14.4, 0, 14.4, DOT_RULE, 2)).toEqual({ x1: 0.5, x2: 14 })
    expect(wholeDashes(10, 15.9, 9.5, 17, DOT_RULE, 2)).toEqual({ x1: 10, x2: 16 })
    expect(wholeDashes(0, 2, 0, 2, DOT_RULE, 2)).toEqual({ x1: 0, x2: 2 })
  }, 240000)

  it('a known-time chart draws no open mark', () => {
    for (const style of STYLES) {
      const sc = scene({ style, s: 324 })
      expect(sc.lagnaVaries).toBe(false)
      expect(sc.tokens.filter((t) => t.varies || t.arrowVaries || t.mkVaries || t.mk?.parts.some((q) => q.vy) || t.vu || t.ll?.varies || t.mu.length)).toEqual([])
    }
  })
})

// ---------------------------------------------------------------------------------------------------
describe('detail QA round 1 (issues U2-qa1-*)', () => {
  /** The e2e chart: Chennai, 15 Mar 1980 06:45 (its lagna lord is Jupiter, गु in Devanagari). */
  const e2e = computeChart(
    { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  const hi: DisplaySettings = { ...D, labels: { ...D.labels, script: 'hi' } }
  const devaScene = (chart: ChartResult, style: SceneOptions['style'], s: number, varga: VargaKey): Scene =>
    scene({ style, s, cap: 'none', tw: testTextWidth, set: chartTokenSet(chart, varga, 'lagna', hi)!, letters: { R: 'व', C: 'अ' } })

  it('the lagna lord’s rule runs under a hanging Devanagari sign, never through it, in every style; verify() catches the old offset (-1)', () => {
    let hanging = 0
    for (const chart of [e2e, c1]) {
      for (const style of STYLES) {
        for (const s of [202, 300, 400]) {
          for (const varga of ['D1', 'D9'] as VargaKey[]) {
            const sc = devaScene(chart, style, s, varga)
            expect(verifyScene(sc.audit).filter((p) => /strikes/.test(p)), `${style} ${s} ${varga}`).toEqual([])
            for (const t of sc.tokens.filter((x) => x.ll)) {
              if (!hangsBelow(t.abbr.text)) continue
              hanging++
              const foot = t.base + HANG_DESC * t.abbr.size
              expect(t.ll!.y - LL_W / 2 - foot, `${style} ${s} ${varga} ${t.abbr.text}`).toBeGreaterThanOrEqual(RULE_GLYPH_MIN)
              // the drawn rule at the old LL_Y strikes the ु: verify() says so
              const moved: Audit = {
                ...sc.audit,
                regions: sc.audit.regions.map((r) => ({
                  ...r,
                  boxes: r.boxes.map((b) => (b.id === t.id && b.rule ? { ...b, rule: { ...b.rule, y0: t.base + LL_Y - LL_W / 2, y1: t.base + LL_Y + LL_W / 2 } } : b)),
                })),
              }
              expect(verifyScene(moved).some((p) => p.includes(`the rule under ${t.id} strikes its glyph`)), `${style} ${s} ${varga}`).toBe(true)
            }
          }
        }
      }
    }
    expect(hanging).toBeGreaterThan(0)
  })

  it('selecting a graha moves nothing: every token keeps its place, the chips stay, only the pill is added (-12)', () => {
    for (const style of STYLES) {
      for (const s of [202, 270, 299, 324, 400]) {
        for (const varga of ['D1', 'D9'] as VargaKey[]) {
          const where = (sc: Scene): string => sc.tokens.map((t) => `${t.id}@${r(t.abbr.x)},${t.base}`).join(' ')
          const plain = scene({ style, s, varga, cap: 'none' })
          for (const code of ['Mo', 'Ju', 'Sa', 'As'] as const) {
            const sel = scene({ style, s, varga, cap: 'none', focus: { kind: 'graha', code } })
            // a chip never folds the focused graha, so where the plain chart folds it the layouts may differ
            if (plain.tokens.some((t) => t.chip?.hidden.includes(code))) continue
            expect(where(sel), `${style} ${s} ${varga} ${code}`).toBe(where(plain))
          }
        }
      }
    }
  })

  it('the pill is the ink box padded alike on all four sides (4 px where the cell allows), on the half-pixel grid, inside its cell (-11)', () => {
    for (const style of STYLES) {
      for (const s of [270, 299, 324, 400]) {
        for (const varga of ['D1', 'D9'] as VargaKey[]) {
          for (const code of ['Mo', 'Ju', 'Sa', 'Ve', 'As'] as const) {
            const sc = scene({ style, s, varga, cap: 'none', focus: { kind: 'graha', code } })
            const t = sc.tokens.find((x) => x.sel && x.pill)
            if (!t) continue
            const p = t.pill!
            const pads = [t.ink.x0 - p.x, p.x + p.w - t.ink.x1, t.ink.y0 - p.y, p.y + p.h - t.ink.y1]
            const tag = `${style} ${s} ${varga} ${code} pads ${pads.map((v) => v.toFixed(2)).join(' ')}`
            // one pad per side within half a device pixel of its opposite, never past PILL_PAD by more than that
            expect(Math.abs(pads[0]! - pads[1]!), tag).toBeLessThanOrEqual(0.5 + 1e-9)
            expect(Math.abs(pads[2]! - pads[3]!), tag).toBeLessThanOrEqual(0.5 + 1e-9)
            for (const v of pads) expect(v, tag).toBeGreaterThanOrEqual(PILL_MIN - 0.5 - 1e-9)
            for (const v of pads) expect(v, tag).toBeLessThanOrEqual(PILL_PAD + 0.5 + 1e-9)
            for (const v of [p.x, p.y, p.x + p.w, p.y + p.h]) expect(Number.isInteger(v * 2), `${tag} grid ${v}`).toBe(true)
            expect(verifyScene(sc.audit).filter((q) => /pill/.test(q)), tag).toEqual([])
          }
        }
      }
    }
  })

  it('the transit separator keeps SEP_RULE_CLEAR from the lagna lord’s rule above it: never a double rule (-13)', () => {
    for (const style of STYLES) {
      for (const s of [324, 400, 500]) {
        const sc = scene({ style, s, cap: 'none', transit: tr })
        expect(verifyScene(sc.audit).filter((p) => /separator/.test(p)), `${style} ${s}`).toEqual([])
        const lord = sc.tokens.find((t) => t.ll)!
        for (const l of sc.separators) {
          if (l.x2 <= lord.ll!.x1 || lord.ll!.x2 <= l.x1 || l.y < lord.ll!.y) continue
          expect(l.y - SEP_W / 2 - (lord.ll!.y + LL_W / 2), `${style} ${s}`).toBeGreaterThanOrEqual(SEP_RULE_CLEAR - 0.05)
        }
      }
    }
  })

  it('the Moon ring’s ink clears the cell lines’ centres by 2 px at every edge 196 … 460 (-10)', () => {
    for (let s = 196; s <= 460; s += 2) {
      for (const dpr of [1, 2]) {
        const sc = scene({ style: 'north', s, dpr, cap: 'none' })
        const ring = sc.ring!
        const n = sc.audit.numClear.find((q) => q.r > 0)!
        // the clearance verify() measures counts RING_INK past the ring's radius: ink edge (r + ½) to line centre ≥ 2
        expect(numClearance(n.poly, n.x, n.y, n.hw, n.hh, ring.r + 0.5), `s=${s} dpr ${dpr}`).toBeGreaterThanOrEqual(2 - 0.01)
        expect(verifyScene(sc.audit).filter((p) => /ring/.test(p)), `s=${s}`).toEqual([])
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
describe('detail QA round 2 (issues U2-qa2-*)', () => {
  /** The e2e chart: Chennai, 15 Mar 1980 06:45 (its D1 house of Ke Mo Me is the QA's pill case). */
  const e2e = computeChart(
    { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  const ut = computeChart(
    { name: 'ut', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  /** Every coordinate of a path's points (`M x y`, `L x y`, `H x`, `V y`), as [axis, value]. */
  const coords = (d: string | null): ['x' | 'y', number][] => {
    const out: ['x' | 'y', number][] = []
    for (const m of (d ?? '').matchAll(/([MLHV])([\d.]+)(?: ([\d.]+))?/g)) {
      if (m[1] === 'H') out.push(['x', Number(m[2])])
      else if (m[1] === 'V') out.push(['y', Number(m[2])])
      else out.push(['x', Number(m[2])], ['y', Number(m[3])])
    }
    return out
  }

  it('the frame is drawn on the lines’ own square: every line end on the edge meets its centre line, and the drawing is centred (-3)', () => {
    for (const style of STYLES) {
      for (const s of [202, 265, 266, 270, 299, 324, 400]) {
        const sc = scene({ style, s, dpr: 2 })
        const fr = sc.frame!
        const tag = `${style} s=${s}`
        expect([fr.x, fr.x + fr.w], tag).toEqual([snapStroke(sc.pad, 1, 2), snapStroke(sc.pad + s, 1, 2)])
        // the same margin left and right of the frame's stroke (the SVG is s + 2·pad wide)
        expect(fr.x - 0.5, tag).toBe(sc.W - (fr.x + fr.w + 0.5))
        const ends = [...coords(sc.diag), ...coords(sc.ortho)]
        expect(ends.length, tag).toBeGreaterThan(0)
        for (const [axis, v] of ends) {
          if (Math.abs(v - sc.pad) <= 0.5) expect(v, `${tag} ${axis} ${v}`).toBe(fr.x)
          if (Math.abs(v - (sc.pad + s)) <= 0.5) expect(v, `${tag} ${axis} ${v}`).toBe(fr.x + fr.w)
        }
      }
    }
    // the palette picture: s = 265 draws the 266 px frame (outer edge to outer edge) shell.mjs checks
    const pal = scene({ style: 'north', s: 265, dpr: 2 }).frame!
    expect(pal.w + 1).toBe(266)
  })

  it('the transit separator spans its rows (± the token gap) in whole dashes, never the whole chord (-12)', () => {
    expect(readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8')).toMatch(/\.chart-svg \.tsep \{[^}]*stroke-dasharray: 3 3;/)
    // in the chart's line colour (3:1 on the chart ground in every scheme, pinned with the house states)
    expect(readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8')).toMatch(/\.chart-svg \.tsep \{\s*stroke: var\(--chart-line\);/)
    expect(SEP_DASH).toBe(3)
    let shorter = 0
    for (const style of STYLES) {
      for (const s of [270, 324, 400, 500]) {
        // the crowded stack (issue U2-q2-7) may reach the 9 px floor at 270, which the table does not hold: `interAny`
        const sc = scene({ style, s, cap: 'none', transit: tr, tw: interAny })
        expect(verifyScene(sc.audit).filter((p) => /separator/.test(p)), `${style} ${s}`).toEqual([])
        const regions = sc.audit.regions.filter((g) => g.sep)
        expect(regions.length, `${style} ${s}`).toBe(sc.separators.length)
        for (const g of regions) {
          const sep = g.sep!
          const lo = Math.min(...g.boxes.map((b) => b.x0))
          const hi = Math.max(...g.boxes.map((b) => b.x1))
          const tag = `${style} s=${s} ${sep.x1}…${sep.x2} over ${r(lo)}…${r(hi)}`
          // to the device grid (½ px at DPR 2)
          expect(sep.x1, tag).toBeGreaterThanOrEqual(lo - sc.z.gap - 0.25)
          expect(sep.x2, tag).toBeLessThanOrEqual(hi + sc.z.gap + 0.25)
          expect(sep.x2 - sep.x1, tag).toBeGreaterThan(0)
          // whole dashes (`3 3`): n periods and one dash, so neither end is a stray dot; ends on the device grid
          expect(((sep.x2 - sep.x1 - SEP_DASH) / (2 * SEP_DASH)) % 1, tag).toBeCloseTo(0, 9)
          for (const v of [sep.x1, sep.x2]) expect(Number.isInteger(v * 2), `${tag} grid`).toBe(true)
          // the chord at the separator's height: the cell's polygon cut by its line
          const xs: number[] = []
          const poly = g.cell!
          for (let i = 0; i < poly.length; i++) {
            const [ax, ay] = poly[i]!
            const [bx, by] = poly[(i + 1) % poly.length]!
            if ((ay - sep.y) * (by - sep.y) <= 0 && ay !== by) xs.push(ax + ((sep.y - ay) / (by - ay)) * (bx - ax))
          }
          if (sep.x2 - sep.x1 < Math.max(...xs) - Math.min(...xs) - 12) shorter++
        }
      }
    }
    expect(shorter).toBeGreaterThan(0)
  })

  it('one rule line per row on the unknown-time chart: an open sign beside the lagna lord shares its rule’s slot (-14)', () => {
    let shared = 0
    for (const style of STYLES) {
      for (const s of [202, 270, 324]) {
        for (const varga of SHODASA) {
          const sc = scene({ style, s, cap: 'none', tw: testTextWidth, set: chartTokenSet(ut, varga, 'lagna', D)! })
          const rows = new Map<string, Scene['tokens']>()
          for (const t of sc.tokens) rows.set(`${t.sign}|${t.base}`, [...(rows.get(`${t.sign}|${t.base}`) ?? []), t])
          for (const row of rows.values()) {
            const rules = row.flatMap((t) => (t.ll ? [t.ll.y] : t.vu && hangsBelow(t.abbr.text) ? [t.vu.y] : []))
            for (const t of row) {
              if (!t.vu || hangsBelow(t.abbr.text)) continue
              const tag = `${style} s=${s} ${varga} ${t.id}`
              if (rules.length === 0) expect(t.vu.y, tag).toBe(snapStroke(t.base + VU_Y, 1, 2))
              else {
                shared++
                // each line on its own stroke grid (the 1.5 px rule's centre on the ¼ px grid): within half a device pixel
                expect(Math.abs(t.vu.y - Math.max(...rules)), tag).toBeLessThanOrEqual(0.25)
              }
            }
          }
          expect(verifyScene(sc.audit).filter((p) => /rule|overlap/.test(p)), `${style} s=${s} ${varga}`).toEqual([])
        }
      }
    }
    expect(shared).toBeGreaterThan(0)
  })

  it('the focused graha’s pill leaves at least as much ground outside its stroke as inside: `Ke [Mo] Me` (-4)', () => {
    let cases = 0
    let rowOf3 = 0
    for (const style of STYLES) {
      for (const s of [266, 270, 299, 324]) {
        for (const code of ['Ke', 'Mo', 'Me'] as const) {
          const sc = scene({ style, s, cap: 'none', tw: testTextWidth, chart: e2e, set: chartTokenSet(e2e, 'D1', 'lagna', D)!, focus: { kind: 'graha', code } })
          const t = sc.tokens.find((x) => x.id === code)!
          const p = t.pill!
          // one row Ke Mo Me (East under s = 299 wraps Me to a second row)
          const row = sc.tokens.filter((q) => q.sign === t.sign && q.base === t.base).map((q) => q.id).join(' ')
          if (row === 'Ke Mo Me') rowOf3++
          else expect(style === 'east' && s < 299 && ['Ke Mo', 'Me'].includes(row), `${style} s=${s} ${row}`).toBe(true)
          const inner = Math.min(t.ink.x0 - p.x, p.x + p.w - t.ink.x1, t.ink.y0 - p.y, p.y + p.h - t.ink.y1) - PILL_HALF
          for (const q of sc.tokens.filter((x) => x.sign === t.sign && x !== t)) {
            const outer = Math.max(q.ink.x0 - (p.x + p.w), p.x - q.ink.x1, q.ink.y0 - (p.y + p.h), p.y - q.ink.y1) - PILL_HALF
            expect(outer, `${style} s=${s} ${code}/${q.id} inner ${r(inner)}`).toBeGreaterThanOrEqual(Math.min(PILL_CLEAR, inner) - 0.01)
          }
          expect(verifyScene(sc.audit).filter((q) => /pill/.test(q)), `${style} s=${s} ${code}`).toEqual([])
          cases++
        }
      }
    }
    expect(cases).toBe(STYLES.length * 4 * 3)
    expect(rowOf3).toBeGreaterThanOrEqual(30)
    // verify() reports a pill padded 4.1 px all round (3.6 px of ground inside its stroke) that leaves Ke less outside it
    const sc = scene({ style: 'north', s: 270, cap: 'none', tw: testTextWidth, chart: e2e, set: chartTokenSet(e2e, 'D1', 'lagna', D)!, focus: { kind: 'graha', code: 'Mo' } })
    const g = sc.audit.regions.find((x) => x.pill)!
    const own = g.boxes.find((b) => b.id === 'Mo')!.ink!
    const wide: Audit = { ...sc.audit, regions: sc.audit.regions.map((x) => (x === g ? { ...x, pill: { id: 'Mo', x0: own.x0 - 4.1, y0: own.y0 - 4.1, x1: own.x1 + 4.1, y1: own.y1 + 4.1 } } : x)) }
    expect(verifyScene(wide).filter((q) => /pill/.test(q))).toEqual([expect.stringMatching(/the pill of Mo crowds Ke \(0\.4 px outside its stroke, 3\.6 inside\)/), expect.stringMatching(/the pill of Mo crowds Me/)])
  })

  it('the East centre fits its lagna line: 11 px where it fits, else a whole step down to 0.85 × (10 px), else the short line (-18, U2-q1)', () => {
    const c = { lagna: 'Lagna = Moon Aq', lagnaShort: 'Lagna Aq' }
    expect(fitCentreLagna(c, 100, 9, interTW)).toEqual({ text: 'Lagna = Moon Aq', size: 11 })
    // 81 px (s = 270): the full line is 92.59 px at 11 and 84.18 at 10, so the short line at 11. Updated (issue U2-q1,
    // SCOPE I4 and DESIGN §2.2 steps): this vector had been 9.5 px (11 × 81 / 92.59 = 9.62, by ¼ px), a size off the
    // scale; the line now steps in whole pixels, and 0.85 × 11 = 9.35 rounds up to the 10 px step, so 9 is never set
    expect(fitCentreLagna(c, 81, 9, interTW)).toEqual({ text: 'Lagna Aq', size: 11 })
    // 88 px: the full line at 10 (84.18), where quarter steps had set 10.25 (11 × 88 / 92.59 = 10.45)
    expect(fitCentreLagna(c, 88, 10, interTW)).toEqual({ text: 'Lagna = Moon Aq', size: 10 })
    expect(fitCentreLagna(c, 70, 9, interTW)).toEqual({ text: 'Lagna Aq', size: 11 })
    // never under the minimum chart font (10 at DPR 1)
    expect(fitCentreLagna(c, 81, 10, interTW)).toEqual({ text: 'Lagna Aq', size: 11 })
    // the drawn line never starts with the bare `=` and fits its square, at both edges. Updated (SCOPE I4): the chart's
    // minimum font is 10 px at every DPR, so at s = 270 the full line (9.62 px to fit) gives way to the short one at 11
    for (const [s, text, size] of [
      [324, 'Lagna = Moon Aq', 11],
      [270, 'Lagna Aq', 11],
    ] as const) {
      const sc = scene({ style: 'east', s, from: 'moon', centre: { key: 'Mo', iast: 'Candra', deva: null, ...c } })
      const l = sc.centre.find((t) => t.cls.startsWith('ctr-l'))!
      expect([l.text, l.size], `s=${s}`).toEqual([text, size])
      expect(l.text.startsWith('=')).toBe(false)
      expect(interTW(l.text, l.size, 500), `s=${s}`).toBeLessThanOrEqual(s / 3 - 9)
    }
  })

  it('the centre draws the name pair where it fits, and every centre text fits its square at 10 px or more, South and East (review item 4)', () => {
    // East drew `Rāśi` alone (no `राशि`) at 11.5 px and `ल मी 8°38′` under Devanagari; a long name (`Dvādaśa-dvādaśāṃśa`)
    // ran across the centre square's lines in both styles. Every varga's and Candra lagna's pair, Latin and Devanagari
    // scripts, every centre edge the app draws (S and up), DPR 1 and 2: the pair where the IAST (East 12 px, South 13),
    // 5 px and the Devanagari at 11 fit the centre less 4.5 px a side, else the IAST alone, else scaled to fit, never
    // under the floor, else no name; the lagna line within the centre; no centre text under the floor
    const names = [...Object.values(VARGA_IAST), CANDRA_NAME]
    const seen = { pair: 0, alone: 0, scaled: 0, none: 0 }
    for (const style of ['south', 'east'] as const) {
      const nameSize = style === 'east' ? CTR_NAME_EAST : CTR_NAME_SOUTH
      for (const nm of names) {
        for (const script of ['en', 'hi'] as const) {
          for (const s of [216, 266, 270, 285, 299, 324, 400, 600]) {
            for (const dpr of [1, 2]) {
              const set = tokenSet({})
              const centre = { key: 'D1', iast: nm.iast, deva: nm.deva, ...centreLagna(set, style, 'lagna', script, 'latin') }
              const sc = scene({ style, s, dpr, centre, tw: testTextWidth })
              const tag = `${style} ${nm.iast} ${script} s=${s} dpr=${dpr}`
              const room = (style === 'east' ? s / 3 : s / 2) - 9
              const iastW = (size: number): number => faceWidthFallback(nm.iast, size, 'display')
              const pairW = iastW(nameSize) + 5 + faceWidthFallback(nm.deva, 11, 'deva')
              const name = sc.centre.find((t) => t.cls.startsWith('ctr-name'))
              if (pairW <= room) {
                expect([name?.size, name?.tail?.text], tag).toEqual([nameSize, nm.deva])
                seen.pair++
              } else if (iastW(nameSize) <= room) {
                expect([name?.size, name?.tail], tag).toEqual([nameSize, undefined])
                seen.alone++
              } else if (name) {
                expect(name.tail, tag).toBeUndefined()
                expect(name.size, tag).toBeLessThan(nameSize)
                expect(iastW(name.size), tag).toBeLessThanOrEqual(room + 1e-9)
                seen.scaled++
              } else {
                expect(iastW(MIN_CHART_FONT), tag).toBeGreaterThan(room)
                seen.none++
              }
              const l = sc.centre.find((t) => t.cls.startsWith('ctr-l'))!
              expect(l.text.startsWith('Lagna '), tag).toBe(true)
              if (style === 'east') expect(testTextWidth(l.text, l.size, 500), tag).toBeLessThanOrEqual(room + 1e-9)
              for (const t of sc.centre) expect(t.size, `${tag} ${t.cls}`).toBeGreaterThanOrEqual(MIN_CHART_FONT)
            }
          }
        }
      }
    }
    // every branch is exercised
    expect(Object.values(seen).every((n) => n > 0), JSON.stringify(seen)).toBe(true)
    // `Rāśi राशि` in East at the compact tier's 266 already (the review's case)
    const rasi = scene({ style: 'east', s: 266, centre: { key: 'D1', iast: VARGA_IAST.D1.iast, deva: VARGA_IAST.D1.deva, lagna: 'Lagna Cn 19°24′', lagnaShort: 'Lagna Cn' }, tw: testTextWidth })
    expect(rasi.centre.find((t) => t.cls.startsWith('ctr-name'))!.tail?.text).toBe('राशि')
  })

  // issue U2-q1 (minor): East's centre lagna line was scaled in quarter-pixel steps (`floor(11 · room / w · 4) / 4`), so
  // it landed on 10.25, 10.5 or 10.75 px, off DESIGN §2.2's scale, beside another chart's 11 px line (the e2e chart's D9
  // `Lagna Vi 17°46′` at 10.5 px at the 1280 workspace). The rule over generated births, every edge the app draws a
  // centre at (S and up), lagna and Candra, Latin and Devanagari labels, DPR 1 and 2: the line is the full line at
  // 11 or 10 px where it fits at one of them (the larger), else the short line at 11 or 10, never a size between steps.
  it('property over 200 seeded births: East’s centre lagna line is set on a DESIGN §2.2 step, 11 or 10 px, the full line first (issue U2-q1)', () => {
    let a = 5
    const rnd = (): number => {
      a = (a * 48271) % 2147483647
      return a / 2147483647
    }
    const sizes = new Map<string, number>()
    for (const b of seededBirths(20261213, 200)) {
      const chart = computeChart(b, mergeCalcSettings({}))
      const from = rnd() < 0.3 ? ('moon' as const) : ('lagna' as const)
      const varga = SHODASA[Math.floor(rnd() * SHODASA.length)]!
      const script = rnd() < 0.3 ? ('hi' as const) : ('en' as const)
      const s = 216 + Math.floor(rnd() * 484)
      const dpr = rnd() < 0.5 ? 1 : 2
      const set = chartTokenSet(chart, varga, from, D)!
      const lg = centreLagna(set, 'east', from, script, 'latin')
      const sc = scene({ style: 'east', s, dpr, set, chart, centre: { key: 'D1', iast: 'Rāśi', deva: null, ...lg }, tw: testTextWidth })
      const l = sc.centre.find((t) => t.cls.startsWith('ctr-l'))!
      const tag = `${b.name} ${varga} ${from} ${script} s=${s} dpr=${dpr}: "${l.text}" at ${l.size}`
      const room = s / 3 - 9
      expect([11, 10], tag).toContain(l.size)
      const fits = (text: string, at: number): boolean => testTextWidth(text, at, 500) <= room
      const want = fits(lg.lagna, 11) ? [lg.lagna, 11] : fits(lg.lagna, 10) ? [lg.lagna, 10] : fits(lg.lagnaShort ?? lg.lagna, 11) ? [lg.lagnaShort, 11] : [lg.lagnaShort, 10]
      expect([l.text, l.size], tag).toEqual(want)
      expect(testTextWidth(l.text, l.size, 500), tag).toBeLessThanOrEqual(room + 1e-9)
      sizes.set(`${l.text === lg.lagna ? 'full' : 'short'} ${l.size}`, (sizes.get(`${l.text === lg.lagna ? 'full' : 'short'} ${l.size}`) ?? 0) + 1)
    }
    // the full line at both steps and the short line are all generated
    expect([...sizes.keys()].sort(), JSON.stringify([...sizes])).toEqual(expect.arrayContaining(['full 10', 'full 11', 'short 11']))
  })

  // issue U2-q1 (minor): "Show as table" and the chip popover listed a house's bodies in the canonical order (Su Mo Ma
  // Me Ju Ve Sa Ra Ke, chartTokenSet's) while the cell draws As first, then by degree under the default `longitude`
  // order (the e2e chart's D1 house 6: `Ra MaR / JuR SaR`, the popover `MaR JuR SaR Ra`). The rule over generated
  // births with transit overlays, every style, both orders: each house's `cellTokens` (the table's row, the popover's
  // list, the spoken house) is the cell's drawn reading order, natal then transit, a chip's folded bodies in its place.
  it('property over 200 seeded births: a house’s bodies in the table, the popover and the spoken house are in its cell’s drawn order (issue U2-q1)', () => {
    let a = 17
    const rnd = (): number => {
      a = (a * 48271) % 2147483647
      return a / 2147483647
    }
    const trs = seededBirths(20261215, 6).map((b) => computeChart(b, mergeCalcSettings({})))
    let houses = 0
    let differs = 0
    for (const b of seededBirths(20261214, 200)) {
      const chart = computeChart(b, mergeCalcSettings({}))
      const style = STYLES[Math.floor(rnd() * STYLES.length)]!
      const order = rnd() < 0.75 ? ('longitude' as const) : ('canonical' as const)
      const transit = rnd() < 0.4 ? trs[Math.floor(rnd() * trs.length)]! : null
      const varga = rnd() < 0.5 ? ('D1' as const) : SHODASA[Math.floor(rnd() * SHODASA.length)]!
      const s = 270 + Math.floor(rnd() * 430)
      const dpr = rnd() < 0.5 ? 1 : 2
      const set = chartTokenSet(chart, varga, 'lagna', D, NO_OPTIONAL_GROUPS, transit)!
      const sc = scene({ style, s, dpr, set, chart, order, tw: testTextWidth })
      const tag = `${b.name} ${style} ${varga} ${order}${transit ? ' +transit' : ''} s=${s} dpr=${dpr}`
      const spoken = chartText(set, order)
      for (let sign = 1; sign <= 12; sign++) {
        const drawn = sc.tokens.filter((t) => t.sign === sign).flatMap((t) => (t.chip ? [...t.chip.hidden] : [t.id]))
        const listed = cellTokens(set, sign, order)
        expect(listed.map((t) => t.id), `${tag} sign ${sign}`).toEqual(drawn)
        const h = houseOfSign(sign, set.lagnaSign)
        const tail = spoken[h - 1]!.split('; ').slice(1).join('; ')
        if (listed.length) expect(tail, `${tag} house ${h} spoken`).toBe(listed.map((t) => t.spoken).join(', '))
        const canon = [...set.tokens, ...set.transit].filter((t) => t.sign === sign).map((t) => t.id)
        if (canon.join() !== drawn.join()) differs++
        houses++
      }
    }
    expect(houses).toBe(2400)
    // the canonical list and the drawn order differ often (the defect the rule closes)
    expect(differs).toBeGreaterThan(100)
    // ChartView's drawing, table, popover and spoken list read `cellTokens` / `chartText` under the one order it computes
    // from the display's (`cellOrder`, SCOPE C80), never the set's canonical lists filtered by sign nor the setting itself
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    expect(view).not.toMatch(/\[\.\.\.set\.tokens, \.\.\.set\.transit\]\.filter\(\(t\) => t\.sign ===/)
    expect(view).toMatch(/const order = cellOrder\(chart, display\.labels\.order\)/)
    expect(view.match(/display\.labels\.order/g)).toHaveLength(1)
    expect(view).toMatch(/const toks = cellTokens\(set, sign, props\.order\)/)
    expect(view).toMatch(/popBodies = popOn \? cellTokens\(set, popOn\.sign, order\)/)
    expect(view).toMatch(/chartText\(set, order\)/)
    expect(view).toMatch(/houseLabel\(set, h, order\)/)
    expect(view).toMatch(/<ChartTable set=\{set\} order=\{order\} basis=\{basis\}/)
    expect(view).toMatch(/\n {6}order,\n {6}markerLetters/)
  }, 120000)

  // SCOPE C80 (S17's request, IN-bhavesha §11; U2 §2 Unknown birth time), widened by C100 to every chart card: the
  // Candra lagna chart of an unknown time listed each cell by the working moment's degrees, an order the birth day can
  // reverse. On 23 Aug 1987 in Chennai the Sun passes Venus: Venus stands first at 04:52 (CHART1), the Sun at noon (the
  // unknown time's working moment), so bhāva 2 read `Su Ve Ma Me` beside the Bhāveśa web's `Su Ma Me Ve` (S17's T-EQ).
  // Under an unknown time the cells of the D1, the Candra lagna chart and every varga now list the grahas in graha
  // order, each titled with that basis: the drawing, the houses' names and the house list, "Show as table" and the
  // chip's list. A known time keeps the setting's order.
  it('C80, C100: every chart of an unknown time (D1, Candra lagna, vargas) lists each cell’s grahas in graha order, titled `graha order: birth time unknown`; a known time keeps the setting’s order', async () => {
    const ut = computeChart(
      { name: 'E2E Time bar unknown time', dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    expect(ut.unknownTime).toBeDefined()
    expect(GRAHA_ORDER_TITLE).toBe('graha order: birth time unknown')
    expect([inGrahaOrder(ut), inGrahaOrder(c1)]).toEqual([true, false])
    for (const o of ['longitude', 'canonical'] as const) {
      expect(cellOrder(ut, o), o).toBe('canonical')
      expect(cellOrder(c1, o), o).toBe(o)
    }
    const set = chartTokenSet(ut, 'D1', 'moon', D)!
    const sign2 = signOfHouse(2, set.lagnaSign)
    const pts = (ts: readonly { point: string | null }[]): (string | null)[] => ts.map((t) => t.point)
    // the defect: under the default degree order the cell read the working moment's `Su Ve Ma Me`
    expect(D.labels.order).toBe('longitude')
    expect(pts(cellTokens(set, sign2, D.labels.order))).toEqual(['Su', 'Ve', 'Ma', 'Me'])
    // which the day reverses: at 04:52 the same day Venus stands before the Sun in that sign
    expect(pts(cellTokens(chartTokenSet(c1, 'D1', 'lagna', D)!, sign2, 'longitude')).filter((p) => p === 'Su' || p === 'Ve')).toEqual(['Ve', 'Su'])
    const order = cellOrder(ut, D.labels.order)
    expect(pts(cellTokens(set, sign2, order))).toEqual(['Su', 'Ma', 'Me', 'Ve'])
    expect(houseLabel(set, 2, order)).toMatch(/; Sun [^;]*, Mars [^;]*, Mercury [^;]*, Venus [^;]*$/)
    // the same sign in the D1 counted from the Lagna: the same order (C100), its house the Lagna chart's
    const lagnaSet = chartTokenSet(ut, 'D1', 'lagna', D)!
    expect(pts(cellTokens(lagnaSet, sign2, order).filter((t) => !t.as))).toEqual(['Su', 'Ma', 'Me', 'Ve'])
    // the drawing packs the same order in each style (the keyboard steps the scene's tokens in it)
    for (const style of STYLES) {
      for (const [st, tag] of [[set, 'moon'], [lagnaSet, 'lagna']] as const) {
        const sc = scene({ style, s: 324, dpr: 2, set: st, chart: ut, order })
        expect(sc.tokens.filter((t) => t.sign === sign2 && !t.as).flatMap((t) => (t.chip ? [...t.chip.hidden] : [t.id])), `${style} ${tag}`).toEqual(['Su', 'Ma', 'Me', 'Ve'])
      }
    }

    // ChartView: the drawn tokens, their titles, the houses' names and descriptions, and the house list, in the D1
    // from the Moon and from the Lagna and in a varga (the D9)
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El; ChartTable: (p: Record<string, unknown>) => El; ChipPopover: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const render = (chart: ChartResult, varga: VargaKey, reference: 'lagna' | 'moon', style: (typeof STYLES)[number]): string => {
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      try {
        const el = createElement(cv.ChartView, { chart, varga, chartId: `c80-${style}-${varga}-${reference}`, title: 'Rāśi', reference })
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: { ...D, chartStyle: style } }, children: el }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
    const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const reordered = new Set<string>()
    for (const [varga, reference] of [['D1', 'moon'], ['D1', 'lagna'], ['D9', 'lagna']] as const) {
      const vs = chartTokenSet(ut, varga, reference, D)!
      for (const style of STYLES) {
        const at = `${varga} ${reference} ${style}`
        const html = render(ut, varga, reference, style)
        const groups = [...html.matchAll(/<g class="lbl[^"]*" data-kind="natal" data-point="(\w+)" data-id="\w+" data-sign="(\d+)">(<title>([^<]*)<\/title>)?/g)]
        const grahas = groups.filter((m) => GRAHAS.includes(m[1]!))
        expect(grahas.length, at).toBe(9)
        if (varga === 'D1') expect(grahas.filter((m) => Number(m[2]) === sign2).map((m) => m[1]), at).toEqual(['Su', 'Ma', 'Me', 'Ve'])
        // each cell draws its grahas in graha order, whatever their degrees
        for (let sign = 1; sign <= 12; sign++) {
          const drawn = grahas.filter((m) => Number(m[2]) === sign).map((m) => m[1]!)
          expect(drawn, `${at} sign ${sign}`).toEqual([...drawn].sort((a, b) => GRAHAS.indexOf(a) - GRAHAS.indexOf(b)))
          const byDeg = pts(cellTokens(vs, sign, 'longitude').filter((t) => t.point !== null && GRAHAS.includes(t.point)))
          if (byDeg.join() !== drawn.join()) reordered.add(`${varga} ${reference}`)
        }
        // every graha states the basis in its title; the Lagna does not
        expect(new Set(grahas.map((m) => m[4])), at).toEqual(new Set([GRAHA_ORDER_TITLE]))
        expect(groups.filter((m) => m[1] === 'As').map((m) => m[4] ?? null), at).toEqual(reference === 'lagna' ? [null] : [])
        // each house that holds a graha is named in that order and described by the basis; an empty one is not
        const hits = [...html.matchAll(/<polygon class="cell-hit"[^>]*data-hit="(\d+)"[^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/polygon>/g)]
        expect(hits, at).toHaveLength(12)
        for (const [, sign, aria, inner] of hits) {
          const held = vs.tokens.some((t) => t.sign === Number(sign) && t.kind === 'natal' && !t.as && t.point !== null)
          expect(aria, `${at} sign ${sign}`).toBe(houseLabel(vs, houseOfSign(Number(sign), vs.lagnaSign), order).replace(/'/g, '&#x27;'))
          expect(inner, `${at} sign ${sign}`).toBe(held ? `<title>${GRAHA_ORDER_TITLE}</title>` : '')
        }
        // the house list: twelve houses in that order, then the basis once
        const list = /<ol class="visually-hidden"[^>]*>(.*?)<\/ol>/.exec(html)?.[1] ?? ''
        const items = [...list.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]!.replace(/&#x27;/g, "'"))
        expect(items, at).toEqual([...chartText(vs, order), GRAHA_ORDER_SPOKEN])
      }
    }
    // the case is not vacuous: in each of the three charts some cell's degree order differs from graha order
    expect([...reordered].sort()).toEqual(['D1 lagna', 'D1 moon', 'D9 lagna'])
    // a known time's charts: the setting's order, no basis anywhere
    for (const [varga, reference] of [['D1', 'moon'], ['D1', 'lagna'], ['D9', 'lagna']] as const) {
      const html = render(c1, varga, reference, 'north')
      expect(html, `${varga} ${reference}`).not.toContain('graha order')
      expect(html, `${varga} ${reference}`).not.toContain(GRAHA_ORDER_SPOKEN)
    }
    // "Show as table" and the chip's list: the same order, each graha titled, the table's caption saying the basis
    const table = renderToStaticMarkup(createElement(cv.ChartTable, { set, order, basis: GRAHA_ORDER_TITLE, numbers: null, notComputed: false, W: 400, numerals: 'latin', letters: { R: 'R', C: 'C' }, title: 'Candra lagna' }))
    expect(table).toContain(`<caption class="visually-hidden">Candra lagna. ${GRAHA_ORDER_SPOKEN}</caption>`)
    const rowOf = (html: string, h: number): string => [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1]!).filter((r) => new RegExp(`^<t[hd][^>]*>${h}<`).test(r))[0] ?? ''
    const abbrs = (html: string): string[] => [...html.matchAll(/<span class="ct-tok[^"]*" title="([^"]*)"><b[^>]*>([^<]*)<\/b>/g)].map((m) => `${m[2]}|${m[1]}`)
    expect(abbrs(rowOf(table, 2))).toEqual(['Su', 'Ma', 'Me', 'Ve'].map((p) => `${p}|${GRAHA_ORDER_TITLE}`))
    const pop = renderToStaticMarkup(
      createElement(cv.ChipPopover, {
        popRef: createRef(),
        svgRef: createRef(),
        headId: 'pop-h',
        anchor: { x0: 0, y0: 0, x1: 10, y1: 10 },
        house: '2',
        signIast: signName(sign2 - 1, 'iast'),
        lagnaVaries: set.lagnaVaries,
        bodies: cellTokens(set, sign2, order),
        basis: GRAHA_ORDER_TITLE,
        numerals: 'latin',
        letters: { R: 'R', C: 'C' },
        onClose: () => undefined,
        onFocusLost: () => undefined,
      }),
    )
    expect(abbrs(pop)).toEqual(['Su', 'Ma', 'Me', 'Ve'].map((p) => `${p}|${GRAHA_ORDER_TITLE}`))
    // with the setting's order and no basis, the table titles no graha
    const plain = renderToStaticMarkup(createElement(cv.ChartTable, { set: chartTokenSet(c1, 'D1', 'moon', D)!, order: 'longitude', numbers: null, notComputed: false, W: 400, numerals: 'latin', letters: { R: 'R', C: 'C' }, title: 'Candra lagna' }))
    expect(plain).not.toContain('graha order')
  }, 60000)

  // Port-C wave 4 review 1 (U2 §2): C100 put the D1's transit band in the natal chart's graha order under an unknown
  // birth time, while the Transit view's SAV strip beside it (`savStrip`, under the setting) listed the same transits by
  // degree: for a 1987-08-23 Chennai birth of unknown time and the transit of 2026-12-14 12:00 UT, sign 5 read `Ma Ju` in
  // the band and `Ju Ma` in the strip. The band's places are the transit instant's, a time the user gave, so it keeps the
  // setting's order (`transitOrder`); the natal tokens keep graha order. Transits at three instants, both orders.
  it('C80: the transit band of an unknown-time chart keeps the setting’s order, so each SAV cell lists its sign’s transits as the D1 band draws them', () => {
    const ut = computeChart(
      { name: 'E2E Time bar unknown time', dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    expect(inGrahaOrder(ut)).toBe(true)
    const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
    const band = (set: ChartTokenSet, sign: number, order: 'longitude' | 'canonical'): (string | null)[] => cellTokens(set, sign, order).flatMap((t) => (t.kind === 'transit' ? [t.point] : []))
    let compared = 0
    const byDegree = new Set<string>()
    for (const [year, month, day] of [
      [2026, 12, 14],
      [2026, 12, 1],
      [2027, 3, 1],
    ] as const) {
      const tr = computeChart({ name: 'Transit', dateTime: { year, month, day, hour: 12, minute: 0, second: 0 }, place: { name: 'UTC', lat: 0, lon: 0, elevation: 0, tz: 'UTC' }, timeMode: 'zone' }, mergeCalcSettings({}))
      for (const o of ['longitude', 'canonical'] as const) {
        const set = chartTokenSet(ut, 'D1', 'lagna', { ...D, labels: { ...D.labels, order: o } }, NO_OPTIONAL_GROUPS, tr)!
        expect(set.transitOrder, o).toBe(o)
        // the natal tokens stay in graha order (C80, C100), whatever the setting
        const order = cellOrder(ut, o)
        expect(order).toBe('canonical')
        const sc = scene({ style: 'north', s: 400, dpr: 2, set, chart: ut, order })
        for (const c of savStrip(ut, tr, o)) {
          const sign = c.sign + 1
          const at = `${year}-${month}-${day} ${o} sign ${sign}`
          expect(band(set, sign, order), at).toEqual(c.bodies)
          // the drawing packs the band so, a chip's folded tokens in their place
          const drawn = sc.tokens.filter((t) => t.sign === sign).flatMap((t) => (t.chip ? [...t.chip.hidden] : [t.id])).filter((id) => id.startsWith('t:'))
          expect(drawn, at).toEqual(c.bodies.map((p) => `t:${p}`))
          const natal = cellTokens(set, sign, order).flatMap((t) => (t.kind === 'natal' && t.point !== null && GRAHAS.includes(t.point) ? [t.point] : []))
          expect(natal, at).toEqual([...natal].sort((a, b) => GRAHAS.indexOf(a) - GRAHAS.indexOf(b)))
          if (o === 'longitude' && c.bodies.join() !== [...c.bodies].sort((a, b) => GRAHAS.indexOf(a) - GRAHAS.indexOf(b)).join()) byDegree.add(at)
          compared++
        }
      }
    }
    expect(compared).toBe(72)
    // not vacuous: the review's cells list their transits by degree, against graha order
    expect([...byDegree]).toEqual(expect.arrayContaining(['2026-12-14 longitude sign 5', '2026-12-14 longitude sign 8', '2026-12-1 longitude sign 5', '2027-3-1 longitude sign 10']))
    const dec14 = computeChart({ name: 'Transit', dateTime: { year: 2026, month: 12, day: 14, hour: 12, minute: 0, second: 0 }, place: { name: 'UTC', lat: 0, lon: 0, elevation: 0, tz: 'UTC' }, timeMode: 'zone' }, mergeCalcSettings({}))
    expect(band(chartTokenSet(ut, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, dec14)!, 5, cellOrder(ut, D.labels.order))).toEqual(['Ju', 'Ma'])
  }, 60000)

  // Port-C wave 4 review 2 (U2 §2): with the band in the setting's order, the Transit view's D1 of an unknown-time chart
  // still ended its house list and its table's caption with `Occupants are listed in graha order, as the birth time is
  // unknown.`, while house 1 listed `transit Mercury …, transit Sun …` by degree. Where a band is drawn the sentence now
  // states the natal grahas' basis and the band's order in the setting's words; without one, the plain basis.
  it('C80: a chart with a transit band states the natal grahas’ basis and the band’s order once, in its house list and its table’s caption', async () => {
    const ut = computeChart(
      { name: 'E2E Time bar unknown time', dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const tr = computeChart({ name: 'Transit', dateTime: { year: 2026, month: 12, day: 14, hour: 12, minute: 0, second: 0 }, place: { name: 'UTC', lat: 0, lon: 0, elevation: 0, tz: 'UTC' }, timeMode: 'zone' }, mergeCalcSettings({}))
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El; ChartTable: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const WORDS = { longitude: 'by degree', canonical: 'Sun to Ketu' } as const
    for (const o of ['longitude', 'canonical'] as const) {
      const d: DisplaySettings = { ...D, labels: { ...D.labels, order: o } }
      const banded = chartTokenSet(ut, 'D1', 'lagna', d, NO_OPTIONAL_GROUPS, tr)!
      const plain = chartTokenSet(ut, 'D1', 'lagna', d)!
      const said = `The natal grahas are listed in graha order, as the birth time is unknown; the transits ${WORDS[o]}.`
      expect(grahaOrderSpoken(banded), o).toBe(said)
      expect(grahaOrderSpoken(plain), o).toBe(GRAHA_ORDER_SPOKEN)
      const order = cellOrder(ut, o)
      // the drawn chart: its house list ends with the band's sentence once, never the plain basis
      const render = (transit: ChartResult | null): string => {
        vi.stubGlobal('window', { devicePixelRatio: 2 })
        try {
          const el = createElement(cv.ChartView, { chart: ut, varga: 'D1', chartId: `c80-band-${o}-${transit ? 'band' : 'none'}`, title: 'Rāśi', reference: 'lagna', transit, forceOverlay: true })
          return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: d }, children: el }))
        } finally {
          vi.unstubAllGlobals()
        }
      }
      for (const [transit, want] of [[tr, said], [null, GRAHA_ORDER_SPOKEN]] as const) {
        const html = render(transit)
        const list = /<ol class="visually-hidden"[^>]*>(.*?)<\/ol>/.exec(html)?.[1] ?? ''
        const items = [...list.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]!.replace(/&#x27;/g, "'"))
        const set = transit ? banded : plain
        expect(items, `${o} ${transit ? 'band' : 'none'}`).toEqual([...chartText(set, order), want])
        expect(html.split(want).length - 1, `${o} ${transit ? 'band' : 'none'}: said once`).toBe(1)
        if (transit) expect(html, o).not.toContain(GRAHA_ORDER_SPOKEN)
      }
      // "Show as table": the caption says the same
      const table = renderToStaticMarkup(createElement(cv.ChartTable, { set: banded, order, basis: GRAHA_ORDER_TITLE, numbers: null, notComputed: false, W: 400, numerals: 'latin', letters: { R: 'R', C: 'C' }, title: 'Rāśi' }))
      expect(table, o).toContain(`<caption class="visually-hidden">Rāśi. ${said}</caption>`)
      const bare = renderToStaticMarkup(createElement(cv.ChartTable, { set: plain, order, basis: GRAHA_ORDER_TITLE, numbers: null, notComputed: false, W: 400, numerals: 'latin', letters: { R: 'R', C: 'C' }, title: 'Rāśi' }))
      expect(bare, o).toContain(`<caption class="visually-hidden">Rāśi. ${GRAHA_ORDER_SPOKEN}</caption>`)
    }
    // not vacuous: by degree, house 1 lists the transit Mercury before the transit Sun, against graha order
    const house1 = chartText(chartTokenSet(ut, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, tr)!, cellOrder(ut, D.labels.order))[0]!
    expect(D.labels.order).toBe('longitude')
    expect(house1).toMatch(/transit Mercury [^,]*, transit Sun /)
  }, 60000)

  // Port-C wave 3 review 2: South's full diagonal runs through its cell's centre and struck through the As of CHART1's
  // Pisces (shell-south-marker-full-diagonal); display §5.3 draws text over it with a halo, this design cuts the line
  // round the text with the knock-out windows instead
  it('the South full diagonal is cut round the text it crosses: each token, numeral and furniture ink it meets lies in a window of its mask; the corner slash meets none (U2 §5 deviation 24)', async () => {
    // the line's centre segment against a box grown by the stroke's half on every side (Liang–Barsky): a square
    // grown box holds the stroke's round reach, so a box the stroke touches is never missed
    const meets = (l: Scene['lagnaLines'][number], half: number, b: Box): boolean => {
      let t0 = 0
      let t1 = 1
      const dx = l.x2 - l.x1
      const dy = l.y2 - l.y1
      const sides = [[-dx, l.x1 - (b.x0 - half)], [dx, b.x1 + half - l.x1], [-dy, l.y1 - (b.y0 - half)], [dy, b.y1 + half - l.y1]] as const
      for (const [p, q] of sides) {
        if (p === 0) {
          if (q < 0) return false
          continue
        }
        const r = q / p
        if (p < 0) t0 = Math.max(t0, r)
        else t1 = Math.min(t1, r)
        if (t0 > t1) return false
      }
      return true
    }
    const HALF = 0.5 // chart.css `.lagna-mark`: 1 px
    const holds = (k: { x: number; y: number; w: number; h: number }, b: Box): boolean =>
      k.x <= b.x0 - KO_PAD + 1e-9 && k.y <= b.y0 - KO_PAD + 1e-9 && k.x + k.w >= b.x1 + KO_PAD - 1e-9 && k.y + k.h >= b.y1 + KO_PAD - 1e-9
    const withMarker = (m: DisplaySettings['south']['lagnaMarker']): DisplaySettings => ({ ...D, south: { ...D.south, lagnaMarker: m } })
    const charts = [c1, ...seededBirths(20261216, 20).map((b) => computeChart(b, mergeCalcSettings({})))]
    let crossed = 0
    const cutWhat: string[] = []
    for (const [i, chart] of charts.entries()) {
      for (const varga of ['D1', 'D9'] as const) {
        for (const [s, dpr] of [[202, 2], [270, 1], [400, 2], [520, 1]] as const) {
          // the full diagonal's exact ends (SCOPE C100: display §5.3's `/`, (x, y + 95)–(x + 95, y)), each ½ px inside
          // the lagna cell's lines, the cell's corner read from the corner slash's ends ((x0 + d, y0 + ½)–(x0 + ½, y0 + d))
          const [slash] = hostScene({ chart, varga, d: withMarker('corner-slash'), style: 'south', s, dpr }).lagnaLines
          const [diagonal] = hostScene({ chart, varga, d: withMarker('full-diagonal'), style: 'south', s, dpr }).lagnaLines
          const [x0, y0, cs] = [slash!.x2 - 0.5, slash!.y1 - 0.5, s / 4]
          expect(diagonal, `chart ${i} ${varga} s=${s}`).toEqual({ x1: x0 + 0.5, y1: y0 + cs - 0.5, x2: x0 + cs - 0.5, y2: y0 + 0.5 })
          for (const m of ['full-diagonal', 'corner-slash'] as const) {
            const tag = `chart ${i} ${varga} s=${s} dpr=${dpr} ${m}`
            const sc = hostScene({ chart, varga, d: withMarker(m), style: 'south', s, dpr })
            expect(sc.lagnaLines, tag).toHaveLength(m === 'full-diagonal' ? 1 : 2)
            const inks = [
              ...sc.tokens.map((t) => ({ what: `token ${t.id}`, b: t.ink })),
              ...[...sc.numerals, ...sc.furniture].map((n) => ({ what: `${n.cls} ${n.text}`, b: textInkBox(n, 400, interAny, fallbackInk) })),
            ]
            const rects = sc.ko.flatMap((k) => (k.k === 'rect' ? [k] : []))
            for (const l of sc.lagnaLines) {
              for (const { what, b } of inks.filter((q) => meets(l, HALF, q.b))) {
                // the corner slash keeps to its corner: it meets no ink, so it is drawn whole
                expect(m, `${tag}: the ${m} meets ${what}`).toBe('full-diagonal')
                expect(rects.some((k) => holds(k, b)), `${tag}: ${what} crossed outside every window`).toBe(true)
                crossed++
                if (i === 0 && varga === 'D1') cutWhat.push(`${s} ${what}`)
              }
            }
          }
        }
      }
    }
    // the case is not vacuous: the `/` crosses the Moon in CHART1's Pisces at every size (the `\` crossed its As)
    expect(cutWhat).toEqual([202, 270, 400, 520].map((s) => `${s} token Mo`))
    expect(crossed).toBeGreaterThan(charts.length)

    // ChartView masks the full diagonal with those windows (none round the line itself), and draws the corner slash and
    // North's bars whole
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartView: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const render = (style: (typeof STYLES)[number], m: DisplaySettings['south']['lagnaMarker']): string => {
      vi.stubGlobal('window', { devicePixelRatio: 2 })
      try {
        const el = createElement(cv.ChartView, { chart: c1, varga: 'D1', chartId: `lgk-${style}-${m}`, title: 'Rāśi', reference: 'lagna' })
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: { ...withMarker(m), chartStyle: style } }, children: el }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
    const marks = (html: string): string[] => [...html.matchAll(/<line class="lagna-mark[^"]*"[^>]*>/g)].map((x) => x[0])
    const diag = render('south', 'full-diagonal')
    const [line] = marks(diag)
    const id = /mask="url\(#([^)]+)\)"/.exec(line ?? '')?.[1]
    expect(marks(diag)).toHaveLength(1)
    expect(id).toBeDefined()
    const body = new RegExp(`<mask id="${id}"[^>]*>(.*?)</mask>`).exec(diag)?.[1] ?? ''
    expect(body.startsWith('<rect x="0" y="0"')).toBe(true)
    expect(body).toContain('fill:#000')
    expect(body).not.toContain('<polygon')
    for (const [style, m] of [['south', 'corner-slash'], ['north', 'full-diagonal']] as const) {
      const html = render(style, m)
      expect(marks(html).length, `${style} ${m}`).toBe(2)
      for (const l of marks(html)) expect(l, `${style} ${m}`).not.toContain('mask=')
    }
  }, 60000)

  // issues U2-w2r-8, -9: the table's sign column read `Sign` beside `Bhāva`; the heading's Devanagari was tagged `sa`
  // and the legend's `hi` (DESIGN I8: `sa-Deva`)
  it('the chart table heads its columns Bhāva and Rāśi in IAST; Devanagari runs are tagged sa-Deva, never sa or hi', () => {
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    const sym = readFileSync(join('src/renderer/src/components', 'chartSymbols.tsx'), 'utf8')
    for (const [name, src] of [['ChartView', view], ['chartSymbols', sym]] as const) {
      expect(src, name).not.toMatch(/lang=["'](sa|hi)["']|lang: ["'](sa|hi)["']|\? ["']hi["'] :/)
    }
    expect(view).toMatch(/<th scope="col">\s*<span lang="sa-Latn">Bhāva<\/span>\s*<\/th>\s*<th scope="col">\s*<span lang="sa-Latn">Rāśi<\/span>\s*<\/th>/)
    expect(view).not.toMatch(/>Sign</)
    expect(view).toMatch(/<span className="deva" lang="sa-Deva">/)
  })

  // QA w2r U2-q2 (W18 at the line): under the Devanagari labels "Show as table" drew one row's rules at two depths (an
  // open sign's `चं` at 0.42em, 5.04 px; an open degree in the token beside it at 3 px, 2 CSS px higher: 16 Mar 1980
  // row 9, 3 Mar row 5), and the caption its Devanagari marks a device pixel under its house counts (0.42em of 12.1 px
  // against 11). The marks of each line sit in different parents or at two sizes, so the line is one `.vy-line`
  // (base.css): it takes the depth once at its own size and every mark inherits it. The e2e reads each line's rules on
  // one device row (charts.mjs `lineRowFaults`); chart.css declares no depth of its own.
  // Updated (QA w2r U2-q3 159, polish): with the line at each row's bodies cell, one table drew a row of Latin marks at
  // 3 px and a row holding `चं` at 5.04, 2 CSS px apart down one column (houses 3 and 9). The requirement is one depth
  // per table, as Jaimini's Upagraha tables take one: the table's body is the line (`tbody`), no cell is, and the chip's
  // list is one line likewise (its marks at three sizes: the sign's abbreviation, a 10 px letter, a 1.1em Devanagari
  // degree). The e2e reads every rule of a table at one depth (charts.mjs `tableDepthFaults`).
  it('the table’s body, the chip’s list and the caption are each one varies line (.vy-line, W18); chart.css sets no depth', () => {
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    expect(view).toMatch(/<tbody className="vy-line">\s*\{Array\.from\(\{ length: 12 \}/)
    expect(view).not.toMatch(/<td className="vy-line">/)
    expect(view).toMatch(/<ul className="vy-line">\s*\{props\.bodies\.map/)
    // updated (U2 §1 `caption`: the line's last fit rung adds `tight`): the caption is a `.vy-line` at every rung
    expect(view).toMatch(/<span className=\{`cap vy-line\$\{fit === 2 \? ' tight' : ''\}`\}[^\n]*>\n\s*Lagna\{' '\}/)
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/--vy-offset\s*:/)
    expect(css).not.toMatch(/text-underline-offset:(?!\s*var\(--vy-offset\);)/)
  })

  // QA w2r U2-f5 (polish, owner-reported): the `lang` of an open Devanagari letter sat on its <sup>, and that of an open
  // Devanagari-numeral degree in the chip's list on its `.pop-deg` cell: parents of the mark, so base.css (whose depth
  // rule reads the mark and what is inside it) never saw the Devanagari, and both rules kept 3 px under W18's 0.42em
  // (static render U2-f5-tools: गुव's and ४°१९′'s rules at 3 px). Each run carries its own `lang`, on the element that is
  // the mark when open, and no second `lang` round it (base.css's 1.1em would compound). chart.css holds a superscript
  // letter at the run's 10 px and zero line-height, as when the `lang` sat on the <sup>.
  it('the table and the chip’s list: each Devanagari run carries its own lang, on the mark itself, once (W18)', async () => {
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartTable: (p: Record<string, unknown>) => El; ChipPopover: (p: Record<string, unknown>) => El }
    // the Overview step's unknown-time day: the Moon's combustion open; every sign held fixed, so that a letter or a
    // degree is marked alone, and Jupiter given an open R before a fixed C (each letter by its own key)
    const ut16 = computeChart(
      { name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    const base = chartTokenSet(ut16, 'D1', 'lagna', HI_LABELS)!
    const set: ChartTokenSet = {
      ...base,
      lagnaVaries: false,
      tokens: base.tokens.map((t) => ({ ...t, varies: false, ...(t.id === 'Ju' ? { retro: true, retroVaries: true, combust: true, combustVaries: false } : {}) })),
    }
    expect(set.tokens.find((t) => t.id === 'Mo')?.combustVaries).toBe(true)
    const letters = { R: 'व', C: 'अ' }
    const openDeg = set.tokens.filter((t) => t.kind === 'natal' && t.deg !== null && t.degVaries.dm)
    expect(openDeg.length, 'a degree open alone on the day').toBeGreaterThan(0)
    const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    for (const numerals of ['latin', 'devanagari'] as const) {
      const table = renderToStaticMarkup(createElement(cv.ChartTable, { set, order: HI_LABELS.labels.order, numbers: null, notComputed: false, W: 400, numerals, letters, title: 'D1' }))
      // one varies line, the body (the table takes one depth)
      expect([...table.matchAll(/class="vy-line"/g)].length, numerals).toBe(1)
      expect(table, numerals).toContain('<tbody class="vy-line">')
      // the superscript carries no lang; every letter in it carries its own, open or not
      const sups = [...table.matchAll(/<sup([^>]*)>(.*?)<\/sup>/g)]
      expect(sups.length, numerals).toBeGreaterThan(1)
      for (const [, attrs, inner] of sups) {
        expect(attrs, numerals).toBe('')
        const spans = [...inner!.matchAll(/<span([^>]*)>([^<]*)<\/span>/g)]
        expect(spans.length, inner).toBeGreaterThan(0)
        for (const [, a] of spans) expect(a, inner).toMatch(/ lang="sa-Deva"/)
      }
      // the open letters are the marks, in Devanagari: Jupiter's व (its अ fixed beside it) and the Moon's अ
      expect(table, numerals).toMatch(/<sup><span class="vy" lang="sa-Deva" title="Retrograde\. [^"]*">व<\/span><span lang="sa-Deva">अ<\/span><\/sup>/)
      expect(table, numerals).toMatch(/<sup><span class="vy" lang="sa-Deva" title="Combust\. [^"]*">अ<\/span><\/sup>/)
      // an open degree is its own run, marked and tagged on one element (Devanagari numerals only)
      for (const t of openDeg) {
        const deg = degreeText(t.deg, 'dm', numerals)
        expect(table, `${t.id} ${deg}`).toMatch(new RegExp(`<span class="num vy"${numerals === 'devanagari' ? ' lang="sa-Deva"' : ''} title="Degree\\. [^"]*">${esc(deg)}</span>`))
      }
      const pop = renderToStaticMarkup(
        createElement(cv.ChipPopover, {
          popRef: createRef(),
          svgRef: createRef(),
          headId: 'pop-h',
          anchor: { x0: 0, y0: 0, x1: 10, y1: 10 },
          house: '9',
          signIast: 'Kumbha',
          lagnaVaries: false,
          bodies: set.tokens.filter((t) => t.kind === 'natal'),
          numerals,
          letters,
          onClose: () => undefined,
          onFocusLost: () => undefined,
        }),
      )
      // the list is one varies line; a degree's cell carries no lang, its run does, and is the mark where it is open
      expect([...pop.matchAll(/class="vy-line"/g)].length, numerals).toBe(1)
      expect(pop, numerals).toContain('<ul class="vy-line">')
      expect(pop, numerals).not.toMatch(/class="pop-deg[^"]*" lang=/)
      for (const t of openDeg) {
        const deg = degreeText(t.deg, 'dm', numerals)
        expect(pop, `${t.id} ${deg}`).toMatch(new RegExp(`<span class="pop-deg num"><span class="vy"${numerals === 'devanagari' ? ' lang="sa-Deva"' : ''} title="Degree\\. [^"]*">${esc(deg)}</span></span>`))
      }
      for (const [, attrs] of pop.matchAll(/<sup([^>]*)>/g)) expect(attrs, numerals).toBe('')
      expect(pop, numerals).toMatch(/<sup><span class="vy" lang="sa-Deva" title="Retrograde\. [^"]*">व<\/span><span lang="sa-Deva">अ<\/span><\/sup>/)
    }
  })

  // Added (QA w2r reqU2-q1, major): on an unknown-time chart whose lagna is open, "Show as table" stated each house's sign
  // (Bhāva 1 = Mithuna … 12 = Vṛṣabha), and so the house of every body, as fact, while the caption above it dotted
  // `lord Me in 9 · Moon in 9`, the Grahas table its Bhāva, and the drawing said `House N (varies with birth time)`. An
  // open lagna makes every row's Rāśi the shared varies mark (W8, W16): dotted, titled with its fact then the unknown-time
  // title, said `(varies with birth time)` outside the IAST run; the chip's list's heading sign likewise (its dialog's
  // name). A fixed lagna marks neither (W8: never where it cannot vary). The e2e reads the same cells against the
  // engine's `lagna` key and their rules in pixels (charts.mjs `verifyChartTextVaries`).
  it('an open lagna marks every Rāśi of "Show as table" and the chip’s list’s heading sign; a fixed one marks none (W8, W16)', async () => {
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartTable: (p: Record<string, unknown>) => El; ChipPopover: (p: Record<string, unknown>) => El }
    const ut16 = computeChart(
      { name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
      mergeCalcSettings({}),
    )
    expect(ut16.indeterminate, 'the engine leaves the lagna open on the day').toContain('lagna')
    const esc = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const title = `Rāśi of this bhāva. ${VARIES_TITLE}`.replace(/'/g, '&#x27;')
    for (const disp of [D, HI_LABELS]) {
      const open = chartTokenSet(ut16, 'D1', 'lagna', disp)!
      expect(open.lagnaVaries, 'the D1 lagna open').toBe(true)
      const fixed: ChartTokenSet = { ...open, lagnaVaries: false }
      for (const numerals of ['latin', 'devanagari'] as const) {
        const tag = `${disp.labels.script} ${numerals}`
        const letters = disp.labels.script === 'hi' ? { R: 'व', C: 'अ' } : { R: 'R', C: 'C' }
        const html = (set: ChartTokenSet): string => renderToStaticMarkup(createElement(cv.ChartTable, { set, order: disp.labels.order, numbers: null, notComputed: false, W: 400, numerals, letters, title: 'D1' }))
        const names = Array.from({ length: 12 }, (_, i) => signName(signOfHouse(i + 1, open.lagnaSign) - 1, 'iast'))
        const t1 = html(open)
        const marked = [...t1.matchAll(/<td><span class="ct-rasi vy" lang="sa-Latn" title="([^"]*)">([^<]*)<\/span><span class="visually-hidden"> \(varies with birth time\)<\/span><\/td>/g)]
        expect(marked.map((m) => m[2]), `${tag}: every row's Rāśi marked, in house order`).toEqual(names)
        for (const m of marked) expect(m[1], tag).toBe(title)
        // the mark lies in the table's one varies line (its depth is the body's, W18)
        expect(t1.indexOf('<tbody class="vy-line">'), tag).toBeLessThan(t1.indexOf('ct-rasi'))
        const t0 = html(fixed)
        expect(t0, tag).not.toContain('ct-rasi')
        expect([...t0.matchAll(/<td><span lang="sa-Latn">([^<]*)<\/span><\/td>/g)].map((m) => m[1]), `${tag}: a fixed lagna's Rāśi plain`).toEqual(names)
        const pop = (lagnaVaries: boolean): string =>
          renderToStaticMarkup(
            createElement(cv.ChipPopover, {
              popRef: createRef(),
              svgRef: createRef(),
              headId: 'pop-h',
              anchor: { x0: 0, y0: 0, x1: 10, y1: 10 },
              house: '9',
              signIast: names[8],
              lagnaVaries,
              bodies: cellTokens(open, signOfHouse(9, open.lagnaSign), disp.labels.order),
              numerals,
              letters,
              onClose: () => undefined,
              onFocusLost: () => undefined,
            }),
          )
        expect(pop(true), tag).toMatch(new RegExp(`<span class="pop-sign vy" lang="sa-Latn" title="${esc(title)}">${esc(names[8]!)}</span><span class="visually-hidden"> \\(varies with birth time\\)</span></div>`))
        expect(pop(false), tag).toMatch(new RegExp(`<span class="pop-sign" lang="sa-Latn">${esc(names[8]!)}</span></div>`))
      }
    }
  })

  it('a transit is upright, as is every chart text: no faux italic of the upright Inter (-13)', () => {
    const css = readFileSync(join('src/renderer/src/styles', 'chart.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/font-style:\s*(italic|oblique)/)
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(view).not.toMatch(/italic|fontStyle/)
    const sc = scene({ style: 'north', s: 400, cap: 'none', transit: tr })
    for (const k of sc.ko) expect(Object.keys(k)).not.toContain('italic')
  })

  it('chart.css: the table’s and popover’s markers track like the drawing’s; the revealed toggle sits beside or above the frame with its ring (-7, -15)', () => {
    for (const sel of ['.chart-table .ct-tok sup', '.chart-popover .ct-tok sup']) expect(chartCssRule(sel), sel).toMatch(/letter-spacing: 0\.6px;/)
    // Added (w2r reqU2-f1): the run leads off its abbreviation as the chart's does (MK_LEAD_SUP, 1 px), a Devanagari run
    // by 2 px. With no lead a CSS underline (from the letter's box, where the chart's rule starts at the letter's ink)
    // met the abbreviation's ink: 0-1 device px after every Latin abbreviation; under the Devanagari table's 5.04 px
    // depth, at 1 px, it touched the foot of सू's ू and शु's ु, level with it (static render at DPR 2)
    for (const sel of ['.chart-table .ct-tok sup', '.chart-popover .ct-tok sup']) expect(chartCssRule(sel), sel).toMatch(new RegExp(`margin-left: ${MK_LEAD_SUP}px;`))
    for (const sel of ['.chart-table .ct-tok sup:has(> [lang])', '.chart-popover .ct-tok sup:has(> [lang])']) expect(chartCssRule(sel), sel).toMatch(/margin-left: 2px;/)
    // a Devanagari letter's own `lang` keeps the run's 10 px and zero line-height (base.css would set 1.1em and 1.5)
    for (const sel of ['.chart-table .ct-tok sup [lang]', '.chart-popover .ct-tok sup [lang]']) expect(chartCssRule(sel), sel).toMatch(/font-size: inherit;\s*line-height: inherit;/)
    expect(chartCssRule(".chart-tt-float[data-side='right']")).toMatch(/left: calc\(50% \+ var\(--chart-w, 100%\) \/ 2 \+ 6px\);/)
    expect(chartCssRule(".chart-tt-float[data-side='above']")).toMatch(/right: calc\(50% - var\(--chart-w, 100%\) \/ 2\);/)
    expect(chartCssRule('.chart-tt-float .chart-tt:focus')).toMatch(/outline: 2px solid var\(--accent\);/)
    // the floating toggle is never positioned over the stage (it follows it in the DOM, absolutely placed off the frame)
    expect(chartCssRule('.chart-tt-float')).not.toMatch(/(^|;|\s)(top|left|right|bottom):/)
  })

  // issue U2-cq1 popover: in a narrow tile the chip's list sat at its 180 px floor (an absolute box shrinks to fit its
  // stage), Ju's row wrapped `JuR` over `18°34′`, and each row's flex line set its name after its own token (17 px of
  // spread). The e2e measures the drawn list (verifyChipPopover); this pins the rules that make it one table.
  it('chart.css: the chip’s list is its own width and one grid that every row shares (token · degrees · name)', () => {
    const pop = chartCssRule('.chart-popover')
    expect(pop).toMatch(/width: max-content;/)
    expect(pop).toMatch(/max-width: min\(320px, calc\(100vw - 16px\)\);/)
    const ul = chartCssRule('.chart-popover ul')
    expect(ul).toMatch(/display: grid;/)
    // updated (review item 5: Ju's row wrapped `Guru (Bṛhaspati)`): the name column is max-content too, and no cell of
    // a row breaks; the dialog is the widest row's width, under its cap
    expect(ul).toMatch(/grid-template-columns: max-content max-content max-content;/)
    // each li keeps its box (the listitem and its aria-label) and lays its cells in the list's columns
    const li = chartCssRule('.chart-popover li')
    expect(li).toMatch(/display: grid;/)
    expect(li).toMatch(/grid-column: 1 \/ -1;/)
    expect(li).toMatch(/grid-template-columns: subgrid;/)
    expect(li).not.toMatch(/display: (flex|contents)/)
    for (const sel of ['.chart-popover .ct-tok', '.chart-popover .pop-deg', '.chart-popover .pop-nm']) expect(chartCssRule(sel), sel).toMatch(/white-space: nowrap;/)
    expect(chartCssRule('.chart-popover .pop-deg')).toMatch(/justify-self: end;/)
    // the list's degrees are their own cell, not the token's (ChartView renders TokenCell with noDeg there)
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    expect(view).toMatch(/<TokenCell t=\{t\} numerals=\{props\.numerals\} letters=\{props\.letters\} noDeg basis=\{props\.basis \?\? null\} \/>\s*<span className=\{`pop-deg num/)
  })

  // issue U2-cq1 heads: headings side by side share one baseline. The name's box is the Latin line's and its gloss's
  // (the reference renders' geometry); a Devanagari key adds no box of its own, so the Candra card's चं gives the box a
  // Latin key gives. The e2e measures the baselines (verifyCharts).
  // Updated (QA coh-q2, the compact tier's chips-mode `Navāṃśa` 0.5 px under its neighbours): the gloss's box was
  // base.css's `.deva` line (1.5, not the row's 1 this test assumed) and only a drawn gloss gave it, so a host that hid
  // the gloss for room moved its heading. A glossed name now carries the gloss's line box itself (an empty inline in the
  // gloss's face, size, weight and line-height, set in one place with the gloss's), adding no width and no text.
  it('chart.css: a glossed name carries its gloss’s line box, so a heading centres alike with or without the gloss; a Devanagari key sits on a zero line-height', () => {
    expect(chartCssRule('.chart-h .vname')).toMatch(/line-height: 1;/)
    const gloss = chartCssRule('.chart-h .vname .deva')
    const strut = chartCssRule(".chart-h .vname span[lang='sa-Latn']:has(+ .deva)::after")
    const prop = (body: string, p: string): string | undefined => new RegExp(`(?:^|[;\\s])${p}: ([^;]+);`).exec(body)?.[1]
    expect(prop(gloss, 'line-height')).toBe('1.5')
    for (const p of ['font-family', 'font-size', 'font-weight', 'line-height']) expect(prop(strut, p), p).toBe(prop(gloss, p))
    expect(prop(strut, 'content')).toBe("''")
    // no width, no text, no box of its own beyond the line it sits on
    for (const p of ['display', 'width', 'margin', 'margin-left', 'padding', 'position']) expect(prop(strut, p), p).toBeUndefined()
    expect(chartCssRule(".chart-h .vname b[lang='sa-Deva']")).toMatch(/line-height: 0;/)
  })

  // issue U2-w2r-7: three legends had drifted apart (chartSymbols' unused ChartLegend, the Overview's line, the Transit
  // view's D1 caption). One drawn legend, keyed by what the charts draw (`legendPlan` narrowed by `legendDrawn`).
  describe('the chart legend (chartSymbols ChartLegend): one drawn legend, keyed by what the charts draw', () => {
    // imported at run time: the node typecheck of the tests has no JSX (as planetTable.test.ts does)
    const CHART_SYMBOLS = '../../src/renderer/src/components/chartSymbols' + '.tsx'
    type Key = { key: string; text: string; swatch: unknown; words: unknown }
    type Z = { k: string; mk: number; superscript: boolean; marks: 'R' | 'RC'; arrows: boolean; dpr: number; sn?: number }
    type Input = { chart: ChartResult; slots: { varga: VargaKey; from: ChartFrom; chartId: string }[]; transit?: ChartResult | null; z: Z; deg: boolean; display: DisplaySettings; selection: unknown }
    type Mod = {
      chartLegendKeys: (o: Input) => Key[]
      ChartLegendView: (p: { keys: Key[]; style: string; sizeClass: string }) => ReturnType<typeof createElement>
      legendLines: (w: number[], gap: number, avail: number) => number[][]
      legendClassAt: (s: number, dpr: number) => Z
      legendClassOf: (p: { z: Z } | { edge: number; dpr?: number }, windowDpr: number) => Z
      legendRingSample: (sn: number | undefined) => { px: number; r: number; cx: number; w: number; base: number }
    }
    let mod = null as unknown as Mod
    beforeAll(async () => {
      mod = (await import(/* @vite-ignore */ CHART_SYMBOLS)) as Mod
    })
    const zOf = (s: number, dpr = 2): Z => {
      const z = sizeClass(s, dpr)
      return { k: z.k, mk: z.mk, superscript: z.superscript, marks: z.marks, arrows: z.arrows, dpr }
    }
    const slots = [{ varga: 'D1' as VargaKey, from: 'lagna' as ChartFrom, chartId: 'ov-D1' }]
    const html = (o: Partial<Input>): string => {
      const keys = mod.chartLegendKeys({ chart: c1, slots, z: zOf(324), deg: true, display: D, selection: null, ...o })
      return renderToStaticMarkup(createElement(mod.ChartLegendView, { keys, style: (o.display ?? D).chartStyle, sizeClass: (o.z ?? zOf(324)).k }))
    }
    const keysOf = (o: Partial<Input>): string[] => mod.chartLegendKeys({ chart: c1, slots, z: zOf(324), deg: true, display: D, selection: null, ...o }).map((k) => k.key)

    // SCOPE C100: the full diagonal is display §5.3's `/`; the legend's sample ran `\` with the chart until wave 4
    it('the South full-diagonal sample runs `/`, from its cell’s bottom-left corner to its top-right, as the chart draws it', () => {
      const south = (m: DisplaySettings['south']['lagnaMarker']): DisplaySettings => ({ ...D, chartStyle: 'south', south: { ...D.south, lagnaMarker: m } })
      const paths = (h: string): string[] => [...h.matchAll(/<path class="lg-slash[^"]*" d="([^"]*)"/g)].map((m) => m[1]!)
      const [d] = paths(html({ display: south('full-diagonal') }))
      // the sample's cell is the rect (.5, 1.5) 15 × 11: the line from (.5, 12.5) to (15.5, 1.5)
      expect(d).toBe('M.5 12.5 15.5 1.5')
      const sc = hostScene({ chart: c1, varga: 'D1', d: south('full-diagonal'), style: 'south', s: 324, dpr: 2 })
      const [l] = sc.lagnaLines
      expect([l!.x2 > l!.x1, l!.y2 < l!.y1]).toEqual([true, true])
      expect(paths(html({ display: south('corner-slash') }))).toEqual(['M4.5 1.5 .5 5.5M9 1.5 .5 10'])
    })

    it('an open mark on a fixed sign is in the legend as the chart draws it: grey over its dotted rule, "(time unknown)" (Wave 2A U2-f3 item 2)', () => {
      // Chennai 12 Mar 1980, time unknown: Mercury's sign and R are fixed, its C open by its own key
      // (`dignity.combustion.Me`): retrograde Mercury leaves its orb that day, combust at the working noon and not at the
      // day's end. Updated (Wave 2A close, ruling W8) from 3 Mar, where Mercury is combust all day: its C was open only
      // by the coarse `dignity` key the chart read then (U2.md §5 deviation 7, retired), and is fixed now
      const ut3 = computeChart({ name: 'ut12', dateTime: { year: 1980, month: 3, day: 12, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      expect(new Set(ut3.indeterminate).has('dignity.combustion.Me')).toBe(true)
      const atHour = (hour: number, minute = 0): boolean =>
        computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 12, hour, minute, second: 0 }, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({})).dignity.combustion.Me.combust
      expect([atHour(0), atHour(12), atHour(23, 59)]).toEqual([true, true, false])
      const me = chartTokenSet(ut3, 'D1', 'lagna', D)!.tokens.find((t) => t.id === 'Me')!
      expect([me.varies, me.retro, me.retroVaries, me.combust, me.combustVaries]).toEqual([false, true, false, true, true])
      for (const s of [270, 400]) {
        const z = zOf(s)
        const keys = mod.chartLegendKeys({ chart: ut3, slots, z, deg: true, display: D, selection: null })
        const mk = keys.find((k) => k.key === 'markers')!
        // the sample is the open token's own run, its C grey over a dotted rule, its R in ink
        expect(mk.text, `s=${s}`).toBe('MeRC R retrograde · C combust (time unknown)')
        const h = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys, style: 'north', sizeClass: z.k }))
        expect(h, `s=${s}`).toMatch(/<text class="lg-mk"[^>]*><tspan>R<\/tspan><tspan class="vy">C<\/tspan><\/text>/)
        const rule = /<line class="lg-mu" x1="([\d.]+)" x2="([\d.]+)" y1="([\d.]+)" y2="([\d.]+)"><\/line>/.exec(h)
        expect(rule, `s=${s}`).not.toBeNull()
        expect(h.match(/class="lg-mu"/g), `s=${s}: one rule, the C's`).toHaveLength(1)
        // under the C alone: it starts past the R's advance, and ends inside the swatch
        const mkX = Number(/<text class="lg-mk" x="([\d.]+)"/.exec(h)![1])
        const vb = Number(/<svg class="lg-sw" width="(\d+)"[^>]*>(?:(?!<\/svg>).)*class="lg-mk"/.exec(h)![1])
        expect(Number(rule![1]), `s=${s}`).toBeGreaterThan(mkX + 4)
        expect(Number(rule![2]), `s=${s}`).toBeGreaterThan(Number(rule![1]) + 2)
        expect(Number(rule![2]), `s=${s}`).toBeLessThanOrEqual(vb)
        // under the C: its y the charts' own for the class (a superscript's 2.5 px under the run, else the row's line)
        const mkY = Number(/<text class="lg-mk"[^>]* y="([\d.]+)"/.exec(h)![1])
        expect(Number(rule![3]), `s=${s}`).toBe(z.superscript ? snapStroke(mkY + MU_SUP_Y, 1, 2) : snapStroke(11 + VU_Y, 1, 2))
      }
      // the legend's stroke is the chart's (chart.css `.chart-legend .lg-mu` with `.mu`), its open letter the chart's grey
      expect(chartCssRule('.chart-legend .lg-mu')).toMatch(/stroke-dasharray: 1 1\.5;/)
      expect(chartCssRule('.chart-legend .lg-mk .vy')).toMatch(/fill: var\(--text-3\);/)
      // a known-time chart: the marker key says nothing of the time, draws no mark rule. (An open sign's sample: the
      // next case; updated at the Wave 2A close, QA U2-q1 item 2: 16 Mar was here, its `MoC` sample in ink and worded
      // plain while every chart drew that Moon open)
      const keys = mod.chartLegendKeys({ chart: c1, slots, z: zOf(400), deg: true, display: D, selection: null })
      expect(keys.filter((k) => k.key === 'markers' || k.key === 'arrows').map((k) => k.text).join(' ')).not.toMatch(/time unknown/)
      expect(renderToStaticMarkup(createElement(mod.ChartLegendView, { keys, style: 'north', sizeClass: 'M' }))).not.toMatch(/lg-mu|lg-vu| vy"/)
    })

    it('draws an open token as the charts draw it: the As grey over its dotted underline, a marker sample of a fixed sign first, else the open one grey and worded “(time unknown)” (QA U2-q1 item 2)', () => {
      // Chennai 16 Mar 1980, time unknown (the Overview step's): the lagna open; the Moon, the one combust graha, open in
      // sign (Aq until 20:04, Pi after) and in its C; Ma, Me, Ju, Sa retrograde on fixed signs
      const ut16 = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      const set = chartTokenSet(ut16, 'D1', 'lagna', D)!
      const tok = (p: string) => set.tokens.find((t) => t.id === p)!
      expect([set.lagnaVaries, tok('Mo').varies, tok('Mo').combust, tok('Ma').varies, tok('Ma').retro]).toEqual([true, true, true, false, true])
      expect(set.tokens.filter((t) => t.combust).map((t) => t.id)).toEqual(['Mo'])
      const rule = (h: string, cls: string): { x1: number; x2: number; y: number } | null => {
        const m = new RegExp(`<line class="${cls}" x1="([\\d.]+)" x2="([\\d.]+)" y1="([\\d.]+)" y2="[\\d.]+"></line>`).exec(h)
        return m ? { x1: Number(m[1]), x2: Number(m[2]), y: Number(m[3]) } : null
      }
      for (const s of [270, 400]) {
        const z = zOf(s)
        const keys = mod.chartLegendKeys({ chart: ut16, slots, z, deg: true, display: D, selection: null })
        const html1 = (k: string): string => renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: keys.filter((q) => q.key === k), style: 'north', sizeClass: z.k }))
        // (a) the Lagna's As: grey (not saffron) over its dotted underline of whole dashes, as the charts and the table draw it
        const lag = html1('lagna')
        expect(lag, `s=${s}`).toMatch(/<text class="lg-ab as vy"[^>]*>As<\/text>/)
        const vu = rule(lag, 'lg-vu')
        expect(vu, `s=${s}`).not.toBeNull()
        // under the abbreviation's advance (the legend measures no sidebearings), as the chart's underline; measure's
        // measureText without a DOM is layout's testMeasure (imported directly: measure.ts needs the DOM lib)
        const wAs = Math.ceil(testMeasure('As', 11) * 100) / 100
        expect(dashProblems(vu!, { x0: 0, x1: wAs }, 0, wAs, DOT_RULE), `s=${s}`).toEqual([])
        expect(vu!.y, `s=${s}`).toBe(snapStroke(11 + VU_Y, 1, 2))
        expect(keys.find((k) => k.key === 'lagna')!.text).toBe('As Lagna (time unknown)')
        // (b) the marker sample: no fixed token carries the C, so the open Moon's, drawn whole open (grey, its run grey,
        // its dotted underline, no mark rule), and its C worded "(time unknown)"; the R's word stays plain (no R open)
        const mk = keys.find((k) => k.key === 'markers')!
        const runC = z.marks === 'RC'
        expect(mk.text, `s=${s}`).toBe(runC ? 'MoC R retrograde · C combust (time unknown)' : 'MaR R retrograde')
        const mh = html1('markers')
        if (runC) {
          expect(mh, `s=${s}`).toMatch(/<text class="lg-ab vy"[^>]*>Mo<\/text>/)
          expect(mh, `s=${s}`).toMatch(/<text class="lg-mk vy"[^>]*>C<\/text>/)
          expect(rule(mh, 'lg-vu'), `s=${s}`).not.toBeNull()
          expect(mh, `s=${s}`).not.toMatch(/lg-mu/)
        } else {
          // the class draws no C: the R alone, a fixed sign's (Mars, first in graha order), in ink
          expect(mh, `s=${s}`).not.toMatch(/ vy"|lg-vu|lg-mu/)
        }
        // the degree key: a token whose sign is fixed, in ink (an open one's degree is grey in the charts)
        const dg = keys.find((k) => k.key === 'deg')
        if (dg) expect(dg.text.split(' ')[0], `s=${s}`).not.toBe('Mo')
      }
      // a fixed sign carrying the run comes first: the same chart with the Moon's sign held fixed draws its C in ink
      const shut = { ...ut16, indeterminate: (ut16.indeterminate ?? []).filter((k) => !/^(bodies\.Mo\.sign|vargas\.D1\.Mo|dignity\.combustion\.Mo)$/.test(k)) }
      const k2 = mod.chartLegendKeys({ chart: shut, slots, z: zOf(400), deg: true, display: D, selection: null })
      expect(k2.find((k) => k.key === 'markers')!.text).toBe('MoC R retrograde · C combust')
    })

    it('an arrow drawn only on tokens whose sign is open is keyed open: grey over its dotted rule, "(time unknown)" (Wave 2A close, QA finU2-q1)', () => {
      // Chennai 16 Mar 1980, time unknown, under the Overview's slots: the D1 and the Candra chart draw no arrow; the D9's
      // only arrows are the Moon's ↑ and Venus's ↓, both on signs the engine leaves open (both tokens drawn grey). The
      // key drew them in ink and plain ("exalted · debilitated") beside a C key worded "(time unknown)" for the same Moon
      const ov = [
        { varga: 'D1' as VargaKey, from: 'lagna' as ChartFrom, chartId: 'ov-D1' },
        { varga: 'D1' as VargaKey, from: 'moon' as ChartFrom, chartId: 'ov-Candra' },
        { varga: 'D9' as VargaKey, from: 'lagna' as ChartFrom, chartId: 'ov-D9' },
      ]
      const at16 = (timeKnown: boolean): ChartResult =>
        computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      const ut16 = at16(false)
      const ind = new Set(ut16.indeterminate)
      expect([ind.has('vargas.D9.Mo.sign'), ind.has('vargas.D9.Ve.sign')]).toEqual([true, true])
      const arrowsOf = (chart: ChartResult): string[] =>
        ov.flatMap((sl) => (chartTokenSet(chart, sl.varga, sl.from, D)?.tokens ?? []).filter((t) => t.kind === 'natal' && t.arrow).map((t) => `${sl.chartId}:${t.id}${t.arrow === 'up' ? '↑' : '↓'}${t.varies ? ' open' : ''}`))
      expect(arrowsOf(ut16)).toEqual(['ov-D9:Mo↑ open', 'ov-D9:Ve↓ open'])
      for (const s of [270, 400]) {
        const z = zOf(s)
        expect(z.arrows, `s=${s}`).toBe(true)
        const k = mod.chartLegendKeys({ chart: ut16, slots: ov, z, deg: true, display: D, selection: null }).find((q) => q.key === 'arrows')!
        expect(k.text, `s=${s}`).toBe('exalted (time unknown) · debilitated (time unknown)')
        const h = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [k], style: 'north', sizeClass: z.k }))
        // both arrows grey (`.lg-arw.vy`, the charts' `.arw.vy`), each over a dotted rule of whole dashes of its own
        expect(h.match(/<path class="lg-arw vy" data-dir="(up|down)"/g), `s=${s}`).toHaveLength(2)
        expect(h, `s=${s}`).not.toMatch(/<path class="lg-arw"/)
        const rules = [...h.matchAll(/<line class="lg-mu" x1="([\d.]+)" x2="([\d.]+)" y1="([\d.]+)" y2="[\d.]+"><\/line>/g)].map((m) => ({ x1: Number(m[1]), x2: Number(m[2]), y: Number(m[3]) }))
        expect(rules, `s=${s}`).toHaveLength(2)
        // both ruled, each rule is bounded to its shaft ± 2.5 (w2r #28): under the arrows' full 8 px the up rule's 1…7
        // and the down rule's 9…15 left 2 px between them, barely the pattern's 1.5 px gap, one even run of dots under
        // "↑↓"; bounded, two dashes each and 4.5 px between them, at least twice the gap
        rules.forEach((u, i) => {
          const cx = i === 0 ? 4 : 12
          expect(dashProblems(u, { x0: cx - 2.5, x1: cx + 2.5 }, cx - 2.5, cx + 2.5, DOT_RULE), `s=${s} rule ${i}`).toEqual([])
          expect(u.y, `s=${s}`).toBe(snapStroke(11 + VU_Y, 1, 2))
        })
        expect(rules.map((u) => [u.x1, u.x2]), `s=${s}`).toEqual([
          [2.5, 6],
          [10.5, 14],
        ])
        expect(rules[1]!.x1 - rules[0]!.x2, `s=${s}: the gap between the two rules`).toBeGreaterThanOrEqual(2 * DOT_RULE.gap)
        // every DPR the app meets: each rule its own, never one run (the bounded rules start on that DPR's grid)
        for (const dpr of [1, 1.5, 3]) {
          const kd = mod.chartLegendKeys({ chart: ut16, slots: ov, z: zOf(s, dpr), deg: true, display: D, selection: null }).find((q) => q.key === 'arrows')!
          const hd = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [kd], style: 'north', sizeClass: z.k }))
          const rd = [...hd.matchAll(/<line class="lg-mu" x1="([\d.]+)" x2="([\d.]+)"/g)].map((m) => ({ x1: Number(m[1]), x2: Number(m[2]) }))
          expect(rd, `s=${s} dpr ${dpr}`).toHaveLength(2)
          expect(rd[1]!.x1 - rd[0]!.x2, `s=${s} dpr ${dpr}: the gap between the two rules`).toBeGreaterThanOrEqual(2 * DOT_RULE.gap)
        }
      }
      // the same day with its time known (the working noon): the very arrows, on fixed signs, keyed plain and in ink
      const known = at16(true)
      expect(arrowsOf(known)).toEqual(['ov-D9:Mo↑', 'ov-D9:Ve↓'])
      const kk = mod.chartLegendKeys({ chart: known, slots: ov, z: zOf(400), deg: true, display: D, selection: null }).find((q) => q.key === 'arrows')!
      expect(kk.text).toBe('exalted · debilitated')
      expect(renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [kk], style: 'north', sizeClass: 'M' }))).not.toMatch(/lg-mu| vy"/)
      // a fixed sign carrying the arrow comes first, as the marker sample's does: the D9's Moon held fixed keys ↑ plain
      const moFixed = { ...ut16, indeterminate: (ut16.indeterminate ?? []).filter((q) => q !== 'vargas.D9.Mo.sign') }
      const km = mod.chartLegendKeys({ chart: moFixed, slots: ov, z: zOf(400), deg: true, display: D, selection: null }).find((q) => q.key === 'arrows')!
      expect(km.text).toBe('exalted · debilitated (time unknown)')
      // a lone rule keeps the arrow's full 8 px, whole dashes under its ink as the charts' (the ↑ in ink beside it)
      const hm = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [km], style: 'north', sizeClass: 'M' }))
      const lone = [...hm.matchAll(/<line class="lg-mu" x1="([\d.]+)" x2="([\d.]+)"/g)].map((m) => ({ x1: Number(m[1]), x2: Number(m[2]) }))
      expect(lone.map((u) => [u.x1, u.x2])).toEqual([[9, 15]])
      expect(dashProblems(lone[0]!, { x0: 12 - 2.95, x1: 12 + 2.95 }, 12 - 4, 12 + 4, DOT_RULE)).toEqual([])
    })

    it('the ring key under the Overview’s slots: the D1’s ring as drawn, else the first slot chart’s that the time leaves open, dashed and worded so (QA U2-q1 item 1)', () => {
      const ov = [
        { varga: 'D1' as VargaKey, from: 'lagna' as ChartFrom, chartId: 'ov-D1' },
        { varga: 'D1' as VargaKey, from: 'moon' as ChartFrom, chartId: 'ov-Candra' },
        { varga: 'D9' as VargaKey, from: 'lagna' as ChartFrom, chartId: 'ov-D9' },
      ]
      const at = (day: number): ChartResult => computeChart({ name: `ut${day}`, dateTime: { year: 1980, month: 3, day, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' }, mergeCalcSettings({}))
      const north = { ...D, chartStyle: 'north' as const }
      const ringKey = (chart: ChartResult, sl = ov): { text: string; html: string } => {
        const k = mod.chartLegendKeys({ chart, slots: sl, z: zOf(324), deg: true, display: north, selection: null }).find((q) => q.key === 'mark')!
        return { text: k.text, html: renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [k], style: 'north', sizeClass: 'M' })) }
      }
      // 16 Mar: the D1's ring is open (Aquarius until 20:04): its numeral, dashed by `--ring-dash`, closing in whole periods
      const k16 = ringKey(at(16))
      expect(k16.text).toBe('11 Moon’s sign (time unknown)')
      const m = /<circle class="lg-ring vy" cx="[\d.]+" cy="7" r="([\d.]+)" style="--ring-dash:([\d.]+)px"/.exec(k16.html)
      expect(m, k16.html).not.toBeNull()
      expect(Number(m![2])).toBeCloseTo(ringDash(Number(m![1])), 4)
      // 15 Mar: the D1's Moon is fixed in Aquarius, the D9's open (Scorpio at the working noon): the D9's ring is the
      // open one drawn, so the sample is it; the Candra slot draws no ring
      expect(ringKey(at(15)).text).toBe('8 Moon’s sign (time unknown)'.replace('8', String(chartTokenSet(at(15), 'D9', 'lagna', D)!.moonSign)))
      expect(ringKey(at(15)).html).toMatch(/class="lg-ring vy"/)
      // the D1 alone (the Transit view's legend): its ring, solid, worded plain
      const t15 = ringKey(at(15), [ov[0]!])
      expect(t15.text).toBe('11 Moon’s sign')
      expect(t15.html).not.toMatch(/ vy"|--ring-dash/)
      // a known-time chart: solid
      expect(ringKey(c1).html).not.toMatch(/ vy"|--ring-dash/)
    })

    it('draws the marker sample as the chart does: raised to the cap line in XS and S, a superscript from M up (-2, -17)', () => {
      const mkY = (z: Z, display = D): number => Number(/<text class="lg-mk"[^>]* y="([\d.]+)"/.exec(html({ z, display }))![1])
      // the legend's 11 px abbreviation on the 11 px baseline, the marker at the class's own size
      for (const s of [202, 270]) {
        const z = zOf(s)
        expect(z.superscript, `s=${s}`).toBe(false)
        expect(mkY(z), `s=${s}`).toBe(snapBase(11 - baselineRise(11, z.mk), 2))
      }
      for (const s of [324, 450, 620]) expect(mkY(zOf(s)), `s=${s}`).toBe(snapBase(11 - SUP_RISE * 11, 2))
      // a Devanagari run is a superscript in every class, as the charts set it (issue U2-w2c-1), from the host's class
      // read from the charts' edge alone (`legendClassAt` knows no script)
      const hi = { ...D, labels: { ...D.labels, script: 'hi' as const } }
      expect(html({ display: hi })).toMatch(/<text class="lg-mk"[^>]*>[वअ]+<\/text>/)
      for (const s of [202, 270, 324, 450, 620]) expect(mkY(zOf(s), hi), `s=${s}`).toBe(snapBase(11 - SUP_RISE * 11, 2))
    })

    it('keys what the charts draw, in one order; the transit chart’s R and C count, and its t and separator keys show', () => {
      // CHART1's D1: a retrograde graha and combust ones, no exalted or debilitated one; nothing focused
      const base = keysOf({})
      expect(base).toEqual(['lagna', 'lord', 'markers', 'mark', 'deg'])
      // ↑ / ↓ only where a token draws one, each with its own word
      const dec = computeChart({ ...CHART1, name: 'dec', dateTime: { year: 2026, month: 12, day: 8, hour: 20, minute: 43, second: 0 } }, mergeCalcSettings({}))
      let arrows = 0
      for (const chart of [c1, tr, dec]) {
        const toks = chartTokenSet(chart, 'D1', 'lagna', D)?.tokens ?? []
        const keys = mod.chartLegendKeys({ chart, slots, z: zOf(324), deg: true, display: D, selection: null })
        const k = keys.find((q) => q.key === 'arrows')
        const up = toks.some((t) => t.arrow === 'up')
        const down = toks.some((t) => t.arrow === 'down')
        expect(k?.text, chart.input.name).toBe(up && down ? 'exalted · debilitated' : up ? 'exalted' : down ? 'debilitated' : undefined)
        if (k) arrows++
      }
      expect(arrows).toBeGreaterThan(0)
      expect(keysOf({ deg: false })).not.toContain('deg')
      // C only where the class draws it (XS keeps R alone), the arrows only from S up
      const xs = mod.chartLegendKeys({ chart: c1, slots, z: zOf(202), deg: false, display: D, selection: null })
      expect(xs.find((k) => k.key === 'markers')?.text).not.toMatch(/combust/)
      // markers off in the settings: no key, as the charts draw none
      expect(keysOf({ display: { ...D, markers: { ...D.markers, retrograde: false, combust: false } } })).not.toContain('markers')
      expect(keysOf({ display: { ...D, chartAids: { ...D.chartAids, lagnaLordUnderline: false } } })).not.toContain('lord')
      // a focus draws the wash and the hatch
      expect(keysOf({ selection: { kind: 'graha', code: 'Ju' } })).toEqual(['lagna', 'lord', 'markers', 'focus', 'hatch', 'mark', 'deg'])
      // the Transit view's D1: the transit chart's own C (issue U2-w2r-1) is keyed where no natal token carries C
      const noC = { ...D, markers: { ...D.markers, retrograde: false } }
      const natalC = (chartTokenSet(c1, 'D1', 'lagna', noC)?.tokens ?? []).some((t) => t.combust)
      const withTr = mod.chartLegendKeys({ chart: c1, slots, transit: dec, z: zOf(400), deg: true, display: noC, selection: null })
      expect(withTr.map((k) => k.key).slice(-3)).toEqual(['transit', 'tsep', 'deg'])
      expect(withTr.find((k) => k.key === 'markers')?.text, `natal C ${natalC}`).toMatch(/C combust/)
      if (!natalC) expect(withTr.find((k) => k.key === 'markers')?.text).toMatch(/^t/)
      // a natal chart with no combust graha (20 Apr 2000) under a transit chart with two: C is keyed, on a `t` sample
      const april = computeChart({ ...CHART1, name: 'april', dateTime: { year: 2000, month: 4, day: 20, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
      expect((chartTokenSet(april, 'D1', 'lagna', noC)?.tokens ?? []).some((t) => t.combust)).toBe(false)
      const keys = mod.chartLegendKeys({ chart: april, slots, transit: dec, z: zOf(400), deg: true, display: noC, selection: null })
      expect(keys.find((k) => k.key === 'markers')?.text).toMatch(/^t\S+C C combust$/)
      expect(mod.chartLegendKeys({ chart: april, slots, z: zOf(400), deg: true, display: noC, selection: null }).map((k) => k.key)).not.toContain('markers')
    })

    it('tags Devanagari samples sa-Deva, never hi; one key per mark, the marker key 10 px from its words (chart.css)', () => {
      const hi = { ...D, labels: { ...D.labels, script: 'hi' as const }, format: { ...D.format, numerals: 'devanagari' as const } }
      const h = html({ display: hi })
      expect(h).toContain('lang="sa-Deva"')
      expect(h).not.toMatch(/lang="hi"/)
      expect(h).toMatch(/<div class="chart-legend" role="note" aria-label="Chart legend"/)
      expect([...h.matchAll(/data-key="(\w+)"/g)].map((m) => m[1])).toEqual(keysOf({ display: hi }))
    })

    it('one legend for every host (review item 2): the class from the host’s slots or from the edge it draws at; the Moon ring sampled at the charts’ own numeral size, never under 10 px', () => {
      // the Overview gives the class read from its slots' figures (`z`), the Transit view the D1's measured edge (`edge`,
      // its DPR or the window's): the same class either way
      for (const s of [202, 270, 324, 400, 444, 600]) {
        for (const dpr of [1, 2]) {
          const z = mod.legendClassAt(s, dpr)
          expect(z, `s=${s} dpr=${dpr}`).toEqual({ ...zOf(s, dpr), sn: sizeClass(s, dpr).sn })
          expect(mod.legendClassOf({ edge: s, dpr }, 3)).toEqual(z)
          expect(mod.legendClassOf({ edge: s }, dpr)).toEqual(z)
          expect(mod.legendClassOf({ z }, 3)).toBe(z)
        }
      }
      // the ring key draws the chart's ring (chartScene: r = 0.92 × sn) round a numeral at sn, inside its swatch
      for (const s of [202, 324, 444, 600]) {
        const z = mod.legendClassAt(s, 2)
        const h = html({ z, display: { ...D, chartStyle: 'north' } })
        const ring = mod.legendRingSample(z.sn)
        expect(ring.px, `s=${s}`).toBe(Math.max(MIN_CHART_FONT, sizeClass(s, 2).sn))
        expect(ring.r, `s=${s}`).toBe(Math.round(0.92 * ring.px * 100) / 100)
        expect(ring.cx - ring.r, `s=${s}`).toBeGreaterThanOrEqual(0)
        expect(ring.cx + ring.r, `s=${s}`).toBeLessThanOrEqual(ring.w)
        expect(h, `s=${s}`).toContain(`<circle class="lg-ring" cx="${ring.cx}" cy="7" r="${ring.r}"></circle>`)
        expect(h, `s=${s}`).toMatch(new RegExp(`<text class="lg-num" x="${ring.cx}" y="${ring.base}" text-anchor="middle" style="font-size:${ring.px}px"`))
      }
      // a class without its numeral size: the floor
      expect(mod.legendRingSample(undefined).px).toBe(MIN_CHART_FONT)
      expect(mod.legendRingSample(8.5).px).toBe(MIN_CHART_FONT)
      // one hatch wording and one legend component in the renderer: no view keeps a legend or hatch words of its own
      const sym = readFileSync(join('src/renderer/src/components', 'chartSymbols.tsx'), 'utf8')
      expect(sym).toMatch(/export function ChartLegend\(/)
      expect([...sym.matchAll(/function hatchWords\(/g)]).toHaveLength(1)
      const ov = readFileSync(join('src/renderer/src/views', 'Overview.tsx'), 'utf8')
      expect(ov).not.toMatch(/function hatchWords\(|function Legend\(/)
    })

    it('property over 200 seeded births: the legend’s ring key is the ring the North chart draws, at any edge and DPR, and its marker key is there exactly where a drawn token carries the run', () => {
      // seeded, not pinned instants (`seededBirths`), each drawn at an edge from the tile floor to XL at DPR 1 or 2; the
      // rule compares the legend with the scene the chart draws
      let a = 7
      const rnd = (): number => {
        a = (a * 48271) % 2147483647
        return a / 2147483647
      }
      const north = { ...D, chartStyle: 'north' as const }
      let n = 0
      for (const b of seededBirths(20261209, 200)) {
        const chart = computeChart(b, mergeCalcSettings({}))
        const s = 202 + Math.floor(rnd() * 500)
        const dpr = rnd() < 0.5 ? 1 : 2
        const tag = `${b.name} ${JSON.stringify(b.dateTime)} ${b.place.name} s=${s} dpr=${dpr}`
        const set = chartTokenSet(chart, 'D1', 'lagna', north)!
        const sc = scene({ style: 'north', s, dpr, set, chart, tw: testTextWidth })
        const z = mod.legendClassAt(s, dpr)
        const keys = mod.chartLegendKeys({ chart, slots, z, deg: false, display: north, selection: null })
        const h = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys, style: 'north', sizeClass: z.k }))
        const ring = /<circle class="lg-ring" cx="[\d.]+" cy="7" r="([\d.]+)"><\/circle><text class="lg-num" [^>]*style="font-size:([\d.]+)px"/.exec(h)
        expect(ring, tag).not.toBeNull()
        expect(Number(ring![1]), tag).toBe(Math.round(sc.ring!.r * 100) / 100)
        const moonNum = sc.numerals.find((t) => t.sign === set.moonSign)!
        expect(Number(ring![2]), tag).toBe(moonNum.size)
        // the marker key: R where a drawn token carries R, C where the class draws C and a token carries it (a token
        // folded into a chip carries its run in the chip's list, so it counts as the class would draw it)
        const hidden = new Set(sc.tokens.flatMap((t) => t.chip?.hidden ?? []))
        const folded = set.tokens.filter((t) => hidden.has(t.id))
        const drawsR = sc.tokens.some((t) => t.mk && /R/.test(t.mk.text)) || folded.some((t) => t.retro)
        const drawsC = sc.tokens.some((t) => t.mk && /C/.test(t.mk.text)) || (sc.z.marks === 'RC' && folded.some((t) => t.combust))
        const mk = keys.find((k) => k.key === 'markers')?.text ?? ''
        expect([/R retrograde/.test(mk), /C combust/.test(mk)], tag).toEqual([drawsR, drawsC])
        n++
      }
      expect(n).toBe(200)
    }, 120000)

    // issue U2-q1 (minor): an unknown-time chart draws its lagna lord's rule dotted (the lagna is open), while the
    // legend's sample drew a solid rule worded `lagna lord`; South's and East's lagna-sign samples were solid beside the
    // chart's dashed marks. The rule over generated births, a third of them with an unknown time: each sample is dashed
    // exactly where the chart draws its mark dashed, in the chart's own dash, and its words say so.
    it('property over 200 seeded births, a third with an unknown time: the lord’s rule and the lagna mark samples are dashed exactly where the chart dashes them, in its dash (issue U2-q1)', () => {
      let a = 31
      const rnd = (): number => {
        a = (a * 48271) % 2147483647
        return a / 2147483647
      }
      const styles = ['north', 'south', 'east'] as const
      let open = 0
      let shut = 0
      let n = 0
      let ringOpen = 0
      for (const [i, b0] of seededBirths(20261212, 200).entries()) {
        const b: ChartInput = i % 3 === 0 ? { ...b0, timeKnown: false } : b0
        const chart = computeChart(b, mergeCalcSettings({}))
        const style = styles[Math.floor(rnd() * 3)]!
        const s = 270 + Math.floor(rnd() * 430)
        const dpr = rnd() < 0.5 ? 1 : 2
        const display = { ...D, chartStyle: style }
        const tag = `${b.name} ${JSON.stringify(b.dateTime)} known=${b.timeKnown !== false} ${style} s=${s} dpr=${dpr}`
        const set = chartTokenSet(chart, 'D1', 'lagna', display)!
        const sc = scene({ style, s, dpr, set, chart, tw: testTextWidth })
        const lordTok = sc.tokens.find((t) => t.ll)
        expect(lordTok, `${tag}: the chart draws its lord's rule`).toBeDefined()
        const z = mod.legendClassAt(s, dpr)
        const keys = mod.chartLegendKeys({ chart, slots, z, deg: false, display, selection: null })
        const h = renderToStaticMarkup(createElement(mod.ChartLegendView, { keys, style, sizeClass: z.k }))
        const dotted = lordTok!.ll!.varies
        expect(/<line class="lg-ll vy"/.test(h), `${tag}: the lord sample dotted`).toBe(dotted)
        expect(/<line class="lg-ll"/.test(h), `${tag}: the lord sample solid`).toBe(!dotted)
        expect(keys.find((k) => k.key === 'lord')?.text.endsWith(' Lagna lord (time unknown)'), tag).toBe(dotted)
        // one spelling on the line (Cohesion #23: `As Lagna` then `Me lagna lord`, and `lagna sign`): the Lagna is
        // title case in every key's text and words, as display §2 writes it and the As key already did
        for (const k of keys) expect(k.text, `${tag} ${k.key}`).not.toMatch(/\blagna\b/)
        expect(h, tag).not.toMatch(/\blagna\b(?![-"])/)
        // South's slashes and East's edge: dashed as the chart's lagna mark (`Scene.lagnaVaries`), worded as it
        if (style !== 'north') {
          const cls = style === 'south' ? 'lg-slash' : 'lg-edge'
          expect(new RegExp(`class="${cls} vy"`).test(h), `${tag}: the ${cls} sample dashed`).toBe(sc.lagnaVaries)
          expect(keys.find((k) => k.key === 'mark')?.text, tag).toBe(sc.lagnaVaries ? 'Lagna sign (time unknown)' : 'Lagna sign')
        } else {
          // North's Moon ring: dashed as the chart dashes it (`Scene.ring.varies`), worded as it (QA U2-q1 item 1)
          expect(/class="lg-ring vy"/.test(h), `${tag}: the ring sample dashed`).toBe(sc.ring!.varies)
          expect(keys.find((k) => k.key === 'mark')?.text, tag).toBe(`${set.moonSign} Moon’s sign${sc.ring!.varies ? ' (time unknown)' : ''}`)
          if (sc.ring!.varies) ringOpen++
        }
        // the Lagna's As: grey over its dotted underline exactly where the chart draws it so (QA U2-q1 item 2)
        const asTok = sc.tokens.find((t) => t.as)!
        expect(/<text class="lg-ab as vy"/.test(h) && /class="lg-vu"/.test(keys.filter((k) => k.key === 'lagna').map((k) => renderToStaticMarkup(createElement(mod.ChartLegendView, { keys: [k], style, sizeClass: z.k }))).join('')), `${tag}: the As sample open`).toBe(asTok.varies)
        if (dotted) open++
        else shut++
        n++
      }
      expect(n).toBe(200)
      expect(open).toBeGreaterThan(40)
      expect(shut).toBeGreaterThan(100)
      expect(ringOpen).toBeGreaterThan(5)
      // the legend's dashes are the chart's own (one rule each in chart.css)
      const dash = (sel: string): string | undefined => /stroke-dasharray:\s*([^;]+);/.exec(chartCssRule(sel))?.[1]
      expect(dash('.chart-legend .lg-ll.vy')).toBe(dash('.chart-svg .ll.vy'))
      expect(dash('.chart-legend .lg-slash.vy')).toBe(dash('.chart-svg .lagna-mark.vy'))
      expect(dash('.chart-legend .lg-edge.vy')).toBe(dash('.chart-svg .lagna-edge.vy'))
      expect(dash('.chart-svg .ll.vy')).toBeDefined()
    }, 120000)

    it('legendLines: the fewest lines the room allows, balanced; a key never breaks', () => {
      expect(mod.legendLines([50, 50, 50], 16, 400)).toEqual([[0, 1, 2]])
      expect(mod.legendLines([50, 50, 50, 50], 16, 150)).toEqual([[0, 1], [2, 3]])
      expect(mod.legendLines([300, 20], 16, 100)).toEqual([[0], [1]])
    })

    it('the Transit view’s D1 legend in its 402 px caption: two balanced lines in the chart legend’s key order (issue U2-f2-6)', () => {
      // the e2e chart (Pisces lagna, Ju its lord, Ma R) under a transit chart: the keys the Transit D1 draws, in order
      const e2e = computeChart(
        { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
        mergeCalcSettings({}),
      )
      const now = computeChart({ ...CHART1, name: 'now', dateTime: { year: 2026, month: 12, day: 8, hour: 23, minute: 27, second: 0 } }, mergeCalcSettings({}))
      const keys = mod.chartLegendKeys({ chart: e2e, slots: [{ varga: 'D1', from: 'lagna', chartId: 'tr-D1' }], transit: now, z: zOf(400), deg: false, display: D, selection: null })
      expect(keys.map((k) => k.key)).toEqual(['lagna', 'lord', 'markers', 'mark', 'transit', 'tsep'])
      // the keys' widths as the e2e measured them at 1440 (INT-R-f3 226-transits-1440-light, ink in CSS px; the Transit
      // view's own caption, d1CaptionKeys): As Lagna 50.5, Ju lagna lord 70, ⑪ Moon's sign 84, MaR R retrograde · C
      // combust 159.5 (+ 4: the chart legend's marker key keeps 10 px, not 6, to its words), tSu transit 56.5, natal
      // above, transits below 160. In the caption's order (the ring before the markers) no two lines hold them at 402
      // (the nearer split is 408), so it drew three; in the chart legend's (the markers before the ring) two do
      const caption = [50.5, 70, 84, 159.5, 56.5, 160]
      expect(mod.legendLines(caption, 16, 402)).toHaveLength(3)
      const legend = [50.5, 70, 159.5 + 4, 84, 56.5, 160]
      expect(mod.legendLines(legend, 16, 402)).toEqual([[0, 1, 2], [3, 4, 5]])
    })

    // issue U2-q1 legend blocker: the Transit view's D1 legend kept one 671.6 px line in its 400 px caption after a
    // Settings round trip (the workspace is display:none while Settings is open). The room ignored the hidden box's 0 px
    // and stayed 400, so keys changed while hidden (Devanagari numerals: ⑪ → ११) were measured at 0 px each, laid out
    // as one line under the new signature, and nothing changed the signature on return. The rule, over generated charts:
    // whatever happens while the host is hidden (keys change once or more, the room changes), once it shows again the
    // legend draws the lines its keys' widths take in the room it is shown in, never a layout measured at 0 px.
    it('property over 200 seeded charts: keys that change while the host is hidden are laid out again in the room it shows in (issue U2-q1)', () => {
      type Lay = { sig: string; lines: number[][] } | null
      const m = mod as Mod & {
        legendSig: (avail: number, fonts: number, keys: readonly { text: string }[]) => string
        legendRoom: (clientWidth: number) => number
        legendLayoutStep: (lay: Lay, sig: string, avail: number, widths: () => readonly number[]) => Lay
      }
      let a = 20261209
      const rnd = (): number => {
        a = (a * 48271) % 2147483647
        return a / 2147483647
      }
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)] as T
      // what the host's display can change while it is hidden: numerals, label script, chart style, the lord's rule
      const displays: DisplaySettings[] = [
        D,
        { ...D, format: { ...D.format, numerals: 'devanagari' } },
        { ...D, labels: { ...D.labels, script: 'hi' }, format: { ...D.format, numerals: 'devanagari' } },
        { ...D, chartStyle: 'north' },
        { ...D, chartStyle: 'east' },
        { ...D, chartAids: { ...D.chartAids, lagnaLordUnderline: false } },
      ]
      // a key's drawn width: its text at 11 px and a sample (unit tests measure 0.6 em a code point)
      const widthsOf = (keys: readonly { text: string }[]): number[] => keys.map((k) => testTextWidth(k.text, 11, 400) + 22)
      const births = seededBirths(20261210, 200)
      const trs = seededBirths(20261211, 8).map((b) => computeChart(b, mergeCalcSettings({})))
      let shown = 0
      let twoOrMore = 0
      for (const b of births) {
        const chart = computeChart(b, mergeCalcSettings({}))
        const transit = rnd() < 0.5 ? pick(trs) : null
        const s = 202 + Math.floor(rnd() * 500)
        const dpr = rnd() < 0.5 ? 1 : 2
        const z = mod.legendClassAt(s, dpr)
        const deg = rnd() < 0.5
        const keysOf = (display: DisplaySettings): Key[] => mod.chartLegendKeys({ chart, slots, transit, z, deg, display, selection: null })
        // the component's state (ChartLegendView): its room, its layout, the fonts generation; and the host's box
        let room = 0
        let lay: Lay = null
        const fonts = 1
        let hidden = false
        let box = 260 + Math.floor(rnd() * 520)
        let keys = keysOf(pick(displays))
        // the layout effect runs until the layout holds (each setLay renders once more)
        const settle = (): void => {
          for (let i = 0; i < 4; i++) {
            const next = m.legendLayoutStep(lay, m.legendSig(room, fonts, keys), room, () => (hidden ? keys.map(() => 0) : widthsOf(keys)))
            if (next === lay) return
            lay = next
          }
        }
        // the ResizeObserver's tick (the box shown, hidden or resized), then the render it causes
        const observe = (): void => {
          room = m.legendRoom(hidden ? 0 : box)
          settle()
        }
        const drawn = (): number[][] => (lay?.sig === m.legendSig(room, fonts, keys) ? lay.lines : [keys.map((_, k) => k)])
        const tag = `${b.name} ${JSON.stringify(b.dateTime)} s=${s} dpr=${dpr} box=${box}`
        observe()
        expect(drawn(), `${tag} mounted`).toEqual(mod.legendLines(widthsOf(keys), 16, box))
        // hidden (Settings open, another chart tab): the keys change once or more, the box may resize meanwhile; the
        // first change may come in the frame the host hides, before its ResizeObserver reports the 0 px box
        hidden = true
        if (rnd() < 0.5) {
          keys = keysOf(pick(displays))
          settle()
        }
        observe()
        for (let n = 1 + Math.floor(rnd() * 3); n > 0; n--) {
          keys = keysOf(pick(displays))
          settle()
          if (rnd() < 0.25) {
            box = 260 + Math.floor(rnd() * 520)
            observe()
          }
        }
        hidden = false
        observe()
        const want = mod.legendLines(widthsOf(keys), 16, box)
        expect(drawn(), `${tag} shown again: ${keys.map((k) => k.key).join(' ')}`).toEqual(want)
        // every line inside the box, or a key alone on its line
        for (const line of drawn()) {
          const w = line.reduce((x, k) => x + (widthsOf(keys)[k] as number), 0) + 16 * (line.length - 1)
          expect(w <= box + 0.5 || line.length === 1, `${tag}: a line ${w.toFixed(1)} px in ${box}`).toBe(true)
        }
        shown++
        if (want.length > 1) twoOrMore++
      }
      expect(shown).toBe(200)
      // the generated rooms break a legend into lines often enough for the rule to bite
      expect(twoOrMore).toBeGreaterThan(40)
    }, 120000)
  })
})

// ---------------------------------------------------------------------------------------------------
describe('the crowded rung (issue U2-cf1-0): every graha drawn on the Vargas tiles at s = 202', () => {
  const e2e = computeChart(
    { name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  const ut = computeChart(
    { name: 'ut', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: { ...CHART1.place, elevation: 14 }, timeMode: 'zone' },
    mergeCalcSettings({}),
  )
  const tiles = (chart: ChartResult, signLabels: boolean, s = 202, dpr = 2): { notWhole: string[]; other: string[]; dense: number } => {
    const notWhole: string[] = []
    const other: string[] = []
    let dense = 0
    for (const style of STYLES) {
      for (const varga of SHODASA) {
        const log: PackLogEntry[] = []
        const sc = scene({ style, varga, s, dpr, cap: 'none', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart, signLabels, log })
        dense += log.filter((e) => e.dense).length
        if (!drawsWhole(sc.audit)) notWhole.push(`${style} ${varga}`)
        other.push(...verifyScene(sc.audit).filter((p) => !/overflow chip used/.test(p)).map((p) => `${style} ${p}`))
      }
    }
    return { notWhole, other, dense }
  }

  it('the e2e chart (Chennai, 15 Mar 1980 06:45) and the unknown-time chart: whole at s = 202 (the tile, the Home brief) and 204 (the intake preview) at the class’s own type, else drawn double, where every one is whole', () => {
    // before the rung: North D2, South D2, East D1 / D2 / D3 / D40 (e2e) and the unknown-time D30 drew "+n". Updated
    // (issues U2-w2r-4, -5, -6): a tile is whole only at its class's own type, one size for the whole chart (a crowded
    // cell at the 9 px floor beside 10 px cells mixed two sizes in North D2), with every lagna-lord rule off the lagna
    // bars' height for 16 px along them (e2e North D2's Mo rule ran 9 px from them) and South's bhāva number on a band of
    // its own (South D2's `MeR 2`). Parāśara's D2 puts all ten tokens in Cancer and Leo; East's triangles at s = 202
    // (67 px legs, the bhāva number in the right angle) hold D1's and D3's crowded signs only at the 9 px floor. Each such
    // tile is not whole (`drawsWhole`, the ChartView `onFit` the grid reads), so the grid draws it on the double tile,
    // where it is whole at its own class's type and verify() finds nothing.
    // Updated (issue U2-f2-2: the grid overflowed by 221 px with three doubles): East XS tucks the bhāva number as South
    // does (0.07 of a South cell, 3.5 px at 202, not 0.05 t + 2 = 5.4), and every row's box keeps LINE_CLEAR inside its
    // cell's level lines. e2e D1's Leo (Ra MaR JuR SaR, Ju the lagna lord's rule) and D3's (Ra / MaR Ve / JuR) now pack at
    // the class's 10 px type; only D2, Parāśara's two signs, is double.
    // Updated (SCOPE I4: no chart text under 10 px at any DPR, so DPR 2 draws XS's bhāva number, furniture and R marker at
    // 10 px, not 9): DPR 2 now holds what DPR 1 holds. East's 67 px triangles no longer hold e2e D1's Leo (Ra MaR JuR
    // SaR: Ma and Sa fold) or D3's, nor the unknown-time chart's, at 202; each is drawn double, where it is whole. At 204
    // (the intake preview's first rung) D3 is whole at DPR 2. The hosts that have no grid grow the picture instead
    // (PrepBrief, the intake preview: ChartView `onFit` on the BRIEF_EDGES ladder, test/ui/briefFit.test.ts)
    const want = (name: 'e2e' | 'ut', s: number, dpr: number): string[] =>
      name === 'e2e'
        ? ['north D2', 'south D2', 'east D1', 'east D2', ...(s === 204 && dpr === 2 ? [] : ['east D3'])]
        : ['south D2', 'east D1', 'east D2', ...(s === 204 && dpr === 2 ? [] : ['east D3'])]
    for (const [name, chart] of [['e2e', e2e], ['ut', ut]] as const) {
      for (const [signLabels, s, dpr] of [[false, 202, 2], [true, 202, 2], [false, 204, 2], [false, 202, 1], [true, 202, 1], [false, 204, 1]] as const) {
        const t = tiles(chart, signLabels, s, dpr)
        const tag = `${name} signLabels ${signLabels} s=${s} dpr=${dpr}`
        expect(t.other, tag).toEqual([])
        expect(t.notWhole, tag).toEqual(want(name, s, dpr))
        // and the rung did the work: crowded cells were packed on it, not by a wider class
        expect(t.dense, tag).toBeGreaterThan(0)
        for (const sv of t.notWhole) {
          const [style, varga] = sv.split(' ') as [(typeof STYLES)[number], VargaKey]
          const dbl = scene({ style, varga, s: TILE_DOUBLE_EDGE, dpr, cap: 'none', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart, signLabels })
          expect([drawsWhole(dbl.audit), dbl.audit.crowdAb, verifyScene(dbl.audit)], `${tag} ${sv}`).toEqual([true, undefined, []])
        }
      }
    }
  })

  it('property over 200 seeded births: every Ṣoḍaśavarga tile that is not whole at the tile edge (ChartView `onFit` false) is whole on the double tile, verify() clean, in every style at DPR 1 and 2', () => {
    // the grid's rule (Vargas: a tile not whole at TILE_EDGE is drawn double) holds only if the double tile draws every
    // graha at its class's own type. SCOPE I4's 10 px floor (no 9 px rung at DPR 2) made more tiles double; the double
    // must still be whole. 19,200 tiles: 552 not whole at 202 (D2 the most, as Parāśara puts all ten in two signs)
    let notWhole = 0
    let rects = 0
    let a = 3
    const rect = (): number => {
      a = (a * 48271) % 2147483647
      return a / 2147483647
    }
    const bad: string[] = []
    for (const b of seededBirths(7, 200)) {
      const chart = computeChart(b, mergeCalcSettings({}))
      for (const varga of SHODASA) {
        const set = chartTokenSet(chart, varga, 'lagna', D)
        if (!set) continue
        for (const style of STYLES) {
          for (const dpr of [1, 2]) {
            if (drawsWhole(scene({ style, varga, s: TILE_EDGE, dpr, cap: 'none', tw: interAny, set, chart }).audit)) continue
            notWhole++
            const dbl = scene({ style, varga, s: TILE_DOUBLE_EDGE, dpr, cap: 'none', tw: interAny, set, chart })
            if (!drawsWhole(dbl.audit) || verifyScene(dbl.audit).length) bad.push(`${b.name} ${style} ${varga} dpr ${dpr}: ${verifyScene(dbl.audit).join('; ')}`)
            // South's and East's doubles are drawn to their span's rectangle (issue U2-q1: East D1 and D3 as squares stopped
            // 9 to 12 px short of their partners' frame lines), only North keeps the square its 45° diagonals need: whole
            // there too, at a span the grid gives (two tracks from 411 to TILE_DOUBLE_MAX_W wide on a device-pixel grid,
            // two rows from 432 to TILE_DOUBLE_MAX high)
            if (style !== 'north') {
              const span = { s: 411 + Math.round(rect() * (TILE_DOUBLE_MAX_W - 411) * dpr) / dpr, sh: 432 + Math.floor(rect() * (TILE_DOUBLE_MAX - 432)) }
              const box = scene({ style, varga, ...span, dpr, cap: 'none', tw: interAny, set, chart })
              rects++
              if (!drawsWhole(box.audit) || verifyScene(box.audit).length) bad.push(`${b.name} ${style} ${varga} dpr ${dpr} ${span.s}×${span.sh}: ${verifyScene(box.audit).join('; ')}`)
            }
          }
        }
      }
    }
    expect(notWhole).toBeGreaterThan(0)
    expect(rects).toBeGreaterThan(100)
    expect(bad).toEqual([])
  }, 180000)

  it('the e2e chart’s East D1 and D3 (not whole at 202 at DPR 2) are whole on the rectangles the Vargas grid measured for them (issue U2-q1)', () => {
    // the spans of U2-q1's e2e run: 1440, two tracks 425.75 wide (device-snapped) under two rows of 454 (the title row
    // 20 off); 1280 dark, from the first track's line at 10 to the partners' right line at 454.33. Drawn as the square
    // of the shorter edge they stopped 9 px (the rows) and 12.3 px (the tracks) short of their partners' frame lines
    for (const [L, R] of [
      [9, 434.75],
      [9, 455.33],
    ] as const) {
      for (const dpr of [1, 2]) {
        const span = doubleTileSpanAt(L, R, 454 - 20, dpr)
        expect(span.sh).toBe(432)
        for (const style of ['south', 'east'] as const) {
          for (const varga of ['D1', 'D3'] as const) {
            const sc = scene({ style, varga, ...span, dpr, cap: 'none', tw: interAny, set: chartTokenSet(e2e, varga, 'lagna', D)!, chart: e2e })
            expect([sc.frame!.w, sc.frame!.h, sc.ground], `${style} ${varga} ${span.s}×${span.sh} dpr ${dpr}`).toEqual([span.s, span.sh, { x: 1, y: 1, w: span.s, h: span.sh }])
            expect([drawsWhole(sc.audit), sc.audit.crowdAb, verifyScene(sc.audit)], `${style} ${varga} ${span.s}×${span.sh} dpr ${dpr}`).toEqual([true, undefined, []])
          }
        }
      }
    }
  })

  it('one abbreviation size per chart (issue U2-w2r-4): a chart that needs the 10 px floor in one cell is set at 10 px in every cell', () => {
    // updated (SCOPE I4): XS's own type is the 10 px floor at every DPR, so no XS chart is set smaller (CHART1 East D30,
    // the case at the old 9 px floor, folds instead: it is drawn double). The rule holds where a class's type is larger:
    // CHART1 East D1 at s = 216 (S, 11 px) packs one crowded triangle only at the floor, so every token is set at 10 px
    for (const dpr of [1, 2]) expect(scene({ style: 'east', varga: 'D30', s: TILE_EDGE, dpr, cap: 'none', tw: interAny }).audit.crowdAb, `dpr ${dpr}`).toBeUndefined()
    const sc = scene({ style: 'east', varga: 'D1', s: 216, cap: 'none', tw: interAny })
    expect(sizeClass(216).ab).toBe(11)
    expect(sc.audit.crowdAb).toBe(MIN_CHART_FONT)
    expect([...new Set(sc.tokens.filter((t) => t.kind === 'natal').map((t) => t.abbr.size))]).toEqual([MIN_CHART_FONT])
    expect(drawsWhole(sc.audit)).toBe(false)
    // and a chart that packs at its class's type keeps it everywhere
    const d9 = scene({ style: 'east', varga: 'D9', s: TILE_EDGE, cap: 'none', tw: interAny, set: chartTokenSet(e2e, 'D9', 'lagna', D)!, chart: e2e })
    expect([d9.audit.crowdAb, [...new Set(d9.tokens.map((t) => t.abbr.size))]]).toEqual([undefined, [sizeClass(TILE_EDGE).ab]])
    // every chart of the sweep draws its natal tokens at one size
    for (const chart of [e2e, ut, c1]) {
      for (const style of STYLES) {
        for (const varga of SHODASA) {
          for (const s of [202, 270, 324]) {
            const q = scene({ style, varga, s, cap: s === 202 ? 'none' : 'dm', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart })
            expect(new Set(q.tokens.filter((t) => t.kind === 'natal').map((t) => t.abbr.size)).size, `${chart.input.name} ${style} ${varga} s=${s}`).toBe(1)
          }
        }
      }
    }
  })

  it('a crowded-rung cell keeps the rung’s own gaps: tokens DENSE_GAP (3 px) apart or more, the lines LINE_CLEAR (2 px), the furniture at the region’s floor (issue U2-cq2)', () => {
    let rows = 0
    let nine = 0
    // updated (SCOPE I4): at s = 202 the rung's type is XS's own (the 10 px floor), so the floor rung is exercised at
    // s = 216 (S, 11 px), where it sets 10 px
    for (const chart of [e2e, ut, c1]) {
      for (const style of STYLES) {
        for (const varga of SHODASA) for (const s of [202, 216]) {
          const log: PackLogEntry[] = []
          const sc = scene({ style, varga, s, cap: 'none', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart, signLabels: false, log })
          for (const e of log.filter((q) => q.dense)) {
            const tag = `${style} ${varga} ${e.ids}`
            // 3 px between words, never the old 2 / 1.5 (at 2 px `Ra Ke Ma` read with 2.5 px of ink between words against
            // up to 1.5 inside one); a crowded cell takes its room from the type (to the 10 px floor) before the gap
            expect(e.gap, tag).toBeGreaterThanOrEqual(DENSE_GAP)
            // the numeral and furniture gap is never under the region's own last rung (North 3, East XS 4, South 2)
            expect(e.agap, tag).toBeGreaterThanOrEqual(style === 'north' ? sc.z.nminGap : style === 'east' ? sc.z.gap : 2)
            // the box's own pitch at the least: rows never closer than the rung's type + 1
            for (let i = 1; i < e.rows.length; i++) expect(e.rows[i]!.y0 - e.rows[i - 1]!.y0, tag).toBeGreaterThanOrEqual((e.ab ?? sc.z.ab) + 1 - 1e-9)
            if (e.ab !== undefined) {
              nine++
              // the rung's own type is the floor (SCOPE I4: 10 px at every DPR), never under it
              expect(e.ab, tag).toBe(MIN_CHART_FONT)
            }
          }
          // drawn: in every row of every cell, each token's box 3 px or more from the next one's (the scene's own advances)
          const byRow = new Map<string, typeof sc.tokens>()
          for (const t of sc.tokens) byRow.set(`${t.sign}|${t.base}`, [...(byRow.get(`${t.sign}|${t.base}`) ?? []), t])
          for (const [k, ts] of byRow) {
            const xs = [...ts].sort((a, b) => a.box.x0 - b.box.x0)
            for (let i = 1; i < xs.length; i++) {
              rows++
              expect(xs[i]!.box.x0 - xs[i - 1]!.box.x1, `${style} ${varga} ${k} ${xs[i - 1]!.id} ${xs[i]!.id}`).toBeGreaterThanOrEqual(DENSE_GAP - 1e-6)
            }
          }
          expect(verifyScene(sc.audit).filter((p) => !/overflow chip used/.test(p)), `${style} ${varga}`).toEqual([])
        }
      }
    }
    expect(rows).toBeGreaterThan(100)
    expect(nine).toBeGreaterThan(0)
  })

  /** Ink of the hover's 2 px line to a box, a numeral's box or the Moon ring (`HOVER_W / 2` off the drawn line). */
  const segDist = (p: Pt, a: Pt, b: Pt): number => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
  }
  const boxSeg = (b: { x0: number; y0: number; x1: number; y1: number }, a: Pt, c: Pt): number => {
    const inside = (p: Pt): boolean => p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1
    if (inside(a) || inside(c)) return 0
    const k: Pt[] = [
      [b.x0, b.y0],
      [b.x1, b.y0],
      [b.x1, b.y1],
      [b.x0, b.y1],
    ]
    let m = Math.min(...k.map((q) => segDist(q, a, c)))
    for (let i = 0; i < 4; i++) m = Math.min(m, segDist(a, k[i]!, k[(i + 1) % 4]!), segDist(c, k[i]!, k[(i + 1) % 4]!))
    return m
  }
  const hoverGround = (sc: Scene): { d: number; what: string }[] => {
    const segs = sc.cells.flatMap((c) => {
      const p = c.hover.split(' ').map((q) => q.split(',').map(Number) as unknown as Pt)
      return p.map((a, i) => [a, p[(i + 1) % p.length]!] as [Pt, Pt])
    })
    const out: { d: number; what: string }[] = []
    for (const t of sc.tokens) out.push({ d: Math.min(...segs.map(([a, b]) => boxSeg(t.box, a, b))) - HOVER_W / 2, what: `token ${t.id}` })
    for (const n of sc.audit.numClear) {
      // the ring's ink: its radius and half its 1 px stroke (n.r carries RING_INK, half the ring's and half the line's)
      const d = n.r
        ? Math.min(...segs.map(([a, b]) => segDist([n.x, n.y], a, b))) - (n.r - 0.5)
        : Math.min(...segs.map(([a, b]) => boxSeg({ x0: n.x - n.hw, x1: n.x + n.hw, y0: n.y - n.hh, y1: n.y + n.hh }, a, b)))
      out.push({ d: d - HOVER_W / 2, what: `numeral ${n.label}${n.r ? ' ring' : ''}` })
    }
    return out
  }

  it('the hover’s 2 px line keeps 1 px of ground to every token box and every numeral’s ink: e2e, CHART1 and unknown-time, every style and Ṣoḍaśavarga at s = 202 (issue U2-cq2)', () => {
    // the packer's and verify()'s clearances from a line's centre are the hover's half width and 1 px of ground
    expect(LINE_CLEAR - HOVER_W / 2).toBe(1)
    expect(NUM_CLEAR - HOVER_W / 2).toBe(1)
    // the line is drawn where the house's lines are (SceneCell.hover, on the device grid), so this measures what is drawn
    let n = 0
    let least = Infinity
    for (const [name, chart] of [['e2e', e2e], ['CHART1', c1], ['ut', ut]] as const) {
      for (const style of STYLES) {
        for (const varga of SHODASA) {
          for (const signLabels of [false, true]) {
            const sc = scene({ style, varga, s: 202, cap: 'none', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart, signLabels })
            for (const g of hoverGround(sc)) {
              n++
              least = Math.min(least, g.d)
              expect(g.d, `${name} ${style} ${varga}${signLabels ? ' signs' : ''} ${g.what}`).toBeGreaterThanOrEqual(1 - 1e-6)
            }
          }
        }
      }
    }
    expect(n).toBeGreaterThan(1000)
    // and nothing is held further off than it must be at the tile edge: the tightest is exactly the 1 px
    expect(least).toBeLessThan(1.05)
  })

  it('verify() reports a box inside the hover’s reach and a rule that runs on with a North lagna bar', () => {
    const sc = scene({ style: 'north', varga: 'D1', s: 202, tw: interAny })
    expect(verifyScene(sc.audit)).toEqual([])
    const A = structuredClone(sc.audit)
    const r = A.regions.find((q) => q.cell && q.boxes.length)!
    const b = r.boxes[0]!
    // the box moved onto its cell's first vertex: inside the hover's line
    const [vx, vy] = r.cell![0]!
    const w = b.x1 - b.x0
    const h = b.y1 - b.y0
    const cx = r.cell!.reduce((t, p) => t + p[0], 0) / r.cell!.length
    const cy = r.cell!.reduce((t, p) => t + p[1], 0) / r.cell!.length
    const ux = Math.sign(cx - vx)
    const uy = Math.sign(cy - vy)
    Object.assign(b, ux >= 0 ? { x0: vx + 0.5, x1: vx + 0.5 + w } : { x0: vx - 0.5 - w, x1: vx - 0.5 })
    Object.assign(b, uy >= 0 ? { y0: vy + 0.5, y1: vy + 0.5 + h } : { y0: vy - 0.5 - h, y1: vy - 0.5 })
    expect(verifyScene(A).some((p) => p.includes(`${b.id} crowds its cell's lines`))).toBe(true)
    // a rule at the lower bar's height, 2 px off its end: one saffron run
    const B = structuredClone(sc.audit)
    const bar = B.bars[1]!
    const t = B.regions.flatMap((q) => q.boxes).find((q) => q.rule)!
    t.rule = { x0: bar.x0 - 2 - 12, x1: bar.x0 - 2, y0: bar.y0, y1: bar.y1 + 0.5 }
    expect(verifyScene(B).some((p) => p.includes(`the rule under ${t.id} runs on with a lagna bar`))).toBe(true)
    // and 9 px off its end at its height (issue U2-w2r-5: e2e North D2's Mo rule read as running into the bars), but
    // not past LAGNA_RUN_H
    t.rule = { x0: bar.x0 - 9 - 12, x1: bar.x0 - 9, y0: bar.y0, y1: bar.y1 + 0.5 }
    expect(verifyScene(B).some((p) => p.includes(`the rule under ${t.id} runs on with a lagna bar`))).toBe(true)
    t.rule = { x0: bar.x0 - LAGNA_RUN_H - 12, x1: bar.x0 - LAGNA_RUN_H, y0: bar.y0, y1: bar.y1 + 0.5 }
    expect(verifyScene(B).some((p) => p.includes('runs on with a lagna bar'))).toBe(false)
    // the same rule LAGNA_RUN_V under the bar's height is clear
    t.rule = { x0: bar.x0 - 2 - 12, x1: bar.x0 - 2, y0: bar.y1 + LAGNA_RUN_V, y1: bar.y1 + LAGNA_RUN_V + 1.5 }
    expect(verifyScene(B).some((p) => p.includes('runs on with a lagna bar'))).toBe(false)
  })

  it('a North lagna-lord rule keeps 2 px off the lagna bars’ height out to 16 px along them, everywhere (issues U2-cq2, U2-w2r-5)', () => {
    const near: string[] = []
    for (const [name, chart] of [['e2e', e2e], ['CHART1', c1], ['ut', ut]] as const) {
      for (const s of [202, 224, 324]) {
        for (const varga of SHODASA) {
          const sc = scene({ style: 'north', varga, s, cap: s === 324 ? undefined : 'none', tw: interAny, set: chartTokenSet(chart, varga, 'lagna', D)!, chart, signLabels: false })
          expect(verifyScene(sc.audit).filter((p) => /lagna bar/.test(p)), `${name} ${varga} s=${s}`).toEqual([])
          for (const b of sc.audit.regions.flatMap((r) => r.boxes)) {
            if (!b.rule) continue
            for (const bar of sc.audit.bars) {
              const dx = Math.max(bar.x0 - b.rule.x1, b.rule.x0 - bar.x1)
              const dy = Math.max(bar.y0 - b.rule.y1, b.rule.y0 - bar.y1)
              if (dx < LAGNA_RUN_H && dy < LAGNA_RUN_V - 1e-6) near.push(`${name} ${varga} s=${s} ${b.id} ${dx.toFixed(2)} along, ${Math.max(0, dy).toFixed(2)} off`)
            }
          }
        }
      }
    }
    // updated (issue U2-w2r-5): there is no exception any more. The one cell that could not keep 16 px, e2e D2 at the
    // tile edge (Leo in house 2 under the bars: Ra Ke MaR Mo / Ju Me, Mo the lagna lord, the Moon's ring at the
    // numeral), drew Mo's rule 9 px along the bar at its height, and it read as running into the bars. That tile is now
    // not whole (`drawsWhole`) and the grid draws it double, where the rule keeps its distance
    expect(LAGNA_RUN_H).toBe(16)
    expect(near).toEqual([])
    const d2 = (s: number): Scene => scene({ style: 'north', varga: 'D2', s, cap: 'none', tw: interAny, set: chartTokenSet(e2e, 'D2', 'lagna', D)!, chart: e2e, signLabels: false })
    expect(drawsWhole(d2(TILE_EDGE).audit)).toBe(false)
    expect([drawsWhole(d2(TILE_DOUBLE_EDGE).audit), verifyScene(d2(TILE_DOUBLE_EDGE).audit)]).toEqual([true, []])
  })

  it('the double tile holds any load: all ten bodies in any one sign, every style, DPR 1 and 2, sign labels on and off, at every edge a double tile is drawn at (U2.md §6)', () => {
    // a 202 px tile cannot hold every load (U2.md §6, re-measured at the 10 px floor: an East or a North triangle chips
    // from four tokens, a South square from five), so a tile that is not whole there is drawn on two tracks and two
    // rows: two 204 px tracks and the gap between them (5 px at the least), less the pad, so 411 and up, to the span's
    // own height (`doubleTileEdge`, issue U2-f2-3: two 224 px rows and their gap under the title row, 432; a foot row
    // adds to it), at most TILE_DOUBLE_MAX, past class M into L. The worst load: the lagna and the nine grahas in one
    // sign, R on the five that can be retrograde, C on Me and Ve, an arrow on Ju and Ma, the lagna lord's rule. Sign
    // labels are South's and East's furniture only
    expect(TILE_EDGE).toBe(202)
    expect(sizeClass(TILE_DOUBLE_EDGE).k).toBe('M')
    expect([sizeClass(TILE_DOUBLE_MAX).k, TILE_DOUBLE_MAX]).toEqual(['L', 470])
    const LORD = ['', 'Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
    const RET = new Set(['Ma', 'Me', 'Ju', 'Ve', 'Sa'])
    const base = chartTokenSet(e2e, 'D1', 'lagna', D)!
    // every edge to 432 at DPR 2 (a Mac's own screen), then every fourth to TILE_DOUBLE_MAX with both sides of the M / L
    // line; at DPR 1 the compact tier's, 1440's least, TILE_DOUBLE_EDGE and the L edges (a sweep of every edge 405 … 470
    // at both ratios, with and without sign labels, was clean too; it takes minutes)
    const EVERY = [...Array.from({ length: 432 - 410 }, (_, i) => 411 + i), 436, 440, 443, 444, 448, 452, 456, 460, 464, 468, TILE_DOUBLE_MAX]
    const SOME = [411, 412, 413, 2 * 204 + 10 - 2, TILE_DOUBLE_EDGE, 432, 443, 444, 450, TILE_DOUBLE_MAX]
    const bad: string[] = []
    let n = 0
    for (let sign = 1; sign <= 12; sign++) {
      const lord = LORD[sign] as ChartTokenSet['lagnaLord']
      const set: ChartTokenSet = {
        ...base,
        lagnaSign: sign,
        lagnaLord: lord,
        tokens: base.tokens.map((t, k) => ({ ...t, sign, deg: 1 + 2.5 * k, retro: RET.has(t.id), combust: t.id === 'Me' || t.id === 'Ve', arrow: t.id === 'Ju' ? 'up' : t.id === 'Ma' ? 'down' : null, ll: t.id === lord })),
      }
      expect(set.tokens.filter((t) => t.ll).map((t) => t.id)).toEqual([lord])
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          for (const signLabels of style === 'north' ? [false] : [false, true]) {
            for (const s of dpr === 2 ? EVERY : SOME) {
              n++
              const sc = scene({ style, s, dpr, cap: 'none', tw: interAny, set, chart: e2e, signLabels })
              if (!drawsWhole(sc.audit) || verifyScene(sc.audit).length) bad.push(`${style} sign ${sign} DPR ${dpr} labels ${signLabels} s=${s}: ${verifyScene(sc.audit).join('; ')}`)
            }
          }
        }
      }
    }
    expect(n).toBe(12 * (1 + 2 + 2) * (EVERY.length + SOME.length))
    expect(bad).toEqual([])
  })

  it('a double tile is drawn to its span’s rectangle, its frame on both tracks’ and both rows’ lines, and holds any load there (issue U2-q2-3)', () => {
    // the measured spans (QA U2-q2): 1440 with the inspector 428.5 × 434, without it 447 × 434; 1280 with it 446 × 434,
    // without it 413 × 434. A square stopped 5 … 21 px short of a frame line beside it; the rectangle fills each
    const rows = 2 * 224 + 6 - 20
    for (const [w, h, s, sh] of [
      [428.5, rows, 426, 432],
      [447, rows, 445, 432],
      [446.33, rows, 444, 432],
      [413, rows, 411, 432],
    ] as const) expect(doubleTileSpan(w, h)).toEqual({ s, sh })
    expect(doubleTileSpan(600, 600)).toEqual({ s: TILE_DOUBLE_MAX_W, sh: TILE_DOUBLE_MAX })
    // the drawing is s + 2 by sh + 2, its frame's centre lines s and sh apart, every style's cells tiling that rectangle
    for (const style of STYLES) {
      const sc = scene({ style, s: 445, sh: 432, cap: 'none', tw: interAny })
      expect([sc.W, sc.H, sc.frame!.w, sc.frame!.h, sc.z.k]).toEqual([447, 434, 445, 432, 'M'])
      const xs = sc.cells.flatMap((c) => c.poly.map((p) => p[0]))
      const ys = sc.cells.flatMap((c) => c.poly.map((p) => p[1]))
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], style).toEqual([1, 446, 1, 433])
      // the twelve cells' areas add up to the rectangle less its centre caption (South's four centre cells, East's one)
      const area = (p: readonly Pt[]): number => Math.abs(p.reduce((a, q, i) => a + q[0] * (p[(i + 1) % p.length] as Pt)[1] - (p[(i + 1) % p.length] as Pt)[0] * q[1], 0)) / 2
      expect(sc.cells.reduce((a, c) => a + area(c.poly), 0), style).toBeCloseTo((445 * 432 * { north: 1, south: 12 / 16, east: 8 / 9 }[style]), 6)
    }
    // the worst load (the test above) in every style, DPR 1 and 2, sign labels on and off, at the spans a grid gives a
    // double: widths from two tracks and a 5 px gap to TILE_DOUBLE_MAX_W, heights from the rows' 432 (and a foot row's more)
    const LORD = ['', 'Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const
    const RET = new Set(['Ma', 'Me', 'Ju', 'Ve', 'Sa'])
    const base = chartTokenSet(c1, 'D1', 'lagna', D)!
    const SPANS: [number, number][] = [
      [411, 432],
      [426, 432],
      [445, 432],
      [460, 432],
      [TILE_DOUBLE_MAX_W, 432],
      [411, 450],
      [TILE_DOUBLE_MAX_W, TILE_DOUBLE_MAX],
    ]
    const bad: string[] = []
    let n = 0
    for (let sign = 1; sign <= 12; sign++) {
      const lord = LORD[sign] as ChartTokenSet['lagnaLord']
      const set: ChartTokenSet = {
        ...base,
        lagnaSign: sign,
        lagnaLord: lord,
        tokens: base.tokens.map((t, k) => ({ ...t, sign, deg: 1 + 2.5 * k, retro: RET.has(t.id), combust: t.id === 'Me' || t.id === 'Ve', arrow: t.id === 'Ju' ? 'up' : t.id === 'Ma' ? 'down' : null, ll: t.id === lord })),
      }
      for (const style of STYLES) {
        for (const dpr of [1, 2]) {
          for (const signLabels of style === 'north' ? [false] : [false, true]) {
            for (const [s, sh] of SPANS) {
              n++
              const sc = scene({ style, s, sh, dpr, cap: 'none', tw: interAny, set, signLabels })
              if (!drawsWhole(sc.audit) || verifyScene(sc.audit).length) bad.push(`${style} sign ${sign} DPR ${dpr} labels ${signLabels} ${s}×${sh}: ${verifyScene(sc.audit).join('; ')}`)
            }
          }
        }
      }
    }
    expect(n).toBe(12 * (1 + 2 + 2) * 2 * SPANS.length)
    expect(bad).toEqual([])
    // the e2e chart's crowded D2 (not whole at 202) is whole on each measured span, in every style
    for (const style of STYLES) {
      for (const [s, sh] of [
        [426, 432],
        [445, 432],
        [444, 432],
        [411, 432],
      ] as const) {
        const sc = scene({ style, varga: 'D2', s, sh, cap: 'none', tw: interAny, set: chartTokenSet(e2e, 'D2', 'lagna', D)!, chart: e2e, signLabels: false })
        expect([drawsWhole(sc.audit), verifyScene(sc.audit)], `${style} ${s}×${sh}`).toEqual([true, []])
      }
    }
  })

  it('the ground fills the drawing’s rectangle; a double tile’s drawn height never exceeds its host’s, nor is stretched (issues U2-q3-n1, -n2)', () => {
    // n1: the ground (`rect.chart-bg`) was drawn s × s, so a double tile taller than wide showed the canvas's ground in a
    // band inside the bottom of its frame (423 × 432: 8.5 CSS px; 411 × 432: 36.5). It is the drawing's own rectangle,
    // under the frame's centre lines on every side, in every style, square or not, frame or none
    for (const style of STYLES) {
      for (const [s, sh] of [
        [202, 202],
        [324, 324],
        [423, 432],
        [411, 432],
        [445, 432],
        [TILE_DOUBLE_MAX_W, TILE_DOUBLE_MAX],
      ] as const) {
        for (const dpr of [1, 2]) {
          const sc = scene({ style, s, sh, dpr, cap: 'none', tw: interAny })
          expect(sc.ground, `${style} ${s}×${sh} DPR ${dpr}`).toEqual({ x: 1, y: 1, w: s, h: sh })
          const f = sc.frame!
          // the frame's centre lines lie on the ground's edges (to the device snap): no ground outside, none missing inside
          for (const [a, b] of [
            [f.x, sc.ground.x],
            [f.y, sc.ground.y],
            [f.x + f.w, sc.ground.x + sc.ground.w],
            [f.y + f.h, sc.ground.y + sc.ground.h],
          ] as const) expect(Math.abs(a - b), `${style} ${s}×${sh} DPR ${dpr}`).toBeLessThanOrEqual(0.5 / dpr + 1e-9)
        }
      }
      const off = scene({ style, s: 411, sh: 432, cap: 'none', tw: interAny, frame: false })
      expect(off.ground).toEqual({ x: 1, y: 1, w: 411, h: 432 })
    }
    // ChartView draws that rectangle (and the not-computed varga's box its s × sh), never an s × s square
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    expect(view).toMatch(/<rect className="chart-bg" x=\{scene\.ground\.x\} y=\{scene\.ground\.y\} width=\{scene\.ground\.w\} height=\{scene\.ground\.h\} \/>/)
    expect(view).not.toMatch(/className="chart-bg"[^>]*height=\{s\}/)
    expect(view).toMatch(/stageEdges\(ref, width, PAD, MIN_EDGE, props\.height\)/)
    // n2 (QA q3: a double tile latched at 448 and 470 against its rows' 432): the drawn height never exceeds the host's,
    // whatever the stage, so no lagging width can raise the box a host measures; where the stage holds the reference
    // edge it is the host's own; narrower, the rectangle is drawn smaller as a whole, never stretched (the height alone
    // the host's drew the e2e's narrowed D2 tile at 138 × 432)
    const rows = 2 * 224 + 6 - 20 - 2
    for (const stage of [null, 120, 140, 200, 300, 412.5, 425, 446, 447, 447.9, 600]) {
      const e = stageEdges(445, stage, 1, 120, rows)
      const s = stage === null ? 445 : Math.max(120, Math.min(445, Math.floor(stage - 2)))
      expect(e.s, `stage ${stage}`).toBe(s)
      expect(e.sh!, `stage ${stage}`).toBeLessThanOrEqual(432)
      expect(e.sh, `stage ${stage}`).toBe(s === 445 ? 432 : Math.max(120, Math.floor((432 * s) / 445)))
      // the aspect is the host's to a pixel (or the class floor's)
      if (e.sh! > 120) expect(Math.abs(e.sh! / e.s - 432 / 445) * e.s, `stage ${stage}`).toBeLessThan(1)
    }
    expect(stageEdges(445, 140, 1, 120, rows)).toEqual({ s: 138, sh: 133 })
    expect(stageEdges(445, 447, 1, 120, 432.75)).toEqual({ s: 445, sh: 432 })
    expect(stageEdges(445, 447, 1, 120, 80)).toEqual({ s: 445, sh: 120 })
    // a chart without a host height is square (sh undefined: buildScene draws s × s)
    expect(stageEdges(202, 204, 1, 120)).toEqual({ s: 202, sh: undefined })
    expect(stageEdges(324, 280.6, 1, 120)).toEqual({ s: 278, sh: undefined })
  })

  it('a double tile’s side lines fall on its column partners’ lines to the device pixel: its width edge is its span’s device-snapped width (QA coh-q2)', () => {
    // QA coh-q2 (R4): the double D2 stood off its partners' frame lines. Drawn to its span's rectangle, its free side was
    // still a device pixel inside its partner's line: the whole-px floor of a fractional span (445.4 → 443, 413.4 → 411;
    // right line at device x 1388 / 1260 against 1389 / 1261 at DPR 2). The browser sets every drawing on the device
    // grid, so a single tile's frame lines are round(dpr · cell edge) + dpr · (1 | 203) device px; the double's are its
    // own snapped edge plus dpr · (1 | 1 + s). doubleTileSpanAt makes them meet at both ends, whichever end it stands on.
    const snapped = (x: number, d: number): number => Math.round(x * d)
    let n = 0
    for (const d of [1, 2]) {
      for (let k = 0; k < 64; k++) {
        const L = 200 + k / 64 // the span's left: the first track's, as LayoutUnit places it (1/64 px)
        for (const gap of [5.4, 7.6, 17.75, 20.5, 37.4, 38.33]) {
          const R = L + 2 * 204 + gap
          const { s, sh } = doubleTileSpanAt(L, R, 2 * 224 + 6 - 20, d)
          expect(sh).toBe(432)
          // a whole number of device pixels, never more than the span less the pad by a device pixel
          expect(Number.isInteger(s * d), `${L} ${gap} DPR ${d}`).toBe(true)
          expect(s, `${L} ${gap} DPR ${d}`).toBeLessThanOrEqual(R - L - 2 + 1 / d)
          // partners: the single tile under the first track (left line) and under the last (right line)
          const pLeft = snapped(L, d) + d * 1
          const pRight = snapped(R - 204, d) + d * 203
          // standing on its first track's line, and on its last's (`data-align="end"`: its drawing's left is R − (s + 2))
          for (const x0 of [L, R - (s + 2)]) {
            expect([snapped(x0, d) + d * 1, snapped(x0, d) + d * (1 + s)], `${L} ${gap} DPR ${d} from ${x0}`).toEqual([pLeft, pRight])
            n++
          }
        }
      }
    }
    expect(n).toBe(2 * 64 * 6 * 2)
    // the 1280 span the QA measured (413.4 px from x 218.55): 411.5 at DPR 2, 411 at DPR 1; and the cap holds
    expect(doubleTileSpanAt(218.55, 631.95, 434, 2)).toEqual({ s: 411.5, sh: 432 })
    expect(doubleTileSpanAt(218.55, 631.95, 434, 1)).toEqual({ s: 411, sh: 432 })
    expect(doubleTileSpanAt(0, 600, 600, 2)).toEqual({ s: TILE_DOUBLE_MAX_W, sh: TILE_DOUBLE_MAX })
    // ChartView keeps such an edge where its stage holds it (no floor to a whole px), and a whole-px edge as before
    expect(stageEdges(411.5, 413.5, 1, 120, 432)).toEqual({ s: 411.5, sh: 432 })
    expect(stageEdges(411.5, 413.4, 1, 120, 432)).toEqual({ s: 411, sh: Math.floor((432 * 411) / 411.5) })
    for (const stage of [203.9, 204, 204.6, 260]) expect(stageEdges(202, stage, 1, 120).s, `stage ${stage}`).toBe(Math.min(202, Math.floor(stage - 2)))
    // and the scene draws it: the frame's right line centred on the device grid at pad + s, the ground s × sh, every
    // style whole with the e2e chart's crowded D2 (the double tile's load), verify() clean
    for (const style of STYLES) {
      const sc = scene({ style, varga: 'D2', s: 411.5, sh: 432, dpr: 2, cap: 'none', tw: interAny, set: chartTokenSet(e2e, 'D2', 'lagna', D)!, chart: e2e, signLabels: false })
      expect([sc.frame!.x + sc.frame!.w, sc.W, sc.ground.w, sc.ground.h], style).toEqual([412.5, 413.5, 411.5, 432])
      expect([drawsWhole(sc.audit), verifyScene(sc.audit)], style).toEqual([true, []])
    }
  })

  it('a compact chart’s fit is judged on its fit edge’s square only, never on a taller drawing at that width (round U2-f4)', () => {
    // the premise of the loop: the e2e chart's Parāśara D2 is not whole at the 202 square in any style, and is whole at
    // 202 × 432 (a double tile drawn at the single cell's lagging width and its span's height)
    for (const style of STYLES) {
      const set = chartTokenSet(e2e, 'D2', 'lagna', D)!
      const sq = scene({ style, varga: 'D2', s: 202, cap: 'none', tw: interAny, set, chart: e2e, signLabels: false })
      const tall = scene({ style, varga: 'D2', s: 202, sh: 432, cap: 'none', tw: interAny, set, chart: e2e, signLabels: false })
      expect([drawsWhole(sq.audit), drawsWhole(tall.audit)], style).toEqual([false, true])
    }
    // so ChartView lets the drawn scene answer `onFit` only where it is the fit edge's square; elsewhere it builds that square
    expect(isFitSquare(202, undefined, 202)).toBe(true)
    expect(isFitSquare(202, 202, 202)).toBe(true)
    expect(isFitSquare(202, 432, 202)).toBe(false)
    expect(isFitSquare(204, undefined, 202)).toBe(false)
    expect(isFitSquare(204, undefined, 204)).toBe(true)
    expect(isFitSquare(445, 432, 202)).toBe(false)
    const view = readFileSync(join('src/renderer/src/components', 'ChartView.tsx'), 'utf8')
    expect(view).toMatch(/const atTile = isFitSquare\(s, sh, fitEdge\)/)
  })

  it('a double tile’s edge is its measured span’s, width or height under the title row, less the pad (issue U2-f2-3)', () => {
    // 1440: two tracks and a 20.5 px gap (428.5) by two 224 px rows and their 6 px gap under the 20 px title row (434):
    // the width binds, 426 (a 428 px drawing in 428.5); a wider gap leaves the rows to bind, 432, not TILE_DOUBLE_EDGE's
    // 426, so a double fills its two rows (20 + 432 + 2 = 454) and every double of a grid has that one height; never past
    // TILE_DOUBLE_MAX, the edge the test above holds any load to
    expect(doubleTileEdge(2 * 204 + 20.5, 2 * 224 + 6 - 20)).toBe(426)
    expect(doubleTileEdge(2 * 204 + 44, 2 * 224 + 6 - 20)).toBe(432)
    expect(doubleTileEdge(2 * 204 + 5, 2 * 224 + 6 - 20)).toBe(411)
    expect(doubleTileEdge(600, 600)).toBe(TILE_DOUBLE_MAX)
  })

  it('the Overview slot holds CHART1 and the e2e chart whole at the class’s own type at every edge 266 … 324, DPR 1 and 2, every style (issue U2-f2-4)', () => {
    // East's triangles above XS kept their corner furniture's band whole: CHART1's D2 Leo (eight: As Su Mo Ma Me JuR Ve
    // Sa) and the e2e D2's (six: Mo MaR MeR JuR Ra Ke) drew a "+n" chip at DPR 1 (s 266 … 287) or fell to the 9 px floor
    // at DPR 2. A crowded triangle now shares that band as XS does, at the class's token gap (`PackRegion.dense.agap`),
    // with the box's own 2 px 7 px of ground or more; the class ladder keeps the band whole first, so only a cell that
    // fits nowhere else shares it. Degrees off (the default `labels.chartDegrees`), sign labels off (the default)
    const bad: string[] = []
    let n = 0
    for (const [name, chart] of [['CHART1', c1], ['e2e', e2e]] as const) {
      for (const varga of ['D1', 'D2', 'D9'] as const) {
        const set = chartTokenSet(chart, varga, 'lagna', D)!
        for (const style of STYLES) {
          for (const dpr of [1, 2]) {
            for (let s = 266; s <= 324; s += style === 'east' ? 1 : 2) {
              n++
              const sc = scene({ style, varga, s, dpr, cap: 'none', tw: interAny, set, chart, signLabels: false })
              const v = verifyScene(sc.audit)
              if (!drawsWhole(sc.audit) || v.length) bad.push(`${name} ${style} ${varga} s=${s} DPR ${dpr}: chips ${sc.audit.chips} crowdAb ${sc.audit.crowdAb ?? '-'} ${v.join('; ')}`)
            }
          }
        }
      }
    }
    expect(n).toBeGreaterThan(1000)
    expect(bad).toEqual([])
    // the shared band keeps the class's token gap between the bhāva number's box (its ink + 2 px) and a token
    const sc = scene({ style: 'east', varga: 'D2', s: 266, dpr: 1, cap: 'none', tw: interAny, signLabels: false })
    let shared = 0
    for (const r of sc.audit.regions) {
      for (const f of r.avoid) {
        for (const b of r.boxes) {
          if (b.y1 <= f.y0 || b.y0 >= f.y1) continue
          shared++
          expect(Math.max(f.x0 - b.x1, b.x0 - f.x1), b.id).toBeGreaterThanOrEqual(sc.z.gap - 1e-9)
        }
      }
    }
    expect(shared).toBeGreaterThan(0)
  })

  it('East XS tucks the bhāva number into the right angle as South’s XS does: 0.07 of a South cell from both legs (issue U2-f2-2)', () => {
    for (const s of [196, 202, 204, 215]) {
      const sc = scene({ style: 'east', s, tw: interAny, signLabels: false })
      const t = s / 3
      const fi = 0.07 * (s / 4)
      const nums = sc.furniture.filter((f) => f.cls.includes('efurn'))
      expect(nums.length, `s=${s}`).toBe(8)
      for (const f of nums) {
        // the number's anchor is fi in from the vertical leg; its baseline fi up from a level foot leg (top legs: fi down
        // to the cap line), snapped to the device grid
        const xs = [1, 1 + t, 1 + 2 * t, 1 + s].map((x) => Math.abs(f.x - x))
        expect(Math.min(...xs), `s=${s} ${f.text}`).toBeCloseTo(fi, 6)
      }
    }
    // above XS DESIGN's 0.05 t + 2
    const m = scene({ style: 'east', s: 324, tw: interAny, signLabels: false }).furniture.filter((f) => f.cls.includes('efurn'))
    expect(m.length).toBe(8)
    for (const f of m) expect(Math.min(...[1, 109, 217, 325].map((x) => Math.abs(f.x - x)))).toBeCloseTo(0.05 * 108 + 2, 6)
  })

  it('a tile drawn under its floor says so by name (U2.md §6), never only by a "+n" chip', () => {
    // (updated, issue U2-w2r-5: e2e North D2 is now drawn double, so the floor is shown on D9, whole at the tile edge)
    const at = (s: number): string[] => verifyScene(scene({ style: 'north', varga: 'D9', s, tw: interAny, set: chartTokenSet(e2e, 'D9', 'lagna', D)!, chart: e2e, floor: 202 }).audit)
    expect(at(201).some((p) => p.endsWith('drawn at s=201, below the tile floor 202'))).toBe(true)
    expect(at(202)).toEqual([])
  })

  it('"Show as table" says each drawn arrow in the token\'s spoken words, after the arrow (SCOPE C140, U2 §2)', async () => {
    // The table's cell draws its arrow hidden from screen readers (`aria-hidden` svg). It said an arrow open on a fixed
    // sign as `(exalted varies with birth time)`, and nothing for an arrow open with its sign or for a plain arrow. Now
    // each drawn arrow is followed by `arrowWords`, the words spokenToken says. Charts: CHART1 (known time: plain
    // arrows), soundness chart 10 under `localNoon` (Mercury exalted, its sign open; IR-BT §6.3) and EX-D-01 (Chennai
    // 1987-03-06, time unknown: the Moon's exaltation decided by the day, none at the working moment; SCOPE C127)
    type El = ReturnType<typeof createElement>
    const cv = (await import(/* @vite-ignore */ '../../src/renderer/src/components/ChartView' + '.tsx')) as { ChartTable: (p: Record<string, unknown>) => El }
    const input10 = randomCases(12, 4)[10]!.input
    const chart10 = computeChart(input10, mergeCalcSettings({ core: { ayanamsa: { mode: 'KRISHNAMURTI' } } }))
    const exD01 = computeChart({ name: 'EX-D-01', dateTime: { year: 1987, month: 3, day: 6, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHART1.place, timeMode: 'zone' }, mergeCalcSettings({}))
    const kinds = { plain: 0, openSign: 0, openKey: 0, exaltOpen: 0 }
    for (const [name, chart] of [['CHART1', c1], ['chart 10', chart10], ['EX-D-01', exD01]] as const) {
      for (const [vk, from] of [['D1', 'moon'] as const, ...SHODASA.map((k) => [k, 'lagna'] as const)]) {
        const set = chartTokenSet(chart, vk, from, D)!
        const at = `${name} ${vk} ${from}`
        const table = renderToStaticMarkup(createElement(cv.ChartTable, { set, order: 'longitude', numbers: null, notComputed: false, W: 400, numerals: 'latin', letters: { R: 'R', C: 'C' }, title: 'Rāśi' }))
        // every drawn arrow is followed at once by its words
        const arrows = (table.match(/<svg class="ct-arw/g) ?? []).length
        const said = [...table.matchAll(/<svg class="ct-arw[^"]*"[^>]*>(?:(?!<\/svg>).)*<\/svg><span class="visually-hidden"> ([^<]*)<\/span>/g)].map((m) => m[1]!)
        expect(said.length, at).toBe(arrows)
        const drawn = set.tokens.filter((t) => t.arrow !== null)
        const words = drawn.map((t) => arrowWords(t.arrow!, { exaltOpen: t.exaltOpen, arrow: t.arrowVaries, sign: t.varies }))
        expect([...said].sort(), at).toEqual([...words].sort())
        // the same words as the token's spoken line, and never the old form
        for (const [i, t] of drawn.entries()) expect(t.spoken, `${at} ${t.id}`).toContain(words[i]!)
        expect(table, at).not.toMatch(/\((?:exalted|debilitated) varies/)
        for (const t of drawn) {
          if (t.exaltOpen) kinds.exaltOpen += 1
          else if (t.varies) kinds.openSign += 1
          else if (t.arrowVaries) kinds.openKey += 1
          else kinds.plain += 1
        }
      }
    }
    // not vacuous: plain arrows, arrows open with their sign, and the third case are each said
    expect(kinds.plain).toBeGreaterThan(0)
    expect(kinds.openSign).toBeGreaterThan(0)
    expect(kinds.exaltOpen).toBeGreaterThan(0)
    expect(arrowWords('up', { exaltOpen: true, arrow: true, sign: false })).toBe(EXALT_OPEN_WORDS)
    expect(arrowWords('down', { exaltOpen: false, arrow: false, sign: true })).toBe(`debilitated (${VARIES})`)
    expect(arrowWords('up', { exaltOpen: false, arrow: false, sign: false })).toBe('exalted')
  })

})
