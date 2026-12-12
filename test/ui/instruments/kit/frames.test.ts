/**
 * Instrument frames (INSTRUMENTS §1.2, INSTRUMENTS-PORT §4.3, §4.11 "frames"): F2 `sunTheta` and F3 `countTheta` in
 * model/wheel.ts against hand values in both directions; kit/frames.ts: the direction rule (I2), circular readings, F4
 * at full precision over 120 years, F5's wrap seam, F6, the radial time frame and the captions.
 *
 * The hand values: SVG angles are clockwise-positive on screen with 0° at three o'clock, so the top is −90°, the left
 * (nine o'clock) is 180° (≡ −180°) and the right is 0°. On an anticlockwise wheel (North, East) a body 90° east of the
 * Sun stands at nine o'clock; on a clockwise wheel (South) at three o'clock. House 4 counted from the reference is a
 * quarter turn from it, house 7 opposite it, house 10 three quarters round.
 */
import { describe, expect, it } from 'vitest'
import { countTheta, sunTheta, wheelTheta } from '../../../../src/renderer/src/model/wheel'
import {
  FRAME_CAPTION,
  angleAt,
  angleError,
  circleCaption,
  circlePoint,
  circleTheta,
  circleValueAt,
  countTheta as kitCountTheta,
  lonCaption,
  lonStrandPath,
  lonY,
  lonYInv,
  rFull,
  radialR,
  radialRInv,
  resolveDirection,
  rulerX,
  rulerXInv,
  scaleText,
  secondsPerPx,
  sunTheta as kitSunTheta,
  timeCaption,
  timeX,
  timeXInv,
  wheelTheta as kitWheelTheta,
  wrap180,
  type CircleFrame,
  type LonFrame,
  type RadialTimeFrame,
  type RulerFrame,
  type TimeFrame,
} from '../../../../src/renderer/src/instruments/kit/frames'

/** An SVG angle reduced to (−180, 180], so hand values compare whatever turn they are written in. */
const norm = (t: number): number => {
  const x = (((t + 180) % 360) + 360) % 360 - 180
  return x === -180 ? 180 : x
}

describe('F2 sunTheta (Sun at the top)', () => {
  it('puts the Sun itself (e = 0) at the top in both directions', () => {
    expect(sunTheta(0, 'anticlockwise')).toBe(-90)
    expect(sunTheta(0, 'clockwise')).toBe(-90)
  })

  it('anticlockwise: east of the Sun turns to the left, west to the right; opposition at the bottom', () => {
    expect(norm(sunTheta(90, 'anticlockwise'))).toBe(180) // nine o'clock
    expect(norm(sunTheta(-90, 'anticlockwise'))).toBe(0) // three o'clock
    expect(norm(sunTheta(-180, 'anticlockwise'))).toBe(90) // six o'clock
    expect(norm(sunTheta(30, 'anticlockwise'))).toBe(-120)
    expect(norm(sunTheta(-45, 'anticlockwise'))).toBe(-45)
  })

  it('clockwise: the mirror image', () => {
    expect(norm(sunTheta(90, 'clockwise'))).toBe(0)
    expect(norm(sunTheta(-90, 'clockwise'))).toBe(180)
    expect(norm(sunTheta(-180, 'clockwise'))).toBe(90)
    expect(norm(sunTheta(30, 'clockwise'))).toBe(-60)
    expect(norm(sunTheta(-45, 'clockwise'))).toBe(-135)
  })

  it('turns the way the sky frame turns: F2 is F1 rotated so that the Sun is at the top', () => {
    for (const dir of ['anticlockwise', 'clockwise'] as const) {
      for (const sun of [0, 47.5, 183.25, 359]) {
        for (const lon of [0, 12.5, 90, 200, 359.75]) {
          const e = (((lon - sun + 180) % 360) + 360) % 360 - 180
          const rotated = wheelTheta(lon, 'aries-top', dir) - wheelTheta(sun, 'aries-top', dir) - 90
          expect(norm(sunTheta(e, dir)), `${dir} λ ${lon} λ☉ ${sun}`).toBeCloseTo(norm(rotated), 12)
        }
      }
    }
  })
})

