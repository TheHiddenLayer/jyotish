/**
 * The Bhāveśa Web (T1-08; docs/spec/redesign/IN-bhavesha.md; INSTRUMENTS-PORT §6.9 unit tests). Every lordship row,
 * chain, exchange and yoga item is the engine's own (computeChart on test/fixtures/instrument-states.json's reference,
 * second chart, unknown-time and polar inputs, and two more unknown-time inputs: the second chart's date with the time
 * unknown, whose Candra-lagna web holds an exchange, and Chennai 16 Mar 1980, whose Moon changes sign); the layout is the web's own pure function at the chart edges s = 324
 * and 270 (the slot at 1440 and 1280), both count directions. The companion chart's cells (T-EQ) are labels.ts
 * `cellTokens` of the D1 (or the Candra lagna chart) under the default display settings.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, PlanetId, PointId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { angleFmt, angleText, arcShown, cellVaries, factVaries, latitudeShown, motionText, orbVaryKey, stateTags, stateTagVaries, type AngleFmt, type StateTag } from '../../../src/renderer/src/components/planetFacts'
import { ANGLE_TOLERANCE_DEG, auditScene } from '../../../src/renderer/src/instruments/kit/audit'
import { dayArc, lonSpoken, noonScan } from '../../../src/renderer/src/instruments/kit/format'
import { flagName } from '../../../src/renderer/src/instruments/suryantara/view'
import type { Mark, Scene } from '../../../src/renderer/src/instruments/kit/scene'
import { countTheta, type WheelDirection } from '../../../src/renderer/src/model/wheel'
import { ordinal } from '../../../src/renderer/src/model/saturnCycle'
import { cellOrder, cellTokens, chartTokenSet } from '../../../src/renderer/src/model/labels'
import { labelModeOf, pointEnglish, signName } from '../../../src/renderer/src/model/names'
import { displayZone } from '../../../src/renderer/src/model/time'
import { testTextWidth as measure } from '../../../src/renderer/src/model/layout'
import { bodyHeight, boxAxisDist, cursorR, dotAt, FRAME_ROW_GAP, headBoxDist, KEY_ROW_GAP, layoutOf, layoutWeb, placeFocusLine, RING_CLEAR, RV, stateWeb, TOK_CLEAR, type BwInput } from '../../../src/renderer/src/instruments/bhavesha/layout'
import { LAGNA_VARIES_TITLE } from '../../../src/renderer/src/shell/identity'
import { citedNumerals } from '@shared/format'
import { withheldSentence } from '../../../src/renderer/src/instruments/kit/checks'
import { ordinalText, yogaName } from '../../../src/renderer/src/model/yogas'
import { snapStroke } from '../../../src/renderer/src/model/chartScene'
import {
  ariaLabel,
  bwState,
  GRAHA_ORDER_TITLE,
  grahaOrder,
  leftClass,
  noteReserve,
  notePlaced,
  noteRungs,
  occupantOrder,
  sepWidth,
  cardFrame,
  classTitle,
  classWord,
  endsWords,
  exchangesCheck,
  focusLines,
  focusNode,
  followReadout,
  followSaid,
  followText,
  frameLines,
  frameTitle,
  FRAME_VARIES,
  followFromNote,
  followPath,
  followStart,
  grahaBhava,
  nodeLabel,
  noWebReason,
  piecesText,
  followPieces,
  piecesWidth,
  READOUT_RUNGS,
  readoutParts,
  readoutPieces,
  readoutRung,
  readoutText,
  restRoom,
  endsInFigure,
  focusRoom,
  focusRung,
  followRoom,
  roWord,
  rowLine,
  RULE_CLASS,
  RULE_WHAT,
  RULE_WHAT_SHORT,
  ruleWhat,
  spokenLines,
  threadsCheck,
  withheldCompanion,
  type BwModel,
  type BwWords,
  type RoMeasure,
  type RoPiece,
} from '../../../src/renderer/src/instruments/bhavesha/model'

const STATES = ['reference', 'secondChart', 'unknownTime', 'polar', 'secondUnknown'] as const
type StateKey = (typeof STATES)[number]
const fixtures = JSON.parse(readFileSync(resolve('test/fixtures/instrument-states.json'), 'utf8')) as Record<string, { input: ChartInput }>
/**
 * The sample chart's date (Delhi 2000) with the time unknown: every sign holds over the day, so the engine counts from
 * the Moon, and its web holds the exchange of 5 and 7 (Ma and Sa), whose noon parivartana item the engine classes.
 */
fixtures.secondUnknown = { input: { ...fixtures.secondChart!.input, name: 'Delhi 2000, time unknown', timeKnown: false } }
/** Chennai 16 Mar 1980 with the time unknown: the Moon changes sign during the day (Aq to Pi), so there is no table. */
const MOON_CHANGES: ChartInput = { ...fixtures.unknownTime!.input, name: 'Chennai 1980, time unknown', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 } }
/** The unknown-time fixture's place on another date, the time unknown (computeChart, mergeCalcSettings({})). */
const chennaiOn = (month: number, day: number): ChartInput => ({ ...fixtures.unknownTime!.input, name: `Chennai 1987-${month}-${day}, time unknown`, dateTime: { year: 1987, month, day, hour: 12, minute: 0, second: 0 } })
/** Chennai 15 Jun 1987: only the Sun changes sign during the day (Ta to Ge), so there is no table though the Moon keeps its sign. */
const SUN_CHANGES = chennaiOn(6, 15)
/** Chennai 14 Apr 1987: the Moon and the Sun both change sign during the day. */
const MOON_SUN_CHANGE = chennaiOn(4, 14)
/** Chennai 20 Aug 1987: every sign holds (a Candra-lagna table), and Jupiter stations during the day. */
const JU_STATION = chennaiOn(8, 20)
const charts = {} as Record<StateKey, ChartResult>
let moonChanges: ChartResult
let sunChanges: ChartResult
let moonSunChange: ChartResult
let juStation: ChartResult

beforeAll(() => {
  initEphemeris(resolve('resources/ephe'))
  const s = mergeCalcSettings({})
  for (const k of STATES) charts[k] = computeChart(fixtures[k]!.input, s)
  moonChanges = computeChart(MOON_CHANGES, s)
  sunChanges = computeChart(SUN_CHANGES, s)
  moonSunChange = computeChart(MOON_SUN_CHANGE, s)
  juStation = computeChart(JU_STATION, s)
}, 120_000)

type Order = 'longitude' | 'canonical'
/** The grahas of the companion chart's cell of a sign (1-based), As left out, in the order `order` itself gives. */
function cellIn(k: StateKey, sign: number, order: Order): PlanetId[] {
  const set = chartTokenSet(charts[k], 'D1', charts[k].bhavesha?.reference === 'moon' ? 'moon' : 'lagna', { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, order } })!
  return cellTokens(set, sign, order).flatMap((t) => (t.kind === 'natal' && !t.as && t.point && t.point !== 'As' ? [t.point] : []))
}
/**
 * The companion chart's cell of a sign (1-based), As left out: what the D1 (or the Candra lagna chart) lists there, in
 * the order ChartView draws it under the label order `order` (labels `cellOrder`: graha order under an unknown time,
 * SCOPE C80, C100).
 */
const companionCell = (k: StateKey, sign: number, order: Order): PlanetId[] => cellIn(k, sign, cellOrder(charts[k], order))
/**
 * The web's words for a state's chart, as BhaveshaWeb builds them: its occupants in the companion's order with the time
 * known, in graha order under an unknown time (`occupantOrder`, SCOPE C80), the blocks then titled with the basis. The
 * chart is read when the words are used (the charts are computed in beforeAll).
 */
function wordsOf(k: StateKey, order: Order = DEFAULT_DISPLAY_SETTINGS.labels.order): BwWords {
  return {
    name: pointEnglish,
    abbr: (p) => p,
    num: (n) => String(n),
    ord: ordinal,
    sign: (s) => ['Meṣa', 'Vṛṣabha', 'Mithuna', 'Karka', 'Siṃha', 'Kanyā', 'Tulā', 'Vṛścika', 'Dhanus', 'Makara', 'Kumbha', 'Mīna'][s]!,
    order: (sign, ps) => occupantOrder(!!charts[k].unknownTime, (x) => companionCell(k, x + 1, order))(sign, ps),
    get orderTitle() {
      return charts[k].unknownTime ? GRAHA_ORDER_TITLE : null
    },
  }
}
const words = wordsOf('reference')
/** The drawing's box at a chart edge (the chart stage: s + 2 wide, the stage less the rule line tall), at 2x or `dpr`. */
const box = (s: number, dpr = 2): { w: number; h: number; dpr: number } => ({ w: s + 2, h: bodyHeight(s), dpr })
const SIZES = [324, 270] as const
const DIRS: WheelDirection[] = ['anticlockwise', 'clockwise']

function model(k: StateKey): BwModel {
  const st = bwState(charts[k])
  if (st.kind !== 'web') throw new Error(`${k}: no web (${st.text})`)
  return st.m
}
const input = (k: StateKey, dir: WheelDirection = 'anticlockwise', order?: Order): BwInput => ({ m: model(k), w: wordsOf(k, order), dir })
const marks = (sc: Scene, cls: string): Mark[] => [...sc.static, ...sc.dynamic].filter((m) => m.cls.split(' ').includes(cls))
/** The distance from a point to a box (0 inside it). */
const boxPt = (b: { x0: number; y0: number; x1: number; y1: number }, p: readonly number[]): number => Math.hypot(Math.max(b.x0 - p[0]!, 0, p[0]! - b.x1), Math.max(b.y0 - p[1]!, 0, p[1]! - b.y1))
/**
 * The points of a hit target's ring as its path draws it (`M x y A r r 0 large 1 x y` arcs, clockwise on screen, or the
 * whole circle as two half arcs), every 0.25°, and the radius each piece starts at.
 */
