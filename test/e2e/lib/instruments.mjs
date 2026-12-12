/**
 * Instrument e2e helpers (INSTRUMENTS-PORT §4.12; INSTRUMENTS §1.14; docs/spec/redesign/IK.md §7): what every
 * steps/instruments/<slug>.mjs and <slug>.motion.mjs shares. Each helper reads the drawn page, never the renderer's own
 * layout code: angles and instants are read back from the SVG geometry and inverted here with the frame the instrument
 * registered (`window.__verify.instruments[id].frameDefs`), so a frame's own check never stands in for the reading.
 *
 * - T-ANG / T-TIME: `angleOf`, `valueOf`, `thetaOf`, `readingError`, `timeOf`, `pathVertices`, `readMarks` (every
 *   element that names a frame, read per frame at every point it is drawn at), `checkFrames` (IK.md §16)
 * - T-COUNT: `countMarks`; T-EQ: `eqCompanion`; T-LINK: `linkBothWays` (hover marks and selects nothing; click and Enter
 *   select both ways, with the inspector)
 * - T-AUDIT: `auditInstrument` (fonts ready after the data, both widths, both themes, after a view switch and back, at
 *   the reduced heights with the T-A11Y walk and a probe drag at each; the kit's chrome outside the card by
 *   `pageTextProblems`), `matrixWaiver` (a host view with no instrument on screen is named, never skipped)
 * - T-DIR: `tDir` (the turn of each circular frame read from the drawn angles of its sign labels, `signTurn`, under the
 *   three chart styles and both overrides)
 * - T-MOTION: `frameStrip` (0/25/50/75/100 % of a tween under Playwright's clock, then the cold render)
 * - T-A11Y: `a11yTabStops`, `focusSweep`, `axTree`, `copyEqualsSpoken` (the button reaches `copied`)
 * - T-PERF: `perf` (first paint, scrub, MORPH and node count against INSTRUMENTS §1.11), `viewSwitch` (both widths,
 *   cold and with host B busy; p95, named exceptions and their figures, no movement when a series lands:
 *   `standsWhereItStood`); T-IDLE: `idle`; T-TRAD: `traditionManifest`
 * - T-STATE: `noNoonValues` (its pure part, `scanNoon`, is kit/format.ts's), `stateCoverage` (every declared mode under
 *   the four `COVERED_STATES`, audited, measured and scanned)
 * Every instrument step also calls `ctx.verifyNoDevStrings` (`devStrings` here, with the instrument named).
 */
import { loadavg } from 'node:os'

/** The six widths of I7 (1440 and 1280 for the audits; the rest for T-STATE) and the reduced heights the 06 items asked for. */
export const AUDIT_WIDTHS = [1440, 1280]
export const REDUCED_HEIGHTS = [
  [1280, 720],
  [1280, 800],
  [1366, 768],
  [1440, 800],
]
/** The themes T-AUDIT runs in: the stored theme ids the harness's `setTheme` takes (it throws on any other), and their words. */
export const THEMES = [
  { id: 'parchment-light', label: 'light' },
  { id: 'parchment-dark', label: 'dark' },
]

/** The stored settings (`{ calc, display }`), read through the app's own API; null when they cannot be read. */
async function storedSettings(ctx) {
  return ctx.page.evaluate(async () => {
    const r = await window.jyotish.getSettings()
    return r.ok ? r.value : null
  })
}

/** Waits (up to 3 s) until the stored settings satisfy `ok`, as the harness's `setTheme` does; whether they did. */
async function storedUntil(ctx, ok) {
  for (let t = 0; t < 30; t += 1) {
    const s = await storedSettings(ctx)
    if (s && ok(s)) return true
    await ctx.page.waitForTimeout(100)
  }
  return false
}

const wrap180 = (x) => ((((x + 180) % 360) + 360) % 360) - 180
const wrap360 = (x) => ((x % 360) + 360) % 360

/** The registry entry of an instrument (null before it registers). */
export async function registry(ctx, id) {
  return ctx.page.evaluate((k) => {
    const e = window.__verify?.instruments?.[k]
    return e ? JSON.parse(JSON.stringify(e)) : null
  }, id)
}

/** The SVG angle (degrees, atan2 in screen axes) of a point about a centre. */
export function angleOf(cx, cy, x, y) {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI
}

/**
 * The value a drawn point stands for under a registered frame (the inverse of each built-in frame, written here from
 * INSTRUMENTS §1.2, not imported from the kit): F1 a longitude, F2 a longitude from the Sun's, F3 a count in
 * [0.5, 12.5) (a count drawn a hair before the frame's start reads 0.99999, never 12.99999), F4 an instant (JD UT),
 * F5 a longitude (its instant is x under the frame's `tf`), F6 an in-sign degree, the radial frame an instant. A
 * circular reading is checked as an angle (`readingError`), so the value is for the message only.
 */
export function valueOf(def, [x, y]) {
  if (def.kind === 'circle') {
    const f = def.f
    const th = angleOf(f.cx, f.cy, x, y)
    const s = f.direction === 'anticlockwise' ? -1 : 1
    if (f.kind === 'sky') return f.orientation === 'aries-top' ? wrap360(s * wrap180(th + 90)) : wrap360(s * wrap180(th - 180) + f.asc)
    if (f.kind === 'sun') return wrap360(f.sun + s * wrap180(th + 90))
    return 1 + (wrap360(s * wrap180(th + 90) + 15) - 15) / 30
  }
  if (def.kind === 'time') return def.f.t0 + ((x - def.f.x0) * (def.f.t1 - def.f.t0)) / def.f.W
  if (def.kind === 'lon') return wrap360(def.f.lonRef + (def.f.yRef - y) / def.f.k)
  if (def.kind === 'ruler') return ((x - def.f.x0) * 30) / def.f.P
  const r = Math.hypot(x - def.cx, y - def.cy)
  return def.f.t0 + ((r - def.f.r0) * (def.f.t1 - def.f.t0)) / (def.f.r1 - def.f.r0)
}

/**
 * The SVG angle (degrees in (−180, 180]) at which a circular frame draws a value (INSTRUMENTS §1.2, written here):
 * F1 a longitude from Aries at the top or the Lagna at the left, F2 a longitude by its elongation from the Sun's (the
 * Sun at the top), F3 a count k at 30° a step from the top. `valueOf`'s inverse.
 */
export function thetaOf(f, v) {
  const s = f.direction === 'anticlockwise' ? -1 : 1
  if (f.kind === 'sky') return wrap180(f.orientation === 'aries-top' ? s * v - 90 : 180 + s * (v - f.asc))
  if (f.kind === 'sun') return wrap180(s * wrap180(v - f.sun) - 90)
  return wrap180(s * (v - 1) * 30 - 90)
}

/**
 * The error of one drawn point against the engine's value under a registered frame, with the value read (`got`, for
 * the message): `deg` for a circular frame (the angle between where the point is drawn and where the frame draws the
 * value: F3 included, so a count read across the frame's start is no error of 12), a longitude or a ruler degree;
 * `sec` for a time or radial frame; both for an F5 point, whose engine value is `{ t, lon }`. Null when the point has
 * no reading (not a finite number, or an F5 point given a bare number): unread, a failure.
 */
export function readingError(def, expected, pt) {
  const got = valueOf(def, pt)
  if (!Number.isFinite(got)) return null
  if (def.kind === 'circle') {
    const deg = Math.abs(wrap180(angleOf(def.f.cx, def.f.cy, pt[0], pt[1]) - thetaOf(def.f, expected)))
    return Number.isFinite(deg) ? { deg, got } : null
  }
  if (def.kind === 'time' || def.kind === 'radial') return Number.isFinite(expected) ? { sec: Math.abs(got - expected) * 86400, got } : null
  if (def.kind === 'lon') {
    if (typeof expected !== 'object' || expected === null || !Number.isFinite(expected.t) || !Number.isFinite(expected.lon)) return null
    const t = valueOf({ kind: 'time', f: def.tf }, pt)
    if (!Number.isFinite(t)) return null
    return { deg: Math.abs(wrap180(got - expected.lon)), sec: Math.abs(t - expected.t) * 86400, got, t }
  }
  return Number.isFinite(expected) ? { deg: Math.abs(got - expected), got } : null
}