describe('F3 countTheta (the reference at the top, k = 1)', () => {
  it('k = 1 is the reference itself, at the top, in both directions', () => {
    expect(countTheta(1, 'anticlockwise')).toBe(-90)
    expect(countTheta(1, 'clockwise')).toBe(-90)
  })

  it('anticlockwise: 4 at nine o’clock, 7 at the bottom, 10 at three o’clock', () => {
    expect(norm(countTheta(2, 'anticlockwise'))).toBe(-120)
    expect(norm(countTheta(4, 'anticlockwise'))).toBe(180)
    expect(norm(countTheta(7, 'anticlockwise'))).toBe(90)
    expect(norm(countTheta(10, 'anticlockwise'))).toBe(0)
    expect(norm(countTheta(12, 'anticlockwise'))).toBe(-60)
  })

  it('clockwise: 4 at three o’clock, 7 at the bottom, 10 at nine o’clock', () => {
    expect(norm(countTheta(2, 'clockwise'))).toBe(-60)
    expect(norm(countTheta(4, 'clockwise'))).toBe(0)
    expect(norm(countTheta(7, 'clockwise'))).toBe(90)
    expect(norm(countTheta(10, 'clockwise'))).toBe(180)
    expect(norm(countTheta(12, 'clockwise'))).toBe(-120)
  })

  it('steps exactly 30° per house the way the wheel turns, and 13 is 1 again', () => {
    for (let k = 1; k <= 12; k++) {
      expect(countTheta(k + 1, 'anticlockwise') - countTheta(k, 'anticlockwise')).toBe(-30)
      expect(countTheta(k + 1, 'clockwise') - countTheta(k, 'clockwise')).toBe(30)
    }
    expect(norm(countTheta(13, 'anticlockwise'))).toBe(norm(countTheta(1, 'anticlockwise')))
    expect(norm(countTheta(13, 'clockwise'))).toBe(norm(countTheta(1, 'clockwise')))
  })
})

// ---------------------------------------------------------------------------------------------- kit/frames.ts

