/**
 * Lanes (DESIGN §4.7 with A1; INSTRUMENTS-PORT §4.11 "ring, lanes, pack1d"): the three-rung label ladder (key over
 * date, key alone, fill only named in its title), the below-resolution midline and its hysteresis (in under 2 px, out
 * at 3 px), the rung hysteresis (a segment climbs back only with 1 px to spare), boundaries read back through F4 at
 * full precision, the now pin's knock-out chips, and no text overlap, clip or crossing. A lane draws only its window
 * (segments clipped to it, labels after the visible start, nothing outside, an empty window its outline alone), its
 * midline's words fit the lane or go to the midline's title, and the hatch is 45°, 5 px apart, clipped and clear of text.
 * A lane that moves with the instrument's state draws into the dynamic layer over a base.
 */
import { describe, expect, it } from 'vitest'
import { boxGap, clipToBox } from '../../../../src/renderer/src/model/wheel'
import { auditPasses, auditScene } from '../../../../src/renderer/src/instruments/kit/audit'
import { timeX, timeXInv, type TimeFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import {
  BELOW_RESOLUTION,
  BELOW_RESOLUTION_SHORT,
  LABEL_LEAD_PX,
  LABEL_TAIL_PX,
  LANE_DATE,
  LANE_KEY,
  MIDLINE_ENTER_PX,
  MIDLINE_EXIT_PX,
  NO_MEMORY,
  RUNG_SPARE_PX,
  TWO_LINE_PX,
  drawLane,
  laneForm,
  type LaneSegment,
} from '../../../../src/renderer/src/instruments/kit/lanes'
import { testTextWidth as kitMeasure } from '../../../../src/renderer/src/model/layout'
import { HATCH_CLEAR_PX, HATCH_PERIOD_PX, KIT_CLASS, SceneBuilder, grow, strokesOf, type Box, type Mark, type Pt } from '../../../../src/renderer/src/instruments/kit/scene'
import { PIN } from '../../../../src/renderer/src/shell/timeline'

/** The vertices of a path written with M, H, V, L and Z (absolute), as `nowPin` writes the pin: closed back to its start. */
function pathPoints(d: string): Pt[] {
  const out: Pt[] = []
  let x = 0
  let y = 0
  for (const [, c, args] of d.matchAll(/([MHVLZ])([^MHVLZ]*)/g)) {
    const n = (args ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number)
    if (c === 'M' || c === 'L') [x, y] = [n[0]!, n[1]!]
    else if (c === 'H') x = n[0]!
    else if (c === 'V') y = n[0]!
    else {
      out.push(out[0]!)
      continue
    }
    out.push([x, y])
  }
  return out
}

/** Segments over [t0, t0 + Σ days), alternating fills; `days` per segment. */
function segs(t0: number, days: readonly number[]): LaneSegment[] {
  let t = t0
  return days.map((d, i) => {
    const s: LaneSegment = { id: `s${i}`, start: t, end: t + d, key: ['Su', 'Mo', 'Ma', 'Ra', 'Ju', 'Sa', 'Me', 'Ke', 'Ve'][i % 9]!, date: '2031-07', title: `Period ${i} · from 2031-07-0${(i % 9) + 1}`, alt: i % 2 === 1 }
    t += d
    return s
  })
}

/** The one value a mark's frame tag names (undefined for a strand's per-vertex path, or no tag). */
const vOf = (m: Mark): number | undefined => (m.frame && 'v' in m.frame ? m.frame.v : undefined)

const T0 = 2462000.5
const keyW = kitMeasure('Ju', LANE_KEY.size, LANE_KEY.weight)
const dateW = kitMeasure('2031-07', LANE_DATE.size, LANE_DATE.weight)
const fullNeed = LABEL_LEAD_PX + Math.max(keyW, dateW) + LABEL_TAIL_PX
const keyNeed = keyW + 2

describe('the label ladder (A1 third rung)', () => {
  it('key over date where it fits, the key alone where only it fits, fill only (named in its title) below that', () => {
    // one day = 1 px
    const tf: TimeFrame = { x0: 10, W: 400, t0: T0, t1: T0 + 400 }
    const lane = segs(T0, [fullNeed + 5, keyNeed + 0.5, keyNeed - 0.5, 400 - (fullNeed + 5) - (keyNeed + 0.5) - (keyNeed - 0.5)])
    const sb = new SceneBuilder(420, 60, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    const r = drawLane(sb, lane, { id: 'L', tf, frameName: 't', y: 10, h: 34, nowX: null, memory: NO_MEMORY })
    expect(r.memory.rungs).toEqual({ s0: 'full', s1: 'key', s2: 'fill', s3: 'full' })
    expect(r.keyOnly).toEqual(['s1'])
    expect(r.fillOnly).toEqual(['s2'])
    const scene = sb.build()
    // the fill-only segment's fill carries its title; a labelled one carries none
    const fill = (id: string): Mark | undefined => scene.static.find((m) => m.t === 'rect' && m.data?.id === id)
    expect(fill('s2')?.title).toBe(lane[2]!.title)
    expect([fill('s0')?.title, fill('s1')?.title, fill('s3')?.title]).toEqual([undefined, undefined, undefined])
    expect(scene.text.map((t) => t.text)).toEqual(['Su', '2031-07', 'Mo', 'Ra', '2031-07'])
    // labels at x = a + 3, the key alone centred
    expect(scene.text[0]!.x).toBeCloseTo(timeX(tf, lane[0]!.start) + LABEL_LEAD_PX, 9)
    expect(scene.text[2]).toMatchObject({ anchor: 'middle' })
    expect(scene.text[2]!.x).toBeCloseTo((timeX(tf, lane[1]!.start) + timeX(tf, lane[1]!.end)) / 2, 9)
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings, a.small]).toEqual([0, 0, 0, 0])
    expect(a.frames['t']).toMatchObject({ marks: 3, unread: 0 })
    expect(auditPasses(a)).toBe(true)
  })

  it(`a lane under ${TWO_LINE_PX} px sets the key alone on its line`, () => {
    const tf: TimeFrame = { x0: 0, W: 300, t0: T0, t1: T0 + 300 }
    const sb = new SceneBuilder(300, 40, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    drawLane(sb, segs(T0, [100, 100, 100]), { id: 'L', tf, frameName: 't', y: 8, h: 20, nowX: null, memory: NO_MEMORY })
    expect(sb.build().text.map((t) => t.text)).toEqual(['Su', 'Mo', 'Ma'])
  })

  it(`rung hysteresis: a segment climbs back to a higher rung only with ${RUNG_SPARE_PX} px to spare`, () => {
    const tf: TimeFrame = { x0: 0, W: 400, t0: T0, t1: T0 + 400 }
    const at = (w: number): LaneSegment[] => segs(T0, [w, 400 - w])
    const fresh = laneForm(at(fullNeed), tf, true, kitMeasure)
    expect(fresh.rungs['s0']).toBe('full')
    const wasKey = { midline: false, rungs: { s0: 'key' as const } }
    expect(laneForm(at(fullNeed), tf, true, kitMeasure, wasKey).rungs['s0']).toBe('key')
    expect(laneForm(at(fullNeed + RUNG_SPARE_PX), tf, true, kitMeasure, wasKey).rungs['s0']).toBe('full')
    // going down needs no spare
    expect(laneForm(at(fullNeed - 0.01), tf, true, kitMeasure, fresh).rungs['s0']).toBe('key')
  })
})

describe('below resolution (A1 midline)', () => {
  const tf: TimeFrame = { x0: 0, W: 300, t0: T0, t1: T0 + 300 }
  const many = (w: number): LaneSegment[] => segs(T0, Array.from({ length: Math.floor(300 / w) }, () => w))

  it(`a median segment under ${MIDLINE_ENTER_PX} px draws the 1 px midline and “${BELOW_RESOLUTION}”, never a stipple`, () => {
    const sb = new SceneBuilder(300, 40, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    const r = drawLane(sb, many(1.5), { id: 'L', tf, frameName: 't', y: 8, h: 24, nowX: 150, memory: NO_MEMORY })
    expect(r.memory.midline).toBe(true)
    const scene = sb.build()
    expect(scene.text.map((t) => t.text)).toEqual([BELOW_RESOLUTION])
    expect(scene.static.every((m) => m.t === 'line' && m.cls === 'inst-mid')).toBe(true)
    expect(scene.counts).toEqual({ laneMidlines: 1 })
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings]).toEqual([0, 0, 0])
  })

  it('a lane too narrow for the words says the short form; narrower still, the midline alone with the words in its title', () => {
    const wFull = LABEL_LEAD_PX + kitMeasure(BELOW_RESOLUTION, LANE_DATE.size, 400) + LABEL_TAIL_PX
    const wShort = LABEL_LEAD_PX + kitMeasure(BELOW_RESOLUTION_SHORT, LANE_DATE.size, 400) + LABEL_TAIL_PX
    const draw = (W: number): ReturnType<SceneBuilder['build']> => {
      const tf: TimeFrame = { x0: 0, W, t0: T0, t1: T0 + 300 }
      const sb = new SceneBuilder(W, 40, kitMeasure)
      sb.frame('t', { kind: 'time', f: tf })
      drawLane(sb, many(1.5), { id: 'L', tf, frameName: 't', y: 8, h: 24, nowX: null, memory: NO_MEMORY })
      return sb.build()
    }
    for (const [W, words] of [
      [wFull, [BELOW_RESOLUTION]],
      [wFull - 0.01, [BELOW_RESOLUTION_SHORT]],
      [wShort, [BELOW_RESOLUTION_SHORT]],
      [wShort - 0.01, []],
    ] as const) {
      const scene = draw(W)
      expect(scene.text.map((t) => t.text), `${W} px`).toEqual(words)
      const titles = scene.static.map((m) => m.title)
      expect(titles, `${W} px`).toEqual(words.length ? scene.static.map(() => undefined) : [BELOW_RESOLUTION])
      const a = auditScene(scene)
      expect([a.overlaps, a.clipped, a.crossings], `${W} px`).toEqual([0, 0, 0])
    }
  })

  it(`hysteresis: in under ${MIDLINE_ENTER_PX} px, out only at ${MIDLINE_EXIT_PX} px`, () => {
    expect(laneForm(many(2.5), tf, true, kitMeasure).midline).toBe(false)
    const on = laneForm(many(1.9), tf, true, kitMeasure)
    expect(on.midline).toBe(true)
    expect(laneForm(many(2.5), tf, true, kitMeasure, on).midline).toBe(true)
    expect(laneForm(many(3), tf, true, kitMeasure, on).midline).toBe(false)
  })
})