function ringPoints(d: string, c: readonly number[], r: number): { pts: [number, number][]; radii: number[]; swept: number } {
  const pts: [number, number][] = []
  const radii: number[] = []
  let swept = 0
  for (const piece of d.split('M').filter(Boolean)) {
    const n = (piece.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    radii.push(Math.hypot(n[0]! - c[0]!, n[1]! - c[1]!))
    let a0 = 0
    let sweep = 360
    if (piece.includes('A')) {
      a0 = (Math.atan2(n[1]! - c[1]!, n[0]! - c[0]!) * 180) / Math.PI
      const a1 = (Math.atan2(n[8]! - c[1]!, n[7]! - c[0]!) * 180) / Math.PI
      sweep = ((((a1 - a0) % 360) + 360) % 360) || 360
    }
    swept += sweep
    for (let t = 0; t <= sweep; t += 0.25) pts.push([c[0]! + r * Math.cos(((a0 + t) * Math.PI) / 180), c[1]! + r * Math.sin(((a0 + t) * Math.PI) / 180)])
  }
  return { pts, radii, swept }
}

describe('Bhāveśa Web: geometry and counts (T-ANG, T-COUNT)', () => {
  it('T-ANG: node centres exactly at countTheta(k) (≤ 0.01°) at s = 324 and 270, both directions', () => {
    for (const s of SIZES)
      for (const dir of DIRS) {
        const sc = layoutWeb(input('reference', dir), box(s), measure)
        const a = auditScene(sc)
        expect(a.frames.count?.marks, `${s} ${dir}`).toBe(12)
        expect(a.frames.count?.unread).toBe(0)
        expect(a.angleErrMax).toBeLessThanOrEqual(ANGLE_TOLERANCE_DEG)
        const L = layoutOf(sc)!
        for (let k = 1; k <= 12; k++) {
          const [x, y] = L.g.N[k]!
          const th = (Math.atan2(y - L.g.cy, x - L.g.cx) * 180) / Math.PI
          const d = Math.abs(((th - countTheta(k, dir) + 540) % 360) - 180)
          expect(d, `node ${k} at ${s} ${dir}`).toBeLessThanOrEqual(0.01)
          expect(Math.hypot(x - L.g.cx, y - L.g.cy)).toBeCloseTo(0.32 * s, 9)
        }
      }
  })

  it('T-COUNT: 12 threads (loops included), each from h to the engine lordHouse', () => {
    for (const k of STATES)
      for (const s of SIZES) {
        const m = model(k)
        const sc = layoutWeb(input(k), box(s), measure)
        expect(sc.counts.threads, `${k} ${s}`).toBe(12)
        expect(sc.counts.loops ?? 0).toBe(m.rows.filter((r) => r.ownHouse).length)
        const th = marks(sc, 'bw-th').map((t) => [Number(t.data!.x), Number(t.data!.y)])
        expect(th.sort((a, b) => a[0]! - b[0]!)).toEqual(m.rows.map((r) => [r.h, r.lordHouse]))
      }
  })

  it('T-COUNT: exchange pairs = parivartana items = bhavesha.exchanges (the check), with the class word from the item id', () => {
    const c = charts.secondChart
    const m = model('secondChart')
    const items = c.yogas!.yogas.filter((y) => y.key.startsWith('parivartana:') && y.present)
    expect(items.map((y) => y.key)).toEqual(['parivartana:Ma-Sa'])
    expect(c.bhavesha!.exchanges).toEqual([{ a: 9, b: 11, yogaKey: 'parivartana:Ma-Sa' }])
    expect(m.checks.every((x) => x.ok)).toBe(true)
    expect(m.exchanges).toEqual([{ a: 9, b: 11, lords: ['Sa', 'Ma'], word: 'Mahā', name: 'Mahā parivartana', lang: 'sa-Latn' }])
    for (const s of SIZES) {
      const sc = layoutWeb(input('secondChart'), box(s), measure)
      expect(sc.counts.exchanges).toBe(1)
      expect(marks(sc, 'bw-ex').filter((x) => x.cls.includes('bw-th')).map((x) => [x.data!.x, x.data!.y])).toEqual([
        [9, 11],
        [11, 9],
      ])
      // the class word on a chip at both sizes: at s = 270, where node 10 stands between 9 and 11, moved a few px across
      // the pair (IN-bhavesha §3, fix 2); a chart with no place for it drops it (`chipsDropped`) and the readout names
      // the class, as it always does
      const chips = sc.text.filter((t) => t.cls === 'bw-chip-t').map((t) => t.text)
      expect(chips, `${s}`).toEqual(['Mahā'])
      expect(sc.counts.chipsDropped ?? 0, `${s}`).toBe(0)
    }
    expect(readoutText(readoutParts(m))).toContain('9 ⇄ 11 Mahā exchange')
    // the class is PD 6.32's, by the pair of exchanged bhāvas (yogas §11 Q24, [VERIFIED PD 6.32], SCOPE C91: the verse's
    // 30 Dainya, 8 Khala and 28 Mahā among the 66 pairs fit only the pair's class), and the web names it so, naming the
    // book (SCOPE C31, C46: no developer id, no `§`): Ma also lords 6 and Sa 8, which do not count
    expect(m.rows.filter((r) => r.lord === 'Ma').map((r) => r.h)).toEqual([6, 11])
    expect(m.rows.filter((r) => r.lord === 'Sa').map((r) => r.h)).toEqual([8, 9])
    const title = classTitle(m, m.exchanges[0]!, words)
    expect(title).toBe('Mahā parivartana between bhāvas 9 and 11: Saturn ⇄ Mars. Class from the two exchanged bhāvas (PD 6.32); Saturn also lords 8, Mars also lords 6: not considered.')
    expect(title).not.toMatch(/§|yogas \d/)
    const chip = layoutWeb(input('secondChart'), box(324), measure).text.find((t) => t.cls === 'bw-chip-t')!
    expect(chip.title).toBe(title)
    expect(RULE_CLASS).toBe('an exchange classed by its two bhāvas')
    expect(ruleWhat(m)).toBe(`${RULE_WHAT} · ${RULE_CLASS}`)
    expect(rowLine(m, m.rows[8]!, words)).toContain('exchange with house 11 (Mahā);')
    expect(endsWords(m, words)).toContain('Mahā exchange of 9 and 11.')
    // C91: no word of the class stands as a convention any more, in any words the web writes or at any rung it draws
    const said = [title, ruleWhat(m), ...spokenLines(m, words), leftClass(m.exchanges[0]!, words)]
    for (let r = 0; r < READOUT_RUNGS; r++) said.push(readoutText(readoutParts(m), r))
    for (const t of said) expect(t).not.toMatch(/by bhāvas|convention|\bonly\b/)
    // the readout draws the class word at every rung, the bhāvas with it (IN-bhavesha §3, §4): all twelve lead to the
    // exchange here, so 4 to 6 draw `all 12 → 9 ⇄ 11 Mahā` and 7 the terminals alone (C86)
    for (let r = 0; r < READOUT_RUNGS; r++) expect(readoutText(readoutParts(m), r), `rung ${r}`).toContain(`9 ⇄ 11 Mahā${r >= 2 ? '' : ' exchange'}`)
    expect(readoutText(readoutParts(m), 4)).toBe('all 12 → 9 ⇄ 11 Mahā')
    expect(readoutText(readoutParts(m), 7)).toBe('9 ⇄ 11 Mahā')
    // no class word drawn, no class to state
    expect(ruleWhat(model('reference'))).toBe(RULE_WHAT)
    expect(ruleWhat(model('secondUnknown'))).toBe(RULE_WHAT)
    // the reference chart: no exchange, no parivartana item, none drawn
    expect(model('reference').exchanges).toEqual([])
    expect(layoutWeb(input('reference'), box(324), measure).counts.exchanges ?? 0).toBe(0)
  })

  it('T-COUNT: count tags = the engine countFromHouse where dusthanaFrom is 6, 8 or 12', () => {
    for (const k of STATES)
      for (const s of SIZES) {
        const m = model(k)
        const sc = layoutWeb(input(k), box(s), measure)
        const tags = sc.text.filter((t) => t.cls === 'bw-tag-t' && t.data?.h !== undefined).map((t) => [Number(t.data!.h), t.text])
        expect(tags, `${k} ${s}`).toEqual(m.rows.filter((r) => r.dusthanaFrom !== null).map((r) => [r.h, ordinal(r.countFromHouse)]))
        expect(m.rows.filter((r) => r.dusthanaFrom !== null).every((r) => r.countFromHouse === r.dusthanaFrom)).toBe(true)
      }
  })

  it('SCOPE W1: the class word is the shared yoga name’s class part in the label mode’s script, on the chip, in the readout, the spoken row and the title', () => {
    for (const id of ['parivartana.maha', 'parivartana.khala', 'parivartana.dainya']) {
      const n = yogaName(id)
      expect(classWord(id, 'iast')).toEqual({ word: n.iast.split(' ')[0], name: n.iast })
      expect(classWord(id, 'hi')).toEqual({ word: n.deva.split(' ')[0], name: n.deva })
    }
    expect(classWord('raja.kendra-trikona', 'iast')).toBeNull()
    // the sample chart under Devanagari labels: `महा` (the Yogas list's `महा परिवर्तन`), tagged sa-Deva, everywhere the web says it
    const m = (bwState(charts.secondChart, 'hi') as { kind: 'web'; m: BwModel }).m
    expect(m.exchanges).toEqual([{ a: 9, b: 11, lords: ['Sa', 'Ma'], word: 'महा', name: 'महा परिवर्तन', lang: 'sa-Deva' }])
    for (let r = 0; r < READOUT_RUNGS; r++) {
      const ps = readoutPieces(readoutParts(m), r, String)
      expect(ps.filter((p) => p.k === 'w' && /[\u0900-\u097F]/.test(p.t)), `rung ${r}`).toEqual(ps.some((p) => p.k === 'w' && p.lang === 'sa-Deva') ? [{ k: 'w', t: 'महा', lang: 'sa-Deva' }] : [])
      expect(piecesText(ps, String), `rung ${r}`).not.toMatch(/Mahā/)
    }
    expect(piecesText(readoutPieces(readoutParts(m), 0, String), String)).toContain('9 ⇄ 11 महा exchange')
    expect(rowLine(m, m.rows[8]!, words)).toContain('exchange with house 11 (महा);')
    expect(classTitle(m, m.exchanges[0]!, words)).toMatch(/^महा परिवर्तन between bhāvas 9 and 11: Saturn ⇄ Mars\. /)
    const chip = layoutWeb({ m, w: words, dir: 'anticlockwise' }, box(324), measure).text.find((t) => t.cls === 'bw-chip-t')!
    expect([chip.text, chip.lang]).toEqual(['महा', 'sa-Deva'])
  })

  it('T-AUDIT: no thread crosses a label or numeral, no overlap or clip, 0 overflow chips, the key placed (324 and 270, every state, both directions)', () => {
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const a = auditScene(sc)
          expect(a.problems, `${k} ${s} ${dir}`).toEqual([])
          expect(sc.counts.overflowChips ?? 0).toBe(0)
          expect(sc.counts.keyDropped ?? 0).toBe(0)
          expect(sc.counts.keyShort ?? 0).toBe(0)
          expect(sc.counts.frameDropped ?? 0).toBe(0)
          expect(sc.counts.tagsDropped ?? 0).toBe(0)
          expect(sc.counts.chipsDropped ?? 0).toBe(0)
          expect(sc.counts.fanShort ?? 0).toBe(0)
          // nothing to list in the card's note (SCOPE C21)
          expect(layoutOf(sc)!.left, `${k} ${s} ${dir}`).toEqual([])
          // each state over the base audits too: every focus, and every follow hop
          const m = model(k)
          for (let h = 1; h <= 12; h++) {
            const f = stateWeb(sc, input(k, dir), { focus: h, follow: null }, measure)
            expect(auditScene(f).problems, `${k} ${s} ${dir} focus ${h}`).toEqual([])
            // on CHART1 at 324 the key stands in one column at the bottom left (its frame kept off the rows of the
            // grahas, KEY_ROW_GAP), so the short focus lines of bhāvas 1 and 2 (`Mo lords 1; in 1`) take a top corner;
            // the longer ones (`Ma lords 5, 10; in 2`) have no corner clear of the drawing, so the readout, the spoken
            // list and Copy as text say them (IN-bhavesha §3, SCOPE C21)
            if (k === 'reference' && s === 324) expect(f.counts.focusLineUnplaced ?? 0, `${k} ${s} ${dir} focus ${h}: the key's focus line ${h <= 2 ? 'placed' : 'unplaced'}`).toBe(h <= 2 ? 0 : 1)
            const path = followPath(m, h)
            const fo = stateWeb(sc, input(k, dir), { focus: h, follow: { path, hops: path.length - 1 } }, measure)
            expect(auditScene(fo).problems).toEqual([])
          }
        }
  })

  it('the frame stands where the chart cards’ frame stands: its stroke centred 1 px in, each edge snapped as snapStroke snaps the chart’s, every word inside its ink (IN-bhavesha §1; every state, 324 and 270, both directions, 1x and 2x)', () => {
    let n = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS)
          for (const dpr of [1, 2]) {
            const sc = layoutWeb(input(k, dir), box(s, dpr), measure)
            const at = `${k} ${s} ${dir} ${dpr}x`
            const frames = marks(sc, 'bw-bg')
            expect(frames, at).toHaveLength(1)
            // ChartView's frame for a chart of edge s (pad 1 … pad + s), the stage s − 22 tall
            const fr = snapStroke(1, 1, dpr)
            const f = { x: fr, y: fr, w: snapStroke(1 + s, 1, dpr) - fr, h: snapStroke(s - 23, 1, dpr) - fr }
            expect(frames[0], at).toMatchObject({ t: 'rect', ...f })
            // every word, chip and tag inside the frame's ink (its 1 px stroke centred on the edge)
            const ink = { x0: f.x + 0.5, y0: f.y + 0.5, x1: f.x + f.w - 0.5, y1: f.y + f.h - 0.5 }
            for (const t of sc.text) {
              expect(t.box.x0 >= ink.x0 && t.box.y0 >= ink.y0 && t.box.x1 <= ink.x1 && t.box.y1 <= ink.y1, `${at}: “${t.text}” (${JSON.stringify(t.box)}) inside the frame's ink ${JSON.stringify(ink)}`).toBe(true)
              n++
            }
          }
    expect(n).toBeGreaterThan(1000)
  })

  it('the key’s tag rows name the tags drawn, never one left out (IN-bhavesha §3; every state, Latin and Devanagari numerals, 324 and 270, both directions)', () => {
    // the card's words under Devanagari numerals: its figures in them, an ordinal in words (U6 §1, `twelfth`)
    const hi = (k: StateKey): BwWords => ({ ...wordsOf(k), num: (n) => citedNumerals(String(n), 'devanagari'), ord: (n) => ordinalText(n, 'devanagari') })
    const left: string[] = []
    for (const k of STATES)
      for (const [nm, w] of [
        ['Latin', wordsOf(k)],
        ['Devanagari', hi(k)],
      ] as const)
        for (const s of SIZES)
          for (const dir of DIRS) {
            const sc = layoutWeb({ m: model(k), w, dir }, box(s), measure)
            const at = `${k} ${nm} ${s} ${dir}`
            const tags = sc.text.filter((t) => t.cls === 'bw-tag-t')
            const drawn = [...new Set(tags.filter((t) => t.data?.h !== undefined).map((t) => t.text))].sort()
            const keyed = [...new Set(tags.filter((t) => t.data?.kl !== undefined).map((t) => t.text))].sort()
            expect(keyed, at).toEqual(drawn)
            expect([sc.counts.keyShort ?? 0, sc.counts.keyDropped ?? 0], at).toEqual([0, 0])
            const L = layoutOf(sc)!
            if (L.left.length) left.push(`${at}: ${L.left.join('; ')} (the key's tags ${keyed.join(' ') || 'none'})`)
          }
    // what is left out: under Devanagari numerals the 48 px `twelfth` on the short thread 3 → 2 between neighbouring
    // nodes (the reference chart and its unknown-time twin), and at 270 the polar place's two `twelfth` tags on 6 → 5
    // and 12 → 11; under Latin numerals nothing (T-AUDIT)
    const tw = 'the twelfth tag of house ३ (its lord in २) (the key\'s tags none)'
    expect(left).toEqual([
      ...['324 anticlockwise', '324 clockwise', '270 anticlockwise', '270 clockwise'].map((x) => `reference Devanagari ${x}: ${tw}`),
      ...['324 anticlockwise', '324 clockwise', '270 anticlockwise', '270 clockwise'].map((x) => `unknownTime Devanagari ${x}: ${tw}`),
      ...['270 anticlockwise', '270 clockwise'].map((x) => `polar Devanagari ${x}: the twelfth tag of house ६ (its lord in ५); the twelfth tag of house १२ (its lord in ११) (the key's tags eighth)`),
    ])
  })

  it('the keyboard’s ring is the cursor ring, ν + 14.5: 3 px outside every head arriving at its node and its loop, outside every word’s box grown by RING_CLEAR (no point within 2 px of one: the kit’s focusSweep), never the selection’s ring on the rim (IN-bhavesha §6; every state, 324 and 270, both directions)', () => {
    let rings = 0
    let broken = 0
    let least = 360
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const R = cursorR(L.g)
          // the selection's ring is the rim (ν); the keyboard's stands 14.5 px outside it
          expect(R - L.g.nu).toBe(14.5)
          // every word the ring passes: each text drawn (numerals, occupants, tags, chips, the key's words), the
          // knock-outs, the key's lines with their swatches
          const words = [...sc.text.map((t) => t.box), ...L.knocks.map((q) => q.b), ...L.key.map((q) => q.box)]
          for (const h of sc.hit) {
            const n = Number(h.data!.h)
            const c = L.g.N[n]!
            const at = `${k} ${s} ${dir} h${n}`
            const ring = ringPoints(h.outline!, c, R)
            for (const r of ring.radii) expect(r, at).toBeCloseTo(R, 2)
            // how far the ring stands outside the nearest word's box on its farther axis: the kit's focus sweep fails a
            // text whose box grown by 2 px holds a point of the ring (run S17-w3-r1: 1.5 px from `Ma Me`, `Ke`, `Sa`)
            let near = Infinity
            for (const p of ring.pts) for (const b of words) near = Math.min(near, boxAxisDist(b, p))
            expect(near, `${at}: the ring and the nearest word`).toBeGreaterThanOrEqual(RING_CLEAR)
            expect(near, `${at}: no point of the ring within 2 px of a word's box`).toBeGreaterThan(2)
            for (const t of L.threads.values()) if (t.y === n) for (const q of t.head) expect(Math.hypot(q[0] - c[0], q[1] - c[1]), `${at}: a head`).toBeLessThanOrEqual(R - 3)
            const l = L.loops.get(n)
            if (l) for (const q of [...l.pts, ...l.head]) expect(Math.hypot(q[0] - c[0], q[1] - c[1]), `${at}: the loop`).toBeLessThanOrEqual(R - 3 + 1e-9)
            // the target keeps its box (ν + 2, grown to the kit's 24 px least target)
            expect(h.box.x1 - h.box.x0).toBeCloseTo(Math.max(24, 2 * (L.g.nu + 2)), 9)
            rings++
            least = Math.min(least, ring.swept)
            if (ring.swept < 360) broken++
          }
        }
    expect(rings).toBe(STATES.length * SIZES.length * DIRS.length * 12)
    // broken where a word stands in its way, and never so far that it stops reading as a ring
    expect(broken).toBeGreaterThan(0)
    expect(least).toBeGreaterThanOrEqual(180)
  })

  it('a state’s focus line keeps outside every keyboard ring grown by RING_CLEAR, as the base’s words do, so no ring runs within 2 px of it (IN-bhavesha §6; every state, size, direction and focus)', () => {
    let lines = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          // the rings as each hit target draws them, read back from its path (the layout's own samples are what it keeps clear of)
          const rings = sc.hit.map((h) => ringPoints(h.outline!, L.g.N[Number(h.data!.h)]!, cursorR(L.g)).pts)
          for (let h = 1; h <= 12; h++) {
            const f = stateWeb(sc, input(k, dir), { focus: h, follow: null }, measure)
            const t = f.text.find((x) => x.cls.includes('bw-key') && x.data?.rv === 1)
            expect(!!t, `${k} ${s} ${dir} focus ${h}: the focus line drawn or counted unplaced`).toBe(!(f.counts.focusLineUnplaced ?? 0))
            if (!t) continue
            lines++
            let near = Infinity
            for (const r of rings) for (const p of r) near = Math.min(near, boxAxisDist(t.box, p))
            expect(near, `${k} ${s} ${dir} focus ${h}: “${t.text}” and the nearest ring`).toBeGreaterThanOrEqual(RING_CLEAR)
          }
        }
    expect(lines).toBeGreaterThan(24)
    // the sample chart at 324 counted clockwise, bhāva 5 focused: where the focus line would stand with no rings kept
    // (the top-left corner's second row, under the thread's line), bhāva 1's ring runs through its words and bhāva 12's
    // 2.2 px under them, which the kit's focus sweep fails (as CHART1's did, run S17-w3-r2), so it has no corner
    const L = layoutOf(layoutWeb(input('secondChart', 'clockwise'), box(324), measure))!
    const was = placeFocusLine({ ...L, rings: [] }, focusLines(model('secondChart'), 5, words), measure)!
    expect([was.corner, was.y]).toEqual(['tl', 26.5])
    const by = L.rings.map((r) => Math.min(...r.map((p) => boxAxisDist(was.box, p))))
    expect(by[0]).toBe(0)
    expect(by[11]).toBeLessThan(RING_CLEAR)
    expect(placeFocusLine(L, focusLines(model('secondChart'), 5, words), measure)).toBeNull()
  })

  it('R12: arrowhead tips on the target rim; tip tangent within 25° of the line to the centre; departure within 60° of the normal', () => {
    for (const k of STATES)
      for (const s of SIZES) {
        const L = layoutOf(layoutWeb(input(k), box(s), measure))!
        for (const t of L.threads.values()) {
          const Ny = L.g.N[t.y]!
          const Nx = L.g.N[t.x]!
          expect(Math.hypot(t.E[0] - Ny[0], t.E[1] - Ny[1])).toBeCloseTo(L.g.nu, 6)
          expect(Math.hypot(t.S[0] - Nx[0], t.S[1] - Nx[1])).toBeCloseTo(L.g.nu, 6)
          const ang = (a: readonly number[], b: readonly number[]): number => {
            const d = (Math.atan2(a[1]!, a[0]!) - Math.atan2(b[1]!, b[0]!)) * (180 / Math.PI)
            return Math.abs(((d + 540) % 360) - 180)
          }
          const tip = [t.E[0] - t.B[0], t.E[1] - t.B[1]]
          expect(ang(tip, [Ny[0] - t.E[0], Ny[1] - t.E[1]]), `${k} ${s} tip ${t.x}→${t.y}`).toBeLessThanOrEqual(25 + 1e-6)
          expect(ang([t.Q[0] - t.S[0], t.Q[1] - t.S[1]], [t.S[0] - Nx[0], t.S[1] - Nx[1]]), `${k} ${s} start ${t.x}`).toBeLessThanOrEqual(60 + 1e-6)
        }
      }
  })

  it('a word beside its thread is nearer it than any rim but its own bhāvas’ (a count tag’s source, an exchange’s two), so it never reads as another bhāva’s (every state, 324 and 270, both directions)', () => {
    let words = 0
    let want = 0
    let beside = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const m = model(k)
          want += m.rows.filter((r) => r.dusthanaFrom !== null).length + m.exchanges.filter((e) => e.word !== null).length
          const placed = [
            ...sc.text.filter((t) => t.cls === 'bw-tag-t' && t.data?.h !== undefined).map((t) => ({ b: t.chip!, mine: [Number(t.data!.h)] })),
            ...m.exchanges.flatMap((e) => sc.text.filter((t) => t.id === `ex${e.a}-${e.b}`).map((t) => ({ b: t.chip!, mine: [e.a, e.b] }))),
          ]
          for (const { b, mine } of placed) {
            const gap = Math.min(...mine.flatMap((h) => L.threads.get(h)!.pts.map((p) => boxPt(b, p))))
            for (let n = 1; n <= 12; n++)
              if (!mine.includes(n)) expect(boxPt(b, L.g.N[n]!) - L.g.nu, `${k} ${s} ${dir}: the word of ${mine.join(' ⇄ ')} and node ${n}`).toBeGreaterThan(gap)
            words++
            if (gap > 0) beside++
          }
        }
    // every tag and class word drawn, and checked
    expect(words).toBe(want)
    expect(beside).toBeGreaterThan(0)
    // review 2: at 270 the polar chart's `12th` on 12 → 11 stood 12.7 px beside its thread, nearer node 11's rim; it now
    // stands on its thread (the thread under its box), moved across it by a px
    for (const dir of DIRS) {
      const sc = layoutWeb(input('polar', dir), box(270), measure)
      const L = layoutOf(sc)!
      const tag = sc.text.find((t) => t.cls === 'bw-tag-t' && t.data?.h === 12)!
      expect(Math.min(...L.threads.get(12)!.pts.map((p) => boxPt(tag.chip!, p))), dir).toBe(0)
      expect(sc.counts.tagsDropped ?? 0).toBe(0)
    }
  })

  it('R12 words: no word’s knock-out covers an arrowhead, its own thread’s included (every state, 324 and 270, both directions)', () => {
    let tags = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const L = layoutOf(layoutWeb(input(k, dir), box(s), measure))!
          const heads = [...[...L.threads.values()].map((t) => ({ at: `${t.x}→${t.y}`, h: t.head })), ...[...L.loops.values()].map((l) => ({ at: `${l.h}⟲`, h: l.head }))]
          expect(heads, `${k} ${s} ${dir}`).toHaveLength(12)
          for (const kn of L.knocks) {
            tags++
            for (const h of heads) expect(headBoxDist(h.h, kn.b), `${k} ${s} ${dir}: the ${kn.cls} at ${kn.b.x0.toFixed(1)}, ${kn.b.y0.toFixed(1)} and the head of ${h.at}`).toBeGreaterThanOrEqual(1.5)
          }
        }
    expect(tags).toBeGreaterThan(0)
  })

  it('R12 words: a state’s accent and inked threads pass under the words on them, each chip or tag drawn again above (every focus and follow, 324 and 270)', () => {
    /** Whether a polyline runs through a box (each segment sampled at 1/16 steps). */
    const runsUnder = (pts: readonly (readonly number[])[], b: { x0: number; y0: number; x1: number; y1: number }): boolean =>
      pts.some((p, i) => {
        const q = pts[i + 1]
        if (!q) return false
        for (let u = 0; u <= 1; u += 1 / 16) {
          const x = p[0]! + (q[0]! - p[0]!) * u
          const y = p[1]! + (q[1]! - p[1]!) * u
          if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true
        }
        return false
      })
    let under = 0
    for (const k of STATES)
      for (const s of SIZES) {
        const sc = layoutWeb(input(k), box(s), measure)
        const L = layoutOf(sc)!
        const m = model(k)
        for (let h = 1; h <= 12; h++) {
          const path = followPath(m, h)
          for (const st of [
            { focus: h, follow: null },
            { focus: h, follow: { path, hops: path.length - 1 } },
          ]) {
            const d = stateWeb(sc, input(k), st, measure).dynamic
            for (const kn of L.knocks) {
              const threads = d.flatMap((x, i) => (x.t === 'path' && x.cls.split(' ').includes('bw-th') && runsUnder(x.pieces[0]!, kn.b) ? [i] : []))
              if (!threads.length) continue
              under++
              const again = d.findIndex((x) => x.t === 'rect' && x.cls === kn.cls && x.x === kn.b.x0 && x.y === kn.b.y0 && x.stroked === (kn.cls === 'bw-tag'))
              expect(again, `${k} ${s} focus ${h}${st.follow ? ' follow' : ''}: the ${kn.cls} at ${kn.b.x0.toFixed(1)}, ${kn.b.y0.toFixed(1)} drawn again above its threads`).toBeGreaterThan(Math.max(...threads))
            }
          }
        }
      }
    // the sample's Mahā chip sits on both strands of 9 ⇄ 11, and a count tag on its own thread
    expect(under).toBeGreaterThan(0)
  })

  it('R12 heads by stroke weight in every state: the focus and follow 6.5 × 4.5 (2 px), a hovered lord’s and the arrivals 5 × 3 (1 px; 6 × 4 on an exchange’s 1.5 px strand), loops included', () => {
    /** An arrowhead's length (tip to the base's midpoint) and width (across its base). */
    const size = (pts: readonly (readonly number[])[]): [number, number] => {
      const [E, A, B] = pts as [number[], number[], number[]]
      const mid = [(A[0]! + B[0]!) / 2, (A[1]! + B[1]!) / 2]
      return [Math.hypot(E[0]! - mid[0]!, E[1]! - mid[1]!), Math.hypot(A[0]! - B[0]!, A[1]! - B[1]!)]
    }
    const want = { 'bw-fo': [6.5, 4.5], 'bw-hv': [5, 3], 'bw-arr': [5, 3] } as const
    const seen = new Set<string>()
    for (const k of STATES)
      for (const s of SIZES) {
        const sc = layoutWeb(input(k), box(s), measure)
        const L = layoutOf(sc)!
        const m = model(k)
        for (let h = 1; h <= 12; h++) {
          const path = followPath(m, h)
          for (const st of [
            { focus: h, follow: null },
            { focus: null, follow: { path, hops: path.length - 1 } },
            { focus: null, hover: m.rows[h - 1]!.lord, follow: null },
          ]) {
            for (const x of stateWeb(sc, input(k), st, measure).dynamic) {
              const cls = x.cls.split(' ')
              if (x.t !== 'path' || !cls.includes('bw-ah')) continue
              const kind = (['bw-fo', 'bw-hv', 'bw-arr'] as const).find((c) => cls.includes(c))!
              const [hl, hw] = size(x.pieces[0]!)
              // a 1 px state (an arrival, a hover) on an exchange's strand keeps the strand's own 6 × 4 head (the base's
              // 1.5 px thread is under it)
              const onEx = kind !== 'bw-fo' && [...L.threads.values()].some((t) => t.weight === 1.5 && Math.hypot(t.E[0] - x.pieces[0]![0]![0], t.E[1] - x.pieces[0]![0]![1]) < 1e-9)
              const [wl, ww] = onEx ? [6, 4] : want[kind]
              expect(hl, `${k} ${s} ${kind} head length`).toBeCloseTo(wl, 6)
              expect(hw, `${k} ${s} ${kind} head width`).toBeCloseTo(ww, 6)
              seen.add(kind)
            }
          }
        }
      }
    expect([...seen].sort()).toEqual(['bw-arr', 'bw-fo', 'bw-hv'])
  })

  it('T-DIR: each numeral names the count frame and its bhāva’s sign, so the drawn turn can be read: the signs run anticlockwise or clockwise as the direction says (324 and 270)', () => {
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const nums = sc.text.filter((t) => t.cls === 'bw-num')
          expect(nums.map((t) => [t.data?.h, t.data?.circle, t.data?.sign]), `${k} ${s} ${dir}`).toEqual(model(k).rows.map((r) => [r.h, 'count', r.sign]))
          // read as the e2e's signTurn reads them: screen angle (y down) against the zodiac's order
          const at = nums.map((t) => ({ sign: Number(t.data!.sign), th: (Math.atan2(t.y - L.g.cy, t.x - L.g.cx) * 180) / Math.PI })).sort((a, b) => a.sign - b.sign)
          for (let i = 0; i < 12; i++) {
            const a = at[i]!
            const b = at[(i + 1) % 12]!
            const dt = ((((b.th - a.th) % 360) + 540) % 360) - 180
            // y runs down: a positive screen angle step turns clockwise
            expect(dt > 0 ? 'clockwise' : 'anticlockwise', `${k} ${s} ${dir}: signs ${a.sign} → ${b.sign}`).toBe(dir)
          }
        }
  })

  it('the key’s thread line is one of its wordings, each keeping `its` (IN-bhavesha §3), in every state, size and direction', () => {
    const ladder = ['to where its lord sits', 'to where its lord is', 'where its lord is', 'to its lord']
    const seen = new Set<string>()
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const lines = sc.text.filter((t) => t.cls === 'bw-key' && !/from its bhāva/.test(t.text))
          expect(lines.map((t) => t.text).filter((t) => !ladder.includes(t)), `${k} ${s} ${dir}`).toEqual([])
          expect(lines, `${k} ${s} ${dir}: one thread line`).toHaveLength(1)
          seen.add(lines[0]!.text)
        }
    // the crowded webs at 270 take the narrowest form
    expect(seen.has('to its lord')).toBe(true)
  })

  it('occupants read with their own node: every other node, numeral, count tag and class word stands further from a block than its own rim, or 9 px where a leader ties it (every state, 324 and 270, both directions)', () => {
    let blocks = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const gap = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): number => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1))
          const dist = (b: { x0: number; y0: number; x1: number; y1: number }, p: readonly number[]): number => Math.hypot(Math.max(b.x0 - p[0]!, 0, p[0]! - b.x1), Math.max(b.y0 - p[1]!, 0, p[1]! - b.y1))
          const words = sc.text.filter((t) => t.cls === 'bw-num' || t.cls === 'bw-tag-t' || t.cls === 'bw-chip-t').map((t) => ({ h: t.cls === 'bw-num' ? Number(t.data!.h) : 0, b: t.chip ?? t.box, what: `${t.cls} ${t.text}` }))
          for (let h = 1; h <= 12; h++) {
            const occ = sc.text.filter((t) => t.cls === 'inst-g' && Number(t.data?.h) === h)
            if (!occ.length) continue
            blocks++
            const b = { x0: Math.min(...occ.map((t) => t.box.x0)), y0: Math.min(...occ.map((t) => t.box.y0)), x1: Math.max(...occ.map((t) => t.box.x1)), y1: Math.max(...occ.map((t) => t.box.y1)) }
            const own = dist(b, L.g.N[h]!) - L.g.nu
            const need = Math.max(4, Math.min(own + 1, 9))
            for (const w of words) if (w.h !== h) expect(gap(w.b, b), `${k} ${s} ${dir}: bhāva ${h}'s occupants (${own.toFixed(1)} px off its rim) and the ${w.what}`).toBeGreaterThanOrEqual(need - 0.05)
            for (let j = 1; j <= 12; j++) if (j !== h) expect(dist(b, L.g.N[j]!) - L.g.nu, `${k} ${s} ${dir}: bhāva ${h}'s occupants and node ${j}`).toBeGreaterThanOrEqual(need - 0.05)
          }
        }
    expect(blocks).toBeGreaterThan(0)
  })
})

