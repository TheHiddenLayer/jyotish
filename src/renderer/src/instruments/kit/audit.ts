/**
 * The instrument audits and their registry (INSTRUMENTS §1.3, §1.14; A7; docs/spec/redesign/IK.md §7).
 *
 * `auditScene` reads a Scene as drawn: text overlaps (two boxes under 1 px apart), clipped texts (outside their
 * region), strokes crossing texts (Liang–Barsky, as `labelStrokes`), texts under 10 px, and every mark that names a
 * frame read back from its drawn geometry by that frame's own inverse (T-ANG in degrees, T-TIME in seconds), counted
 * per frame; a mark its frame cannot read is a failure, never skipped, and so is one read more than 0.01° or 1 s from
 * the value it registers (fail closed: no step need list it). What only the page knows (each text's rendered
 * advance, tabular figures, no `font` shorthand, no ellipsis, the card's HTML text, 24 px targets) is ui/domAudit.ts's,
 * so this module needs no DOM; the `+N` guard (`plusAfterFigure`, SCOPE C86) reads the texts the page draws, as
 * ui/domAudit.ts collects them. The results are registered at `window.__verify.instruments[id]` beside `__chartVerify`;
 * the view requests the kit's cache sends at `window.__verify.viewRequests`, the series a view read from an entry it
 * did not ask at `window.__verify.viewHits`, the cache's cold-start hook at `window.__verify.cache`, the preset of an
 * instrument's state at `window.__verify.prepare` (IK.md §13) and the open of a saved chart on one view at
 * `window.__verify.openChart` (SCOPE C81; IK.md §16).
 */
import { boxGap, clipToBox } from '../../model/wheel'
import { angleAt, angleError, lonYInv, radialRInv, rulerXInv, timeXInv, wrap180 } from './frames'
import type { InstrumentView } from './bus'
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

/**
 * A drawn text as the `+N` guard reads it (SCOPE C86; IK.md §7): its words, the boxes of its first and last lines (one
 * box for a text on one line), in one coordinate space, and its size (px).
 */
export interface DrawnRun {
  text: string
  first: Box
  last: Box
  size: number
}

/** The note's compact count (`+N`, kit/leftOut.ts, SCOPE C64): `+` and whole digits, Latin or Devanagari, a word of its own. */
const PLUS_N = /(?<=^|[\s·])\+[0-9०-९]+(?=$|[\s·])/gu
/** Trailing spaces and `·` separators, set aside before a text's last character is read. */
const TRAILING_SEPARATORS = /[\s·]+$/u
/** A figure, Latin or Devanagari, as a text's last character. */
const ENDS_IN_FIGURE = /[0-9०-९]$/u
/** How far a text before a `+N` may reach past where the `+N`'s text begins (two adjacent texts' boxes, rounded). */
const RUN_TOUCH_PX = 0.5

/**
 * Each drawn `+N` whose nearest text before it on its line, within 2 em, ends in a figure (SCOPE C86; IK.md §7): the
 * count reads as an addend to that figure (`… 3 ⇄ 12 · +1`). The text before it is its own text's words before the
 * `+N` where there are any; else the nearest other run whose last line ends at most 2 em (the `+N` run's size) left of
 * where the `+N` run's first line begins (or `RUN_TOUCH_PX` past it), and whose last line's box holds that line's
 * vertical middle (the same line, so the same baseline).
 */
