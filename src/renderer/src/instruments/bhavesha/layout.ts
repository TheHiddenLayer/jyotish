/**
 * The Bhāveśa Web's layout (T1-08; docs/spec/redesign/IN-bhavesha.md §3): pure functions from the model and a box to
 * the kit's Scene. Frame F3: node k at `countTheta(k)` on a ring of ρ = 0.32 s about the drawing's centre; one thread
 * out of each node to the bhāva its lord occupies (a quadratic Bézier bowed to the centre, κ = 0.55 for houses 4 or
 * more apart, 0.25 for 1–3), its arrowhead's tip on the target's rim; a loop for a lord at home; an exchange's two
 * threads offset ±3.5 px and inked, with the class word on a knock-out chip; a count tag where the lord sits 6th, 8th
 * or 12th from the bhāva; the occupants outside each node along its ray; the corner key. The state (focus, arrivals,
 * follow, the key's focus line) is laid over the base with `SceneBuilder.over`.
 *
 * R12: thread ends on a rim are fanned to slots a 6 px chord apart (4 px where six will not fit), each end moving at
 * most 55° from where its curve meets the rim (75° between neighbouring nodes); the control point moves by the mean of
 * the two end moves and is held in two cones: the tip's tangent within 25° of the line to the target's centre, the
 * departure within 60° of the outward normal. Arrowheads by stroke weight: 5 × 3 on 1 px, 6 × 4 on 1.5 px, 6.5 × 4.5
 * on 2 px.
 */
import type { PlanetId } from '@shared/types'
import { snapStroke } from '../../model/chartScene'
import { countTheta, type WheelDirection } from '../../model/wheel'
import { polar } from '../kit/frames'
import { ASCENT, DESCENT, arcPoints, SceneBuilder, KIT_CLASS, type Box, type Mark, type MeasureFn, type Pt, type Scene } from '../kit/scene'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { FRAME_VARIES, classTitle, exchangeOf, focusLines, frameFirstLines, frameLines, frameTitle, leftClass, leftFrame, leftGrahas, leftKeyLine, leftTag, nodeLabel, type BwModel, type BwWords } from './model'

/** The web's inputs: the model, its words and the count's direction (R-T: South Indian counts clockwise). */
export interface BwInput {
  m: BwModel
  w: BwWords
  dir: WheelDirection
}

/** The chart edge a body width stands for (the slot's s, DESIGN §4.1: 324 at 1440, 270 at 1280). */
export function chartEdge(width: number): number {
  return Math.max(200, Math.min(324, Math.floor(width) - 2))
}

/** The drawing's height under a chart edge: the chart card's stage (s + 2) less the rule line under it (18 + 6). */
export function bodyHeight(s: number): number {
  return s - 22
}

/** The least width the web is drawn at (its card's `data-min-w`). */
export const BW_MIN_W = 218

export const RHO = 0.32
const KAPPA_FAR = 0.55
const KAPPA_NEAR = 0.25
/** An exchange's two threads stand this far either side of their chord. */
const EX_OFFSET = 3.5
/** A thread keeps this far outside the rim of every node it does not join. */
const NODE_CLEAR = 3
/** Arrowheads [length, width] by stroke weight (R12). */
export const HEAD: Readonly<Record<1 | 1.5 | 2, readonly [number, number]>> = { 1: [5, 3], 1.5: [6, 4], 2: [6.5, 4.5] }
/** The loop of a lord at home: its radius, how far it overlaps the rim, and how far it turns off the node's ray. */
const LOOP_R = 7
const LOOP_IN = 2.5
const LOOP_TURN = 50
/** Fan slots: a 6 px chord apart, 4 px where six do not fit; an end moves ≤ 55° (75° between neighbouring nodes). */
const FAN_CHORDS = [6, 4] as const
const END_MOVE = 55
const END_MOVE_NEIGHBOUR = 75
/** The fan keeps to the rim within this many degrees of the line to the centre (a neighbour's end: the second). */
const FAN_ARC = 62
const FAN_ARC_NEIGHBOUR = 88
const TIP_CONE = 25
const START_CONE = 60
/** A count tag: 14 px tall, the ordinal 600 10 px with 3 px either side. */
const TAG_H = 14
const TAG_PAD = 3
/** Where an exchange's class word is tried along the pair, its midpoint first. */
const CHIP_TS = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7]
/** Where a count tag is tried along its thread, nearest t = 0.7 first, then toward its start (never over its head). */
const TAG_TS = [0.7, 0.65, 0.75, 0.6, 0.8, 0.55, 0.85, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2]
const WORD_PX = 10
const OCC_PX = 10
const OCC_GAP = 4
/** Where a block with no place on its node's ray is tried: the ray turned by these (degrees), nearest first. */
const OCC_TURN = [4, -4, 8, -8, 12, -12, 16, -16, 20, -20]
/**
 * A wrapped block's line pitch: its lines' em boxes (ASCENT + DESCENT at 10 px, 12.11 px) 1 px apart or more, the
 * audit's text gap (INSTRUMENTS §1.3), to the half px: 13.5.
 */
const OCC_LINE = Math.ceil(((ASCENT + DESCENT) * OCC_PX + 1) * 2) / 2
/**
 * An occupant block this far or more off its node's rim has its leader (LEAD_MIN from the rim + 1, LEAD_GAP short of
 * the block), so nearer than that it must stand closer to its own rim than to any other mark it could be read with.
 */
const OCC_TIED = 9
/** A leader stops this short of its block; it is drawn only where the block stands this far off the rim. */
const LEAD_GAP = 2
const LEAD_MIN = 6
/**
 * The frame stands where the chart cards' frame stands (ChartView, chartScene `frame`): its 1 px stroke centred PAD in
 * from the drawing's edges, each edge snapped to the device pixel (DESIGN §4.1), so its ink reaches FRAME_INK in (1.5 px
 * at 2x, 2 px at 1x, where the snap puts the centre at 1.5); every word stands inside it.
 */
const FRAME_PAD = 1
const FRAME_INK = 2
/** The corner key: lines 15 px apart, 11.5 px in from the frame's top or bottom, 6 px in from its side. */
const KEY_STEP = 15
const KEY_EDGE_Y = 11.5
const KEY_EDGE_X = 6
const KEY_SWATCH = 22
/** The focus line's swatch: a ring, as the focused node's. */
const FOCUS_SWATCH = 18
/** The Varies rule under the frame's `undetermined` (the kit's SVG form of `.vy`, as `.kx-vy`): VY_DROP under its baseline, VY_W thick. */
const VY_DROP = 3
const VY_W = 1
/** Two key items that share a baseline keep at least this far apart (S17-A3: more than twice swatch-to-words). */
export const KEY_ROW_GAP = 20
/** The frame's words stand this far from every node's rim (the key's other lines 3 px). */
const FRAME_RIM = 6
/**
 * A key line keeps KEY_CLEAR from every graha's block and leader where a corner allows it, else TOK_CLEAR (the
 * prototype's KEY_CLEAR and TOK_CLEAR), so it never reads as a phrase with an occupant on its baseline (`polar Lagna`
 * stood 3.2 px from `Ma`); the other boxes 3 px.
 */
export const KEY_CLEAR = 8
export const TOK_CLEAR = 6
const TOK_GAPS = [KEY_CLEAR, TOK_CLEAR] as const
const KEY_CORNERS = ['bl', 'tl', 'br', 'tr'] as const
type Corner = (typeof KEY_CORNERS)[number]

export interface BwGeom {
  s: number
  w: number
  h: number
  cx: number
  cy: number
  rho: number
  nu: number
  numPx: number
  dir: WheelDirection
  /** Node centres, index 1…12 (index 0 unused). */
  N: readonly Pt[]
  theta: readonly number[]
}

export function geometry(w: number, h: number, dir: WheelDirection): BwGeom {
  const s = chartEdge(w)
  const cx = w / 2
  const cy = h / 2
  const rho = RHO * s
  const big = s >= 297
  const theta = [0, ...Array.from({ length: 12 }, (_, i) => countTheta(i + 1, dir))]
  const N: Pt[] = theta.map((t, i) => (i === 0 ? [cx, cy] : polar(cx, cy, rho, t)))
  return { s, w, h, cx, cy, rho, nu: big ? 11 : 9.5, numPx: big ? 10.5 : 10, dir, N, theta }
}

// ------------------------------------------------------------------------------------------------- vector helpers

const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k]
const len = (a: Pt): number => Math.hypot(a[0], a[1])
const unit = (a: Pt): Pt => {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l]
}
const dirOf = (deg: number): Pt => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
const angOf = (a: Pt): number => (Math.atan2(a[1], a[0]) * 180) / Math.PI
/** The signed difference b − a in (−180, 180]. */
const dAng = (a: number, b: number): number => {
  let d = (((b - a) % 360) + 360) % 360
  if (d > 180) d -= 360
  return d
}
const rotate = (v: Pt, deg: number): Pt => {
  const c = Math.cos((deg * Math.PI) / 180)
  const s = Math.sin((deg * Math.PI) / 180)
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]
}
const quad = (a: Pt, q: Pt, b: Pt, t: number): Pt => {
  const u = 1 - t
  return [u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]]
}
/**
 * The nearest point to `v` in the wedge of half-angle `max` about `axis` (apex at the origin): `v` itself inside it,
 * else its projection on the nearer edge (at least 1 px out). Alternating these projections onto two wedges (convex
 * sets) converges to a point in both where they meet.
 */
function intoCone(v: Pt, axis: Pt, max: number): Pt {
  const d = dAng(angOf(axis), angOf(v))
  if (Math.abs(d) <= max) return v
  const edge = unit(rotate(axis, Math.sign(d) * max))
  return mul(edge, Math.max(1, v[0] * edge[0] + v[1] * edge[1]))
}
const boxDist = (b: Box, p: Pt): number => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1))
/** How far a point stands outside a box on its farther axis: the least g for which the box grown by g holds it. */
export const boxAxisDist = (b: Box, p: Pt): number => Math.max(b.x0 - p[0], 0, p[0] - b.x1, b.y0 - p[1], p[1] - b.y1)
const boxGap = (a: Box, b: Box): number => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1))
const sameRow = (a: Box, b: Box): boolean => a.y0 < b.y1 && b.y0 < a.y1
const inside = (b: Box, f: Box, m: number): boolean => b.x0 >= f.x0 + m && b.y0 >= f.y0 + m && b.x1 <= f.x1 - m && b.y1 <= f.y1 - m
/** The least distance from a polyline to a box (0 where it enters it). */
function lineBoxDist(pts: readonly Pt[], b: Box): number {
  let d = Infinity
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!
    const c = pts[i]!
    for (let k = 0; k <= 8; k++) d = Math.min(d, boxDist(b, [a[0] + ((c[0] - a[0]) * k) / 8, a[1] + ((c[1] - a[1]) * k) / 8]))
  }
  return d
}
/** The least distance from an arrowhead (a closed triangle) to a box: its edges' (0 where it enters the box). */
export function headBoxDist(head: readonly Pt[], b: Box): number {
  return lineBoxDist([...head, head[0]!], b)
}
/** A text's box centred on (x, y): the baseline that centres Inter's em box there, and the box. */
const baselineFor = (cy: number, px: number): number => cy + ((ASCENT - DESCENT) / 2) * px

