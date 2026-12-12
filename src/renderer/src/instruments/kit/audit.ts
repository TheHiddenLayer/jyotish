/**
 * The instrument audits and their registry (INSTRUMENTS §1.3, §1.14; A7; docs/spec/redesign/IK.md §7).
 *
 * `auditScene` reads a Scene as drawn: text overlaps (two boxes under 1 px apart), clipped texts (outside their
 * region), strokes crossing texts (Liang–Barsky, as `labelStrokes`), texts under 10 px, and every mark that names a
 * frame read back from its drawn geometry by that frame's own inverse (T-ANG in degrees, T-TIME in seconds), counted
 * per frame; a mark its frame cannot read is a failure, never skipped, and so is one read more than 0.01° or 1 s from
 * the value it registers (fail closed: no step need list it). What only the page knows (each text's rendered
 * advance, tabular figures, no `font` shorthand, no ellipsis, the card's HTML text, 24 px targets) is ui/domAudit.ts's,
 * so this module needs no DOM. The results are registered at `window.__verify.instruments[id]` beside `__chartVerify`,
 * and the view requests the kit's cache sends at `window.__verify.viewRequests`.
 */
import { boxGap, clipToBox } from '../../model/wheel'
import { angleAt, angleError, lonYInv, radialRInv, rulerXInv, timeXInv, wrap180 } from './frames'
import type { NoonScan } from './format'
import { strokesOf, type Box, type FramePoint, type FrameTag, type Mark, type Pt, type Scene, type SceneFrame } from './scene'

/** Texts nearer than this are an overlap (INSTRUMENTS §1.3: ≥ 1 px apart). */
export const TEXT_GAP_PX = 1
/** The type floor (I4): no instrument text under 10 px. */
export const MIN_TEXT_PX = 10
/** The rendered advance must equal the layout's within this (INSTRUMENTS §1.3). */
export const ADVANCE_TOLERANCE_PX = 0.25
/** The least pointer target (WCAG 2.5.8; a smaller one passes only by its spacing exception, ui/domAudit.ts). */
export const MIN_TARGET_PX = 24
/**
 * T-ANG (INSTRUMENTS §1.14): a drawn angle within 0.01° of its value: F1, F2, F3 (as an angle), F5's longitude and F6's
 * in-sign degree (INSTRUMENTS-PORT's per-instrument figures, 0.01°·P/30 px on F6 and 0.01°·k on F5, are this degree).
 */
export const ANGLE_TOLERANCE_DEG = 0.01
/** T-TIME (INSTRUMENTS §1.14): a drawn time position within 1 s of its instant: F4, radial time and F5's x. */
export const TIME_TOLERANCE_SEC = 1

export interface FrameReading {
  kind: string
  /** Marks read back through the frame. */
  marks: number
  /** The largest error: degrees for an angular, longitude or ruler frame, seconds for a time frame. */
  errMax: number
  /** The largest time error in seconds (a time frame's `errMax`; an F5 frame's x axis). */
  timeErrMax: number
  /** Marks that named the frame but could not be read (each one a failure). */
  unread: number
}

export interface AuditResult {
  texts: number
  strokes: number
  overlaps: number
  clipped: number
  crossings: number
  /** Texts under 10 px. */
  small: number
  angleErrMax: number
  /** Seconds. */
  timeErrMax: number
  counts: Readonly<Record<string, number>>
  frames: Record<string, FrameReading>
  problems: string[]
}

const inside = (b: Box, r: Box, eps = 1e-6): boolean => b.x0 >= r.x0 - eps && b.y0 >= r.y0 - eps && b.x1 <= r.x1 + eps && b.y1 <= r.y1 + eps

/**
 * The points of a mark a frame reads, each with the values it stands for (IK.md §4): a line at its end farther from a
 * circular or radial frame's centre (its first end in the other frames), a dot at its centre, a rect at its corner,
 * and a path at every vertex, against the path's one value or each vertex's own (`FrameTag.path`, piece for piece).
 * A string: why the mark cannot be read (a sector names no point; a path whose values do not match its pieces).
 */
