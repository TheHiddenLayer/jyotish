/**
 * display §9.5 nakṣatra wheel angle mapping vectors; ring label spreading and roving focus (plan-redesign §3.5, U5
 * acceptance 3: no overlapping labels at 400 px).
 */
import { describe, expect, it } from 'vitest'
import { sizeClass } from '../../src/renderer/src/model/chartScene'
import { MK_LEAD_SUP, baselineRise, testMeasure } from '../../src/renderer/src/model/layout'
import { NAKSHATRA_NAMES } from '../../src/shared/constants/labels'
import { audit, cases, stellia, T_MIN_PX, type Case } from './wheelSkies'
import {
  DEVA_HEADLINE,
  DEVA_MARK_CLEAR,
  FOREIGN_TICK_CLEAR_PX,
  LABEL_BOX_GAP_PX,
  LABEL_HALF_H,
  LABEL_LINE_GAP_PX,
  LAGNA_CLEAR_PX,
  LEADER_CAP_PX,
  LEADER_LAGNA_CLEAR_PX,
  LEADER_MIN_DEG,
  MAX_SHIFT_DEG,
  NAK_SHORT_IAST,
  NATAL_RING,
  ROW_GAP_PX,
  SEPARATOR_RADII,
  SIGN_BOX_CLEAR_PX,
  SIGN_CLEAR_PX,
  STROKE_CLEAR,
  TICK_LEN,
  TICK_MERGE_DEG,
  TICK_MIN_GAP_PX,
  TICK_STROKE_PX,
  TRANSIT_RING,
  TRANSIT_SHIFT_CAP_DEG,
  WHEEL_C,
  WHEEL_R,
  RING_PX,
  WHEEL_SUP_RISE,
  breakSegment,
  devaMarkRise,
  edgeCentreRadius,
  labelBox,
  lagnaIntervals,
  nakRingLabel,
  natalRing,
  placeNatalRing,
  placeRing,
  pointerTo,
  LADDER,
  ladderOf,
  LAGNA_CROSS_DEG,
  RAIL_DEG,
  lagnaFault,
  ringStrokes,
  ringFaults,
  railOf,
  RAIL_GAP_PX,
  rovingIndex,
  signLabelLon,
  signCentreMarginPx,
  signMarginPx,
  spreadRingLabels,
  strokePieces,
  tickGroups,
  transitRing,
  wheelMarker,
  wheelPoint,
  type Box,
  type LabelGeom,
  type Leader,
  type PlacedLabel,
  type Pointer,
  type RingGeom,
  type WheelDirection,
  type WheelOrientation,
} from '../../src/renderer/src/model/wheel'


/**
 * The wheel's retrograde marker in the grammar of the D1 beside it (`wheelMarker`; U5 cohesion #7, q1 #7): the chart's
 * size, at the 10 px floor at least (SCOPE I4; U5 cohesion f3, the requirement updated from "the chart's 9 px at DPR
 * 2": DESIGN §2.2's floor supersedes the chart's 9 px markers); a superscript after the chart's 1 px lead, its foot
 * WHEEL_SUP_RISE over the abbreviation's baseline, where the D1 is M or larger (the Transit view at 1440 and 1280); a
 * suffix with no lead raised to the cap line (1 px at least) where it is S. Each grammar's box top over the label's
 * centre, and the width it adds to a label (lead, R at 10 px 600 in the bundled Inter, 6.53, and the chart's 0.6
 * tracking).
 */
const SUP = wheelMarker(400, 2)
const SUFFIX = wheelMarker(300, 2)
/** R 600 in the bundled Inter (canvas and SVG measure, U5 cohesion f3): 6.53 px at the 10 px floor, 5.87 at 9 px. */
const R10 = 6.53
const R9 = 5.87
/** What the floor adds to a retrograde label measured with the 9 px R (the U5 q1 probe's widths below). */
const R_GROW = R10 - R9
const GRAMMARS = [
  { name: 'superscript (the D1 at M)', m: SUP, rW: SUP.lead + R10 + 0.6 },
  { name: 'suffix (the D1 at S)', m: SUFFIX, rW: SUFFIX.lead + R10 + 0.6 },
] as const

describe('the retrograde marker follows the D1 beside the wheel (U5 cohesion #7, q1 #7)', () => {
  it('the chart\'s size, never under the 10 px floor (SCOPE I4), at every size class and DPR', () => {
    for (const dpr of [1, 1.5, 2, 3])
      for (const edge of [202, 300, 400, 500, 700]) {
        const px = wheelMarker(edge, dpr).px
        expect(px, `${edge} px, DPR ${dpr}`).toBe(Math.max(10, sizeClass(edge, dpr).mk))
        expect(px, `${edge} px, DPR ${dpr}`).toBeGreaterThanOrEqual(10)
      }
    expect(wheelMarker(400, 1).px).toBe(10)
    expect(SUP.px).toBe(10)
  })
  it('a superscript where the D1 is M or larger, with the chart\'s lead; a raised suffix where it is S or XS', () => {
    for (const edge of [324, 400, 443, 600, 700]) expect(wheelMarker(edge, 2), `${edge}`).toMatchObject({ sup: sizeClass(edge, 2).superscript, lead: MK_LEAD_SUP, rise: WHEEL_SUP_RISE })
    expect(sizeClass(400, 2).superscript).toBe(true)
    for (const edge of [202, 300, 323]) expect(wheelMarker(edge, 2), `${edge}`).toMatchObject({ sup: false, lead: 0, rise: baselineRise(10, 10) })
    // The superscript's R: its foot WHEEL_SUP_RISE, 1.7 px, over the abbreviation's baseline, its cap top as far over
    // the abbreviation's cap line (a 10 px R over a 10 px name; 1.27 px for the 9 px R on 2 px), its box 7.75 px over
    // the label's centre (7.45). The suffix, as tall as its name at the floor, stands baselineRise's least rise, 1 px,
    // over its baseline (its caps 1 px over the name's; 0.27 px with the 9 px R), its box 7.05 px over the centre (6.45).
    const capOver = (m: typeof SUP): number => m.rise + 0.727 * m.px - 0.727 * 10
    expect(WHEEL_SUP_RISE).toBe(1.7)
    expect(capOver(SUP)).toBeCloseTo(1.7, 9)
    expect(capOver(SUFFIX)).toBeCloseTo(1, 9)
    expect(SUP.top).toBeCloseTo(7.75, 9)
    expect(SUFFIX.top).toBeCloseTo(7.05, 9)
  })
  // U2 request (the शव defect, issue U2-w2c-1): set by the Latin rule a Devanagari व stood 1.7 px over its 10 px name
  // (WHEEL_SUP_RISE), or 1 px as a suffix (baselineRise), so its headline stood under 2 px over the name's and the two
  // letters read as one word. The charts keep 2 px; the wheel follows its script: a superscript in every class (as
  // `superscriptMarks`), its headline DEVA_MARK_CLEAR (2 px) over the name's, its size and lead the Latin ones.
  it('a Devanagari mark is a superscript in every class, its headline at least 2 px over its name’s', () => {
    // Noto Sans Devanagari's headline over the baseline, per em (chartScene `fallbackInk`)
    expect(DEVA_HEADLINE).toBe(0.632)
    expect(DEVA_MARK_CLEAR).toBe(2)
    const headOver = (m: typeof SUP): number => m.rise + DEVA_HEADLINE * m.px - DEVA_HEADLINE * RING_PX
    for (const dpr of [1, 1.5, 2, 3])
      for (const edge of [150, 202, 216, 300, 323, 324, 400, 443, 444, 600, 700]) {
        const m = wheelMarker(edge, dpr, true)
        const tag = `${edge} px, DPR ${dpr}`
        expect(m.sup, tag).toBe(true)
        expect(sizeClass(edge, dpr, true).superscript, tag).toBe(true)
        expect(m.lead, tag).toBe(MK_LEAD_SUP)
        expect(m.px, tag).toBe(wheelMarker(edge, dpr).px)
        expect(headOver(m), tag).toBeGreaterThanOrEqual(DEVA_MARK_CLEAR - 1e-9)
        expect(m.rise, tag).toBeGreaterThanOrEqual(WHEEL_SUP_RISE)
        expect(m.top, tag).toBeCloseTo(Math.max(LABEL_HALF_H, m.rise + m.px * (LABEL_HALF_H / RING_PX)), 9)
      }
    // the 10 px mark beside a 10 px name: a 2 px rise, exactly the clearance (the Latin R keeps its 1.7 px and its suffix)
    expect(wheelMarker(400, 2, true)).toMatchObject({ px: 10, sup: true, lead: MK_LEAD_SUP, rise: 2 })
    expect(wheelMarker(300, 2, true)).toMatchObject({ px: 10, sup: true, lead: MK_LEAD_SUP, rise: 2 })
    expect(wheelMarker(400, 2, true).top).toBeCloseTo(8.05, 9)
    expect(devaMarkRise(10)).toBe(2)
    expect(devaMarkRise(12)).toBeCloseTo(Math.max(WHEEL_SUP_RISE, 2 - 0.632 * 2), 9)
    expect(wheelMarker(400, 2)).toMatchObject({ rise: WHEEL_SUP_RISE, sup: true })
    expect(wheelMarker(300, 2)).toMatchObject({ rise: baselineRise(10, 10), sup: false })
  })
})
describe('wheel points (display §9.5, r = 190)', () => {
  const cases: [string, 'aries-top' | 'lagna-left', 'anticlockwise' | 'clockwise', number, number, number, number][] = [
    ['aries-top acw 0', 'aries-top', 'anticlockwise', 0, 0, 200, 10],
    ['aries-top acw 90', 'aries-top', 'anticlockwise', 90, 0, 10, 200],
    ['aries-top acw 180', 'aries-top', 'anticlockwise', 180, 0, 200, 390],
    ['aries-top acw 270', 'aries-top', 'anticlockwise', 270, 0, 390, 200],
    ['aries-top acw 45', 'aries-top', 'anticlockwise', 45, 0, 65.65, 65.65],
    ['aries-top cw 90', 'aries-top', 'clockwise', 90, 0, 390, 200],
    ['lagna-left acw asc', 'lagna-left', 'anticlockwise', 76.338091, 76.338091, 10, 200],
    ['lagna-left acw asc+90', 'lagna-left', 'anticlockwise', 166.338091, 76.338091, 200, 390],
  ]
  it.each(cases)('%s', (_n, o, d, lon, asc, x, y) => {
    const [px, py] = wheelPoint(lon, 190, o, d, asc)
    expect(px).toBeCloseTo(x, 2)
    expect(py).toBeCloseTo(y, 2)
  })
})

const circDist = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

describe('ring label spreading', () => {
  it('keeps every pair ≥ minSep apart, round the circle', () => {
    const out = spreadRingLabels([
      { item: 'a', lon: 10 },
      { item: 'b', lon: 12 },
      { item: 'c', lon: 14 },
      { item: 'd', lon: 40 },
      { item: 'e', lon: 355 },
      { item: 'f', lon: 358 },
    ])
    for (const x of out) for (const y of out) if (x !== y) expect(circDist(x.shownLon, y.shownLon)).toBeGreaterThanOrEqual(9 - 1e-9)
  })
  it('spreads a run across 0° Aries symmetrically (the circle is cut at its widest gap)', () => {
    const out = spreadRingLabels([
      { item: 'a', lon: 359 },
      { item: 'b', lon: 1 },
    ])
    const a = out.find((l) => l.item === 'a')
    const b = out.find((l) => l.item === 'b')
    expect(a?.shownLon).toBeCloseTo(355.5, 9)
    expect(b?.shownLon).toBeCloseTo(4.5, 9)
  })
  it('leaves isolated labels at their true angle without a leader', () => {
    const out = spreadRingLabels([
      { item: 'a', lon: 100 },
      { item: 'b', lon: 200 },
    ])
    expect(out.every((l) => l.shownLon === l.lon && !l.leader)).toBe(true)
  })
  it('draws a leader only beyond 4° of displacement', () => {
    const out = spreadRingLabels(
      [
        { item: 'a', lon: 50 },
        { item: 'b', lon: 51 },
        { item: 'c', lon: 52 },
      ],
      12,
    )
    for (const l of out) expect(l.leader).toBe(circDist(l.shownLon, l.lon) > LEADER_MIN_DEG)
    expect(out.find((l) => l.item === 'b')?.leader).toBe(false)
    expect(out.find((l) => l.item === 'a')?.leader).toBe(true)
  })
  it('shrinks the spacing to 360/n when the ring cannot hold n · minSep', () => {
    const items = Array.from({ length: 12 }, (_, k) => ({ item: k, lon: k }))
    const out = spreadRingLabels(items, 40)
    for (const x of out) for (const y of out) if (x !== y) expect(circDist(x.shownLon, y.shownLon)).toBeGreaterThanOrEqual(30 - 1e-9)
  })
  it('bounded (cut at an obstacle): labels stay inside the bounds, keep their order and never spread across the cut', () => {
    const cut = 100
    const out = spreadRingLabels(
      [98, 99, 101, 102, 103, 250].map((lon, k) => ({ item: k, lon })),
      10,
      { cut, lo: 5, hi: 355 },
    )
    const u = (x: number): number => (((x - cut) % 360) + 360) % 360
    for (const l of out) {
      expect(u(l.shownLon)).toBeGreaterThanOrEqual(5 - 1e-9)
      expect(u(l.shownLon)).toBeLessThanOrEqual(355 + 1e-9)
    }
    // 98 and 99 (before the cut) stay before it, 101–103 after it; order along the ring is the true order.
    const byItem = (k: number): number => u(out.find((l) => l.item === k)!.shownLon)
    expect(byItem(0)).toBeGreaterThan(300)
    expect(byItem(1)).toBeGreaterThan(byItem(0))
    expect(byItem(2)).toBeLessThan(60)
    expect(byItem(3) - byItem(2)).toBeGreaterThanOrEqual(10 - 1e-9)
    expect(byItem(4) - byItem(3)).toBeGreaterThanOrEqual(10 - 1e-9)
    // A run pushed off the bound grows inward from it.
    expect(byItem(2)).toBeCloseTo(5, 9)
    expect(byItem(1)).toBeCloseTo(355, 9)
  })
})