// ------------------------------------------------------------------------------------------------- the threads

/** A thread as laid out: its ends, control point, the curve's points, its arrowhead, and its words' boxes. */
export interface BwThread {
  x: number
  y: number
  lord: PlanetId
  /** Exchange threads are inked at 1.5 px. */
  weight: 1 | 1.5
  S: Pt
  Q: Pt
  /** The curve's end (the arrowhead's base) and the arrowhead's tip on the target's rim. */
  B: Pt
  E: Pt
  pts: readonly Pt[]
  head: readonly Pt[]
}

/** A lord at home's loop: its centre, the arc's points, its arrowhead and the angle of its tip on the loop. */
export interface BwLoop {
  h: number
  lord: PlanetId
  c: Pt
  pts: readonly Pt[]
  head: readonly Pt[]
  tipDeg: number
  box: Box
}

/** The arrowhead of weight `wt` with its tip at E along the unit direction t. */
export function headAt(E: Pt, t: Pt, wt: 1 | 1.5 | 2): Pt[] {
  const [hl, hw] = HEAD[wt]
  const B = sub(E, mul(t, hl))
  const n: Pt = [-t[1], t[0]]
  return [E, add(B, mul(n, hw / 2)), add(B, mul(n, -hw / 2))]
}

const SAMPLES = 24

/** The curve's points from S through Q to B. */
function curvePts(S: Pt, Q: Pt, B: Pt): Pt[] {
  return Array.from({ length: SAMPLES + 1 }, (_, i) => quad(S, Q, B, i / SAMPLES))
}

interface End {
  node: number
  key: number
  out: boolean
  partner: number
  nat: number
  at: number
}

/**
 * The fan at one node (R12): its ends spread to slots a 6 px chord apart (4 px where six will not fit), each within
 * its move limit and on the inward part of the rim: an end whose partner is not a neighbouring node keeps within
 * FAN_ARC of the line to the centre (beyond it the end would point at a neighbouring node, which its thread would then
 * run over), a neighbour's end within FAN_ARC_NEIGHBOUR; the outward part is the occupants' ray and a loop's. The ends
 * stand in the circular order of their partner nodes. False where no spacing fits: the ends are then held to their limits.
 */
function fan(ends: End[], g: BwGeom): boolean {
  if (ends.length < 2) return true
  const inward = g.theta[ends[0]!.node]! + 180
  const neighbour = (e: End): boolean => Math.abs(e.node - e.partner) === 1 || Math.abs(e.node - e.partner) === 11
  const limit = (e: End): number => (neighbour(e) ? END_MOVE_NEIGHBOUR : END_MOVE)
  const arc = (e: End): number => (neighbour(e) ? FAN_ARC_NEIGHBOUR : FAN_ARC)
  // u: the angle from the line to the centre, in (−180, 180]; the slots in the circular order of the partner nodes
  // (a thread to a nearer node takes the outer slot, so no two cross at the rim), an exchange's two ends by their curves
  const N = g.N[ends[0]!.node]!
  const toward = (e: End): number => dAng(inward, angOf(sub(g.N[e.partner]!, N)))
  const seq = ends.map((e) => ({ e, u: dAng(inward, e.nat), k: toward(e) })).sort((a, b) => a.k - b.k || a.u - b.u)
  let best: number[] | null = null
  for (const chord of FAN_CHORDS) {
    const sep = (2 * Math.asin(chord / 2 / g.nu) * 180) / Math.PI
    const u = seq.map((x) => Math.max(-arc(x.e), Math.min(arc(x.e), x.u)))
    // relax: each pair closer than `sep` is pushed apart about its midpoint, each end held to its arc, until no pair
    // moves (a crowded node whose span is held at one arc converges slowly: Delhi 1950's node 5 at 270, seven ends,
    // was 0.0003° short of its 4 px slots after 200 rounds and counted `fanShort`)
    for (let it = 0; it < 2000; it++) {
      let moved = false
      for (let i = 1; i < u.length; i++) {
        const d = u[i]! - u[i - 1]!
        if (d >= sep - 1e-9) continue
        const push = (sep - d) / 2
        u[i - 1] = Math.max(-arc(seq[i - 1]!.e), u[i - 1]! - push)
        u[i] = Math.min(arc(seq[i]!.e), u[i]! + push)
        moved = true
      }
      if (!moved) break
    }
    best = u
    const spaced = u.every((v, i) => i === 0 || v - u[i - 1]! >= sep - 1e-6)
    if (spaced && seq.every((x, i) => Math.abs(u[i]! - x.u) <= limit(x.e) + 1e-9)) {
      seq.forEach((x, i) => (x.e.at = inward + u[i]!))
      return true
    }
  }
  seq.forEach((x, i) => {
    const d = best![i]! - x.u
    x.e.at = inward + x.u + Math.sign(d) * Math.min(Math.abs(d), limit(x.e))
  })
  return false
}

/** The threads, loops and their geometry (the base's own; the state reads them back). */
export interface BwLayout {
  /** The scene at rest this layout drew (a state, and a follow's motion frame, are laid over it). */
  base: Scene
  g: BwGeom
  threads: ReadonlyMap<number, BwThread>
  loops: ReadonlyMap<number, BwLoop>
  /** The corner key's lines as placed (the state places its focus line clear of them). */
  key: readonly KeyPlaced[]
  /** Every box the key must stay clear of: occupant blocks, words on threads, loops; and the leaders. */
  avoid: readonly Box[]
  /** The occupant blocks (the key keeps KEY_CLEAR, else TOK_CLEAR, from them and from the leaders). */
  tokens: readonly Box[]
  leaders: readonly (readonly Pt[])[]
  tagBoxes: readonly Box[]
  /**
   * Each node's keyboard ring as drawn (its arcs at every RING_STEP), so a state's focus line keeps RING_CLEAR from
   * every ring (IN-bhavesha §6): a state adds no hit target and changes none of the base's (IK.md §4).
   */
  rings: readonly (readonly Pt[])[]
  /** The words' knock-outs on the threads (class-word chips, count tags), drawn again above a state's threads. */
  knocks: readonly { b: Box; cls: 'bw-chip' | 'bw-tag' }[]
  /**
   * What the drawing left out for want of room, in words (SCOPE C21; IN-bhavesha §4): the count tags, the class words,
   * the key's lines, the frame, the blocks of grahas, in that order. The card's note lists them.
   */
  left: readonly string[]
}

const LAYOUTS = new WeakMap<Scene, BwLayout>()

/** The layout a scene (a base, or a state over it) was drawn from (its state and motion read the threads back). */
export function layoutOf(scene: Scene): BwLayout | undefined {
  return LAYOUTS.get(scene)
}

/** The threads of a model at a geometry: fanned ends, cone-held control points, the arrowheads at the tips. */
function threadsOf(m: BwModel, g: BwGeom): { threads: Map<number, BwThread>; fanShort: number } {
  const C: Pt = [g.cx, g.cy]
  interface Raw {
    x: number
    y: number
    lord: PlanetId
    weight: 1 | 1.5
    Q: Pt
    out: End
    in: End
  }
  const raws: Raw[] = []
  const ends = new Map<number, End[]>()
  const push = (e: End): End => {
    if (!ends.has(e.node)) ends.set(e.node, [])
    ends.get(e.node)!.push(e)
    return e
  }
  for (const r of m.rows) {
    if (r.ownHouse) continue
    const x = r.h
    const y = r.lordHouse
    const Nx = g.N[x]!
    const Ny = g.N[y]!
    const apart = Math.min(Math.abs(x - y), 12 - Math.abs(x - y))
    const M = mul(add(Nx, Ny), 0.5)
    let Q = add(M, mul(sub(C, M), apart >= 4 ? KAPPA_FAR : KAPPA_NEAR))
    const ex = exchangeOf(m, x, y) !== null
    if (ex) {
      const t = unit(sub(Ny, Nx))
      Q = add(Q, mul([-t[1], t[0]], EX_OFFSET))
    }
    const out = push({ node: x, key: x, out: true, partner: y, nat: angOf(sub(Q, Nx)), at: 0 })
    const inn = push({ node: y, key: x, out: false, partner: x, nat: angOf(sub(Q, Ny)), at: 0 })
    raws.push({ x, y, lord: r.lord, weight: ex ? 1.5 : 1, Q, out, in: inn })
  }
  let fanShort = 0
  for (const es of ends.values()) {
    for (const e of es) e.at = e.nat
    if (!fan(es, g)) fanShort++
  }
  const threads = new Map<number, BwThread>()
  const neighbour = (e: End): boolean => Math.abs(e.node - e.partner) === 1 || Math.abs(e.node - e.partner) === 11
  /** Whether an end may stand at `a`: within its move and its arc, a slot from every other end at its node. */
  const fits = (e: End, a: number): boolean => {
    if (Math.abs(dAng(e.nat, a)) > (neighbour(e) ? END_MOVE_NEIGHBOUR : END_MOVE) + 1e-9) return false
    if (Math.abs(dAng(g.theta[e.node]! + 180, a)) > (neighbour(e) ? FAN_ARC_NEIGHBOUR : FAN_ARC) + 1e-9) return false
    const sep = (2 * Math.asin(FAN_CHORDS[FAN_CHORDS.length - 1]! / 2 / g.nu) * 180) / Math.PI
    return (ends.get(e.node) ?? []).every((o) => o === e || Math.abs(dAng(o.at, a)) >= sep - 1e-6)
  }
  for (const r of raws) {
    const Nx = g.N[r.x]!
    const Ny = g.N[r.y]!
    const [hl] = HEAD[r.weight]
    const others = g.N.filter((_, k) => k !== 0 && k !== r.x && k !== r.y)
    /** The curve with its ends at `sa` and `ea`: the control point moved by the mean of the two end moves, held in the tip's and the start's cones, and drawn toward the centre until it clears every third node. */
    const build = (sa: number, ea: number): { S: Pt; Q: Pt; B: Pt; E: Pt; ok: boolean } => {
      const S = add(Nx, mul(dirOf(sa), g.nu))
      const E = add(Ny, mul(dirOf(ea), g.nu))
      const S0 = add(Nx, mul(dirOf(r.out.nat), g.nu))
      const E0 = add(Ny, mul(dirOf(r.in.nat), g.nu))
      let Q = add(r.Q, mul(add(sub(S, S0), sub(E, E0)), 0.5))
      let B = add(E, mul(dirOf(ea), hl))
      // alternating projections onto the two cones (convex wedges), the tip's last (it sets the arrowhead's axis)
      const hold = (): void => {
        for (let i = 0; i < 24; i++) {
          Q = add(S, intoCone(sub(Q, S), dirOf(sa), START_CONE))
          Q = add(B, intoCone(sub(Q, B), dirOf(ea), TIP_CONE))
          B = sub(E, mul(unit(sub(B, Q)), hl))
        }
      }
      hold()
      const near = (): boolean => curvePts(S, Q, B).some((p) => others.some((n) => len(sub(p, n)) < g.nu + NODE_CLEAR))
      for (let i = 0; i < 12 && near(); i++) {
        Q = add(Q, mul(sub(C, Q), 0.15))
        hold()
      }
      const ok = Math.abs(dAng(sa, angOf(sub(Q, S)))) <= START_CONE + 1e-6 && Math.abs(dAng(ea, angOf(sub(Q, B)))) <= TIP_CONE + 1e-6 && !near()
      return { S, Q, B, E, ok }
    }
    let got = build(r.out.at, r.in.at)
    // where the two cones do not meet, the ends turn (each within its limits and a slot from its node's other ends)
    // to the nearest pair of places where they do
    if (!got.ok)
      search: for (const d of [5, 10, 15, 20, 25, 30, 35, 40, 45])
        for (const [ds, de] of [
          [d, 0],
          [-d, 0],
          [0, d],
          [0, -d],
          [d, d],
          [-d, -d],
          [d, -d],
          [-d, d],
        ] as const) {
          const sa = r.out.at + ds
          const ea = r.in.at + de
          if (!fits(r.out, sa) || !fits(r.in, ea)) continue
          const b = build(sa, ea)
          if (!b.ok) continue
          r.out.at = sa
          r.in.at = ea
          got = b
          break search
        }
    const { S, Q, B, E } = got
    if (!got.ok) fanShort++
    const t = unit(sub(B, Q))
    threads.set(r.x, { x: r.x, y: r.y, lord: r.lord, weight: r.weight, S, Q, B, E, pts: curvePts(S, Q, B), head: headAt(E, t, r.weight) })
  }
  return { threads, fanShort }
}