/**
 * An F5 strand's vertex against the engine's longitude through time (`lonAt(t)`, degrees), allowing the instant read
 * from x the F4 tolerance (`tolSec`): the least longitude error over [t − tolSec, t + tolSec] (0 where the engine's
 * longitude passes the drawn one inside it; the ends' least otherwise, the strand being monotone over 2 s), and
 * whether the instant lies in the frame's window. `lonAt` returning a non-number is a vertex with no engine value.
 */
export function strandVertexError(def, lonAt, pt, tolSec = 1) {
  const lon = valueOf(def, pt)
  const t = valueOf({ kind: 'time', f: def.tf }, pt)
  if (!Number.isFinite(lon) || !Number.isFinite(t)) return null
  const d = tolSec / 86400
  const inWindow = t >= Math.min(def.tf.t0, def.tf.t1) - d && t <= Math.max(def.tf.t0, def.tf.t1) + d
  const e0 = wrap180(lon - lonAt(t - d))
  const e1 = wrap180(lon - lonAt(t + d))
  if (!Number.isFinite(e0) || !Number.isFinite(e1)) return null
  return { deg: e0 * e1 <= 0 ? 0 : Math.min(Math.abs(e0), Math.abs(e1)), t, lon, inWindow }
}

/**
 * The vertices of a path's `d` written with `M`, `L` and `Z` (absolute), as the kit's `piecesD` writes a strand, piece
 * by piece; null for a path with any other command (a sector's arcs: no point to read, so the mark is unread).
 */
export function pathVertices(d) {
  const toks = String(d).match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const pieces = []
  let cur = null
  let nums = []
  const flush = () => {
    if (nums.length % 2) return false
    for (let i = 0; i < nums.length; i += 2) cur.push([nums[i], nums[i + 1]])
    nums = []
    return true
  }
  for (const tk of toks) {
    if (/^[A-Za-z]$/.test(tk)) {
      if (cur && !flush()) return null
      if (tk === 'M') pieces.push((cur = []))
      else if (tk === 'Z') cur = null
      else if (tk !== 'L' || !cur) return null
    } else if (cur) nums.push(Number(tk))
    else return null
  }
  if (cur && !flush()) return null
  return pieces.some((p) => p.length === 0) || pieces.length === 0 ? null : pieces
}

/** T-TIME: the instant (JD UT) an x stands for under a registered time frame. */
export async function timeOf(ctx, id, frame, x) {
  const e = await registry(ctx, id)
  const def = e?.frameDefs?.[frame]
  if (!def || def.kind !== 'time') throw new Error(`timeOf: ${id} registers no time frame ${frame}`)
  return valueOf(def, [x, 0])
}

/**
 * The points a frame reads of an element as drawn (IK.md §4): a line's end farther from a circular or radial frame's
 * centre (its first end otherwise), a circle's centre, a rect's corner, every vertex of a path (`pathVertices`); null
 * when it has none (a path drawn with arcs).
 */
function readPointsOf(def, d) {
  const n = (a) => Number(d.attrs[a])
  if (d.tag === 'line') {
    const p0 = [n('x1'), n('y1')]
    const p1 = [n('x2'), n('y2')]
    const c = def.kind === 'circle' ? [def.f.cx, def.f.cy] : def.kind === 'radial' ? [def.cx, def.cy] : null
    return [c && Math.hypot(p1[0] - c[0], p1[1] - c[1]) >= Math.hypot(p0[0] - c[0], p0[1] - c[1]) ? p1 : p0]
  }
  if (d.tag === 'circle') return [[n('cx'), n('cy')]]
  if (d.tag === 'rect') return [[n('x'), n('y')]]
  if (d.tag === 'path') return pathVertices(d.attrs.d ?? '')?.flat() ?? null
  return null
}

/**
 * Every element of the instrument's drawing that names a frame (`data-frame`), read from its geometry as drawn at
 * every point the frame reads (`readPointsOf`). Returns, per frame, `{ key, tag, points, value }`: `key` the element's
 * `data-id`, `points` the points read (null: unread, a failure), `value` the first point's reading for messages.
 */
export async function readMarks(ctx, id) {
  const e = await registry(ctx, id)
  if (!e) throw new Error(`readMarks: ${id} is not registered`)
  const drawn = await ctx.page.evaluate((k) => {
    const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
    if (!svg) return null
    return [...svg.querySelectorAll('[data-frame]')].map((el) => ({
      frame: el.getAttribute('data-frame'),
      key: el.getAttribute('data-id'),
      tag: el.tagName,
      attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
    }))
  }, id)
  if (!drawn) throw new Error(`readMarks: ${id} draws no .inst-svg`)
  const per = {}
  for (const d of drawn) {
    const def = e.frameDefs[d.frame]
    const list = (per[d.frame] ??= [])
    const points = def ? readPointsOf(def, d) : null
    // a reading that is not a number (a degenerate frame, a coordinate the page wrote as NaN) is unread: a failure,
    // never an error of NaN that no tolerance comparison catches
    const ok = !!points && points.length > 0 && points.every((p) => Number.isFinite(valueOf(def, p)))
    list.push({ key: d.key, tag: d.tag, points: ok ? points : null, value: ok ? valueOf(def, points[0]) : null })
  }
  return per
}

/**
 * The problems of one frame's marks against the engine (pure; `checkFrames` reads the page): `values` maps a key to
 * its engine value (an F5 point's `{ t, lon }`), checked at every point read (degrees within `tol` for an angular,
 * longitude or ruler frame, F3's as an angle; seconds within `tol` for a time or radial frame; an F5 point in both,
 * its instant within `tolSec`, 1 s by default); `lonAt` maps an F5 strand's key to the engine's longitude through
 * time, checked at every vertex (`strandVertexError`). Every key must be drawn; every mark that names the frame must be
 * read.
 */
export function frameProblems(def, marks, { values = {}, lonAt = {}, tol, tolSec = 1 }) {
  const bad = []
  const unread = marks.filter((m) => m.points === null).length
  if (unread) bad.push(`${unread} unread`)
  for (const [key, v] of Object.entries(values)) {
    const got = marks.filter((m) => m.key === key && m.points !== null)
    if (!got.length) bad.push(`${key} not drawn`)
    for (const m of got)
      for (const p of m.points) {
        const r = readingError(def, v, p)
        if (r === null) bad.push(`${key}: a point at (${p.join(', ')}) has no reading against ${JSON.stringify(v)}`)
        else {
          if (r.deg !== undefined && r.deg > tol) bad.push(`${key} reads ${r.got} for ${JSON.stringify(v)} (${r.deg}° > ${tol}°)`)
          const secTol = def.kind === 'lon' ? tolSec : tol
          if (r.sec !== undefined && r.sec > secTol) bad.push(`${key} reads ${def.kind === 'lon' ? r.t : r.got} for ${JSON.stringify(v)} (${r.sec} s > ${secTol} s)`)
        }
      }
  }
  for (const [key, at] of Object.entries(lonAt)) {
    const got = marks.filter((m) => m.key === key && m.points !== null)
    if (!got.length) bad.push(`${key} not drawn`)
    for (const m of got)
      for (const p of m.points) {
        const r = strandVertexError(def, at, p, tolSec)
        if (r === null) bad.push(`${key}: a vertex at (${p.join(', ')}) has no engine longitude`)
        else if (!r.inWindow) bad.push(`${key}: a vertex at ${r.t} lies outside the frame's window`)
        else if (r.deg > tol) bad.push(`${key}: the vertex at ${r.t} reads ${r.lon}, ${r.deg}° from the engine's (> ${tol}°)`)
      }
  }
  return bad
}

/**
 * T-ANG / T-TIME against the engine: `expected` maps a frame name to `{ values, lonAt, tol, tolSec }`
 * (`frameProblems`). Every expected key must be drawn and read within its tolerance at every point; a mark that names
 * the frame and cannot be read fails.
 */