describe('roving focus (one tab stop)', () => {
  it('arrows wrap, Home and End jump, other keys do nothing', () => {
    expect(rovingIndex('ArrowRight', 9, 10)).toBe(0)
    expect(rovingIndex('ArrowLeft', 0, 10)).toBe(9)
    expect(rovingIndex('ArrowDown', 3, 10)).toBe(4)
    expect(rovingIndex('Home', 5, 10)).toBe(0)
    expect(rovingIndex('End', 5, 10)).toBe(9)
    expect(rovingIndex('Enter', 5, 10)).toBeNull()
    expect(rovingIndex('ArrowRight', 0, 0)).toBeNull()
  })
})

describe('breakSegment (no stroke crosses text)', () => {
  it('cuts the parts inside boxes and keeps the rest', () => {
    const pieces = breakSegment([0, 0], [100, 0], [
      { x0: 10, y0: -5, x1: 20, y1: 5 },
      { x0: 15, y0: -5, x1: 30, y1: 5 },
      { x0: 50, y0: 10, x1: 60, y1: 20 },
    ])
    expect(pieces).toEqual([
      [0, 0.1],
      [0.3, 1],
    ])
  })
  it('a vertical segment through a box', () => {
    expect(breakSegment([5, 0], [5, 10], [{ x0: 0, y0: 4, x1: 10, y1: 6 }])).toEqual([
      [0, 0.4],
      [0.6, 1],
    ])
  })
})

describe('nakṣatra ring labels follow the label mode (display §2.3; U5 fix 1)', () => {
  it('IAST: 27 distinct NFC short forms, each a run of the name’s own letters, with its diacritics', () => {
    expect(NAK_SHORT_IAST).toHaveLength(27)
    expect(new Set(NAK_SHORT_IAST).size).toBe(27)
    for (const t of NAK_SHORT_IAST) {
      expect(t.normalize('NFC')).toBe(t)
      expect([...t].length).toBeLessThanOrEqual(4)
    }
    // The diacritics are the IAST ones (Aśv, Kṛt, Mṛg, Ārd, Puṣ, Āśl, Svā, Viś, Mūl, PĀṣā, UĀṣā, Śra, Śat): never ASCII.
    expect(NAK_SHORT_IAST.filter((t) => /[^\x20-\x7e]/.test(t)).length).toBeGreaterThanOrEqual(10)
    // Each initial is the name's initial (Pūrva/Uttara: P/U then the second member's).
    NAK_SHORT_IAST.forEach((t, i) => expect(t[0]).toBe(NAKSHATRA_NAMES[i]!.iast[0]))
  })
  it('one rule for the whole table (U5 QA #14): the first three letters; Pūrva / Uttara as P / U and the next three', () => {
    const lower = (x: string): string => x.normalize('NFC').toLowerCase()
    NAK_SHORT_IAST.forEach((t, i) => {
      const name = NAKSHATRA_NAMES[i]!.iast
      const m = /^(Pūrv|Uttar)a?(.+)$/.exec(name)
      if (m) expect(t, name).toBe(`${name[0]}${m[2]!.charAt(0).toUpperCase()}${[...m[2]!].slice(1, 3).join('')}`)
      else expect(lower(t), name).toBe(lower([...name].slice(0, 3).join('')))
    })
  })
  // Updated requirement (cohesion: model/names writes every Sanskrit proper name in IAST in English mode too, one
  // transliteration in the app): the English ring reads the IAST shorts, never an ASCII `Ashw` beside the Overview's
  // `Aśvinī`. The ASCII table (`NAK_SHORT_EN`) is gone.
  it('English reads the IAST shorts, as every nakṣatra name in English mode (model/names `sanskritMode`)', () => {
    for (let i = 0; i < 27; i++) expect(nakRingLabel(i, 'en'), String(i)).toBe(NAK_SHORT_IAST[i])
  })
  it('each mode reads from its own table; an index outside the 27 reads "?"', () => {
    expect([0, 4, 19].map((i) => nakRingLabel(i, 'iast'))).toEqual(['Aśv', 'Mṛg', 'PĀṣā'])
    expect([0, 4, 19].map((i) => nakRingLabel(i, 'en'))).toEqual(['Aśv', 'Mṛg', 'PĀṣā'])
    expect([0, 4, 19].map((i) => nakRingLabel(i, 'hi'))).toEqual(['अश्वि', 'मृग', 'पू.षा'])
    expect(nakRingLabel(27, 'iast')).toBe('?')
  })
  it('every Latin label fits its sector’s chord at r = 150 with 1 px each side (10 px, 0.6 em per glyph)', () => {
    const chord = 2 * WHEEL_R.nakLabel * Math.sin(((360 / 27 / 2) * Math.PI) / 180)
    for (const mode of ['iast', 'en'] as const)
      for (let i = 0; i < 27; i++) expect(testMeasure(nakRingLabel(i, mode), 10), `${mode} ${i}`).toBeLessThanOrEqual(chord - 2)
  })
})