export function plusAfterFigure(runs: readonly DrawnRun[]): string[] {
  const problems: string[] = []
  const said = runs.map((r) => r.text.replace(TRAILING_SEPARATORS, ''))
  runs.forEach((r, i) => {
    for (const m of r.text.matchAll(PLUS_N)) {
      let before = r.text.slice(0, m.index).replace(TRAILING_SEPARATORS, '')
      if (before === '') {
        const mid = (r.first.y0 + r.first.y1) / 2
        let gap = Infinity
        runs.forEach((o, j) => {
          const g = r.first.x0 - o.last.x1
          if (j === i || said[j] === '' || g < -RUN_TOUCH_PX || g > 2 * r.size || g >= gap || mid < o.last.y0 || mid > o.last.y1) return
          gap = g
          before = said[j]!
        })
      }
      if (ENDS_IN_FIGURE.test(before)) problems.push(`plus: “${m[0]}” follows “${before}” on its line, read as an addend (end the rung in a word, or N not drawn; SCOPE C86)`)
    }
  })
  return problems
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
  /**
   * Whether that first paint was a mount's (`mount`, timed from its first render) or a drawing an `<Activity>` showed
   * again (`show`, timed from the attach: no layout ran anew); null before, or where the drawing does not say (T-PERF
   * times mounts only and fails one that does not say, IK.md §16).
   */
  firstPaintFrom: 'mount' | 'show' | null
  /** The page's count of first paints at this one (0 before): a first paint newer than one read before has a greater count. */
  firstPaintSeq: number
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

/**
 * A series a view read from a cache entry it did not ask (IK.md §13): its page-clock instant, the series, and when the
 * entry's request was sent (a read of an entry sent before a view switch's key press is no cold switch).
 */
export interface ViewHitMark {
  at: number
  label: string
  sentAt: number
}

/**
 * The cache's cold-start hook for the e2e (IK.md §13, R-R, SCOPE C59): `clear` drops the entries no mounted series
 * reads (of one tab, or of all) and returns the series of those it kept; `pausePrefetch` holds the prefetcher (true)
 * or lets it go; `hold` keeps the entries of a key or series pending until `hold(null)` lets every held answer go;
 * `fail` makes every request sent from then whose key starts with its argument, or whose series it names, settle as
 * failed unsent, until `fail(null)` (SCOPE C172(d)); `prefetching` counts the prefetches queued or running (a held
 * queue counts), so a step can wait for them to land.
 */
export interface CacheHook {
  clear(tabId?: string): string[]
  pausePrefetch(on: boolean): void
  hold(key: string | null): void
  fail(key: string | null): void
  prefetching(): number
}

/**
 * The e2e's preset of an instrument's state, and of the tab's open keys and trial offset where given, in the active
 * chart tab before its view first shows (IK.md §13): the tab, or null.
 */
export type PrepareHook = (id: string, view: InstrumentView, open?: Readonly<Record<string, boolean>>, trialOffsetMs?: number) => string | null

/**
 * The e2e's open of a saved chart in a new tab on one view (SCOPE C81; IK.md §16): the chart named `name` opened as
 * the palette opens it, in a tab whose first view is `section` (on its sub-view `sub` where given), so no other view of
 * the tab has mounted, with other views' sub-views preset where `subs` names them (a view → its sub-view; S16: key 5
 * from the Overview reaches Strength on Gati). Resolves to null once the open is dispatched, or to the words saying why
 * it opened none.
 */
export type OpenHook = (name: string, section: string, sub?: string, subs?: Readonly<Record<string, string>>) => Promise<string | null>

/**
 * What T-STATE reads of the active tab's chart (IK.md §16): whether the engine gave it an unknown-time record, whether
 * it carries the engine's `SUNRISE_POLAR` warning (a Vedic-day event missing, astro-core §6.4), its instant as the
 * engine computed it (`chart.time.jdUt`) and its place as entered (`chart.input.place`), so the second chart is known
 * by its instant and place. Lookups only.
 */
export interface ChartFacts {
  unknownTime: boolean
  polar: boolean
  jdUt: number
  place: { lat: number; lon: number }
}

/** The e2e's read of the active tab's chart (`ChartFacts`), or null with no chart tab active. */
export type ChartHook = () => ChartFacts | null

/** The tab's shared selection and hover as a card of an instrument last saw them, each as JSON (`null` for none). */
export interface SharedFocus {
  selection: string
  hover: string
}

/** The page's window as the registry reads it (structural: this module is typed without the DOM library). */
interface VerifyHost {
  __verify?: {
    instruments: Record<string, InstrumentVerify>
    viewRequests?: ViewRequestMark[]
    viewHits?: ViewHitMark[]
    motion?: MotionCount
    cache?: CacheHook
    prepare?: PrepareHook
    openChart?: OpenHook
    activeChart?: ChartHook
    shared?: Record<string, SharedFocus>
  }
}

/**
 * The tweens on the page (IK.md §8): `running`, begun and neither committed nor cancelled; `final`, those whose frame at
 * p = 1 is on screen, committed at the next frame.
 */
export interface MotionCount {
  running: number
  final: number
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
    firstPaintFrom: null,
    firstPaintSeq: 0,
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

/** First paints recorded on the page, for `firstPaintSeq`. */
let firstPaints = 0

/** The first paint of an instrument (once per entry), a mount's or a drawing shown again (null: not said), counted on the page. */
export function recordFirstPaint(id: string, ms: number, from: 'mount' | 'show' | null = null): void {
  const e = entry(id)
  if (!e || e.firstPaintMs !== null) return
  firstPaints += 1
  Object.assign(e, { firstPaintMs: ms, firstPaintFrom: from, firstPaintSeq: firstPaints })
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

/** Records a series a view read from an entry it did not ask (the last FRAME_WINDOW; IK.md §13). */
export function recordViewHit(label: string, at: number, sentAt: number): void {
  const h = verifyHost()
  if (!h) return
  const list = (h.viewHits ??= [])
  list.push({ at, label, sentAt })
  if (list.length > FRAME_WINDOW) list.splice(0, list.length - FRAME_WINDOW)
}

/**
 * Records the tab's shared selection and hover as the card of `id` sees them (`window.__verify.shared[id]`), which the
 * e2e's motion captures name beside a difference (IK.md §16): a state the tab carries is not reported as bare pixels.
 */
export function recordShared(id: string, selection: unknown, hover: unknown): void {
  const h = verifyHost()
  if (!h) return
  ;(h.shared ??= {})[id] = { selection: JSON.stringify(selection ?? null), hover: JSON.stringify(hover ?? null) }
}

/** Puts the cache's cold-start hook at `window.__verify.cache` (kit/cache.ts, at load). */
export function registerCacheHook(hook: CacheHook): void {
  const h = verifyHost()
  if (h) h.cache = hook
}

/** Puts the e2e's preset of an instrument's state at `window.__verify.prepare` (kit/cache.ts, at load). */
export function registerPrepareHook(hook: PrepareHook): void {
  const h = verifyHost()
  if (h) h.prepare = hook
}

/** Puts the e2e's open of a saved chart on a view at `window.__verify.openChart` (ui/InstrumentStatus), or takes it away (null). */
export function registerOpenHook(hook: OpenHook | null): void {
  const h = verifyHost()
  if (!h) return
  if (hook) h.openChart = hook
  else delete h.openChart
}

/** Puts the e2e's read of the active tab's chart at `window.__verify.activeChart` (ui/InstrumentStatus), or takes it away (null). */
export function registerChartHook(hook: ChartHook | null): void {
  const h = verifyHost()
  if (!h) return
  if (hook) h.activeChart = hook
  else delete h.activeChart
}

/** Counts a tween in (+1) or out (−1) of `running` or `final` (`window.__verify.motion`, IK.md §8). */
export function recordMotion(k: keyof MotionCount, d: 1 | -1): void {
  const h = verifyHost()
  if (!h) return
  const m = (h.motion ??= { running: 0, final: 0 })
  m[k] += d
}

/** Drops an instrument's entry (its mount went away). */
export function unregisterInstrument(id: string): void {
  const reg = registry()
  if (reg) delete reg[id]
}