function readPoints(m: Mark, tag: FrameTag, centre: Pt | null): { p: Pt; at: FramePoint }[] | string {
  const one = 'path' in tag ? null : tag
  if (m.t === 'path') {
    if (one) return m.pieces.flatMap((piece) => piece.map((p) => ({ p, at: one })))
    const path = 'path' in tag ? tag.path : []
    if (path.length !== m.pieces.length || path.some((vals, i) => vals.length !== m.pieces[i]!.length)) return `its ${path.flat().length} vertex values do not match its pieces one for one`
    return m.pieces.flatMap((piece, i) => piece.map((p, j) => ({ p, at: path[i]![j]! })))
  }
  if (!one) return 'it names vertex values but is not a path'
  if (m.t === 'line') {
    if (!centre) return [{ p: m.p0, at: one }]
    const d0 = Math.hypot(m.p0[0] - centre[0], m.p0[1] - centre[1])
    const d1 = Math.hypot(m.p1[0] - centre[0], m.p1[1] - centre[1])
    return [{ p: d1 >= d0 ? m.p1 : m.p0, at: one }]
  }
  if (m.t === 'circle') return [{ p: [m.cx, m.cy], at: one }]
  if (m.t === 'rect') return [{ p: [m.x, m.y], at: one }]
  return 'it has no point to read'
}

/**
 * The errors of one drawn point under a frame: degrees for an angular, longitude or ruler reading, seconds for a time
 * reading. An F5 point gives both (its y against its longitude, its x against its instant); one that names no instant
 * cannot be read (null).
 */
function pointErrors(sf: SceneFrame, p: Pt, at: FramePoint): { deg?: number; sec?: number } | null {
  if (sf.kind === 'circle') return { deg: angleError(sf.f, at.v, angleAt(sf.f.cx, sf.f.cy, p[0], p[1])) }
  if (sf.kind === 'time') return { sec: Math.abs(timeXInv(sf.f, p[0]) - at.v) * 86400 }
  if (sf.kind === 'lon') return at.t === undefined ? null : { deg: Math.abs(wrap180(lonYInv(sf.f, p[1]) - at.v)), sec: Math.abs(timeXInv(sf.tf, p[0]) - at.t) * 86400 }
  if (sf.kind === 'ruler') return { deg: Math.abs(rulerXInv(sf.f, p[0]) - at.v) }
  return { sec: Math.abs(radialRInv(sf.f, Math.hypot(p[0] - sf.cx, p[1] - sf.cy)) - at.v) * 86400 }
}

/**
 * T-ANG / T-TIME: every mark that names a frame, read back from its geometry at every point it is drawn at, per frame,
 * and held to its bounds (fail closed, IK.md §7): a mark read more than ANGLE_TOLERANCE_DEG from its value or
 * TIME_TOLERANCE_SEC from its instant is a problem, whether or not a step's own checks list it.
 */
export function readFrames(scene: Scene): { frames: Record<string, FrameReading>; problems: string[]; angleErrMax: number; timeErrMax: number } {
  const frames: Record<string, FrameReading> = {}
  const problems: string[] = []
  let angleErrMax = 0
  let timeErrMax = 0
  for (const [name, f] of Object.entries(scene.frames)) frames[name] = { kind: f.kind === 'circle' ? f.f.kind : f.kind, marks: 0, errMax: 0, timeErrMax: 0, unread: 0 }
  for (const m of [...scene.static, ...scene.dynamic]) {
    if (!m.frame) continue
    const sf = scene.frames[m.frame.name]
    const r = frames[m.frame.name]
    if (!sf || !r) {
      problems.push(`a ${m.t} (.${m.cls}) names the frame ${m.frame.name}, which the scene does not register`)
      continue
    }
    const centre: Pt | null = sf.kind === 'circle' ? [sf.f.cx, sf.f.cy] : sf.kind === 'radial' ? [sf.cx, sf.cy] : null
    const pts = readPoints(m, m.frame, centre)
    if (typeof pts === 'string') {
      r.unread++
      problems.push(`frame ${m.frame.name}: a ${m.t} (.${m.cls}) cannot be read: ${pts}`)
      continue
    }
    let deg = 0
    let sec = 0
    let why: string | null = null
    for (const { p, at } of pts) {
      const e = pointErrors(sf, p, at)
      if (e === null) {
        why = 'it names no instant (an F5 mark stands for an instant and a longitude)'
        break
      }
      // a degenerate frame or a non-finite coordinate: no reading, so a failure (Math.max would carry NaN silently)
      const bad = [e.deg, e.sec].find((x) => x !== undefined && !Number.isFinite(x))
      if (bad !== undefined) {
        why = `it reads as ${String(bad)}`
        break
      }
      deg = Math.max(deg, e.deg ?? 0)
      sec = Math.max(sec, e.sec ?? 0)
    }
    if (why !== null || pts.length === 0) {
      r.unread++
      problems.push(`frame ${m.frame.name}: a ${m.t} (.${m.cls}) cannot be read: ${why ?? 'it has no point to read'}`)
      continue
    }
    r.marks++
    const off: string[] = []
    if (deg > ANGLE_TOLERANCE_DEG) off.push(`${deg}° from its value (> ${ANGLE_TOLERANCE_DEG}°)`)
    if (sec > TIME_TOLERANCE_SEC) off.push(`${sec} s from its instant (> ${TIME_TOLERANCE_SEC} s)`)
    if (off.length) problems.push(`frame ${m.frame.name}: a ${m.t} (.${m.cls}) is drawn ${off.join(' and ')}`)
    if (sf.kind === 'time' || sf.kind === 'radial') r.errMax = Math.max(r.errMax, sec)
    else r.errMax = Math.max(r.errMax, deg)
    r.timeErrMax = Math.max(r.timeErrMax, sec)
    angleErrMax = Math.max(angleErrMax, deg)
    timeErrMax = Math.max(timeErrMax, sec)
  }
  return { frames, problems, angleErrMax, timeErrMax }
}

