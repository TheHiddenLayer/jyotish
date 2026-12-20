/**
 * The scene audits and their registry (INSTRUMENTS §1.3, §1.14, A7; INSTRUMENTS-PORT §4.11 "audit" and the closing
 * pass's "frames"): a planted overlap, clip, crossing and small text are each counted; a drawn `+N` after a figure on
 * its line is named (SCOPE C86: `12 · +1` fails, `lead there · +1` passes); every built-in frame (F1–F6 and
 * radial time) is read back from the drawn geometry, counted per frame, F5 on both axes at every vertex of a strand (a
 * strand drawn late, or with one wrong vertex, is read as wrong); a mark its frame cannot read, or that names a frame
 * the scene does not register, fails; the registry keeps frame times and first paint across a replace, makes an entry
 * pending (never passing) from a scene's commit to its audits, keeps the view requests the cache sends and the series
 * a view read from entries it did not ask (with when each was sent), names each first paint a mount's or a showing's,
 * keeps the tab's shared selection and hover a card saw, and the e2e's p95 never reads an empty sample. The e2e's own readings (test/e2e/lib/instruments.mjs, written from INSTRUMENTS §1.2)
 * agree with the kit's: a circular frame's error is an angle (F3 included, across its start), a strand is read at every
 * vertex on both axes, and the view switch's "nothing moved" is a multiset of what stood, its straight strokes read
 * by line as the stretches they ink.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  ANGLE_TOLERANCE_DEG,
  FRAME_WINDOW,
  NOT_AUDITED,
  TIME_TOLERANCE_SEC,
  auditPasses,
  auditScene,
  markPending,
  plusAfterFigure,
  readFrames,
  recordFirstPaint,
  recordFrame,
  recordShared,
  recordViewHit,
  recordViewRequest,
  registerInstrument,
  unregisterInstrument,
  type DrawnRun,
  type InstrumentVerify,
} from '../../../../src/renderer/src/instruments/kit/audit'
import { angleError, circlePoint, circleTheta, lonStrandPath, lonY, polar, radialR, rulerX, timeX, type CircleFrame, type LonFrame, type RadialTimeFrame, type RulerFrame, type TimeFrame } from '../../../../src/renderer/src/instruments/kit/frames'
import { SceneBuilder, piecesD, type Scene, type SceneFrame } from '../../../../src/renderer/src/instruments/kit/scene'

/** A fixed-advance measure (6 px a character), so the planted geometry is exact. */
const fixed = (text: string): number => 6 * [...text].length

function scene(build: (sb: SceneBuilder) => void, w = 200, h = 100): Scene {
  const sb = new SceneBuilder(w, h, fixed)
  build(sb)
  return sb.build()
}

describe('planted defects are each counted', () => {
  it('a clean scene passes', () => {
    const a = auditScene(scene((sb) => sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 10, weight: 400, cls: 't' })))
    expect(auditPasses(a)).toBe(true)
    expect([a.overlaps, a.clipped, a.crossings, a.small]).toEqual([0, 0, 0, 0])
  })

  it('an overlap: two texts under 1 px apart (and 1 px apart is not one)', () => {
    // 'Su' at x 10 is 12 px wide: its box ends at 22; a text at 22.5 is 0.5 px away, one at 23 exactly 1 px
    const near = auditScene(
      scene((sb) => {
        sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 10, weight: 400, cls: 't' })
        sb.text({ id: 'b', x: 22.5, y: 20, text: 'Mo', size: 10, weight: 400, cls: 't' })
      }),
    )
    expect(near.overlaps).toBe(1)
    expect(near.problems.some((p) => p.startsWith('overlap: “Su” and “Mo”'))).toBe(true)
    expect(auditPasses(near)).toBe(false)
    const clear = auditScene(
      scene((sb) => {
        sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 10, weight: 400, cls: 't' })
        sb.text({ id: 'b', x: 23, y: 20, text: 'Mo', size: 10, weight: 400, cls: 't' })
      }),
    )
    expect(clear.overlaps).toBe(0)
  })

  it('a clip: a text past the scene, and one outside its region (or naming no region)', () => {
    const a = auditScene(
      scene((sb) => {
        sb.region('band', { x0: 0, y0: 0, x1: 50, y1: 30 })
        sb.text({ id: 'edge', x: 190, y: 50, text: 'Sa', size: 10, weight: 400, cls: 't' })
        sb.text({ id: 'out', x: 45, y: 20, text: 'Ju', size: 10, weight: 400, cls: 't', region: 'band' })
        sb.text({ id: 'in', x: 5, y: 20, text: 'Ve', size: 10, weight: 400, cls: 't', region: 'band' })
        sb.text({ id: 'nowhere', x: 5, y: 70, text: 'Me', size: 10, weight: 400, cls: 't', region: 'missing' })
      }),
    )
    expect(a.clipped).toBe(3)
    expect(a.problems.filter((p) => p.startsWith('clipped:'))).toHaveLength(3)
  })

  it('a crossing: a stroke through a text; a stroke that only touches its box, or a fill, is none', () => {
    const a = auditScene(
      scene((sb) => {
        sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 10, weight: 400, cls: 't' })
        sb.line('static', [0, 15], [100, 15], 'through')
        // the box's top edge is 20 − 9.69 = 10.31: a line along y = 5 misses it
        sb.line('static', [0, 5], [100, 5], 'clear')
        // a fill is not stroked: no crossing
        sb.rect('static', 0, 0, 100, 40, 'fill')
      }),
    )
    expect(a.crossings).toBe(1)
    expect(a.strokes).toBe(2)
    expect(a.problems).toContain('crossing: a line (.through) crosses “Su”')
  })

  it("the now pin's stem passes under a chipped text, but crosses an unchipped one", () => {
    const build = (chip: boolean): Scene =>
      scene((sb) => {
        sb.pin('dynamic', 'M15 0V100', { x0: 14.5, x1: 15.5, y0: 0, y1: 100 }, { x0: 14.5, x1: 15.5, y0: 0, y1: 0 }, 'inst-now')
        sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 10, weight: 400, cls: 't', ...(chip ? { chip: { x0: 8, y0: 11, x1: 24, y1: 21 } } : {}) })
      })
    expect(auditScene(build(true)).crossings).toBe(0)
    expect(auditScene(build(false)).crossings).toBe(1)
  })

  it('small: a text under 10 px', () => {
    const a = auditScene(scene((sb) => sb.text({ id: 'a', x: 10, y: 20, text: 'Su', size: 9.5, weight: 400, cls: 't' })))
    expect(a.small).toBe(1)
    expect(a.problems).toContain('small: “Su” is 9.5 px (≥ 10)')
    expect(auditPasses(a)).toBe(false)
  })
})