export async function checkFrames(ctx, id, expected) {
  const per = await readMarks(ctx, id)
  const e = await registry(ctx, id)
  for (const [frame, want] of Object.entries(expected)) {
    const def = e.frameDefs[frame]
    const marks = per[frame] ?? []
    const bad = def ? frameProblems(def, marks, want) : [`${frame} is not registered`]
    const n = Object.keys(want.values ?? {}).length + Object.keys(want.lonAt ?? {}).length
    ctx.check(bad.length === 0, `${id}: frame ${frame} read from the drawn geometry, ${marks.length} marks, ${n} engine values within ${want.tol}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
  }
}

/** T-COUNT: the count a kind registers and, with a selector, the elements drawn for it inside the instrument. */
export async function countMarks(ctx, id, kind, selector) {
  const e = await registry(ctx, id)
  const drawn = selector ? await ctx.page.locator(`[data-inst="${id}"] svg.inst-svg ${selector}`).count() : null
  return { registered: e?.counts?.[kind] ?? 0, drawn }
}

/**
 * T-EQ: the instrument and its traditional companion state the same facts. `readInstrument` and `readCompanion` are
 * page functions returning `{ key → text }`; every key of either must be in both, with equal text.
 */
export async function eqCompanion(ctx, label, readInstrument, readCompanion) {
  const a = await ctx.page.evaluate(readInstrument)
  const b = await ctx.page.evaluate(readCompanion)
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
  const bad = keys.filter((k) => a[k] !== b[k]).map((k) => `${k}: “${a[k] ?? 'absent'}” vs “${b[k] ?? 'absent'}”`)
  ctx.check(keys.length > 0 && bad.length === 0, `${label}: the instrument and its companion agree on ${keys.length} facts${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
}

/**
 * T-LINK (IK.md §16): `o.instr` and `o.companion` select one key's element in the instrument and in its companion;
 * `o.linked` and `o.selected` are the selector suffixes of the linked (hover) and selected states; `o.inspector`
 * selects the inspector, which must name `o.key` once the key is selected; `o.clear` (default Escape) clears the
 * selection between presses. A hover on either side marks its counterpart and selects nothing; a click on the
 * instrument, Enter on the companion, a click on the companion and Enter on the instrument each select the key in both
 * views and show it in the inspector.
 */
export async function linkBothWays(ctx, label, o) {
  const page = ctx.page
  const count = (sel) => page.locator(sel).count()
  const selected = async () => [await count(`${o.instr}${o.selected}`), await count(`${o.companion}${o.selected}`)]
  const clear = o.clear ?? (() => page.keyboard.press('Escape'))
  await page.locator(o.instr).first().hover()
  const toCompanion = await count(`${o.companion}${o.linked}`)
  const hoverSel1 = await selected()
  await page.locator(o.companion).first().hover()
  const toInstrument = await count(`${o.instr}${o.linked}`)
  const hoverSel2 = await selected()
  await page.mouse.move(2, 2)
  const noneSelected = [...hoverSel1, ...hoverSel2].every((n) => n === 0)
  ctx.check(toCompanion > 0 && toInstrument > 0 && noneSelected, `${label}: a hover links both ways and selects nothing (instrument to companion ${toCompanion}, companion to instrument ${toInstrument}, selected while hovering ${[...hoverSel1, ...hoverSel2].join('/')})`)
  const ways = [
    ['a click on the instrument', () => page.locator(o.instr).first().click()],
    ['Enter on the companion', () => page.locator(o.companion).first().focus().then(() => page.keyboard.press('Enter'))],
    ['a click on the companion', () => page.locator(o.companion).first().click()],
    ['Enter on the instrument', () => page.locator(o.instr).first().focus().then(() => page.keyboard.press('Enter'))],
  ]
  for (const [what, act] of ways) {
    await clear()
    await act()
    const [a, b] = await selected()
    const inspector = (await page.locator(o.inspector).first().textContent().catch(() => null)) ?? ''
    ctx.check(a > 0 && b > 0 && inspector.includes(o.key), `${label}: ${what} selects ${o.key} in both views (${a}, ${b}) and the inspector shows it${inspector.includes(o.key) ? '' : ` (inspector: “${inspector.slice(0, 80)}”)`}`)
  }
  await clear()
  await page.mouse.move(2, 2)
}

/**
 * Waits for the instrument's entry (made at its scene's commit), the fonts and two frames, then for its audits (the
 * entry no longer `pending`: they run once a scene has stood 150 ms, in an idle callback; IK.md §4).
 */
export async function settled(ctx, id) {
  await ctx.page.waitForFunction((k) => !!window.__verify?.instruments?.[k], id)
  await ctx.page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))))
  await ctx.page.waitForFunction((k) => window.__verify?.instruments?.[k]?.pending === false, id)
}

/** `settled` under Playwright's clock (the motion steps): the clock is run in 50 ms steps until the entry is audited. */
async function settledOnClock(ctx, id) {
  for (let ran = 0; ran <= 5000; ran += 50) {
    if (await ctx.page.evaluate((k) => window.__verify?.instruments?.[k]?.pending === false, id)) return
    await ctx.page.clock.runFor(50)
  }
  ctx.check(false, `${id}: audited within 5 s of the clock`)
}

/** The kit's own chrome outside the instrument cards (IK.md §16 T-AUDIT): the instant chip, the trial chip, the status item. */
export const KIT_CHROME = ['.inst-instant', '.inst-trial', '.inst-status']

/**
 * The HTML text problems under the elements `selectors` find (self-contained: it runs in the page, and in the unit
 * tests on the fake document), by the rules of ui/domAudit.ts's card checks: an own text with a literal ellipsis; where
 * it is drawn (not in `.visually-hidden`), an own text under 10 px as rendered; and a box that draws text (its subtree's,
 * outside `.visually-hidden` and `<svg>`) whose content overflows it across (`scrollWidth > clientWidth`): with
 * `text-overflow: ellipsis` it shows an ellipsis, with `overflow-x` not `visible` it clips; or down
 * (`scrollHeight > clientHeight`), with `overflow-y` not `visible`: it clips. The cut is read on the box, since its text
 * may lie in inline children, which have no scroll size.
 */
export function pageTextProblems(selectors) {
  const SVG = 'http://www.w3.org/2000/svg'
  const problems = []
  const hidden = (e) => (e.getAttribute('class') ?? '').split(/\s+/).includes('visually-hidden')
  const own = (e) => {
    let t = ''
    for (const c of e.childNodes) if (c.nodeType === 3) t += c.textContent ?? ''
    return t.trim()
  }
  const drawnText = (e) => {
    let t = ''
    const take = (n) => {
      for (const c of n.childNodes)
        if (c.nodeType === 3) t += c.textContent ?? ''
        else if (c.nodeType === 1 && c.namespaceURI !== SVG && !hidden(c)) take(c)
    }
    take(e)
    return t.trim()
  }
  const walk = (e, drawn) => {
    if (e.namespaceURI === SVG) return
    const shown = drawn && !hidden(e)
    const text = own(e)
    if (text.includes('…')) problems.push(`ellipsis: “${text}” is written with an ellipsis`)
    if (shown) {
      const cs = getComputedStyle(e)
      if (text && parseFloat(cs.fontSize) < 10 - 1e-9) problems.push(`small: “${text}” renders at ${cs.fontSize}`)
      const across = e.scrollWidth > e.clientWidth
      const down = e.scrollHeight > e.clientHeight
      const all = across || down ? drawnText(e) : ''
      if (all && across && cs.textOverflow === 'ellipsis') problems.push(`ellipsis: “${all}” is cut with text-overflow: ellipsis`)
      if (all && across && cs.overflowX !== 'visible') problems.push(`clipped: “${all}” is cut by its box (${e.scrollWidth} px of text in ${e.clientWidth} px)`)
      if (all && down && cs.overflowY !== 'visible') problems.push(`clipped: “${all}” is cut by its box below (${e.scrollHeight} px of text in ${e.clientHeight} px)`)
    }
    for (const c of e.children) walk(c, shown)
  }
  for (const sel of selectors) for (const e of document.querySelectorAll(sel)) walk(e, true)
  return problems
}

/** T-ANG and T-TIME's bounds (INSTRUMENTS §1.14; IK.md §7): every mark that names a frame, within 0.01° and 1 s. */
export const ANGLE_TOLERANCE_DEG = 0.01
export const TIME_TOLERANCE_SEC = 1

/**
 * One audit reading: overlaps, clipped, crossings and small type 0, every frame read, every reading within T-ANG's
 * 0.01° (`angleErrMax`) and T-TIME's 1 s (`timeErrMax`; a figure that is not a number fails), no page problem (the
 * drawing's and its card's, registered), and none in the kit's chrome outside the card.
 */