describe('Bhāveśa Web: words, readout, follow', () => {
  it('the readout from OV2 on CHART1 (Karka Lagna): Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2', () => {
    const m = model('reference')
    expect(charts.reference.lagna.sign).toBe(3)
    expect(readoutText(readoutParts(m))).toBe('Ends: 1 ⟲ · 2 ⟲ · 11 of 12 bhāvas lead to 2')
    expect(readoutText(readoutParts(m), 4)).toBe('1 ⟲ · 2 ⟲ · 11 of 12 → 2')
    expect(readoutText(readoutParts(model('secondChart')))).toBe('Ends: 9 ⇄ 11 Mahā exchange · all 12 bhāvas lead there')
    expect(ariaLabel(m, words)).toBe('Bhāveśa of the D1 from Lagna; chains end at house 1 and house 2 (lords in their own house)')
  })

  it('the rule says where X’s lord sits in both forms, never `bhāva of X’s lord` (read as the bhāva the lord rules), as the key’s thread line does', () => {
    expect(RULE_WHAT).toBe('f(X) = the bhāva where X’s lord sits · whole sign · counted inclusively · nodes: no lordship')
    expect(RULE_WHAT_SHORT).toBe('f(X) = where X’s lord is')
    for (const r of [RULE_WHAT, RULE_WHAT_SHORT, ruleWhat(model('secondChart'))]) expect(r).not.toMatch(/bhāva of X’s lord|X’s lord’s bhāva/)
  })

  it('the spoken list: one line per bhāva in the engine words (House 7, lord Saturn in house 5, 11th from 7)', () => {
    const m = model('reference')
    const lines = spokenLines(m, words)
    expect(lines).toHaveLength(14)
    for (const r of m.rows) expect(lines[r.h]).toBe(rowLine(m, r, words))
    // the count from the bhāva is a count, never a verdict (IR-OV §10 Q1, §12 item 5): bhāva 3's lord sits 12th from it
    const r3 = m.rows[2]!
    expect(r3.dusthanaFrom).toBe(12)
    expect(lines[3]).toMatch(new RegExp(`^House 3, lord ${pointEnglish(r3.lord)} in house ${r3.lordHouse}, ${ordinal(r3.countFromHouse)} from 3; `))
    for (const k of STATES) for (const line of spokenLines(model(k), wordsOf(k))) expect(line, k).not.toMatch(/duḥsthāna|dusthāna|harm|malefic|evil/)
  })

  it('Follow hops = paths[h] (OV2): the dot ends each hop on the next bhāva of the chain', () => {
    for (const k of STATES) {
      const m = model(k)
      const L = layoutOf(layoutWeb(input(k), box(324), measure))!
      for (let h = 1; h <= 12; h++) {
        const path = followPath(m, h)
        expect(path).toEqual(m.b.cycles.paths[h - 1])
        expect(path[0]).toBe(h)
        for (let i = 1; i < path.length; i++) {
          expect(path[i]).toBe(m.rows[path[i - 1]! - 1]!.lordHouse)
          const p = dotAt(L, path, i, 1)
          const N = L.g.N[path[i]!]!
          expect(Math.hypot(p[0] - N[0], p[1] - N[1])).toBeLessThan(1e-6)
        }
      }
    }
  })

  it('the follow’s readout: the chain so far as drawn nodes, and at its end the terminal (T1-08 Motion), its rungs fitting less room', () => {
    let ends = 0
    for (const k of STATES) {
      const m = model(k)
      const term = (h: number): string => {
        const t = m.b.cycles.terminals[m.b.cycles.terminalOf[h - 1]!]!
        return t.kind === 'own' ? `${t.members[0]} ⟲` : t.kind === 'exchange' ? readoutText([readoutParts(m).find((p) => p.t === 'exchange' && p.a === t.members[0])!]).replace(/^Ends: /, '') : [...t.members, t.members[0]].join(' → ')
      }
      for (let h = 1; h <= 12; h++) {
        const path = followPath(m, h)
        for (let hops = 1; hops < path.length; hops++) {
          const f = followReadout(m, h, hops)
          const text = followText(f)
          // the bhāvas reached, a lord-at-home hop as the node's loop (never the node twice in a row)
          const seen = path.slice(0, hops + 1).filter((x, i, a) => i === 0 || x !== a[i - 1])
          expect(f.seen, `${k} from ${h}, ${hops} hops`).toEqual(seen)
          expect(text.startsWith(`Follow: ${seen.map((x) => `${x}${f.loops.has(x) ? ' ⟲' : ''}`).join(' → ')}`)).toBe(true)
          if (hops < path.length - 1) expect(text, `${k} from ${h}, ${hops} hops: no end yet`).not.toContain(' · ends: ')
          else {
            ends++
            const t = m.b.cycles.terminals[m.b.cycles.terminalOf[h - 1]!]!
            expect(text, `${k} from ${h}: the end`).toBe(`Follow: ${seen.map((x) => `${x}${f.loops.has(x) ? ' ⟲' : ''}`).join(' → ')} · ends: ${term(h)}${t.kind === 'own' ? ' lord at home' : ''}`)
            expect(followSaid(m, h, hops, words)).toMatch(/the chain ends/)
          }
          // each rung no wider in letters than the one before; the last shows only the bhāva reached
          for (let r = 1; r < READOUT_RUNGS; r++) expect(followText(f, r).length).toBeLessThanOrEqual(followText(f, r - 1).length)
          if (seen.length > 1) expect(followText(f, 4).startsWith(`at ${seen[seen.length - 1]}`)).toBe(true)
        }
      }
    }
    expect(ends).toBe(STATES.length * 12)
    // the reference chart from bhāva 3 (OV2: 3 → 2, the lord of 2 at home)
    const r = model('reference')
    expect(followPath(r, 3)).toEqual([3, 2, 2])
    expect(followText(followReadout(r, 3, 2))).toBe('Follow: 3 → 2 ⟲ · ends: 2 ⟲ lord at home')
    expect(followText(followReadout(r, 3, 1))).toBe('Follow: 3 → 2')
  })

  it('S17-A3: Follow starts at the focused bhāva, else at a selected graha’s bhāva in the web’s reference, else at bhāva 1', () => {
    const m = model('reference')
    expect(followStart(m, 7, 'Ve')).toBe(7)
    // Venus occupies bhāva 2 from the Lagna (OV1)
    expect(m.rows[1]!.occupants).toContain('Ve')
    expect(followStart(m, null, 'Ve')).toBe(2)
    expect(followStart(m, null, 'As')).toBe(1)
    expect(followStart(m, null, null)).toBe(1)
    // from the Candra lagna the graha's bhāva is counted from the Moon's sign
    const u = model('unknownTime')
    const gr: PlanetId = 'Ju'
    const hu = u.rows.find((r) => r.occupants.includes(gr))!.h
    expect(followStart(u, null, gr)).toBe(hu)
  })

  it('Follow with the Lagna selected under an unknown time: the Lagna names no bhāva of the Candra lagna, so F starts at 1 as with nothing selected, and says why', () => {
    const r = model('reference')
    const u = model('unknownTime')
    expect(u.reference).toBe('moon')
    // from the Lagna its own bhāva is 1; from the Candra lagna it is undetermined (bhāva 1 there is the Moon's sign)
    expect(grahaBhava(r, 'As')).toBe(1)
    expect(grahaBhava(u, 'As')).toBeNull()
    expect(followStart(u, null, 'As')).toBe(1)
    expect(followFromNote(u, null, 'As')).toBe('the Lagna is undetermined, so from the Candra lagna')
    const note = followFromNote(u, null, 'As')!
    expect(followSaid(u, 1, 1, words, false, note)).toBe(followSaid(u, 1, 1, words).replace(/^Follow from house 1: /, `Follow from house 1 (${note}): `))
    expect(followSaid(u, 1, 1, words, false, note)).toMatch(/^Follow from house 1 \(the Lagna is undetermined, so from the Candra lagna\): 1/)
    // no note where the Lagna is known, a bhāva is focused, or another graha is selected
    expect(followFromNote(r, null, 'As')).toBeNull()
    expect(followFromNote(u, 4, 'As')).toBeNull()
    expect(followFromNote(u, null, 'Ju')).toBeNull()
    expect(followSaid(u, 1, 1, words)).toMatch(/^Follow from house 1: /)
  })

  it('the follow’s readout marks the bhāva the follow stands on (the drawing’s ringed node) with the accent rim, and no other, at every rung', () => {
    let n = 0
    for (const k of STATES) {
      const m = model(k)
      for (let h = 1; h <= 12; h++) {
        const path = followPath(m, h)
        for (let hops = 1; hops < path.length; hops++) {
          const f = followReadout(m, h, hops)
          for (let r = 0; r < READOUT_RUNGS; r++) {
            const ps = followPieces(f, r, String)
            const cur = ps.filter((p) => p.k === 'n' && p.cur)
            expect(cur.map((p) => (p.k === 'n' ? p.h : 0)), `${k} from ${h}, ${hops} hops, rung ${r}`).toEqual([path[hops]!])
            n++
          }
        }
      }
      // the readout at rest marks none
      for (let r = 0; r < READOUT_RUNGS; r++) expect(readoutPieces(readoutParts(m), r, String).some((p) => p.k === 'n' && p.cur)).toBe(false)
    }
    expect(n).toBeGreaterThan(100)
  })

  it('S17-A3: the key focus line keeps 20 px from a key item of another corner on its baseline (every focus, both sizes, both directions)', () => {
    let checked = 0
    let placed = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const L = layoutOf(layoutWeb(input(k, dir), box(s), measure))!
          for (let h = 1; h <= 12; h++) {
            const q = placeFocusLine(L, focusLines(model(k), h, words), measure)
            // on CHART1 at s = 324 only the short lines of bhāvas 1 and 2 have a corner (the top one the key's column
            // leaves); a crowded web leaves the others to the readout, the spoken list and Copy as text
            if (k === 'reference' && s === 324) expect(!!q, `${k} ${s} ${dir} focus ${h}`).toBe(h <= 2)
            if (!q) continue
            placed++
            for (const o of L.key)
              if (o.corner !== q.corner && o.box.y0 < q.box.y1 && q.box.y0 < o.box.y1) {
                const gap = Math.max(o.box.x0 - q.box.x1, q.box.x0 - o.box.x1)
                expect(gap).toBeGreaterThanOrEqual(KEY_ROW_GAP)
                checked++
              }
          }
        }
    expect(KEY_ROW_GAP).toBe(20)
    expect(placed).toBeGreaterThanOrEqual(DIRS.length * 12)
    expect(checked).toBeGreaterThan(0)
  })
})

describe('Bhāveśa Web: states (S17-A2) and checks (T-FAIL)', () => {
  it('S17-A2 unknown time, every sign held: counted from the Candra lagna, no class word, frame and label say so', () => {
    const c = charts.unknownTime
    const m = model('unknownTime')
    expect(c.unknownTime).toBeDefined()
    expect(m.reference).toBe('moon')
    expect(m.rows[0]!.sign).toBe(c.bodies.Mo.sign)
    expect(m.exchanges.every((e) => e.word === null)).toBe(true)
    expect(spokenLines(m, words)[0]).toMatch(/counted from the Candra lagna/)
    // the occupants' order is said with its basis (SCOPE C80): graha order, as the time is unknown, under either label order
    for (const order of ['longitude', 'canonical'] as const) expect(spokenLines(m, wordsOf('unknownTime', order))[0]).toMatch(/ Occupants are listed in graha order, as the birth time is unknown\.$/)
    expect(ariaLabel(m, words)).toMatch(/^Bhāveśa from the Candra lagna \(the Lagna undetermined\); /)
    const sc = layoutWeb(input('unknownTime'), box(324), measure)
    expect(sc.frames.count).toMatchObject({ kind: 'circle', f: { reference: 'Candra' } })
    // occupants are a listing (graha abbreviations only): no degree is drawn
    expect(sc.text.filter((t) => t.cls === 'inst-g').every((t) => /^[A-Z][a-z]$/.test(t.text))).toBe(true)
  })

  it('S17-A2 unknown time, every sign held, an exchange: drawn without its class word, though the engine’s noon item classes it', () => {
    const c = charts.secondUnknown
    const m = model('secondUnknown')
    expect(c.unknownTime).toBeDefined()
    expect(m.reference).toBe('moon')
    expect(c.bhavesha!.exchanges).toEqual([{ a: 5, b: 7, yogaKey: 'parivartana:Ma-Sa' }])
    // the noon item's class reads the Lagna-counted houses (Dainya at the working moment), which the day does not hold
    expect(c.yogas!.yogas.find((y) => y.key === 'parivartana:Ma-Sa')?.id).toBe('parivartana.dainya')
    expect(m.checks.every((x) => x.ok)).toBe(true)
    expect(m.exchanges).toEqual([{ a: 5, b: 7, lords: [c.bhavesha!.houses[4]!.lord, c.bhavesha!.houses[6]!.lord], word: null, name: null, lang: 'sa-Latn' }])
    expect(readoutText(readoutParts(m))).toContain('5 ⇄ 7 exchange')
    expect(readoutText(readoutParts(m))).not.toMatch(/Mahā|Khala|Dainya/)
    const w = wordsOf('secondUnknown')
    expect(rowLine(m, m.rows[4]!, w)).toContain('exchange with house 7 (its class reads the Lagna, which is undetermined)')
    for (const line of spokenLines(m, w)) expect(line).not.toMatch(/Mahā|Khala|Dainya/)
    for (const s of SIZES)
      for (const dir of DIRS) {
        const sc = layoutWeb(input('secondUnknown', dir), box(s), measure)
        expect(sc.counts.exchanges).toBe(1)
        expect(sc.text.filter((t) => t.cls === 'bw-chip-t'), `${s} ${dir}: no chip`).toEqual([])
        expect(sc.counts.chipsDropped ?? 0).toBe(0)
      }
  })

  it('S17-A2 unknown time, a sign that changes (Chennai 16 Mar 1980): the engine gives no table; the banner and the reason replace the web (R19)', () => {
    const c = moonChanges
    expect(c.unknownTime).toBeDefined()
    expect(c.bhavesha).toBeUndefined()
    // the Moon's sign is one of the facts the day does not hold
    expect(c.indeterminate).toContain('bodies.Mo.sign')
    expect(c.unknownTime!.moonSigns.map((x) => x.value)).toEqual([10, 11])
    const banner = c.warnings.find((w) => w.code === 'TIME_UNKNOWN')!.message
    expect(bwState(c)).toEqual({ kind: 'banner', text: banner })
    const ab = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const ms = c.unknownTime!.moonSigns
    expect(noWebReason(c, (s) => ab[s]!, (jd) => (jd === ms[0]!.end ? '20:04' : '?'), pointEnglish)).toBe(
      'No lordship web: the Moon changes sign during the day (Aq until 20:04, Pi after), so neither the Lagna nor the Candra lagna holds.',
    )
    // a chart whose Moon keeps its sign, or whose time is known, has no such reason
    expect(noWebReason(charts.unknownTime, (s) => ab[s]!, String, pointEnglish)).toBeNull()
    expect(noWebReason(charts.reference, (s) => ab[s]!, String, pointEnglish)).toBeNull()
  })

  it('S17-A2 unknown time, a graha other than the Moon changes sign (Chennai 15 Jun 1987): no table, and the reason names it by the engine’s own rule, the Candra lagna not claimed to fail', () => {
    const ab = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
    const c = sunChanges
    expect(c.unknownTime).toBeDefined()
    expect(c.bhavesha).toBeUndefined()
    // the engine withholds the table for any of the nine grahas' signs (engine/bhavesha.ts SIGN_KEYS): here the Sun's only
    const moving = (x: ChartResult): string[] => (x.indeterminate ?? []).filter((k) => /^bodies\.\w\w\.sign$/.test(k))
    expect(moving(c)).toEqual(['bodies.Su.sign'])
    expect(c.unknownTime!.moonSigns).toHaveLength(1)
    expect(bwState(c).kind).toBe('banner')
    // the Sun's day: from the end of Vṛṣabha into Mithuna (its arc's ends), no station
    const su = c.unknownTime!.arcs.Su
    expect([Math.floor(su.startLon / 30), Math.floor(su.endLon / 30), su.stations.length]).toEqual([1, 2, 0])
    const why = noWebReason(c, (s) => ab[s]!, String, pointEnglish)
    expect(why).toBe('No lordship web: the Sun changes sign during the day (Ta to Ge), so the bhāva its lordship reaches is not one fact.')
    expect(why).not.toMatch(/Candra lagna|Moon/)
    // the Moon and the Sun both change (Chennai 14 Apr 1987): both named, the Moon first with its signs on the clock
    const d = moonSunChange
    expect(moving(d).sort()).toEqual(['bodies.Mo.sign', 'bodies.Su.sign'])
    const ms = d.unknownTime!.moonSigns
    const both = noWebReason(d, (s) => ab[s]!, (jd) => (jd === ms[0]!.end ? 'HH:MM' : '?'), pointEnglish)!
    expect(both).toMatch(/^No lordship web: the Moon changes sign during the day \(\w\w until HH:MM, \w\w after\), so neither the Lagna nor the Candra lagna holds; the Sun changes sign during the day \(\w\w to \w\w\), so the bhāva its lordship reaches is not one fact\.$/)
  })

  it('S17-A2 polar: counted from the engine D1 Lagna, with the polar Lagna words of SENSITIVITY_LAGNA_POLAR', () => {
    const c = charts.polar
    const m = model('polar')
    expect(m.reference).toBe('lagna')
    expect(m.rows[0]!.sign).toBe(c.lagna.sign)
    const w = c.warnings.find((x) => x.code === 'SENSITIVITY_LAGNA_POLAR')!.message
    expect(m.polar).toBe(w)
    expect(spokenLines(m, words)[0]).toContain(w.replace(/\.$/, ''))
    expect(model('reference').polar).toBeNull()
  })

  it('T-FAIL: the withheld sentence names the web’s companions, a chart and a table (IK.md §7)', () => {
    const b = charts.reference.bhavesha!
    const fail = threadsCheck(b.houses.slice(0, 11))
    expect(withheldSentence(fail, withheldCompanion(model('reference')))).toBe("Instrument withheld: the engine gives 11 rows, not 12. The D1 chart and the Grahas table are the engine's output.")
    expect(withheldSentence(fail, withheldCompanion(model('unknownTime')))).toBe("Instrument withheld: the engine gives 11 rows, not 12. The Candra lagna chart and the Grahas table are the engine's output.")
  })

  it('the frame the card names in its title: what the web counts from; with no table, `Lagna undetermined` (never `from Lagna`, which the banner says does not hold)', () => {
    expect(cardFrame(bwState(charts.reference), false)).toBe('from Lagna · whole sign')
    expect(cardFrame(bwState(charts.unknownTime), true)).toBe('from Candra lagna · Lagna undetermined')
    expect(cardFrame(bwState(charts.polar), false)).toBe('polar Lagna · whole sign')
    expect(cardFrame(bwState(moonChanges), true)).toBe('Lagna undetermined')
    expect(cardFrame({ kind: 'banner', text: 'The engine gives no lordship table for this chart, so the web is not drawn.' }, false)).toBe('no lordship table')
  })

  it('T-FAIL: 11 threads fail the 12 threads check; exchanges ≠ yoga items fail the exchanges check', () => {
    const b = charts.reference.bhavesha!
    expect(threadsCheck(b.houses).ok).toBe(true)
    expect(threadsCheck(b.houses.slice(0, 11))).toMatchObject({ ok: false, withheldText: 'the engine gives 11 rows, not 12' })
    const moved = b.houses.map((r) => (r.h === 3 ? { ...r, lordHouse: 4 } : r))
    expect(threadsCheck(moved).ok).toBe(false)
    const c = charts.secondChart
    const items = c.yogas!.yogas.filter((y) => y.key.startsWith('parivartana:') && y.present)
    expect(exchangesCheck(c.bhavesha!, items).ok).toBe(true)
    expect(exchangesCheck(c.bhavesha!, []).ok).toBe(false)
    expect(exchangesCheck({ ...c.bhavesha!, exchanges: [] }, items).ok).toBe(false)
    expect(exchangesCheck(c.bhavesha!, items.map((y) => ({ ...y, participants: ['Ma', 'Ju'] as PlanetId[] }))).ok).toBe(false)
  })
})