/** A lord at home's loop, turned LOOP_TURN off the node's ray to the side clear of the node's other ends. */
function loopOf(g: BwGeom, h: number, lord: PlanetId, others: readonly number[]): BwLoop {
  const Nk = g.N[h]!
  const ray = g.theta[h]!
  const clear = (psi: number): number => Math.min(180, ...others.map((a) => Math.abs(dAng(a, psi))))
  const psi = clear(ray + LOOP_TURN) >= clear(ray - LOOP_TURN) ? ray + LOOP_TURN : ray - LOOP_TURN
  const d = g.nu + LOOP_R - LOOP_IN
  const c = add(Nk, mul(dirOf(psi), d))
  // the loop's circle meets the rim at ±a about the line of centres (seen from the loop's centre: ±b)
  const b = (Math.acos((d * d + LOOP_R * LOOP_R - g.nu * g.nu) / (2 * d * LOOP_R)) * 180) / Math.PI
  const back = psi + 180
  // the arc leaves the rim at back + b, runs round the far side, and its head arrives at back − b (one way round)
  const a0 = back + b
  const tipDeg = back - b + 360
  const pts = arcPoints(c[0], c[1], LOOP_R, a0, tipDeg - loopHeadDeg(1))
  return { h, lord, c, pts, head: loopHead(c, tipDeg, 1), tipDeg, box: { x0: c[0] - LOOP_R - 1, y0: c[1] - LOOP_R - 1, x1: c[0] + LOOP_R + 1, y1: c[1] + LOOP_R + 1 } }
}

/** The angle a loop's arrowhead of weight `wt` spans on the loop (its length as a chord). */
const loopHeadDeg = (wt: 1 | 1.5 | 2): number => (2 * Math.asin(HEAD[wt][0] / 2 / LOOP_R) * 180) / Math.PI

/** A loop's arrowhead of weight `wt`: its tip at `tipDeg` on the loop, along the chord from where its base meets the loop. */
function loopHead(c: Pt, tipDeg: number, wt: 1 | 1.5 | 2): Pt[] {
  const tip = polar(c[0], c[1], LOOP_R, tipDeg)
  const base = polar(c[0], c[1], LOOP_R, tipDeg - loopHeadDeg(wt))
  return headAt(tip, unit(sub(tip, base)), wt)
}

// ------------------------------------------------------------------------------------------------- the key

interface KeyLine {
  /**
   * A swatch and its meaning (a thread, the count tags, the focus), the frame's words (no swatch), or the words of the
   * tags' swatches on the row under them (`cont`: no swatch).
   */
  kind: 'thread' | 'tag' | 'focus' | 'frame' | 'cont'
  /** Its words (none for the tags' swatches set on a row of their own). */
  txt: string
  sw: number
  w: number
  ns?: readonly number[]
  /**
   * The words' title (the frame's: the engine's `SENSITIVITY_LAGNA_POLAR` words, or the Candra lagna's sentence; the
   * tags' short forms: their whole sentence).
   */
  title?: string
}

export interface KeyPlaced extends KeyLine {
  corner: Corner
  y: number
  sx: number
  tx: number
  box: Box
}

/**
 * Where the frame stands to the key's lines (IN-bhavesha §3): in a corner with no key line, on a key line's row only
 * FRAME_ROW_GAP or more from it (`apart`); in such a corner on a key line's row, KEY_ROW_GAP from it (`row`); in the
 * key's corner, KEY_ROW_GAP from its lines (`stack`).
 */
type FrameAt = 'apart' | 'row' | 'stack'

/**
 * Two statements of the key on one row (the frame and a key line) stand at least this far apart, twice as far as two
 * items of one key: at KEY_ROW_GAP a frame line read on as the key line's next words (`from Lagna · whole sign  → to
 * where its lord sits`, 32 px; `lord sits 12th from its bhāva  from Lagna · whole sign`, 34.5 px; IN-bhavesha §3).
 */
export const FRAME_ROW_GAP = 2 * KEY_ROW_GAP

/** Frame lines `a` stand apart from key lines `b` (or `b` from `a`): in none of their corners, and on a row of theirs only FRAME_ROW_GAP or more from them. */
const framesApart = (a: readonly KeyPlaced[], b: readonly KeyPlaced[]): boolean => a.every((x) => b.every((o) => o.corner !== x.corner && (!sameRow(o.box, x.box) || boxGap(o.box, x.box) >= FRAME_ROW_GAP)))

/**
 * A generator's values kept as it yields them, so a later pass reads them again without making them again (the key's
 * placements: each pass over them runs only where the passes before it found none).
 */
function kept<T>(gen: () => Generator<T>): () => Generator<T> {
  const seen: T[] = []
  let it: Generator<T> | null = null
  return function* () {
    for (let i = 0; ; i++) {
      if (i < seen.length) {
        yield seen[i]!
        continue
      }
      it ??= gen()
      const r = it.next()
      if (r.done) return
      seen.push(r.value)
      yield r.value
    }
  }
}

/** A frame line ending in the word the birth time leaves undetermined carries the Varies rule under that word (SCOPE W16). */
const variesLine = (q: KeyLine): boolean => q.kind === 'frame' && q.txt.endsWith(FRAME_VARIES)

/**
 * A corner's column: the widest line nearest the frame's edge (farthest from the ring), 15 px apart. A line's box is
 * its words' em box grown to 7 px about its centre, and down to the foot of its Varies rule where it carries one.
 */
function keyPlan(g: BwGeom, corner: Corner, lines: readonly KeyLine[], fixedX?: number): KeyPlaced[] {
  const bottom = corner[0] === 'b'
  const right = corner[1] === 'r'
  const wMax = Math.max(...lines.map((q) => q.sw + q.w))
  const x0 = right ? (fixedX ?? g.w - KEY_EDGE_X - wMax) : KEY_EDGE_X
  return lines.map((q, i) => {
    const y = bottom ? g.h - KEY_EDGE_Y - KEY_STEP * i : KEY_EDGE_Y + KEY_STEP * i
    const tx = x0 + q.sw
    const y1 = variesLine(q) ? Math.max(y + 7, baselineFor(y, WORD_PX) + VY_DROP + VY_W / 2) : y + 7
    return { ...q, corner, y, sx: x0, tx, box: { x0: x0 - 1, y0: y - 7, x1: tx + q.w, y1 } }
  })
}

/** What a key line keeps clear of: the boxes (3 px), the occupant blocks and leaders (`tok` px), the threads (3 px). */
interface KeyAvoid {
  avoid: readonly Box[]
  tokens: readonly Box[]
  leaders: readonly (readonly Pt[])[]
  threads: readonly BwThread[]
  /** The keyboard rings as drawn (a state's focus line; the base's key lines are laid out before the rings, which break around them). */
  rings?: readonly (readonly Pt[])[]
}

/**
 * A key line is clear: inside the frame, ν + `rim` from every node centre (3 px; the frame's words 6, so a frame line
 * never reads as a node's caption), `tok` from every occupant block and leader (KEY_CLEAR, else TOK_CLEAR) and
 * KEY_ROW_GAP from a block whose rows it shares (a graha on the line's baseline reads as a word of it: `to where its
 * lord sits  Ra  from Lagna`, IN-bhavesha §3), 3 px from every other box it avoids and every thread, and outside every
 * ring given grown by RING_CLEAR and its samples' chord. With no rings given (the base's key, which the rings are then
 * broken around), every node's ring broken around the boxes it avoids, the key's other lines (`others`) and this one
 * keeps RING_KEEP of its circle.
 */
