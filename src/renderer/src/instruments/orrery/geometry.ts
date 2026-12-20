/**
 * The Pañcāṅga Orrery's geometry (INSTRUMENTS T1-01 Geometry and Placement; INSTRUMENTS-PORT §6.7, ruling R14;
 * docs/spec/redesign/IN-orrery.md §2): the dial's radii at scale k, the body's column (the dial, the readout's five
 * lines and the legend's two rows) and the frame a mark is placed in. Pure: no DOM, no engine.
 */
import { circleTheta, polar, wrap180, wrap360, type CircleFrame } from '../kit/frames'

/** The ratified radii at k = 1 (R14; the prototype's R0), px from the dial's centre. */
export const R0 = Object.freeze({
  b: 232,
  s: 202,
  sLab: 217,
  n: 166,
  nLab: 184,
  pd: 199,
  yo: 162,
  yi: 146,
  to: 142,
  tLab: 128,
  ti: 113,
  ko: 113,
  ki: 98,
  disc: 22,
  h0: 28,
  h1: 166,
  sunG: 64,
  moonG: 88,
  moonR: 4,
})
export type Radii = { readonly [K in keyof typeof R0]: number }

/** Radii that keep their size at every scale: the Moon hand's body marker (its glyph is a mark, not a ring). */
const R_FIXED: ReadonlySet<keyof typeof R0> = new Set(['moonR'])
/** The pāda ticks stay 3 px long on the band's outer edge at every scale. */
export const PADA_TICK_PX = 3

/** One nakṣatra (13°20′), one pāda (3°20′), one yoga cell on the midpoint ring (6°40′). */
export const NAK_W = 40 / 3
export const PADA_W = 10 / 3
export const YOGA_W = 20 / 3
/** The janma outline stands this far inside its cell's edges (on them it would merge with the current outline). */
export const INSET = 1.5
/** A ring label may move this far off its nominal radius to clear a pāda mark or the Moon hand. */
export const LAB_CAP = 2
/** Within this many degrees of Pūrṇimā both yoga copies bisect the (nearly opposed) hands. */
export const YOGA_BOTH = 3

/**
 * The dial's box at k = 1, and its least scale (T1-01 Placement): the ring labels keep their places at 0.92 (the e2e's
 * `labelsLeft` 0 at 1366 × 768), and the 568 px body of a 900 px window keeps both legend rows there, at k 0.928.
 */
export const DIAL = 480
export const K_MIN = 0.92
/** The readout: five lines at an 18 px pitch, the first line's middle 11 px under the dial's box. */
export const LINES = 5
export const PITCH = 18
export const FIRST = 11
/** The legend's rows: the first 15 px under the last readout line, the second 16 px below it; 7 px of its em box under its middle. */
export const LEG1 = 15
export const LEG2 = 16
const LEG_EM = 7
/** The last readout line's em box under its middle (12 px text) when no legend row is set. */
const LINE_EM = 8

/** The radii at scale k: every radius but the fixed ones × k, the pāda ticks 3 px on the nakṣatra band's outer edge. */
export function radii(k: number): Radii {
  const out = {} as { -readonly [K in keyof typeof R0]: number }
  for (const key of Object.keys(R0) as (keyof typeof R0)[]) out[key] = R_FIXED.has(key) ? R0[key] : R0[key] * k
  out.pd = out.s - PADA_TICK_PX
  return out
}

/** The block under the dial's box for a number of legend rows. */
function under(rows: number): number {
  const lines = FIRST + PITCH * (LINES - 1)
  if (rows === 0) return lines + LINE_EM
  return lines + LEG1 + LEG2 * (rows - 1) + LEG_EM
}

/** The dial's box at scale k: the bezel and the Lagna tick outside it, 1 px spare. */
export function dialBox(k: number): number {
  return Math.round(2 * (R0.b * k + 8))
}

/** The greatest scale (3 decimals) whose dial box fits D px. */
function kOf(d: number): number {
  return Math.floor(((d / 2 - 8) / R0.b) * 1000) / 1000
}

export interface OrrGeom {
  /** The drawing's size: the body's width, and its height or the column's, whichever is greater (a short body scrolls). */
  W: number
  H: number
  /** Whether the column is taller than the body (the drawing scrolls; no line is cut or moved). */
  scroll: boolean
  k: number
  /** Legend rows kept (2, 1 or 0). */
  rows: number
  cx: number
  cy: number
  R: Radii
  /** The readout lines' middles, line 1 first (always five: line 4 is reserved). */
  lines: readonly number[]
  /** The legend rows' middles (as many as `rows`). */
  legend: readonly number[]
}