describe('kit frames: direction (I2), circular readings, F4–F6, radial time, captions', () => {
  it('the direction follows the chart style unless set: South clockwise, North and East anticlockwise', () => {
    expect(resolveDirection('south', 'auto')).toBe('clockwise')
    expect(resolveDirection('north', 'auto')).toBe('anticlockwise')
    expect(resolveDirection('east', 'auto')).toBe('anticlockwise')
    expect(resolveDirection('south', 'anticlockwise')).toBe('anticlockwise')
    expect(resolveDirection('north', 'clockwise')).toBe('clockwise')
  })

  it('re-exports the one F1–F3 implementation of model/wheel.ts', () => {
    expect(kitWheelTheta).toBe(wheelTheta)
    expect(kitSunTheta).toBe(sunTheta)
    expect(kitCountTheta).toBe(countTheta)
  })

  it('a circular frame reads back every value it places (F1 both orientations, F2, F3), in both directions', () => {
    for (const direction of ['anticlockwise', 'clockwise'] as const) {
      const frames: CircleFrame[] = [
        { kind: 'sky', cx: 0, cy: 0, orientation: 'aries-top', direction, asc: 0 },
        { kind: 'sky', cx: 0, cy: 0, orientation: 'lagna-left', direction, asc: 101.25 },
        { kind: 'sun', cx: 0, cy: 0, direction, sun: 243.5 },
      ]
      for (const f of frames)
        for (const v of [0, 0.004, 13.3333, 101.25, 179.99, 180, 300.5, 359.999]) {
          const back = circleValueAt(f, circleTheta(f, v))
          expect(Math.abs(wrap180(back - v)), `${f.kind} ${direction} ${v}`).toBeLessThan(1e-9)
          const [x, y] = circlePoint(f, v, 120)
          expect(angleError(f, v, angleAt(0, 0, x, y))).toBeLessThan(1e-9)
        }
      const count: CircleFrame = { kind: 'count', cx: 0, cy: 0, direction, reference: 'Lagna' }
      for (let k = 1; k <= 12; k++) expect(circleValueAt(count, circleTheta(count, k))).toBeCloseTo(k, 9)
    }
  })

  it('F4: timeXInv(rFull(timeX(t))) is within 1 ms of t over a 120-year span (the kit’s written precision)', () => {
    const f: TimeFrame = { x0: 12.5, W: 1100, t0: 2415020.5, t1: 2415020.5 + 120 * 365.25 }
    let worst = 0
    for (let i = 0; i <= 1000; i++) {
      const t = f.t0 + ((f.t1 - f.t0) * i) / 1000 + i * 0.000123
      worst = Math.max(worst, Math.abs(timeXInv(f, rFull(timeX(f, t))) - t) * 86400e3)
    }
    expect(worst).toBeLessThan(1)
    expect(timeX(f, f.t0)).toBe(12.5)
    expect(timeX(f, f.t1)).toBe(1112.5)
    expect(secondsPerPx(f)).toBeCloseTo((120 * 365.25 * 86400) / 1100, 6)
  })

  it('F5: longitude increases upward and reads back; λref ± 180° is the wrap seam', () => {
    const f: LonFrame = { yRef: 300, k: 2, lonRef: 100 }
    expect(lonY(f, 100)).toBe(300)
    expect(lonY(f, 110)).toBe(280) // up
    expect(lonY(f, 90)).toBe(320)
    expect(lonY(f, 280)).toBe(660) // the seam's lower edge (−180)
    for (const lon of [0, 45.5, 99.999, 279.9, 280.1, 359.5]) expect(Math.abs(wrap180(lonYInv(f, lonY(f, lon)) - lon))).toBeLessThan(1e-9)
  })

  it('F5: a strand crossing the seam splits into two pieces that end and start on it, with no vertical jump segment', () => {
    const lf: LonFrame = { yRef: 200, k: 1, lonRef: 100 }
    const tf: TimeFrame = { x0: 0, W: 100, t0: 0, t1: 10 }
    // 278° → 282° over two steps: crosses the seam at 280° (λref + 180°) at t = 5
    const pieces = lonStrandPath(lf, tf, [
      { t: 4, lon: 278 },
      { t: 6, lon: 282 },
      { t: 8, lon: 284 },
    ]).pieces
    expect(pieces).toHaveLength(2)
    expect(pieces[0]).toEqual([
      [40, 22],
      [50, 20], // on the seam at the top edge (λref + 180°)
    ])
    expect(pieces[1]).toEqual([
      [50, 380], // the same instant on the bottom edge (λref − 180°)
      [60, 378],
      [80, 376],
    ])
    for (const p of pieces) for (let i = 1; i < p.length; i++) expect(p[i]![0]).toBeGreaterThan(p[i - 1]![0]) // every segment advances in time
    // a retrograde crossing splits the other way; a strand that stays off the seam is one piece
    expect(lonStrandPath(lf, tf, [{ t: 0, lon: 281 }, { t: 2, lon: 279 }]).pieces.map((p) => p.length)).toEqual([2, 2])
    expect(lonStrandPath(lf, tf, [{ t: 0, lon: 90 }, { t: 2, lon: 95 }, { t: 4, lon: 99 }]).pieces).toHaveLength(1)
  })

  it('F5: a strand registers the instant and longitude of every vertex, piece for piece (samples as given, seam points at the seam)', () => {
    const lf: LonFrame = { yRef: 200, k: 1, lonRef: 100 }
    const tf: TimeFrame = { x0: 0, W: 100, t0: 0, t1: 10 }
    const { pieces, path } = lonStrandPath(lf, tf, [
      { t: 4, lon: 278 },
      { t: 6, lon: 282 },
      { t: 8, lon: 284 },
    ])
    expect(path.map((p) => p.length)).toEqual(pieces.map((p) => p.length))
    expect(path).toEqual([
      [
        { v: 278, t: 4 },
        { v: 280, t: 5 },
      ],
      [
        { v: 280, t: 5 },
        { v: 282, t: 6 },
        { v: 284, t: 8 },
      ],
    ])
    // each vertex drawn where its values place it, on both axes
    pieces.forEach((piece, i) =>
      piece.forEach(([x, y], j) => {
        expect(timeXInv(tf, x)).toBeCloseTo(path[i]![j]!.t!, 9)
        expect(Math.abs(wrap180(lonYInv(lf, y) - path[i]![j]!.v))).toBeLessThan(1e-9)
      }),
    )
  })

  it('F5: a sample exactly on the seam is its piece\'s end or the next piece\'s start once, never a repeated point; a lone point is no piece', () => {
    const lf: LonFrame = { yRef: 200, k: 1, lonRef: 100 }
    const tf: TimeFrame = { x0: 0, W: 100, t0: 0, t1: 10 }
    const noRepeat = (pieces: [number, number][][]): void => {
      for (const p of pieces) {
        expect(p.length).toBeGreaterThanOrEqual(2)
        for (let i = 1; i < p.length; i++) expect(p[i], JSON.stringify(p)).not.toEqual(p[i - 1])
      }
    }
    // prograde onto the seam (280° = λref + 180°) at t = 6, then on past it
    const onto = lonStrandPath(lf, tf, [
      { t: 4, lon: 278 },
      { t: 6, lon: 280 },
      { t: 8, lon: 284 },
    ]).pieces
    noRepeat(onto)
    expect(onto).toEqual([
      [
        [40, 22],
        [60, 20],
      ],
      [
        [60, 380],
        [80, 376],
      ],
    ])
    // retrograde from the seam: 278° is λref + 178°, so the strand leaves the seam on the top edge; the bottom edge's
    // point it was read at (wrap180 gives −180°) is a lone point there, dropped
    const from = lonStrandPath(lf, tf, [
      { t: 4, lon: 280 },
      { t: 6, lon: 278 },
    ]).pieces
    noRepeat(from)
    expect(from).toEqual([
      [
        [40, 20],
        [60, 22],
      ],
    ])
    // retrograde onto the seam then on: the bottom edge's point once, then the top edge's
    const back = lonStrandPath(lf, tf, [
      { t: 4, lon: 282 },
      { t: 6, lon: 280 },
      { t: 8, lon: 278 },
    ]).pieces
    noRepeat(back)
    expect(back).toEqual([
      [
        [40, 378],
        [60, 380],
      ],
      [
        [60, 20],
        [80, 22],
      ],
    ])
    // one sample, or two at one instant and place, draw nothing
    expect(lonStrandPath(lf, tf, [{ t: 4, lon: 90 }]).pieces).toEqual([])
    expect(lonStrandPath(lf, tf, [{ t: 4, lon: 90 }, { t: 4, lon: 90 }]).pieces).toEqual([])
  })

  it('F6 and the radial time frame read back exactly', () => {
    const r: RulerFrame = { x0: 40, P: 600 }
    expect(rulerX(r, 0)).toBe(40)
    expect(rulerX(r, 15)).toBe(340)
    expect(rulerXInv(r, rulerX(r, 27.123))).toBeCloseTo(27.123, 12)
    const rt: RadialTimeFrame = { r0: 60, r1: 190, t0: 2461000.5, t1: 2461384.5 }
    expect(radialR(rt, rt.t0)).toBe(60)
    expect(radialR(rt, rt.t1)).toBe(190)
    const t = 2461123.4567
    expect(Math.abs(radialRInv(rt, rFull(radialR(rt, t))) - t) * 86400).toBeLessThan(1)
  })

  it('captions name each frame; a scale is printed truncated', () => {
    expect(circleCaption({ kind: 'sky', cx: 0, cy: 0, orientation: 'aries-top', direction: 'clockwise', asc: 0 })).toBe('Sky · Meṣa top')
    expect(circleCaption({ kind: 'sky', cx: 0, cy: 0, orientation: 'lagna-left', direction: 'clockwise', asc: 0 })).toBe('Sky · Lagna east')
    expect(circleCaption({ kind: 'sun', cx: 0, cy: 0, direction: 'clockwise', sun: 0 })).toBe('Sun at top')
    expect(circleCaption({ kind: 'count', cx: 0, cy: 0, direction: 'clockwise', reference: 'Candra' })).toBe('from Candra')
    expect(FRAME_CAPTION.ruler).toBe('0–30° in sign')
    expect(timeCaption('IST', 'UTC+05:30')).toBe('Times IST UTC+05:30')
    expect(timeCaption(null, 'UTC−03:00')).toBe('Times UTC−03:00')
    expect(lonCaption('natal Candra')).toBe('Longitude ↑ · centred on natal Candra')
    expect(scaleText(0.7199)).toBe('1 px = 0.71°')
    expect(scaleText(2)).toBe('1 px = 2.00°')
  })
})