describe('graha rings: placement, the Lagna obstacle, ticks and pointers (U5 QA #11, #12; QA2 #12, #13; w2r #2–#4)', () => {
  type Pt = readonly [number, number]
  /** The length of the segment inside the box (0 when it misses). */
  const inside = (p: Pt, q: Pt, b: Box): number => {
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    let t0 = 0
    let t1 = 1
    for (const [pp, qq] of [
      [-dx, p[0] - b.x0],
      [dx, b.x1 - p[0]],
      [-dy, p[1] - b.y0],
      [dy, b.y1 - p[1]],
    ] as const) {
      if (pp === 0) {
        if (qq < 0) return 0
      } else if (pp < 0) t0 = Math.max(t0, qq / pp)
      else t1 = Math.min(t1, qq / pp)
    }
    return t1 > t0 ? (t1 - t0) * Math.hypot(dx, dy) : 0
  }
  const cross = (a: Pt, b: Pt, c: Pt, d: Pt): boolean => {
    const o = (p: Pt, q: Pt, r: Pt): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9
  }
  const distPtSeg = (p: Pt, a: Pt, b: Pt): number => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
  }
  const segDist = (p: Pt, q: Pt, a: Pt, b: Pt): number => (cross(p, q, a, b) ? 0 : Math.min(distPtSeg(p, a, b), distPtSeg(q, a, b), distPtSeg(a, p, q), distPtSeg(b, p, q)))
  /** The paper between a box and the segment a → b (0 when they meet). */
  const boxSegDist = (bx: Box, a: Pt, b: Pt): number => {
    if (inside(a, b, bx) > 0) return 0
    const cs: Pt[] = [
      [bx.x0, bx.y0],
      [bx.x1, bx.y0],
      [bx.x1, bx.y1],
      [bx.x0, bx.y1],
    ]
    const toBox = (p: Pt): number => Math.hypot(Math.max(bx.x0 - p[0], 0, p[0] - bx.x1), Math.max(bx.y0 - p[1], 0, p[1] - bx.y1))
    return Math.min(...cs.map((c) => distPtSeg(c, a, b)), toBox(a), toBox(b))
  }
  const circ = (a: number, b: number): number => {
    const x = (((b - a) % 360) + 360) % 360
    return Math.min(x, 360 - x)
  }
  /** The sine of the angle between two directions (0: one line). */
  const sinBetween = (u: Pt, v: Pt): number => Math.abs(u[0] * v[1] - u[1] * v[0]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]) || 1)
  const signOf = (lon: number): number => Math.floor((((lon % 360) + 360) % 360) / 30)

  /** A ring as the wheel lays it out (10 px labels; a retrograde one carries its raised `R`). */
  const ring = (lons: Record<string, number>, g: RingGeom, retro: readonly string[], o: WheelOrientation, d: WheelDirection, asc: number, prefix = '') =>
    placeRing(
      Object.entries(lons).map(([k, lon]) => ({
        item: k,
        lon,
        w: testMeasure(`${prefix}${k}${retro.includes(k) ? 'R' : ''}`, 10),
        // The app's items carry their width without the prefix (`RingItem.bare`, the crowded sign's last rung).
        ...(prefix ? { bare: testMeasure(`${k}${retro.includes(k) ? 'R' : ''}`, 10) } : {}),
        top: retro.includes(k) ? Math.max(LABEL_HALF_H, 3.9 + 7 * 0.605) : LABEL_HALF_H,
      })),
      g,
      o,
      d,
      asc,
      asc,
    )

  /**
   * Whether a w × (top + LABEL_HALF_H) label has any place alone in its sign on the ring (an independent scan, every
   * 0.25° and 0.5 px of depth): box SIGN_BOX_CLEAR_PX inside the sign, inside the band, LAGNA_CLEAR_PX off the Lagna
   * line and on its graha's side of it, and on a ring with caps within them (U5 q3 #2: the caps are rules, so a place
   * past them is no place). What `over: 'none'` claims is false.
   */
  const roomAlone = (l: PlacedLabel<string>, g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number): boolean => {
    const geom = l.row ?? l
    const s0 = signOf(l.lon) * 30
    const l0 = wheelPoint(asc, WHEEL_R.lagnaInner, o, d, asc)
    const l1 = wheelPoint(asc, WHEEL_R.nakInner, o, d, asc)
    const ut = (((l.lon - asc) % 360) + 360) % 360
    // Every 0.25°, and the caps' own rays (a label at its sign's last degree stands at its cap).
    const lams = Array.from({ length: 121 }, (_, k) => s0 + k * 0.25)
    if (g.cap) lams.push(...[l.lon - g.cap.shift, l.lon + g.cap.shift].filter((x) => x >= s0 && x <= s0 + 30))
    for (const lam of lams) {
      const uc = (((lam - asc) % 360) + 360) % 360
      if (ut > 1e-9 && Math.abs(uc - ut) >= 180) continue
      const th = (Math.atan2(wheelPoint(lam, 1, o, d, asc)[1] - WHEEL_C, wheelPoint(lam, 1, o, d, asc)[0] - WHEEL_C) * 180) / Math.PI
      const u: Pt = [Math.cos((th * Math.PI) / 180), Math.sin((th * Math.PI) / 180)]
      for (let far = g.edge; far >= g.floor; far -= 0.5) {
        const r = edgeCentreRadius(geom.w, geom.top, far, [u[0], u[1]])
        const at = { x: WHEEL_C + r * u[0], y: WHEEL_C + r * u[1], w: geom.w, top: geom.top, lon: l.lon }
        const b = labelBox(at, 0)
        const near = Math.hypot(Math.max(b.x0 - WHEEL_C, 0, WHEEL_C - b.x1), Math.max(b.y0 - WHEEL_C, 0, WHEEL_C - b.y1))
        if (near < g.floor) break
        if (signMarginPx(at, o, d, asc) < SIGN_BOX_CLEAR_PX) continue
        if (g.cap) {
          const ptr = pointerTo(wheelPoint(l.lon, g.tick[1], o, d, asc), at, g.tick[1] - g.tick[0])
          if (circ(l.lon, lam) > g.cap.shift || !ptr || Math.hypot(ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1]) > g.cap.lead) continue
        }
        if (boxSegDist(b, l0, l1) >= LAGNA_CLEAR_PX) return true
      }
    }
    return false
  }

  // Three skies: a crowded test sky (stellia both sides of the Lagna, a Sa conjunct it), the review's chart (Chennai
  // 1980, transits at 2026-12-08 16:04 IST, read from the e2e run's gocara table: the Leo stellium, the Aquarius group,
  // transits in Scorpio, tKe and tJu 2.9° apart on one tick), and a Lagna in Gemini near Ārdrā's label (the review's
  // strike-through case). The review sky first carried mistranscribed transits (U5 cf1: corrected to the engine's).
  const skies = [
    {
      name: 'crowded, lagna-left',
      o: 'lagna-left' as const,
      d: 'anticlockwise' as const,
      asc: 76.3,
      natal: { As: 76.3, Su: 330, Mo: 331.5, Ma: 333, Me: 334.2, Ve: 336, Sa: 77, Ju: 100, Ra: 359.5, Ke: 179.5 },
      natalRetro: ['Ju', 'Me'],
      transit: { Su: 231, Mo: 232, Ma: 233, Me: 234, Ju: 235, Ve: 236, Sa: 237, Ra: 0.5, Ke: 180.5 },
    },
    {
      name: 'review chart, aries-top',
      o: 'aries-top' as const,
      d: 'anticlockwise' as const,
      asc: 338.6414,
      // The engine's natal longitudes (U5 w2r: this sky first carried approximations, Sa at Le 13°24′ for Le 29°60′ and Ra
      // apart from Ma; Ra and Ma stand 1.07° apart and share a tick).
      natal: { As: 338.6414, Su: 331.0353, Mo: 306.4688, Me: 314.888, Ke: 304.3965, Ve: 15.63, Ra: 124.3965, Ma: 125.4672, Ju: 129.2847, Sa: 149.9946 },
      natalRetro: ['Me', 'Ma', 'Ju', 'Sa'],
      transit: { Su: 232.1, Mo: 225.55, Ma: 130.2833, Me: 218.9167, Ju: 122.75, Ve: 188.5333, Sa: 343.7, Ra: 299.85, Ke: 119.85 },
      transitRetro: ['Sa'],
    },
    {
      name: 'lagna in Gemini, aries-top',
      o: 'aries-top' as const,
      d: 'anticlockwise' as const,
      asc: 75,
      natal: { As: 75, Su: 74, Mo: 77, Ma: 70, Me: 80, Ve: 90, Sa: 200, Ju: 300, Ra: 10, Ke: 190 },
      natalRetro: ['Sa'],
      transit: { Su: 74.5, Mo: 76, Ma: 160, Me: 79, Ju: 250, Ve: 60, Sa: 330, Ra: 5, Ke: 185 },
    },
  ]

  for (const sky of skies) {
    const { o, d, asc } = sky
    const natal = ring(sky.natal, NATAL_RING, sky.natalRetro, o, d, asc)
    const transit = ring(sky.transit, TRANSIT_RING, ('transitRetro' in sky ? sky.transitRetro : undefined) ?? [], o, d, asc, 't')
    const all = [...natal, ...transit]
    const sN = ringStrokes(natal, NATAL_RING, o, d, asc, asc, (l) => l.item === 'As')
    const sT = ringStrokes(transit, TRANSIT_RING, o, d, asc, asc)
    const rings = [
      { name: 'natal', labels: natal, s: sN, g: NATAL_RING },
      { name: 'transit', labels: transit, s: sT, g: TRANSIT_RING },
    ] as const
    const box = (l: LabelGeom, pad = 0): Box => labelBox(l, pad)
    // What stands on a ring: a label, or the row a shared tick's labels form (`placeRing`), with its first label's name.
    const unitsOf = (ls: readonly PlacedLabel<string>[]): { item: string; g: LabelGeom; shownLon: number; members: PlacedLabel<string>[] }[] => {
      const out = new Map<LabelGeom, { item: string; g: LabelGeom; shownLon: number; members: PlacedLabel<string>[] }>()
      for (const l of ls) {
        const key = l.row ?? l
        const u = out.get(key) ?? { item: l.item, g: key, shownLon: l.shownLon, members: [] }
        u.members.push(l)
        out.set(key, u)
      }
      return [...out.values()]
    }
    // Boxes that share any area (U5 q3 #1, the requirement updated: one tick's lines of labels touch by design, so a
    // shared edge, to rounding, is no overlap).
    const overlap = (a: Box, b: Box): boolean => a.x0 < b.x1 - 1e-9 && b.x0 < a.x1 - 1e-9 && a.y0 < b.y1 - 1e-9 && b.y0 < a.y1 - 1e-9
    const corners = (b: Box): Pt[] => [
      [b.x0, b.y0],
      [b.x1, b.y0],
      [b.x1, b.y1],
      [b.x0, b.y1],
    ]
    const l0 = wheelPoint(asc, WHEEL_R.lagnaInner, o, d, asc)
    const l1 = wheelPoint(asc, WHEEL_R.nakInner, o, d, asc)

    describe(sky.name, () => {
      it('no two labels overlap, within a ring or across the rings; every label stays inside the 400 px box', () => {
        for (const a of all) {
          for (const b of all) if (a !== b) expect(overlap(box(a), box(b)), `${a.item} × ${b.item}`).toBe(false)
          expect(box(a).x0).toBeGreaterThanOrEqual(0)
          expect(box(a).x1).toBeLessThanOrEqual(400)
        }
      })
      // U5 q3 #1 (the requirement updated: labels kept 4 px of paper at any angle, and one tick's labels stood 3 px apart
      // one above another): a label's box runs the font's whole line, its ink about 2.4 px inside at the top and the
      // bottom, so 1 px of paper one above another (LABEL_LINE_GAP_PX) leaves as much between the inks as 4 px side by
      // side; one tick's labels stand in lines of one or two (three or more along their own ray), ROW_GAP_PX apart in a
      // line, each line on the last.
      it(`labels keep ${LABEL_BOX_GAP_PX} px of paper side by side or ${LABEL_LINE_GAP_PX} px one above another; one tick's labels stand in lines, ${ROW_GAP_PX} px apart in a line, the lines touching`, () => {
        for (const g of rings) {
          const us = unitsOf(g.labels)
          // Label by label (U5 converge-2: a sign's group stands as its sector allows, its bounding box no label's).
          for (const a of us)
            for (const b of us) {
              if (a === b) continue
              for (const ma of a.members)
                for (const mb of b.members) {
                  const [p, q] = [box(ma), box(mb)]
                  const gx = Math.max(p.x0, q.x0) - Math.min(p.x1, q.x1)
                  const gy = Math.max(p.y0, q.y0) - Math.min(p.y1, q.y1)
                  expect(gx >= LABEL_BOX_GAP_PX - 0.05 || gy >= LABEL_LINE_GAP_PX - 0.05, `${g.name} ${ma.item}–${mb.item}: ${gx.toFixed(2)} across, ${gy.toFixed(2)} down`).toBe(true)
                }
            }
          for (const u of us) {
            if (u.members.length < 2) continue
            // A sign's group (its pointer reaches one member): its labels as one shape's are, ROW_GAP_PX apart across or
            // their lines touching, never overlapping; it stands as its sector allows, not in lines.
            if (u.members.some((m) => m.pointed)) {
              for (const a of u.members)
                for (const b of u.members) {
                  if (a === b) continue
                  const [p, q] = [box(a), box(b)]
                  const gx = Math.max(p.x0, q.x0) - Math.min(p.x1, q.x1)
                  const gy = Math.max(p.y0, q.y0) - Math.min(p.y1, q.y1)
                  expect(gx >= ROW_GAP_PX - 1e-6 || gy >= -1e-6, `${g.name} group ${a.item}–${b.item}: ${gx.toFixed(2)} across, ${gy.toFixed(2)} down`).toBe(true)
                }
              continue
            }
            const ys = [...new Set(u.members.map((m) => m.y))].sort((a, b) => a - b)
            const lines = ys.map((y) => u.members.filter((m) => m.y === y).sort((a, b) => a.x - b.x))
            for (const line of lines)
              for (let k = 0; k + 1 < line.length; k++) {
                const a = line[k]!
                const b = line[k + 1]!
                expect(b.x - b.w / 2 - (a.x + a.w / 2), `${g.name} line ${a.item} ${b.item}`).toBeCloseTo(ROW_GAP_PX, 6)
              }
            for (let k = 0; k + 1 < lines.length; k++) {
              const top = Math.min(...lines[k + 1]!.map((m) => m.y - Math.max(...lines[k + 1]!.map((x) => x.top))))
              expect(top - (lines[k]![0]!.y + LABEL_HALF_H), `${g.name} lines of ${u.item}`).toBeCloseTo(0, 6)
            }
            if (lines.length > 1) expect(Math.max(...lines.map((l) => l.length)), `${g.name} ${u.item}: lines of one or two`).toBeLessThanOrEqual(2)
            // The row's box holds its members.
            for (const m of u.members) {
              const rb = box(u.g)
              const mb = box(m)
              expect(mb.x0 >= rb.x0 - 1e-6 && mb.x1 <= rb.x1 + 1e-6 && mb.y0 >= rb.y0 - 1e-6 && mb.y1 <= rb.y1 + 1e-6, `${g.name} ${m.item} in its row`).toBe(true)
            }
          }
        }
      })
      it('every label stands inside its ring\'s band: natal between the transit separator (+2) and 4 px inside its ticks; transit inside the separator, 4 px inside its ticks', () => {
        for (const g of rings)
          for (const l of g.labels) {
            const rs = corners(box(l)).map(([x, y]) => Math.hypot(x - WHEEL_C, y - WHEEL_C))
            expect(Math.max(...rs), `${g.name} ${l.item}`).toBeLessThanOrEqual(g.g.edge + 1e-6)
            expect(g.g.edge, g.name).toBe(g.g.tick[0] - 4)
            const b = box(l)
            expect(Math.hypot(Math.max(b.x0 - WHEEL_C, 0, WHEEL_C - b.x1), Math.max(b.y0 - WHEEL_C, 0, WHEEL_C - b.y1)), `${g.name} ${l.item}`).toBeGreaterThanOrEqual(g.g.floor - 1e-6)
          }
        expect(NATAL_RING.floor).toBe(WHEEL_R.transitSep + 2)
        for (const l of transit) for (const [x, y] of corners(box(l))) expect(Math.hypot(x - WHEEL_C, y - WHEEL_C)).toBeLessThan(WHEEL_R.transitSep - 2)
      })
      // The line as drawn runs from r 52 (WHEEL_R.lagnaInner) out (to r 135 here, where the labels end): a transit label
      // wholly inside r 52 never meets it.
      it(`the Lagna line is an obstacle: every label clears it by ${LAGNA_CLEAR_PX} px; the As stands beside it`, () => {
        for (const l of all) expect(boxSegDist(box(l), l0, l1), `${l.item}`).toBeGreaterThanOrEqual(LAGNA_CLEAR_PX - 1e-6)
        const As = natal.find((l) => l.item === 'As')!
        expect(circ(As.shownLon, asc)).toBeLessThan(12)
      })
      it('no label spreads across the Lagna: each stays on its own side of the line', () => {
        for (const l of all) {
          const t = (((l.lon - asc) % 360) + 360) % 360
          const s = (((l.shownLon - asc) % 360) + 360) % 360
          if (t < 1e-6 || t > 360 - 1e-6) continue
          expect(Math.abs(t - s), `${l.item}: ${l.lon} shown ${l.shownLon}`).toBeLessThan(180)
        }
      })
      // U5 cf2 #12 (the requirement updated: "ticks keep 2° and 4 px apart" merged tKe at Cn 29°51′ with tJu at Le 2°45′
      // into one tick in Leo): a tick holds grahas of one sign; ticks of one sign keep 2° and 4 px apart, ticks either
      // side of a sign boundary stand at their own longitudes, however close.
      it('the Lagna draws no tick (its line is its mark); a tick never holds two signs; ticks of one sign keep 2° and 4 px apart and never span the Lagna', () => {
        expect(sN.ticks.some((t) => t.members.some((m) => m.item === 'As'))).toBe(false)
        for (const g of rings) {
          for (const t of g.s.ticks) expect(new Set(t.members.map((m) => signOf(m.lon))).size, `${g.name} tick ${t.lon}`).toBe(1)
          const ts = [...g.s.ticks].sort((a, b) => ((((a.lon - asc) % 360) + 360) % 360) - ((((b.lon - asc) % 360) + 360) % 360))
          for (let k = 0; k + 1 < ts.length; k++) {
            if (signOf(ts[k]!.members[0]!.lon) !== signOf(ts[k + 1]!.members[0]!.lon)) continue
            const gap = (((ts[k + 1]!.lon - ts[k]!.lon) % 360) + 360) % 360
            expect(gap).toBeGreaterThanOrEqual(TICK_MERGE_DEG - 1e-9)
            expect((gap * Math.PI * g.g.tick[0]) / 180 - TICK_STROKE_PX).toBeGreaterThanOrEqual(TICK_MIN_GAP_PX - 1e-9)
          }
          for (const t of g.s.ticks) {
            const us = t.members.map((m) => (((m.lon - asc) % 360) + 360) % 360)
            expect(Math.max(...us) - Math.min(...us), `${g.name} group at ${t.lon}`).toBeLessThan(180)
          }
        }
      })
      // U5 w2r #4 (the requirement updated: a leader from the tick's inner end at an angle to the radial tick bent there,
      // routed leaders ran along the ring in elbows, and a shared tick drew one leader per graha, a Y): each tick has one
      // pointer, one straight line from its exact point on the ring's outer circle, the tick its first 5 px and the
      // leader the rest, radial wherever the radius meets the label.
      it('every tick has one pointer: from its exact point on tick[1], the tick then the leader on one line (no bend, no fork), radial where the radius meets its label', () => {
        for (const g of rings) {
          for (const t of g.s.ticks) {
            const ptr = t.pointer as Pointer
            expect(ptr, `${g.name} tick ${t.lon}`).toBeTruthy()
            // A sign's group (U5 converge-2, `LADDER`): its ticks each at its graha's own longitude, radial and whole; one
            // pointer from the bracket on their inner ends (at `t.lon`, within the span) to the member it reaches.
            if (t.span) {
              expect(Math.hypot(...([0, 1] as const).map((k) => ptr.p[k] - wheelPoint(t.lon, g.g.tick[0], o, d, asc)[k]) as [number, number]), `${g.name} group at ${t.lon}: from its bracket`).toBeLessThan(1e-9)
              expect(circ(t.span[0], t.lon) + circ(t.lon, t.span[1]), `${g.name} group at ${t.lon}: within its span`).toBeCloseTo(circ(t.span[0], t.span[1]), 6)
              expect(t.pieces.length, `${g.name} group at ${t.lon}: a tick per graha's own longitude`).toBeGreaterThanOrEqual(2)
              for (const [a, b] of t.pieces) expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(g.g.tick[1] - g.g.tick[0], 9)
              const to = t.members.filter((m) => m.pointed)
              expect(to, `${g.name} group at ${t.lon}: one member reached`).toHaveLength(1)
              expect(t.members.filter((m) => g.s.leaders.get(m)).length).toBe(1)
              const own = box(to[0]!, STROKE_CLEAR)
              expect(Math.min(Math.abs(ptr.e[0] - own.x0), Math.abs(ptr.e[0] - own.x1), Math.abs(ptr.e[1] - own.y0), Math.abs(ptr.e[1] - own.y1)), `${g.name} group at ${t.lon} ends on its member's clearance`).toBeLessThan(1e-6)
              continue
            }
            const exact = wheelPoint(t.lon, g.g.tick[1], o, d, asc)
            expect(Math.hypot(ptr.p[0] - exact[0], ptr.p[1] - exact[1]), `${g.name} tick ${t.lon} at its exact point`).toBeLessThan(1e-9)
            const [[a, b]] = t.pieces as [[Pt, Pt]]
            expect(t.pieces, `${g.name} tick ${t.lon}`).toHaveLength(1)
            expect(Math.hypot(a[0] - ptr.p[0], a[1] - ptr.p[1])).toBeLessThan(1e-9)
            expect(Math.hypot(b[0] - a[0], b[1] - a[1]), `${g.name} tick ${t.lon} length`).toBeCloseTo(g.g.tick[1] - g.g.tick[0], 9)
            const lds = t.members.map((m) => g.s.leaders.get(m)).filter((x): x is Leader => !!x)
            expect(lds.length, `${g.name} tick ${t.lon}: one leader at most`).toBeLessThanOrEqual(1)
            for (const m of t.members.slice(1)) expect(g.s.leaders.get(m), `${g.name} ${m.item}: the row's leader is its first label's`).toBeNull()
            for (const ld of lds) {
              expect(ld.pts).toHaveLength(2)
              expect(ld.d).toMatch(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/)
              expect(Math.hypot(ld.pts[0]![0] - b[0], ld.pts[0]![1] - b[1]), `${g.name} tick ${t.lon}: the leader starts where the tick ends`).toBeLessThan(1e-9)
              expect(sinBetween([b[0] - a[0], b[1] - a[1]], [ld.pts[1]![0] - ld.pts[0]![0], ld.pts[1]![1] - ld.pts[0]![1]]), `${g.name} tick ${t.lon}: no bend`).toBeLessThan(1e-9)
              expect(ld.kind).toBe(ptr.kind)
            }
            if (ptr.kind === 'radial') expect(sinBetween([ptr.e[0] - ptr.p[0], ptr.e[1] - ptr.p[1]], [ptr.p[0] - WHEEL_C, ptr.p[1] - WHEEL_C]), `${g.name} tick ${t.lon} radial`).toBeLessThan(1e-9)
            // It ends on its label's (or its row's, or the member of a group's shape it reaches) 2 px clearance.
            const own = box(t.members.find((m) => m.pointed) ?? t.members[0]!.row ?? t.members[0]!, STROKE_CLEAR)
            expect(Math.min(Math.abs(ptr.e[0] - own.x0), Math.abs(ptr.e[0] - own.x1), Math.abs(ptr.e[1] - own.y0), Math.abs(ptr.e[1] - own.y1)), `${g.name} tick ${t.lon} ends on its clearance`).toBeLessThan(1e-6)
          }
          // No two pointers start at one point (a fork), and every label but the As is reached by its tick's pointer.
          const starts = g.s.ticks.map((t) => `${t.pointer!.p[0].toFixed(6)} ${t.pointer!.p[1].toFixed(6)}`)
          expect(new Set(starts).size, g.name).toBe(starts.length)
          expect(g.s.ticks.flatMap((t) => t.members).length + (g.name === 'natal' ? 1 : 0), g.name).toBe(g.labels.length)
        }
      })
      it('no tick or pointer enters a label box other than its own end', () => {
        for (const g of rings)
          for (const t of g.s.ticks) {
            const ptr = t.pointer!
            for (const m of all) {
              expect(inside(ptr.p, ptr.t, box(m, STROKE_CLEAR - 1e-6)), `${g.name} tick ${t.lon} × ${m.item}`).toBeLessThan(1e-6)
              const mine = t.members.includes(m as PlacedLabel<string>)
              expect(inside(ptr.p, ptr.e, box(m, (mine ? STROKE_CLEAR : 1) - 1e-6)), `${g.name} pointer of ${t.members.map((x) => x.item).join('+')} × ${m.item}`).toBeLessThan(1e-6)
            }
          }
      })
      it('ringFaults finds nothing: the audit the placement keeps agrees with the checks here', () => {
        for (const g of rings) expect(ringFaults(g.labels, g.s, asc, o, d, asc), g.name).toEqual([])
      })
      it(`pointers of different ticks never cross, touch or share a stretch; a pointer keeps ${FOREIGN_TICK_CLEAR_PX} px from other ticks and ${LEADER_LAGNA_CLEAR_PX} px from the Lagna line`, () => {
        for (const g of rings) {
          for (const a of g.s.ticks)
            for (const b of g.s.ticks) {
              if (a === b) continue
              const pa = a.pointer!
              const pb = b.pointer!
              expect(cross(pa.p, pa.e, pb.p, pb.e), `${g.name} ${a.lon} × ${b.lon}`).toBe(false)
              // 1.5 px apart, or as far as their exact points stand where those are nearer (either side of a boundary)
              expect(segDist(pa.p, pa.e, pb.p, pb.e), `${g.name} ${a.lon} near ${b.lon}`).toBeGreaterThanOrEqual(Math.min(1.5, Math.hypot(pa.p[0] - pb.p[0], pa.p[1] - pb.p[1])) - 1e-6)
              expect(segDist(pa.p, pa.e, pb.p, pb.t), `${g.name} ${a.lon} vs tick ${b.lon}`).toBeGreaterThanOrEqual(Math.min(FOREIGN_TICK_CLEAR_PX, distPtSeg(pa.p, pb.p, pb.t)) - 1e-6)
            }
          for (const t of g.s.ticks) {
            const p = t.pointer!
            expect(segDist(p.p, p.e, l0, l1), `${g.name} ${t.lon} vs the Lagna line`).toBeGreaterThanOrEqual(Math.min(LEADER_LAGNA_CLEAR_PX, distPtSeg(p.p, l0, l1)) - 1e-6)
          }
        }
      })
      // U5 w2r #2, #3: every label's whole box inside its graha's sign with SIGN_BOX_CLEAR_PX of paper, natal and transit
      // alike; a label marked `over` is the geometry's limit, and says which: `none` (checked here by an independent
      // scan: no place alone in its sign, on its side of the Lagna), or `crowded` (a sign holding two or more).
      it(`every label's box ${SIGN_BOX_CLEAR_PX} px inside its sign, except where the sign has no room for it (marked, and checked)`, () => {
        for (const g of rings) {
          // Labels, not units (U5 converge-2: a crowded sign's labels stand as one group).
          const count = (s: number): number => g.labels.filter((x) => signOf(x.lon) === s).length
          for (const l of g.labels) {
            // Each label's own box (U5 q3 #1, the requirement updated: this read a shared tick's whole box, whose paper
            // beside a block's shorter line, or above a label lower than its neighbour's raised R, is no label).
            const m = signMarginPx(l, o, d, asc)
            if (!l.over) {
              expect(m, `${g.name} ${l.item}`).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
              // The scan finds the room such a label stands in (a control on the scan below), where its whole shape
              // stands inside (U5 q3 #1: a label is marked by its own box, so a block can hold one of each).
              if (!g.labels.some((x) => !!l.row && x.row === l.row && x.over)) expect(roomAlone(l, g.g, o, d, asc), `${g.name} ${l.item}: room found`).toBe(true)
              continue
            }
            expect(m, `${g.name} ${l.item} marked ${l.over}`).toBeLessThan(SIGN_BOX_CLEAR_PX)
            if (l.over === 'none') expect(roomAlone(l, g.g, o, d, asc), `${g.name} ${l.item}: no place alone`).toBe(false)
            else expect(count(signOf(l.lon)), `${g.name} ${l.item}: crowded`).toBeGreaterThanOrEqual(2)
          }
        }
      })
    })
  }

  describe('the review chart (U5 w2r #2–#4: boxes 3–9 px over sign lines, bent and forked leaders)', () => {
    // The review's chart (Chennai 1980, transits at 2026-12-08 16:04 IST).
    const sky = skies[1]!
    const { o, d, asc } = sky
    const transit = ring(sky.transit, TRANSIT_RING, ['Sa'], o, d, asc, 't')
    const s = ringStrokes(transit, TRANSIT_RING, o, d, asc, asc)
    const natal = ring(sky.natal, NATAL_RING, sky.natalRetro, o, d, asc)
    const sN = ringStrokes(natal, NATAL_RING, o, d, asc, asc, (l) => l.item === 'As')
    const at = (k: string): PlacedLabel<string> => transit.find((l) => l.item === k)!
    const farR = (b: Box): number => Math.max(...[b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - WHEEL_C, y - WHEEL_C))))
    it(`every transit label within ${MAX_SHIFT_DEG}° of its tick, its centre in its own sign`, () => {
      for (const l of transit) expect(circ(l.lon, l.shownLon), `t${l.item}`).toBeLessThanOrEqual(MAX_SHIFT_DEG + 1e-9)
      expect(transit.filter((l) => signOf(l.shownLon) !== signOf(l.lon)).map((l) => l.item)).toEqual([])
    })
    // The measured limits of this sky, each the geometry's: Scorpio's transit sector (about 31 px across at r 60,
    // slanted at 45°, where a 17 px label needs 21 px plus 2 of paper) holds two of Me, Mo, Su; Pisces after the Lagna
    // is a 21° sliver, 3 px of it the line's, too narrow for the 24 px `tSaR` at the transit ring; natal Leo (screen
    // angles 120°–150°, the diagonal) must hold Ra and Ma on one tick (1.07° apart), Ju and Sa (Le 29°60′, on Virgo's
    // line) in a band 33 px deep, where a box's diagonal extent is (w + h)/√2: 24 px for `JuR`, 35 for the Ra-over-Ma
    // column; natal Su (Pi 1°02′) stands in the 7.6° sliver before the Lagna. Every other label of both rings stands
    // wholly inside its sign; a label over its boundary keeps part of its box in its sign.
    it('only the geometry\'s limits stand over a boundary, and none wholly in another sign', () => {
      expect(transit.filter((l) => l.over).map((l) => `${l.item} ${l.over}`).sort()).toEqual(expect.arrayContaining(['Sa none']))
      for (const l of transit.filter((x) => x.over)) expect(['Su', 'Mo', 'Me', 'Sa'], `t${l.item}`).toContain(l.item)
      for (const l of natal.filter((x) => x.over)) expect(['Su', 'Ra', 'Ma', 'Ju', 'Sa'], l.item).toContain(l.item)
      for (const l of transit) expect(signMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThan(-8)
      for (const l of [...transit, ...natal]) expect(signMarginPx(l, o, d, asc), l.item).toBeGreaterThan(-l.w)
      // U5 q3 #1 (the requirement updated: two of the three stood over, tSu and tMe 5.1 and 4.3 px): with labels one
      // above another 1 px apart (LABEL_LINE_GAP_PX) the three stand in one column, each a little over (the cost is per
      // px² over), the most 4.9 px, every centre inside.
      for (const k of ['Su', 'Mo', 'Me']) {
        expect(signMarginPx(at(k), o, d, asc), `t${k}`).toBeGreaterThan(-5)
        expect(signCentreMarginPx(at(k), o, d, asc), `t${k}`).toBeGreaterThanOrEqual(SIGN_CLEAR_PX)
      }
    })
    // U5 w2r #2 measured the limit: at the app's 600-weight widths (about 1.1 × the test metric) the Ra–Ma tick alone had
    // no place in Leo's band, its row (36 px) or column (20 × 29.5 px) reaching further across Leo's diagonal than the
    // band's 33 px; so Leo's four natal labels could not all keep their centres in Leo, and Ra's stood 8 px inside Cancer
    // (U5 q1 #2). The requirement updated: the band is 38 px deep (separator 91 → 87, ticks 5 → 4 px), and the tick
    // alone stands wholly in Leo.
    it('the shared Ra–Ma tick at Le 4°24′–5°28′ has an in-sign place in the 38 px natal band at the app\'s widths, alone', () => {
      const alone = placeRing(
        [
          { item: 'Ra', lon: 124.3965, w: testMeasure('Ra', 10) * 1.1, top: LABEL_HALF_H },
          { item: 'Ma', lon: 125.4672, w: testMeasure('MaR', 10) * 1.1, top: Math.max(LABEL_HALF_H, 3.9 + 7 * 0.605) },
        ],
        NATAL_RING,
        o,
        d,
        asc,
        asc,
      )
      expect(NATAL_RING.edge - NATAL_RING.floor).toBe(38)
      expect(alone.map((l) => l.over)).toEqual([undefined, undefined])
      expect(alone[0]!.row).toBe(alone[1]!.row)
      expect(roomAlone(alone[0]!, NATAL_RING, o, d, asc)).toBe(true)
      for (const l of alone) expect(signMarginPx({ ...l.row!, lon: l.lon }, o, d, asc), l.item).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
    })
    // U5 cf2 #12 (the requirement updated: this test asked tKe and tJu to share a tick as one row; the row stood at their
    // mean, in Leo, so the wheel read a Ke–Ju conjunction while the D1 put them in different signs).
    it('tKe (Cn 29°51′) and tJu (Le 2°45′) never share a tick: each has its own tick and pointer, and is shown in its own sign', () => {
      expect(s.ticks.filter((t) => t.members.length > 1)).toEqual([])
      const tk = (k: string): (typeof s.ticks)[number] => s.ticks.find((t) => t.members.includes(at(k)))!
      expect(tk('Ke')).not.toBe(tk('Ju'))
      expect(circ(tk('Ke').lon, 119.85)).toBeLessThan(1e-9)
      expect(circ(tk('Ju').lon, 122.75)).toBeLessThan(1e-9)
      expect([signOf(at('Ke').shownLon), signOf(at('Ju').shownLon)]).toEqual([3, 4])
      expect(at('Ke').row).toBeUndefined()
      expect(at('Ju').row).toBeUndefined()
      for (const k of ['Ke', 'Ju']) expect(signMarginPx(at(k), o, d, asc), `t${k}`).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
    })
    it('every pointer is one straight line, radial or straight, on both rings; most are radial', () => {
      for (const st of [s, sN]) for (const t of st.ticks) expect(['radial', 'straight']).toContain(t.pointer!.kind)
      const kinds = [...s.ticks, ...sN.ticks].map((t) => t.pointer!.kind)
      expect(kinds.filter((k) => k === 'radial').length).toBeGreaterThan(kinds.length / 2)
    })
    it('the natal ring: Ke stands within 11° of its tick (it swept ~25°)', () => {
      expect(circ(natal.find((l) => l.item === 'Ke')!.lon, natal.find((l) => l.item === 'Ke')!.shownLon)).toBeLessThan(11)
    })
    // Cohesion review (findings 8, 10): at the e2e run's instant (2026-12-08 19:15 IST) tSu (Sc 22°13′) stood with its
    // centre on the Sc / Sg boundary, so it read as in Sagittarius; U5 w2r #3 (the requirement tightened again: boxes
    // reached 3–9 px over): every centre SIGN_CLEAR_PX inside its sign, every box SIGN_BOX_CLEAR_PX inside unless marked.
    for (const [when, tr] of [
      ['16:04 (the review)', sky.transit],
      ['19:15 (the e2e run)', { Su: 232.22, Mo: 226.9, Ma: 130.32, Me: 219.08, Ju: 122.75, Ve: 188.62, Sa: 343.7, Ra: 299.83, Ke: 119.83 }],
    ] as const)
      it(`${when}: every transit label's centre ${SIGN_CLEAR_PX} px inside its own sign, its box ${SIGN_BOX_CLEAR_PX} px inside unless marked; the lone transits wholly inside`, () => {
        const t = ring(tr, TRANSIT_RING, ['Sa'], o, d, asc, 't')
        for (const l of t) {
          expect(signCentreMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThanOrEqual(SIGN_CLEAR_PX - 1e-6)
          if (!l.over) expect(signMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
        }
        for (const l of t.filter((x) => ['Ra', 'Ke', 'Ve', 'Ma', 'Ju'].includes(x.item))) expect(l.over, `t${l.item}`).toBeUndefined()
        expect(ringFaults(t, ringStrokes(t, TRANSIT_RING, o, d, asc, asc), asc, o, d, asc)).toEqual([])
      })
    it('a lone graha 1° inside a sign: its label turns into the sign until its whole box is SIGN_BOX_CLEAR_PX clear (its centre SIGN_CLEAR_PX)', () => {
      const t = ring({ Su: 240.6, Mo: 236, Ma: 100 }, TRANSIT_RING, [], o, d, asc, 't')
      for (const l of t) {
        expect(signMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
        expect(signCentreMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThanOrEqual(SIGN_CLEAR_PX - 1e-6)
      }
      expect(t.map((l) => signOf(l.shownLon))).toEqual([8, 7, 3])
    })
    it('a sparse ring: every label centred on its own ray at the ring\'s edge, every pointer radial', () => {
      const sparse = ring({ Su: 10, Mo: 100, Ma: 190, Me: 280 }, TRANSIT_RING, [], o, d, asc, 't')
      const st = ringStrokes(sparse, TRANSIT_RING, o, d, asc, asc)
      for (const l of sparse) {
        expect(circ(l.shownLon, l.lon), `t${l.item}`).toBeLessThan(1e-6)
        expect(farR(labelBox(l, 0)), `t${l.item}`).toBeCloseTo(TRANSIT_RING.edge, 6)
      }
      for (const t of st.ticks) expect(t.pointer!.kind).toBe('radial')
    })
  })
  // The farthest corner was taken as the one on the ray's side in y; on a ray within ~0.5° of the horizontal the taller
  // side's corner is the farther, and stood 0.11 px past the edge (U5 w2r, found by this test at 0° and 180°).
  it('edgeCentreRadius puts the farthest corner on the edge at every angle, the horizontal rays too', () => {
    for (let a = 0; a < 360; a += 2.5) {
      const u: Pt = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      const r = edgeCentreRadius(20, 8, 119, [u[0], u[1]])
      const cs: Pt[] = [
        [-10, -8],
        [10, -8],
        [10, LABEL_HALF_H],
        [-10, LABEL_HALF_H],
      ]
      expect(Math.max(...cs.map(([x, y]) => Math.hypot(r * u[0] + x, r * u[1] + y))), `${a}°`).toBeCloseTo(119, 9)
    }
  })
  it('a sign name the Lagna line would pass moves along its own sector until it clears by 3 px; others keep the middle', () => {
    for (const asc of [75, 74.2, 45, 15.4, 165]) {
      for (let s = 0; s < 12; s++) {
        const w = testMeasure('Ge', 10)
        const lon = signLabelLon(s, w, asc, 'aries-top', 'anticlockwise', asc)
        expect(lon, `sign ${s} asc ${asc}`).toBeGreaterThan(s * 30)
        expect(lon).toBeLessThan(s * 30 + 30)
        const [x, y] = wheelPoint(lon, WHEEL_R.signLabel, 'aries-top', 'anticlockwise', asc)
        const v = wheelPoint(asc, 1, 'aries-top', 'anticlockwise', asc)
        const dist = (p: Pt): number => (v[0] - WHEEL_C) * (p[1] - WHEEL_C) - (v[1] - WHEEL_C) * (p[0] - WHEEL_C)
        const front = (x - WHEEL_C) * (v[0] - WHEEL_C) + (y - WHEEL_C) * (v[1] - WHEEL_C) > 0
        const ds = ([[x - w / 2, y - 6], [x + w / 2, y - 6], [x + w / 2, y + 6], [x - w / 2, y + 6]] as Pt[]).map(dist)
        if (front) expect(Math.min(...ds) >= LAGNA_CLEAR_PX - 1e-9 || Math.max(...ds) <= -LAGNA_CLEAR_PX + 1e-9, `sign ${s} asc ${asc}`).toBe(true)
        if (Math.abs(asc - (s * 30 + 15)) > 10) expect(lon).toBe(s * 30 + 15)
      }
    }
  })
  it('the Lagna line skips the nakṣatra band only where it would pass that band\'s name', () => {
    const w = (): number => 20
    // Ārdrā spans 66°40′–80°: its name is centred at 73°20′.
    expect(lagnaIntervals(73.5, w)).toEqual([
      [WHEEL_R.lagnaInner, WHEEL_R.nakInner],
      [WHEEL_R.nakOuter, WHEEL_R.signOuter],
    ])
    expect(lagnaIntervals(67.5, w)).toEqual([[WHEEL_R.lagnaInner, WHEEL_R.signOuter]])
  })
  it('tickGroups with a cut never merges across it', () => {
    const gs = tickGroups(
      [359.5, 0.8, 10, 11].map((lon) => ({ lon })),
      TRANSIT_RING.tick[0],
      0,
    )
    expect(gs.map((g) => g.members.map((m) => m.lon))).toEqual([[0.8], [10, 11], [359.5]])
  })
  it('strokePieces drops specks shorter than 1.5 px', () => {
    expect(strokePieces([0, 0], [10, 0], [{ x0: 1, y0: -1, x1: 20, y1: 1 }])).toEqual([])
    expect(strokePieces([0, 0], [10, 0], [{ x0: 2, y0: -1, x1: 20, y1: 1 }])).toEqual([
      [
        [0, 0],
        [2, 0],
      ],
    ])
  })
  // U5 cf2 #12 (the requirement updated: 359.5° and 0.8° merged into one tick at 0.15°, in Aries, a graha of Pisces with
  // it): the closest pair of one sign merges first; grahas of two signs never share a tick.
  it('tickGroups merges the closest pair of one sign first, until every gap is wide enough; never across a sign boundary', () => {
    const gs = tickGroups(
      [10, 11, 12.5, 20, 359.5, 0.8, 58.5, 59.6, 60.4].map((lon) => ({ lon })),
      TRANSIT_RING.tick[0],
    )
    expect(gs.map((g) => g.members.map((m) => m.lon))).toEqual([[0.8], [10, 11, 12.5], [20], [58.5, 59.6], [60.4], [359.5]])
    expect(gs.find((g) => g.members.length === 2)!.lon).toBeCloseTo(59.05, 9)
  })
  // U5 w2r #4 (the requirement updated: this stellium was the routed case, its run drawn as elbows along the ring): a
  // stellium beside the Lagna now stands in its sign, one straight pointer per tick, a shared tick's grahas one row.
  it('a stellium (Su, Mo, Ve, Me within 15°, Ke at 0.9°) beside the Lagna: every label in its own sign, one straight pointer per tick, no fault', () => {
    const asc = 10.62
    const natal = placeRing(
      Object.entries({ As: asc, Su: 349.8, Mo: 347.7, Ma: 54, Me: 334.9, Ju: 13.1, Ve: 349.3, Sa: 178.9, Ra: 180.9, Ke: 0.9 }).map(([k, lon]) => ({ item: k, lon, w: testMeasure(k, 10), top: LABEL_HALF_H })),
      NATAL_RING,
      'aries-top',
      'anticlockwise',
      asc,
      asc,
    )
    const s = ringStrokes(natal, NATAL_RING, 'aries-top', 'anticlockwise', asc, asc, (l) => l.item === 'As')
    expect(ringFaults(natal, s, asc, 'aries-top', 'anticlockwise', asc)).toEqual([])
    for (const l of natal) {
      expect(l.over, l.item).toBeUndefined()
      expect(signMarginPx(l, 'aries-top', 'anticlockwise', asc), l.item).toBeGreaterThanOrEqual(SIGN_BOX_CLEAR_PX - 1e-6)
    }
    // Mo, Ve and Su share a tick: one row, one pointer.
    const row = natal.find((l) => l.item === 'Mo')!.row
    expect(row).toBeDefined()
    expect(natal.filter((l) => l.row === row).map((l) => l.item).sort()).toEqual(['Mo', 'Su', 'Ve'])
    expect(s.ticks.length).toBe(natal.length - 1 - 2)
  })

  // U5 q1 #2, #6, at the app's own widths: the text boxes the U5 q1 probe read from the app's DOM at 1440 (Inter, 10 px;
  // natal 600, transit 500 with its `t`; a retrograde label with its R), for the e2e samples Chennai 1980 and Delhi 2000
  // and the transits of 2026-12-09 00:11 IST. The R is the D1's size since U5 cohesion #7, 9 px at DPR 2: as a suffix
  // with no lead each retrograde label (Chennai's Ma, Me, Ju, Sa; tSa) is 0.30 px wider than the probe read (0 + 5.87 +
  // 0.6 against 1 + 4.57 + 0.6: R 600 measured in the bundled Inter at 9 and 7 px); as the superscript the D1 at M
  // writes (U5 q1 #7) 1 px wider again, its lead. At the 10 px floor (U5 cohesion f3) each is R_GROW, 0.66 px, wider
  // again. Its top is its grammar's (`wheelMarker`). Both grammars hold.
  for (const gm of GRAMMARS)
  describe(`the e2e samples at the app's widths (U5 q1 #2, #6), the R as a ${gm.name}`, () => {
    const SUFFIX_NATAL_W: Record<string, number> = { As: 12.7, Su: 12.63, Mo: 15.31, Ma: 21.44, Me: 21.61, Ju: 18.39, Ve: 12.62, Sa: 18.72, Ra: 12.22, Ke: 12.55 }
    const NATAL_W: Record<string, number> = { ...SUFFIX_NATAL_W, ...Object.fromEntries(['Ma', 'Me', 'Ju', 'Sa'].map((k) => [k, SUFFIX_NATAL_W[k]! + R_GROW + gm.m.lead])) }
    const TRANSIT_W: Record<string, number> = { Su: 15.88, Mo: 18.59, Ma: 18.22, Me: 18.41, Ju: 15.18, Ve: 15.74, Sa: 22.02 + R_GROW + gm.m.lead, Ra: 15.52, Ke: 15.77 }
    const RETRO_TOP = gm.m.top
    // The engine's longitudes (the review chart's natal ring; the probe's Gocara table for the transits).
    const chennai = { As: 338.6414, Su: 331.0353, Mo: 306.4688, Me: 314.888, Ke: 304.3965, Ve: 15.63, Ra: 124.3965, Ma: 125.4672, Ju: 129.2847, Sa: 149.9946 }
    const transits = { Su: 232.4333, Mo: 229.6167, Ma: 130.3833, Me: 219.4333, Ju: 122.75, Ve: 188.7833, Sa: 343.6833, Ra: 299.8333, Ke: 119.8333 }
    const lay = (lons: Record<string, number>, widths: Record<string, number>, retro: readonly string[], g: RingGeom, o: WheelOrientation, d: WheelDirection, asc: number): PlacedLabel<string>[] =>
      placeRing(
        Object.entries(lons).map(([k, lon]) => ({ item: k, lon, w: widths[k]!, top: retro.includes(k) ? RETRO_TOP : LABEL_HALF_H })),
        g,
        o,
        d,
        asc,
        asc,
      )
    const radii = (b: Box): number[] => [b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - WHEEL_C, y - WHEEL_C)))
    // Nearest point of a box to the centre (0 when it holds the centre; boxes here never do).
    const nearR = (b: Box): number => Math.hypot(Math.max(b.x0 - WHEEL_C, 0, WHEEL_C - b.x1), Math.max(b.y0 - WHEEL_C, 0, WHEEL_C - b.y1))
    const farR = (b: Box): number => Math.max(...radii(b))
    for (const d of ['anticlockwise', 'clockwise'] as const)
      it(`Chennai 1980, Aries at the top, ${d}: every natal label's centre ${SIGN_CLEAR_PX} px inside its own sign (Ra stood 8 px inside Cancer), no fault`, () => {
        const asc = chennai.As
        const natal = lay(chennai, NATAL_W, ['Me', 'Ma', 'Ju', 'Sa'], NATAL_RING, 'aries-top', d, asc)
        for (const l of natal) {
          expect(signOf(l.shownLon), l.item).toBe(signOf(l.lon))
          expect(signCentreMarginPx(l, 'aries-top', d, asc), l.item).toBeGreaterThanOrEqual(SIGN_CLEAR_PX - 1e-6)
        }
        expect(ringFaults(natal, ringStrokes(natal, NATAL_RING, 'aries-top', d, asc, asc, (l) => l.item === 'As'), asc, 'aries-top', d, asc)).toEqual([])
      })
    // U5 q2 #2 (the requirement updated: this test pinned the 38 px band's limit, Ra, Ma and Sa exempt down to −2 px, and
    // natal Rahu read in Cancer): with the Lagna at the left, natal Leo runs near the horizontal, where each label reaches
    // across the band by about its width. U5 q3 #1 (the requirement updated again: the separator moved to 81 for it,
    // which took 6 px from every transit sign): with labels one above another 1 px apart (LABEL_LINE_GAP_PX) the 38 px band
    // holds natal Leo, so the separator stays at 87: every centre SIGN_CLEAR_PX inside its own sign, no fault, both
    // directions; the transits keep their caps.
    for (const d of ['anticlockwise', 'clockwise'] as const)
      it(`Chennai 1980, Lagna at the left, ${d}: every natal label's centre ${SIGN_CLEAR_PX} px inside its own sign, no fault, the separator at ${WHEEL_R.transitSep}`, () => {
        const asc = chennai.As
        const { labels: natal, sep } = placeNatalRing(
          Object.entries(chennai).map(([k, lon]) => ({ item: k, lon, w: NATAL_W[k]!, top: ['Me', 'Ma', 'Ju', 'Sa'].includes(k) ? RETRO_TOP : LABEL_HALF_H })),
          'lagna-left',
          d,
          asc,
          asc,
        )
        expect(sep).toBe(SEPARATOR_RADII[0])
        expect(sep).toBe(WHEEL_R.transitSep)
        for (const l of natal) {
          expect(signOf(l.shownLon), l.item).toBe(signOf(l.lon))
          expect(signCentreMarginPx(l, 'lagna-left', d, asc), l.item).toBeGreaterThanOrEqual(SIGN_CLEAR_PX - 1e-6)
        }
        expect(ringFaults(natal, ringStrokes(natal, natalRing(sep), 'lagna-left', d, asc, asc, (l) => l.item === 'As'), asc, 'lagna-left', d, asc)).toEqual([])
        const g = transitRing(sep)
        const t = lay(transits, TRANSIT_W, ['Sa'], g, 'lagna-left', d, asc)
        const st = ringStrokes(t, g, 'lagna-left', d, asc, asc)
        expect(ringFaults(t, st, asc, 'lagna-left', d, asc)).toEqual([])
        // Natal and transit labels keep apart: the natal floor is 2 px outside the separator, the transit edge 8 px in.
        for (const l of natal) expect(nearR(labelBox(l, 0)), l.item).toBeGreaterThanOrEqual(sep + 2 - 1e-6)
        for (const l of t) expect(farR(labelBox(l, 0)), `t${l.item}`).toBeLessThanOrEqual(sep - TICK_LEN - 4 + 1e-6)
      })
    // A natal sky the 38 px band holds keeps it: the separator stays at 87 (U5 q3 #1: both samples, every orientation).
    for (const o of ['aries-top', 'lagna-left'] as const)
      it(`Delhi 2000 and Chennai 1980 (${o}) keep the separator at ${WHEEL_R.transitSep}`, () => {
        const delhi = { As: 76.338091, Su: 256.5157, Mo: 199.4705, Ma: 304.1101, Me: 248.0361, Ju: 1.3999, Ve: 217.7126, Sa: 16.5424, Ra: 101.1874, Ke: 281.1874 }
        const it0 = (lons: Record<string, number>, retro: readonly string[]): { item: string; lon: number; w: number; top: number }[] => Object.entries(lons).map(([k, lon]) => ({ item: k, lon, w: NATAL_W[k]!, top: retro.includes(k) ? RETRO_TOP : LABEL_HALF_H }))
        expect(placeNatalRing(it0(delhi, ['Sa']), o, 'anticlockwise', delhi.As, delhi.As).sep).toBe(WHEEL_R.transitSep)
        for (const d of ['anticlockwise', 'clockwise'] as const) {
          expect(placeNatalRing(it0(delhi, ['Sa']), o, d, delhi.As, delhi.As).sep).toBe(WHEEL_R.transitSep)
          expect(placeNatalRing(it0(chennai, ['Me', 'Ma', 'Ju', 'Sa']), o, d, chennai.As, chennai.As).sep).toBe(WHEEL_R.transitSep)
        }
      })
    // U5 q1 #6: tKe (Cn 29°50′) and tJu (Le 2°45′) stood 15° and 11° from their ticks at the ends of 43 and 35 px leaders
    // that ran side by side 4 px apart; tRa (Cp 29°50′) 15° away on a 41 px leader. A lone label at a sign's last degree
    // needs about 8.3° to stand 1 px inside its sign at the ring's edge (10 px across a slanted ray at r 70).
    // U5 q2 #2 (extended: the caps held only with Aries at the top; with the Lagna at the left tJu stood 10.24° from its
    // tick on a 32.48 px leader and tMo's radial leader was 27 px): every transit leader 25 px or less, and the transits
    // by a sign boundary within 9° of their ticks, in both orientations and directions. With the Lagna at the left the
    // Chennai transits stand inside the separator the natal ring leaves (`placeNatalRing`); there, where no place inside
    // their sign keeps the caps, a label stands over its boundary (marked) with its centre still 4 px inside.
    const DELHI_NATAL = { As: 76.338091, Su: 256.5157, Mo: 199.4705, Ma: 304.1101, Me: 248.0361, Ju: 1.3999, Ve: 217.7126, Sa: 16.5424, Ra: 101.1874, Ke: 281.1874 }
    for (const [name, natalLons, natalRetro] of [
      ['Delhi 2000', DELHI_NATAL, ['Sa']],
      ['Chennai 1980', chennai, ['Me', 'Ma', 'Ju', 'Sa']],
    ] as const)
      for (const [o, d] of [
        ['aries-top', 'anticlockwise'],
        ['lagna-left', 'anticlockwise'],
        ['lagna-left', 'clockwise'],
      ] as const)
        it(`${name}, ${o} ${d}: the transits by a sign boundary stand within 9° of their ticks, every leader 25 px or less, and no two leaders run as rails`, () => {
          const asc = natalLons.As
          const { sep } = placeNatalRing(
            Object.entries(natalLons).map(([k, lon]) => ({ item: k, lon, w: NATAL_W[k]!, top: (natalRetro as readonly string[]).includes(k) ? RETRO_TOP : LABEL_HALF_H })),
            o,
            d,
            asc,
            asc,
          )
          const g = transitRing(sep)
          const t = lay(transits, TRANSIT_W, ['Sa'], g, o, d, asc)
          const st = ringStrokes(t, g, o, d, asc, asc)
          expect(ringFaults(t, st, asc, o, d, asc)).toEqual([])
          const lead = (k: string): number => {
            const p = st.ticks.find((x) => x.members.some((m) => m.item === k))!.pointer!
            return Math.hypot(p.e[0] - p.t[0], p.e[1] - p.t[1])
          }
          for (const tk of st.ticks) expect(lead(tk.members[0]!.item), `t${tk.members.map((m) => m.item).join('')} leader`).toBeLessThanOrEqual(LEADER_CAP_PX + 1e-6)
          for (const l of t) expect(signCentreMarginPx(l, o, d, asc), `t${l.item}`).toBeGreaterThanOrEqual(SIGN_CLEAR_PX - 1e-6)
          for (const k of ['Ke', 'Ju', 'Ma', 'Ra']) {
            const l = t.find((x) => x.item === k)!
            expect(circ(l.lon, l.shownLon), `t${k} shift`).toBeLessThanOrEqual(TRANSIT_SHIFT_CAP_DEG + 1e-6)
            if (o === 'aries-top') expect(l.over, `t${k}`).toBeUndefined()
            // Over its boundary only where the sign holds no place within the caps, and never wholly in another sign.
            else expect(signMarginPx(l, o, d, asc), `t${k}`).toBeGreaterThan(-l.w / 2)
          }
          // No two leaders run side by side (q1 #6: tKe and tJu ran 40–48 px). With the Lagna at the left, Chennai's tKe
          // (0.17° before Leo's line, its label at its 9° cap) and tJu (2.9°, 4 px, after the line) part at 8° over the
          // whole of tKe's 8.3 px leader: within the caps the geometry's limit, pinned at 8.5 px.
          const railCap = o === 'aries-top' ? 8 : 8.5
          const ps = st.ticks.map((x) => x.pointer!)
          for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) expect(railOf(ps[i]!, ps[j]!), `${st.ticks[i]!.members[0]!.item} × ${st.ticks[j]!.members[0]!.item}`).toBeLessThanOrEqual(railCap)
        })
  })
  // U5 q3 #1, #2: the crowded transits of 2027–30 (the eclipse seasons' stellia: five grahas in Cancer on 2027-08-02, in
  // Capricorn on 2028-01-26, in Aries on 2029-04-15, four in Taurus on 2030-06-01), both e2e charts, every orientation
  // and direction, at the app's widths. Every graha is drawn, no rule that makes the wheel readable breaks (`ringFaults`)
  // and every rule of the generated skies holds (`audit`, test/ui/wheelSkies.ts): every centre inside its own sign, the
  // caps and the rail rule kept, no leader along the Lagna line. U5 converge-2 (the requirement updated): LIMITS pinned
  // each case short of a rule at what the ladder's last rungs reached (tMe of 2028-01-26 4.32 px into the next sign,
  // leaders to 49.9 px, shifts to 18°, a 8.7 px rail); the ladder now stacks a crowded sign's labels as one group and
  // sets them without their prefix instead (`LADDER`), so no case is exempt.
  for (const gm of GRAMMARS)
  describe(`the crowded transits of 2027–30 (U5 q3 #1, #2), the R as a ${gm.name}`, () => {
    // The natal widths as above (Chennai's retrograde four with the 10 px R, after its lead where it is a superscript).
    const SUFFIX_NATAL_W: Record<string, number> = { As: 12.7, Su: 12.63, Mo: 15.31, Ma: 21.44, Me: 21.61, Ju: 18.39, Ve: 12.62, Sa: 18.72, Ra: 12.22, Ke: 12.55 }
    const NATAL_W: Record<string, number> = { ...SUFFIX_NATAL_W, ...Object.fromEntries(['Ma', 'Me', 'Ju', 'Sa'].map((k) => [k, SUFFIX_NATAL_W[k]! + R_GROW + gm.m.lead])) }
    // The app's transit widths (U5 q1 probe; a plain tSa about 15.42), and an R its grammar's width more (a suffix: no
    // lead, R at the 10 px floor, 6.53, + 0.6, 7.13 px; 6.47 with the D1's former 9 px R, where the 7 px superscript
    // before U5 cohesion #7 was 6.3; the superscript of U5 q1 #7: its 1 px lead more).
    const TW: Record<string, number> = { Su: 15.88, Mo: 18.59, Ma: 18.22, Me: 18.41, Ju: 15.18, Ve: 15.74, Sa: 15.42, Ra: 15.52, Ke: 15.77 }
    const R_W = gm.rW
    const RETRO_TOP = gm.m.top
    const CHARTS = {
      'Chennai 1980': { lons: { As: 338.6414, Su: 331.0353, Mo: 306.4688, Me: 314.888, Ke: 304.3965, Ve: 15.63, Ra: 124.3965, Ma: 125.4672, Ju: 129.2847, Sa: 149.9946 }, retro: ['Me', 'Ma', 'Ju', 'Sa'] },
      'Delhi 2000': { lons: { As: 76.338091, Su: 256.5157, Mo: 199.4705, Ma: 304.1101, Me: 248.0361, Ju: 1.3999, Ve: 217.7126, Sa: 16.5424, Ra: 101.1874, Ke: 281.1874 }, retro: ['Sa'] },
    } as const
    // The engine's sidereal longitudes (default settings) at these IST instants, and the grahas retrograde then.
    const SKIES: Record<string, { lons: Record<string, number>; retro: readonly string[] }> = {
      '2027-08-02 16:00': { lons: { Su: 105.6875, Mo: 105.9322, Ma: 166.4583, Me: 95.7222, Ju: 127.2513, Ve: 103.0437, Sa: 3.5877, Ra: 287.2964, Ke: 107.2964 }, retro: [] },
      '2028-01-26 20:00': { lons: { Su: 281.9001, Mo: 281.5795, Ma: 293.8118, Me: 295.0047, Ju: 152.9338, Ve: 321.7565, Sa: 357.7847, Ra: 277.9079, Ke: 97.9079 }, retro: ['Me', 'Ju'] },
      '2029-04-15 12:00': { lons: { Su: 1.3103, Mo: 16.2504, Ma: 153.3799, Me: 19.5614, Ju: 177.8728, Ve: 7.0389, Sa: 17.7606, Ra: 254.3442, Ke: 74.3442 }, retro: ['Ma', 'Ju'] },
      '2030-06-01 12:00': { lons: { Su: 46.5515, Mo: 46.6165, Ma: 44.8032, Me: 24.2585, Ju: 206.1797, Ve: 10.5582, Sa: 35.7346, Ra: 232.5115, Ke: 52.5115 }, retro: ['Ju'] },
    }
    for (const [chart, natal] of Object.entries(CHARTS))
      for (const [o, d] of [
        ['aries-top', 'anticlockwise'],
        ['aries-top', 'clockwise'],
        ['lagna-left', 'anticlockwise'],
        ['lagna-left', 'clockwise'],
      ] as const)
        for (const [when, sky] of Object.entries(SKIES))
          it(`${chart}, ${o} ${d}, ${when} IST: every graha drawn, no fault; every centre inside its sign, the caps and the rails kept, no leader along the Lagna line`, () => {
            const asc = natal.lons.As
            const c: Case = {
              name: `${chart} ${o} ${d} ${when}`,
              o,
              d,
              asc,
              natal: Object.entries(natal.lons).map(([k, lon]) => ({ item: k, lon, w: NATAL_W[k]!, top: (natal.retro as readonly string[]).includes(k) ? RETRO_TOP : LABEL_HALF_H })),
              transit: Object.entries(sky.lons).map(([k, lon]) => {
                const w = TW[k]! + (sky.retro.includes(k) ? R_W : 0)
                return { item: k, lon, w, bare: w - T_MIN_PX, top: sky.retro.includes(k) ? RETRO_TOP : LABEL_HALF_H }
              }),
            }
            expect(placeNatalRing(c.natal, o, d, asc, asc).sep, 'separator').toBe(WHEEL_R.transitSep)
            expect(audit(c)).toEqual([])
            // A tick's three or more labels never stand in one line across their own ray (U5 q3 #1: a row toward the
            // centre ran into the next sign): in lines of one or two, or one line along the ray. A sign's group (its
            // pointer reaches one member, `PlacedLabel.pointed`) is laid out for its sector and checked by `audit`.
            const g = transitRing(WHEEL_R.transitSep)
            const t = placeRing(c.transit, g, o, d, asc, asc)
            const st = ringStrokes(t, g, o, d, asc, asc)
            for (const tk of st.ticks) {
              if (tk.members.length < 3 || tk.members.some((x) => x.pointed)) continue
              const ys = new Set(tk.members.map((x) => x.y))
              const xs = new Set(tk.members.map((x) => x.x))
              // The ray the shape stands on (its centre's).
              const at = tk.members[0]!.row!
              const along = Math.abs(at.x - WHEEL_C) >= Math.abs(at.y - WHEEL_C)
              if (ys.size === 1) expect(along, `${tk.members.map((x) => x.item).join('')}: one row across its ray`).toBe(true)
              else if (xs.size === 1 && tk.members.length > 2) expect(!along, `${tk.members.map((x) => x.item).join('')}: one column across its ray`).toBe(true)
            }
          })
    // U5 f2 #11: a group's labels read as its ticks stand along the bracket (2027-08-02 16:00, Chennai, Lagna at the
    // left, clockwise: Ve and Su stood swapped). Read rank by rank (`PlacedLabel.rank`, 0 the outermost), each rank
    // across in one direction along the ring, the labels' longitudes run from one end of the bracket to the other:
    // ascending read toward increasing longitude, or descending read the other way (a group read from its last tick).
    for (const [chart, natal] of Object.entries(CHARTS))
      for (const [o, d] of [
        ['aries-top', 'anticlockwise'],
        ['aries-top', 'clockwise'],
        ['lagna-left', 'anticlockwise'],
        ['lagna-left', 'clockwise'],
      ] as const)
        it(`${chart}, ${o} ${d}: every group's labels, read rank by rank and across, stand in the order of their ticks`, () => {
          const asc = natal.lons.As
          let groups = 0
          for (const [when, sky] of Object.entries(SKIES)) {
            const items = Object.entries(sky.lons).map(([k, lon]) => {
              const w = TW[k]! + (sky.retro.includes(k) ? R_W : 0)
              return { item: k, lon, w, bare: w - T_MIN_PX, top: sky.retro.includes(k) ? RETRO_TOP : LABEL_HALF_H }
            })
            const t = placeRing(items, transitRing(WHEEL_R.transitSep), o, d, asc, asc)
            const by = new Map<object, PlacedLabel<string>[]>()
            for (const l of t) if (l.group) by.set(l.group, [...(by.get(l.group) ?? []), l])
            for (const [mark, ms] of by) {
              if (ms.length < 2) continue
              groups++
              const tag = `${when} ${ms.map((m) => m.item).join(' ')}`
              expect(ms.every((m) => m.rank !== undefined), `${tag}: every member ranked`).toBe(true)
              // The tangent toward increasing longitude at the bracket's middle, in page coordinates.
              const g = mark as { lo: number; hi: number }
              const mid = g.lo + (((g.hi - g.lo) % 360) + 360) % 360 / 2
              const p0 = wheelPoint(mid - 0.5, 100, o, d, asc)
              const p1 = wheelPoint(mid + 0.5, 100, o, d, asc)
              const along = [p1[0] - p0[0], p1[1] - p0[1]] as const
              const s0 = Math.floor(g.lo / 30) * 30
              const at = (m: PlacedLabel<string>): number => (((m.lon - s0) % 360) + 360) % 360
              const read = (sgn: 1 | -1): number[] => [...ms].sort((a, b) => a.rank! - b.rank! || sgn * ((a.x - b.x) * along[0] + (a.y - b.y) * along[1])).map(at)
              const up = read(1).every((x, k, a) => k === 0 || a[k - 1]! <= x + 1e-9)
              const down = read(-1).every((x, k, a) => k === 0 || a[k - 1]! >= x - 1e-9)
              expect(up || down, `${tag}: read ${read(1).map((x) => x.toFixed(2)).join(' ')} / ${read(-1).map((x) => x.toFixed(2)).join(' ')}`).toBe(true)
            }
          }
          expect(groups, 'the skies hold groups').toBeGreaterThan(0)
        })
  })
  it(`railOf: the length two near-parallel leaders run within ${RAIL_GAP_PX} px of each other; 0 when apart or across`, () => {
    const ptr = (t: [number, number], e: [number, number]): Pointer => ({ p: t, t, e, slant: 0, kind: 'straight' })
    // Two 40 px leaders side by side 4 px apart (the review's tKe and tJu).
    expect(railOf(ptr([0, 0], [40, 0]), ptr([0, 4], [40, 4]))).toBeCloseTo(40, 9)
    // Offset along their length: only the stretch they share.
    expect(railOf(ptr([0, 0], [40, 0]), ptr([25, 4], [65, 4]))).toBeCloseTo(15, 9)
    // 8 px apart: no rail; at right angles: none.
    expect(railOf(ptr([0, 0], [40, 0]), ptr([0, 8], [40, 8]))).toBe(0)
    expect(railOf(ptr([0, 0], [40, 0]), ptr([20, -20], [20, 20]))).toBe(0)
    // Neighbouring ticks 4.5 px apart whose leaders part at 15°: only the first few px.
    const a = ptr([0, 0], [30, 0])
    const b = ptr([0, 4.5], [30 * Math.cos(Math.PI / 12), 4.5 + 30 * Math.sin(Math.PI / 12)])
    expect(railOf(a, b)).toBeGreaterThan(0)
    expect(railOf(a, b)).toBeLessThan(6)
  })
})