describe('Bhāveśa Web: the companion (T-EQ, T-LINK), the state REVEAL and the follow frames', () => {
  /** The occupants the web draws at each node, in the order drawn (line by line, left to right). */
  const drawnOccupants = (sc: Scene): Map<number, string[]> => {
    const out = new Map<number, string[]>()
    for (const t of sc.text.filter((x) => x.cls === 'inst-g')) out.set(Number(t.data!.h), [...(out.get(Number(t.data!.h)) ?? []), String(t.data!.p)])
    return out
  }

  it('T-EQ: each node’s occupants are the companion chart’s cell for its sign (As left out), in its order with the time known and in graha order under an unknown time (SCOPE C80), under both label orders (every state, 324 and 270, both directions)', () => {
    let compared = 0
    let differ = 0
    for (const k of STATES) {
      const m = model(k)
      const unknown = !!charts[k].unknownTime
      for (const order of ['longitude', 'canonical'] as const)
        for (const s of SIZES)
          for (const dir of DIRS) {
            const got = drawnOccupants(layoutWeb(input(k, dir, order), box(s), measure))
            for (const r of m.rows) {
              const cell = companionCell(k, r.sign + 1, order)
              // under an unknown time the companion chart lists its grahas in graha order whatever the label order (SCOPE
              // C80, C100: labels `cellOrder`), and the web as it does
              expect(got.get(r.h) ?? [], `${k} ${order} ${s} ${dir}: bhāva ${r.h}`).toEqual(cell)
              if (unknown) expect(cell, `${k} ${order}: bhāva ${r.h} in graha order`).toEqual(grahaOrder(cell))
              // the same grahas as the engine's table (OV1), as a set
              expect([...cell].sort(), `${k}: bhāva ${r.h} holds the engine's occupants`).toEqual([...r.occupants].sort())
              compared++
            }
          }
      // the two orders disagree somewhere on the reference chart, so the order is tested, not only the set
      for (const r of m.rows) if (companionCell(k, r.sign + 1, 'longitude').join() !== companionCell(k, r.sign + 1, 'canonical').join()) differ++
    }
    expect(compared).toBe(STATES.length * 2 * SIZES.length * DIRS.length * 12)
    expect(differ).toBeGreaterThan(0)
    // the reference chart's bhāva 2 (OV1, longitude order: Ve Su Ma Me) under the canonical order reads Su Ma Me Ve, as the D1 does
    const r2 = model('reference').rows[1]!
    expect(r2.occupants).toEqual(['Ve', 'Su', 'Ma', 'Me'])
    expect(drawnOccupants(layoutWeb(input('reference', 'anticlockwise', 'canonical'), box(324), measure)).get(2)).toEqual(['Su', 'Ma', 'Me', 'Ve'])
    expect(rowLine(model('reference'), r2, wordsOf('reference', 'canonical'))).toContain('occupied by Sun, Mars, Mercury and Venus')
  })

  it('C80: under an unknown time the occupant blocks are in graha order, whatever the label order and the day’s degrees, each graha titled `graha order: birth time unknown`; with the time known, the companion’s order and no title', () => {
    const m = model('unknownTime')
    // a bhāva whose grahas the working moment's degrees order otherwise (Su Ve Ma Me at noon on 23 Aug 1987), which the
    // companion chart, too, lists in graha order (C80, C100)
    const r = m.rows.find((x) => cellIn('unknownTime', x.sign + 1, 'longitude').join(' ') !== grahaOrder(x.occupants).join(' '))!
    expect(r, 'a bhāva whose degree order is not graha order').toBeDefined()
    expect(cellIn('unknownTime', r.sign + 1, 'longitude')).toEqual(['Su', 'Ve', 'Ma', 'Me'])
    expect(companionCell('unknownTime', r.sign + 1, 'longitude')).toEqual(['Su', 'Ma', 'Me', 'Ve'])
    for (const order of ['longitude', 'canonical'] as const)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input('unknownTime', dir, order), box(s), measure)
          const block = sc.text.filter((t) => t.cls === 'inst-g' && Number(t.data!.h) === r.h)
          expect(block.map((t) => t.data!.p), `${order} ${s} ${dir}`).toEqual(['Su', 'Ma', 'Me', 'Ve'])
          expect(new Set(sc.text.filter((t) => t.cls === 'inst-g').map((t) => t.title))).toEqual(new Set([GRAHA_ORDER_TITLE]))
        }
    expect(GRAHA_ORDER_TITLE).toBe('graha order: birth time unknown')
    expect(rowLine(m, r, wordsOf('unknownTime'))).toContain('occupied by Sun, Mars, Mercury and Venus')
    // the same grahas at the same instant with the time known: the D1's degree order, no basis title
    const known = drawnOccupants(layoutWeb(input('reference'), box(324), measure))
    expect(known.get(2)).toEqual(['Ve', 'Su', 'Ma', 'Me'])
    expect(layoutWeb(input('reference'), box(324), measure).text.filter((t) => t.cls === 'inst-g').every((t) => t.title === undefined)).toBe(true)
    // the order function itself: graha order under an unknown time, the cell's order (a graha it does not list last) with the time known
    expect(occupantOrder(true, () => ['Ve', 'Su'])(0, ['Ve', 'Ke', 'Su'])).toEqual(['Su', 'Ve', 'Ke'])
    expect(occupantOrder(false, () => ['Ve', 'Su'])(0, ['Ke', 'Su', 'Ve'])).toEqual(['Ve', 'Su', 'Ke'])
  })

  it('T-LINK: a selection focuses the node the companion fills for it, by display.sync (house mapping, selection shown)', () => {
    // the sample chart: the Moon in bhāva 5 from the Lagna, so the two house mappings name different nodes
    const c = charts.secondChart
    const ref = model('secondChart').rows[0]!.sign
    const moonSign = c.bodies.Mo.sign + 1
    expect(((c.bodies.Mo.sign - ref + 12) % 12) + 1).toBe(5)
    const fromMoon = { kind: 'house' as const, h: 1, chartId: 'ov-moon', lagnaSign: moonSign }
    expect(focusNode(fromMoon, ref, 'ov-D1', { selection: true, houseMapping: 'own-lagna' })).toBe(1)
    expect(focusNode(fromMoon, ref, 'ov-D1', { selection: true, houseMapping: 'same-sign' })).toBe(5)
    // with selections not synchronised, one made in another chart is not shown here; the web's own is
    expect(focusNode(fromMoon, ref, 'ov-D1', { selection: false, houseMapping: 'own-lagna' })).toBeNull()
    expect(focusNode({ kind: 'house', h: 7, chartId: 'ov-D1', lagnaSign: ref + 1 }, ref, 'ov-D1', { selection: false, houseMapping: 'same-sign' })).toBe(7)
    expect(focusNode({ kind: 'graha', code: 'Mo' }, ref, 'ov-D1', { selection: true, houseMapping: 'own-lagna' })).toBeNull()
    expect(focusNode(null, ref, 'ov-D1', { selection: true, houseMapping: 'own-lagna' })).toBeNull()
  })

  it('the frame words stand in the drawing’s key in every state (from Lagna · whole sign; from Candra lagna, Lagna undetermined; the polar Lagna with the engine’s words), clear of everything', () => {
    expect(frameLines(model('reference'))).toEqual([['from Lagna · whole sign'], ['from Lagna', 'whole sign'], ['from Lagna']])
    expect(frameLines(model('unknownTime'))).toEqual([
      ['from Candra lagna', 'Lagna undetermined'],
      ['Candra lagna', 'Lagna undetermined'],
      ['Candra lagna', 'time unknown'],
    ])
    expect(frameLines(model('polar'))).toEqual([['polar Lagna · whole sign'], ['polar Lagna', 'whole sign'], ['polar Lagna']])
    // the reference alone leaves `whole sign` to its title (with the polar words after it at a polar place)
    expect(frameTitle(model('reference'), ['from Lagna'])).toBe('from Lagna · whole sign')
    expect(frameTitle(model('polar'), ['polar Lagna'])).toBe(`polar Lagna · whole sign: ${model('polar').polar}`)
    expect(frameTitle(model('reference'), ['from Lagna · whole sign'])).toBeNull()
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const fr = sc.text.filter((t) => t.cls === 'bw-key bw-key-fr')
          expect(sc.counts.frameDropped ?? 0, `${k} ${s} ${dir}`).toBe(0)
          // one statement: a wording's lines together (one x, rows 15 px apart, as the e2e reads them) and top to bottom
          // in reading order, in every corner
          const down = [...fr].sort((a, b) => a.y - b.y)
          expect(down.every((t) => Math.abs(t.x - down[0]!.x) <= 0.5), `${k} ${s} ${dir}: one x (${fr.map((t) => `${t.text} ${t.x.toFixed(1)}`).join(', ')})`).toBe(true)
          expect(down.every((t, i) => i === 0 || Math.abs(t.y - down[i - 1]!.y - 15) <= 0.5), `${k} ${s} ${dir}: rows 15 px apart`).toBe(true)
          expect(frameLines(model(k)).map((x) => x.join(' | ')), `${k} ${s} ${dir}: a whole wording, read down`).toContain(down.map((t) => t.text).join(' | '))
          // clear of the nodes: each frame line's box 6 px or more from every node's rim (the key's other lines 3), so it
          // never reads as a node's caption
          const L = layoutOf(sc)!
          for (const q of L.key.filter((x) => x.kind === 'frame'))
            for (let n = 1; n <= 12; n++) {
              const [cx, cy] = L.g.N[n]!
              const gap = Math.hypot(Math.max(q.box.x0 - cx, 0, cx - q.box.x1), Math.max(q.box.y0 - cy, 0, cy - q.box.y1)) - L.g.nu
              expect(gap, `${k} ${s} ${dir}: “${q.txt}” from node ${n}'s rim`).toBeGreaterThanOrEqual(6 - 1e-9)
            }
          // under the Moon's reference the key says the Lagna is undetermined at 324, and at 270 too but where a crowded
          // web leaves room only for the narrow form (`time unknown`); its title says the whole in every size
          if (model(k).reference === 'moon') {
            if (s === 324) expect(fr.map((t) => t.text), `${k} ${s} ${dir}`).toContain('Lagna undetermined')
            expect(fr.every((t) => t.title === frameTitle(model(k))) && /the Lagna is undetermined/.test(frameTitle(model(k))!)).toBe(true)
          }
          // the polar words in the title; where the wording leaves `whole sign` out, the whole frame before them
          if (k === 'polar') expect(fr.every((t) => t.title === frameTitle(model('polar'), down.map((x) => x.text))) && fr.every((t) => t.title?.endsWith(model('polar').polar!))).toBe(true)
          expect(auditScene(sc).problems).toEqual([])
        }
  })

  it('W16: the frame’s `undetermined` carries the shared Varies mark, the kit’s dotted rule 3 px under the word with LAGNA_VARIES_TITLE, inside its line’s box; no other line carries one (every state, 324 and 270, both directions)', () => {
    let marked = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const vys = marks(sc, 'bw-vy')
          const lines = L.key.filter((q) => q.kind === 'frame' && q.txt.endsWith(FRAME_VARIES))
          expect(vys.length, `${k} ${s} ${dir}`).toBe(lines.length)
          for (const q of lines) {
            const t = sc.text.find((x) => x.cls === 'bw-key bw-key-fr' && x.text === q.txt && Math.abs(x.x - q.tx) < 1e-9)!
            const x1 = t.x + measure(t.text, 10, 400)
            const rule = vys.find((v) => v.t === 'line' && Math.abs(v.p0[1] - (t.y + 3)) < 1e-9)
            expect(rule, `${k} ${s} ${dir}: “${q.txt}”`).toMatchObject({ t: 'line', p0: [x1 - measure(FRAME_VARIES, 10, 400), t.y + 3], p1: [x1, t.y + 3], title: LAGNA_VARIES_TITLE })
            // the rule's foot (its 1 px stroke) inside the box the key keeps clear
            expect(t.y + 3.5, `${k} ${s} ${dir}`).toBeLessThanOrEqual(q.box.y1 + 1e-9)
            marked++
          }
        }
    // under the Moon's reference (unknownTime, secondUnknown) at 324 the key says `Lagna undetermined`, both directions
    expect(marked).toBeGreaterThanOrEqual(4)
  })

  it('REVEAL: a hovered graha’s threads (its lordships) drawn over the base, marked for the REVEAL with the focus’s marks; audits clean', () => {
    for (const k of STATES)
      for (const s of SIZES) {
        const m = model(k)
        const sc = layoutWeb(input(k), box(s), measure)
        for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const) {
          const hv = stateWeb(sc, input(k), { focus: null, hover: p, follow: null }, measure)
          const xs = marks(hv, 'bw-hv')
            .filter((x) => x.cls.includes('bw-th'))
            .map((x) => Number(x.data!.x))
            .sort((a, b) => a - b)
          expect(xs, `${k} ${s} hover ${p}`).toEqual(m.rows.filter((r) => r.lord === p).map((r) => r.h))
          expect(marks(hv, 'bw-hv').every((x) => x.cls.split(' ').includes(RV))).toBe(true)
          expect(auditScene(hv).problems, `${k} ${s} hover ${p}`).toEqual([])
          // with a focus too, the focus's own threads keep their marks
          const both = stateWeb(sc, input(k), { focus: 1, hover: p, follow: null }, measure)
          expect(auditScene(both).problems).toEqual([])
        }
        // the nodes lord nothing: no thread to REVEAL
        expect(stateWeb(sc, input(k), { focus: null, hover: 'Ra', follow: null }, measure).dynamic).toEqual([])
        const fo = stateWeb(sc, input(k), { focus: 3, follow: null }, measure)
        for (const x of fo.dynamic) if (x.cls.split(' ').some((c) => ['bw-fo', 'bw-arr', 'bw-focus'].includes(c))) expect(x.cls.split(' '), `${k} ${s}`).toContain(RV)
      }
  })

  it('Follow frames: a hop at progress p is the state as the dot runs; p = 0 is the state the hop left, p = 1 the committed state', () => {
    const dyn = (k: StateKey, st: Parameters<typeof stateWeb>[2], s: number): Scene['dynamic'] => stateWeb(layoutWeb(input(k), box(s), measure), input(k), st, measure).dynamic
    let loops = 0
    for (const k of STATES)
      for (const s of SIZES) {
        const m = model(k)
        const sc = layoutWeb(input(k), box(s), measure)
        const L = layoutOf(sc)!
        for (let h = 1; h <= 12; h++) {
          const path = followPath(m, h)
          for (let hops = 1; hops < path.length; hops++) {
            const at = (p?: number): Scene => stateWeb(sc, input(k), { focus: null, follow: { path, hops, ...(p === undefined ? {} : { p }) } }, measure)
            // the last frame is the committed state, mark for mark: the ring on the bhāva reached, no dot (it rests
            // inside the node, on whose numeral it would stand)
            expect(at(1).dynamic).toEqual(at().dynamic)
            expect(marks(at(1), 'bw-dot')).toEqual([])
            expect(marks(at(1), 'bw-focus').map((x) => x.data?.follow)).toEqual([path[hops]])
            // the first frame is the state the hop left (from bhāva 1's first hop: the ring on it)
            const loop = path[hops] === path[hops - 1]
            if (hops > 1) expect(at(0).dynamic, `${k} ${s} ${h} hop ${hops}`).toEqual(dyn(k, { focus: null, follow: { path, hops: hops - 1 } }, s))
            else {
              const ring = marks(at(0), 'bw-focus')
              expect(ring.map((x) => (x.t === 'circle' ? [x.cx, x.cy] : null))).toEqual([L.g.N[path[0]!]])
            }
            // in between: the ring stays on the bhāva the dot left until the dot is in the next one's rim; the dot is
            // drawn only on the thread, never inside a node's disc (where it would stand on the numeral); the hop's
            // thread grows behind the dot, its head only once whole; every frame audits clean
            let run = 0
            for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) {
              const f = at(p)
              expect(auditScene(f).problems, `${k} ${s} ${h} hop ${hops} at ${p}`).toEqual([])
              const pos = dotAt(L, path, hops, p)
              const onThread = L.g.N.every((n, i) => i === 0 || Math.hypot(pos[0] - n[0], pos[1] - n[1]) > L.g.nu)
              const dot = marks(f, 'bw-dot')
              expect(dot.map((x) => (x.t === 'circle' ? [x.cx, x.cy] : null)), `${k} ${s} ${h} hop ${hops} at ${p}: the dot`).toEqual(onThread ? [pos] : [])
              const ring = marks(f, 'bw-focus')[0]!
              const next = L.g.N[path[hops]!]!
              if (ring.t !== 'circle') throw new Error('the ring is a circle')
              const inNext = !loop && Math.hypot(pos[0] - next[0], pos[1] - next[1]) <= L.g.nu
              const want = inNext ? next : L.g.N[path[hops - 1]!]!
              expect([ring.cx, ring.cy]).toEqual(want)
              expect(ring.data?.follow, `${k} ${s} ${h} hop ${hops} at ${p}: the ring names its bhāva`).toBe(inNext ? path[hops] : path[hops - 1])
              const th = marks(f, 'bw-fo').filter((x) => x.t === 'path' && x.cls.includes('bw-th') && Number(x.data!.x) === path[hops - 1])
              const got = th.length ? th[0]!.t === 'path' ? th[0]!.pieces[0]!.length : 0 : 0
              expect(got, `${k} ${s} ${h} hop ${hops} at ${p}: the thread grows`).toBeGreaterThanOrEqual(run)
              run = got
            }
            if (loop) loops++
          }
        }
      }
    expect(loops).toBeGreaterThan(0)
  })

  it('a mean node’s daily motion holds all day (printed as known); a true node’s and a graha’s do not (SCOPE C15: one rule, planetFacts cellVaries)', () => {
    const c = charts.unknownTime
    expect(c.settings.core.nodes.type).toBe('mean')
    // the noon scan the card registers (the kit's own, read by `noNoonValues`) holds a graha's noon motion exactly where
    // the Grahas table greys its Motion cell (updated, IK.md §14's request to S17: under C15 the motion forms are scanned
    // wherever `cellVaries(c, p, 'mot')` holds, whatever the day path; Jupiter, stationing that week, has none)
    const scansMotion = (ch: ChartResult, p: PlanetId): boolean => (noonScan(ch)?.values ?? []).some((v) => v.graha === p && v.format.startsWith('motion'))
    for (const p of ['Ra', 'Ke'] as const) {
      expect(dayArc(c, p), `${p}: a day path, so the scan could hold its motion`).not.toBeNull()
      expect(scansMotion(c, p), `${p}: the noon scan`).toBe(false)
      expect(cellVaries(c, p, 'mot'), `${p}: the Grahas table's Motion cell`).toBe(false)
    }
    const grahas = PLANET_IDS.filter((x) => x !== 'Ra' && x !== 'Ke')
    for (const p of grahas) {
      expect(scansMotion(c, p), `${p}: the noon scan`).toBe(true)
      expect(cellVaries(c, p, 'mot'), `${p}: the Grahas table's Motion cell`).toBe(true)
    }
    expect(grahas.filter((p) => scansMotion(c, p))).toContain('Mo')
    const tru = { ...c, settings: { ...c.settings, core: { ...c.settings.core, nodes: { ...c.settings.core.nodes, type: 'true' as const } } } }
    for (const p of ['Ra', 'Ke'] as const) {
      expect(scansMotion(tru, p), `${p}, true nodes: the noon scan`).toBe(true)
      expect(cellVaries(tru, p, 'mot'), `${p}, true nodes: the Grahas table's Motion cell`).toBe(true)
    }
    // a known time: every motion is printed as known, and there is no noon to scan for
    expect(noonScan(charts.reference)).toBeNull()
    expect(PLANET_IDS.some((p) => cellVaries(charts.reference, p, 'mot'))).toBe(false)
  })
})