describe('boundaries, the now pin and its chips', () => {
  it('120 years over 1100 px: every boundary read back through F4 within 1 ms of its engine instant', () => {
    const tf: TimeFrame = { x0: 20, W: 1100, t0: 2440000.123456789, t1: 2440000.123456789 + 120 * 365.25 }
    const days = [6, 10, 7, 18, 16, 19, 17, 7, 20].map((y) => y * 365.25 + 0.000123)
    const sb = new SceneBuilder(1140, 60, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    drawLane(sb, segs(tf.t0, days), { id: 'L', tf, frameName: 't', y: 10, h: 34, nowX: null, memory: NO_MEMORY })
    const a = auditScene(sb.build())
    expect(a.frames['t']).toMatchObject({ kind: 'time', marks: 8, unread: 0 })
    expect(a.timeErrMax).toBeLessThan(0.001)
    expect(timeXInv(tf, timeX(tf, tf.t0 + days[0]!))).toBeCloseTo(tf.t0 + days[0]!, 8)
  })

  it.each([
    // a two-line lane: the pin passes both the key and the date of the first segment (both start at a + 3)
    { h: 34, chipped: ['Su', '2031-07'] },
    // a one-line lane: the key alone
    { h: 24, chipped: ['Su'] },
  ])('a label the now pin passes through sits on a knock-out chip; the pin crosses no other text (lane $h px)', ({ h, chipped }) => {
    const tf: TimeFrame = { x0: 0, W: 400, t0: T0, t1: T0 + 400 }
    const lane = segs(T0, [200, 200])
    const sb = new SceneBuilder(400, 60, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    const nowX = Math.floor(LABEL_LEAD_PX + keyW / 2)
    const r = drawLane(sb, lane, { id: 'L', tf, frameName: 't', y: 10, h, nowX, memory: NO_MEMORY })
    expect(r.chips).toBe(chipped.length)
    const scene = sb.build()
    expect(scene.text.filter((t) => t.chip).map((t) => t.text)).toEqual(chipped)
    // the second segment's labels are clear of the pin: no chip
    expect(scene.text.filter((t) => t.id.startsWith('L-s1-')).every((t) => !t.chip)).toBe(true)
    expect(scene.dynamic.map((m) => m.cls)).toEqual(['inst-now', ...chipped.map(() => 'inst-ko inst-seg-a')])
    expect(scene.counts['nowMarks']).toBe(1)
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings]).toEqual([0, 0, 0])
    for (let i = 0; i < scene.text.length; i++) for (let j = i + 1; j < scene.text.length; j++) expect(boxGap(scene.text[i]!.box, scene.text[j]!.box)).toBeGreaterThanOrEqual(1)
  })
})