/** Whether the part of segment p0 → p1 inside the box is longer than a point (a stroke that only touches is no crossing). */
function crosses(p0: Pt, p1: Pt, b: Box): boolean {
  const c = clipToBox(p0, p1, b)
  return !!c && (c[1] - c[0]) * Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1e-6
}

/** The scene audits (no DOM): overlaps, clipped, crossings, small type and the frame readings. */
export function auditScene(scene: Scene): AuditResult {
  const problems: string[] = []
  const texts = scene.text
  const whole: Box = { x0: 0, y0: 0, x1: scene.w, y1: scene.h }
  let overlaps = 0
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i]!
      const b = texts[j]!
      const gap = boxGap(a.box, b.box)
      if (gap < TEXT_GAP_PX - 1e-9) {
        overlaps++
        problems.push(`overlap: “${a.text}” and “${b.text}” are ${gap.toFixed(2)} px apart (≥ ${TEXT_GAP_PX})`)
      }
    }
  let clipped = 0
  for (const t of texts) {
    const region = t.region ? scene.regions[t.region] : whole
    if (!region) {
      clipped++
      problems.push(`clipped: “${t.text}” names the region ${t.region ?? ''}, which the scene does not register`)
    } else if (!inside(t.box, region) || !inside(t.box, whole)) {
      clipped++
      problems.push(`clipped: “${t.text}” leaves its region${t.region ? ` ${t.region}` : ''}`)
    }
  }
  const strokes = strokesOf(scene)
  let crossings = 0
  for (const t of texts)
    for (const s of strokes) {
      if (s.mark.beneathChips && t.chip) continue
      let hit = false
      for (let k = 1; k < s.pts.length && !hit; k++) hit = crosses(s.pts[k - 1]!, s.pts[k]!, t.box)
      if (hit) {
        crossings++
        problems.push(`crossing: a ${s.mark.t} (.${s.mark.cls}) crosses “${t.text}”`)
      }
    }
  const small = texts.filter((t) => t.size < MIN_TEXT_PX - 1e-9)
  for (const t of small) problems.push(`small: “${t.text}” is ${t.size} px (≥ ${MIN_TEXT_PX})`)
  const fr = readFrames(scene)
  problems.push(...fr.problems)
  for (const [name, r] of Object.entries(fr.frames)) if (r.unread) problems.push(`frame ${name}: ${r.unread} unread`)
  return {
    texts: texts.length,
    strokes: strokes.length,
    overlaps,
    clipped,
    crossings,
    small: small.length,
    angleErrMax: fr.angleErrMax,
    timeErrMax: fr.timeErrMax,
    counts: scene.counts,
    frames: fr.frames,
    problems,
  }
}

/** Whether a scene passes: no overlap, clip, crossing, small text or unread mark, and every reading within its bounds. */
export function auditPasses(a: AuditResult): boolean {
  return (
    a.overlaps === 0 &&
    a.clipped === 0 &&
    a.crossings === 0 &&
    a.small === 0 &&
    Object.values(a.frames).every((f) => f.unread === 0) &&
    a.angleErrMax <= ANGLE_TOLERANCE_DEG &&
    a.timeErrMax <= TIME_TOLERANCE_SEC &&
    a.problems.length === 0
  )
}

// ---------------------------------------------------------------------------------------------- the registry (A7)

/** The problem an entry carries from its scene's commit until its audits have run (IK.md §4, §7). */
export const NOT_AUDITED = 'not audited yet'