/**
 * The readout's ladder, its joiners and its numerals on the charts the fixtures lack (IN-bhavesha §4): Delhi (the sample
 * chart's place) on 1 Jan 1950 00:00, where every chain ends in the cycle 4 → 5 → 12; on 7 Nov 1964 10:00, a lord at home
 * in 3 and the 4-cycle 9 → 11 → 10 → 12 that ten bhāvas lead to; on 22 Dec 1999 11:00, a lord at home in 9 and the
 * Dainya exchange 3 ⇄ 12 that nine bhāvas lead to.
 */
describe('Bhāveśa Web: the readout on cycles and multi-bhāva ends, numerals, key clearance (IN-bhavesha §3, §4)', () => {
  const delhiOn = (year: number, month: number, day: number, hour: number): BwModel => {
    const st = bwState(computeChart({ ...fixtures.secondChart!.input, name: `Delhi ${year}`, dateTime: { year, month, day, hour, minute: 0, second: 0 } }, mergeCalcSettings({})))
    if (st.kind !== 'web') throw new Error(`Delhi ${year}: no web`)
    return st.m
  }
  let cycle3: BwModel
  let cycle4: BwModel
  let dainya: BwModel
  beforeAll(() => {
    cycle3 = delhiOn(1950, 1, 1, 0)
    cycle4 = delhiOn(1964, 11, 7, 10)
    dainya = delhiOn(1999, 12, 22, 11)
  })
  /** The readout's measure in the units: the kit's rule (testTextWidth), a word space at 11 px. */
  const mx: RoMeasure = { text: (t, size, weight) => measure(t, size, weight), gap: measure('0 0', 11, 400) - measure('00', 11, 400) }
  /** What a screen reader hears from the pieces, as the card writes them (a mini node its numeral, the marks `to` and `and`). */
  const said = (ps: readonly RoPiece[], num: (n: number | string) => string = String): string =>
    ps.map((p) => (p.k === 'w' ? p.t : p.k === 'n' ? (p.loop && !p.home ? `${num(p.h)}, lord at home` : num(p.h)) : p.k === 'arrow' ? ' to ' : p.k === 'ex' ? ' and ' : '·')).join('')

  it('the fixtures: the engine ends the chains as these tests read them (OV2)', () => {
    expect(cycle3.b.cycles.terminals.map((t) => [t.kind, [...t.members], t.basin.length])).toEqual([['cycle', [4, 5, 12], 12]])
    expect(cycle4.b.cycles.terminals.map((t) => [t.kind, [...t.members], t.basin.length])).toEqual([['own', [3], 2], ['cycle', [9, 11, 10, 12], 10]])
    expect(dainya.b.cycles.terminals.map((t) => [t.kind, [...t.members], t.basin.length])).toEqual([['exchange', [3, 12], 9], ['own', [9], 3]])
    expect(dainya.exchanges.map((e) => [e.a, e.b, e.word])).toEqual([[3, 12, 'Dainya']])
  })

  it('T-AUDIT on the cycles and the Dainya exchange: the whole key placed (the thread’s line, and the tags’ in a short form where the sentence has no corner), nothing dropped, every focus and follow clean (324 and 270, both directions)', () => {
    const LOST = ['keyDropped', 'keyShort', 'frameDropped', 'tagsDropped', 'overflowChips', 'fanShort'] as const
    let short = 0
    for (const [name, m] of [
      ['Delhi 1950', cycle3],
      ['Delhi 1964', cycle4],
      ['Delhi 1999', dainya],
    ] as const)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const inp: BwInput = { m, w: words, dir }
          const sc = layoutWeb(inp, box(s), measure)
          const at = `${name} ${s} ${dir}`
          expect(auditScene(sc).problems, at).toEqual([])
          for (const c of LOST) expect(sc.counts[c] ?? 0, `${at}: ${c}`).toBe(0)
          expect(layoutOf(sc)!.left, at).toEqual([])
          const key = layoutOf(sc)!.key
          expect(key.filter((q) => q.kind === 'thread').length, at).toBe(1)
          // the tags' line names every count a tag on the web shows, once, in order
          const ns = [...new Set(m.rows.filter((r) => r.dusthanaFrom !== null).map((r) => r.countFromHouse))].sort((a, b) => a - b)
          const tags = key.filter((q) => q.kind === 'tag')
          expect(tags.map((q) => q.ns), at).toEqual(ns.length ? [ns] : [])
          // the tags' words: the sentence, the lord without `sits`, or the short form `from its bhāva` (beside the swatches
          // or under them) carrying the whole sentence as its title
          const ords = ns.map(words.ord).join(' / ')
          const said = key.filter((q) => (q.kind === 'tag' || q.kind === 'cont') && q.txt)
          expect(said.length, at).toBe(ns.length ? 1 : 0)
          if (ns.length) {
            expect([`lord sits ${ords} from its bhāva`, `lord ${ords} from its bhāva`, 'from its bhāva'], at).toContain(said[0]!.txt)
            if (said[0]!.txt === 'from its bhāva') {
              expect(said[0]!.title, at).toBe(`lord sits ${ords} from its bhāva`)
              short++
            }
          }
          for (let h = 1; h <= 12; h++) {
            expect(auditScene(stateWeb(sc, inp, { focus: h, follow: null }, measure)).problems, `${at} focus ${h}`).toEqual([])
            const path = followPath(m, h)
            expect(auditScene(stateWeb(sc, inp, { focus: h, follow: { path, hops: path.length - 1 } }, measure)).problems, `${at} follow ${h}`).toEqual([])
          }
        }
    // the short forms are what placed these keys (review 2: the whole key was dropped on all three at 324 or 270)
    expect(short).toBeGreaterThan(0)
  })

  it('a convergence onto an exchange or a cycle joins its bhāvas by the drawn marks, and is said with them (never `lead to 312`)', () => {
    const ps = readoutPieces(readoutParts(dainya), 0, String)
    expect(piecesText(ps, String)).toBe('Ends: 9 ⟲ · 3 ⇄ 12 Dainya exchange · 9 of 12 bhāvas lead to 3 ⇄ 12')
    expect(said(ps)).toMatch(/9 of 12 bhāvas lead to 3 and 12$/)
    expect(said(ps)).not.toMatch(/312/)
    const c4 = readoutPieces(readoutParts(cycle4), 0, String)
    expect(said(c4)).toMatch(/10 of 12 bhāvas lead to 9 to 11 to 10 to 12$/)
    // every two mini nodes in a row have a mark between them, at every rung, on every chart here and in the fixtures
    for (const m of [cycle3, cycle4, dainya, ...STATES.map(model)])
      for (let r = 0; r < READOUT_RUNGS; r++) {
        const q = readoutPieces(readoutParts(m), r, String)
        q.forEach((p, i) => i > 0 && p.k === 'n' && expect(q[i - 1]!.k, `rung ${r}: ${piecesText(q, String)}`).not.toBe('n'))
      }
    // the title and the spoken ends say a cycle by its members
    expect(endsWords(cycle4, words)).toBe('Where the chains end: lord at home in 3; the cycle 9, 11, 10, 12. 2 of 12 bhāvas lead to 3; 10 of 12 bhāvas lead to the cycle 9, 11, 10, 12.')
    expect(endsWords(dainya, words)).toContain('9 of 12 bhāvas lead to 3 and 12')
  })

  it('every graha drawn, a wrapped block’s lines 1 px or more apart (the audit’s text gap): Delhi 5 Feb 1962, eight grahas in bhāva 4 (324 and 270, both directions)', () => {
    const m = delhiOn(1962, 2, 5, 0)
    const full = m.rows.find((r) => r.occupants.length === 8)
    expect(full, 'the conjunction').toBeDefined()
    let wrapped = 0
    for (const s of SIZES)
      for (const dir of DIRS) {
        const sc = layoutWeb({ m, w: words, dir }, box(s), measure)
        expect(auditScene(sc).problems, `${s} ${dir}`).toEqual([])
        expect(sc.counts.overflowChips ?? 0, `${s} ${dir}`).toBe(0)
        const gs = sc.text.filter((t) => t.cls === 'inst-g' && Number(t.data!.h) === full!.h)
        expect(gs).toHaveLength(full!.occupants.length)
        const ys = [...new Set(gs.map((t) => t.y))].sort((a, b) => a - b)
        if (ys.length < 2) continue
        wrapped++
        for (let i = 1; i < ys.length; i++) {
          const a = gs.find((t) => t.y === ys[i - 1])!.box
          const b = gs.find((t) => t.y === ys[i])!.box
          expect(b.y0 - a.y1, `${s} ${dir}: lines ${i} and ${i + 1}`).toBeGreaterThanOrEqual(1)
        }
      }
    expect(wrapped).toBeGreaterThan(0)
  })

  it('the ladder never cuts: the first rung that fits is drawn, every earlier one is wider than its room, and none is clamped (324, 270, 218)', () => {
    const cases: [string, BwModel][] = [
      ['Delhi 1950 (the cycle 4 → 5 → 12)', cycle3],
      ['Delhi 1964 (the 4-cycle)', cycle4],
      ['Delhi 1999 (the Dainya exchange)', dainya],
      ...STATES.map((k): [string, BwModel] => [k, model(k)]),
    ]
    const got: string[] = []
    for (const [name, m] of cases)
      for (const room of [324, 270, 218]) {
        const at = (r: number): readonly RoPiece[] => readoutPieces(readoutParts(m), r, String)
        const r = readoutRung(at, room, String, mx)
        expect(r, `${name} at ${room}: a rung fits`).toBeGreaterThanOrEqual(0)
        expect(piecesWidth(at(r), String, mx), `${name} at ${room}`).toBeLessThanOrEqual(room)
        for (let e = 0; e < r; e++) expect(piecesWidth(at(e), String, mx), `${name} at ${room}: rung ${e}`).toBeGreaterThan(room)
        got.push(`${name} ${room}: ${r} ${piecesText(at(r), String)}`)
      }
    // the long cycle: drawn as a cycle of 4 where its members do not fit, the counts alone at the least width
    expect(got).toContain('Delhi 1964 (the 4-cycle) 324: 6 3 ⟲ · cycle of 4 · 10 of 12 → the cycle')
    expect(got).toContain('Delhi 1964 (the 4-cycle) 218: 8 2 ends · 10 of 12 lead to one')
    expect(got).toContain('Delhi 1950 (the cycle 4 → 5 → 12) 218: 4 all 12 → 4 → 5 → 12 → 4')
    // a rung past the last that fits nothing: none, the line left empty, never the widest
    expect(readoutRung((r) => readoutPieces(readoutParts(cycle4), r, String), 100, String, mx)).toBe(-1)
  })

  it('C86: the class word outranks the counts clause: 7 draws the terminals alone with the class word, wherever one stands; with none, 7 keeps the counts clause', () => {
    const parts = readoutParts(dainya)
    expect(readoutText(parts, 6)).toBe('9 ⟲ · 3 ⇄ 12 Dainya · 9 of 12 → 3 ⇄ 12')
    expect(readoutText(parts, 7)).toBe('9 ⟲ · 3 ⇄ 12 Dainya')
    expect(readoutText(parts, 8)).toBe('2 ends · 9 of 12 lead to one')
    // the rung wave 3 drew at 7 (the counts clause kept, the class word dropped) is wider than the new 7 by the counts
    // clause less the class word (about 80 px in the units' measure), so it could never be the first to fit (IN-bhavesha §4)
    const w = (t: readonly RoPiece[]): number => piecesWidth(t, String, mx)
    const wave3: RoPiece[] = [{ k: 'n', h: 9, loop: true }, { k: 'sep' }, { k: 'n', h: 3 }, { k: 'ex' }, { k: 'n', h: 12 }, { k: 'sep' }, { k: 'w', t: '9 of 12' }, { k: 'arrow' }, { k: 'n', h: 3 }, { k: 'ex' }, { k: 'n', h: 12 }]
    expect(piecesText(wave3, String)).toBe('9 ⟲ · 3 ⇄ 12 · 9 of 12 → 3 ⇄ 12')
    expect(w(wave3) - w(readoutPieces(parts, 7, String))).toBeGreaterThan(75)
    // the sample chart, where all twelve lead to the exchange: `all 12 → 9 ⇄ 11 Mahā` to 6, the exchange alone after
    const sample = readoutParts(model('secondChart'))
    expect([4, 7, 8].map((r) => readoutText(sample, r))).toEqual(['all 12 → 9 ⇄ 11 Mahā', '9 ⇄ 11 Mahā', '9 ⇄ 11 Mahā'])
    // with no class word, 7 is wave 3's (each wordless exchange without `exchange`, the counts clause kept), and 8 the
    // counts alone: the Candra lagna web of Delhi 2000, whose exchange of 5 and 7 has no class (its Lagna undetermined)
    const moon = readoutParts(model('secondUnknown'))
    expect(moon.some((p) => p.t === 'exchange' && p.word === null)).toBe(true)
    expect(readoutText(moon, 6)).toMatch(/5 ⇄ 7 exchange/)
    expect(readoutText(moon, 7)).toBe(readoutText(moon, 6).replace(/ exchange\b/g, ''))
    for (const m of [cycle3, cycle4, model('reference')]) expect(readoutText(readoutParts(m), 7)).toBe(readoutText(readoutParts(m), 6))
  })

  it('C86: a class chip is drawn wherever it has a place, whatever the readout’s rung, and nothing is listed for the readout’s sake (Delhi 1999 and Delhi 2000 at 324, 270 and 216)', () => {
    const got: string[] = []
    const cases: [string, BwInput][] = [
      ['Delhi 1999', { m: dainya, w: words, dir: 'anticlockwise' }],
      ['Delhi 2000', input('secondChart')],
    ]
    for (const [name, inp] of cases)
      for (const s of [324, 270, 216]) {
        const sc = layoutWeb(inp, box(s), measure)
        const chips = sc.text.filter((t) => t.cls === 'bw-chip-t').map((t) => t.text)
        const classed = inp.m.exchanges.filter((e) => e.word !== null)
        // every class word drawn or counted `chipsDropped` (no place for it), and listed only then
        expect(chips.length + (sc.counts.chipsDropped ?? 0), `${name} ${s}`).toBe(classed.length)
        expect(layoutOf(sc)!.left.filter((l) => /class word/.test(l)), `${name} ${s}`).toHaveLength(sc.counts.chipsDropped ?? 0)
        got.push(`${name} ${s}: ${chips.join(' ') || 'none'}`)
      }
    // at the card's least width the sample chart's chip has no place (node 10 between 9 and 11): dropped and listed
    expect(got).toEqual(['Delhi 1999 324: Dainya', 'Delhi 1999 270: Dainya', 'Delhi 1999 216: Dainya', 'Delhi 2000 324: Mahā', 'Delhi 2000 270: Mahā', 'Delhi 2000 216: none'])
  })

  it('a follow into a cycle: the readout draws the cycle and the live words name its houses', () => {
    const path = followPath(cycle3, 1)
    expect(path).toEqual([1, 5, 12, 4, 5])
    const f = followReadout(cycle3, 1, path.length - 1)
    // the chain as travelled, round the cycle to the bhāva it entered by
    expect(followText(f)).toBe('Follow: 1 → 5 → 12 → 4 → 5 · ends: 4 → 5 → 12 → 4')
    expect(followText(f, 6)).toBe('at 5 · cycle of 3')
    expect(followSaid(cycle3, 1, path.length - 1, words)).toBe('Follow from house 1: 1 to 5 to 12 to 4 to 5; the chain ends in the cycle of houses 4, 5, 12')
    expect(followSaid(cycle4, 1, followPath(cycle4, 1).length - 1, words)).toMatch(/; the chain ends in the cycle of houses 9, 11, 10, 12$/)
    expect(followSaid(cycle3, 1, 2, words, true)).toBe('Follow again from house 1: 1 to 5 to 12')
  })

  it('a lord at home is said once at the end of a follow, at every rung', () => {
    let ends = 0
    for (const m of [cycle4, dainya, ...STATES.map(model)])
      for (let h = 1; h <= 12; h++) {
        const path = followPath(m, h)
        const f = followReadout(m, h, path.length - 1)
        if (f.end?.t !== 'own') continue
        ends++
        for (let r = 0; r < READOUT_RUNGS; r++) expect(said(followPieces(f, r, String)).split('lord at home').length - 1, `from ${h}, rung ${r}: ${said(followPieces(f, r, String))}`).toBe(1)
      }
    expect(ends).toBeGreaterThan(12)
  })

  it('numerals: under Devanagari every figure the card writes is in its digits, a citation kept as printed (INSTRUMENTS §1.10, SCOPE C23)', () => {
    const hi = (k: StateKey): BwWords => ({ ...wordsOf(k), num: (n) => citedNumerals(String(n), 'devanagari'), ord: (n) => ordinalText(n, 'devanagari') })
    // a citation: a verse (`BPHS 4.6–4.24`, `PD 15.4, 15.20`), a section (`yogas §3.16`), a varga key (`D1`)
    const CITED = /\b(?:BPHS|PD) \d[\d.–]*(?:, \d[\d.–]*)*|§\d+(?:\.\d+)*|\bD\d{1,2}\b/g
    const latin = (t: string): string[] => t.replace(CITED, '').match(/[0-9]+/g) ?? []
    let n = 0
    for (const k of STATES) {
      const m = model(k)
      const w = hi(k)
      const texts = [...spokenLines(m, w, 9), ariaLabel(m, w), endsWords(m, w), ...m.rows.map((r) => nodeLabel(m, r, w)), ...m.exchanges.map((e) => classTitle(m, e, w)), ...focusLines(m, 9, w)]
      for (let r = 0; r < READOUT_RUNGS; r++) texts.push(piecesText(readoutPieces(readoutParts(m), r, w.num), w.num))
      for (let h = 1; h <= 12; h++) {
        const p = followPath(m, h)
        for (let hops = 1; hops < p.length; hops++) {
          texts.push(followSaid(m, h, hops, w))
          for (let r = 0; r < READOUT_RUNGS; r++) texts.push(piecesText(followPieces(followReadout(m, h, hops), r, w.num), w.num))
        }
      }
      // the checks as the card sets them (their labels and words through `num`)
      for (const c of m.checks) texts.push(w.num(c.label), w.num(c.text), w.num(c.withheldText))
      for (const t of texts) {
        expect(latin(t), `${k}: ${t}`).toEqual([])
        n++
      }
    }
    expect(n).toBeGreaterThan(500)
    // the figures are there, in the setting's digits
    expect(piecesText(readoutPieces(readoutParts(model('reference')), 0, hi('reference').num), hi('reference').num)).toBe('Ends: १ ⟲ · २ ⟲ · ११ of १२ bhāvas lead to २')
    // the rule's source: its figures in the setting's digits, its citations as printed
    const src = citedNumerals(model('reference').b.source, 'devanagari')
    expect(src).toContain('BPHS 24')
    expect(src).toContain('PD 15.4, 15.20')
    expect(src).toContain('६/८/१२ PD 15.5')
    expect(latin(src)).toEqual([])
  })

  it('SCOPE C21: a focus line the key has no corner for is said in the spoken list (and so Copy as text), the grahas by their full names', () => {
    let unplaced = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          for (let h = 1; h <= 12; h++) {
            const f = stateWeb(sc, input(k, dir), { focus: h, follow: null }, measure)
            if (!(f.counts.focusLineUnplaced ?? 0)) continue
            unplaced++
            const lines = spokenLines(model(k), words, h)
            expect(lines).toHaveLength(15)
            expect(lines[14]).toBe(`House ${h} focused: ${focusLines(model(k), h, { ...words, abbr: words.name })[0]!}.`)
          }
        }
    // the narrow slot and CHART1 counted anticlockwise reach it (IN-bhavesha §3)
    expect(unplaced).toBeGreaterThan(24)
    expect(spokenLines(model('reference'), words)).toHaveLength(14)
  })

  it('every key line, the focus line too, stands TOK_CLEAR or more from every graha (inst-g), in every state, size and direction (IN-bhavesha §3)', () => {
    const gap = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a): number => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1))
    let pairs = 0
    for (const k of STATES)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb(input(k, dir), box(s), measure)
          const L = layoutOf(sc)!
          const gs = sc.text.filter((t) => t.cls === 'inst-g')
          const lines = [...L.key.map((q) => ({ txt: q.txt, box: q.box }))]
          for (let h = 1; h <= 12; h++) {
            const q = placeFocusLine(L, focusLines(model(k), h, words), measure)
            if (q) lines.push({ txt: q.txt, box: q.box })
          }
          for (const l of lines)
            for (const g of gs) {
              expect(gap(l.box, g.box), `${k} ${s} ${dir}: “${l.txt}” and ${g.text}`).toBeGreaterThanOrEqual(TOK_CLEAR - 1e-9)
              pairs++
            }
        }
    expect(pairs).toBeGreaterThan(1000)
  })

  it('S17 review #8: a key line and an occupant block whose rows meet keep KEY_ROW_GAP apart, so no graha reads as a word of the line (`to where its lord sits  Ra  from Lagna`), the key placed whole (every state, Delhi 1964 and Chennai 1989, 324 and 270, both directions, every focus line)', () => {
    const chennai = bwState(computeChart({ ...fixtures.reference!.input, name: 'Chennai 1989', dateTime: { year: 1989, month: 11, day: 13, hour: 22, minute: 40, second: 0 } }, mergeCalcSettings({})))
    if (chennai.kind !== 'web') throw new Error('Chennai 1989: no web')
    const cases: [string, BwModel, BwWords][] = [...STATES.map((k): [string, BwModel, BwWords] => [k, model(k), wordsOf(k)]), ['Delhi 1964', cycle4, words], ['Chennai 1989', chennai.m, words]]
    const sameRow = (a: { y0: number; y1: number }, b: { y0: number; y1: number }): boolean => a.y0 < b.y1 && b.y0 < a.y1
    const gapX = (a: { x0: number; x1: number }, b: { x0: number; x1: number }): number => Math.max(0, a.x0 - b.x1, b.x0 - a.x1)
    let checked = 0
    for (const [name, m, w] of cases)
      for (const s of SIZES)
        for (const dir of DIRS) {
          const sc = layoutWeb({ m, w, dir }, box(s), measure)
          expect([sc.counts.keyDropped ?? 0, sc.counts.keyShort ?? 0, sc.counts.frameDropped ?? 0], `${name} ${s} ${dir}`).toEqual([0, 0, 0])
          const L = layoutOf(sc)!
          const lines = L.key.map((q) => ({ txt: q.txt || 'the tags’ swatches', box: q.box }))
          for (let h = 1; h <= 12; h++) {
            const q = placeFocusLine(L, focusLines(m, h, w), measure)
            if (q) lines.push({ txt: q.txt, box: q.box })
          }
          for (const l of lines)
            for (const b of L.tokens) {
              if (sameRow(l.box, b)) expect(gapX(l.box, b), `${name} ${s} ${dir}: “${l.txt}” beside a block on its row`).toBeGreaterThanOrEqual(KEY_ROW_GAP - 1e-9)
              checked++
            }
        }
    expect(checked).toBeGreaterThan(1000)
  })

  it('S17 review #21, C86: where the class word and the counts clause do not both fit, the readout keeps the terminals and the class word: Delhi 1999 names its terminals and its class, its chip drawn, with no note at 270 (the 1280 slot) and `+1` only after its class word at 216 (the card’s least width)', () => {
    const parts = readoutParts(dainya)
    const w = (r: number): number => piecesWidth(readoutPieces(parts, r, String), String, mx)
    const rungIn = (room: number, left: readonly string[]): number => readoutRung((k) => readoutPieces(parts, k, String), restRoom(dainya, left, room, String, mx), String, mx)
    // at 270 the drawing places the chip and leaves nothing out, so no note; in any room from rung 7's width to just
    // under the class-and-counts rung's (4), the readout is rung 7 (the page at 1280 stands in that span, §11)
    const sc = layoutWeb({ m: dainya, w: words, dir: 'anticlockwise' }, box(270), measure)
    expect(sc.text.filter((t) => t.cls === 'bw-chip-t').map((t) => t.text)).toEqual(['Dainya'])
    expect(layoutOf(sc)!.left).toEqual([])
    expect(notePlaced([], box(270).w, 0, String, mx)).toBeNull()
    for (const room of [w(7), w(4) - 0.1]) expect([rungIn(room, []), readoutText(parts, rungIn(room, []))], `${room}`).toEqual([7, '9 ⟲ · 3 ⇄ 12 Dainya'])
    // at 216 the key's tag line has no corner: rung 7, which ends in a word, so `+1` may stand after it (C64, C86)
    const b = box(216)
    const at216 = layoutWeb({ m: dainya, w: words, dir: 'anticlockwise' }, b, measure)
    expect(at216.text.filter((t) => t.cls === 'bw-chip-t').map((t) => t.text)).toEqual(['Dainya'])
    const left = layoutOf(at216)!.left
    expect(left).toEqual(['the key’s tag line (lord sits 6th from its bhāva)'])
    const r = rungIn(b.w, left)
    expect([readoutText(parts, r), notePlaced(left, b.w, w(r), String, mx)?.text]).toEqual(['9 ⟲ · 3 ⇄ 12 Dainya', '+1'])
    expect(endsInFigure(readoutPieces(parts, r, String))).toBe(false)
    // the counts clause it leaves is in the readout's title, the spoken list and Copy as text
    expect(endsWords(dainya, words)).toContain('9 of 12 bhāvas lead to 3 and 12')
    // a follow keeps the end's class word at every rung (its ladder never drops it)
    const f = followReadout(dainya, 3, followPath(dainya, 3).length - 1)
    for (let k = 0; k < READOUT_RUNGS; k++) expect(followText(f, k), `follow rung ${k}`).toMatch(/3 ⇄ 12 Dainya( exchange)?$/)
  })
  /**
   * The frame and the key are two statements (IN-bhavesha §3, wave 4 review 1). Stacked 15 px under the key's lines in
   * one corner, the frame read as the key's heading (`from Candra lagna / Lagna undetermined` over `→ to where its lord
   * sits`, the polar `polar Lagna` over `→ to its lord`) or as its next line: 22 of these 64 layouts did so. It now
   * stands in a corner with no key line where one has room, else KEY_ROW_GAP from the key's lines, and a focus line
   * keeps KEY_ROW_GAP from the frame alike. The key's own two lines stand in one corner or in corners beside each other
   * before across from each other.
   */
  it('S17 wave 4 review 1: the frame stands apart from the key, in a corner of its own or KEY_ROW_GAP from the key’s lines, a focus line likewise; the key’s lines in one corner or corners beside each other (every state and the Delhi charts, 324, 306, 288 and 270, both directions, every focus)', () => {
    const cases: [string, BwModel, BwWords][] = [...STATES.map((k): [string, BwModel, BwWords] => [k, model(k), wordsOf(k)]), ['Delhi 1950', cycle3, words], ['Delhi 1964', cycle4, words], ['Delhi 1999', dainya, words]]
    const gapOf = (a: { box: { y0: number; y1: number } }, b: { box: { y0: number; y1: number } }): number => Math.max(a.box.y0 - b.box.y1, b.box.y0 - a.box.y1)
    let shared = 0
    let n = 0
    const across: string[] = []
    for (const [name, m, w] of cases)
      for (const s of [324, 306, 288, 270])
        for (const dir of DIRS) {
          const inp: BwInput = { m, w, dir }
          const sc = layoutWeb(inp, box(s), measure)
          const L = layoutOf(sc)!
          const what = `${name} ${s} ${dir}`
          n++
          expect([sc.counts.frameDropped ?? 0, sc.counts.keyDropped ?? 0, sc.counts.keyShort ?? 0], what).toEqual([0, 0, 0])
          const fr = L.key.filter((q) => q.kind === 'frame')
          const ks = L.key.filter((q) => q.kind !== 'frame')
          for (const f of fr)
            for (const k of ks.filter((q) => q.corner === f.corner)) {
              shared++
              expect(gapOf(f, k), `${what}: “${f.txt}” and “${k.txt || 'the tags'}” in ${f.corner}`).toBeGreaterThanOrEqual(KEY_ROW_GAP - 1e-9)
            }
          // the key's lines: one corner, or two beside each other (sharing an edge's row or a side's column)
          const cs = [...new Set(ks.map((q) => q.corner))]
          if (cs.length === 2 && cs[0]![0] !== cs[1]![0] && cs[0]![1] !== cs[1]![1]) across.push(what)
          expect(cs.length, what).toBeLessThanOrEqual(2)
          // a focus line as the state places it (`stateWeb` draws `placeFocusLine`'s line)
          for (let h = 1; h <= 12; h++) {
            const q = placeFocusLine(L, focusLines(m, h, w), measure)
            if (q) for (const f of fr.filter((x) => x.corner === q.corner)) expect(gapOf(f, q), `${what}, bhāva ${h}'s focus line by “${f.txt}”`).toBeGreaterThanOrEqual(KEY_ROW_GAP - 1e-9)
          }
        }
    // since review 2 the frame shares no corner with the key in these layouts (the polar place at 306 counted
    // anticlockwise set it 20 px over the key's two lines), and no key stands across (Delhi 1999 at 270 counted
    // anticlockwise did, with the frame 30 px from the tags' line on its row): the frame apart from the key with the
    // tags' short form comes first (IN-bhavesha §3, wave 4 review 2)
    expect([n, shared], 'layouts; frame and key lines sharing a corner').toEqual([64, 0])
    expect(across).toEqual([])
    // where the frame's wording leaves `whole sign` out (the sample chart at 270), its title says the whole frame
    const fr = layoutWeb(input('secondChart'), box(270), measure).text.filter((t) => t.cls === 'bw-key bw-key-fr')
    expect(fr.map((t) => [t.text, t.title])).toEqual([['from Lagna', 'from Lagna · whole sign']])
  })

  /** The key's lines as placed: no two boxes meet, and every frame line stands apart from a key line on its row or KEY_ROW_GAP from it. */
  const keyRows = (L: NonNullable<ReturnType<typeof layoutOf>>): { meet: string[]; rowGaps: number[]; stacked: boolean } => {
    const fr = L.key.filter((q) => q.kind === 'frame')
    const ks = L.key.filter((q) => q.kind !== 'frame')
    const meet = L.key.flatMap((a, i) => L.key.slice(i + 1).filter((b) => a.box.x0 < b.box.x1 && b.box.x0 < a.box.x1 && a.box.y0 < b.box.y1 && b.box.y0 < a.box.y1).map((b) => `“${a.txt || 'the tags'}” and “${b.txt || 'the tags'}”`))
    const rowGaps = fr.flatMap((f) => ks.filter((k) => k.corner !== f.corner && f.box.y0 < k.box.y1 && k.box.y0 < f.box.y1).map((k) => Math.max(f.box.x0 - k.box.x1, k.box.x0 - f.box.x1)))
    return { meet, rowGaps, stacked: fr.some((f) => ks.some((k) => k.corner === f.corner)) }
  }
  /** The unit measure, and about Inter 10 px's in the browser (0.81 of it), at which the key's places differ. */
  const MEASURES: [string, typeof measure][] = [
    ['unit', measure],
    ['browser', (t, z, wt) => 0.81 * measure(t, z, wt)],
  ]
  /** Charts drawn by a linear congruential draw from `seed` (1900–2050), at the sample's and the reference chart's places. */
  const seeded = (seed: number, n: number, timeKnown: boolean): ChartInput[] => {
    let x = seed
    const rnd = (): number => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648
    return Array.from({ length: n }, (_, i): ChartInput => {
      const base = i % 2 ? fixtures.reference!.input : fixtures.secondChart!.input
      const [year, month, day] = [1900 + Math.floor(rnd() * 150), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)]
      const [hour, minute] = timeKnown ? [Math.floor(rnd() * 24), Math.floor(rnd() * 60)] : [12, 0]
      return { ...base, name: `seed ${seed} ${i}`, timeKnown, dateTime: { year, month, day, hour, minute, second: 0 } }
    })
  }
  const webOf = (input: ChartInput): BwModel | null => {
    const st = bwState(computeChart(input, mergeCalcSettings({})))
    return st.kind === 'web' ? st.m : null
  }

  /**
   * IN-bhavesha §3 (wave 4, review 2): a frame line on a key line's row in another corner read as its next words at
   * KEY_ROW_GAP (`from Lagna · whole sign  → to where its lord sits`, 32 px; `lord sits 12th from its bhāva  from Lagna
   * · whole sign`, 34.5 px). The frame stands apart first: in a corner with no key line and FRAME_ROW_GAP from a key
   * line on its row, with the key whole and then with its tags' short form, before it stands beside a key line on its
   * row or in the key's corner. And a block set after lines in its corner reads them as they stand: Chennai 3 May 1963
   * 01:39 at 270 counted clockwise drew `from Lagna` on the tags' row, the two boxes 10 px into each other.
   */
  it('S17 wave 4 review 2: a frame line stands FRAME_ROW_GAP or more from a key line on its row, the frame in a corner of its own; no two key lines meet (every state and the Delhi charts at 324, 306, 288 and 270; seeded charts at 324 and 270; both directions, under the unit and the browser measure)', () => {
    const near: string[] = []
    const stacked: string[] = []
    let n = 0
    const fixed: [string, BwModel, BwWords][] = [...STATES.map((k): [string, BwModel, BwWords] => [k, model(k), wordsOf(k)]), ['Delhi 1950', cycle3, words], ['Delhi 1964', cycle4, words], ['Delhi 1999', dainya, words]]
    const drawn: [string, BwModel, BwWords, readonly number[]][] = [
      ...fixed.map(([a, m, w]): [string, BwModel, BwWords, readonly number[]] => [a, m, w, [324, 306, 288, 270]]),
      ...seeded(4242, 40, true).flatMap((c): [string, BwModel, BwWords, readonly number[]][] => {
        const m = webOf(c)
        const d = c.dateTime
        return m ? [[`${c.place.name ?? ''} ${d.year}-${d.month}-${d.day} ${d.hour}:${d.minute}`, m, words, [324, 270]]] : []
      }),
    ]
    for (const [mname, mf] of MEASURES)
      for (const [name, m, w, sizes] of drawn)
        for (const s of sizes)
          for (const dir of DIRS) {
            const what = `${name} ${s} ${dir} (${mname})`
            const sc = layoutWeb({ m, w, dir }, box(s), mf)
            const k = keyRows(layoutOf(sc)!)
            n++
            expect(k.meet, `${what}: key lines that meet`).toEqual([])
            expect(auditScene(sc).problems, what).toEqual([])
            for (const g of k.rowGaps) expect(g, `${what}: a frame line from a key line on its row`).toBeGreaterThanOrEqual(KEY_ROW_GAP - 1e-9)
            if (k.rowGaps.some((g) => g < FRAME_ROW_GAP - 1e-9)) near.push(what)
            if (k.stacked) stacked.push(what)
          }
    // before review 2, 9 of the fixtures' 64 layouts under the unit measure set a frame line within FRAME_ROW_GAP of a
    // key line on its row (IN-bhavesha §3's sweep: 267 of 1200 known-time layouts). One stands so now, where no
    // placement of the key leaves the frame a corner apart: the key's narrowest wording at top left and `from Lagna` at
    // top right on the tags' row, KEY_ROW_GAP or more from it (as before review 2)
    expect([drawn.length - fixed.length, n], 'seeded charts with a web; layouts').toEqual([40, 2 * (64 + 4 * 40)])
    expect(near).toEqual(['Chennai 1901-1-17 17:21 270 anticlockwise (unit)'])
    // the frame in the key's corner, KEY_ROW_GAP from its lines, only where no corner of its own holds it with any key
    // placement: Chennai 1963 counted clockwise (point 3, below) and New Delhi 13 May 1963 counted anticlockwise
    // (`from Lagna` KEY_ROW_GAP under the tags' line at top left)
    expect(stacked).toEqual(['Chennai 1963-5-3 1:39 270 clockwise (unit)', 'New Delhi 1963-5-13 13:42 270 anticlockwise (unit)'])
    // the overlap of point 3: the key's lines and the frame in one bottom corner, the frame KEY_ROW_GAP over their top line
    const st = bwState(computeChart({ ...fixtures.reference!.input, name: 'Chennai 1963', dateTime: { year: 1963, month: 5, day: 3, hour: 1, minute: 39, second: 0 } }, mergeCalcSettings({})))
    if (st.kind !== 'web') throw new Error('Chennai 1963: no web')
    const L = layoutOf(layoutWeb({ m: st.m, w: words, dir: 'clockwise' }, box(270), measure))!
    expect(keyRows(L).meet).toEqual([])
    const fr = L.key.filter((q) => q.kind === 'frame')
    const top = Math.min(...L.key.filter((q) => q.kind !== 'frame' && q.corner === fr[0]?.corner).map((q) => q.box.y0))
    expect(fr.map((q) => [q.corner, q.txt]), 'the frame stands in the key’s corner, the only place with room').toEqual([['bl', 'from Lagna']])
    expect(top - fr[0]!.box.y1, 'the frame KEY_ROW_GAP over the key’s top line').toBeCloseTo(KEY_ROW_GAP, 9)
  })

  /**
   * IN-bhavesha §3 (wave 4, review 2): under the Moon's reference (and at a polar place) the frame is the state's own
   * statement (PORT §6.9 States: without it the numbered nodes read as bhāvas from the Lagna), so where no key placement
   * leaves it a corner it stands first and the key's lines follow where they have room, each left out in the note. The
   * key's lines took every corner first before, and the frame was dropped: New Delhi 27 Aug 2000 at 270 counted
   * anticlockwise kept only `from its bhāva` (r2's note `2 not drawn`); Chennai 3 May 1963 and 5 Sep 1954 at 270 in
   * both directions dropped it too (52 of 592 unknown-time layouts in the sweep).
   */
  it('S17 wave 4 review 2: under the Moon’s reference the frame outranks the key’s lines, which follow where they have room, each left out listed (the reviewers’ charts at 270; seeded dates at 288 and 270; both directions, under the unit and the browser measure)', () => {
    const unknownAt = (place: 'reference' | 'secondChart', year: number, month: number, day: number): BwModel => {
      const m = webOf({ ...fixtures[place]!.input, name: `${year}-${month}-${day}, time unknown`, timeKnown: false, dateTime: { year, month, day, hour: 12, minute: 0, second: 0 } })
      if (!m) throw new Error(`${year}-${month}-${day}: no web`)
      return m
    }
    const frameText = (sc: Scene): string[] => sc.text.filter((t) => t.cls === 'bw-key bw-key-fr').map((t) => t.text)
    // the web's words under an unknown time: graha order, titled (SCOPE C80)
    const fw: BwWords = { ...words, order: (_s, ps) => grahaOrder(ps), orderTitle: GRAHA_ORDER_TITLE }
    // the reviewers' charts: the frame first, and the key's line it leaves no room for listed (the frame never is)
    const named: [string, BwModel, WheelDirection, string, string[]][] = [
      ['New Delhi 2000-08-27', unknownAt('secondChart', 2000, 8, 27), 'anticlockwise', 'br', ['from Candra lagna', 'Lagna undetermined']],
      ['Chennai 1963-05-03', unknownAt('reference', 1963, 5, 3), 'anticlockwise', 'tl', ['Candra lagna', 'time unknown']],
      ['Chennai 1963-05-03', unknownAt('reference', 1963, 5, 3), 'clockwise', 'tr', ['Candra lagna', 'time unknown']],
      ['Chennai 1954-09-05', unknownAt('reference', 1954, 9, 5), 'anticlockwise', 'bl', ['from Candra lagna', 'Lagna undetermined']],
      ['Chennai 1954-09-05', unknownAt('reference', 1954, 9, 5), 'clockwise', 'br', ['from Candra lagna', 'Lagna undetermined']],
    ]
    for (const [name, m, dir, corner, lines] of named) {
      const what = `${name} 270 ${dir}`
      expect(m.reference, what).toBe('moon')
      const sc = layoutWeb({ m, w: fw, dir }, box(270), measure)
      const L = layoutOf(sc)!
      expect([sc.counts.frameDropped ?? 0, sc.counts.keyShort ?? 0], what).toEqual([0, 1])
      expect(frameText(sc), what).toEqual(lines)
      expect([...new Set(L.key.filter((q) => q.kind === 'frame').map((q) => q.corner))], what).toEqual([corner])
      expect(L.left.filter((x) => x.startsWith('the frame')), what).toEqual([])
      expect(L.left.filter((x) => x.startsWith('the key’s')).length, `${what}: a key line left out, listed`).toBeGreaterThan(0)
      expect(auditScene(sc).problems, what).toEqual([])
    }
    // seeded dates: every Candra-lagna web states its reference on the face, but where no corner holds even the frame
    // alone (and so no key line either)
    let webs = 0
    let layouts = 0
    let short = 0
    const dropped: string[] = []
    for (const c of seeded(4243, 40, false)) {
      const m = webOf(c)
      if (!m || m.reference !== 'moon') continue
      webs++
      for (const [mname, mf] of MEASURES)
        for (const s of [288, 270])
          for (const dir of DIRS) {
            const d = c.dateTime
            const what = `${c.place.name ?? ''} ${d.year}-${d.month}-${d.day} ${s} ${dir} (${mname})`
            const sc = layoutWeb({ m, w: fw, dir }, box(s), mf)
            const L = layoutOf(sc)!
            layouts++
            expect(auditScene(sc).problems, what).toEqual([])
            expect(keyRows(L).meet, what).toEqual([])
            if (sc.counts.frameDropped) {
              dropped.push(what)
              expect(sc.counts.keyDropped, `${what}: the frame is dropped only where no key line has room either`).toBe(1)
            } else expect(frameText(sc).some((t) => t.includes('Candra lagna')), `${what}: ${frameText(sc).join(' / ')}`).toBe(true)
            // a key line left out is listed in the note's words (SCOPE C21)
            if (sc.counts.keyShort) {
              short++
              expect(L.left.some((x) => x.startsWith('the key’s')), `${what}: the key line left out, listed`).toBe(true)
            }
          }
    }
    // New Delhi 26 Oct 1912 at 270: no corner holds even the narrowest frame alone, nor any key line (the key dropped too)
    expect([webs, layouts, dropped]).toEqual([20, 160, ['New Delhi 1912-10-26 270 anticlockwise (unit)', 'New Delhi 1912-10-26 270 clockwise (unit)']])
    expect(short, 'layouts with a key line left out').toBe(32)
  })
})