describe('the now pin as the audits read it', () => {
  const tf: TimeFrame = { x0: 0, W: 400, t0: T0, t1: T0 + 400 }
  /** A lane at y 20, 34 px tall, now at x 300 (inside its second segment, clear of its labels), with `extra` texts. */
  function withPin(extra: (sb: SceneBuilder) => void = () => undefined): ReturnType<SceneBuilder['build']> {
    const sb = new SceneBuilder(400, 80, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    drawLane(sb, segs(T0, [200, 200]), { id: 'L', tf, frameName: 't', y: 20, h: 34, nowX: 300, memory: NO_MEMORY })
    extra(sb)
    return sb.build()
  }

  it('is registered by the outline its path draws, head and stem, vertex for vertex, sized by PIN (its overhang PIN.over, never a literal)', () => {
    const scene = withPin()
    const pin = scene.dynamic.find((m) => m.t === 'pin')
    if (pin?.t !== 'pin') throw new Error('no pin')
    const outline = strokesOf(scene).filter((s) => s.mark === pin)
    expect(outline).toHaveLength(1)
    expect(outline[0]!.pts).toEqual(pathPoints(pin.d))
    // the head's full width at its top, the stem's to its foot, both PIN.over past the lane
    expect(pin.head).toEqual({ x0: 300 - PIN.head / 2, x1: 300 + PIN.head / 2, y0: 20 - PIN.over, y1: 20 - PIN.over + PIN.headH })
    expect(pin.stem).toEqual({ x0: 300 - PIN.stem / 2, x1: 300 + PIN.stem / 2, y0: 20 - PIN.over, y1: 20 + 34 + PIN.over })
    expect(auditPasses(auditScene(scene))).toBe(true)
  })

  it('a text that meets its head crosses it, though it stands clear of the stem', () => {
    const w = kitMeasure('Ve', 10, 400)
    // the text's box ends at x 298, 1 px short of the stem (299–301) and inside the head (296.5–303.5); its baseline at
    // 17.5 puts the head's top edge (y 17) through the box and keeps the box (to 19.92) off the lane's outline (y 20)
    const scene = withPin((sb) => sb.text({ id: 'x', x: 298 - w, y: 17.5, text: 'Ve', size: 10, weight: 400, cls: 't' }))
    const a = auditScene(scene)
    expect(a.crossings).toBe(1)
    expect(a.problems).toContain('crossing: a pin (.inst-now) crosses “Ve”')
    // 2 px further left the text clears the head as well
    const clear = withPin((sb) => sb.text({ id: 'x', x: 296 - w, y: 17.5, text: 'Ve', size: 10, weight: 400, cls: 't' }))
    expect(auditScene(clear).crossings).toBe(0)
  })
})

describe('a lane of the state, over a base (the dynamic layer)', () => {
  it('fills, boundaries, outline and midline go to the given layer; over a base the static default throws', () => {
    const tf: TimeFrame = { x0: 10, W: 400, t0: T0, t1: T0 + 400 }
    const base = new SceneBuilder(420, 60, kitMeasure)
    base.frame('t', { kind: 'time', f: tf })
    base.rect('static', 0, 0, 420, 60, 'inst-fr', { stroked: true })
    const b = base.build()
    const sb = SceneBuilder.over(b, kitMeasure)
    drawLane(sb, segs(T0, [100, 150, 150]), { id: 'L', tf, frameName: 't', y: 10, h: 34, nowX: 200, memory: NO_MEMORY, layer: 'dynamic' })
    const s = sb.build()
    expect(s.static).toBe(b.static)
    expect(s.dynamic.map((m) => m.cls).sort()).toEqual(['inst-fu', 'inst-fu', 'inst-lane', 'inst-now', 'inst-seg-a', 'inst-seg-a', 'inst-seg-b'])
    const a = auditScene(s)
    expect(a.frames['t']).toMatchObject({ marks: 2, unread: 0 })
    expect(a.timeErrMax).toBeLessThan(0.001)
    expect(() => drawLane(SceneBuilder.over(b, kitMeasure), segs(T0, [100]), { id: 'M', tf, frameName: 't', y: 10, h: 34, nowX: null, memory: NO_MEMORY })).toThrow('a scene over a base adds no static mark')
    // the midline too
    const mid = SceneBuilder.over(b, kitMeasure)
    drawLane(mid, segs(T0, Array.from({ length: 266 }, () => 1.5)), { id: 'N', tf, frameName: 't', y: 10, h: 24, nowX: null, memory: NO_MEMORY, layer: 'dynamic' })
    expect(mid.build().dynamic.some((m) => m.cls === 'inst-mid')).toBe(true)
  })
})

describe('the window: only what lies in [t0, t1] is drawn', () => {
  // one day = 1 px over 400 px; the lane's segments run from 100 days before the window to 100 after
  const tf: TimeFrame = { x0: 0, W: 400, t0: T0, t1: T0 + 400 }
  const lane = segs(T0 - 160, [60, 150, 200, 150, 60])
  const inWindow = (b: Box): boolean => b.x0 >= -1e-9 && b.x1 <= 400 + 1e-9

  it('fills clipped to the window, labels 3 px after the visible start, no segment or boundary outside', () => {
    const sb = new SceneBuilder(400, 60, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    const r = drawLane(sb, lane, { id: 'L', tf, frameName: 't', y: 10, h: 34, nowX: null, memory: NO_MEMORY })
    const scene = sb.build()
    // s0 (T0 − 160 to T0 − 100) and s4 (T0 + 400 on) lie wholly outside: not drawn, no rung
    const fills = scene.static.filter((m) => m.t === 'rect' && m.cls.startsWith('inst-seg-'))
    expect(fills.map((m) => m.data?.id)).toEqual(['s1', 's2', 's3'])
    expect(Object.keys(r.memory.rungs)).toEqual(['s1', 's2', 's3'])
    for (const m of fills) if (m.t === 'rect') expect(inWindow({ x0: m.x, y0: 0, x1: m.x + m.w, y1: 0 }), String(m.data?.id)).toBe(true)
    // s1 runs from T0 − 100 to T0 + 50: its visible width is 50 px, its label 3 px into the window
    const s1 = fills[0]!
    expect(s1.t === 'rect' && [s1.x, s1.w]).toEqual([0, 50])
    const s1Key = scene.text.find((t) => t.id === 'L-s1-inst-lane-key')!
    expect(s1Key.x).toBeCloseTo(LABEL_LEAD_PX, 9)
    for (const t of scene.text) expect(inWindow(t.box), t.text).toBe(true)
    // the boundaries: s2's and s3's starts (inside), never s1's (before the window) or s4's (at its end)
    const bounds = scene.static.filter((m) => m.cls === 'inst-fu')
    expect(bounds.map((m) => vOf(m))).toEqual([lane[2]!.start, lane[3]!.start])
    const a = auditScene(scene)
    expect([a.overlaps, a.clipped, a.crossings, a.small]).toEqual([0, 0, 0, 0])
    expect(a.frames['t']).toMatchObject({ marks: 2, unread: 0 })
  })

  it('the rung reads the visible width: a long segment mostly outside the window is fill only when its visible part is', () => {
    const narrow = segs(T0 - 1000, [1000 + keyNeed - 0.5, 400])
    expect(laneForm(narrow, tf, true, kitMeasure).rungs['s0']).toBe('fill')
    const wider = segs(T0 - 1000, [1000 + fullNeed, 400])
    expect(laneForm(wider, tf, true, kitMeasure).rungs['s0']).toBe('full')
  })

  it('a lane with no segment in its window draws its outline alone (empty, not below resolution)', () => {
    const sb = new SceneBuilder(400, 60, kitMeasure)
    sb.frame('t', { kind: 'time', f: tf })
    const outside = segs(T0 + 500, [10, 10, 10])
    const r = drawLane(sb, outside, { id: 'L', tf, frameName: 't', y: 10, h: 34, nowX: null, memory: NO_MEMORY })
    expect(r.memory).toEqual({ midline: false, rungs: {} })
    const scene = sb.build()
    expect(scene.text).toEqual([])
    expect(scene.static.map((m) => m.cls)).toEqual(['inst-lane'])
    expect(scene.counts['laneMidlines']).toBeUndefined()
    // and memory from a midline frame does not keep an empty lane on it
    expect(laneForm(outside, tf, true, kitMeasure, { midline: true, rungs: {} }).midline).toBe(false)
  })
})

describe('the hatch (INSTRUMENTS §1.5)', () => {
  const box: Box = { x0: 10.5, y0: 20, x1: 130, y1: 64 }
  const text = { x0: 40, y0: 34, x1: 90, y1: 47 }

  it('1 px strokes at 45°, every 5 px, inside the box, broken 1.5 px clear of the text it lies under; one registered path', () => {
    const sb = new SceneBuilder(200, 100, kitMeasure)
    sb.hatch('static', box, [text])
    const scene = sb.build()
    expect(scene.static).toHaveLength(1)
    const m = scene.static[0]!
    expect(m).toMatchObject({ t: 'path', cls: KIT_CLASS.hatch, stroked: true })
    expect(scene.counts['hatches']).toBe(1)
    if (m.t !== 'path') return
    const clear = grow(text, HATCH_CLEAR_PX - 1e-6)
    const cs = new Set<number>()
    for (const [p, q] of m.pieces as readonly (readonly [Pt, Pt])[]) {
      // 45°, rising to the right: x + y constant along the stroke, on the 5 px grid
      const c = p[0] + p[1]
      expect(q[0] + q[1]).toBeCloseTo(c, 9)
      expect(q[0]).toBeGreaterThan(p[0])
      expect(Math.abs(c / HATCH_PERIOD_PX - Math.round(c / HATCH_PERIOD_PX))).toBeLessThan(1e-9)
      cs.add(Math.round(c))
      for (const pt of [p, q]) expect(pt[0] >= box.x0 - 1e-9 && pt[0] <= box.x1 + 1e-9 && pt[1] >= box.y0 - 1e-9 && pt[1] <= box.y1 + 1e-9).toBe(true)
      const inside = clipToBox(p, q, clear)
      expect(!inside || (inside[1] - inside[0]) * Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6).toBe(true)
    }
    // every line of the grid that crosses the box is drawn (a corner shorter than 1.5 px may be dropped)
    const all = [...cs].sort((a, b) => a - b)
    expect(all[0]).toBeLessThanOrEqual(box.x0 + box.y0 + HATCH_PERIOD_PX)
    expect(all.at(-1)).toBeGreaterThanOrEqual(box.x1 + box.y1 - HATCH_PERIOD_PX)
    for (let i = 1; i < all.length; i++) expect(all[i]! - all[i - 1]!).toBe(HATCH_PERIOD_PX)
    // a text it lies under is not crossed
    const withText = new SceneBuilder(200, 100, kitMeasure)
    withText.hatch('static', box, [withText.textBoxAt('avoid', 10, 400, 40, 44)])
    withText.text({ id: 'x', x: 40, y: 44, text: 'avoid', size: 10, weight: 400, cls: 't' })
    expect(auditScene(withText.build()).crossings).toBe(0)
  })

  it('an empty box draws nothing', () => {
    const sb = new SceneBuilder(200, 100, kitMeasure)
    sb.hatch('static', { x0: 10, y0: 10, x1: 10, y1: 50 })
    expect(sb.build().static).toEqual([])
  })
})