describe('a drawn +N after a figure on its line (SCOPE C86)', () => {
  /** A one-line run at 12 px, 6 px a character from x, its box 12 px tall from y. */
  const run = (text: string, x: number, y = 0, size = 12): DrawnRun => {
    const b = { x0: x, y0: y, x1: x + 6 * [...text].length, y1: y + size }
    return { text, first: b, last: b, size }
  }
  const PROBLEM = (plus: string, before: string): string => `plus: “${plus}” follows “${before}” on its line, read as an addend (end the rung in a word, or N not drawn; SCOPE C86)`

  it('a planted `12 · +1` fails; `lead there · +1` passes', () => {
    expect(plusAfterFigure([run('12 · +1', 0)])).toEqual([PROBLEM('+1', '12')])
    expect(plusAfterFigure([run('all 12 bhāvas lead there · +1', 0)])).toEqual([])
    // the river's case, and Devanagari figures on both sides
    expect(plusAfterFigure([run('9 ⟲ · 3 ⇄ 12 · +1', 0)])).toEqual([PROBLEM('+1', '9 ⟲ · 3 ⇄ 12')])
    expect(plusAfterFigure([run('३ ⇄ १२ · +१', 0)])).toEqual([PROBLEM('+१', '३ ⇄ १२')])
    // a trial's last rung ends in a figure too
    expect(plusAfterFigure([run('Trial +4:12 · +1', 0)])).toEqual([PROBLEM('+1', 'Trial +4:12')])
  })

  it('only a word of its own is a +N: an offset, a signed clock and a sum are not', () => {
    expect(plusAfterFigure([run('UTC+05:30', 0), run('12 +1:00', 80), run('3+1', 160), run('Trial +4:12', 240)])).toEqual([])
  })

  it('a +N in a text of its own reads the nearest text before it on its line, within 2 em', () => {
    // `3 ⇄ 12 · ` ends at 54 px; `+1` 6 px on (½ em) fails; 24 px on (2 em) fails; 24.5 px on passes
    expect(plusAfterFigure([run('3 ⇄ 12 · ', 0), run('+1', 60)])).toEqual([PROBLEM('+1', '3 ⇄ 12')])
    expect(plusAfterFigure([run('3 ⇄ 12', 0), run('+1', 36 + 24)])).toEqual([PROBLEM('+1', '3 ⇄ 12')])
    expect(plusAfterFigure([run('3 ⇄ 12', 0), run('+1', 36 + 24.5)])).toEqual([])
    // on another line (its middle outside the text's box) it reads nothing there
    expect(plusAfterFigure([run('3 ⇄ 12', 0, 0), run('+1', 40, 14)])).toEqual([])
    // the nearest one counts: a word between the figure and the +N passes
    expect(plusAfterFigure([run('3 ⇄ 12', 0), run('drawn', 40), run('+1', 74)])).toEqual([])
    expect(plusAfterFigure([run('drawn', 0), run('12', 34), run('+1', 50)])).toEqual([PROBLEM('+1', '12')])
    // a text after the +N, or overlapping it by more than 0.5 px, is not before it
    expect(plusAfterFigure([run('+1', 0), run('12', 16)])).toEqual([])
    expect(plusAfterFigure([run('12', 0), run('+1', 11)])).toEqual([])
    expect(plusAfterFigure([run('12', 0), run('+1', 11.5)])).toEqual([PROBLEM('+1', '12')])
  })

  it('a text on two lines is read where it ends; a +N text where it begins', () => {
    const wrapped: DrawnRun = { text: 'width = weight · height = 12', first: { x0: 0, y0: 0, x1: 120, y1: 12 }, last: { x0: 0, y0: 14, x1: 60, y1: 26 }, size: 12 }
    expect(plusAfterFigure([wrapped, run('+12', 70, 14)])).toEqual([PROBLEM('+12', 'width = weight · height = 12')])
    expect(plusAfterFigure([wrapped, run('+12', 130, 0)])).toEqual([])
  })
})