/**
 * The inspector under an unknown time (§6.9 T-STATE and T-FAIL, S17-A5; T1-08 States): the change is INT's
 * (components/Inspector.tsx, IN-bhavesha §10), these are its acceptance tests. Latitude is the engine's day range
 * (`arcs.<P>.latLo` to `latHi`, each in the Latitude format), one value where both ends print alike, never the noon
 * `bodies.<P>.lat`; a node's is `on the ecliptic`. Motion is `undetermined` in the Varies mark, never the noon
 * `speedLon`, with a direction word where the graha has no station that day; a mean node's is its value, which holds
 * all day.
 */
describe('the inspector under an unknown time (S17-A5: §6.9 T-STATE, T-FAIL)', () => {
  type El = ReactElement
  let html: (el: El, display?: typeof DEFAULT_DISPLAY_SETTINGS) => string
  let Inspector: (p: { chart: ChartResult; selection: { kind: 'graha'; code: PointId } | null; period: null; onClear: () => void }) => El
  /** An instant on the birth day's clock as the inspector writes it (PanchangaBlock `birthTimeShown`). */
  let clock: (c: ChartResult, jd: number) => string
  beforeAll(async () => {
    const STATE = '../../../src/renderer/src/state' + '.tsx'
    const WORKSPACE = '../../../src/renderer/src/shell/workspace' + '.tsx'
    const INSPECTOR = '../../../src/renderer/src/components/Inspector' + '.tsx'
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    ;({ Inspector } = (await import(/* @vite-ignore */ INSPECTOR)) as { Inspector: typeof Inspector })
    const PANCHANGA = '../../../src/renderer/src/components/PanchangaBlock' + '.tsx'
    type At = { zone: unknown; day: string; countryCode: string | undefined; time: ChartResult['time'] }
    const pb = (await import(/* @vite-ignore */ PANCHANGA)) as {
      birthDayOf: (c: ChartResult, zone: unknown) => string
      birthTimeShown: (jd: number, at: At, d: typeof DEFAULT_DISPLAY_SETTINGS) => { time: string; plus?: string | null }
    }
    clock = (c, jd) => {
      const zone = displayZone(c.input, c.time, DEFAULT_DISPLAY_SETTINGS)
      const t = pb.birthTimeShown(jd, { zone, day: pb.birthDayOf(c, zone), countryCode: c.input.place.countryCode, time: c.time }, DEFAULT_DISPLAY_SETTINGS)
      return t.plus ? `${t.time} ${t.plus}` : t.time
    }
    html = (el, display = DEFAULT_DISPLAY_SETTINGS) => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: createElement(WorkspaceProvider, { children: el }) }))
  }, 60_000)
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const text = (markup: string): string => markup.replace(/<span class="visually-hidden">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
  /** A focused graha's kv row, its markup and its text. */
  const row = (c: ChartResult, p: PointId, dt: 'Latitude' | 'Motion' | 'Yuddha', display = DEFAULT_DISPLAY_SETTINGS): { markup: string; text: string } => {
    const h = html(createElement(Inspector, { chart: c, selection: { kind: 'graha', code: p }, period: null, onClear: () => undefined }), display)
    const markup = new RegExp(`<dt>${dt}</dt><dd[^>]*>([^]*?)</dd>`).exec(h)?.[1] ?? ''
    return { markup, text: text(markup) }
  }
  const GR: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

  it('T-STATE Latitude: the day range latLo to latHi as printed (a graha whose ends differ), one value where they print alike, a node on the ecliptic; T-FAIL: never the noon latitude', () => {
    const c = charts.unknownTime
    const ut = c.unknownTime!
    const ends = (p: PlanetId): [ReturnType<typeof latitudeShown>, ReturnType<typeof latitudeShown>] => [latitudeShown(ut.arcs[p].latLo!, f), latitudeShown(ut.arcs[p].latHi!, f)]
    const alike = GR.filter((p) => ends(p)[0].text === ends(p)[1].text)
    const differ = GR.filter((p) => ends(p)[0].text !== ends(p)[1].text)
    // the fixture holds both: the Sun's latitude prints alike all day, the Moon's does not
    expect(alike).toContain('Su')
    expect(differ).toContain('Mo')
    for (const p of alike) {
      const r = row(c, p, 'Latitude')
      // one value: printed once, never `X to X`
      expect(r.text, `${p}: one value`).toContain(ends(p)[0].text)
      expect(r.text.split(ends(p)[0].text).length - 1, `${p}: the value printed once`).toBe(1)
      expect(r.text, `${p}: no range of one value`).not.toContain(' to ')
      expect(r.markup, `${p}: no Varies mark on a value that holds`).not.toContain('class="vy"')
    }
    for (const p of differ) {
      const [lo, hi] = ends(p)
      const r = row(c, p, 'Latitude')
      expect(r.text, `${p}: the day's range`).toContain(`${lo.text} to ${hi.text}`)
      expect(r.markup, `${p}: in the Varies mark`).toContain('class="vy"')
      const noon = latitudeShown(c.bodies[p].lat, f).text
      if (noon !== lo.text && noon !== hi.text) expect(r.text, `${p}: T-FAIL, the noon latitude ${noon}`).not.toContain(noon)
    }
    for (const p of ['Ra', 'Ke'] as const) expect(row(c, p, 'Latitude').text).toContain('a node: on the ecliptic')
  })

  it('T-STATE Motion: undetermined in the Varies mark with the day’s direction where there is no station, a mean node’s value as known; T-FAIL: never the noon speed', () => {
    const c = charts.unknownTime
    const ut = c.unknownTime!
    expect(c.settings.core.nodes.type).toBe('mean')
    for (const p of GR) {
      const r = row(c, p, 'Motion')
      expect(r.markup, p).toContain('class="vy"')
      expect(r.text, p).toContain('undetermined')
      expect(r.text, `${p}: T-FAIL, the noon speed`).not.toContain(motionText(c.bodies[p].speedLon, f))
      if (ut.arcs[p].stations.length === 0) expect(r.text, `${p}: its direction all day`).toContain(c.bodies[p].speedLon < 0 ? 'retrograde' : 'direct')
    }
    for (const p of ['Ra', 'Ke'] as const) {
      const r = row(c, p, 'Motion')
      expect(r.text, `${p}: the mean node's motion holds all day`).toContain(motionText(c.bodies[p].speedLon, f))
      expect(r.text).not.toContain('undetermined')
    }
  })

  it('T-STATE Motion on a station day (Chennai 20 Aug 1987, Jupiter stations): the station time on the birth day’s clock and no direction word where `stations` is not empty; a direction word for every graha whose `stations` is', () => {
    const c = juStation
    const ut = c.unknownTime!
    // every sign holds, so the web counts from the Candra lagna; Jupiter alone stations during the day
    expect(c.bhavesha?.reference).toBe('moon')
    expect(GR.filter((p) => ut.arcs[p].stations.length > 0)).toEqual(['Ju'])
    expect(ut.arcs.Ju.stations).toHaveLength(1)
    const ju = row(c, 'Ju', 'Motion')
    expect(ju.markup, 'Ju: in the Varies mark').toContain('class="vy"')
    expect(ju.text).toContain('undetermined')
    expect(ju.text, 'Ju: its station time').toContain(`station at ${clock(c, ut.arcs.Ju.stations[0]!)}`)
    expect(ju.text, 'Ju: T-FAIL, a direction word on a station day').not.toMatch(/\b(direct|retrograde)\b/)
    expect(ju.text, 'Ju: T-FAIL, the noon speed').not.toContain(motionText(c.bodies.Ju.speedLon, f))
    for (const p of GR.filter((x) => x !== 'Ju')) {
      const r = row(c, p, 'Motion')
      expect(r.text, `${p}: its direction all day`).toContain(c.bodies[p].speedLon < 0 ? 'retrograde' : 'direct')
      expect(r.text, `${p}: no station`).not.toContain('station at')
    }
  })
  /**
   * The request to U3 (IN-bhavesha §10, `components/Inspector.tsx`, the graha hero's Yuddha row), landed in wave 5: the
   * row says the separation `undetermined` under an unknown time. R-K: a war's separation moves over the birth day as
   * the two grahas' longitudes do, and the engine's `dignity.yuddha.<P>` key says only whether the war, its winner and
   * its rule hold. On OV-D-02's chart (Chennai 23 Aug 1987, time unknown) Mars loses to Venus all day, neither key
   * listed, while their separation runs from 0°58′ at the day's start to 0°22′ at its end; the row printed the working
   * moment's `0°40′ apart` as known.
   */
  it('U3 request, the Yuddha row: under an unknown time the hero states no separation of one moment, in any angle format or numeral system (Chennai 23 Aug 1987, Mars and Venus); with the time known it keeps its own', () => {
    const c = charts.unknownTime
    const arcs = c.unknownTime!.arcs
    const y = c.dignity.yuddha.find((x) => x.a === 'Ma' || x.b === 'Ma')!
    expect([y.winner, ['Ma', 'Ve'].every((p) => y.a === p || y.b === p)]).toEqual(['Ve', true])
    expect(['dignity.yuddha.Ma', 'dignity.yuddha.Ve'].filter((k) => factVaries(c, k))).toEqual([])
    expect(Math.abs(arcs.Ma.startLon - arcs.Ve.startLon - (arcs.Ma.endLon - arcs.Ve.endLon))).toBeGreaterThan(0.6)
    const deva = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals: 'devanagari' as const } }
    for (const display of [DEFAULT_DISPLAY_SETTINGS, deva]) {
      const fd = angleFmt(display)
      const noon = [angleText(y.separationDeg, fd), angleText(y.separationDeg, fd, { unit: 'dm' })]
      for (const p of ['Ma', 'Ve'] as const) {
        const r = row(c, p, 'Yuddha', display)
        expect(r.text, `${p} ${display.format.numerals}: the outcome stays`).toMatch(p === 'Ma' ? /lost to/ : /won against/)
        for (const x of noon) expect(r.text, `${p} ${display.format.numerals}: T-FAIL, the noon separation ${x}`).not.toContain(x)
      }
    }
    // the time known: the moment's separation is the birth's
    const ref = charts.reference
    const ry = ref.dignity.yuddha.find((x) => x.a === 'Ma' || x.b === 'Ma')!
    expect(row(ref, 'Ma', 'Yuddha').text).toContain(`${angleText(ry.separationDeg, f, { unit: 'dm' })} apart`)
  })
})

