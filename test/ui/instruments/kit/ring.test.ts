/**
 * The zodiac bezel, ring labels and a graha on a ring (INSTRUMENTS §1.3; INSTRUMENTS-PORT §4.11 "ring, lanes, pack1d";
 * R-K): the bezel's counts (12 signs, 27 nakṣatras, 108 pādas with 81 ticks between the nakṣatra spokes), no text
 * overlap, clip or crossing, every spoke read back through the F1 frame; ring labels ≥ 1 px apart with elbow leaders
 * ending exactly 2 px short of their boxes; a graha that moves 1′ or more over an unknown birth day drawn as a range
 * (planted, and every graha of the reference chart from its engine `unknownTime.arcs`); ring labels of an F3 count frame
 * spread in its own angles (30° a count), never as if their counts were longitudes; `grahaTick` and `rulerMark` drawn
 * into a state's dynamic layer over a base; a sector of a whole turn drawn as a ring with its hole, never as nothing.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLANET_IDS, type ChartInput } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { boxGap } from '../../../../src/renderer/src/model/wheel'
import { auditPasses, auditScene } from '../../../../src/renderer/src/instruments/kit/audit'
import { dayArc } from '../../../../src/renderer/src/instruments/kit/format'
import { circleTheta, wrap180, type CircleFrame, type RulerFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import { testTextWidth as kitMeasure } from '../../../../src/renderer/src/model/layout'
import { BEZEL, LEADER_CLEAR_PX, RANGE_MIN_DEG, bezel, grahaTick, placeRingLabels, ringMinSep } from '../../../../src/renderer/src/instruments/kit/ring'
import { ruler, rulerMark } from '../../../../src/renderer/src/instruments/kit/ruler'
import { SceneBuilder, sectorD, type Box, type Mark, type Pt, type Scene } from '../../../../src/renderer/src/instruments/kit/scene'

const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
const NAKS = ['Aśv', 'Bha', 'Kṛt', 'Roh', 'Mṛg', 'Ārd', 'Pun', 'Puṣ', 'Āśl', 'Mag', 'PPh', 'UPh', 'Has', 'Cit', 'Svā', 'Viś', 'Anu', 'Jye', 'Mūl', 'PĀṣ', 'UĀṣ', 'Śra', 'Dha', 'Śat', 'PBh', 'UBh', 'Rev']

/** The one value a mark's frame tag names (undefined for a strand's per-vertex path, or no tag). */
const vOf = (m: Mark): number | undefined => (m.frame && 'v' in m.frame ? m.frame.v : undefined)

const sky = (direction: 'anticlockwise' | 'clockwise', orientation: 'aries-top' | 'lagna-left' = 'aries-top'): Extract<CircleFrame, { kind: 'sky' }> => ({
  kind: 'sky',
  cx: 300,
  cy: 300,
  orientation,
  direction,
  asc: 117.5,
})

/** The distance from a point to a box (0 inside it). */
function distToBox([x, y]: Pt, b: Box): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1)
  const dy = Math.max(b.y0 - y, 0, y - b.y1)
  return Math.hypot(dx, dy)
}