describe('T-ANG and T-TIME read every built-in frame from the drawn geometry, per frame', () => {
  const sky: CircleFrame = { kind: 'sky', cx: 100, cy: 100, orientation: 'lagna-left', direction: 'anticlockwise', asc: 123.456 }
  const sun: CircleFrame = { kind: 'sun', cx: 100, cy: 100, direction: 'clockwise', sun: 271.75 }
  const count: CircleFrame = { kind: 'count', cx: 100, cy: 100, direction: 'anticlockwise', reference: 'Lagna' }
  const tf: TimeFrame = { x0: 10, W: 1100, t0: 2451545.0, t1: 2451545.0 + 120 * 365.25 }
  const lf: LonFrame = { yRef: 200, k: 2, lonRef: 80 }
  const rf: RulerFrame = { x0: 10, P: 600 }
  const radial: RadialTimeFrame = { r0: 20, r1: 180, t0: 2451545.0, t1: 2451545.0 + 365.25 }

  /** A slow strand over 120 years that crosses F5's seam (λref + 180° = 260°) and comes back. */
  const STRAND = [0, 9000, 18000, 27000, 36000, 43000].map((d, i) => ({ t: tf.t0 + d, lon: [77.7, 200, 255, 265, 250, 90][i]! }))

  function all(): Scene {
    return scene((sb) => {
      sb.frame('F1', { kind: 'circle', f: sky })
      sb.frame('F2', { kind: 'circle', f: sun })
      sb.frame('F3', { kind: 'circle', f: count })
      sb.frame('F4', { kind: 'time', f: tf })
      sb.frame('F5', { kind: 'lon', f: lf, tf })
      sb.frame('F6', { kind: 'ruler', f: rf })
      sb.frame('R', { kind: 'radial', f: radial, cx: 100, cy: 100 })
      // F1: a tick from r 50 to r 60 (read at its outer end), a dot
      for (const v of [0, 45.5, 123.456, 359.99]) sb.line('static', circlePoint(sky, v, 50), circlePoint(sky, v, 60), 'tick', { frame: { name: 'F1', v } })
      const [dx, dy] = circlePoint(sky, 200.25, 40)
      sb.circle('dynamic', dx, dy, 3, 'dot', { frame: { name: 'F1', v: 200.25 } })
      // F2: by elongation
      for (const v of [271.75, 290, 250.5]) sb.line('static', circlePoint(sun, v, 50), circlePoint(sun, v, 70), 'tick', { frame: { name: 'F2', v } })
      // F3: the count k
      for (const k of [1, 4, 7, 12]) sb.line('static', circlePoint(count, k, 30), circlePoint(count, k, 40), 'tick', { frame: { name: 'F3', v: k } })
      // F4: boundaries at engine instants
      for (const d of [0.000123, 3652.5, 40000]) {
        const x = timeX(tf, tf.t0 + d)
        sb.line('static', [x, 0], [x, 20], 'b', { frame: { name: 'F4', v: tf.t0 + d } })
      }
      // F5: a strand, every vertex at its instant and longitude; a dot at an instant and a longitude
      const strand = lonStrandPath(lf, tf, STRAND)
      sb.path('static', strand.pieces, 'strand', { frame: { name: 'F5', path: strand.path } })
      sb.circle('dynamic', timeX(tf, tf.t0 + 400.5), lonY(lf, 81.25), 2, 'dot', { frame: { name: 'F5', v: 81.25, t: tf.t0 + 400.5 } })
      // F6: a ruler tick
      sb.line('static', [rulerX(rf, 13 + 20 / 60), 0], [rulerX(rf, 13 + 20 / 60), 10], 'tick', { frame: { name: 'F6', v: 13 + 20 / 60 } })
      // radial time: a dot on the spiral at its radius (angle free)
      const r = radialR(radial, radial.t0 + 100.25)
      sb.circle('dynamic', 100 + r, 100, 2, 'dot', { frame: { name: 'R', v: radial.t0 + 100.25 } })
    }, 1200, 400)
  }

  it('every mark of every frame is read, counted per frame, within the angle and time bounds', () => {
    const a = auditScene(all())
    expect(Object.fromEntries(Object.entries(a.frames).map(([k, r]) => [k, [r.kind, r.marks, r.unread]]))).toEqual({
      F1: ['sky', 5, 0],
      F2: ['sun', 3, 0],
      F3: ['count', 4, 0],
      F4: ['time', 3, 0],
      F5: ['lon', 2, 0],
      F6: ['ruler', 1, 0],
      R: ['radial', 1, 0],
    })
    expect(a.angleErrMax).toBeLessThan(1e-9)
    // seconds: F4 at 120 years over 1100 px and the radial frame, both read at full precision
    expect(a.timeErrMax).toBeLessThan(0.001)
    expect(auditPasses(a)).toBe(true)
  })

  it('a mark drawn off its value is read as wrong, not trusted, and fails the audit', () => {
    const s = scene((sb) => {
      sb.frame('F1', { kind: 'circle', f: sky })
      sb.line('static', circlePoint(sky, 10.5, 50), circlePoint(sky, 10.5, 60), 'tick', { frame: { name: 'F1', v: 10 } })
      sb.frame('F4', { kind: 'time', f: tf })
      const x = timeX(tf, tf.t0 + 1)
      sb.line('static', [x, 0], [x, 10], 'b', { frame: { name: 'F4', v: tf.t0 + 1 + 1 / 86400 } })
    })
    const r = readFrames(s)
    expect(r.frames['F1']!.errMax).toBeCloseTo(0.5, 9)
    expect(r.frames['F4']!.errMax).toBeCloseTo(1, 3)
    expect(r.angleErrMax).toBeCloseTo(0.5, 9)
    expect(r.timeErrMax).toBeCloseTo(1, 3)
    // the tick half a degree off is a problem that names its frame and its error: the audit fails (fail closed)
    expect(r.problems).toHaveLength(1)
    expect(r.problems[0]).toMatch(/^frame F1: a line \(\.tick\) is drawn 0\.5\d*° from its value \(> 0\.01°\)$/)
    expect(auditPasses(auditScene(s))).toBe(false)
  })

  it('T-ANG and T-TIME fail closed per frame: 0.01° and 1 s pass at the bound and fail just over it; an unlisted tick or boundary is held too', () => {
    expect([ANGLE_TOLERANCE_DEG, TIME_TOLERANCE_SEC]).toEqual([0.01, 1])
    /** One mark of `frame` drawn `off` from the value it registers (degrees, or seconds for a time reading). */
    const one = (frame: 'F1' | 'F2' | 'F3' | 'F4' | 'F5x' | 'F5y' | 'F6' | 'R', off: number): Scene =>
      scene((sb) => {
        const s = off / 86400
        if (frame === 'F1') {
          sb.frame('F', { kind: 'circle', f: sky })
          sb.line('static', circlePoint(sky, 77 + off, 50), circlePoint(sky, 77 + off, 60), 'tick', { frame: { name: 'F', v: 77 } })
        } else if (frame === 'F2') {
          sb.frame('F', { kind: 'circle', f: sun })
          sb.circle('dynamic', ...circlePoint(sun, 290 + off, 50), 2, 'dot', { frame: { name: 'F', v: 290 } })
        } else if (frame === 'F3') {
          // a count k drawn off by `off` degrees of its angle (30° a count)
          sb.frame('F', { kind: 'circle', f: count })
          sb.line('static', circlePoint(count, 4 + off / 30, 30), circlePoint(count, 4 + off / 30, 40), 'tick', { frame: { name: 'F', v: 4 } })
        } else if (frame === 'F4') {
          sb.frame('F', { kind: 'time', f: tf })
          const x = timeX(tf, tf.t0 + 400 + s)
          sb.line('static', [x, 0], [x, 10], 'inst-fu', { frame: { name: 'F', v: tf.t0 + 400 } })
        } else if (frame === 'F5x') {
          sb.frame('F', { kind: 'lon', f: lf, tf })
          sb.circle('dynamic', timeX(tf, tf.t0 + 400 + s), lonY(lf, 81.25), 2, 'dot', { frame: { name: 'F', v: 81.25, t: tf.t0 + 400 } })
        } else if (frame === 'F5y') {
          sb.frame('F', { kind: 'lon', f: lf, tf })
          sb.circle('dynamic', timeX(tf, tf.t0 + 400), lonY(lf, 81.25 + off), 2, 'dot', { frame: { name: 'F', v: 81.25, t: tf.t0 + 400 } })
        } else if (frame === 'F6') {
          sb.frame('F', { kind: 'ruler', f: rf })
          sb.line('static', [rulerX(rf, 13 + off), 0], [rulerX(rf, 13 + off), 10], 'tick', { frame: { name: 'F', v: 13 } })
        } else {
          sb.frame('F', { kind: 'radial', f: radial, cx: 100, cy: 100 })
          sb.circle('dynamic', 100 + radialR(radial, radial.t0 + 100 + s), 100, 2, 'dot', { frame: { name: 'F', v: radial.t0 + 100 } })
        }
      }, 1200, 400)
    const cases: [Parameters<typeof one>[0], number][] = [
      ['F1', ANGLE_TOLERANCE_DEG],
      ['F2', ANGLE_TOLERANCE_DEG],
      ['F3', ANGLE_TOLERANCE_DEG],
      ['F5y', ANGLE_TOLERANCE_DEG],
      ['F6', ANGLE_TOLERANCE_DEG],
      ['F4', TIME_TOLERANCE_SEC],
      ['F5x', TIME_TOLERANCE_SEC],
      ['R', TIME_TOLERANCE_SEC],
    ]
    for (const [frame, tol] of cases) {
      // within the bound (90 % of it, clear of the float's rounding at 120 years over 1100 px): read, and passing
      const within = auditScene(one(frame, 0.9 * tol))
      expect(within.frames['F']!.marks, frame).toBe(1)
      expect(auditPasses(within), `${frame} at 0.9 × its bound: ${within.problems.join('; ')}`).toBe(true)
      // just over it (10 % over), and far over (the probe's 5° and one day): a problem naming the frame, and a failure
      for (const k of [1.1, frame === 'F4' || frame === 'F5x' || frame === 'R' ? 86400 : 500]) {
        const over = auditScene(one(frame, k * tol))
        expect(over.frames['F']!.marks, frame).toBe(1)
        expect(over.problems, `${frame} at ${k} × its bound`).toEqual([expect.stringMatching(/^frame F: a (line|circle) \(\.[\w-]+\) is drawn [\d.e+-]+(°| s) from its (value|instant) \(> (0\.01°|1 s)\)$/)])
        expect(auditPasses(over), `${frame} at ${k} × its bound`).toBe(false)
      }
    }
  })

  it('a mark its frame cannot read fails (never skipped)', () => {
    const a = auditScene(
      scene((sb) => {
        sb.frame('F1', { kind: 'circle', f: sky })
        sb.sector('static', 100, 100, 40, 60, 0, 30, 'wedge', { frame: { name: 'F1', v: 0 } })
      }),
    )
    expect(a.frames['F1']).toMatchObject({ marks: 0, unread: 1 })
    expect(a.problems).toContain('frame F1: a sector (.wedge) cannot be read: it has no point to read')
    expect(auditPasses(a)).toBe(false)
  })

  it('a mark that reads as NaN (a degenerate frame) fails, and never hides in the maximum', () => {
    const a = auditScene(
      scene((sb) => {
        sb.frame('F6', { kind: 'ruler', f: { x0: 0, P: 0 } })
        sb.line('static', [0, 0], [0, 10], 'tick', { frame: { name: 'F6', v: 3 } })
      }),
    )
    expect(a.frames['F6']).toMatchObject({ marks: 0, unread: 1 })
    expect(a.angleErrMax).toBe(0)
    expect(a.problems).toContain('frame F6: a line (.tick) cannot be read: it reads as NaN')
    expect(auditPasses(a)).toBe(false)
  })

  it('F5 is read on both axes at every vertex: a strand drawn an hour late is an hour wrong; one wrong interior vertex is caught', () => {
    const strand = lonStrandPath(lf, tf, STRAND)
    // the strand as drawn for instants an hour late, registered for the engine's
    const late = lonStrandPath(
      lf,
      tf,
      STRAND.map((p) => ({ ...p, t: p.t + 1 / 24 })),
    )
    const r = readFrames(
      scene((sb) => {
        sb.frame('F5', { kind: 'lon', f: lf, tf })
        sb.path('static', late.pieces, 'strand', { frame: { name: 'F5', path: strand.path } })
      }),
    )
    expect(r.frames['F5']).toMatchObject({ marks: 1, unread: 0 })
    expect(r.frames['F5']!.timeErrMax).toBeCloseTo(3600, 0)
    expect(r.timeErrMax).toBeCloseTo(3600, 0)
    // read, and failed: an hour from its instants (T-TIME), though no step lists the strand
    expect(r.problems).toEqual([expect.stringMatching(/^frame F5: a path \(\.strand\) is drawn 3600\.\d+ s from its instant \(> 1 s\)$/)])
    // its longitudes are right: the reading of y alone would have passed it
    expect(r.angleErrMax).toBeLessThan(1e-9)
    // one interior vertex half a degree off (the first is right: the reading of the first point alone would pass it)
    const wrong = strand.pieces.map((piece, i) => piece.map(([x, y], j): [number, number] => (i === 0 && j === 1 ? [x, y - 0.5 * lf.k] : [x, y])))
    const w = readFrames(
      scene((sb) => {
        sb.frame('F5', { kind: 'lon', f: lf, tf })
        sb.path('static', wrong, 'strand', { frame: { name: 'F5', path: strand.path } })
      }),
    )
    expect(w.frames['F5']!.errMax).toBeCloseTo(0.5, 9)
    expect(w.frames['F5']!.timeErrMax).toBeLessThan(0.001)
    expect(w.problems).toEqual([expect.stringMatching(/^frame F5: a path \(\.strand\) is drawn 0\.5\d*° from its value \(> 0\.01°\)$/)])
  })

  it('an F5 mark without its instant, or a path whose values do not match its vertices, is unread', () => {
    const strand = lonStrandPath(lf, tf, STRAND)
    const a = auditScene(
      scene((sb) => {
        sb.frame('F5', { kind: 'lon', f: lf, tf })
        sb.circle('dynamic', timeX(tf, tf.t0 + 10), lonY(lf, 80), 2, 'dot', { frame: { name: 'F5', v: 80 } })
        sb.path('static', strand.pieces, 'strand', { frame: { name: 'F5', path: strand.path.slice(1) } })
        sb.line('static', [0, 0], [10, 0], 'tick', { frame: { name: 'F5', path: [[{ v: 80, t: tf.t0 }]] } })
        // one value for a whole strand: its vertices stand for many longitudes and no instant
        sb.path('static', strand.pieces, 'strand', { frame: { name: 'F5', v: 77.7 } })
      }, 1200, 400),
    )
    expect(a.frames['F5']).toMatchObject({ marks: 0, unread: 4 })
    expect(a.problems).toEqual([
      'frame F5: a path (.strand) cannot be read: its 6 vertex values do not match its pieces one for one',
      'frame F5: a line (.tick) cannot be read: it names vertex values but is not a path',
      'frame F5: a path (.strand) cannot be read: it names no instant (an F5 mark stands for an instant and a longitude)',
      'frame F5: a circle (.dot) cannot be read: it names no instant (an F5 mark stands for an instant and a longitude)',
      'frame F5: 4 unread',
    ])
    expect(auditPasses(a)).toBe(false)
  })

  it('a mark naming a frame the scene does not register fails', () => {
    const a = auditScene(scene((sb) => sb.line('static', [0, 0], [10, 0], 'tick', { frame: { name: 'F9', v: 1 } })))
    expect(a.problems).toContain('a line (.tick) names the frame F9, which the scene does not register')
    expect(auditPasses(a)).toBe(false)
  })
})