/**
 * The Grahas table under an unknown time (IN-bhavesha §9.1; PlanetTable is this package's host file): a graha's day
 * range whose two ends print alike reads as its one value, as the kit's `lonShown` writes it (IK's request), and where
 * they differ its drawn form is hidden from a screen reader, which hears the kit's `lonSpoken`; the State tags' titles
 * name the tradition's term in the label script (SCOPE C65, S16's request), as the Sūryāntara dial's day tags do.
 */
describe('the Grahas table under an unknown time (IN-bhavesha §9.1)', () => {
  type El = ReactElement
  let html: (el: El) => string
  let PlanetTable: (p: { chart: ChartResult; sort: { key: string; dir: 1 | -1 }; onSort: () => void }) => El
  let StateTags: (p: { chart: ChartResult; p: PointId; tags: readonly StateTag[]; script?: 'en' | 'hi'; angles?: AngleFmt; varies?: (k: StateTag['key']) => boolean }) => El
  beforeAll(async () => {
    const STATE = '../../../src/renderer/src/state' + '.tsx'
    const WORKSPACE = '../../../src/renderer/src/shell/workspace' + '.tsx'
    const TABLE = '../../../src/renderer/src/components/PlanetTable' + '.tsx'
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    ;({ PlanetTable, StateTags } = (await import(/* @vite-ignore */ TABLE)) as { PlanetTable: typeof PlanetTable; StateTags: typeof StateTags })
    html = (el) => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(WorkspaceProvider, { children: el }) }))
  }, 60_000)
  const f = angleFmt(DEFAULT_DISPLAY_SETTINGS)
  const mode = labelModeOf(DEFAULT_DISPLAY_SETTINGS)
  /** A graha's row in the table, server-rendered. */
  const rowOf = (c: ChartResult, p: PlanetId): string =>
    html(createElement(PlanetTable, { chart: c, sort: { key: 'canonical', dir: 1 }, onSort: () => undefined }))
      .split('<tr')
      .find((x) => x.includes(`data-graha="${p}"`))!
  /** A graha's Longitude cell in the table: the `.lon` span's inner markup (its spans balanced). */
  const lonCell = (c: ChartResult, p: PlanetId): string => {
    const tr = rowOf(c, p)
    const at = tr.indexOf('<span class="lon"')
    const re = /<span\b|<\/span>/g
    re.lastIndex = at
    let depth = 0
    for (let m = re.exec(tr); m; m = re.exec(tr)) {
      depth += m[0] === '</span>' ? -1 : 1
      if (depth === 0) return tr.slice(tr.indexOf('>', at) + 1, m.index)
    }
    return ''
  }

  /** Chennai 28 May 1981, the time unknown: Jupiter stations during the day, its two ends printing alike. */
  const station81 = (): ChartResult => computeChart({ ...fixtures.unknownTime!.input, name: 'Chennai 1981, time unknown', dateTime: { year: 1981, month: 5, day: 28, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))

  it('a station day’s range whose ends print alike reads as its one value (Jupiter, Chennai 28 May 1981); where the ends differ the drawn form is hidden and `lonSpoken` said (Jupiter, Chennai 16 Mar 1980)', () => {
    const c = station81()
    const ju = c.unknownTime!.arcs.Ju
    expect(ju.stations).toHaveLength(1)
    const a = arcShown(ju, f, 'en')
    expect(a).toMatchObject({ kind: 'range', lo: 'Vi 6°51′', hi: 'Vi 6°51′' })
    expect(lonCell(c, 'Ju')).toBe('Vi 6°51′')
    // the 1980 Jupiter: retrograde all day, its path's ends and arrow hidden from a screen reader, its words said
    const c80 = moonChanges
    expect(c80.unknownTime!.arcs.Ju.stations).toEqual([])
    const cell = lonCell(c80, 'Ju')
    const said = lonSpoken(c80, 'Ju', f, mode)
    expect(said).toBe(`from ${signName(4, mode)} 9 degrees 12 minutes to ${signName(4, mode)} 9 degrees 5 minutes over the birth day`)
    expect(cell).toMatch(/^<span aria-hidden="true">Le 9°12′<span class="rng-arw"> <svg[^]*<\/svg><span class="visually-hidden">to<\/span> <\/span>Le 9°05′<\/span><span class="visually-hidden sr-text">/)
    expect(cell.replace(/<[^>]*>/g, '').endsWith(said)).toBe(true)
    // the one value has no spoken twin and nothing hidden: it is read as it is printed
    expect(lonCell(c, 'Ju')).not.toMatch(/sr-text|aria-hidden/)
  })

  /**
   * The request to U3 (IN-bhavesha §10, `components/planetFacts.ts` `arcText`), landed in wave 5. It stands apart from
   * the test above, which holds the cell's own figure.
   */
  it('U3 request, planetFacts arcText: a station day’s range whose ends print alike states its one value in the title too (`all day`, as a path’s), never a range from a value to itself (Jupiter, Chennai 28 May 1981)', () => {
    const c = station81()
    expect(arcShown(c.unknownTime!.arcs.Ju, f, 'en')).toMatchObject({ kind: 'range', lo: 'Vi 6°51′', hi: 'Vi 6°51′' })
    expect(rowOf(c, 'Ju')).toMatch(/<span class="lon" title="Sidereal longitude over the birth day Vi 6°51′ all day, station at \d\d:\d\d/)
  })

  it('the State tags’ titles name asta and vakrī in the label script (Combust (अस्त), Retrograde (वक्री) under Devanagari labels), as the Sūryāntara dial’s day tags', () => {
    const c = charts.reference
    const titles = (p: PointId, script: 'en' | 'hi'): string[] => [...html(createElement(StateTags, { chart: c, p, tags: stateTags(c, p, DEFAULT_DISPLAY_SETTINGS), script })).matchAll(/class="tag[^"]*" data-tag="[A-Za-z]+" title="([^"]*)"/g)].map((m) => m[1]!)
    expect(stateTags(c, 'Me', DEFAULT_DISPLAY_SETTINGS).map((t) => t.key)).toEqual(['C'])
    expect(stateTags(c, 'Ju', DEFAULT_DISPLAY_SETTINGS).map((t) => t.key)).toEqual(['R'])
    expect(titles('Me', 'en')[0]).toMatch(/^Combust \(asta\): .* from the Sun, orb \d+°$/)
    expect(titles('Me', 'hi')[0]).toMatch(/^Combust \(अस्त\): .* from the Sun, orb \d+°$/)
    expect(titles('Ju', 'en')).toEqual(['Retrograde (vakrī)'])
    expect(titles('Ju', 'hi')).toEqual(['Retrograde (वक्री)'])
    expect([flagName('C', 'hi'), flagName('R', 'hi')]).toEqual(['Combust (अस्त)', 'Retrograde (वक्री)'])
    // Yd names the other graha in the label script too (it was IAST in both: `Graha yuddha with Śukra` beside अस्त)
    expect(stateTags(c, 'Ma', DEFAULT_DISPLAY_SETTINGS).map((t) => t.key)).toEqual(['C', 'Yd'])
    expect(titles('Ma', 'en')[1]).toMatch(/^Graha yuddha with Śukra, \S+ apart: lost$/)
    expect(titles('Ma', 'hi')[1]).toMatch(/^Graha yuddha with शुक्र, \S+ apart: lost$/)
  })

  /**
   * R-K, U3 §3.1 "One distance from the Sun" (IN-bhavesha §9.1): the distance from the Sun and a war's separation are
   * continuous over the day, outside the `dignity.combustion.<P>` and `dignity.yuddha.<P>` keys, so the tag's own mark
   * never covers them. On the unknown-time fixture (Chennai 23 Aug 1987) Ma is combust and at war with Ve all day, both
   * keys certain, while its distance from the Sun runs 0°50′ to 0°30′ and its separation from Ve 0°58′ to 0°22′ (the
   * engine's arcs): the titles said the noon figures, `0°40′13″ from the Sun` and `0°40′09″ apart`.
   */
  it('R-K: under an unknown time the C and Yd titles state no figure of one moment (Chennai 23 Aug 1987, Ma, Me and Ve); with the time known they keep theirs; an orb the engine lists as varying is said so', () => {
    const titles = (c: ChartResult, p: PointId, script: 'en' | 'hi'): Record<string, string> =>
      Object.fromEntries(
        [...html(createElement(StateTags, { chart: c, p, tags: stateTags(c, p, DEFAULT_DISPLAY_SETTINGS), script, angles: f, varies: (k) => stateTagVaries(c, p, k) })).matchAll(/data-tag="(\w+)" title="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]),
      )
    const ut = charts.unknownTime
    const arcs = ut.unknownTime!.arcs
    // the day moves both figures by far more than a printed minute, and neither key is listed
    expect(Math.abs(arcs.Ma.startLon - arcs.Su.startLon - (arcs.Ma.endLon - arcs.Su.endLon))).toBeGreaterThan(0.3)
    expect(Math.abs(arcs.Ma.startLon - arcs.Ve.startLon - (arcs.Ma.endLon - arcs.Ve.endLon))).toBeGreaterThan(0.6)
    expect(['Ma', 'Me', 'Ve'].flatMap((p) => [`dignity.combustion.${p}`, `dignity.yuddha.${p}`, orbVaryKey(p as PlanetId)]).filter((k) => factVaries(ut, k))).toEqual([])
    const noon = (p: PlanetId): string[] => {
      const y = ut.dignity.yuddha.find((x) => x.a === p || x.b === p)
      const ds = [ut.dignity.combustion[p].distanceDeg, ...(y ? [y.separationDeg] : [])]
      return ds.flatMap((d) => [angleText(d, f), angleText(d, f, { unit: 'dm' })])
    }
    expect(titles(ut, 'Ma', 'en')).toEqual({ C: 'Combust (asta), orb 17°', Yd: 'Graha yuddha with Śukra: lost' })
    expect(titles(ut, 'Ma', 'hi')).toEqual({ C: 'Combust (अस्त), orb 17°', Yd: 'Graha yuddha with शुक्र: lost' })
    expect(titles(ut, 'Ve', 'en')).toEqual({ C: 'Combust (asta), orb 10°', Yd: 'Graha yuddha with Maṅgala: won' })
    expect(titles(ut, 'Me', 'en')).toEqual({ C: 'Combust (asta), orb 14°' })
    for (const p of ['Ma', 'Me', 'Ve'] as const)
      for (const script of ['en', 'hi'] as const) for (const t of Object.values(titles(ut, p, script))) for (const x of noon(p)) expect(t, `${p} ${script}`).not.toContain(x)
    // the time known: the moment's figures are the birth's
    const ref = charts.reference
    const ry = ref.dignity.yuddha.find((x) => x.a === 'Ma' || x.b === 'Ma')!
    expect(titles(ref, 'Ma', 'en')).toEqual({
      C: `Combust (asta): ${angleText(ref.dignity.combustion.Ma.distanceDeg, f)} from the Sun, orb 17°`,
      Yd: `Graha yuddha with Śukra, ${angleText(ry.separationDeg, f)} apart: lost`,
    })
    // an orb that turns at a station: Chennai 25 Apr 2024, time unknown, Mercury's orbs 25° direct and 22° retrograde
    // (the defaults leave a station outside them): Mercury stations that day, combust all day (C certain), its orb
    // listed as varying, so the orb is followed by the Varies words, as the Inspector marks it
    const wide = computeChart(
      { ...fixtures.unknownTime!.input, name: 'Chennai 2024, time unknown', dateTime: { year: 2024, month: 4, day: 25, hour: 12, minute: 0, second: 0 } },
      mergeCalcSettings({ core: { combustion: { orbs: { Me: { direct: 25, retrograde: 22 } } } } }),
    )
    expect(wide.unknownTime!.arcs.Me.stations).toHaveLength(1)
    expect([stateTagVaries(wide, 'Me', 'C'), factVaries(wide, orbVaryKey('Me'))]).toEqual([false, true])
    expect(titles(wide, 'Me', 'en').C).toBe('Combust (asta), orb 22°, varies with birth time')
  })
})

/**
 * The card as React renders it (server markup, before the drawing's first measure): the spoken list in the
 * accessibility tree (IK.md §11: never `aria-hidden`; the drawing points at it by `aria-details`, which the e2e reads
 * from the mounted drawing), its sign words in the label mode as the other cards write them (Sandhi, the Orrery, the
 * River: `signName(s, mode)`), and the banner state's frame (review 2: never `from Lagna`, which the banner says does
 * not hold).
 */
describe('the card, server-rendered: the spoken list, the sign words, the banner’s frame', () => {
  type El = ReactElement
  let html: (el: El, display?: typeof DEFAULT_DISPLAY_SETTINGS) => string
  let BhaveshaWeb: (p: { chart: ChartResult; tabId: string | null; picker: ReactElement | null }) => El
  beforeAll(async () => {
    const STATE = '../../../src/renderer/src/state' + '.tsx'
    const WORKSPACE = '../../../src/renderer/src/shell/workspace' + '.tsx'
    const WEB = '../../../src/renderer/src/instruments/bhavesha/BhaveshaWeb' + '.tsx'
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const { WorkspaceProvider } = (await import(/* @vite-ignore */ WORKSPACE)) as { WorkspaceProvider: (p: { children: El }) => El }
    ;({ BhaveshaWeb } = (await import(/* @vite-ignore */ WEB)) as { BhaveshaWeb: typeof BhaveshaWeb })
    html = (el, display = DEFAULT_DISPLAY_SETTINGS) => renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display }, children: createElement(WorkspaceProvider, { children: el }) }))
  }, 60_000)
  const card = (c: ChartResult, display?: typeof DEFAULT_DISPLAY_SETTINGS): string => html(createElement(BhaveshaWeb, { chart: c, tabId: 't1', picker: null }), display)
  const text = (markup: string): string => markup.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
  /** The spoken list's opening tag and its lines' text. */
  const spoken = (h: string): { tag: string; lines: string[] } => {
    const m = /(<ul id="bw-t1-spoken"[^>]*>)([^]*?)<\/ul>/.exec(h)
    return { tag: m?.[1] ?? '', lines: [...(m?.[2] ?? '').matchAll(/<li>([^]*?)<\/li>/g)].map((x) => text(x[1]!)) }
  }

  it('IK §11: the spoken list stays in the accessibility tree (no aria-hidden), a line per bhāva', () => {
    const s = spoken(card(charts.reference))
    expect(s.tag).toBe('<ul id="bw-t1-spoken" class="visually-hidden inst-spoken">')
    expect(s.lines).toHaveLength(14)
    expect(s.lines[1]).toBe('House 1, lord Moon in house 1, its own house; Karka, occupied by Moon.')
  })

  it('the spoken list names the sign in the label mode (English labels: Cancer; Devanagari: कर्क), as the other cards do', () => {
    const d = DEFAULT_DISPLAY_SETTINGS
    const en = { ...d, nakshatra: { ...d.nakshatra, nameStyle: 'simple' as const } }
    const hi = { ...d, labels: { ...d.labels, script: 'hi' as const } }
    expect(spoken(card(charts.reference, en)).lines[1]).toBe('House 1, lord Moon in house 1, its own house; Cancer, occupied by Moon.')
    expect(spoken(card(charts.reference, hi)).lines[1]).toBe('House 1, lord Moon in house 1, its own house; कर्क, occupied by Moon.')
  })

  it('the banner state (a sign changes in the day, no table) names its frame `Lagna undetermined`: the caption under the name and the name’s title, never `from Lagna`', () => {
    const h = card(moonChanges)
    // `undetermined` in the shared Varies mark (SCOPE W16), as every surface marks an undetermined Lagna
    expect(h).toContain(`<p class="bw-cap">Lagna <span class="vy" title="${LAGNA_VARIES_TITLE}">undetermined</span></p>`)
    expect(/class="vn bw-vn" title="([^"]*)"/.exec(h)?.[1]).toBe('Bhāveśa भावेश · Lagna undetermined')
    expect(h).not.toMatch(/from Lagna/)
    // the web's states keep r2 for the readout: no caption there
    expect(card(charts.reference)).not.toContain('bw-cap')
  })
})