// U5 converge-2: the ladder's rungs change how a crowded sign is drawn, never the rules (the last rung had no centre
// rule, no caps and no rail rule: tVe of the 2026-02-17 eclipse stood 28.75 px inside the next sign).
describe('the ladder keeps every rule at every rung (U5 converge-2)', () => {
  it('no rung lets a centre leave its sign; each rung only adds a way to draw the sign (group, Lagna crossing, bare labels)', () => {
    expect(LADDER.length).toBeGreaterThan(1)
    for (const r of LADDER) expect(r.centre, JSON.stringify(r)).toBeGreaterThanOrEqual(0)
    // The rung's fields updated with the ladder (U5 f2: the Lagna line's withdrawal, the wider band, the free order).
    expect(LADDER[0]).toEqual({ group: false, centre: SIGN_CLEAR_PX, cross: false, shrink: false, yields: false, wide: false, order: true })
    for (let k = 1; k < LADDER.length; k++) expect(LADDER[k]!.centre).toBeLessThanOrEqual(LADDER[k - 1]!.centre)
    // Each ring's ladder: the order freed on its last rung alone; the natal ring (no `yieldTo`) never withdraws the
    // Lagna line nor widens its band; the transit ring does both before it frees the order.
    for (const g of [natalRing(WHEEL_R.transitSep), transitRing(WHEEL_R.transitSep)]) {
      const rs = ladderOf(g)
      expect(rs.map((r) => r.order)).toEqual([...rs.slice(1).map(() => true), false])
      for (let k = 1; k < rs.length; k++) expect(rs[k]!.centre).toBeLessThanOrEqual(rs[k - 1]!.centre)
      if (g.yieldTo === undefined) expect(rs.some((r) => r.yields || r.wide)).toBe(false)
      else expect(rs.slice(-3).map((r) => [r.yields, r.wide])).toEqual([[true, false], [true, true], [true, true]])
    }
  })
  // The skies no rung laid out before U5 f2 (seed 99 #153, four grahas round the Lagna in Pisces with the rays near
  // upright; seed 7 #236, five in Aries with the Lagna; seed 2 #104, seven in Scorpio with the Lagna among them): every
  // rule holds, not only the centres (U5 f2: this check read the centre lines alone and hid the faults its own two cases
  // had, labels closer than 4 px and a group 14.4° from its tick).
  it('the skies no rung laid out before keep every rule', () => {
    for (const [seed, k] of [[99, 153], [7, 236], [2, 104], [99, 129], [3, 69]] as const) {
      const c = cases(seed, 240)[k]!
      expect(audit(c), `seed ${seed} #${k}`).toEqual([])
    }
  })
  // The eclipse's Aquarius stellium at 18:00 IST (Su, Mo, Ve, Ra, Me as the engine gives them; Sa in Pisces at 6.17°,
  // Ke opposite Rāhu), both e2e charts, every orientation and direction: every centre inside its sign, every leader
  // within LEADER_CAP_PX, every label within TRANSIT_SHIFT_CAP_DEG of its tick or bracket, no rail over RAIL_CAP_PX.
  const ECLIPSE = { Su: 304.63, Mo: 304.87, Ve: 314.65, Ra: 315.43, Me: 322.46, Sa: 336.17, Ke: 135.43 }
  const TW: Record<string, number> = { Su: 15.88, Mo: 18.59, Ma: 18.22, Me: 18.41, Ju: 15.18, Ve: 15.74, Sa: 15.42, Ra: 15.52, Ke: 15.77 }
  const NW: Record<string, number> = { As: 12.7, Su: 12.63, Mo: 15.31, Ma: 14.97, Me: 15.14, Ju: 11.92, Ve: 12.62, Sa: 12.25, Ra: 12.22, Ke: 12.55 }
  const CH = {
    'Chennai 1980': { As: 338.6414, Su: 331.0353, Mo: 306.4688, Me: 314.888, Ke: 304.3965, Ve: 15.63, Ra: 124.3965, Ma: 125.4672, Ju: 129.2847, Sa: 149.9946 },
    'Delhi 2000': { As: 76.338091, Su: 256.5157, Mo: 199.4705, Ma: 304.1101, Me: 248.0361, Ju: 1.3999, Ve: 217.7126, Sa: 16.5424, Ra: 101.1874, Ke: 281.1874 },
  }
  for (const [chart, lons] of Object.entries(CH))
    for (const [o, d] of [
      ['aries-top', 'anticlockwise'],
      ['aries-top', 'clockwise'],
      ['lagna-left', 'anticlockwise'],
      ['lagna-left', 'clockwise'],
    ] as const)
      it(`the 2026-02-17 eclipse over ${chart}, ${o} ${d}: centres inside their signs, caps and rails kept`, () => {
        const c: Case = {
          name: `${chart} ${o} ${d} 2026-02-17`,
          o,
          d,
          asc: lons.As,
          natal: Object.entries(lons).map(([k, lon]) => ({ item: k, lon, w: NW[k]!, top: LABEL_HALF_H })),
          transit: Object.entries(ECLIPSE).map(([k, lon]) => ({ item: k, lon, w: TW[k]!, bare: TW[k]! - T_MIN_PX, top: LABEL_HALF_H })),
        }
        expect(audit(c)).toEqual([])
      })
})