describe('the zodiac bezel', () => {
  for (const direction of ['anticlockwise', 'clockwise'] as const)
    for (const orientation of ['aries-top', 'lagna-left'] as const)
      it(`${direction}, ${orientation}: 12 · 27 · 108, every spoke read back through F1, no overlap, clip or crossing`, () => {
        const sb = new SceneBuilder(600, 600, kitMeasure)
        const f = sky(direction, orientation)
        sb.frame('sky', { kind: 'circle', f })
        bezel(sb, 'sky', { f, Rb: 280, signs: SIGNS, lagnaSign: 3, naks: NAKS, lang: 'sa-Latn' })
        const scene = sb.build()
        const a = auditScene(scene)
        expect(a.counts).toMatchObject({ signs: 12, naks: 27, padas: 108 })
        expect(scene.text.filter((t) => t.id.startsWith('sign-'))).toHaveLength(12)
        // 12 sign spokes, 27 nakṣatra spokes and 81 pāda ticks, each read (a spoke broken round a label is two pieces).
        // Every one stands on one of the 108 pāda divisions (a sign spoke is every 9th, a nakṣatra spoke every 4th), and
        // each division carries at least one of them.
        const sp = scene.static.filter((m) => m.frame?.name === 'sky')
        const divisions = new Set(sp.map((m) => Math.round((vOf(m)! * 108) / 360)))
        expect(divisions.size).toBe(108)
        for (const m of sp) expect(Math.abs((vOf(m)! * 108) / 360 - Math.round((vOf(m)! * 108) / 360))).toBeLessThan(1e-9)
        expect(a.frames['sky']).toMatchObject({ kind: 'sky', unread: 0 })
        expect(a.frames['sky']!.marks).toBe(sp.length)
        expect(a.angleErrMax).toBeLessThan(1e-9)
        expect([a.overlaps, a.clipped, a.crossings, a.small]).toEqual([0, 0, 0, 0])
        expect(auditPasses(a)).toBe(true)
        // the Lagna's sign is set 600
        expect(scene.text.find((t) => t.id === 'sign-3')).toMatchObject({ weight: 600, cls: 'inst-sgn inst-sgn-lg' })
      })

  it('the band radii are the shipped wheel’s ratios (sign 0.868, nakṣatra 0.711, pāda ticks to 0.742 R_b)', () => {
    expect(BEZEL).toEqual({ signIn: 0.868, nakIn: 0.711, padaOut: 0.742 })
  })

  it('a label wider than its sector’s chord is dropped and counted, never squeezed', () => {
    const sb = new SceneBuilder(200, 200, kitMeasure)
    const f = { ...sky('anticlockwise'), cx: 100, cy: 100 }
    sb.frame('sky', { kind: 'circle', f })
    bezel(sb, 'sky', { f, Rb: 60, signs: SIGNS.map((s) => `${s} wide label`), lagnaSign: null, naks: NAKS, lang: 'sa-Latn' })
    const scene = sb.build()
    expect(scene.counts['ringLabelsDropped']).toBeGreaterThan(0)
    expect(auditScene(scene).overlaps).toBe(0)
  })
})

describe('the bezel’s bands hold their labels whole or not at all', () => {
  for (const Rb of [140, 146, 150, 152, 160, 200])
    it(`R_b ${Rb}: a band is labelled only when every label fits it (chord, and its upright box 1 px inside both circles)`, () => {
      const sb = new SceneBuilder(600, 600, kitMeasure)
      const f = sky('anticlockwise', 'lagna-left')
      sb.frame('sky', { kind: 'circle', f })
      bezel(sb, 'sky', { f, Rb, signs: SIGNS, lagnaSign: 3, naks: NAKS, lang: 'sa-Latn' })
      const scene = sb.build()
      const a = auditScene(scene)
      expect([a.overlaps, a.clipped, a.crossings], a.problems.join('\n')).toEqual([0, 0, 0])
      const signs = scene.text.filter((t) => t.id.startsWith('sign-')).length
      const naks = scene.text.filter((t) => t.id.startsWith('nak-')).length
      // never a partial set; the dropped are counted
      expect([0, 12]).toContain(signs)
      expect([0, 27]).toContain(naks)
      expect(scene.counts['ringLabelsDropped'] ?? 0).toBe(12 - signs + 27 - naks)
      // every drawn label's box lies inside its band, 1 px clear of both circles
      const r = (x: number, y: number): number => Math.hypot(x - f.cx, y - f.cy)
      for (const t of scene.text) {
        const [r0, r1] = t.id.startsWith('sign-') ? [BEZEL.signIn * Rb, Rb] : [BEZEL.nakIn * Rb, BEZEL.signIn * Rb]
        const corners = [r(t.box.x0, t.box.y0), r(t.box.x1, t.box.y0), r(t.box.x0, t.box.y1), r(t.box.x1, t.box.y1)]
        expect(Math.max(...corners)).toBeLessThanOrEqual(r1 - 1 + 1e-9)
        const nx = Math.max(t.box.x0 - f.cx, 0, f.cx - t.box.x1)
        const ny = Math.max(t.box.y0 - f.cy, 0, f.cy - t.box.y1)
        expect(Math.hypot(nx, ny)).toBeGreaterThanOrEqual(r0 + 1 - 1e-9)
      }
      // at the shipped wheel's size every label fits; at 140 the nakṣatra band is too thin at the diagonals
      if (Rb >= 160) expect([signs, naks]).toEqual([12, 27])
      if (Rb === 140) expect(naks).toBe(0)
    })
})