function keyClear(g: BwGeom, box: Box, k: KeyAvoid, tok: number, rim = 3, others: readonly Box[] = []): boolean {
  if (!inside(box, { x0: 0, y0: 0, x1: g.w, y1: g.h }, 3)) return false
  for (let n = 1; n <= 12; n++) if (boxDist(box, g.N[n]!) < g.nu + rim) return false
  if (k.avoid.some((b) => boxGap(b, box) < 3)) return false
  if (k.tokens.some((b) => boxGap(b, box) < (sameRow(b, box) ? KEY_ROW_GAP : tok))) return false
  if (k.leaders.some((l) => lineBoxDist(l, box) < tok)) return false
  for (const t of k.threads) if (lineBoxDist(t.pts, box) < 3) return false
  const clear = RING_CLEAR + ringChord(g)
  if (k.rings) return !k.rings.some((r) => r.some((p) => boxAxisDist(box, p) < clear))
  const boxes = [...k.avoid, ...others, box]
  for (let n = 1; n <= 12; n++) if (boxDist(box, g.N[n]!) < cursorR(g) + 2 * clear && cursorArcs(g, n, boxes).reduce((a, [x, y]) => a + y - x, 0) < RING_KEEP) return false
  return true
}

/** The text runs of a key line, measured. */
const tagW = (n: number, w: BwWords, measure: MeasureFn): number => measure(w.ord(n), WORD_PX, 600) + 2 * TAG_PAD

// ------------------------------------------------------------------------------------------------- words on threads

/** The least distance from a point to a polyline. */
function pointLineDist(c: Pt, pts: readonly Pt[]): number {
  let d = Infinity
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!
    const ab = sub(pts[i]!, a)
    const l2 = ab[0] * ab[0] + ab[1] * ab[1]
    const u = l2 ? Math.max(0, Math.min(1, ((c[0] - a[0]) * ab[0] + (c[1] - a[1]) * ab[1]) / l2)) : 0
    d = Math.min(d, len(sub(c, add(a, mul(ab, u)))))
  }
  return d
}

/** A knock-out keeps this far from every arrowhead, so no word hides the head that says which way a lordship runs. */
const HEAD_CLEAR = 1.5

/**
 * Where a word on a thread stands (a count tag, an exchange's class word; R12 word placement), its box clear of every
 * node, word and arrowhead (its own thread's included: a tag pushed against the target's rim would cover the head;
 * IN-bhavesha §3): on its thread at the first of `ts` where no other thread runs under it (centred on it, else moved a
 * few px across it, the thread still under the box); else beside the thread, the
 * side toward the centre first, clear of the other threads, where its own thread is the mark nearest it but for the
 * rims of `mineOf`, the bhāvas the word is about (a word reads as the label of the nearest mark: a count tag is about
 * its thread's source, X, and an exchange's word about its two bhāvas); else on its thread at the first clear place
 * (the other threads pass under its knock-out); else beside it with them under it. A word over a fan's strands reads as any of them, so beside its own
 * thread comes before over others. `at(u)` is the thread's point.
 */
function placeWord(
  ts: readonly number[],
  at: (u: number) => Pt,
  size: { w: number; h: number },
  own: readonly (readonly Pt[])[],
  mineOf: readonly number[],
  ctx: { g: BwGeom; texts: readonly Box[]; curves: readonly (readonly Pt[])[]; heads: readonly (readonly Pt[])[] },
): { c: Pt; b: Box } | null {
  const boxAt = (c: Pt): Box => ({ x0: c[0] - size.w / 2, y0: c[1] - size.h / 2, x1: c[0] + size.w / 2, y1: c[1] + size.h / 2 })
  const clear = (b: Box): boolean => {
    for (let k = 1; k <= 12; k++) if (boxDist(b, ctx.g.N[k]!) < ctx.g.nu + 2) return false
    if (ctx.heads.some((h) => headBoxDist(h, b) < HEAD_CLEAR)) return false
    return ctx.texts.every((x) => boxGap(x, b) >= 2) && inside(b, { x0: 0, y0: 0, x1: ctx.g.w, y1: ctx.g.h }, FRAME_INK)
  }
  const others = ctx.curves.filter((x) => !own.includes(x))
  // on the thread: centred on it at each of `ts`, else moved across it by 1 px, then 2 px, … at each of `ts` while it
  // still runs 2 px or more inside the box (a head or a rim beside the thread can leave room a px to one side)
  const normal = (u: number): Pt => {
    const d = unit(sub(at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02))))
    return [-d[1], d[0]]
  }
  const across = Math.floor(Math.min(size.w, size.h) / 2 - 2)
  const shifts = Array.from({ length: across }, (_, i) => [i + 1, -(i + 1)]).flat()
  const onClear = [0, ...shifts].flatMap((s) => ts.map((u) => add(at(u), mul(normal(u), s)))).filter((c) => clear(boxAt(c)))
  const clean = onClear.find((c) => others.every((o) => lineBoxDist(o, boxAt(c)) >= 1.5))
  if (clean) return { c: clean, b: boxAt(clean) }
  // beside the thread: clear of the other threads, else with them passing under its knock-out
  const beside = (under: boolean): { c: Pt; b: Box } | null => {
    for (const u of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
      const p = at(u)
      const n = normal(u)
      const off = Math.abs(n[0]) * (size.w / 2) + Math.abs(n[1]) * (size.h / 2) + EX_OFFSET + 2
      // the side toward the centre first: the threads' side of the node ring (outside it are the occupants)
      const inward = len(sub(add(p, n), [ctx.g.cx, ctx.g.cy])) < len(sub(p, [ctx.g.cx, ctx.g.cy])) ? 1 : -1
      for (const [side, extra] of [
        [inward, 0],
        [-inward, 0],
        [inward, 4],
        [-inward, 4],
        [inward, 8],
        [-inward, 8],
      ] as const) {
        const c = add(p, mul(n, side * (off + extra)))
        const b = boxAt(c)
        if (!clear(b) || (!under && others.some((o) => lineBoxDist(o, b) < 1.5))) continue
        // its own thread the nearest mark: nearer than any other thread, and than the rim of any node but its own
        // bhāvas' (a word by another node's rim reads as that bhāva's: a count tag by its target would say a false count)
        const mine = Math.min(...own.map((o) => pointLineDist(c, o)))
        const gap = Math.min(...own.map((o) => lineBoxDist(o, b)))
        if (others.every((o) => pointLineDist(c, o) > mine) && ctx.g.N.every((q, k) => k === 0 || mineOf.includes(k) || boxDist(b, q) - ctx.g.nu > gap)) return { c, b }
      }
    }
    return null
  }
  const aside = beside(false)
  if (aside) return aside
  const first = onClear[0]
  if (first) return { c: first, b: boxAt(first) }
  return beside(true)
}

// ------------------------------------------------------------------------------------------------- the base