export interface InstrumentVerify extends AuditResult {
  /** The last frame times (ms), newest last: each scene's script and layout, and each motion frame's; the e2e takes their p95. */
  frameMs: number[]
  /**
   * The frames recorded since the entry was made, never capped: `frameMs` stops growing at FRAME_WINDOW, so the e2e
   * counts a span's frames by this and reads its times as the last (count − count before) of `frameMs` (IK.md §7).
   */
  frameCount: number
  /** SVG nodes of the drawing. */
  nodes: number
  /** From the mount's first render to the animation frame after its first commit (ms), or null before. */
  firstPaintMs: number | null
  /** The frames the scene registers, by name (the e2e's `angleOf` and `timeOf` invert the drawn geometry with them). */
  frameDefs: Readonly<Record<string, SceneFrame>>
  /** True from a scene's commit until its audits have run; the figures meanwhile are the last audit's, or zeros. */
  pending: boolean
  /** The noon scan the instrument passed to its mount (an unknown birth time, §9), or null. */
  noon: NoonScan | null
}

/** A view request the kit's cache sent: its page-clock instant (ms) and the series it is for (IK.md §13). */
export interface ViewRequestMark {
  at: number
  label: string
}

/** The page's window as the registry reads it (structural: this module is typed without the DOM library). */
interface VerifyHost {
  __verify?: { instruments: Record<string, InstrumentVerify>; viewRequests?: ViewRequestMark[] }
}

function verifyHost(): NonNullable<VerifyHost['__verify']> | null {
  const w = (globalThis as { window?: VerifyHost }).window
  if (w === undefined) return null
  w.__verify ??= { instruments: {} }
  return w.__verify
}

function registry(): Record<string, InstrumentVerify> | null {
  return verifyHost()?.instruments ?? null
}

/** An instrument's entry, made (pending, not audited) where it has none. */
function entry(id: string): InstrumentVerify | null {
  const reg = registry()
  if (!reg) return null
  reg[id] ??= {
    texts: 0,
    strokes: 0,
    overlaps: 0,
    clipped: 0,
    crossings: 0,
    small: 0,
    angleErrMax: 0,
    timeErrMax: 0,
    counts: {},
    frames: {},
    problems: [NOT_AUDITED],
    frameMs: [],
    frameCount: 0,
    nodes: 0,
    firstPaintMs: null,
    frameDefs: {},
    pending: true,
    noon: null,
  }
  return reg[id]
}

/** A scene was committed and its audits are not yet run: the entry is pending and does not pass (IK.md §7). */
export function markPending(id: string): void {
  const e = entry(id)
  if (!e) return
  e.pending = true
  if (!e.problems.includes(NOT_AUDITED)) e.problems = [NOT_AUDITED, ...e.problems]
}

/** Registers an instrument's audits (the scene's and the page's), keeping its frame times and first paint; no longer pending. */
export function registerInstrument(
  id: string,
  a: AuditResult,
  page: { nodes: number; problems: readonly string[]; frames: Readonly<Record<string, SceneFrame>>; noon: NoonScan | null },
): void {
  const e = entry(id)
  if (!e) return
  Object.assign(e, { ...a, problems: [...a.problems, ...page.problems], nodes: page.nodes, frameDefs: page.frames, noon: page.noon, pending: false })
}

/** The first paint of an instrument (once per entry). */
export function recordFirstPaint(id: string, ms: number): void {
  const e = entry(id)
  if (e && e.firstPaintMs === null) e.firstPaintMs = ms
}

/** Keeps the last 600 frame times of an instrument. */
export const FRAME_WINDOW = 600

/** Records a frame's time: kept among the last FRAME_WINDOW, and counted (`frameCount`, never capped). */
export function recordFrame(id: string, ms: number): void {
  const e = entry(id)
  if (!e) return
  e.frameCount += 1
  e.frameMs.push(ms)
  if (e.frameMs.length > FRAME_WINDOW) e.frameMs.splice(0, e.frameMs.length - FRAME_WINDOW)
}

/**
 * Records a view request the cache sent (the last FRAME_WINDOW), so the e2e's `viewSwitch` can time a named exception's
 * series from the view's first request after its key press (INSTRUMENTS §1.11, IK.md §13).
 */
export function recordViewRequest(label: string, at: number): void {
  const h = verifyHost()
  if (!h) return
  const list = (h.viewRequests ??= [])
  list.push({ at, label })
  if (list.length > FRAME_WINDOW) list.splice(0, list.length - FRAME_WINDOW)
}

/** Drops an instrument's entry (its mount went away). */
export function unregisterInstrument(id: string): void {
  const reg = registry()
  if (reg) delete reg[id]
}