describe('ring labels', () => {
  it('ringMinSep is 2·asin((px + 4)/(2r))', () => {
    expect(ringMinSep(16, 100)).toBeCloseTo((2 * Math.asin(20 / 200) * 180) / Math.PI, 12)
    expect(ringMinSep(500, 100)).toBe(180)
  })

  for (const direction of ['anticlockwise', 'clockwise'] as const)
    it(`${direction}: a crowded stellium spreads ≥ 1 px apart, each moved label with an elbow leader ending exactly 2 px short`, () => {
      const f = sky(direction)
      const items = [10, 11, 11.5, 12, 12.2, 13, 200, 260].map((v, i) => ({ item: i, v, text: ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra'][i]!, weight: 600 as const }))
      const placed = placeRingLabels(f, items, 230, 250, kitMeasure)
      expect(placed).toHaveLength(items.length)
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(boxGap(placed[i]!.box, placed[j]!.box)).toBeGreaterThanOrEqual(1)
      const moved = placed.filter((p) => p.leader)
      expect(moved.length).toBeGreaterThan(3)
      for (const p of moved) {
        const end = p.leader![p.leader!.length - 1]!
        expect(distToBox(end, p.box)).toBeCloseTo(LEADER_CLEAR_PX, 6)
        // its first point is the true angle at the tick radius
        const [x0, y0] = p.leader![0]!
        expect(Math.hypot(x0 - f.cx, y0 - f.cy)).toBeCloseTo(250, 9)
        expect((Math.atan2(y0 - f.cy, x0 - f.cx) * 180) / Math.PI).toBeCloseTo(((circleTheta(f, p.v) + 540) % 360) - 180, 9)
      }
      // drawn: no label overlaps another and no leader crosses any label (each runs along the tick circle, outside
      // the labels, then in to its own)
      const sb = new SceneBuilder(600, 600, kitMeasure)
      for (const p of placed) {
        sb.text({ id: `l${p.item}`, x: p.x, y: p.box.y1 - 0.242 * 10, text: items[p.item]!.text, size: 10, weight: 600, cls: 'g', anchor: 'middle' })
        if (p.leader) sb.path('static', [p.leader], 'leader')
      }
      const a = auditScene(sb.build())
      expect([a.overlaps, a.crossings], a.problems.join('\n')).toEqual([0, 0])
      // labels that stand alone keep their true angle and draw no leader
      expect(placed.filter((p) => p.v >= 200).every((p) => p.leader === null)).toBe(true)
    })
})

describe('ring labels on an F3 count frame', () => {
  for (const direction of ['anticlockwise', 'clockwise'] as const)
    it(`${direction}: twelve house labels stand at their counts' own angles (30° apart), unmoved, with no leader`, () => {
      const f: CircleFrame = { kind: 'count', cx: 300, cy: 300, direction, reference: 'Lagna' }
      const items = Array.from({ length: 12 }, (_, i) => ({ item: i, v: i + 1, text: String(i + 1), weight: 500 as const }))
      const placed = placeRingLabels(f, items, 230, 250, kitMeasure)
      expect(placed).toHaveLength(12)
      for (const p of placed) {
        const drawn = (Math.atan2(p.y - f.cy, p.x - f.cx) * 180) / Math.PI
        expect(Math.abs(wrap180(drawn - circleTheta(f, p.v))), `${p.v}`).toBeLessThan(1e-9)
        expect(p.shown).toBeCloseTo(p.v, 9)
        expect(p.leader).toBeNull()
      }
    })

  it('counts close together spread apart in the frame’s angles: shown within a step of their count, read back where drawn', () => {
    const f: CircleFrame = { kind: 'count', cx: 300, cy: 300, direction: 'anticlockwise', reference: 'Lagna' }
    const items = [3, 3.02, 3.04, 9].map((v, i) => ({ item: i, v, text: ['Mo', 'Ma', 'Me', 'Sa'][i]!, weight: 600 as const }))
    const placed = placeRingLabels(f, items, 230, 250, kitMeasure)
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(boxGap(placed[i]!.box, placed[j]!.box)).toBeGreaterThanOrEqual(1)
    const sep = ringMinSep(Math.hypot(Math.max(...items.map((it) => kitMeasure(it.text, 10, 600))), 10), 230)
    for (const p of placed) {
      const drawn = (Math.atan2(p.y - f.cy, p.x - f.cx) * 180) / Math.PI
      // shown is the frame's value where the label is drawn, a count, within the spread of its own
      expect(Math.abs(wrap180(drawn - circleTheta(f, p.shown)))).toBeLessThan(1e-9)
      expect(Math.abs(p.shown - p.v)).toBeLessThan((2 * sep) / 30)
    }
    const near = placed.filter((p) => p.v < 4)
    expect(near.filter((p) => p.leader).length).toBeGreaterThan(0)
    for (const p of near.filter((q) => q.leader)) expect(distToBox(p.leader!.at(-1)!, p.box)).toBeCloseTo(LEADER_CLEAR_PX, 6)
    // Sa stands alone at its count
    expect(placed.find((p) => p.v === 9)!.leader).toBeNull()
  })
})

describe('a mark of the state, over a base (the dynamic layer)', () => {
  it('grahaTick: a tick or a range drawn into the dynamic layer over a base; the static default throws there', () => {
    const f = sky('anticlockwise')
    const base = new SceneBuilder(600, 600, kitMeasure)
    base.frame('sky', { kind: 'circle', f })
    bezel(base, 'sky', { f, Rb: 280, signs: SIGNS, lagnaSign: 3, naks: NAKS, lang: 'sa-Latn' })
    const b = base.build()
    const sb = SceneBuilder.over(b, kitMeasure)
    grahaTick(sb, 'sky', f, 123.456, null, 200, 220, 'Ju', 'dynamic')
    grahaTick(sb, 'sky', f, 107, { lo: 100.25, hi: 113.75 }, 200, 220, 'Mo', 'dynamic')
    const s = sb.build()
    expect(s.static).toBe(b.static)
    expect(s.dynamic.map((m) => m.t)).toEqual(['line', 'sector', 'line', 'line'])
    const a = auditScene(s)
    expect(a.angleErrMax).toBeLessThan(1e-9)
    expect(() => grahaTick(SceneBuilder.over(b, kitMeasure), 'sky', f, 10, null, 200, 220, 'Su')).toThrow('a scene over a base adds no static mark')
  })

  it('ruler: labelled every 10° by default, every 5° with labelStep 5 (the Kāraka Ladder’s axis); the ticks the same', () => {
    const rf: RulerFrame = { x0: 20, P: 540 }
    const at = (step?: 5 | 10): Scene => {
      const sb = new SceneBuilder(600, 100, kitMeasure)
      sb.frame('F6', { kind: 'ruler', f: rf })
      if (step === undefined) ruler(sb, 'F6', rf, 60)
      else ruler(sb, 'F6', rf, 60, step)
      return sb.build()
    }
    expect(at().text.map((t) => t.text)).toEqual(['0°', '10°', '20°', '30°'])
    expect(at(10).text.map((t) => t.text)).toEqual(['0°', '10°', '20°', '30°'])
    const five = at(5)
    expect(five.text.map((t) => t.text)).toEqual(['0°', '5°', '10°', '15°', '20°', '25°', '30°'])
    expect(five.static).toEqual(at().static)
    expect(five.counts).toEqual(at().counts)
    expect(auditPasses(auditScene(five))).toBe(true)
  })

  it('rulerMark: a tick or a range drawn into the dynamic layer over a base; the static default throws there', () => {
    const rf: RulerFrame = { x0: 20, P: 540 }
    const base = new SceneBuilder(600, 100, kitMeasure)
    base.frame('F6', { kind: 'ruler', f: rf })
    ruler(base, 'F6', rf, 60)
    const b = base.build()
    const sb = SceneBuilder.over(b, kitMeasure)
    rulerMark(sb, 'F6', rf, 13.5, null, 20, 56, 'Ma', 'dynamic')
    rulerMark(sb, 'F6', rf, 0, { lo: 27.5, hi: 31.25 }, 20, 56, 'Mo', 'dynamic')
    const s = sb.build()
    expect(s.static).toBe(b.static)
    expect(s.dynamic.map((m) => m.t)).toEqual(['line', 'rect', 'rect', 'line', 'line'])
    expect(auditScene(s).frames['F6']).toMatchObject({ unread: 0 })
    expect(() => rulerMark(SceneBuilder.over(b, kitMeasure), 'F6', rf, 3, null, 20, 56, 'Su')).toThrow('a scene over a base adds no static mark')
  })
})

describe('a graha on a ring (R-K)', () => {
  const f = sky('anticlockwise')
  it('a known time (or under 1′ over the day): one tick at its longitude, read back through F1', () => {
    const sb = new SceneBuilder(600, 600, kitMeasure)
    sb.frame('sky', { kind: 'circle', f })
    grahaTick(sb, 'sky', f, 123.456, null, 200, 220, 'Ju')
    grahaTick(sb, 'sky', f, 45, { lo: 45, hi: 45 + RANGE_MIN_DEG * 0.99 }, 200, 220, 'Sa')
    const scene = sb.build()
    expect(scene.counts).toEqual({ grahaTicks: 2 })
    const a = auditScene(scene)
    expect(a.frames['sky']).toMatchObject({ marks: 2, unread: 0 })
    expect(a.angleErrMax).toBeLessThan(1e-9)
  })

  it('an unknown time with 1′ or more over the day: the band and its two edge ticks, never a tick at the working moment', () => {
    const sb = new SceneBuilder(600, 600, kitMeasure)
    sb.frame('sky', { kind: 'circle', f })
    const arc = { lo: 100.25, hi: 113.75 }
    grahaTick(sb, 'sky', f, 107, arc, 200, 220, 'Mo')
    const scene = sb.build()
    expect(scene.counts).toEqual({ grahaRanges: 1 })
    const ticks = scene.static.filter((m) => m.t === 'line')
    expect(ticks.map((m) => vOf(m)!)).toEqual([arc.lo, arc.hi])
    expect(scene.static.some((m) => vOf(m) === 107)).toBe(false)
    const band = scene.static.find((m) => m.t === 'sector')!
    expect(band).toMatchObject({ cls: 'inst-cau', data: { id: 'Mo', lo: arc.lo, hi: arc.hi } })
    expect(auditScene(scene).frames['sky']).toMatchObject({ marks: 2, unread: 0 })
  })

  it.each([
    // F1: a day arc over 0° Aries (the engine's hi passes 360)
    { name: 'F1 over 0° Aries', f: sky('anticlockwise') as CircleFrame, arc: { lo: 355.5, hi: 368.25 } },
    { name: 'F1 clockwise over 0° Aries', f: sky('clockwise') as CircleFrame, arc: { lo: 355.5, hi: 368.25 } },
    // F2: a Moon's day arc that passes opposition (its elongation wraps from +180° to −180° inside the arc)
    { name: 'F2 past opposition', f: { kind: 'sun', cx: 300, cy: 300, direction: 'anticlockwise', sun: 100 } as CircleFrame, arc: { lo: 274, hi: 287.5 } },
    { name: 'F2 clockwise past opposition', f: { kind: 'sun', cx: 300, cy: 300, direction: 'clockwise', sun: 100 } as CircleFrame, arc: { lo: 274, hi: 287.5 } },
  ])('$name: the band sweeps the arc itself, never the rest of the circle', ({ f, arc }) => {
    const sb = new SceneBuilder(600, 600, kitMeasure)
    sb.frame('c', { kind: 'circle', f })
    grahaTick(sb, 'c', f, arc.lo + 6, arc, 200, 220, 'Mo')
    const scene = sb.build()
    const band = scene.static.find((m) => m.t === 'sector')
    if (band?.t !== 'sector') throw new Error('no band')
    expect(Math.abs(band.a1 - band.a0)).toBeCloseTo(arc.hi - arc.lo, 9)
    // the band's ends are its two edge ticks' angles
    expect(band.a0).toBeCloseTo(circleTheta(f, arc.lo), 9)
    expect(Math.abs((((band.a1 - circleTheta(f, arc.hi)) % 360) + 360) % 360)).toBeCloseTo(0, 9)
    const a = auditScene(scene)
    expect(a.frames['c']).toMatchObject({ marks: 2, unread: 0 })
    expect(a.angleErrMax).toBeLessThan(1e-9)
  })
})

describe('a graha on a ring: the reference chart with its time unknown (R-K, the engine’s own arcs)', () => {
  initEphemeris(resolve('resources/ephe'))
  const input: ChartInput = {
    name: 'Reference',
    dateTime: { year: 1987, month: 8, day: 23, hour: 12, minute: 0, second: 0 },
    place: { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' },
    timeMode: 'zone',
    offsetChoice: null,
    timeKnown: false,
  }
  const chart = computeChart(input, mergeCalcSettings({ core: { time: { unknownAnchor: 'localNoon' } } }))
  const f = sky('anticlockwise')

  it('each graha that moves 1′ or more is its band and two edge ticks at its arc’s ends, the rest one tick; none at the working moment', () => {
    const sb = new SceneBuilder(600, 600, kitMeasure)
    sb.frame('sky', { kind: 'circle', f })
    const moving = PLANET_IDS.filter((p) => dayArc(chart, p) !== null)
    expect(moving).toContain('Mo')
    for (const p of PLANET_IDS) grahaTick(sb, 'sky', f, chart.bodies[p].lon, dayArc(chart, p), 200, 220, p)
    const scene = sb.build()
    expect(scene.counts).toEqual({ grahaRanges: moving.length, grahaTicks: PLANET_IDS.length - moving.length })
    for (const p of PLANET_IDS) {
      const marks = scene.static.filter((m) => m.data?.id === p)
      const arc = chart.unknownTime!.arcs[p]
      if (moving.includes(p)) {
        expect(marks.map((m) => m.t), p).toEqual(['sector', 'line', 'line'])
        expect(marks.filter((m) => m.t === 'line').map((m) => vOf(m)), p).toEqual([arc.lo, arc.hi])
        // never a mark at the working moment's longitude (unless it is an end of the arc itself)
        if (chart.bodies[p].lon !== arc.lo && chart.bodies[p].lon !== arc.hi) expect(marks.some((m) => vOf(m) === chart.bodies[p].lon), p).toBe(false)
        const band = marks[0]!
        if (band.t === 'sector') expect(Math.abs(band.a1 - band.a0), p).toBeCloseTo(arc.hi - arc.lo, 9)
      } else expect(marks.map((m) => [m.t, vOf(m)]), p).toEqual([['line', chart.bodies[p].lon]])
    }
    const a = auditScene(scene)
    expect(a.frames['sky']).toMatchObject({ marks: 2 * moving.length + (PLANET_IDS.length - moving.length), unread: 0 })
    expect(a.angleErrMax).toBeLessThan(1e-9)
  })
})

describe('a sector of a whole turn', () => {
  /** The arcs of a `d` (each `A` from the point before it), as start, end, radius and sweep flag. */
  const arcsOf = (d: string): { from: Pt; to: Pt; r: number; sweep: number }[] => {
    const out: { from: Pt; to: Pt; r: number; sweep: number }[] = []
    let at: Pt = [0, 0]
    for (const [, cmd, args] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
      const n = args!.trim().split(/[\s,]+/).filter(Boolean).map(Number)
      if (cmd === 'M' || cmd === 'L') at = [n[0]!, n[1]!]
      if (cmd === 'A') {
        const to: Pt = [n[5]!, n[6]!]
        out.push({ from: at, to, r: n[0]!, sweep: n[4]! })
        at = to
      }
    }
    return out
  }

  it.each([
    { name: 'a ring, anticlockwise', r0: 180, a0: -90, a1: 270 },
    { name: 'a ring, clockwise', r0: 180, a0: 30, a1: -330 },
    { name: 'a disc', r0: 0, a0: 0, a1: 360 },
  ])('$name: every arc has two ends apart (an arc whose ends meet draws nothing), the outline its circles, no seam', ({ r0, a0, a1 }) => {
    const d = sectorD(300, 300, r0, 220, a0, a1)
    const arcs = arcsOf(d)
    expect(arcs).toHaveLength(r0 > 0 ? 4 : 2)
    for (const a of arcs) expect(Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1])).toBeGreaterThan(100)
    // no line from one circle to the other (a radial seam)
    expect(d).not.toMatch(/L/)
    // the outer circle's two halves, then the inner circle's turning the other way, so the nonzero fill leaves the hole
    expect(arcs.map((a) => a.r)).toEqual(r0 > 0 ? [220, 220, r0, r0] : [220, 220])
    const sweeps = arcs.map((a) => a.sweep)
    expect(sweeps[1]).toBe(sweeps[0])
    if (r0 > 0) expect([sweeps[2], sweeps[3]]).toEqual([1 - sweeps[0]!, 1 - sweeps[0]!])
    const sb = new SceneBuilder(600, 600, kitMeasure)
    sb.sector('static', 300, 300, r0, 220, a0, a1, 'inst-bf-a', { stroked: true })
    const m = sb.build().static[0]!
    if (m.t !== 'sector') throw new Error('no sector')
    expect(m.outline).toHaveLength(r0 > 0 ? 2 : 1)
    for (const [k, piece] of m.outline.entries()) {
      const r = k === 0 ? 220 : r0
      for (const p of piece) expect(Math.hypot(p[0] - 300, p[1] - 300)).toBeCloseTo(r, 6)
      // closed round: its last point is its first
      expect(piece.at(-1)![0]).toBeCloseTo(piece[0]![0], 6)
      expect(piece.at(-1)![1]).toBeCloseTo(piece[0]![1], 6)
    }
  })
})