/**
 * The column in a body W × H (T1-01 Placement): the dial at 480 with the five lines and both legend rows; a shorter
 * body scales the dial down to K_MIN keeping the rows, then drops legend rows (the last first) at K_MIN or more;
 * shorter still, the drawing scrolls at K_MIN with no legend row. Text never scales; a readout line never moves or goes.
 */
export function orrGeometry(W: number, H: number): OrrGeom {
  let pick: { k: number; rows: number } | null = null
  for (let rows = 2; rows >= 0 && pick === null; rows--) {
    const k = Math.min(1, kOf(H - under(rows)))
    if (k >= K_MIN) pick = { k, rows }
  }
  pick ??= { k: K_MIN, rows: 0 }
  const D = dialBox(pick.k)
  const need = D + under(pick.rows)
  const top = Math.max(0, Math.floor((H - need) / 2))
  const lines = Array.from({ length: LINES }, (_, i) => top + D + FIRST + PITCH * i)
  const last = lines[LINES - 1]!
  const legend = Array.from({ length: pick.rows }, (_, i) => last + LEG1 + LEG2 * i)
  return { W, H: Math.max(H, need), scroll: need > H, k: pick.k, rows: pick.rows, cx: W / 2, cy: top + D / 2, R: radii(pick.k), lines, legend }
}

/**
 * The height to give a body of H px so the fold never cuts a line (IN-orrery §1): H where the column fits; where it
 * scrolls (the dial at K_MIN, no legend row), the greatest boundary at or above H, a boundary being the dial box's foot
 * or the middle of the gap between two readout lines; H itself when the dial's box alone is taller.
 */
export function orrFold(H: number): number {
  // the column's heights do not depend on the width
  const g = orrGeometry(DIAL, H)
  if (!g.scroll) return H
  const bounds = [dialBox(g.k), ...g.lines.slice(0, -1).map((y) => y + PITCH / 2)].filter((b) => b <= H)
  return bounds.length ? Math.floor(Math.max(...bounds)) : H
}

/**
 * The dial's frame (Sky ⇄ Sun): the Sky frame F1 turned by `spin` degrees. The Sky view is spin 0; the Sun view turns
 * the whole dial so the Sun hand stands at the top (`sunSpin`); a MORPH draws the frames between. A longitude v is drawn
 * at `circleTheta(sky, v) + spin`.
 */
export interface DialFrame {
  sky: Extract<CircleFrame, { kind: 'sky' }>
  spin: number
}

/** The SVG angle of a longitude in the dial's frame. */
export function dialTheta(f: DialFrame, v: number): number {
  return circleTheta(f.sky, v) + f.spin
}

/** A point of the dial's frame: the longitude v at radius r. */
export function dialPoint(f: DialFrame, v: number, r: number): readonly [number, number] {
  return polar(f.sky.cx, f.sky.cy, r, dialTheta(f, v))
}

/** The longitude at an SVG angle in the dial's frame (the pointer's and the audits' reading). */
export function dialValueAt(f: DialFrame, theta: number): number {
  const s = f.sky.direction === 'anticlockwise' ? -1 : 1
  const v0 = f.sky.orientation === 'aries-top' ? 0 : f.sky.asc
  const base = f.sky.orientation === 'aries-top' ? -90 : 180
  return wrap360(v0 + s * wrap180(theta - f.spin - base))
}

/**
 * The Sun view's turn: the whole dial by −λ☉ in the frame's sense (the Sun hand at the top). In the Lagna-left
 * orientation the turn is from the longitude at the top of the Sky frame, so it is the same rotation measured there.
 */
export function sunSpin(sky: DialFrame['sky'], sun: number): number {
  const s = sky.direction === 'anticlockwise' ? -1 : 1
  const vTop = dialValueAt({ sky, spin: 0 }, -90)
  return -s * wrap360(sun - vTop)
}

/** The kit's circular frame a cold render registers for the audits: F1 in the Sky view, F2 (Sun-locked) in the Sun view. */
export function registeredFrame(f: DialFrame, view: 'sky' | 'sun', sun: number): CircleFrame {
  return view === 'sky' ? f.sky : { kind: 'sun', cx: f.sky.cx, cy: f.sky.cy, direction: f.sky.direction, sun }
}