// The e2e's helpers (test/e2e/lib/instruments.mjs, plain JS): imported at run time, typed here.
type ReadingErr = { deg?: number; sec?: number; got: number; t?: number } | null
interface E2eMark {
  key: string | null
  points: [number, number][] | null
}
/** The drawing as `switchRun` reads it (test/e2e/lib/instruments.mjs `standsWhereItStood`). */
interface Standing {
  marks: string[]
  strokes: { id: string; key: string; ux: number; uy: number; c: number; spans: [number, number][] }[]
  texts: number[][]
}
interface E2e {
  p95: (xs: readonly number[]) => number
  valueOf: (def: SceneFrame, p: readonly [number, number]) => number
  thetaOf: (f: CircleFrame, v: number) => number
  readingError: (def: SceneFrame, expected: number | { t: number; lon: number }, p: readonly [number, number]) => ReadingErr
  pathVertices: (d: string) => [number, number][][] | null
  frameProblems: (def: SceneFrame, marks: readonly E2eMark[], o: { values?: Record<string, number | { t: number; lon: number }>; lonAt?: Record<string, (t: number) => number>; tol: number; tolSec?: number }) => string[]
  standsWhereItStood: (before: Standing, after: Standing) => string[]
}
let E: E2e
let e2eP95: E2e['p95']
beforeAll(async () => {
  E = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as E2e
  e2eP95 = E.p95
})