async function auditOnce(ctx, id, where) {
  await settled(ctx, id)
  const e = await registry(ctx, id)
  const unread = Object.entries(e.frames).filter(([, f]) => f.unread > 0)
  const chrome = await ctx.page.evaluate(pageTextProblems, KIT_CHROME)
  // a figure that is not a number (absent, or NaN, which the registry's JSON reads back as null) is no reading: it fails
  const within = (x, tol) => typeof x === 'number' && x <= tol
  const off = []
  if (!within(e.angleErrMax, ANGLE_TOLERANCE_DEG)) off.push(`T-ANG: a mark ${e.angleErrMax}° from its value (> ${ANGLE_TOLERANCE_DEG}°)`)
  if (!within(e.timeErrMax, TIME_TOLERANCE_SEC)) off.push(`T-TIME: a mark ${e.timeErrMax} s from its instant (> ${TIME_TOLERANCE_SEC} s)`)
  const ok = e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && unread.length === 0 && off.length === 0 && e.problems.length === 0 && chrome.length === 0
  const frames = Object.entries(e.frames)
    .map(([n, f]) => `${n} ${f.marks}`)
    .join(', ')
  ctx.check(
    ok,
    `${id} ${where}: ${e.texts} texts, ${e.strokes} strokes, 0 overlaps / clipped / crossings / small, frames ${frames || 'none'} within ${ANGLE_TOLERANCE_DEG}° and ${TIME_TOLERANCE_SEC} s, the kit's chrome clean${ok ? '' : ` (${[...off, ...e.problems, ...chrome].slice(0, 4).join('; ')})`}`,
  )
  return e
}

/** The T-A11Y walk: one Tab stop in the drawing, focused, then the focus sweep over `keys`. */
async function a11yWalk(ctx, id, keys, where) {
  await a11yTabStops(ctx, id, where)
  await ctx.page.locator(`[data-inst="${id}"] svg.inst-svg [tabindex="0"]`).first().focus()
  await focusSweep(ctx, id, keys, where)
}

/**
 * T-AUDIT (INSTRUMENTS-PORT §4.12): at 1440 and 1280 in light and dark (`THEMES`); then after a switch to another view
 * and back (`opts.away`, `opts.back`: async functions); then at each of the reduced heights, where a card whose body
 * scrolls is audited, walked by T-A11Y (`a11yTabStops`, then `focusSweep` over `opts.keys`) and dragged by its probe
 * (`opts.drag`: an async function, audited again after it). An instrument with no probe names why in `opts.noProbe`
 * instead of a drag. Each of these is required: a step that leaves one out fails a check that names it, never skips the
 * pass. The theme the step began in is put back.
 */
export async function auditInstrument(ctx, id, opts = {}) {
  const was = (await storedSettings(ctx))?.display.theme ?? null
  for (const w of AUDIT_WIDTHS)
    for (const t of THEMES) {
      await ctx.setWindow(w, 900)
      await ctx.setTheme(t.id)
      await auditOnce(ctx, id, `at ${w} ${t.label}`)
    }
  if (was !== null && was !== THEMES[THEMES.length - 1].id) await ctx.setTheme(was)
  const switched = typeof opts.away === 'function' && typeof opts.back === 'function'
  if (switched) {
    await opts.away()
    await opts.back()
    await auditOnce(ctx, id, 'after a switch away and back')
  } else ctx.check(false, `${id}: T-AUDIT after a switch to another view and back: the step gives no away and back (INSTRUMENTS-PORT §4.12)`)
  const keys = Array.isArray(opts.keys) ? opts.keys : []
  if (!keys.length) ctx.check(false, `${id}: T-A11Y at the reduced heights: the step gives no keys to sweep (INSTRUMENTS-PORT §4.12)`)
  const drag = typeof opts.drag === 'function' ? opts.drag : null
  const noProbe = typeof opts.noProbe === 'string' && opts.noProbe.trim() ? opts.noProbe.trim() : null
  if (drag && noProbe) ctx.check(false, `${id}: the step gives both a probe drag and a reason it has no probe (${noProbe})`)
  else if (noProbe) ctx.pass(`${id}: no probe to drag at the reduced heights (${noProbe})`)
  else if (!drag) ctx.check(false, `${id}: a probe drag at the reduced heights: the step gives no drag and no reason it has no probe (INSTRUMENTS-PORT §4.12)`)
  for (const [w, h] of REDUCED_HEIGHTS) {
    const where = `at ${w} × ${h}`
    await ctx.setWindow(w, h)
    await auditOnce(ctx, id, where)
    if (keys.length) await a11yWalk(ctx, id, keys, where)
    if (drag && !noProbe) {
      await drag()
      await auditOnce(ctx, id, `${where} after a probe drag`)
    }
  }
  await ctx.setWindow(1440, 900)
}

/** A host view with no instrument card on screen (Vargas Matrix): named as waived from the instrument audits. */
export async function matrixWaiver(ctx, id, why) {
  const cards = await ctx.page.locator(`[data-inst="${id}"]:visible`).count()
  ctx.check(cards === 0, `${id}: waived from the instrument audits here (${why}); no card of it on screen`)
}

/**
 * T-DIR's cases (INSTRUMENTS §1.14, I2): the chart style (by the name `ctx.setStyle` takes), `display.wheel.direction`,
 * and the way every circular frame must turn on screen. Under `auto` South Indian turns clockwise, North and East Indian
 * anticlockwise; an explicit direction wins over the style (both overrides, each against its style). Each case turns
 * the other way from the one before it, so a drawing not yet redrawn never reads as the next case's.
 */
export const DIR_CASES = [
  { style: 'North', direction: 'auto', turn: 'anticlockwise' },
  { style: 'South', direction: 'auto', turn: 'clockwise' },
  { style: 'East', direction: 'auto', turn: 'anticlockwise' },
  { style: 'North', direction: 'clockwise', turn: 'clockwise' },
  { style: 'South', direction: 'anticlockwise', turn: 'anticlockwise' },
]

/**
 * The way a circular frame turns on screen, from the drawn centres of its sign labels (`{ sign, x, y }`, sign 0 for
 * Meṣa) about the frame's centre, never from the direction the frame registers: for each pair of labels next to each
 * other in sign order (the last with the first), the angle from the earlier sign's centre to the later's is positive,
 * in the SVG's y-down axes, where the frame turns clockwise. A pair of opposite signs says nothing and is skipped.
 * Returns `{ turn, pairs }`, or `{ turn: null, pairs, why }` with fewer than two labels, two drawn within 1° of each
 * other, or pairs that disagree.
 */
export function signTurn(cx, cy, labels) {
  const at = [...labels].sort((a, b) => a.sign - b.sign).map((l) => ({ sign: l.sign, th: angleOf(cx, cy, l.x, l.y) }))
  if (at.length < 2) return { turn: null, pairs: 0, why: `${at.length} sign labels drawn, two needed` }
  let cw = 0
  let acw = 0
  for (let i = 0; i < (at.length === 2 ? 1 : at.length); i++) {
    const a = at[i]
    const b = at[(i + 1) % at.length]
    const dv = wrap180((b.sign - a.sign) * 30)
    if (dv === 0 || dv === -180) continue
    const dt = wrap180(b.th - a.th)
    if (!(Math.abs(dt) >= 1)) return { turn: null, pairs: cw + acw, why: `signs ${a.sign} and ${b.sign} drawn within 1° of each other` }
    if (dt / dv > 0) cw += 1
    else acw += 1
  }
  if (cw + acw === 0) return { turn: null, pairs: 0, why: 'no two sign labels that are not opposite' }
  if (cw && acw) return { turn: null, pairs: cw + acw, why: `the sign labels disagree (${cw} pairs clockwise, ${acw} anticlockwise)` }
  return { turn: cw ? 'clockwise' : 'anticlockwise', pairs: cw + acw }
}

/**
 * Each circular frame the instrument registers, with its turn read from the drawing (`signTurn`): its sign labels are
 * the `<text>` elements that name it in `data-circle` and their sign in `data-sign` (the kit's bezel writes both), each
 * read at the centre of its rendered box. A label that names no registered circular frame is reported too.
 */