// U5 converge-2: a transit at the Lagna's degree drew its pointer along the saffron line, under 1 px from it.
describe('a pointer keeps clear of the Lagna line (U5 converge-2)', () => {
  type Pt = readonly [number, number]
  const l0: Pt = [0, 0]
  const l1: Pt = [0, -80]
  const ptr = (t: Pt, e: Pt): Pointer => ({ p: [t[0], t[1] + 4], t, e, slant: 0, kind: 'straight' })
  const at = (deg: number, len: number, from: Pt = [0.5, -30]): Pt => [from[0] + len * Math.sin((deg * Math.PI) / 180), from[1] - len * Math.cos((deg * Math.PI) / 180)]
  it(`a leader beside the line leaves it at ${RAIL_DEG}° or more until ${LEADER_LAGNA_CLEAR_PX} px clear, and stays clear`, () => {
    // Along the line, 0.5 px off it: the fault the review found.
    expect(lagnaFault(ptr([0.5, -30], [0.5, -50]), l0, l1)).toMatch(/within 2.5 px/)
    // Parting at 10°: still within 2.5 px after 11 px.
    expect(lagnaFault(ptr([0.5, -30], at(10, 15)), l0, l1)).toMatch(/within 2.5 px/)
    // Parting at 25°: clear.
    expect(lagnaFault(ptr([0.5, -30], at(25, 15)), l0, l1)).toBeNull()
    // Starting 3 px off and running parallel: clear of it, but a rail of it past RAIL_CAP_PX.
    expect(lagnaFault(ptr([3, -30], [3, -50]), l0, l1)).toMatch(/beside the Lagna line/)
  })
  it(`a leader that must cross the line (its label beyond it, in its own sign) crosses at ${LAGNA_CROSS_DEG}° or more`, () => {
    expect(lagnaFault(ptr([-2, -30], [8, -32]), l0, l1)).toBeNull()
    expect(lagnaFault(ptr([-2, -30], [4, -45]), l0, l1)).toMatch(/crosses the Lagna line at/)
  })
  it('the placed rings keep it: a transit 0.32° past the Lagna (Chennai 1980, 2034-03-20 12:00 IST: tKe at 338.959°, tSu, tMo)', () => {
    for (const [o, d] of [
      ['aries-top', 'anticlockwise'],
      ['aries-top', 'clockwise'],
      ['lagna-left', 'anticlockwise'],
      ['lagna-left', 'clockwise'],
    ] as const) {
      const asc = 338.6414
      const items = Object.entries({ Ke: 338.959, Su: 335.38, Mo: 333.22, Ra: 158.959 }).map(([k, lon]) => ({ item: k, lon, w: testMeasure(`t${k}`, 10), bare: testMeasure(k, 10), top: LABEL_HALF_H }))
      const t = placeRing(items, TRANSIT_RING, o, d, asc, asc)
      const st = ringStrokes(t, TRANSIT_RING, o, d, asc, asc)
      expect(ringFaults(t, st, asc, o, d, asc), `${o} ${d}`).toEqual([])
      const a = wheelPoint(asc, WHEEL_R.lagnaInner, o, d, asc)
      const b = wheelPoint(asc, WHEEL_R.nakInner, o, d, asc)
      for (const tk of st.ticks) expect(lagnaFault(tk.pointer!, a, b), `${o} ${d} ${tk.members.map((m) => m.item).join('')}`).toBeNull()
    }
  })
})