describe("the e2e's readings agree with the kit's (INSTRUMENTS §1.2, written twice)", () => {
  const frames: CircleFrame[] = [
    { kind: 'sky', cx: 100, cy: 100, orientation: 'lagna-left', direction: 'anticlockwise', asc: 123.456 },
    { kind: 'sky', cx: 100, cy: 100, orientation: 'aries-top', direction: 'clockwise', asc: 0 },
    { kind: 'sun', cx: 100, cy: 100, direction: 'clockwise', sun: 271.75 },
    { kind: 'sun', cx: 100, cy: 100, direction: 'anticlockwise', sun: 3.5 },
    { kind: 'count', cx: 100, cy: 100, direction: 'anticlockwise', reference: 'Lagna' },
    { kind: 'count', cx: 100, cy: 100, direction: 'clockwise', reference: 'Lagna' },
  ]

  it('thetaOf is the kit’s circleTheta for every circular frame', () => {
    for (const f of frames)
      for (const v of f.kind === 'count' ? [1, 1.5, 4, 7.25, 12, 12.999] : [0, 0.001, 45.5, 123.456, 180, 271.75, 359.999])
        expect(Math.abs(((E.thetaOf(f, v) - circleTheta(f, v) + 540) % 360) - 180), `${f.kind} ${v}`).toBeLessThan(1e-9)
  })

  it('F3: a count drawn a hair before the frame’s start reads 0.99999 and is no error; 0.2° off is 0.2°, as the kit reads it', () => {
    const f = frames[4]!
    const def: SceneFrame = { kind: 'circle', f }
    const at = (dTheta: number): [number, number] => {
      const [x, y] = polar(f.cx, f.cy, 50, circleTheta(f, 1) + dTheta)
      return [x, y]
    }
    // the frame's start, 1e-9° before it in the drawing's sense (the angle a mark at k = 1 lands at after rounding)
    const seam = at(f.direction === 'anticlockwise' ? 1e-9 : -1e-9)
    expect(E.valueOf(def, seam)).toBeGreaterThan(0.5)
    expect(E.valueOf(def, seam)).toBeLessThan(1)
    const r = E.readingError(def, 1, seam)!
    expect(r.deg!).toBeLessThan(1e-6)
    expect(r.deg!).toBeCloseTo(angleError(f, 1, circleTheta(f, 1) + 1e-9), 9)
    const off = E.readingError(def, 1, at(0.2))!
    expect(off.deg!).toBeCloseTo(0.2, 9)
    expect(off.deg!).toBeCloseTo(angleError(f, 1, circleTheta(f, 1) + 0.2), 9)
    // k = 12 drawn 0.2° on, past the frame's end: 0.2°, never 11 counts
    expect(E.readingError(def, 12, polar(f.cx, f.cy, 50, circleTheta(f, 12) - 0.2))!.deg!).toBeCloseTo(0.2, 9)
    // a frame's problems at 0.01°: the seam's mark passes, the 0.2° mark fails
    expect(E.frameProblems(def, [{ key: 'k1', points: [seam] }], { values: { k1: 1 }, tol: 0.01 })).toEqual([])
    expect(E.frameProblems(def, [{ key: 'k1', points: [at(0.2)] }], { values: { k1: 1 }, tol: 0.01 })).toHaveLength(1)
  })

  const tf: TimeFrame = { x0: 10, W: 1100, t0: 2451545.0, t1: 2451545.0 + 120 * 365.25 }
  const lf: LonFrame = { yRef: 200, k: 2, lonRef: 80 }
  const def: SceneFrame = { kind: 'lon', f: lf, tf }
  /** A body moving 0.5° a day from 70° (so a day late is half a degree). */
  const lonAt = (t: number): number => (((70 + 0.5 * (t - tf.t0)) % 360) + 360) % 360
  const SAMPLES = Array.from({ length: 41 }, (_, i) => ({ t: tf.t0 + i * 10, lon: lonAt(tf.t0 + i * 10) }))
  const marksOf = (pieces: readonly (readonly [number, number])[][]): E2eMark[] => [{ key: 'Ma', points: E.pathVertices(piecesD(pieces))!.flat() }]

  it('F5: a point is checked on both axes; a strand at every vertex against the engine’s longitude at its instant', () => {
    const p: [number, number] = [timeX(tf, tf.t0 + 100), lonY(lf, lonAt(tf.t0 + 100))]
    expect(E.frameProblems(def, [{ key: 'Ma', points: [p] }], { values: { Ma: { t: tf.t0 + 100, lon: lonAt(tf.t0 + 100) } }, tol: 1e-6 })).toEqual([])
    // the right longitude an hour late: caught on the time axis
    const late = E.frameProblems(def, [{ key: 'Ma', points: [p] }], { values: { Ma: { t: tf.t0 + 100 - 1 / 24, lon: lonAt(tf.t0 + 100) } }, tol: 1e-6 })
    expect(late).toHaveLength(1)
    expect(Number(/\(([\d.]+) s > 1 s\)$/.exec(late[0]!)![1])).toBeCloseTo(3600, 1)
    // a bare number for an F5 point: no reading
    expect(E.frameProblems(def, [{ key: 'Ma', points: [p] }], { values: { Ma: 80 }, tol: 1e-6 })).toHaveLength(1)
    // the strand as the kit draws it, through the e2e's own path reading: every vertex holds (the seam points included)
    const strand = lonStrandPath(lf, tf, SAMPLES)
    expect(strand.pieces.length).toBeGreaterThan(1)
    expect(E.frameProblems(def, marksOf(strand.pieces), { lonAt: { Ma: lonAt }, tol: 1e-6 })).toEqual([])
    // drawn a day late: every vertex half a degree off
    const dayLate = lonStrandPath(
      lf,
      tf,
      SAMPLES.map((s) => ({ ...s, t: s.t + 1 })),
    )
    const bad = E.frameProblems(def, marksOf(dayLate.pieces), { lonAt: { Ma: lonAt }, tol: 1e-6 })
    expect(bad.length).toBeGreaterThan(30)
    // one interior vertex off by 0.2°, the first right
    const one = strand.pieces.map((piece, i) => piece.map(([x, y], j): [number, number] => (i === 0 && j === 2 ? [x, y - 0.2 * lf.k] : [x, y])))
    const w = E.frameProblems(def, marksOf(one), { lonAt: { Ma: lonAt }, tol: 1e-6 })
    expect(w).toHaveLength(1)
    // 0.2° less the second the instant read from x is allowed (0.5° a day: 0.0000058°)
    expect(Number(/^Ma: the vertex at [\d.]+ reads [\d.]+, ([\d.]+)° from the engine's/.exec(w[0]!)![1])).toBeCloseTo(0.2 - 0.5 / 86400, 9)
  })

  it('F5: a strand vertex outside the frame’s window, an undrawn key and an unread mark each fail', () => {
    const outside: [number, number] = [timeX(tf, tf.t1 + 2), lonY(lf, lonAt(tf.t1 + 2))]
    expect(E.frameProblems(def, [{ key: 'Ma', points: [outside] }], { lonAt: { Ma: lonAt }, tol: 1e-6 })).toEqual([expect.stringMatching(/^Ma: a vertex at [\d.]+ lies outside the frame's window$/)])
    expect(E.frameProblems(def, [{ key: 'Ma', points: null }], { lonAt: { Me: lonAt }, tol: 1e-6 })).toEqual(['1 unread', 'Me not drawn'])
  })

  it('pathVertices reads the kit’s piecesD at full precision, every piece; a path with arcs has no point to read', () => {
    expect(E.pathVertices(piecesD([[[10, 20], [30.123456789, 1e-7]], [[5, 6], [7, 8]]]))).toEqual([
      [
        [10, 20],
        [30.123456789, 1e-7],
      ],
      [
        [5, 6],
        [7, 8],
      ],
    ])
    expect(E.pathVertices(piecesD([[[1, 2], [3, 4], [5, 6]]], true))).toEqual([
      [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
    ])
    expect(E.pathVertices('M10 20A5 5 0 0 1 30 40')).toBeNull()
    expect(E.pathVertices('M10 20L30')).toBeNull()
    expect(E.pathVertices('')).toBeNull()
  })

  it('the view switch’s "nothing moved": every element that stood before stands after (added ones are free; a moved one is named)', () => {
    // marks by their signature, a multiset; straight strokes by their line, as the stretches the strokes of one class on
    // it ink (SCOPE C61, C76: e2eHelpers.test.ts holds the knock-out)
    const tick = (lo: number, hi: number, c = 1) => ({ id: 'line.inst-tk', key: `0.0000 1.0000 ${c.toFixed(2)}`, ux: 0, uy: 1, c, spans: [[lo, hi]] as [number, number][] })
    const before: Standing = { marks: ['text 10 20 start', 'circle 4,4 2×2', 'circle 4,4 2×2'], strokes: [tick(0, 9), tick(0, 9, 3)], texts: [] }
    const added: Standing = { marks: [...before.marks, 'rect.inst-seg-a 0.00 0.00 5.00 5.00'], strokes: [...before.strokes, tick(0, 9, 2)], texts: [] }
    expect(E.standsWhereItStood(before, added)).toEqual([])
    // a circle moved half a pixel, the tick at 3 moved off its line, the tick at 1 grown 3 px
    expect(E.standsWhereItStood(before, { marks: ['text 10 20 start', 'circle 4,4 2×2', 'circle 4.5,4 2×2'], strokes: [tick(0, 12), tick(0, 9, 3.5)], texts: [] })).toEqual([
      'circle 4,4 2×2',
      'line.inst-tk on 0.0000 1.0000 1.00, 9.00–12.00 inked anew',
      'line.inst-tk on 0.0000 1.0000 3.00, 0.00–9.00 no longer inked',
    ])
    expect(E.standsWhereItStood(before, { marks: [], strokes: [], texts: [] })).toEqual([
      ...before.marks,
      'line.inst-tk on 0.0000 1.0000 1.00, 0.00–9.00 no longer inked',
      'line.inst-tk on 0.0000 1.0000 3.00, 0.00–9.00 no longer inked',
    ])
  })
})

describe('the registry (A7)', () => {
  const g = globalThis as unknown as { window?: { __verify?: { instruments: Record<string, InstrumentVerify> } } }
  afterEach(() => {
    delete g.window
  })

  it('does nothing without a window', () => {
    const a = auditScene(scene(() => undefined))
    expect(() => registerInstrument('x', a, { nodes: 1, problems: [], frames: {}, noon: null })).not.toThrow()
    expect(() => recordFrame('x', 3)).not.toThrow()
    expect(() => markPending('x')).not.toThrow()
  })

  it('an entry is made at the commit, pending and not passing, until its audits register', () => {
    g.window = {}
    markPending('demo')
    const reg = g.window.__verify!.instruments
    expect(reg['demo']).toMatchObject({ pending: true, problems: [NOT_AUDITED], frameMs: [], frameCount: 0, firstPaintMs: null, noon: null })
    expect(auditPasses(reg['demo']!)).toBe(false)
    const s = scene((sb) => sb.frame('F6', { kind: 'ruler', f: { x0: 0, P: 300 } }))
    const noon = { ends: ['Cn 16°28′'], values: [{ graha: 'Mo' as const, format: 'D°MM′ in sign' as const, text: '22°10′' }], instants: [] }
    registerInstrument('demo', auditScene(s), { nodes: 12, problems: [], frames: s.frames, noon })
    expect(reg['demo']).toMatchObject({ pending: false, problems: [], nodes: 12, noon })
    expect(auditPasses(reg['demo']!)).toBe(true)
    // the next scene's commit: pending again, the last audit's figures kept beside the problem
    markPending('demo')
    expect(reg['demo']).toMatchObject({ pending: true, problems: [NOT_AUDITED], nodes: 12 })
    markPending('demo')
    expect(reg['demo']!.problems).toEqual([NOT_AUDITED])
  })

  it('frame times and first paint recorded before the first audit make the entry; a register keeps them', () => {
    g.window = {}
    recordFirstPaint('demo', 40, 'mount')
    for (let i = 1; i <= 20; i++) recordFrame('demo', i)
    const reg = g.window.__verify!.instruments
    expect(reg['demo']).toMatchObject({ pending: true, firstPaintMs: 40, firstPaintFrom: 'mount' })
    const seq = reg['demo']!.firstPaintSeq
    expect(seq).toBeGreaterThan(0)
    const s = scene((sb) => sb.frame('F6', { kind: 'ruler', f: { x0: 0, P: 300 } }))
    const a = auditScene(s)
    registerInstrument('demo', a, { nodes: 12, problems: ['tnum: “1”'], frames: s.frames, noon: null })
    expect(reg['demo']).toMatchObject({ nodes: 12, problems: ['tnum: “1”'], firstPaintMs: 40, frameDefs: { F6: { kind: 'ruler' } }, pending: false })
    recordFirstPaint('demo', 90, 'show')
    registerInstrument('demo', a, { nodes: 14, problems: [], frames: s.frames, noon: null })
    expect(reg['demo']).toMatchObject({ firstPaintMs: 40, firstPaintFrom: 'mount', firstPaintSeq: seq })
    // a drawing that does not say which it was: not said (null), a newer paint on the page
    recordFirstPaint('other', 12)
    expect(reg['other']).toMatchObject({ firstPaintMs: 12, firstPaintFrom: null, firstPaintSeq: seq + 1 })
    delete reg['other']
    expect(reg['demo']!.frameMs).toHaveLength(20)
    expect(reg['demo']!.nodes).toBe(14)
    expect(e2eP95(reg['demo']!.frameMs)).toBe(19)
    for (let i = 0; i < FRAME_WINDOW + 50; i++) recordFrame('demo', 1)
    expect(reg['demo']!.frameMs).toHaveLength(FRAME_WINDOW)
    // the count never stops: past the window the list's length no longer moves, the count does (IK.md §7)
    expect(reg['demo']!.frameCount).toBe(20 + FRAME_WINDOW + 50)
    recordFrame('demo', 7)
    expect(reg['demo']!.frameMs).toHaveLength(FRAME_WINDOW)
    expect(reg['demo']!.frameCount).toBe(20 + FRAME_WINDOW + 51)
    // a register keeps the count, as it keeps the times
    registerInstrument('demo', a, { nodes: 14, problems: [], frames: s.frames, noon: null })
    expect(reg['demo']!.frameCount).toBe(20 + FRAME_WINDOW + 51)
    unregisterInstrument('demo')
    expect(reg['demo']).toBeUndefined()
  })

  it('keeps the last 600 view requests the cache sends, each with its page-clock instant and label', () => {
    expect(() => recordViewRequest('vimshottari', 5)).not.toThrow()
    g.window = {}
    recordViewRequest('vimshottari', 12.5)
    const v = g.window as unknown as { __verify: { viewRequests: { at: number; label: string }[] } }
    expect(v.__verify.viewRequests).toEqual([{ at: 12.5, label: 'vimshottari' }])
    for (let i = 0; i < FRAME_WINDOW + 10; i++) recordViewRequest(`r${i}`, i)
    expect(v.__verify.viewRequests).toHaveLength(FRAME_WINDOW)
    expect(v.__verify.viewRequests[0]).toEqual({ at: 10, label: 'r10' })
  })

  it('keeps the last 600 series a view read from entries it did not ask, each with the instant its entry was sent', () => {
    expect(() => recordViewHit('vimshottari', 5, 1)).not.toThrow()
    g.window = {}
    recordViewHit('vimshottari', 12.5, 3)
    const v = g.window as unknown as { __verify: { viewHits: { at: number; label: string; sentAt: number }[] } }
    expect(v.__verify.viewHits).toEqual([{ at: 12.5, label: 'vimshottari', sentAt: 3 }])
    for (let i = 0; i < FRAME_WINDOW + 10; i++) recordViewHit(`r${i}`, i, 0)
    expect(v.__verify.viewHits).toHaveLength(FRAME_WINDOW)
  })

  it('keeps the tab’s shared selection and hover as a card of each instrument last saw them, as JSON', () => {
    expect(() => recordShared('karaka', null, null)).not.toThrow()
    g.window = {}
    recordShared('karaka', { kind: 'planet', id: 'Su' }, null)
    const v = g.window as unknown as { __verify: { shared: Record<string, { selection: string; hover: string }> } }
    expect(v.__verify.shared['karaka']).toEqual({ selection: '{"kind":"planet","id":"Su"}', hover: 'null' })
    recordShared('karaka', null, { kind: 'planet', id: 'Mo' })
    expect(v.__verify.shared['karaka']).toEqual({ selection: 'null', hover: '{"kind":"planet","id":"Mo"}' })
  })

  it('the e2e p95 is the nearest rank, and an empty sample is an error, never 0 ms', () => {
    expect(() => e2eP95([])).toThrow('the p95 of an empty sample')
    expect(e2eP95([5])).toBe(5)
    expect(e2eP95(Array.from({ length: 100 }, (_, i) => i + 1))).toBe(95)
  })
})