/** The scene at rest in a drawing `box` (the chart stage's s + 2 by s − 22, at the device pixel ratio `dpr`). */
export function layoutWeb(inp: BwInput, box: { w: number; h: number; dpr: number }, measure: MeasureFn): Scene {
  const { m, w } = inp
  const g = geometry(box.w, box.h, inp.dir)
  const sb = new SceneBuilder(box.w, box.h, measure)
  sb.frame('count', { kind: 'circle', f: { kind: 'count', cx: g.cx, cy: g.cy, direction: g.dir, reference: m.reference === 'moon' ? 'Candra' : 'Lagna' } })
  // the ground and frame where the chart cards beside it draw theirs, each edge snapped as theirs (IN-bhavesha §1)
  const f0 = snapStroke(FRAME_PAD, 1, box.dpr)
  sb.rect('static', f0, f0, snapStroke(box.w - FRAME_PAD, 1, box.dpr) - f0, snapStroke(box.h - FRAME_PAD, 1, box.dpr) - f0, 'bw-bg')

  const { threads, fanShort } = threadsOf(m, g)
  if (fanShort) sb.count('fanShort', fanShort)
  // the other ends at each node (a loop turns to the side clear of them)
  const endsAt = new Map<number, number[]>()
  for (const t of threads.values()) {
    for (const [k, p] of [
      [t.x, t.S],
      [t.y, t.E],
    ] as const) {
      if (!endsAt.has(k)) endsAt.set(k, [])
      endsAt.get(k)!.push(angOf(sub(p, g.N[k]!)))
    }
  }
  const loops = new Map<number, BwLoop>()
  for (const r of m.rows) if (r.ownHouse) loops.set(r.h, loopOf(g, r.h, r.lord, endsAt.get(r.h) ?? []))

  // threads (passing under the words' knock-out chips), then their arrowheads
  for (const t of threads.values()) {
    const ex = t.weight === 1.5
    sb.path('static', [t.pts], ex ? 'bw-th bw-ex' : 'bw-th', { beneathChips: true, data: { x: t.x, y: t.y, lord: t.lord } })
    sb.path('static', [t.head], ex ? 'bw-ah bw-ex' : 'bw-ah', { closed: true, stroked: false })
    sb.count('threads')
  }
  for (const l of loops.values()) {
    sb.path('static', [l.pts], 'bw-th bw-loop', { beneathChips: true, data: { x: l.h, y: l.h, lord: l.lord } })
    sb.path('static', [l.head], 'bw-ah', { closed: true, stroked: false })
    sb.count('threads')
    sb.count('loops')
  }

  // nodes over the threads' ends: the rim (inked for a terminal), the numeral
  const texts: Box[] = []
  for (let k = 1; k <= 12; k++) {
    const [x, y] = g.N[k]!
    const term = m.terminals.has(k)
    sb.circle('static', x, y, g.nu, term ? 'bw-node bw-term' : 'bw-node', { stroked: true, frame: { name: 'count', v: k }, data: { h: k, id: `n${k}` } })
    // the numeral names the count frame and its bhāva's sign (`data-circle`, `data-sign`, 0 for Meṣa, as the kit's bezel
    // writes them), so the e2e's T-DIR reads the turn the web is drawn in
    texts.push(sb.text({ id: `n${k}`, x, y: baselineFor(y, g.numPx), text: w.num(k), size: g.numPx, weight: 600, cls: 'bw-num', anchor: 'middle', data: { h: k, circle: 'count', sign: m.rows[k - 1]!.sign } }).box)
  }
  /** Whether a box keeps `gap` from every node's rim (but `own`'s, which keeps OCC_GAP). */
  const nodeClear = (b: Box, gap: number, own?: number): boolean => {
    for (let k = 1; k <= 12; k++) if (boxDist(b, g.N[k]!) < g.nu + (k === own ? OCC_GAP : gap)) return false
    return true
  }

  // every arrowhead (threads' and loops'), which no word's knock-out may cover
  const heads = [...[...threads.values()].map((t) => t.head), ...[...loops.values()].map((l) => l.head)]
  // what is left out for want of room, by kind, each listed in words (SCOPE C21)
  const leftClasses: string[] = []
  const leftTags: string[] = []
  const leftBlocks: string[] = []
  // exchange chips: the class word at the pair's midpoint (none from the Candra lagna)
  const chips: Box[] = []
  for (const e of m.exchanges) {
    sb.count('exchanges')
    if (!e.word) continue
    const ta = threads.get(e.a)
    const tb = threads.get(e.b)
    if (!ta || !tb) continue
    // the class word on the pair at its midpoint, else along it, else beside it
    const ww = measure(e.word, WORD_PX, 600)
    const curves = [...threads.values(), ...loops.values()].map((o) => o.pts)
    const spot = placeWord(CHIP_TS, (u) => mul(add(quad(ta.S, ta.Q, ta.B, u), quad(tb.S, tb.Q, tb.B, 1 - u)), 0.5), { w: ww + 4, h: (ASCENT + DESCENT) * WORD_PX + 4 }, [ta.pts, tb.pts], [e.a, e.b], { g, texts, curves, heads })
    const at = spot ? { mid: spot.c, y: baselineFor(spot.c[1], WORD_PX), chip: spot.b } : null
    if (!at) {
      sb.count('chipsDropped')
      leftClasses.push(leftClass(e, w))
      continue
    }
    const { mid, y, chip } = at
    sb.rect('static', chip.x0, chip.y0, chip.x1 - chip.x0, chip.y1 - chip.y0, 'bw-chip')
    // its title: PD 6.32's class, by the two exchanged bhāvas (IN-bhavesha §3, SCOPE C91)
    sb.text({ id: `ex${e.a}-${e.b}`, x: mid[0], y, text: e.word, size: WORD_PX, weight: 600, cls: 'bw-chip-t', anchor: 'middle', chip, lang: e.lang, title: classTitle(m, e, w) })
    chips.push(chip)
    texts.push(chip)
  }

  // count tags at t ≈ 0.7 (slid along the thread to a place clear of every word and node); the key explains the counts
  // of the tags drawn (`drawnNs`), never of one left out
  const tagBoxes: Box[] = []
  const drawnNs = new Set<number>()
  for (const r of m.rows) {
    if (r.dusthanaFrom === null) continue
    const t = threads.get(r.h)
    if (!t) continue
    const word = w.ord(r.countFromHouse)
    const tw = measure(word, WORD_PX, 600) + 2 * TAG_PAD
    const curves = [...threads.values(), ...loops.values()].map((o) => o.pts)
    const placed = placeWord(TAG_TS, (u) => quad(t.S, t.Q, t.B, u), { w: tw, h: TAG_H }, [t.pts], [r.h], { g, texts, curves, heads })
    if (!placed) {
      sb.count('tagsDropped')
      leftTags.push(leftTag(r, w))
      continue
    }
    const { b, c } = placed
    sb.rect('static', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'bw-tag', { stroked: true })
    sb.text({ id: `tag${r.h}`, x: c[0], y: baselineFor(c[1], WORD_PX), text: word, size: WORD_PX, weight: 600, cls: 'bw-tag-t', anchor: 'middle', chip: b, data: { h: r.h, n: r.countFromHouse } })
    sb.count('tags')
    drawnNs.add(r.countFromHouse)
    tagBoxes.push(b)
    texts.push(b)
  }

  // occupants: a block outside each node along its ray (one line, else wrapped), slid out until clear
  const frame: Box = { x0: 0, y0: 0, x1: g.w, y1: g.h }
  const blocks: Box[] = []
  const leaders: Pt[][] = []
  const loopBoxes = [...loops.values()].map((l) => l.box)
  const sp = OCC_GAP
  for (let k = 1; k <= 12; k++) {
    const row = m.rows[k - 1]
    const occ = row ? w.order(row.sign, row.occupants) : []
    if (!occ.length) continue
    const toks = occ.map((p) => ({ p, t: w.abbr(p), w: measure(w.abbr(p), OCC_PX, 600) }))
    // on the node's ray: n lines, the fewest first, slid out until clear
    const onRay = (u: Pt): { lines: (typeof toks)[]; b: Box; c: Pt; lh: number } | null => {
      for (let n = 1; n <= toks.length; n++) {
        // n lines, the tokens in order, as even as the line count allows
        const per = Math.ceil(toks.length / n)
        const lines: (typeof toks)[] = []
        for (let i = 0; i < toks.length; i += per) lines.push(toks.slice(i, i + per))
        const bw = Math.max(...lines.map((l) => l.reduce((a, q) => a + q.w, 0) + sp * (l.length - 1)))
        const bh = (lines.length - 1) * OCC_LINE + (ASCENT + DESCENT) * OCC_PX
        for (let r = g.rho + g.nu + 4; r <= g.s; r += 1) {
          const c = add([g.cx, g.cy], mul(u, r))
          const b: Box = { x0: c[0] - bw / 2, y0: c[1] - bh / 2, x1: c[0] + bw / 2, y1: c[1] + bh / 2 }
          if (!inside(b, frame, FRAME_INK)) {
            if (b.x0 < 0 || b.y0 < 0 || b.x1 > g.w || b.y1 > g.h) break
            continue
          }
          // a block reads with its own node (proximity): every other node, numeral, tag and class word stands further
          // from it than its own rim does, unless it is far enough off that rim for a leader to tie it (OCC_TIED)
          const near = Math.max(OCC_GAP, Math.min(boxDist(b, g.N[k]!) - g.nu + 1, OCC_TIED))
          if (!nodeClear(b, near, k) || loopBoxes.some((x) => boxGap(x, b) < 2) || blocks.some((x) => boxGap(x, b) < 4) || texts.some((x, i) => i !== k - 1 && boxGap(x, b) < near)) continue
          if ([...threads.values()].some((t) => lineBoxDist(t.pts, b) < 2)) continue
          return { lines, b, c, lh: bh }
        }
      }
      return null
    }
    // every graha drawn: where no line count has a place on the ray, a ray turned off it by OCC_TURN steps, either side
    // (the block's leader then runs from the rim toward its centre)
    let put = onRay(dirOf(g.theta[k]!))
    for (const d of OCC_TURN) put ??= onRay(dirOf(g.theta[k]! + d))
    if (!put) {
      sb.count('overflowChips')
      leftBlocks.push(leftGrahas(k, occ, w))
      continue
    }
    const blk = put
    blocks.push(blk.b)
    const top = blk.c[1] - blk.lh / 2
    // each graha states the block's order basis where it has one (under an unknown time, graha order: SCOPE C80)
    const basis = w.orderTitle === null ? {} : { title: w.orderTitle }
    blk.lines.forEach((line, li) => {
      const lw = line.reduce((a, q) => a + q.w, 0) + sp * (line.length - 1)
      let x = blk.c[0] - lw / 2
      const y = top + ASCENT * OCC_PX + li * OCC_LINE
      for (const q of line) {
        sb.text({ id: `o${k}-${q.p}`, x, y, text: q.t, size: OCC_PX, weight: 600, cls: KIT_CLASS.graha, data: { p: q.p, h: k }, ...basis })
        x += q.w + sp
      }
    })
    // a leader from the rim (a loop's outer edge) toward the block's centre (on the node's ray, but for a block turned
    // off it) to LEAD_GAP short of the block, where it stands off
    const Nk = g.N[k]!
    const u = unit(sub(blk.c, Nk))
    const from = add(Nk, mul(u, g.nu + 1))
    let hitT = Infinity
    for (let s = 0; s <= g.s; s += 0.5) {
      const p = add(from, mul(u, s))
      if (boxDist(blk.b, p) === 0) {
        hitT = s
        break
      }
    }
    if (Number.isFinite(hitT) && hitT - LEAD_GAP >= LEAD_MIN) {
      const to = add(from, mul(u, hitT - LEAD_GAP))
      const l = [from, to]
      if (!loopBoxes.some((b) => lineBoxDist(l, b) < 1)) {
        sb.leader('static', l)
        leaders.push(l)
      }
    }
  }

  // the corner key's static lines: the thread, and the meaning of the count tags drawn (a tag left out has no row: the
  // note says it in words, IN-bhavesha §3)
  const KEY_PX = WORD_PX
  const ns = [...drawnNs].sort((a, b) => a - b)
  const ords = ns.map(w.ord).join(' / ')
  const avoid = [...blocks, ...chips, ...tagBoxes, ...loopBoxes]
  const ka: KeyAvoid = { avoid, tokens: blocks, leaders, threads: [...threads.values()] }
  const line = (kind: KeyLine['kind'], txt: string, sw: number, more: Partial<KeyLine> = {}): KeyLine => ({ kind, txt, sw, w: txt ? measure(txt, KEY_PX, 400) : 0, ...more })
  // the thread's words, widest first, each keeping `its` (IN-bhavesha §3); `to its lord` for a crowded web at 270
  const threadLines = ['to where its lord sits', 'to where its lord is', 'where its lord is', 'to its lord'].map((t) => line('thread', t, KEY_SWATCH))
  // the tags' meaning: a block of rows read as one statement, its swatches the tags (IN-bhavesha §3, fix 2): the
  // sentence; the lord without `sits`; the swatches and `from its bhāva` (the thread's line names the lord); the
  // swatches on a row of their own with `from its bhāva` under them. The two short forms carry the sentence as title
  const tagSw = ns.reduce((a, n) => a + tagW(n, w, measure) + 3, 0) + 4
  const sentence = `lord sits ${ords} from its bhāva`
  const tagForms: KeyLine[][] = ns.length
    ? [
        [line('tag', sentence, tagSw, { ns })],
        [line('tag', `lord ${ords} from its bhāva`, tagSw, { ns })],
        [line('tag', 'from its bhāva', tagSw, { ns, title: sentence })],
        [line('tag', '', tagSw, { ns }), line('cont', 'from its bhāva', 0, { title: sentence })],
      ]
    : [[]]
  // a key split over two corners: `a` in a corner (KEY_CORNERS' order), `b` in a corner beside it (the other corner of
  // its edge, then the other edge's on its side) or, `diagonal`, only in the corner across from it
  function* splits(a: readonly KeyLine[], b: readonly KeyLine[], tok: number, diagonal: boolean): Generator<KeyPlaced[]> {
    for (const c1 of KEY_CORNERS) {
      const p = blockIn(g, [], a, c1, ka, tok)
      if (!p) continue
      for (const c2 of cornerOrder(c1).slice(diagonal ? 3 : 1, diagonal ? 4 : 3)) {
        const q = blockIn(g, p, b, c2, ka, tok)
        if (q) yield [...p, ...q]
      }
    }
  }
  // the wording levels, the thread's and the tags' together: KEY_CLEAR before TOK_CLEAR from the grahas, one column in a
  // corner (widest line nearest the edge, in KEY_CORNERS' order), else the two lines in corners beside each other; with
  // `diagonal`, the two lines in corners across from each other, which read least as one key
  function* levelPlans(diagonal: boolean): Generator<KeyPlaced[]> {
    for (const lv of [0, 1, 2, 3]) {
      const lines = [threadLines[lv]!, ...tagForms[Math.min(lv, tagForms.length - 1, 1)]!].sort((a, b) => b.sw + b.w - (a.sw + a.w))
      for (const tok of TOK_GAPS) {
        if (!diagonal)
          for (const corner of KEY_CORNERS) {
            const plan = keyPlan(g, corner, lines)
            if (plan.every((q) => keyClear(g, q.box, ka, tok, 3, plan.map((o) => o.box)))) yield plan
          }
        if (lines.length === 2) yield* splits([lines[0]!], [lines[1]!], tok, diagonal)
      }
    }
  }
  // the tags' short forms, each against every thread wording, widest first: both blocks in one corner (either above the
  // other), else in corners beside each other; with `diagonal`, across from each other
  function* shortPlans(diagonal: boolean): Generator<KeyPlaced[]> {
    for (const tags of tagForms.slice(2))
      for (const th of threadLines)
        for (const tok of TOK_GAPS) {
          if (!diagonal)
            for (const corner of KEY_CORNERS)
              for (const rows of [
                [th, ...tags],
                [...tags, th],
              ]) {
                const plan = blockIn(g, [], rows, corner, ka, tok)
                if (plan) yield plan
              }
          yield* splits([th], tags, tok, diagonal)
        }
  }
  // the key's placements in order of preference: the wording levels (`wholePlans`), their lines in one corner or in
  // corners beside each other before any pair across from each other; then the tags' short forms likewise (`shortAll`;
  // never dropped while a corner has room: SCOPE C21); last, a key short of a line (`shortOne`, counted `keyShort`): the
  // tags' rows alone (no other mark says what a tag counts), else the thread's line alone (the rule line says what a
  // thread is)
  function* wholePlans(): Generator<KeyPlaced[]> {
    yield* levelPlans(false)
    yield* levelPlans(true)
  }
  function* shortAll(): Generator<KeyPlaced[]> {
    yield* shortPlans(false)
    yield* shortPlans(true)
  }
  function* shortOne(): Generator<KeyPlaced[]> {
    for (const rows of [...tagForms.slice(2), ...threadLines.map((t) => [t])])
      for (const tok of TOK_GAPS)
        for (const corner of KEY_CORNERS) {
          const plan = blockIn(g, [], rows, corner, ka, tok)
          if (plan) yield plan
        }
  }
  // the frame's words (what the web counts from: T1-08 r1's `from Lagna · whole sign`, States' `from Candra lagna ·
  // Lagna undetermined`), which no header row of the card has room for beside the picker (IN-bhavesha §1). A wording is
  // one statement, so its lines are never split: they stand together, after the key's lines, in the first corner with
  // room for them all, in the key's corner order (the key's corner, its other side, then the far edge's two), the long
  // wording in every corner before the short one. The frame and the key are two statements, so the frame stands as `at`
  // says (`FrameAt`): apart from the key (`framesApart`), else beside a key line on its row, else in the key's corner
  // (`blockIn` keeps it KEY_ROW_GAP from the key's lines in both)
  const frameOf = (ks: readonly KeyPlaced[], ws: readonly (readonly string[])[], at: FrameAt): KeyPlaced[] | null => {
    const corners = cornerOrder(ks[0]?.corner ?? 'bl').filter((c) => ks.some((q) => q.corner === c) === (at === 'stack'))
    for (const txts of ws) {
      const title = frameTitle(m, txts)
      const rows = txts.map((t) => line('frame', t, 0, title ? { title } : {}))
      for (const tok of TOK_GAPS)
        for (const c of corners) {
          // `row` takes only a place on a key line's row: each place apart was tried, for these key lines and words,
          // in the pass before (`passes`)
          const f = blockIn(g, ks, rows, c, ka, tok, FRAME_RIM, at === 'stack' ? undefined : (q) => framesApart(q, ks) === (at === 'apart'))
          if (f) return f
        }
    }
    return null
  }
  // the key's lines placed after a frame placed first: both blocks (the tags' rows and the thread's line, in the key's
  // wording levels, then the tags' short forms against each thread wording), else the tags' rows alone, else the thread's
  // line alone; each block in the first corner with room (KEY_CORNERS' order), apart from the frame (`framesApart`)
  // before beside it; none where no block has room
  const keyAfter = (f: readonly KeyPlaced[]): KeyPlaced[] => {
    const both = [...threadLines.map((th, lv) => [tagForms[Math.min(lv, tagForms.length - 1, 1)]!, [th]]), ...tagForms.slice(2).flatMap((t) => threadLines.map((th) => [t, [th]]))]
    const alone = [...tagForms.slice(2).map((t) => [t]), ...threadLines.map((th) => [[th]])]
    for (const blocks of [...both, ...alone])
      for (const apart of [true, false])
        for (const tok of TOK_GAPS) {
          let placed: KeyPlaced[] | null = []
          for (const rows of blocks.filter((b) => b.length)) {
            let p: KeyPlaced[] | null = null
            for (const c of KEY_CORNERS) {
              p = blockIn(g, [...f, ...placed], rows, c, ka, tok, 3, apart ? (q) => framesApart(q, f) : undefined)
              if (p) break
            }
            placed = p ? [...placed, ...p] : null
            if (!placed) break
          }
          if (placed?.length) return placed
        }
    return []
  }
  // the key and the frame together, in order of preference: the frame apart from the key, with the key whole, then with
  // its tags' short forms, each a frame wording but the narrowest (which leaves out `whole sign`, or says `time
  // unknown`) before the narrowest, so a narrower key wording or the key in other corners comes before the frame's
  // narrowest; then the frame beside a key line on its row, then in the key's corner, the key whole before its short
  // forms; a key short of a line (`shortOne`) last, the frame apart, beside or in its corner
  const wordings = frameLines(m)
  const most = wordings.slice(0, -1)
  const narrowest = wordings.slice(-1)
  const whole = kept(wholePlans)
  const short = kept(shortAll)
  const one = kept(shortOne)
  const passes: readonly (readonly [() => Iterable<KeyPlaced[]>, readonly (readonly string[])[], FrameAt])[] = [
    [whole, most, 'apart'],
    [whole, narrowest, 'apart'],
    [short, most, 'apart'],
    [short, narrowest, 'apart'],
    [whole, most, 'row'],
    [whole, narrowest, 'row'],
    [short, wordings, 'row'],
    [whole, wordings, 'stack'],
    [short, wordings, 'stack'],
    [one, wordings, 'apart'],
    [one, wordings, 'row'],
    [one, wordings, 'stack'],
  ]
  let first: KeyPlaced[] | null = null
  let key: KeyPlaced[] = []
  let framed: KeyPlaced[] | null = null
  search: for (const [plans, ws, at] of passes)
    for (const k of plans()) {
      first ??= k
      framed = frameOf(k, ws, at)
      if (framed) {
        key = [...k, ...framed]
        break search
      }
    }
  // with no key placement leaving it a corner, the frame stands first where it has one: with no key placed at all, and
  // under the Moon's reference or at a polar place, where the frame is the state's own statement (PORT §6.9 States:
  // without it the numbered nodes read as bhāvas from the Lagna), so it outranks the key's lines, which follow where
  // they have room; each line left out is listed in the note (SCOPE C21). From the Lagna the D1 card beside the web
  // counts from it too, so there the key's lines stand and the frame is the one left out
  if (!framed && (!first || m.reference === 'moon' || m.polar)) {
    framed = frameOf([], frameFirstLines(m), 'apart')
    if (framed) key = [...(first ? keyAfter(framed) : []), ...framed]
  }
  if (!first) sb.count('keyDropped')
  if (!framed) {
    sb.count('frameDropped')
    key = first ?? []
  }
  const keyThread = key.some((q) => q.kind === 'thread')
  const keyTags = !ns.length || key.some((q) => q.kind === 'tag')
  if (first && !(keyThread && keyTags)) sb.count('keyShort')
  for (const q of key) drawKeyLine(sb, q, w, measure, 'static')
  // the key's lines and the frame left out, each in its widest words
  const leftKey = [...(keyThread ? [] : [leftKeyLine('thread', threadLines[0]!.txt)]), ...(keyTags ? [] : [leftKeyLine('tag', sentence)]), ...(framed ? [] : [leftFrame(m)])]

  // hit targets: one per node (ν + 2), its keyboard ring the cursor ring about it (IN-bhavesha §6), broken around the
  // words in its way
  const words = [...texts, ...blocks, ...key.map((q) => q.box)]
  const rings: Pt[][] = []
  for (let k = 1; k <= 12; k++) {
    const [x, y] = g.N[k]!
    const r = m.rows[k - 1]!
    const rr = g.nu + 2
    const arcs = cursorArcs(g, k, words)
    rings.push(arcs.flatMap(([a, b]) => ringSamples(g, k, a, b)))
    sb.hitOutlined(`h${k}`, { x0: x - rr, y0: y - rr, x1: x + rr, y1: y + rr }, arcsD(x, y, cursorR(g), arcs), nodeLabel(m, r, w), { h: k, lord: r.lord })
  }
  const scene = sb.build()
  const knocks = [...chips.map((b) => ({ b, cls: 'bw-chip' as const })), ...tagBoxes.map((b) => ({ b, cls: 'bw-tag' as const }))]
  const left = [...leftTags, ...leftClasses, ...leftKey, ...leftBlocks]
  LAYOUTS.set(scene, { base: scene, g, threads, loops, key, avoid, tokens: blocks, leaders, tagBoxes, rings, knocks, left })
  return scene
}