describe('a sign group packed in rows across the page, where neither packer finds a place (U5 f3, `rowPack`)', () => {
  // Stellia seed 1962 #197: eight transits in Vṛścika (Ve retrograde) over a natal stellium there that takes the
  // separator to 75, the Lagna at 225.01°, Aries at the top, clockwise. Before, six transit centres stood 4.37–26.08 px
  // in the next sign (tMo −26.08, tSa −23.57, tMa −21.27, tSu −9.18, tVe −5.71, tKe −4.37).
  const c = stellia(1962, 240)[197]!
  const { o, d, asc } = c
  const { sep } = placeNatalRing(c.natal, o, d, asc, asc)
  const g = transitRing(sep)
  const t = placeRing(c.transit, g, o, d, asc, asc)
  it('every transit drawn, every rule of the audit kept, each centre inside Vṛścika', () => {
    expect(sep).toBe(75)
    expect(t.filter(Boolean).map((l) => l.item).sort()).toEqual(['Ju', 'Ke', 'Ma', 'Me', 'Mo', 'Ra', 'Sa', 'Su', 'Ve'])
    expect(audit(c)).toEqual([])
    for (const l of t.filter((x) => Math.floor(x.lon / 30) === 7)) {
      expect(l.group, l.item).toBeDefined()
      expect(signCentreMarginPx(l, o, d, asc), l.item).toBeGreaterThanOrEqual(0)
    }
  })
  it(`a member set over its neighbour in the group (under ${ROW_GAP_PX} px across, their lines overlapping) is a fault`, () => {
    const grp = t.filter((l) => l.group)
    const pair = grp.flatMap((a) => grp.filter((b) => b !== a && Math.abs(b.y - a.y) < 1 && b.x > a.x).map((b) => [a, b] as const))[0]!
    const [a, b] = pair
    const moved = t.map((l) => (l === b ? { ...l, x: a.x + (a.w + b.w) / 2 + ROW_GAP_PX - 1 } : l))
    expect(ringFaults(t, ringStrokes(t, g, o, d, asc, asc), asc, o, d, asc)).toEqual([])
    expect(ringFaults(moved, ringStrokes(moved, g, o, d, asc, asc), asc, o, d, asc).filter((f) => f.includes('of one shape'))).toEqual([
      `labels ${a.item} and ${b.item} of one shape closer than ${ROW_GAP_PX} px across with their lines overlapping`,
    ])
  })
})