async function drawnTurns(ctx, id) {
  const e = await registry(ctx, id)
  const labels =
    (await ctx.page.evaluate((k) => {
      const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
      if (!svg) return null
      return [...svg.querySelectorAll('text[data-sign][data-circle]')].map((t) => {
        const b = t.getBBox()
        return { circle: t.getAttribute('data-circle'), sign: Number(t.getAttribute('data-sign')), x: b.x + b.width / 2, y: b.y + b.height / 2 }
      })
    }, id)) ?? []
  const circles = Object.entries(e?.frameDefs ?? {}).filter(([, d]) => d.kind === 'circle')
  const out = circles.map(([name, d]) => ({ name, ...signTurn(d.f.cx, d.f.cy, labels.filter((l) => l.circle === name)) }))
  for (const name of new Set(labels.map((l) => l.circle))) if (!circles.some(([n]) => n === name)) out.push({ name, turn: null, pairs: 0, why: 'sign labels that name no registered circular frame' })
  return out
}

/** `display.wheel.direction` through Settings, as a user sets it (`auto` is "Follow the chart style"), then back to the chart. */
export async function setWheelDirection(ctx, value) {
  const page = ctx.page
  await ctx.openSettings()
  const find = page.getByRole('searchbox', { name: 'Find a setting' })
  await find.fill('wheel direction')
  const row = page.locator('.view-settings .st-row[data-key$="display.wheel.direction"]').filter({ visible: true }).first()
  await row.waitFor({ timeout: 10_000 })
  await row.locator('select').selectOption(value)
  await find.fill('')
  await ctx.toWorkspace()
}

/** Waits (up to 5 s) for the instrument audited with every circular frame registered turning `turn`; whether it was. */
async function redrawnTurning(ctx, id, turn) {
  for (let t = 0; t < 25; t += 1) {
    await settled(ctx, id)
    const circles = Object.values((await registry(ctx, id))?.frameDefs ?? {}).filter((d) => d.kind === 'circle')
    if (circles.length && circles.every((d) => d.f.direction === turn)) return true
    await ctx.page.waitForTimeout(200)
  }
  return false
}

/**
 * T-DIR (INSTRUMENTS §1.14, I2): under each of `DIR_CASES` (the chart style by `ctx.setStyle`, the direction by
 * `opts.setDirection`, Settings by default, each waited for in the stored settings; then `opts.show()`, where the step
 * must bring the instrument back on screen), once the instrument is redrawn and audited, every circular frame it
 * registers turns on screen the case's way, read from the drawn angles of its sign labels (`signTurn`), never from the
 * direction the frame registers, which the wait reads only to know the drawing is the case's. The style and direction
 * the step began with are put back.
 */
export async function tDir(ctx, id, opts = {}) {
  const setDirection = opts.setDirection ?? ((v) => setWheelDirection(ctx, v))
  const was = (await storedSettings(ctx))?.display ?? null
  for (const c of DIR_CASES) {
    await ctx.setStyle(c.style)
    await setDirection(c.direction)
    const stored = await storedUntil(ctx, (s) => s.display.chartStyle === c.style.toLowerCase() && s.display.wheel.direction === c.direction)
    if (opts.show) await opts.show()
    const redrawn = await redrawnTurning(ctx, id, c.turn)
    const turns = await drawnTurns(ctx, id)
    const bad = turns.filter((t) => t.turn !== c.turn).map((t) => `${t.name}: ${t.turn ?? t.why}`)
    if (!stored) bad.push('the stored settings never read the case')
    if (!redrawn) bad.push(`a circular frame registers another direction (${c.turn} expected)`)
    if (!turns.length) bad.push('no circular frame registered')
    ctx.check(
      bad.length === 0,
      `${id}: T-DIR, chart style ${c.style} Indian, wheel direction ${c.direction}: ${turns.map((t) => `${t.name} turns ${t.turn ?? 'unread'} on screen (${t.pairs} sign pairs)`).join(', ') || 'nothing read'}, ${c.turn} expected${bad.length ? ` (${bad.join('; ')})` : ''}`,
    )
  }
  if (was) {
    await ctx.setStyle(was.chartStyle[0].toUpperCase() + was.chartStyle.slice(1))
    await setDirection(was.wheel.direction)
    await storedUntil(ctx, (s) => s.display.chartStyle === was.chartStyle && s.display.wheel.direction === was.wheel.direction)
    if (opts.show) await opts.show()
  }
}

/** The instrument's drawing serialised (the DOM T-MOTION compares; ids and the motion layer's emptiness included). */
async function serialise(ctx, id) {
  return ctx.page.evaluate((k) => {
    const svg = document.querySelector(`[data-inst="${k}"] svg.inst-svg`)
    return svg ? new XMLSerializer().serializeToString(svg) : null
  }, id)
}

/**
 * T-MOTION under Playwright's clock (installed by the motion step): runs `action`, captures the drawing at 0, 25, 50,
 * 75 and 100 % of `durationMs` (a shot each), then `cold()` (a remount at the final state, e.g. a view switch away and
 * back) and compares the last frame with the cold render: the same serialisation, then the same pixels.
 */
export async function frameStrip(ctx, id, label, action, durationMs, cold) {
  const page = ctx.page
  const card = page.locator(`[data-inst="${id}"] .inst-b`)
  await action()
  let done = 0
  for (const pc of [0, 25, 50, 75, 100]) {
    const to = (durationMs * pc) / 100
    if (to > done) await page.clock.runFor(to - done)
    done = to
    await ctx.shot(`${id}-${label}-${pc}`, card)
  }
  await page.clock.runFor(32)
  const last = await serialise(ctx, id)
  const lastPx = await card.screenshot()
  await cold()
  await settledOnClock(ctx, id)
  const coldDom = await serialise(ctx, id)
  const coldPx = await card.screenshot()
  ctx.check(last !== null && last === coldDom, `${id} ${label}: the last frame's DOM is the cold render's`)
  ctx.check(lastPx.equals(coldPx), `${id} ${label}: the last frame's pixels are the cold render's`)
}

/** CSS REVEALs, checked by seeking `document.getAnimations()` to their ends. */
export async function revealsEnd(ctx, id) {
  return ctx.page.evaluate((k) => {
    const root = document.querySelector(`[data-inst="${k}"]`)
    const anims = document.getAnimations().filter((a) => root?.contains(a.effect?.target ?? null))
    for (const a of anims) a.finish()
    return anims.length
  }, id)
}

/** T-A11Y: one Tab stop inside the drawing (roving tabIndex); `where` names the size it is read at in the check. */
export async function a11yTabStops(ctx, id, where = '') {
  const n = await ctx.page.locator(`[data-inst="${id}"] svg.inst-svg [tabindex="0"]`).count()
  ctx.check(n === 1, `${id}${where ? ` ${where}` : ''}: one Tab stop inside the drawing (${n})`)
  return n
}

/**
 * The focus sweep: each key's ring read two animation frames after the key, from a capture taken for that key (never
 * one taken before it). `keys`: the keys to press in turn; every focused target must show a visible ring. `where` names
 * the size it is read at in the check.
 */