/**
 * The keyboard cursor's radius about a node (the prototype's `ringR`): 3 px outside every arrowhead arriving at its rim
 * (6.5 px long at the focus's 2 px) and outside a loop's apex (ν + 11.5), so it never reads as the selection's ring,
 * which is the rim itself (IN-bhavesha §6).
 */
export const cursorR = (g: BwGeom): number => g.nu + Math.max(HEAD[2][0], 2 * LOOP_R - LOOP_IN) + 3
/**
 * The cursor ring's line keeps outside every word box in its way grown by this much (IN-bhavesha §6): its 2 px line's
 * ink 1.5 px clear, the prototype's 1.5 around the words on threads, so no point of it comes within 2 px of a word's box
 * (the kit's `focusSweep`, IK.md §16).
 */
export const RING_CLEAR = 2.5
/**
 * A node's keyboard ring, broken around the words in its way, keeps at least this much of its circle (degrees), so it
 * still reads as a ring (IN-bhavesha §6): the base's key lines are placed only where every ring keeps it.
 */
export const RING_KEEP = 180
/** The cursor ring's sampling step (degrees). */
const RING_STEP = 1
/** The chord between two of the ring's samples: a box clear of every sample by RING_CLEAR and this is RING_CLEAR clear of the arc between them. */
const ringChord = (g: BwGeom): number => (2 * Math.PI * cursorR(g) * RING_STEP) / 360