/**
 * SCOPE C21, C64, C66 (IN-bhavesha §4): what the drawing leaves out for want of room is listed in words: the layout's
 * list, the card's note (the kit's rungs down to `+N`, which never gives way) and the spoken list's last line. The charts
 * are random ones the S17 sweep found (the fixtures' places; none of the fixtures leaves anything out): Chennai 13 Nov
 * 1989 22:40, whose 12th tag on the short thread 7 → 6 has no place at either size, and Chennai 3 May 1963 01:39, whose
 * key loses its thread's line and the frame at 270 counted anticlockwise.
 */
describe('Bhāveśa Web: the note of what the drawing left out (SCOPE C21, C64, C66)', () => {
  const chennaiAt = (year: number, month: number, day: number, hour: number, minute: number): BwModel => {
    const st = bwState(computeChart({ ...fixtures.reference!.input, name: `Chennai ${year}`, dateTime: { year, month, day, hour, minute, second: 0 } }, mergeCalcSettings({})))
    if (st.kind !== 'web') throw new Error(`Chennai ${year}: no web`)
    return st.m
  }
  let tagChart: BwModel
  let keyChart: BwModel
  beforeAll(() => {
    tagChart = chennaiAt(1989, 11, 13, 22, 40)
    keyChart = chennaiAt(1963, 5, 3, 1, 39)
  })
  const mx: RoMeasure = { text: (t, size, weight) => measure(t, size, weight), gap: measure('0 0', 11, 400) - measure('00', 11, 400) }

  it('the layout lists each count tag, key line and the frame it leaves out, in words, as many as it counts', () => {
    for (const s of SIZES)
      for (const dir of DIRS) {
        const sc = layoutWeb({ m: tagChart, w: words, dir }, box(s), measure)
        expect(sc.counts.tagsDropped, `${s} ${dir}`).toBe(1)
        expect(layoutOf(sc)!.left, `${s} ${dir}`).toEqual(['the 12th tag of house 7 (its lord in 6)'])
        // the tag it names is the engine's: house 7's lord sits 12th from it, in 6
        expect(tagChart.rows[6]).toMatchObject({ h: 7, lordHouse: 6, countFromHouse: 12 })
      }
    // at 270 counted anticlockwise the key keeps its tags' rows (in their short form), and neither its thread's line nor
    // the frame has a corner: the frame's short form stood 15 px over the thread's line, read as its heading, and has no
    // room KEY_ROW_GAP from the key's lines (IN-bhavesha §3, wave 4 review 1); at 250 the key keeps its thread's line
    const sc = layoutWeb({ m: keyChart, w: words, dir: 'anticlockwise' }, box(270), measure)
    expect([sc.counts.keyShort, sc.counts.frameDropped]).toEqual([1, 1])
    expect(sc.text.filter((t) => t.cls === 'bw-key bw-key-fr')).toEqual([])
    expect(layoutOf(sc)!.left).toEqual(['the key’s thread line (to where its lord sits)', 'the frame (from Lagna · whole sign)'])
    const narrow = layoutWeb({ m: keyChart, w: words, dir: 'anticlockwise' }, box(250), measure)
    expect([narrow.counts.keyShort, narrow.counts.frameDropped]).toEqual([1, 1])
    expect(layoutOf(narrow)!.left).toEqual(['the key’s tag line (lord sits 6th / 12th from its bhāva)', 'the frame (from Lagna · whole sign)'])
  })

  it('C66, C91: a class chip with no place is listed, with no convention, and only then', () => {
    const st = bwState(computeChart({ ...fixtures.secondChart!.input, name: 'Delhi 1999', dateTime: { year: 1999, month: 12, day: 22, hour: 11, minute: 0, second: 0 } }, mergeCalcSettings({})))
    const m = (st as { kind: 'web'; m: BwModel }).m
    expect(leftClass(m.exchanges[0]!, words)).toBe('Dainya, the class word of the exchange of 3 and 12')
    for (const s of [324, 270, 216]) {
      const sc = layoutWeb({ m, w: words, dir: 'anticlockwise' }, box(s), measure)
      expect(layoutOf(sc)!.left.filter((l) => l === leftClass(m.exchanges[0]!, words)), `${s}`).toHaveLength(sc.counts.chipsDropped ?? 0)
    }
  })

  it('C86: no +N after a figure: wherever the note falls to `+N`, the readout before it ends in a word, at rest, in each follow and with each focus line (every fixture and Delhi chart at 324, 270 and 218, notes of 1 to 3 items)', () => {
    const delhi = (year: number, month: number, day: number, hour: number): BwModel => (bwState(computeChart({ ...fixtures.secondChart!.input, name: `Delhi ${year}`, dateTime: { year, month, day, hour, minute: 0, second: 0 } }, mergeCalcSettings({}))) as { kind: 'web'; m: BwModel }).m
    const cases: [string, BwModel, BwWords][] = [
      ...STATES.map((k): [string, BwModel, BwWords] => [k, model(k), wordsOf(k)]),
      ['Delhi 1950', delhi(1950, 1, 1, 0), words],
      ['Delhi 1964', delhi(1964, 11, 7, 10), words],
      ['Delhi 1999', delhi(1999, 12, 22, 11), words],
      ['Chennai 1989', tagChart, words],
    ]
    const notes = [['the 12th tag of house 7 (its lord in 6)'], ['the 12th tag of house 7 (its lord in 6)', 'the key’s thread line (to where its lord sits)'], ['a', 'b', 'c']]
    const used = (ps: readonly RoPiece[]): number => piecesWidth(ps, String, mx)
    const seen = { plus: 0, words: 0, figure: 0 }
    /** One readout beside its note: where the note is `+N`, the pieces drawn before it end in a word. */
    const hold = (at: string, ps: readonly RoPiece[] | null, w: number, left: readonly string[], room: number): void => {
      const note = notePlaced(left, room, w, String, mx)!
      const figure = ps !== null && ps.length > 0 && endsInFigure(ps)
      if (figure) seen.figure++
      if (note.text.startsWith('+')) {
        seen.plus++
        expect(figure, `${at}: ${ps ? piecesText(ps, String) : ''} · ${note.text}`).toBe(false)
      } else seen.words++
    }
    for (const [name, m, w] of cases)
      for (const room of [324, 270, 218])
        for (const left of notes) {
          // at rest
          const parts = readoutParts(m)
          const rest = (k: number): readonly RoPiece[] => readoutPieces(parts, k, String)
          const r = readoutRung(rest, restRoom(m, left, room, String, mx), String, mx)
          hold(`${name} ${room} rest`, r < 0 ? null : rest(r), r < 0 ? 0 : used(rest(r)), left, room)
          for (let h = 1; h <= 12; h++) {
            // each follow, at its end and on its way there
            const path = followPath(m, h)
            for (let hops = 1; hops < path.length; hops++) {
              const f = followReadout(m, h, hops)
              const fp = (k: number): readonly RoPiece[] => followPieces(f, k, String)
              const fr = readoutRung(fp, followRoom(f, left, room, String, mx), String, mx)
              hold(`${name} ${room} follow ${h}+${hops}`, fr < 0 ? null : fp(fr), fr < 0 ? 0 : used(fp(fr)), left, room)
            }
            // each focus line in the readout's place
            const lines = focusLines(m, h, w)
            const k = focusRung(lines, focusRoom(lines, left, room, String, mx), mx)
            const text = k < 0 ? '' : lines[k]!
            hold(`${name} ${room} focus ${h}`, k < 0 ? null : [{ k: 'w', t: text }], k < 0 ? 0 : roWord(text, mx), left, room)
          }
        }
    // both kinds met: `+N` beside a readout that ends in a word, and `N not drawn` beside one that ends in a figure
    expect(seen.plus).toBeGreaterThan(0)
    expect(seen.words).toBeGreaterThan(0)
    expect(seen.figure).toBeGreaterThan(0)
  })

  it('the spoken list (and so Copy as text) ends with the words; the note takes the kit’s rungs, `+N` last and never dropped (C64)', () => {
    const left = ['the 12th tag of house 7 (its lord in 6)']
    const lines = spokenLines(tagChart, words, null, left)
    expect(lines).toHaveLength(15)
    expect(lines[14]).toBe('Not drawn for want of room: the 12th tag of house 7 (its lord in 6).')
    expect(spokenLines(tagChart, words)).toHaveLength(14)
    expect(noteRungs(left, String)).toEqual(['Not drawn for want of room: the 12th tag of house 7 (its lord in 6)', '1 not drawn for want of room', '1 not drawn', '+1'])
    // the figures in the display's numerals (`+१`), as every figure the card writes
    const deva = (n: number | string): string => citedNumerals(String(n), 'devanagari')
    expect(noteRungs(left, deva).at(-1)).toBe('+१')
    const w = (t: string): number => roWord(t, mx)
    // the room r2 keeps: the separator and `+1`
    expect(noteReserve(left, String, mx)).toBeCloseTo(sepWidth(mx) + w('+1'), 9)
    expect(noteReserve([], String, mx)).toBe(0)
    // beside a readout 100 px wide: the words where they fit, each shorter rung as the room narrows, then `+1` with no room at all
    const words0 = noteRungs(left, String)[0]!
    expect(notePlaced(left, 100 + sepWidth(mx) + w(words0), 100, String, mx)).toEqual({ rung: 0, text: words0, title: words0 })
    expect(notePlaced(left, 100 + sepWidth(mx) + w('1 not drawn'), 100, String, mx)?.text).toBe('1 not drawn')
    expect(notePlaced(left, 100, 100, String, mx)).toEqual({ rung: 3, text: '+1', title: words0 })
    // with no readout drawn there is no separator before it
    expect(notePlaced(left, w(words0), 0, String, mx)?.rung).toBe(0)
    expect(notePlaced([], 500, 0, String, mx)).toBeNull()
  })

  it('S17 review #10: at rest the readout gives way to a rung that states as much where that lets the note say `N not drawn`, so no bare `+1` stands after a count it reads as added to (Chennai 1989 at 324 and 270); where only a rung that says less would make the room, `+N` stays', () => {
    const parts = readoutParts(tagChart)
    const at = (room: number): number => readoutRung((k) => readoutPieces(parts, k, String), room, String, mx)
    const used = (r: number): number => piecesWidth(readoutPieces(parts, r, String), String, mx)
    const got: string[] = []
    for (const s of SIZES) {
      const room = box(s).w
      const left = layoutOf(layoutWeb({ m: tagChart, w: words, dir: 'anticlockwise' }, box(s), measure))!.left
      expect(left, `${s}`).toEqual(['the 12th tag of house 7 (its lord in 6)'])
      const plus = at(room - noteReserve(left, String, mx))
      const r = at(restRoom(tagChart, left, room, String, mx))
      // the room less `+1` alone would leave the note `+1` after `all 12 … lead there`
      expect(notePlaced(left, room, used(plus), String, mx)?.text, `${s}: the +N room`).toBe('+1')
      // the rung drawn names the same terminals and says the same of them (only words such as `Ends:` and `bhāvas` go)
      expect(readoutPieces(parts, r, String).filter((p) => p.k === 'n'), `${s}`).toEqual(readoutPieces(parts, plus, String).filter((p) => p.k === 'n'))
      got.push(`${s}: ${readoutText(parts, r)} · ${notePlaced(left, room, used(r), String, mx)?.text}`)
    }
    expect(got).toEqual(['324: 4 → 6 → 12 → 4 · all 12 lead there · 1 not drawn', '270: all 12 → 4 → 6 → 12 → 4 · 1 not drawn'])
    // nothing left out: the whole room
    expect(restRoom(tagChart, [], 326, String, mx)).toBe(326)
  })
})