export async function focusSweep(ctx, id, keys, where = '') {
  const page = ctx.page
  const bad = []
  for (const [i, key] of keys.entries()) {
    await page.keyboard.press(key)
    const ring = await page.evaluate(
      (k) =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const a = document.activeElement
              const inside = !!a && !!document.querySelector(`[data-inst="${k}"]`)?.contains(a)
              const cs = a ? getComputedStyle(a) : null
              const visible = !!cs && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2))
              resolve({ inside, visible, key: a?.getAttribute('data-hit') ?? a?.tagName ?? null })
            }),
          ),
        ),
      id,
    )
    if (!ring.inside || !ring.visible) bad.push(`${i}:${key} ${ring.key} ${ring.inside ? 'no ring' : 'focus left the instrument'}`)
  }
  ctx.check(bad.length === 0, `${id}${where ? ` ${where}` : ''}: a visible focus ring at each of ${keys.length} keys${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
}

/** The accessibility subtree of the instrument (names, roles, values), for IQ's VoiceOver comparison. */
export async function axTree(ctx, id) {
  const card = ctx.page.locator(`[data-inst="${id}"]`)
  return card.ariaSnapshot()
}

/**
 * Presses the card's Copy as text and waits for its answer: the button's `data-state` (`copied`, or `failed` when the
 * clipboard refused it) and the clipboard's text.
 */
async function pressCopy(ctx, id) {
  const page = ctx.page
  const sel = `[data-inst="${id}"] .inst-h button[aria-label$=" as text"]`
  await page.locator(sel).click()
  await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') !== 'idle', sel, { timeout: 2000 }).catch(() => undefined)
  const state = await page.locator(sel).getAttribute('data-state')
  const text = await ctx.app.evaluate(({ clipboard }) => clipboard.readText())
  return { state, text }
}

/**
 * T-A11Y: Copy as text puts exactly the spoken list on the clipboard (the card's own list, `.inst-spoken`, one line per
 * item), and the button says it did (`data-state="copied"`).
 */
export async function copyEqualsSpoken(ctx, id) {
  const spoken = await ctx.page.locator(`[data-inst="${id}"] .inst-spoken li`).allTextContents()
  const { state, text } = await pressCopy(ctx, id)
  ctx.check(state === 'copied', `${id}: Copy as text reached copied (${state})`)
  ctx.check(spoken.length > 0 && text === spoken.join('\n'), `${id}: Copy as text is the spoken list, line for line (${spoken.length} lines)`)
}

/**
 * The noon values of a scan that stand alone in a text once the scan's ends (the day paths and ranges the kit writes,
 * in figures and in words) are removed: kit/format.ts `scanNoon`, which format.test.ts holds this equal to.
 */
export function scanNoon(text, scan) {
  let rest = text
  for (const end of scan.ends) rest = rest.split(end).join(' ')
  return scan.values.filter((v) => standsAlone(rest, v.text)).map((v) => ({ graha: v.graha, format: v.format, found: v.text }))
}

/**
 * T-STATE (R-K): with the time unknown, no single longitude or motion of a graha that moves 1′ or more over the day, in
 * any format, in the `scopes` (selectors: the instrument, its companion, the inspector; the card's spoken list is in
 * the card) or in Copy as text. The values and the ends removed first are the instrument's registered `noon` scan.
 */
export async function noNoonValues(ctx, id, scopes) {
  await settled(ctx, id)
  const scan = (await registry(ctx, id)).noon
  ctx.check(!!scan && scan.values.length > 0, `${id}: registers its noon scan under an unknown time (${scan ? scan.values.length : 'none'} values)`)
  if (!scan) return
  const texts = await ctx.page.evaluate((sels) => sels.map((s) => [...document.querySelectorAll(s)].map((e) => `${e.textContent ?? ''} ${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`).join('\n')).join('\n'), scopes)
  const copied = await pressCopy(ctx, id)
  ctx.check(copied.state === 'copied', `${id}: Copy as text reached copied for the noon scan (${copied.state})`)
  const found = scanNoon(`${texts}\n${copied.text}`, scan)
  ctx.check(found.length === 0, `${id}: no single noon value of a moving graha in the instrument, its companion, inspector, spoken list or Copy as text${found.length ? ` (${found.map((f) => `${f.graha} ${f.format} ${f.found}`).join('; ')})` : ''}`)
}

function standsAlone(text, x) {
  let i = text.indexOf(x)
  while (i >= 0) {
    const before = text[i - 1] ?? ''
    const after = text[i + x.length] ?? ''
    if (!/[0-9०-९]/.test(before) && !(/\d$/.test(x) && /[0-9०-९]/.test(after))) return true
    i = text.indexOf(x, i + 1)
  }
  return false
}

/** The states every declared view, segment and mode is covered under (INSTRUMENTS-PORT §4.12; INSTRUMENTS §1.14 T-STATE). */
export const COVERED_STATES = ['labels=hi', 'unknown time', 'polar place', 'reduced motion']

/**
 * State coverage (INSTRUMENTS-PORT §4.12): every view, segment and mode a package declares (`o.modes`: its name → an
 * async function that enters it), under each of the four `COVERED_STATES` (`o.states`: its name → an async setter
 * that returns its restore; all four are required, and a package may add more), is audited (`auditInstrument` with
 * `o.audit`), measured (`perf` with `o.perf`) and, under the unknown time, scanned for noon values (`noNoonValues`
 * over `o.noonScopes`). Each mode × state records a check that it ran with no failure; the state is restored even when
 * a helper throws.
 */
export async function stateCoverage(ctx, id, o) {
  const modes = Object.entries(o.modes ?? {})
  const states = Object.entries(o.states ?? {})
  const missing = COVERED_STATES.filter((s) => typeof o.states?.[s] !== 'function')
  const scopes = Array.isArray(o.noonScopes) ? o.noonScopes : []
  ctx.check(
    modes.length > 0 && missing.length === 0 && scopes.length > 0,
    `${id}: state coverage of ${modes.length} declared views, segments and modes under ${COVERED_STATES.join(', ')}${modes.length ? '' : ' (none declared)'}${missing.length ? ` (no setter for ${missing.join(', ')})` : ''}${scopes.length ? '' : ' (no scopes for the noon scan)'}`,
  )
  for (const [mode, enter] of modes)
    for (const [state, set] of states) {
      if (typeof set !== 'function') continue
      const before = ctx.log.failures.length
      const restore = await set()
      let measured = null
      try {
        await enter()
        await auditInstrument(ctx, id, o.audit)
        measured = await perf(ctx, id, o.perf)
        if (state === 'unknown time') await noNoonValues(ctx, id, scopes)
      } finally {
        if (typeof restore === 'function') await restore()
      }
      const failed = ctx.log.failures.length - before
      const fp = measured ? AUDIT_WIDTHS.map((w) => `${measured[w].firstPaintMs.toFixed(1)} ms at ${w}`).join(', ') : 'not measured'
      ctx.check(
        failed === 0 && typeof restore === 'function' && measured !== null,
        `${id}: ${mode} · ${state}: audited, measured (first paint ${fp})${state === 'unknown time' ? ', scanned for noon values' : ''}, ${failed} failures${typeof restore === 'function' ? '' : ' (the setter returned no restore)'}`,
      )
    }
}

/** The median of a list (never of an empty one). */
const median = (xs) => {
  if (!xs.length) throw new Error('the median of an empty sample')
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor((s.length - 1) / 2)]
}
/** The 95th percentile (nearest rank); an empty sample is an error, never 0 ms. */
export const p95 = (xs) => {
  if (!xs.length) throw new Error('the p95 of an empty sample')
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)]
}

/** The machine's state beside a timing: the 1-minute load average and the Electron process count. */
async function machine(ctx) {
  const procs = await ctx.app.evaluate(({ app }) => app.getAppMetrics().length)
  return { load1: loadavg()[0], procs }
}

/** The frame times the registry keeps (kit/audit.ts FRAME_WINDOW): a span of more frames cannot be read whole. */
export const FRAME_WINDOW = 600

/**
 * The frame times of the frames an entry recorded since its `frameCount` read `count0`: the last
 * (`frameCount` − `count0`) of its `frameMs` (IK.md §7: the list stops growing at 600, the count never does), with the
 * count; null for a span longer than the list keeps (part of it is gone).
 */
export function framesSince(e, count0) {
  const n = e.frameCount - count0
  if (!Number.isInteger(n) || n < 0 || n > e.frameMs.length) return { n, sample: null }
  return { n, sample: n === 0 ? [] : e.frameMs.slice(-n) }
}

/**
 * The frame times an instrument records while `act` runs, read from `page` by the registry's `frameCount`
 * (`framesSince`; the page's list is never emptied); checked non-empty and whole (no more than FRAME_WINDOW frames).
 */
async function framesOf(ctx, page, id, act, what) {
  const count0 = (await registry({ page }, id)).frameCount
  await act()
  const { n, sample } = framesSince(await registry({ page }, id), count0)
  ctx.check(sample !== null && sample.length > 0, `${id}: ${what} recorded ${n} frame times${sample === null ? ` (over the ${FRAME_WINDOW} the registry keeps: not read whole)` : ''}`)
  return sample ?? []
}

/** INSTRUMENTS §1.11's budgets that T-PERF holds (R-F): first paint, a scrub or MORPH frame (script and layout), the drawing's nodes. */
export const PERF_BUDGET = { firstPaintMs: 50, frameMs: 8, nodes: 2500 }

/**
 * T-PERF at 1440 and 1280 (INSTRUMENTS §1.11, R-F), by width: first paint, the p95 of 20 cold mounts
 * (`opts.cold({ w, h })` each: a new window at that size, which returns the page the instrument is now in; every later
 * read is from that page, and a cold mount that returns nothing keeps the page it had); scrub, the p95 frame time over
 * 120 presses of `opts.scrubKey` with the drawing focused (`opts.focus(page)`); MORPH (`opts.morph(page)`), the p95
 * over every frame of the transition; each the median of 3 runs; and the drawing's node count. Each is checked against
 * `PERF_BUDGET`, with the 1-minute load average and the Electron process count beside. A run that recorded no frame
 * fails its check and is left out (never read as 0 ms). Returns the figures by width, or null with no `opts.cold`.
 */
export async function perf(ctx, id, opts = {}) {
  if (typeof opts.cold !== 'function') {
    ctx.check(false, `${id}: T-PERF: the step gives no cold mount (INSTRUMENTS-PORT §4.12)`)
    return null
  }
  let page = ctx.page
  const out = {}
  for (const w of AUDIT_WIDTHS) {
    await ctx.setWindow(w, 900)
    const firsts = []
    const scrubs = []
    const morphs = []
    for (let run = 0; run < 3; run++) {
      const fp = []
      for (let i = 0; i < 20; i++) {
        page = (await opts.cold({ w, h: 900 })) ?? page
        await page.waitForFunction((k) => window.__verify?.instruments?.[k]?.firstPaintMs != null, id)
        fp.push((await registry({ page }, id)).firstPaintMs)
      }
      firsts.push(p95(fp))
      if (opts.scrubKey) {
        await opts.focus(page)
        const sample = await framesOf(ctx, page, id, async () => {
          for (let i = 0; i < 120; i++) await page.keyboard.press(opts.scrubKey)
        }, `at ${w}, 120 scrub presses`)
        if (sample.length) scrubs.push(p95(sample))
      }
      if (opts.morph) {
        const sample = await framesOf(ctx, page, id, () => opts.morph(page), `at ${w}, a MORPH`)
        if (sample.length) morphs.push(p95(sample))
      }
    }
    const e = await registry({ page }, id)
    const m = await machine(ctx)
    const r = { firstPaintMs: median(firsts), scrubMs: scrubs.length ? median(scrubs) : null, morphMs: morphs.length ? median(morphs) : null, nodes: e.nodes, ...m }
    const beside = `load ${m.load1.toFixed(2)}, ${m.procs} processes`
    ctx.check(r.firstPaintMs <= PERF_BUDGET.firstPaintMs, `${id}: first paint at ${w}, the p95 of 20 cold mounts (the median of 3 runs) ${r.firstPaintMs.toFixed(1)} ms (≤ ${PERF_BUDGET.firstPaintMs}; ${beside})`)
    if (r.scrubMs !== null) ctx.check(r.scrubMs <= PERF_BUDGET.frameMs, `${id}: a scrub frame at ${w}, the p95 of 120 presses (the median of 3 runs) ${r.scrubMs.toFixed(2)} ms (≤ ${PERF_BUDGET.frameMs}; ${beside})`)
    if (r.morphMs !== null) ctx.check(r.morphMs <= PERF_BUDGET.frameMs, `${id}: a MORPH frame at ${w}, the p95 of its frames (the median of 3 runs) ${r.morphMs.toFixed(2)} ms (≤ ${PERF_BUDGET.frameMs}; ${beside})`)
    ctx.check(e.nodes > 0 && e.nodes <= PERF_BUDGET.nodes, `${id}: the drawing at ${w} has ${e.nodes} nodes (≤ ${PERF_BUDGET.nodes})`)
    out[w] = r
  }
  await ctx.setWindow(1440, 900)
  return out
}

/** T-PERF's view switch: the sizes, the p95 bound (INSTRUMENTS §1.11), and the runs at each. */
export const SWITCH_SIZES = [
  [1440, 900],
  [1280, 900],
]
export const SWITCH_P95_MS = 150
export const SWITCH_RUNS = 20

/**
 * Every element that stood before a series landed and does not stand where it stood after (a multiset of
 * `switchRun`'s signatures: a text by its anchor, a mark by its box): empty when nothing moved.
 */
export function standsWhereItStood(before, after) {
  const left = new Map()
  for (const a of after) left.set(a, (left.get(a) ?? 0) + 1)
  const moved = []
  for (const b of before) {
    const n = left.get(b) ?? 0
    if (n > 0) left.set(b, n - 1)
    else moved.push(b)
  }
  return moved
}

/**
 * One view switch, in the page (self-contained: Playwright sends its source), after the step's key press: the time
 * from the press (the `inst-switch` mark) to the paint after the instrument's entry is made (a message posted from the
 * frame, delivered after its paint; IK.md §4); the series pending at that paint; each one's landing, timed from the
 * first view request after the press (`__verify.viewRequests`) to the paint after its `[data-pending]` area goes; the
 * layout shifts from the first paint to the last landing; and the drawing as it stood before and after (texts by their
 * anchor, marks by their box, the pending areas, titles, groups and the motion layer left out).
 */
async function switchRun({ id, landMs }) {
  const t0 = performance.getEntriesByName('inst-switch')[0]?.startTime ?? performance.now()
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const painted = () =>
    new Promise((r) =>
      requestAnimationFrame(() => {
        const ch = new MessageChannel()
        ch.port1.onmessage = () => {
          ch.port1.close()
          r(performance.now())
        }
        ch.port2.postMessage(null)
      }),
    )
  while (!window.__verify?.instruments?.[id]) await frame()
  const paintAt = await painted()
  const card = document.querySelector(`[data-inst="${id}"]`)
  const pendingNow = () => (card ? [...card.querySelectorAll('[data-pending]')].map((e) => e.getAttribute('data-pending')) : [])
  const standing = () => {
    const svg = card?.querySelector('svg.inst-svg')
    const out = []
    for (const el of svg ? svg.querySelectorAll('*') : []) {
      const tag = el.tagName
      if (tag === 'g' || tag === 'title' || el.closest('[data-pending], [data-layer="motion"], defs, clipPath')) continue
      if (tag === 'text') out.push(`text ${el.getAttribute('x')} ${el.getAttribute('y')} ${el.getAttribute('text-anchor') ?? 'start'}`)
      else if (typeof el.getBBox === 'function') {
        const b = el.getBBox()
        out.push(`${tag}.${el.getAttribute('class') ?? ''} ${b.x.toFixed(2)} ${b.y.toFixed(2)} ${b.width.toFixed(2)} ${b.height.toFixed(2)}`)
      }
    }
    return out
  }
  const pending = pendingNow()
  const res = { paintMs: paintAt - t0, pending, landed: {}, firstRequestAt: null, shifts: 0, before: [], after: [] }
  if (!pending.length) return res
  res.firstRequestAt = (window.__verify?.viewRequests ?? []).find((r) => r.at >= t0)?.at ?? null
  res.before = standing()
  const shifts = []
  const po = new PerformanceObserver((l) => shifts.push(...l.getEntries()))
  po.observe({ type: 'layout-shift' })
  const deadline = performance.now() + landMs
  while (Object.keys(res.landed).length < pending.length && performance.now() < deadline) {
    await frame()
    const now = pendingNow()
    const gone = pending.filter((l) => !(l in res.landed) && !now.includes(l))
    if (gone.length) {
      const at = await painted()
      for (const l of gone) res.landed[l] = at
    }
  }
  await painted()
  shifts.push(...po.takeRecords())
  po.disconnect()
  res.shifts = shifts.length
  res.after = standing()
  return res
}

/**
 * T-PERF's cold view switch (§6, R-R; IK.md §16) at 1440 × 900 and 1280 × 900: 20 switches cold (`opts.cold()`: the
 * cache empty for the view switched to, the prefetcher off) and 20 more with another view's prefetch running on engine
 * host B when the key is pressed (`opts.busyHostB()`, after `opts.cold()`: required, since a prefetch must never delay
 * a cold request on host A; a step that gives none fails a check that names it); each `opts.press()`, timed from the
 * key press to the paint after the instrument's entry is made. Each set's p95 is at most 150 ms; every series pending at the paint is a named
 * exception (`opts.exceptions`: its `data-pending` label → its figure in ms) and lands within its figure, timed from the
 * first view request after the press; and nothing moves when it lands (no `layout-shift` entry; every element of the
 * drawing stands where it stood: `standsWhereItStood`).
 */
export async function viewSwitch(ctx, id, opts) {
  const page = ctx.page
  const exceptions = opts.exceptions ?? {}
  const landMs = Math.max(0, ...Object.values(exceptions)) + 5000
  const busyHostB = typeof opts.busyHostB === 'function' ? opts.busyHostB : null
  if (!busyHostB) ctx.check(false, `${id}: the view switch with another view's prefetch running on engine host B: the step gives no busyHostB (INSTRUMENTS-PORT §4.12)`)
  const out = {}
  for (const [w, h] of SWITCH_SIZES) {
    await ctx.setWindow(w, h)
    out[w] = {}
    for (const [mode, busy] of [['cold', null], ...(busyHostB ? [['busy host B', busyHostB]] : [])]) {
      const runs = []
      const bad = []
      for (let i = 0; i < SWITCH_RUNS; i++) {
        await opts.cold()
        if (busy) await busy()
        await page.evaluate((k) => {
          if (window.__verify?.instruments) delete window.__verify.instruments[k]
          performance.clearMarks('inst-switch')
          performance.mark('inst-switch')
        }, id)
        await opts.press()
        const r = await page.evaluate(switchRun, { id, landMs })
        runs.push(r.paintMs)
        for (const l of r.pending) {
          if (!(l in exceptions)) bad.push(`run ${i + 1}: ${l} pending at the paint, not a named exception`)
          else if (!(l in r.landed)) bad.push(`run ${i + 1}: ${l} did not land within ${landMs} ms`)
          else if (r.firstRequestAt === null) bad.push(`run ${i + 1}: ${l} pending with no view request after the press`)
          else if (r.landed[l] - r.firstRequestAt > exceptions[l]) bad.push(`run ${i + 1}: ${l} landed ${(r.landed[l] - r.firstRequestAt).toFixed(1)} ms after its first request (> ${exceptions[l]})`)
        }
        if (r.shifts) bad.push(`run ${i + 1}: ${r.shifts} layout shifts as the series landed`)
        const moved = standsWhereItStood(r.before, r.after)
        if (moved.length) bad.push(`run ${i + 1}: ${moved.length} elements moved as the series landed (${moved.slice(0, 3).join('; ')})`)
      }
      const p = p95(runs)
      ctx.check(p <= SWITCH_P95_MS, `${id}: the view switch at ${w} × ${h} (${mode}), p95 ${p.toFixed(1)} ms of ${SWITCH_RUNS} (≤ ${SWITCH_P95_MS})`)
      ctx.check(bad.length === 0, `${id}: at ${w} × ${h} (${mode}) every pending series is a named exception, lands within its figure, and moves nothing${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
      out[w][mode] = { p95: p, runs, ...(await machine(ctx)) }
    }
  }
  await ctx.setWindow(1440, 900)
  return out
}

/**
 * T-IDLE (IK.md §16): once the instrument is audited, its card holds no `[data-pending]` series and the landing's scene
 * is audited too; then for 3 s nothing in the card mutates and no frame is recorded, 2 s in `document.getAnimations()`
 * is empty, and two screenshots of the card taken 500 ms apart are byte-identical.
 */
export async function idle(ctx, id) {
  const page = ctx.page
  await page.mouse.move(2, 2)
  await settled(ctx, id)
  await page.waitForFunction((k) => !document.querySelector(`[data-inst="${k}"] [data-pending]`), id, { timeout: 30000 })
  await settled(ctx, id)
  const card = page.locator(`[data-inst="${id}"]`)
  const watching = page.evaluate(
    (k) =>
      new Promise((resolve) => {
        const root = document.querySelector(`[data-inst="${k}"]`)
        const entry = () => window.__verify?.instruments?.[k]
        if (!root || !entry()) return resolve({ found: false, mutations: 0, frames: 0, animations: [] })
        let mutations = 0
        let animations = []
        const mo = new MutationObserver((l) => (mutations += l.length))
        mo.observe(root, { subtree: true, childList: true, attributes: true, characterData: true })
        // frameMs stops growing at 600: the count of frames recorded never does (IK.md §7)
        const f0 = entry().frameCount
        setTimeout(() => {
          animations = document.getAnimations().map((a) => {
            const t = a.effect?.target
            return `${t ? `${t.tagName}.${t.getAttribute('class') ?? ''}` : 'no target'} ${a.animationName ?? a.transitionProperty ?? ''}`
          })
        }, 2000)
        setTimeout(() => {
          mo.disconnect()
          const e = entry()
          resolve({ found: !!e, mutations, frames: e ? e.frameCount - f0 : 0, animations })
        }, 3000)
      }),
    id,
  )
  await page.waitForTimeout(2000)
  const a = await card.screenshot()
  await page.waitForTimeout(500)
  const b = await card.screenshot()
  const r = await watching
  ctx.check(r.found && r.mutations === 0 && r.frames === 0, `${id}: idle for 3 s (${r.found ? `${r.mutations} mutations, ${r.frames} frames` : 'no card or no entry to watch'})`)
  ctx.check(r.animations.length === 0, `${id}: no animation running 2 s into the idle (${r.animations.length ? r.animations.slice(0, 4).join('; ') : 'none'})`)
  ctx.check(a.equals(b), `${id}: two screenshots of the card 500 ms apart are byte-identical`)
}

/** T-TRAD's sizes (IK.md §16). */
export const TRAD_SIZES = [
  [1280, 800],
  [1440, 900],
]

/**
 * T-TRAD (IK.md §16): at 1280 × 800 and 1440 × 900, the traditional companion (`sel.companion`) as the reader meets it:
 * its regions by role and accessible name, its column headers, its checked segment, its width and visibility.
 * `capture` (before the port) returns the record; `assert` compares the page with it (the companion unchanged by the
 * instrument and by collapsing its card), and checks that the companion and the instrument (`sel.instrument`) each
 * stand in the viewport at both sizes.
 */
export async function traditionManifest(ctx, mode, sel, record = null) {
  const out = {}
  for (const [w, h] of TRAD_SIZES) {
    await ctx.setWindow(w, h)
    const r = await ctx.page.evaluate((s) => {
      const el = document.querySelector(s.companion)
      if (!el) return null
      const box = el.getBoundingClientRect()
      const name = (e) =>
        e.getAttribute('aria-label') ??
        (e.getAttribute('aria-labelledby') ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map((i) => document.getElementById(i)?.textContent?.trim() ?? '')
          .join(' ')
      const regions = [...new Set([el, ...el.querySelectorAll('[role], [aria-label], [aria-labelledby], table, section, nav')])].map((e) => `${e.getAttribute('role') ?? e.tagName.toLowerCase()}: ${name(e)}`)
      const headers = [...el.querySelectorAll('th, [role="columnheader"]')].map((e) => (e.textContent ?? '').trim())
      const seg = el.querySelector('[role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"]')
      const inView = (e) => {
        if (!e) return false
        const b = e.getBoundingClientRect()
        return b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth
      }
      return {
        record: { regions, headers, segment: seg?.textContent ?? null, w: Math.round(box.width * 100) / 100, visible: box.width > 0 && box.height > 0 },
        companionInView: inView(el),
        instrumentInView: s.instrument ? inView(document.querySelector(s.instrument)) : null,
      }
    }, sel)
    out[w] = r?.record ?? null
    ctx.check(!!r && r.companionInView, `T-TRAD: the companion stands in the viewport at ${w} × ${h}`)
    if (mode === 'assert') ctx.check(!!r && r.instrumentInView === true, `T-TRAD: the instrument stands in the viewport at ${w} × ${h}`)
  }
  await ctx.setWindow(1440, 900)
  if (mode === 'capture') return out
  for (const [w, h] of TRAD_SIZES) ctx.check(JSON.stringify(out[w]) === JSON.stringify(record?.[w]), `T-TRAD: the companion at ${w} × ${h} is as recorded (${JSON.stringify(out[w])?.slice(0, 200)})`)
  return out
}

/** Developer strings, with the instrument named in the context. */
export async function devStrings(ctx, id) {
  await ctx.verifyNoDevStrings(`instrument ${id}`)
}