/** The points of node k's ring on the arc from a to b (degrees clockwise on screen from 3 o'clock), every RING_STEP and its end. */
function ringSamples(g: BwGeom, k: number, a: number, b: number): Pt[] {
  const c = g.N[k]!
  const r = cursorR(g)
  const pts: Pt[] = []
  for (let d = a; d < b; d += RING_STEP) pts.push(add(c, mul(dirOf(d), r)))
  pts.push(add(c, mul(dirOf(b), r)))
  return pts
}

/**
 * The cursor ring's arcs about node k, in degrees clockwise on screen from 3 o'clock: the circle broken around every
 * box in its way, outside it grown by RING_CLEAR (a sample keeps RING_CLEAR and the step's chord from the box on either
 * axis, so the arc between two samples keeps RING_CLEAR); [[0, 360]] where nothing is in its way. Pieces under 2° are
 * left out.
 */
export function cursorArcs(g: BwGeom, k: number, boxes: readonly Box[]): [number, number][] {
  const c = g.N[k]!
  const r = cursorR(g)
  const clear = RING_CLEAR + ringChord(g)
  // a box within `clear` of the ring on either axis is within clear·√2 of it, so within r + 2·clear of the centre
  const near = boxes.filter((b) => boxDist(b, c) < r + 2 * clear)
  const ok = (deg: number): boolean => near.every((b) => boxAxisDist(b, add(c, mul(dirOf(deg), r))) >= clear)
  const runs: [number, number][] = []
  let start: number | null = null
  for (let d = 0; d < 360; d += RING_STEP) {
    if (ok(d)) start ??= d
    else if (start !== null) {
      runs.push([start, d - RING_STEP])
      start = null
    }
  }
  if (start !== null) runs.push([start, 360 - RING_STEP])
  if (runs.length === 1 && runs[0]![0] === 0 && runs[0]![1] === 360 - RING_STEP) return [[0, 360]]
  // a piece through 3 o'clock is one arc
  if (runs.length > 1 && runs[0]![0] === 0 && runs[runs.length - 1]![1] === 360 - RING_STEP) runs[0] = [runs.pop()![0] - 360, runs[0]![1]]
  return runs.filter(([a, b]) => b - a >= 2)
}

/** Arcs about (x, y) of radius r as a path's `d` (a whole circle as two half arcs). */
function arcsD(x: number, y: number, r: number, arcs: readonly (readonly [number, number])[]): string {
  const f = (v: number): string => (Math.round(v * 1000) / 1000).toString()
  const at = (deg: number): Pt => add([x, y], mul(dirOf(deg), r))
  return arcs
    .map(([a, b]) => {
      if (b - a >= 360) return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`
      const [p, q] = [at(a), at(b)]
      return `M${f(p[0])} ${f(p[1])}A${f(r)} ${f(r)} 0 ${b - a > 180 ? 1 : 0} 1 ${f(q[0])} ${f(q[1])}`
    })
    .join('')
}

/**
 * One key line: its swatch (a thread with its head, the count tags, the focus ring; none for the frame and `cont`) and
 * its words, with the Varies rule under the frame's `undetermined` (title LAGNA_VARIES_TITLE, as every surface's mark on
 * an undetermined Lagna).
 */
function drawKeyLine(sb: SceneBuilder, q: KeyPlaced, w: BwWords, measure: MeasureFn, layer: 'static' | 'dynamic'): void {
  const y = q.y
  const kl = `${q.corner}${Math.round(q.y)}`
  if (q.kind === 'tag') {
    let x = q.sx
    for (const n of q.ns ?? []) {
      const tw = tagW(n, w, measure)
      const b: Box = { x0: x, y0: y - TAG_H / 2, x1: x + tw, y1: y + TAG_H / 2 }
      sb.rect(layer, b.x0, b.y0, tw, TAG_H, 'bw-tag', { stroked: true })
      sb.text({ id: `k${kl}-${n}`, x: x + tw / 2, y: baselineFor(y, WORD_PX), text: w.ord(n), size: WORD_PX, weight: 600, cls: 'bw-tag-t', anchor: 'middle', chip: b, data: { kl } })
      x += tw + 3
    }
  } else if (q.kind === 'thread') {
    const tip: Pt = [q.sx + 15, y]
    sb.line(layer, [q.sx, y], [tip[0] - HEAD[1][0] + 1, y], 'bw-key-l', { data: { kl } })
    sb.path(layer, [headAt(tip, [1, 0], 1)], 'bw-ah', { closed: true, stroked: false })
  } else if (q.kind === 'focus') {
    sb.circle(layer, q.sx + 7, y, 4.5, `bw-key-fo ${RV}`, { stroked: true })
  }
  if (!q.txt) return
  const cls = q.kind === 'focus' ? 'bw-key bw-key-f' : q.kind === 'frame' ? 'bw-key bw-key-fr' : 'bw-key'
  const base = baselineFor(y, WORD_PX)
  sb.text({ id: `k${kl}`, x: q.tx, y: base, text: q.txt, size: WORD_PX, weight: 400, cls, data: q.kind === 'focus' ? { kl, rv: 1 } : { kl }, ...(q.title ? { title: q.title } : {}) })
  if (!variesLine(q)) return
  const x1 = q.tx + q.w
  sb.line(layer, [x1 - measure(FRAME_VARIES, WORD_PX, 400), base + VY_DROP], [x1, base + VY_DROP], 'bw-vy', { title: LAGNA_VARIES_TITLE, data: { kl } })
}

// ------------------------------------------------------------------------------------------------- the state

/**
 * The web's state: the focused bhāva; the hovered graha, whose threads the web REVEALs (INSTRUMENTS §1.7 Focus, T1-08
 * Companion); the follow: its chain, the hops taken and how far the last hop has run (`p`, 1 when it has landed: a
 * motion frame of the hop is the state at its progress, so its last frame is the committed state).
 */
export interface BwState {
  focus: number | null
  hover?: PlanetId | null
  follow: { path: readonly number[]; hops: number; p?: number } | null
}

/** The class of a state's REVEALed marks (a focus or hover change fades them in, the last ones out; BhaveshaWeb). */
export const RV = 'bw-rv'

/** The thread or loop out of bhāva x, as points (the follow's travel and the focus's accent). */
export function outOf(L: BwLayout, x: number): { pts: readonly Pt[]; head: readonly Pt[]; loop: boolean } | null {
  const t = L.threads.get(x)
  if (t) return { pts: t.pts, head: t.head, loop: false }
  const l = L.loops.get(x)
  return l ? { pts: l.pts, head: l.head, loop: true } : null
}

/** A point at fraction p of the way along a polyline (by length). */
export function along(pts: readonly Pt[], p: number): Pt {
  const seg: number[] = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = len(sub(pts[i]!, pts[i - 1]!))
    seg.push(d)
    total += d
  }
  let rest = Math.max(0, Math.min(1, p)) * total
  for (let i = 1; i < pts.length; i++) {
    const d = seg[i - 1]!
    if (rest <= d || i === pts.length - 1) {
      const u = d ? rest / d : 1
      return add(pts[i - 1]!, mul(sub(pts[i]!, pts[i - 1]!), Math.min(1, u)))
    }
    rest -= d
  }
  return pts[pts.length - 1]!
}

/** The follow dot's radius (a 3 px accent dot, T1-08 Motion). */
export const DOT_R = 3

/** The point the follow dot stands at, `p` of the way along hop `hop` (1-based) of the chain. */
export function dotAt(L: BwLayout, path: readonly number[], hop: number, p: number): Pt {
  const from = path[hop - 1]!
  const o = outOf(L, from)
  if (!o || p <= 0) return L.g.N[from]!
  // the dot leaves the node's centre, runs the thread and ends on the target's centre (the tip and the rim are within ν)
  const to = L.g.N[path[hop]!]!
  const pts = [L.g.N[from]!, ...o.pts, ...(o.loop ? [] : [o.head[0]!]), to]
  return along(pts, p)
}

/**
 * The words' knock-outs (exchange chips, count tags) that any of `lines` runs under, as marks to draw above those
 * lines (a state's or a motion frame's threads pass under the words as the base's do; IN-bhavesha §5).
 */
export function knocksOver(L: BwLayout, lines: readonly (readonly Pt[])[]): Mark[] {
  return L.knocks
    .filter((k) => lines.some((pts) => lineBoxDist(pts, k.b) < 1.5))
    .map((k): Mark => ({ t: 'rect', x: k.b.x0, y: k.b.y0, w: k.b.x1 - k.b.x0, h: k.b.y1 - k.b.y0, cls: k.cls, stroked: k.cls === 'bw-tag' }))
}

/** The first `run` px of a polyline (its whole length where `run` reaches it). */
function prefixOf(pts: readonly Pt[], run: number): Pt[] {
  const out: Pt[] = [pts[0]!]
  let rest = run
  for (let i = 1; i < pts.length; i++) {
    const d = len(sub(pts[i]!, pts[i - 1]!))
    if (rest >= d) {
      out.push(pts[i]!)
      rest -= d
      continue
    }
    if (rest > 0) out.push(add(pts[i - 1]!, mul(sub(pts[i]!, pts[i - 1]!), rest / d)))
    break
  }
  return out
}
const lengthOf = (pts: readonly Pt[]): number => pts.reduce((a, p, i) => (i ? a + len(sub(p, pts[i - 1]!)) : 0), 0)

/**
 * The scene at a state over its base: the hovered graha's threads (REVEAL); the focus (ring, outgoing thread in accent,
 * arrivals inked, the key's line); the follow (the travelled threads in accent, the ring and the dot where the chain has
 * got to). A hop at progress p < 1 is the state as the dot runs: the hops before it whole, its thread drawn in behind
 * the dot (its head once the dot is past the thread's end), the ring on the bhāva the dot left until the dot is inside
 * the next one's rim; at p = 1 it is the committed state.
 */
export function stateWeb(base: Scene, inp: BwInput, st: BwState, measure: MeasureFn): Scene {
  const L = layoutOf(base)
  const hover = st.follow ? null : (st.hover ?? null)
  if (!L || (st.focus === null && st.follow === null && hover === null)) return base
  const sb = SceneBuilder.over(base, measure)
  const drawn: (readonly Pt[])[] = []
  // each class drawn at its stroke weight (overview.css: the focus and follow 2 px, a hovered lord's and the arrivals
  // 1 px over the base thread), its head by that weight (R12: 6.5 × 4.5, 5 × 3), never below the base thread's own (an
  // exchange's 1.5 px strand under an arrival or a hover keeps its 6 × 4 head)
  const WT: Readonly<Record<'bw-fo' | 'bw-hv' | 'bw-arr', 1 | 2>> = { 'bw-fo': 2, 'bw-hv': 1, 'bw-arr': 1 }
  const accent = (x: number, kind: 'bw-fo' | 'bw-hv' | 'bw-arr', cls: string, run = Infinity): void => {
    const o = outOf(L, x)
    if (!o) return
    const pts = Number.isFinite(run) ? prefixOf(o.pts, run) : o.pts
    if (pts.length >= 2) {
      sb.path('dynamic', [pts], `bw-th ${cls}`, { beneathChips: true, data: { x } })
      drawn.push(pts)
    }
    if (run < lengthOf(o.pts)) return
    const t = L.threads.get(x)
    const l = L.loops.get(x)
    const wt = t && t.weight > WT[kind] ? t.weight : WT[kind]
    const head = t ? headAt(t.E, unit(sub(t.E, t.B)), wt) : l ? loopHead(l.c, l.tipDeg, wt) : o.head
    sb.path('dynamic', [head], `bw-ah ${cls}`, { closed: true, stroked: false })
  }
  // the threads: the hovered graha's, the follow's, the focus's arrivals and its own; then the words they run under
  if (hover !== null) {
    for (const t of L.threads.values()) if (t.lord === hover && t.y !== st.focus && t.x !== st.focus) accent(t.x, 'bw-hv', `bw-hv ${RV}`)
    for (const l of L.loops.values()) if (l.lord === hover && l.h !== st.focus) accent(l.h, 'bw-hv', `bw-hv ${RV}`)
  }
  let rings: { at: Pt; dot: Pt | null; cls: string; follow?: number }[] = []
  if (st.follow) {
    const { path, hops } = st.follow
    const p = st.follow.p ?? 1
    const from = path[hops - 1]!
    const to = L.g.N[path[hops]!]!
    const dot = p >= 1 ? to : dotAt(L, path, hops, p)
    // arrived: inside the next bhāva's rim (a lord at home's hop, which leaves and comes back to its own node, at its end)
    const arrived = p >= 1 || (path[hops] !== from && len(sub(dot, to)) <= L.g.nu)
    for (let i = 1; i < hops; i++) accent(path[i - 1]!, 'bw-fo', 'bw-fo')
    // the hop's thread behind the dot: how far the dot has run past the rim (it leaves from the node's centre)
    const o = outOf(L, from)
    const run = arrived || !o ? Infinity : p * lengthOf([L.g.N[from]!, ...o.pts, ...(o.loop ? [] : [o.head[0]!]), to]) - len(sub(o.pts[0]!, L.g.N[from]!))
    if (run > 0) accent(from, 'bw-fo', 'bw-fo', run)
    // the dot is seen only on the thread: inside a node's disc (leaving it, or come to rest in the next) it would stand
    // on the numeral, so there it is not drawn (the prototype draws it under the nodes); the ring names the node
    const onThread = !arrived && L.g.N.every((n, k) => k === 0 || len(sub(dot, n)) > L.g.nu)
    rings = [{ at: arrived ? to : L.g.N[from]!, dot: onThread ? dot : null, cls: 'bw-focus', follow: arrived ? path[hops]! : from }]
  }
  const f = st.focus
  if (f !== null && !st.follow) {
    for (const t of L.threads.values()) if (t.y === f) accent(t.x, 'bw-arr', `bw-arr ${RV}`)
    accent(f, 'bw-fo', `bw-fo ${RV}`)
    rings = [{ at: L.g.N[f]!, dot: null, cls: `bw-focus ${RV}` }]
  }
  // the words' knock-outs over the state's threads: each chip or tag a drawn thread runs under, drawn again above it
  for (const k of knocksOver(L, drawn)) if (k.t === 'rect') sb.rect('dynamic', k.x, k.y, k.w, k.h, k.cls, { stroked: k.stroked })
  for (const r of rings) {
    sb.circle('dynamic', r.at[0], r.at[1], L.g.nu, r.cls, r.follow === undefined ? {} : { data: { follow: r.follow } })
    if (r.dot) sb.circle('dynamic', r.dot[0], r.dot[1], DOT_R, 'bw-dot')
  }
  if (f !== null && !st.follow) {
    // the key's focus line: in the first corner (home, its other side, then the far edge) clear of everything, and
    // KEY_ROW_GAP from a line of another corner on its baseline (S17-A3)
    const placed = placeFocusLine(L, focusLines(inp.m, f, inp.w), measure)
    // no corner with room (the narrowest slot, a crowded web): counted, and the card says the line in its readout, its
    // spoken list and Copy as text (SCOPE C21)
    if (placed) drawKeyLine(sb, placed, inp.w, measure, 'dynamic')
    else sb.count('focusLineUnplaced')
  }
  const scene = sb.build()
  LAYOUTS.set(scene, L)
  return scene
}

/** The corners in the key's order from its home corner: home, the other corner of its edge, then the far edge's. */
function cornerOrder(home: Corner): Corner[] {
  const flipX = (k: Corner): Corner => `${k[0]}${k[1] === 'l' ? 'r' : 'l'}` as Corner
  const flipY = (k: Corner): Corner => `${k[0] === 'b' ? 't' : 'b'}${k[1]}` as Corner
  return [home, flipX(home), flipY(home), flipX(flipY(home))]
}

/**
 * A block of key lines (one statement: a line, the tags' rows, the frame's words) placed after the lines already placed,
 * in `corner`: its lines together, one x, 15 px apart, top to bottom in reading order (in a bottom corner the block,
 * not each line, is anchored to the edge), each clear of the drawing (`rim` from the nodes) and of every placed line of
 * another corner (4 px, and KEY_ROW_GAP from one on its baseline, S17-A3); a corner's placed lines never move. The
 * frame and the key's other lines are two statements: where one follows the other in a corner, their boxes stand
 * KEY_ROW_GAP apart, so the frame never reads as the key's heading or its next line (IN-bhavesha §3). The block stands
 * past the corner's lines as they stand (read from the edge out, whatever order they were placed in, and moved off the
 * pitch where a gap moved them). Null where the block has no room there, or where `fits` refuses its place (read before
 * the clearances, which cost more).
 */
function blockIn(g: BwGeom, fixed: readonly KeyPlaced[], rows: readonly KeyLine[], corner: Corner, ka: KeyAvoid, tok: number, rim = 3, fits?: (placed: readonly KeyPlaced[]) => boolean): KeyPlaced[] | null {
  const bottom = corner[0] === 'b'
  const col = fixed.filter((q) => q.corner === corner).sort((a, b) => (bottom ? b.y - a.y : a.y - b.y))
  const plan = keyPlan(g, corner, [...col, ...(bottom ? [...rows].reverse() : rows)], col.length && corner[1] === 'r' ? col[0]!.sx : undefined)
  const last = col[col.length - 1]
  const prev = plan[col.length - 1]
  const next = plan[col.length]
  // the block's first line from the column's last as placed: KEY_ROW_GAP between the frame and the key's lines, else
  // the pitch's own gap (the plan's, which sets every line on the pitch from the edge)
  const gapTo = (a: KeyPlaced, b: KeyPlaced): number => (bottom ? a.box.y0 - b.box.y1 : b.box.y0 - a.box.y1)
  const dy = last && prev && next ? (((last.kind === 'frame') !== (next.kind === 'frame') ? KEY_ROW_GAP : gapTo(prev, next)) - gapTo(last, next)) * (bottom ? -1 : 1) : 0
  const placed = plan.slice(col.length).map((q) => (dy ? { ...q, y: q.y + dy, box: { ...q.box, y0: q.box.y0 + dy, y1: q.box.y1 + dy } } : q))
  if (fits && !fits(placed)) return null
  const others = [...col, ...placed].map((q) => q.box).concat(fixed.filter((q) => q.corner !== corner).map((q) => q.box))
  for (const q of placed) {
    if (q.box.x1 > g.w - KEY_EDGE_X + 1e-6 || !keyClear(g, q.box, ka, tok, rim, others)) return null
    if (fixed.some((o) => o.corner !== corner && boxGap(o.box, q.box) < (sameRow(o.box, q.box) ? KEY_ROW_GAP : 4))) return null
  }
  return bottom ? placed.reverse() : placed
}

/** One key line placed after the lines already placed, in the first corner of `order` with room (`blockIn`). */
function placeLine(g: BwGeom, fixed: readonly KeyPlaced[], line: KeyLine, order: readonly Corner[], ka: KeyAvoid, tok: number): KeyPlaced | null {
  for (const corner of order) {
    const q = blockIn(g, fixed, [line], corner, ka, tok)
    if (q) return q[0]!
  }
  return null
}

/**
 * The key's focus line, its longest wording that has a corner (S17-A3: two items that share a baseline keep KEY_ROW_GAP
 * apart; KEY_CLEAR from the grahas before TOK_CLEAR).
 */
export function placeFocusLine(L: BwLayout, txts: readonly string[], measure: MeasureFn): KeyPlaced | null {
  const ka: KeyAvoid = { avoid: L.avoid, tokens: L.tokens, leaders: L.leaders, threads: [...L.threads.values()], rings: L.rings }
  for (const txt of txts)
    for (const tok of TOK_GAPS) {
      const q = placeLine(L.g, L.key, { kind: 'focus', txt, sw: FOCUS_SWATCH, w: measure(txt, WORD_PX, 400) }, cornerOrder(L.key[0]?.corner ?? 'bl'), ka, tok)
      if (q) return q
    }
  return null
}
