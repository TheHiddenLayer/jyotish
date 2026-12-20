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
 * - T-AUDIT: `auditInstrument` (fonts ready after the data, the six DESIGN widths at 2x and 1x, both themes, after a
 *   view switch and back, at the reduced heights with the T-A11Y walk and a probe drag at each; the kit's chrome outside the card by
 *   `pageTextProblems`; no rule-line Badge for the rule's statement, `ruleBadgeProblems`, SCOPE C118), `matrixWaiver` (a host view with no instrument on screen is named, never skipped)
 * - T-DIR: `tDir` (the turn of each circular frame read from the drawn angles of its sign labels, `signTurn`, under the
 *   three chart styles and both overrides)
 * - T-MOTION: `frameStrip` (0/25/50/75/100 % of a tween under Playwright's clock, its frame at p = 1 before the
 *   commit, two frames past the commit, then the cold render, compared with both); its captures are rastered alike
 *   (`rasterShot`), T-IDLE's are settled (`settledShot`), each the viewport captured and cut to the card (`viewportShot`),
 *   a capture counts only once settled (SCOPE C25), and an
 *   unsettled capture or a mismatch is said (`pixelDifference`), written (`writeCaptures`) and diagnosed (`captureFacts`
 *   from a `layerWatch`: the DPR, the origins' device-pixel fractions, the compositor layers that hold the capture),
 *   each failure naming the tab's shared selection and hover at each capture (`sharedAt`)
 * - T-A11Y: `a11yTabStops`, `focusSweep` (the ring on the focused target, and on it alone, through no text), `axTree`
 *   and `copyEqualsSpoken` (the button at rest pressed, reaching `copied`, announced; the page's write the spoken list;
 *   a step reads a copy through `pressCopy`'s captured write, never the system pasteboard, SCOPE C167), each
 *   reading the spoken list from the browser's accessibility tree over CDP (`spokenInTree`: `axLines`, every line
 *   reached; `cutDescription`, no description cut short)
 * - T-PERF: `perf` (first paint of a mount, scrub, MORPH and node count against INSTRUMENTS §1.11; `coldMount` remounts
 *   a card with the cache emptied), `viewSwitch` (both widths, cold through the kit's cold-start hooks,
 *   `window.__verify.cache` and `window.__verify.prepare`, a run that is not cold failing with its reason, `warmWhy`;
 *   with host B busy; p95, named exceptions pending and their figures, a series never pending timed in held runs, no
 *   movement when a series lands: `standsWhereItStood`; `freshTab` remounts a view an <Activity> keeps, SCOPE C59);
 *   `prefetchLanded` (the kit's prefetch queue empty a while, never a fixed sleep); T-IDLE: `idle`; T-TRAD:
 *   `traditionManifest`
 * - T-STATE: `noNoonValues` (its pure part, `scanNoon`, is kit/format.ts's; a match that is also a value of the page's
 *   instant is set aside, `instantTexts`, SCOPE C166), `stateCoverage` (every declared mode under
 *   the five `COVERED_STATES`, a second chart among them, audited, held to T-EQ and to Copy as text = the spoken list,
 *   measured and scanned with the companion, the second scan only once the numerals are Devanagari)
 * Every instrument step also calls `ctx.verifyNoDevStrings` (`devStrings` here, with the instrument named).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'
import { visibleBox } from './boxes.mjs'

/**
 * T-AUDIT's widths and device pixel ratios (INSTRUMENTS §1.14, I7): the six DESIGN widths, each at 2x and 1x (DESIGN's
 * width coverage); T-PERF's two widths (§1.11, INSTRUMENTS-PORT §4.12); and the reduced heights the 06 items asked for.
 */
export const AUDIT_WIDTHS = [1280, 1366, 1440, 1512, 1600, 1728]
export const AUDIT_DPRS = [2, 1]
export const PERF_WIDTHS = [1440, 1280]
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

/**
 * The drawing's selector inside its card: the kit's mount draws `svg.inst-svg`; an instrument drawn by another
 * component (the yoga figure, by the app's ChartView) names its own with the `drawing` option of the helpers that read
 * the drawing (`readMarks`, `checkFrames`, `countMarks`, `a11yTabStops`, `focusSweep`, `auditInstrument`).
 */
export const DRAWING = 'svg.inst-svg'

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
export async function readMarks(ctx, id, o = {}) {
  const e = await registry(ctx, id)
  if (!e) throw new Error(`readMarks: ${id} is not registered`)
  const drawn = await ctx.page.evaluate(([k, d]) => {
    const svg = document.querySelector(`[data-inst="${k}"] ${d}`)
    if (!svg) return null
    return [...svg.querySelectorAll('[data-frame]')].map((el) => ({
      frame: el.getAttribute('data-frame'),
      key: el.getAttribute('data-id'),
      tag: el.tagName,
      attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
    }))
  }, [id, o.drawing ?? DRAWING])
  if (!drawn) throw new Error(`readMarks: ${id} draws no ${o.drawing ?? DRAWING}`)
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
 * read. A tolerance that is not a finite number (left out, or null) is a problem of its own: `x > undefined` is false, so
 * every reading would pass (SCOPE C83).
 */
export function frameProblems(def, marks, { values = {}, lonAt = {}, tol, tolSec = 1 }) {
  const bad = []
  for (const [name, t] of [
    ['tol', tol],
    ['tolSec', tolSec],
  ])
    if (typeof t !== 'number' || !Number.isFinite(t)) bad.push(`no tolerance: ${name} is ${JSON.stringify(t) ?? 'undefined'}, not a number`)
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
 * the frame and cannot be read fails, and so does a frame given no engine value (SCOPE C83).
 */
export async function checkFrames(ctx, id, expected, o = {}) {
  const per = await readMarks(ctx, id, o)
  const e = await registry(ctx, id)
  for (const [frame, want] of Object.entries(expected)) {
    const def = e.frameDefs[frame]
    const marks = per[frame] ?? []
    const bad = def ? frameProblems(def, marks, want) : [`${frame} is not registered`]
    const n = Object.keys(want.values ?? {}).length + Object.keys(want.lonAt ?? {}).length
    // a frame given no engine value is checked against nothing, which cannot fail (SCOPE C83)
    ctx.check(n > 0 && bad.length === 0, `${id}: frame ${frame} read from the drawn geometry, ${marks.length} marks, ${n} engine values within ${want.tol}${n ? '' : ' (no engine value given)'}${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
  }
}

/** T-COUNT: the count a kind registers and, with a selector, the elements drawn for it inside the instrument's drawing. */
export async function countMarks(ctx, id, kind, selector, o = {}) {
  const e = await registry(ctx, id)
  const drawn = selector ? await ctx.page.locator(`[data-inst="${id}"] ${o.drawing ?? DRAWING} ${selector}`).count() : null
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
 * entry no longer `pending`: they run once a scene has stood 150 ms, in an idle callback; IK.md §4). Returns the
 * audited entry as the wait saw it, read in that same evaluation: a scene committed after it (`markPending`, the
 * River's minute tick) puts `not audited yet` back, and a second read could see that (detail-QA round 1, residue-78).
 */
export async function settled(ctx, id) {
  await ctx.page.waitForFunction((k) => !!window.__verify?.instruments?.[k], id)
  await ctx.page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))))
  const audited = await ctx.page.waitForFunction((k) => {
    const e = window.__verify?.instruments?.[k]
    return e?.pending === false ? JSON.stringify(e) : null
  }, id)
  return JSON.parse(await audited.jsonValue())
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
 * it is drawn (not in `.visually-hidden` or `[hidden]`), an own text under 10 px as rendered; and a box that draws text
 * (its subtree's, outside `.visually-hidden`, `[hidden]` and `<svg>`) whose content overflows it across (`scrollWidth > clientWidth`): with
 * `text-overflow: ellipsis` it shows an ellipsis, with `overflow-x` not `visible` it clips; or down
 * (`scrollHeight > clientHeight`), with `overflow-y` not `visible`: it clips. The cut is read on the box, since its text
 * may lie in inline children, which have no scroll size.
 */
export function pageTextProblems(selectors) {
  const SVG = 'http://www.w3.org/2000/svg'
  const problems = []
  const hidden = (e) => e.hasAttribute('hidden') || (e.getAttribute('class') ?? '').split(/\s+/).includes('visually-hidden')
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

/**
 * The card head's controls that are not 24 px high within half a pixel (IK.md §11: every control in the head is 24
 * high), each worded with its height (self-contained: it runs in the page, and in the unit tests on the fake
 * document): a button, a select, a field, a segmented track and its options, and an ARIA button, spin button or
 * slider; a control not drawn (no box) is left out.
 */
export function headControlProblems(id) {
  const CONTROLS =
    'button, select, input:not([type="radio"], [type="checkbox"], [type="hidden"]), .segmented, .segmented label, [role="button"], [role="spinbutton"], [role="slider"]'
  const problems = []
  for (const head of document.querySelectorAll(`[data-inst="${id}"] .inst-h`))
    for (const c of head.querySelectorAll(CONTROLS)) {
      const r = c.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || Math.abs(r.height - 24) <= 0.5) continue
      const name = c.getAttribute('aria-label') ?? (c.textContent ?? '').trim()
      const kind = c.localName === 'label' ? 'segment' : c.classList.contains('segmented') ? 'segmented control' : c.localName
      problems.push(`head: the ${kind}${name ? ` “${name}”` : ''} is ${Math.round(r.height * 100) / 100} px high, not 24`)
    }
  return problems
}

/**
 * The card head's note where it does not stand on the title's baseline within half a pixel (IK.md §11, SCOPE C58; S10
 * and S12, wave 3: centred in the row, the note's `+1` stood 1 px below the title's baseline at 1280), each worded with
 * its offset (self-contained: it runs in the page, and in the unit tests on a fake document), as `{ problems, drawn,
 * read }`: the notes drawn, and of them those whose baseline was measured. A baseline is read where the text stands: a zero-size inline block put
 * just before the first drawn text of the title and of the note (a text in no `.visually-hidden` or `[hidden]` element,
 * nor in one not rendered) sits on that text's baseline; its box's bottom is read and the block removed at once. A
 * collapsed card, or a card with no note drawn, has none to read (`read` 0: the audit's message then claims no
 * baseline; detail-QA round 1, residue-76: the Kakṣyā's head, which draws no note, read `the head's note on the
 * title's baseline`).
 */
export function headNoteProblems(id) {
  const problems = []
  let drawnNotes = 0
  let read = 0
  const drawn = (c) => c.nodeType === 1 && !c.classList.contains('visually-hidden') && !c.hasAttribute('hidden') && c.getClientRects().length > 0
  // the drawn text nodes under `e`, in order
  const texts = (e) => [...e.childNodes].flatMap((c) => (c.nodeType === 3 ? ((c.nodeValue ?? '').trim() ? [c] : []) : drawn(c) ? texts(c) : []))
  const firstText = (e) => texts(e)[0] ?? null
  const baseline = (e) => {
    const t = firstText(e)
    if (!t) return null
    const m = document.createElement('span')
    m.style.cssText = 'display:inline-block;width:0;height:0;margin:0;padding:0;border:0'
    t.parentNode.insertBefore(m, t)
    const y = m.getBoundingClientRect().bottom
    m.remove()
    return y
  }
  for (const head of document.querySelectorAll(`[data-inst="${id}"]:not(.inst-collapsed) > .inst-h`)) {
    const note = head.querySelector(':scope > .inst-note')
    const title = head.querySelector(':scope > .inst-t')
    if (!note || !title || !note.getClientRects().length) continue
    drawnNotes += 1
    const [n, t] = [baseline(note), baseline(title)]
    if (n === null || t === null) continue
    read += 1
    if (Math.abs(n - t) <= 0.5) continue
    problems.push(`head: the note “${texts(note).map((x) => x.nodeValue).join('').trim()}” stands ${Math.round(Math.abs(n - t) * 100) / 100} px ${n > t ? 'below' : 'above'} the title's baseline`)
  }
  return { problems, drawn: drawnNotes, read }
}

/** T-ANG and T-TIME's bounds (INSTRUMENTS §1.14; IK.md §7): every mark that names a frame, within 0.01° and 1 s. */
export const ANGLE_TOLERANCE_DEG = 0.01
export const TIME_TOLERANCE_SEC = 1

/**
 * One audit reading: overlaps, clipped, crossings and small type 0, every frame read, every reading within T-ANG's
 * 0.01° (`angleErrMax`) and T-TIME's 1 s (`timeErrMax`; a figure that is not a number fails), no page problem (the
 * drawing's and its card's, registered), every head control 24 high (`headControlProblems`), the head's note on the
 * title's baseline within 0.5 px (`headNoteProblems`; where no head draws a note the message says so, and claims no
 * baseline), and no problem in the kit's chrome outside the card. The entry is the one `settled` saw audited.
 */
async function auditOnce(ctx, id, where) {
  const e = await settled(ctx, id)
  const unread = Object.entries(e.frames).filter(([, f]) => f.unread > 0)
  const note = await ctx.page.evaluate(headNoteProblems, id)
  const head = [...(await ctx.page.evaluate(headControlProblems, id)), ...note.problems]
  const chrome = await ctx.page.evaluate(pageTextProblems, KIT_CHROME)
  // a figure that is not a number (absent, or NaN, which the registry's JSON reads back as null) is no reading: it fails
  const within = (x, tol) => typeof x === 'number' && x <= tol
  const off = []
  if (!within(e.angleErrMax, ANGLE_TOLERANCE_DEG)) off.push(`T-ANG: a mark ${e.angleErrMax}° from its value (> ${ANGLE_TOLERANCE_DEG}°)`)
  if (!within(e.timeErrMax, TIME_TOLERANCE_SEC)) off.push(`T-TIME: a mark ${e.timeErrMax} s from its instant (> ${TIME_TOLERANCE_SEC} s)`)
  const ok =
    e.overlaps === 0 && e.clipped === 0 && e.crossings === 0 && e.small === 0 && unread.length === 0 && off.length === 0 && e.problems.length === 0 && head.length === 0 && chrome.length === 0
  const frames = Object.entries(e.frames)
    .map(([n, f]) => `${n} ${f.marks}`)
    .join(', ')
  ctx.check(
    ok,
    `${id} ${where}: ${e.texts} texts, ${e.strokes} strokes, 0 overlaps / clipped / crossings / small, frames ${frames || 'none'} within ${ANGLE_TOLERANCE_DEG}° and ${TIME_TOLERANCE_SEC} s, every head control 24 high, ${note.read ? `the head's note on the title's baseline` : note.drawn ? `the head's note drawn but no baseline read` : 'no head note drawn'}, the kit's chrome clean${ok ? '' : ` (${[...off, ...e.problems, ...head, ...chrome].slice(0, 4).join('; ')})`}`,
  )
  return e
}

/** The T-A11Y walk: one Tab stop in the drawing, focused, then the focus sweep over `keys` (`o.drawing`, `o.ring`). */
async function a11yWalk(ctx, id, keys, where, o) {
  await a11yTabStops(ctx, id, where, o)
  await ctx.page.locator(`[data-inst="${id}"] ${o.drawing ?? DRAWING} [tabindex="0"]`).first().focus()
  await focusSweep(ctx, id, keys, where, o)
}

/**
 * How long a T-AUDIT reading waits for the page to take its size and ratio, and for the drawing to be laid out anew
 * after a change of ratio (ms).
 */
export const LAYOUT_WAIT_MS = 5000

/**
 * T-AUDIT (INSTRUMENTS §1.14, I7; INSTRUMENTS-PORT §4.12): in light and dark (`THEMES`), at the six DESIGN widths
 * (`AUDIT_WIDTHS`, 900 high), each at 2x and at 1x (`AUDIT_DPRS`), the size and ratio set through a CDP device-metrics
 * override (`Emulation.setDeviceMetricsOverride`, the shell's method for its 1x shots), each reading waited for until
 * the page says that size and ratio; the first reading at a ratio follows a scene laid out there (the registry's
 * `frameCount` past the count before the change: it begins at 1280 from the 1728 of the pass before, so the drawing is
 * laid out again, and its audits read the page at that ratio, never the last one's); then after a switch to another
 * view and back (`opts.away`, `opts.back`: async functions) at 1280 × 900; then at each of the reduced heights, where a
 * card whose body scrolls is audited, walked by T-A11Y (`a11yTabStops`, then `focusSweep` over `opts.keys`) and dragged
 * by its probe (`opts.drag`: an async function, audited again after it). An instrument with no probe names why in
 * `opts.noProbe` instead of a drag, which the log prints as a note, never a check (SCOPE C83: a line that reports must
 * not count as one). Each of these is required: a step that leaves one out fails a check that names it, never skips the
 * pass. The theme the step began in is put back, and the override cleared, even when a reading throws. `opts.drawing`
 * and `opts.ring` are the T-A11Y walk's (`focusSweep`). At each width the rule line is drawn and set alike in every
 * theme at both ratios (IK.md §11: the fit is the line's geometry only; a line not drawn fails, never reads as alike),
 * and after the switch away and back it is set as it was before the switch at the same size (a rung kept from another
 * layout fails here, in every instrument's step); no tag's drawn words hold `[` or `]` anywhere (the chip is the tag's
 * bracket, and the kit says its kind; the brackets of INSTRUMENTS' `[convention]` are notation, IK.md §11); each
 * Unverified Badge on the line draws the word `Unverified`, never the component's words alone (W6; review 2 of wave 3:
 * `nodes` in caution ink, a variant's box told by its colour alone); and, at every reading of the line (each width in
 * both themes at both ratios, and after the switch away and back), no Badge on it stands for the rule's statement
 * (SCOPE C118, IK.md §11, §14: `ruleBadgeProblems`), a check at each size where a reading holds a Badge.
 */
export async function auditInstrument(ctx, id, opts = {}) {
  const page = ctx.page
  const was = (await storedSettings(ctx))?.display.theme ?? null
  const rules = Object.fromEntries(AUDIT_WIDTHS.map((w) => [w, []]))
  // each reading's Badges on the rule line (SCOPE C118), by width
  const badged = Object.fromEntries(AUDIT_WIDTHS.map((w) => [w, []]))
  const unset = []
  const cdp = await page.context().newCDPSession(page)
  try {
    for (const t of THEMES) {
      // the theme is set on the window at its own size, the override cleared (a click lands where the window draws it)
      await cdp.send('Emulation.clearDeviceMetricsOverride')
      await ctx.setWindow(1440, 900)
      await ctx.setTheme(t.id)
      for (const dpr of AUDIT_DPRS)
        for (const [i, w] of AUDIT_WIDTHS.entries()) {
          const before = (await registry(ctx, id))?.frameCount ?? 0
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: dpr, mobile: false })
          const sized = await page.waitForFunction(([ww, r]) => innerWidth === ww && innerHeight === 900 && devicePixelRatio === r, [w, dpr], { timeout: LAYOUT_WAIT_MS }).then(
            () => true,
            () => false,
          )
          if (!sized) unset.push(`${t.label} at ${w} ${dpr}x: the page did not take ${w} × 900 at ${dpr}x`)
          // the first reading at a ratio: the drawing laid out again there, so its audits are of the page at that ratio
          if (i === 0) {
            const laid = await page.waitForFunction(([k, n]) => (window.__verify?.instruments?.[k]?.frameCount ?? 0) > n, [id, before], { timeout: LAYOUT_WAIT_MS }).then(
              () => true,
              () => false,
            )
            if (!laid) unset.push(`${t.label} at ${w} ${dpr}x: no scene laid out at ${w} × 900 ${dpr}x, so its audits are of another size or ratio`)
          }
          await auditOnce(ctx, id, `at ${w} ${t.label} ${dpr}x`)
          rules[w].push([`${t.label} ${dpr}x`, await ruleLineSet(page, id)])
          badged[w].push([`${t.label} ${dpr}x`, await page.evaluate(ruleBadgeProblems, id)])
          if (t !== THEMES[0] || dpr !== AUDIT_DPRS[0]) continue
          // a line with no tag, or no Badge, has nothing to check: a note, never a check that cannot fail (SCOPE C83)
          const words = await page.evaluate(ruleTagWords, id)
          const bracketed = words.filter((x) => /[[\]]/.test(x))
          if (words.length)
            ctx.check(bracketed.length === 0, `${id} at ${w}: no rule-line tag's words hold a bracket, “[” or “]” (${words.map((x) => `“${x}”`).join(', ')})${bracketed.length ? `: ${bracketed.length} do` : ''}`)
          else console.log(`  note ${id} at ${w}: no tag on the rule line, so none holds a bracket`)
          const badges = await page.evaluate(ruleBadgeWords, id)
          const unworded = badges.filter((x) => x !== 'Unverified')
          if (badges.length)
            ctx.check(unworded.length === 0, `${id} at ${w}: each Unverified Badge on the rule line draws the word “Unverified” (${badges.map((x) => `“${x}”`).join(', ')})${unworded.length ? `: ${unworded.length} do not` : ''}`)
          else console.log(`  note ${id} at ${w}: no Unverified Badge on the rule line`)
        }
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined)
    await cdp.detach().catch(() => undefined)
  }
  const readings = THEMES.length * AUDIT_DPRS.length * AUDIT_WIDTHS.length
  ctx.check(unset.length === 0, `${id}: each of the ${readings} T-AUDIT readings at its width and ratio, the first at each ratio after a scene laid out there${unset.length ? ` (${unset.slice(0, 4).join('; ')})` : ''}`)
  for (const w of AUDIT_WIDTHS) {
    const set = rules[w]
    const drawn = set.every(([, r]) => r !== null)
    const alike = drawn && set.every(([, r]) => r === set[0][1])
    ctx.check(
      alike,
      `${id} at ${w}: the rule line is drawn and set alike in ${set.map(([l]) => l).join(', ')} (${alike ? `“${set[0][1]}”` : set.map(([l, r]) => `${l} ${r === null ? 'no rule line drawn' : `“${r}”`}`).join(', ')})`,
    )
    badgeCheck(ctx, `${id} at ${w}`, badged[w])
  }
  await ctx.setWindow(1280, 900)
  if (was !== null && was !== THEMES[THEMES.length - 1].id) await ctx.setTheme(was)
  const switched = typeof opts.away === 'function' && typeof opts.back === 'function'
  if (switched) {
    await opts.away()
    await opts.back()
    await auditOnce(ctx, id, 'after a switch away and back')
    const back = await ruleLineSet(page, id)
    const before = rules[1280][0][1]
    ctx.check(
      back !== null && back === before,
      `${id} at 1280: after a switch away and back the rule line is set as before it (${back === null ? 'no rule line drawn' : back === before ? `“${back}”` : `“${back}”, before “${before}”`})`,
    )
    badgeCheck(ctx, `${id} at 1280 after a switch away and back`, [['after a switch away and back', await page.evaluate(ruleBadgeProblems, id)]])
  } else ctx.check(false, `${id}: T-AUDIT after a switch to another view and back: the step gives no away and back (INSTRUMENTS-PORT §4.12)`)
  const keys = Array.isArray(opts.keys) ? opts.keys : []
  if (!keys.length) ctx.check(false, `${id}: T-A11Y at the reduced heights: the step gives no keys to sweep (INSTRUMENTS-PORT §4.12)`)
  const drag = typeof opts.drag === 'function' ? opts.drag : null
  const noProbe = typeof opts.noProbe === 'string' && opts.noProbe.trim() ? opts.noProbe.trim() : null
  if (drag && noProbe) ctx.check(false, `${id}: the step gives both a probe drag and a reason it has no probe (${noProbe})`)
  // a reason reported is no check (SCOPE C83): a line of the log, never counted among the run's checks
  else if (noProbe) console.log(`  note ${id}: no probe to drag at the reduced heights (${noProbe})`)
  else if (!drag) ctx.check(false, `${id}: a probe drag at the reduced heights: the step gives no drag and no reason it has no probe (INSTRUMENTS-PORT §4.12)`)
  for (const [w, h] of REDUCED_HEIGHTS) {
    const where = `at ${w} × ${h}`
    await ctx.setWindow(w, h)
    await auditOnce(ctx, id, where)
    if (keys.length) await a11yWalk(ctx, id, keys, where, opts)
    if (drag && !noProbe) {
      await drag()
      await auditOnce(ctx, id, `${where} after a probe drag`)
    }
  }
  await ctx.setWindow(1440, 900)
}

/**
 * The instrument card's rule line as drawn: each item's drawn words (not a `.visually-hidden` one's, not an icon's),
 * joined by ` | `, a visually hidden item (a tag's kind in words, IK.md §11) left out; the checks each its own item,
 * joined by ` · ` as the line draws them (the dot between them is CSS, so their text alone runs together: review 2 of
 * wave 3, `ranks follow advancementties flagged`); null with no rule line (a collapsed card).
 */
export async function ruleLineSet(page, id) {
  return page.evaluate((k) => {
    const line = document.querySelector(`[data-inst="${k}"] .inst-rule`)
    if (!line) return null
    const drawn = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !n.classList.contains('visually-hidden') && n.localName !== 'svg' ? [...n.childNodes].map(drawn).join('') : '')
    const item = (e) =>
      e.classList.contains('inst-rl-checks')
        ? [...e.children]
            .filter((c) => c.classList.contains('inst-rl-chk'))
            .map(drawn)
            .join(' · ')
        : drawn(e)
    return [...line.children]
      .filter((e) => !e.classList.contains('visually-hidden'))
      .map(item)
      .join(' | ')
  }, id)
}

/** In the page: each rule-line tag's drawn words (a tag chip or the Unverified Badge; not a visually hidden part). */
function ruleTagWords(k) {
  const drawn = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !n.classList.contains('visually-hidden') && n.localName !== 'svg' ? [...n.childNodes].map(drawn).join('') : '')
  return [...document.querySelectorAll(`[data-inst="${k}"] .inst-rule > :is(.inst-tag, .inst-rl-badge)`)].map((t) => drawn(t).trim())
}

/** In the page: the drawn words of each Unverified Badge on the rule line (the shared `.badge-unverified`; not a visually hidden part). */
function ruleBadgeWords(k) {
  const drawn = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !n.classList.contains('visually-hidden') && n.localName !== 'svg' ? [...n.childNodes].map(drawn).join('') : '')
  return [...document.querySelectorAll(`[data-inst="${k}"] .inst-rule .badge-unverified`)].map((t) => drawn(t).trim())
}

/**
 * In the page (self-contained: it runs in the page, and in the unit tests on the kit's own line): the Unverified Badges
 * on the instrument's rule line (`.inst-rl-badge`) and each that stands for the rule's statement (SCOPE C118; IK.md §11,
 * §14). A Badge on the line is heard with no words of its own: no visually hidden `: <words>` follows it before the
 * next drawn item, since those words are its subject and the line draws them nowhere beside it. And its drawn left
 * neighbour (a visually hidden item skipped) is a host's tag chip (`.inst-tag`), the tag it qualifies: never the
 * `what` box (`.inst-rl-what`: the citation on every rung that draws the source, else a form of the statement), never a
 * modern author's tag (`.inst-tag-modern`, C102) and never another Badge; nor does it stand first. Each problem names the
 * Badge's title, its words as heard and its neighbour's drawn text. `badges` counts the Badges; null with no rule line.
 */
export function ruleBadgeProblems(k) {
  const line = document.querySelector(`[data-inst="${k}"] .inst-rule`)
  if (!line) return null
  const hidden = (e) => e.classList.contains('visually-hidden')
  const said = (n) => (n.nodeType === 3 ? (n.textContent ?? '') : n.nodeType === 1 ? [...n.childNodes].map(said).join('') : '')
  const drawn = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !hidden(n) && n.localName !== 'svg' ? [...n.childNodes].map(drawn).join('') : '')
  const items = [...line.children]
  const problems = []
  let badges = 0
  for (const [i, badge] of items.entries()) {
    if (!badge.classList.contains('inst-rl-badge')) continue
    badges += 1
    let words = null
    for (let j = i + 1; j < items.length && hidden(items[j]); j++) {
      const t = said(items[j]).trim()
      if (t.startsWith(':')) words = t.slice(1).trim()
    }
    let j = i - 1
    while (j >= 0 && hidden(items[j])) j -= 1
    const left = j >= 0 ? items[j] : null
    const is = (c) => left !== null && left.classList.contains(c)
    const kind = is('inst-rl-what') ? 'the what box' : is('inst-tag-modern') ? "a modern author's tag" : is('inst-tag') ? 'the tag' : is('inst-rl-badge') ? 'another Badge' : 'an item that is no tag'
    const faults = []
    if (words !== null) faults.push('heard with words of its own, a subject that C118 takes off the rule line')
    if (!is('inst-tag') || is('inst-tag-modern')) faults.push('not after the host tag it qualifies')
    if (faults.length === 0) continue
    const where = left === null ? 'first on the line' : `after ${kind} “${drawn(left).trim()}”`
    problems.push(`the Badge “${badge.getAttribute('title') ?? ''}”, heard “${drawn(badge).trim()}${words === null ? '' : `: ${words}`}”, stands ${where}: ${faults.join('; ')}`)
  }
  return { badges, problems }
}

/**
 * SCOPE C118's check at one size (`where`), over its readings (`[label, ruleBadgeProblems]`): a check where any
 * reading holds a Badge, each problem named once, with the readings it was read in where not all; none where no
 * reading holds one (the line's no-Badge note says so: SCOPE C83).
 */
function badgeCheck(ctx, where, reads) {
  const n = Math.max(0, ...reads.map(([, r]) => r?.badges ?? 0))
  if (n === 0) return
  const seen = new Map()
  for (const [label, r] of reads) for (const p of r?.problems ?? []) seen.set(p, [...(seen.get(p) ?? []), label])
  const labels = reads.map(([l]) => l)
  const named = [...seen].map(([p, ls]) => (ls.length === labels.length ? p : `${ls.join(', ')}: ${p}`))
  const read = labels.length > 1 ? `, read in ${labels.join(', ')}` : ''
  ctx.check(
    seen.size === 0,
    `${where}: no Unverified Badge on the rule line stands for the rule's statement, each heard with no words of its own after the host tag it qualifies (SCOPE C118; ${n} Badge${n === 1 ? '' : 's'}${read})${named.length ? ` (${named.join('; ')})` : ''}`,
  )
}

/**
 * In the page (self-contained, for `page.evaluate(ruleRoom, sel)`): the rule line under the element `sel` finds, as the
 * kit's fit reads it (ui/RuleLine `roomOf`): `w` its content width; `room` the room it gives `Rule · <what>` (that width
 * less each tag's and check's width with its margins, the checks' auto left margin excepted, the gaps between the
 * items, and the `what` box's own margins, padding and border; never the `what` box's width, which is its words'
 * since IK.md §11's layout); `shown` the width of `Rule · <what>` as drawn; `spare` the room left beside it (the free
 * space before the checks). A visually hidden child (a tag's kind in words) is out of the flow: no item, no gap. Null
 * when the line is not rendered. Host steps read the room through this one reader.
 */
export function ruleRoom(sel) {
  const line = document.querySelector(`${sel} .inst-rule`)
  if (!line || !line.isConnected || line.getClientRects().length === 0) return null
  const px = (v) => parseFloat(v) || 0
  const cs = getComputedStyle(line)
  const w = line.getBoundingClientRect().width - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth)
  const items = [...line.children].filter((e) => !e.classList.contains('visually-hidden'))
  let room = w - px(cs.columnGap) * Math.max(0, items.length - 1)
  let shown = 0
  for (const el of items) {
    const s = getComputedStyle(el)
    room -= (el.classList.contains('inst-rl-checks') ? 0 : px(s.marginLeft)) + px(s.marginRight)
    if (el.classList.contains('inst-rl-what')) {
      room -= px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth)
      shown = el.querySelector(':scope > [aria-hidden="true"]')?.getBoundingClientRect().width ?? 0
    } else room -= el.getBoundingClientRect().width
  }
  return { w, room, shown, spare: room - shown }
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
async function drawnTurns(ctx, id, drawing = DRAWING) {
  const e = await registry(ctx, id)
  const labels =
    (await ctx.page.evaluate(([k, d]) => {
      const svg = document.querySelector(`[data-inst="${k}"] ${d}`)
      if (!svg) return null
      return [...svg.querySelectorAll('text[data-sign][data-circle]')].map((t) => {
        const b = t.getBBox()
        return { circle: t.getAttribute('data-circle'), sign: Number(t.getAttribute('data-sign')), x: b.x + b.width / 2, y: b.y + b.height / 2 }
      })
    }, [id, drawing])) ?? []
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
 * the step began with are put back. The labels are read in the drawing (`opts.drawing`, `svg.inst-svg` by default).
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
    const turns = await drawnTurns(ctx, id, opts.drawing)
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

/**
 * The instrument's body serialised (the DOM T-MOTION compares: the drawing, the motion layer's emptiness, and the HTML a
 * body draws beside it, the pixel capture's own area), in its canonical form (`canonicalMarkup`).
 */
async function serialise(ctx, id) {
  return ctx.page.evaluate(canonicalMarkup, `[data-inst="${id}"] .inst-b`)
}

/**
 * In the page: the element `sel` selects as canonical markup (null where none), so two trees that draw alike compare
 * equal whatever order their attributes were written in. React writes a mounted element's attributes in its props'
 * order and appends one an update adds, so a label that gains `data-k` after a derive serialised in another order than
 * the cold mount's with the same DOM (XMLSerializer keeps the order written). Each element's attributes are sorted by
 * name, its inline style's declarations sorted and written `name: value` (a `;` inside quotes or brackets kept), its
 * namespace written where it differs from its parent's (as XMLSerializer does); text and attribute values escaped.
 */
export function canonicalMarkup(sel) {
  const root = document.querySelector(sel)
  if (!root) return null
  const text = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const quoted = (s) => text(s).replace(/"/g, '&quot;')
  const style = (css) => {
    const decls = []
    let cur = ''
    let depth = 0
    let quote = ''
    for (const ch of css) {
      if (quote) {
        if (ch === quote) quote = ''
      } else if (ch === '"' || ch === "'") quote = ch
      else if (ch === '(') depth += 1
      else if (ch === ')') depth -= 1
      else if (ch === ';' && depth === 0) {
        decls.push(cur)
        cur = ''
        continue
      }
      cur += ch
    }
    decls.push(cur)
    return decls
      .map((d) => d.trim())
      .filter((d) => d !== '')
      .map((d) => `${d.slice(0, d.indexOf(':')).trim()}: ${d.slice(d.indexOf(':') + 1).trim()}`)
      .sort()
      .join('; ')
  }
  const walk = (n, parentNs) => {
    if (n.nodeType === 3) return text(n.nodeValue)
    if (n.nodeType === 8) return `<!--${n.nodeValue}-->`
    const ns = n.namespaceURI ?? null
    const attrs = [...n.getAttributeNames()].sort().map((k) => ` ${k}="${quoted(k === 'style' ? style(n.getAttribute(k)) : n.getAttribute(k))}"`)
    const inner = [...n.childNodes].map((c) => walk(c, ns)).join('')
    return `<${n.localName}${ns !== parentNs ? ` xmlns="${ns}"` : ''}${attrs.join('')}>${inner}</${n.localName}>`
  }
  return walk(root, null)
}

/** Where two serialisations first differ, with 60 characters of each from there (empty when they are equal). */
export function firstDifference(a, b) {
  if (a === b) return ''
  if (a === null || b === null) return a === null ? 'the first is absent' : 'the second is absent'
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1
  return `from character ${i}: “${a.slice(i, i + 60)}” vs “${b.slice(i, i + 60)}”`
}

/**
 * In the page: a PNG of the viewport (base64) cut to `box` (CSS px from the viewport's top left), whole device pixels
 * from the box's floor to its ceiling within the image, encoded again as a PNG (base64). The image's scale is its width
 * over the viewport's.
 */
async function cropCapture([b64, box]) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const k = bmp.width / window.innerWidth
  const x0 = Math.max(0, Math.floor(box.x * k))
  const y0 = Math.max(0, Math.floor(box.y * k))
  const x1 = Math.min(bmp.width, Math.ceil((box.x + box.width) * k))
  const y1 = Math.min(bmp.height, Math.ceil((box.y + box.height) * k))
  const canvas = new OffscreenCanvas(Math.max(1, x1 - x0), Math.max(1, y1 - y0))
  canvas.getContext('2d').drawImage(bmp, x0, y0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height)
  const out = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())
  let bin = ''
  for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode(...out.subarray(i, i + 0x8000))
  return btoa(bin)
}

/**
 * A capture of `target` (a locator) as the whole viewport shows it, cut to its box (SCOPE C25; S18's request): the
 * viewport captured, never the element alone (Playwright's element capture rasters the clip again, so two captures of
 * an unchanged DOM alternated between two rasters while two of the viewport were byte-identical), the caret left as it
 * is (Playwright's default hides it by writing a style on every `<input>`, which T-IDLE would count as mutations). The
 * target is scrolled into view first, as an element capture does; a part of its box outside the viewport is left out.
 */
export async function viewportShot(target) {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  if (!box) throw new Error('viewportShot: the target has no box to capture')
  const page = target.page()
  const full = await page.screenshot({ caret: 'initial' })
  return Buffer.from(await page.evaluate(cropCapture, [full.toString('base64'), box]), 'base64')
}

/**
 * A capture of `target` (`viewportShot`) once two consecutive captures agree: the compositor can raster static content
 * again between two captures (anti-aliasing on fractional x), so a single capture is not the settled picture. At most
 * `tries` captures after the first; `settled` says whether two agreed, and an unsettled sequence gives its last two
 * captures (`png`, and `before` it).
 */
export async function settledShot(target, tries = 6) {
  let png = await viewportShot(target)
  let before = null
  for (let i = 0; i < tries; i += 1) {
    const next = await viewportShot(target)
    if (next.equals(png)) return { png: next, settled: true }
    before = png
    png = next
  }
  return { png, before, settled: false }
}

/**
 * The captures of a failed pixel comparison, written to the shots folder as `<time>-<id>-<label>-<part>.png` (the
 * harness's own shot names, so the folder can be used again): `captures` is `[part, png]` pairs. Returns the names.
 */
export function writeCaptures(ctx, id, label, captures) {
  const stem = `${Date.now()}-${`${id}-${label}`.replace(/[^A-Za-z0-9-]+/g, '-')}`
  return captures.map(([part, png]) => {
    const file = `${stem}-${part}.png`
    writeFileSync(join(ctx.SHOTS, file), png)
    return file
  })
}

/**
 * Where two captures of one element (`sel`, PNG) differ, read in the page with its own decoder: how many pixels differ,
 * by how much at most in one channel (0 to 255), the box they lie in (CSS px from the element's top left) and the
 * smallest elements inside it that meet that box (at most 3). A text rastered again differs by a little at its glyphs'
 * edges; a repaint (a caret, a mark drawn again) differs by much, over the box of what was painted.
 */
export async function pixelDifference(page, sel, a, b) {
  return page.evaluate(
    async ([s, pa, pb]) => {
      const decode = async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
        const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')
        g.drawImage(bmp, 0, 0)
        return g.getImageData(0, 0, bmp.width, bmp.height)
      }
      const [p, q] = await Promise.all([decode(pa), decode(pb)])
      if (p.width !== q.width || p.height !== q.height) return `the captures are ${p.width} × ${p.height} and ${q.width} × ${q.height} px`
      let n = 0
      let max = 0
      let [x0, y0, x1, y1] = [p.width, p.height, -1, -1]
      for (let i = 0; i < p.data.length; i += 4) {
        let d = 0
        for (let c = 0; c < 4; c += 1) d = Math.max(d, Math.abs(p.data[i + c] - q.data[i + c]))
        if (d === 0) continue
        n += 1
        max = Math.max(max, d)
        const x = (i / 4) % p.width
        const y = Math.floor(i / 4 / p.width)
        ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
      }
      if (n === 0) return 'the pixels are equal (the PNG encodings differ)'
      const differ = `${n} ${n === 1 ? 'pixel differs' : 'pixels differ'} by up to ${max}`
      const el = document.querySelector(s)
      const r = el?.getBoundingClientRect()
      if (!el || !r || r.width === 0) return `${differ} within capture pixels ${x0}–${x1} × ${y0}–${y1}`
      const k = p.width / r.width
      const box = [x0 / k, y0 / k, (x1 + 1) / k, (y1 + 1) / k]
      const meets = [...el.querySelectorAll('*')]
        .map((e) => [e, e.getBoundingClientRect()])
        .filter(([, b]) => b.width > 0 && b.height > 0 && b.left - r.left < box[2] && b.right - r.left > box[0] && b.top - r.top < box[3] && b.bottom - r.top > box[1])
        .sort(([, u], [, v]) => u.width * u.height - v.width * v.height)
        .slice(0, 3)
        .map(([e]) => `${e.localName}${(e.getAttribute('class') ?? '').trim() ? `.${e.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}`)
      const px = (v) => v.toFixed(1)
      return `${differ} within ${px(box[0])}–${px(box[2])} × ${px(box[1])}–${px(box[3])} px of the capture, over ${meets.length ? meets.join(', ') : 'no element'}`
    },
    [sel, a.toString('base64'), b.toString('base64')],
  )
}

/**
 * C25's layer watch (SCOPE C25; IK.md §16): a CDP session with the `LayerTree` domain on, begun before the captures it
 * explains, so `last` is the layer tree they were taken in (none comes while the page draws nothing). A page with no
 * CDP session (a unit test's) gives a watch that reads nothing. `stop` ends it.
 */
export async function layerWatch(page) {
  const context = typeof page.context === 'function' ? page.context() : null
  if (!context || typeof context.newCDPSession !== 'function') return { cdp: null, last: null, stop: async () => undefined }
  const cdp = await context.newCDPSession(page)
  const w = {
    cdp,
    last: null,
    stop: async () => {
      await cdp.send('LayerTree.disable').catch(() => undefined)
      await cdp.detach().catch(() => undefined)
    },
  }
  cdp.on('LayerTree.layerTreeDidChange', (e) => {
    if (e.layers) w.last = e.layers
  })
  await cdp.send('LayerTree.enable')
  return w
}

/** The layers of the watch's tree that hold the element `sel` (its own, then each ancestor's, nearest first), at most 4. */
async function layerFacts(watch, sel) {
  if (!watch.cdp) return 'the layer tree not read (no CDP session)'
  const tree = watch.last
  if (!tree) return 'no layer tree came while the watch was on'
  const cdp = watch.cdp
  try {
    await cdp.send('DOM.getDocument', { depth: 0 })
    const holds = []
    for (const l of tree) {
      if (l.backendNodeId === undefined) continue
      const { object } = await cdp.send('DOM.resolveNode', { backendNodeId: l.backendNodeId }).catch(() => ({ object: null }))
      if (!object?.objectId) continue
      const { result } = await cdp.send('Runtime.callFunctionOn', {
        objectId: object.objectId,
        // the layer's node, if it is the element or holds it: its name and how many levels above the element it stands
        functionDeclaration: `function (s) {
          const c = document.querySelector(s)
          if (!c || !(this === c || (typeof this.contains === 'function' && this.contains(c)))) return null
          let depth = 0
          for (let n = c; n && n !== this; n = n.parentNode) depth += 1
          const cls = (typeof this.getAttribute === 'function' ? this.getAttribute('class') ?? '' : '').trim()
          return { depth, name: (this.localName || this.nodeName) + (cls ? '.' + cls.split(/\\s+/).join('.') : '') }
        }`,
        arguments: [{ value: sel }],
        returnByValue: true,
      })
      await cdp.send('Runtime.releaseObject', { objectId: object.objectId }).catch(() => undefined)
      if (result?.value) holds.push({ l, ...result.value })
    }
    if (!holds.length) return `${tree.length} layers, none holding the captured element`
    holds.sort((a, b) => a.depth - b.depth)
    const said = []
    for (const h of holds.slice(0, 4)) {
      const why = await cdp.send('LayerTree.compositingReasons', { layerId: h.l.layerId }).catch((e) => ({ compositingReasonIds: [`not read: ${e.message}`] }))
      const reasons = (why.compositingReasonIds ?? why.compositingReasons ?? []).join(', ') || 'none given'
      const who = h.depth === 0 ? 'its own layer' : `${h.name}'s layer (${h.depth} up)`
      said.push(`${who} ${h.l.width} × ${h.l.height} at ${h.l.offsetX}, ${h.l.offsetY} (reasons: ${reasons})`)
    }
    return `${tree.length} layers; held by ${said.join('; ')}`
  } catch (e) {
    return `the layer tree not read (${e instanceof Error ? e.message : String(e)})`
  }
}

/**
 * C25's diagnostics of a failed pixel check on `sel` (SCOPE C25; IK.md §16): the device pixel ratio; the captured
 * element's, the card's and the drawing's origins in CSS px with their device-pixel fractions; and the compositor layers
 * that hold the captured element with Chromium's reasons, from the tree the watch last saw (`layerWatch`).
 */
export async function captureFacts(page, id, sel, watch) {
  const geo = await page.evaluate(
    ([s, k]) => {
      const dpr = window.devicePixelRatio
      const frac = (v) => Math.round((((v * dpr) % 1) + 1) % 1 * 1000) / 1000
      const at = (q, name) => {
        const e = document.querySelector(q)
        if (!e) return `${name} absent`
        const b = e.getBoundingClientRect()
        return `${name} at ${b.left}, ${b.top} (device fraction ${frac(b.left)}, ${frac(b.top)})`
      }
      const card = `[data-inst="${k}"]`
      return { dpr, at: [at(s, 'the capture'), at(card, 'the card'), at(`${card} svg.inst-svg`, 'the drawing')] }
    },
    [sel, id],
  )
  return `C25: DPR ${geo.dpr}; ${geo.at.join('; ')}; ${await layerFacts(watch, sel)}`
}

/**
 * SCOPE C25: a capture counts only once two in a row agree. `shots` are `[part, settledShot result]`; the check fails
 * when one never settled, naming it with where its last two captures differ, then `why` (the files written and C25's
 * diagnostics). `what` names the captures.
 */
async function settleCheck(ctx, what, sel, shots, why) {
  const open = shots.filter(([, s]) => !s.settled)
  const said = []
  for (const [part, s] of open) said.push(`${part} never settled, its last two: ${await pixelDifference(ctx.page, sel, s.before, s.png)}`)
  ctx.check(open.length === 0, `${what} settle (two captures in a row byte-identical, SCOPE C25)${open.length ? `: ${said.join('; ')}; ${why}` : ''}`)
}

/** The tweens on the page (`window.__verify.motion`, IK.md §8): running, and at p = 1 with the commit due next frame. */
async function motionCount(page) {
  return page.evaluate(() => ({ running: 0, final: 0, ...(window.__verify?.motion ?? {}) }))
}

/** The frames T-MOTION runs past 100 % of a strip's duration for its last tween's frame at p = 1 and its commit, at most. */
export const P1_FRAMES = 8

/**
 * A capture of the instrument's body (`target`) from a raster made for it: the card's CSS animations are finished, the
 * body is put in a compositor layer of its own (`will-change: transform`) for one throwaway capture, its style
 * attribute is put back as it was (so the DOM is unchanged), and the settled capture (`settledShot`) is taken of the
 * body rastered again. Two pictures of one DOM taken so are rastered alike, whatever the compositor kept from before.
 */
export async function rasterShot(page, id, target) {
  const sel = `[data-inst="${id}"] .inst-b`
  const was = await page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return { found: false, style: null }
    const card = el.closest('[data-inst]')
    for (const a of document.getAnimations()) if (card?.contains(a.effect?.target ?? null)) a.finish()
    const style = el.getAttribute('style')
    el.style.willChange = 'transform'
    return { found: true, style }
  }, sel)
  if (was.found) {
    await viewportShot(target)
    await page.evaluate(
      ([s, style]) => {
        const el = document.querySelector(s)
        if (!el) return
        if (style === null) el.removeAttribute('style')
        else el.setAttribute('style', style)
      },
      [sel, was.style],
    )
  }
  return settledShot(target)
}

/**
 * T-MOTION under Playwright's clock (installed by the motion step): runs `action`, captures the body at 0, 25, 50, 75
 * and 100 % of `durationMs` (a shot each); then, frame by frame (at most `P1_FRAMES`), the last tween's frame at p = 1
 * (IK.md §8: the target drawn, its commit due the next frame; found by the kit's own count, whatever it draws: the
 * motion layer, the shift, or, for a tween whose `draw` sets the instrument's state (the river's window), a render of the
 * scene at the frame, so that its frame at p = 1 is the render at the target with the motion layer empty), shot
 * (`-p1`), serialised and captured (its motion nodes and shift named in the check); then two frames past the commit, a shot
 * (`-end`) and the last frame. `cold()` mounts the final state afresh (e.g. `coldMount`, or `freshTab`; never a view switch
 * away and back, which an `<Activity>` answers with the same mount), and the last
 * frame is compared with the cold render: the same canonical serialisation of the body (`canonicalMarkup`; where they
 * differ, both are written, `-last.xml` and `-cold.xml`), then the same pixels; and the frame at p = 1 with it: the same
 * pixels (a difference is the jump the commit makes). Each capture is a `rasterShot`, and counts
 * only once settled: one that never settles fails a check of its own (SCOPE C25). Where a capture is unsettled or pixels
 * differ, the check says where (`pixelDifference`), every capture (and, before an unsettled one, its previous capture;
 * for a frame at p = 1 that differs, its serialisation) is written to the shots folder and named in it, and C25's
 * diagnostics follow (`captureFacts`, from a `layerWatch` begun before the action). Each capture records the tab's
 * shared selection and hover as the card saw them (`window.__verify.shared`, `sharedAt`), and every failure names them
 * at each capture, so a difference the tab's state carries is not reported as bare pixels (review 2). A strip of 0 ms
 * has no frame at p = 1 (the tween commits at once).
 */
export async function frameStrip(ctx, id, label, action, durationMs, cold) {
  const page = ctx.page
  const sel = `[data-inst="${id}"] .inst-b`
  const card = page.locator(sel)
  // the shared selection and hover at each capture, in order
  const shared = []
  const note = async (at) => shared.push(`${at}: ${await sharedAt(page, id)}`)
  // C25's layer watch, begun before the captures it explains
  const watch = await layerWatch(page)
  try {
    await action()
    let done = 0
    for (const pc of [0, 25, 50, 75, 100]) {
      const to = (durationMs * pc) / 100
      if (to > done) await page.clock.runFor(to - done)
      done = to
      await ctx.shot(`${id}-${label}-${pc}`, card)
      await note(`${pc} %`)
    }
    let p1 = null
    if (durationMs > 0) {
      let m = await motionCount(page)
      const atStrip = m
      for (let k = 0; k < P1_FRAMES && m.running > 0; k++) {
        if (m.final > 0) {
          p1 = { dom: await serialise(ctx, id), frame: await motionFrameFacts(page, id), px: await rasterShot(page, id, card) }
          await ctx.shot(`${id}-${label}-p1`, card)
          await note('p = 1')
        }
        await page.clock.runFor(16)
        m = await motionCount(page)
      }
      const seen = p1 === null ? `none seen (at 100 % ${atStrip.running} running, ${atStrip.final} at p = 1; after ${P1_FRAMES} frames ${m.running} running)` : `${p1.frame.motion} motion nodes, shift ${p1.frame.shift ?? 'none'}`
      ctx.check(p1 !== null && m.running === 0, `${id} ${label}: the tween's frame at p = 1 is drawn before its commit (${seen})`)
    }
    await page.clock.runFor(32)
    await ctx.shot(`${id}-${label}-end`, card)
    const last = await serialise(ctx, id)
    const lastPx = await rasterShot(page, id, card)
    await note('last')
    await cold()
    await settledOnClock(ctx, id)
    const coldDom = await serialise(ctx, id)
    const coldPx = await rasterShot(page, id, card)
    await note('cold')
    const state = `; the tab's shared selection and hover at each capture: ${shared.join('; ')}`
    const domDiff = last === null ? 'the last frame drew no body' : firstDifference(last, coldDom)
    // both serialisations written where they differ, so the difference can be read whole
    const domFiles = domDiff ? [writeText(ctx, id, label, 'last.xml', last ?? ''), writeText(ctx, id, label, 'cold.xml', coldDom ?? '')] : []
    ctx.check(domDiff === '', `${id} ${label}: the last frame's DOM is the cold render's${domDiff ? ` (${domDiff}; written ${domFiles.join(', ')}${state})` : ''}`)
    // every capture is written once anything fails (an unsettled one with its previous; the frame at p = 1's DOM when it
    // differs), with C25's diagnostics
    const caps = [['last', lastPx], ['cold', coldPx], ...(p1 === null ? [] : [['p1', p1.px]])]
    const p1Same = p1 === null || p1.px.png.equals(coldPx.png)
    let why = ''
    if (!p1Same || !lastPx.png.equals(coldPx.png) || caps.some(([, c]) => !c.settled)) {
      const files = [...writeCaptures(ctx, id, label, shotParts(...caps)), ...(p1Same ? [] : [writeText(ctx, id, label, 'p1.xml', p1.dom ?? '')])]
      why = `written ${files.join(', ')}; ${await captureFacts(page, id, sel, watch)}${state}`
    }
    await settleCheck(ctx, `${id} ${label}: the captures (${caps.map(([n]) => n).join(', ')})`, sel, caps, why)
    const pixels = async (name, a) => (a.png.equals(coldPx.png) ? '' : ` (${await pixelDifference(page, sel, a.png, coldPx.png)}; settled: ${name} ${a.settled}, cold ${coldPx.settled}; ${why})`)
    const whyLast = await pixels('last', lastPx)
    ctx.check(whyLast === '', `${id} ${label}: the last frame's pixels are the cold render's${whyLast}`)
    if (p1 !== null) {
      const whyP1 = await pixels('p1', p1.px)
      ctx.check(whyP1 === '', `${id} ${label}: the frame at p = 1's pixels are the cold render's${whyP1}`)
    }
  } finally {
    await watch.stop()
  }
}

/** The tab's shared selection and hover as the card of `id` last saw them (`window.__verify.shared`), in words. */
export async function sharedAt(page, id) {
  const s = await page.evaluate((k) => window.__verify?.shared?.[k] ?? null, id)
  return s ? `selection ${s.selection}, hover ${s.hover}` : 'not recorded'
}

/** What the body holds of a motion frame: the motion layer's nodes and the shift group's transform (null for none). */
async function motionFrameFacts(page, id) {
  return page.evaluate((k) => {
    const body = document.querySelector(`[data-inst="${k}"] .inst-b`)
    return { motion: body?.querySelector('[data-layer="motion"]')?.childElementCount ?? 0, shift: body?.querySelector('[data-layer="shift"]')?.getAttribute('transform') ?? null }
  }, id)
}

/** A text written beside a failed comparison's captures (`writeCaptures`' names), e.g. a serialisation. Returns the name. */
export function writeText(ctx, id, label, part, text) {
  const file = `${Date.now()}-${`${id}-${label}`.replace(/[^A-Za-z0-9-]+/g, '-')}-${part}`
  writeFileSync(join(ctx.SHOTS, file), text)
  return file
}

/** The parts `writeCaptures` writes for settled captures `[name, shot]`: each capture, and before an unsettled one its previous. */
function shotParts(...shots) {
  return shots.flatMap(([name, s]) => (s.settled ? [[name, s.png]] : [[`${name}-before`, s.before], [name, s.png]]))
}

/**
 * The card's REVEALs (INSTRUMENTS §1.6: CSS transitions and Web Animations), seeked to their ends
 * (`document.getAnimations()`, each finished): `anims`, each animation as it ran, its target (`tag.class`), the
 * properties its keyframes animate (`offset`, `computedOffset`, `easing` and `composite` left out), its duration in ms
 * and its first and last opacity (null where it animates none); and the page's `--dur-fast` and `--dur-quick` in ms
 * (`fast`, `quick`), which `revealProblems` holds them to.
 */
export async function revealsEnd(ctx, id) {
  return ctx.page.evaluate((k) => {
    const root = document.querySelector(`[data-inst="${k}"]`)
    const anims = document.getAnimations().filter((a) => root?.contains(a.effect?.target ?? null))
    const NOT_PROPS = ['offset', 'computedOffset', 'easing', 'composite']
    const opacity = (f) => (f?.opacity === undefined ? null : Number(f.opacity))
    const ms = (v) => {
      const t = v.trim()
      return t.endsWith('ms') ? parseFloat(t) : t.endsWith('s') ? parseFloat(t) * 1000 : NaN
    }
    const seen = anims.map((a) => {
      const kf = a.effect.getKeyframes()
      const el = a.effect.target
      return {
        target: `${el.localName}.${(el.getAttribute('class') ?? '').trim().split(/\s+/).join('.')}`,
        props: [...new Set(kf.flatMap((f) => Object.keys(f).filter((p) => !NOT_PROPS.includes(p))))].sort(),
        ms: Number(a.effect.getTiming().duration),
        from: opacity(kf[0]),
        to: opacity(kf.at(-1)),
      }
    })
    for (const a of anims) a.finish()
    const css = getComputedStyle(root ?? document.documentElement)
    return { anims: seen, fast: ms(css.getPropertyValue('--dur-fast')), quick: ms(css.getPropertyValue('--dur-quick')) }
  }, id)
}

/**
 * The REVEALs that break INSTRUMENTS §1.6 in a `revealsEnd` reading, each worded: an animation of anything but opacity
 * alone; a fade in (opacity rising) over other than `--dur-fast`, a fade out (falling) over other than `--dur-quick`,
 * each to 0.5 ms; one whose opacity neither rises nor falls.
 */
export function revealProblems(r) {
  return r.anims.flatMap((a) => {
    if (a.props.join() !== 'opacity') return [`${a.target} animates ${a.props.join(', ') || 'nothing'}, not opacity alone`]
    if (a.from === a.to) return [`${a.target} holds opacity ${a.from}: neither a fade in nor out`]
    const fadeIn = a.to > a.from
    const [token, want] = fadeIn ? ['--dur-fast', r.fast] : ['--dur-quick', r.quick]
    return Math.abs(a.ms - want) <= 0.5 ? [] : [`${a.target} fades ${fadeIn ? 'in' : 'out'} over ${a.ms} ms, not ${token}'s ${want} ms`]
  })
}

/** T-A11Y: one Tab stop inside the drawing (roving tabIndex; `o.drawing`); `where` names the size it is read at in the check. */
export async function a11yTabStops(ctx, id, where = '', o = {}) {
  const n = await ctx.page.locator(`[data-inst="${id}"] ${o.drawing ?? DRAWING} [tabindex="0"]`).count()
  ctx.check(n === 1, `${id}${where ? ` ${where}` : ''}: one Tab stop inside the drawing (${n})`)
  return n
}

/**
 * The focus sweep: each key's ring read two animation frames after the key, from a capture taken for that key (never
 * one taken before it). `keys`: the keys to press in turn, each a key name or `{ key, stay: true }`; every focused
 * target must show a visible ring. Each key is seen to act (review 2: a key that did nothing passed): a key moves the
 * focus (another element, `data-hit` or accessible name focused than before it) or has the drawing draw anew (the
 * registry's `frameCount` moved: the river's window, the strands' pan, the Sandhi probe); a key listed to stay (Home at
 * the first item) leaves the focus where it was. `where` names the size it is read at in the check. After each key the roving index holds (kit/keys.ts: tabIndex 0 on the current
 * item, −1 on the rest): the drawing's one `[tabindex="0"]` (`o.drawing`) is the focused target, so Tab back into the
 * drawing lands where the keys left it; and the focused target has an accessible name (its `aria-labelledby` targets'
 * words, its `aria-label`, or an SVG element's own `<title>`), so a screen reader says what the key reached. The ring is the focused element's own outline or 2 px stroke; for an outlined
 * target (`hitOutlined`, IK.md §4), the stroke of the `.inst-hit-ring` that follows it; or, where the instrument draws
 * its ring as an element of its own (`o.ring`, a selector inside the card: the yoga figure's `polygon.kring`), that
 * element, drawn (stroked, not hidden, of some size) where it meets the focused target's box. The ring stands on the
 * focused target (review 2): the centre of the ring's box inside the target's box and the target's centre inside the
 * ring's (a ring offset by half the target or more, or left on another item, fails; a ring's own shape, such as a
 * sector's around its inscribed target box, is the instrument's); and no other ring in the card is drawn (a ring left
 * on an item focused before fails). The ring crosses no text of the drawing (IN-karaka §12, S11-green-b2fix1: the
 * fold's grown targets ran their rings through the next sign's label): its line (a drawn ring's own outline, a point a
 * pixel; an outline's or a box's edges) comes within 2 px of no shown text's box but one the ring holds whole, the
 * target's own; a text exactly 2 px from it is clear (IK.md §4: the test is strict). A stroke the element masks (`mask="url(#id)"`, a `<mask>` of `userSpaceOnUse` units: the Sandhi
 * probe's cap over its head, IN-sandhi §4) is read where the mask draws it, its line's points inside the mask's region
 * and one of its rects; a mask with no rect draws no ring, and the target fails as one with none (SCOPE C93).
 */
export async function focusSweep(ctx, id, keys, where = '', o = {}) {
  const page = ctx.page
  const bad = []
  // the focused target and the drawing's frame count as they stand, read before the first key and after each
  const read = () =>
    page.evaluate(
      ([k, ringSel, drawingSel]) =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const a = document.activeElement
              const card = document.querySelector(`[data-inst="${k}"]`)
              const inside = !!a && !!card?.contains(a)
              // the roving index: the drawing's one Tab stop is the focused target
              const stops = [...(card?.querySelector(drawingSel)?.querySelectorAll('[tabindex="0"]') ?? [])]
              const roving = stops.length === 1 && stops[0] === a
              // the accessible name: aria-labelledby's words, else aria-label, else an SVG element's own <title>
              const by = (a?.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
              const title = [...(a?.children ?? [])].find((c) => c.localName === 'title')
              const named = (by.length ? by.map((x) => document.getElementById(x)?.textContent ?? '').join(' ') : (a?.getAttribute('aria-label') ?? title?.textContent ?? '')).trim()
              // what the key did: the focus moved (another element, data-hit or name) or the drawing drew anew
              const hit = a?.getAttribute('data-hit') ?? null
              const frames = window.__verify?.instruments?.[k]?.frameCount ?? 0
              const was = window.__sweepAt ?? null
              const moved = !!was && (a !== was.a || hit !== was.hit || named !== was.named)
              const drew = !!was && frames > was.frames
              window.__sweepAt = { a, hit, named, frames }
              const stroked = (cs) => cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2 && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0
              const b = a?.getBoundingClientRect() ?? null
              const meets = (r) => !!b && r.left <= b.right && r.right >= b.left && r.top <= b.bottom && r.bottom >= b.top
              const holds = (r, x, y) => x >= r.left - 0.5 && x <= r.right + 0.5 && y >= r.top - 0.5 && y <= r.bottom + 0.5
              // the ring drawn for the focused target, and every other ring drawn in the card
              let mine = null
              let drawn
              if (ringSel) {
                drawn = [...(card?.querySelectorAll(ringSel) ?? [])].filter((r) => {
                  const rb = r.getBoundingClientRect()
                  return rb.width > 0 && rb.height > 0 && stroked(getComputedStyle(r))
                })
                mine = drawn.find((r) => meets(r.getBoundingClientRect())) ?? null
              } else {
                const cs = a ? getComputedStyle(a) : null
                // an outlined target (`hitOutlined`) strokes the `.inst-hit-ring` after it, its own stroke off
                const ring = a?.classList.contains('inst-hit-o') && a.nextElementSibling?.classList.contains('inst-hit-ring') ? a.nextElementSibling : null
                if (cs && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || stroked(cs))) mine = a
                else if (ring && stroked(getComputedStyle(ring))) mine = ring
                drawn = [...(card?.querySelectorAll('.inst-hit, .inst-hit-ring') ?? [])].filter((e) => stroked(getComputedStyle(e)))
              }
              const others = drawn.filter((e) => e !== mine && e !== a).length
              const ms = mine ? getComputedStyle(mine) : null
              const ow = ms && mine === a && ms.outlineStyle !== 'none' ? parseFloat(ms.outlineWidth) || 0 : 0
              // the ring's box: an outline's stands out from the target by its offset and its width
              const grown = (x, g) => ({ left: x.left - g, right: x.right + g, top: x.top - g, bottom: x.bottom + g })
              const r = !mine ? null : ow > 0 ? grown(b, (parseFloat(ms.outlineOffset) || 0) + ow / 2) : mine.getBoundingClientRect()
              const on = !!r && !!b && holds(b, (r.left + r.right) / 2, (r.top + r.bottom) / 2) && holds(r, (b.left + b.right) / 2, (b.top + b.bottom) / 2)
              const at = (x) => (x ? `${Math.round(x.left)}–${Math.round(x.right)} × ${Math.round(x.top)}–${Math.round(x.bottom)}` : 'none')
              // the ring's line, a point a pixel: a drawn shape's own outline, else its box's edges
              const line = []
              if (mine && ow === 0 && typeof mine.getTotalLength === 'function' && typeof mine.getScreenCTM === 'function') {
                const m = mine.getScreenCTM()
                const n = mine.getTotalLength()
                for (let k = 0; m && k <= Math.ceil(n); k++) {
                  const q = mine.getPointAtLength(Math.min(k, n))
                  line.push([m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f])
                }
              } else if (r) {
                const wd = r.right - r.left
                const ht = r.bottom - r.top
                for (let k = 0; k <= Math.ceil(wd); k++) line.push([r.left + Math.min(k, wd), r.top], [r.left + Math.min(k, wd), r.bottom])
                for (let k = 0; k <= Math.ceil(ht); k++) line.push([r.left, r.top + Math.min(k, ht)], [r.right, r.top + Math.min(k, ht)])
              }
              // a stroke the element masks (`mask="url(#id)"`, a <mask> of userSpaceOnUse units: the Sandhi probe's cap) is
              // drawn only where the mask draws: the points of its line inside the mask's region and one of its rects, in
              // the element's own coordinates; a mask with no rect draws no ring
              const maskId = ow === 0 ? (/url\(["']?#([^"')]+)["']?\)/.exec(mine?.getAttribute?.('mask') ?? '')?.[1] ?? null) : null
              const mask = maskId ? document.getElementById(maskId) : null
              let maskedOut = false
              if (mask && mask.getAttribute('maskUnits') === 'userSpaceOnUse' && mask.getAttribute('maskContentUnits') !== 'objectBoundingBox' && typeof mine.getScreenCTM === 'function') {
                const m = mine.getScreenCTM()
                const det = m ? m.a * m.d - m.b * m.c : 0
                const num = (e, n) => Number(e.getAttribute(n)) || 0
                const area = (e) => [num(e, 'x'), num(e, 'y'), num(e, 'x') + num(e, 'width'), num(e, 'y') + num(e, 'height')]
                const inArea = ([x, y], [x0, y0, x1, y1]) => x >= x0 - 0.5 && x <= x1 + 0.5 && y >= y0 - 0.5 && y <= y1 + 0.5
                const rects = [...mask.querySelectorAll('rect')].map(area)
                // the mask's region where it states one (without, the default region is wider than any ring)
                const region = mask.getAttribute('width') !== null && mask.getAttribute('height') !== null ? area(mask) : null
                const kept = !det
                  ? []
                  : line.filter(([x, y]) => {
                      const u = [(m.d * (x - m.e) - m.c * (y - m.f)) / det, (m.a * (y - m.f) - m.b * (x - m.e)) / det]
                      return (region === null || inArea(u, region)) && rects.some((q) => inArea(u, q))
                    })
                line.splice(0, line.length, ...kept)
                maskedOut = kept.length === 0
              }
              // the drawing's texts the ring meets, its line 2 px wider each way (IN-karaka §12): a text the ring holds
              // whole is the target's own and aside; a text exactly 2 px from the line only touches the grown line, and
              // is clear (IK.md §4: the test is strict)
              const through = []
              for (const t of card?.querySelectorAll('svg text') ?? []) {
                const ts = getComputedStyle(t)
                if (!t.getClientRects().length || ts.visibility === 'hidden' || !(parseFloat(ts.opacity) > 0) || t.closest('[data-layer="motion"]')) continue
                const tb = t.getBoundingClientRect()
                if (r && tb.left >= r.left && tb.right <= r.right && tb.top >= r.top && tb.bottom <= r.bottom) continue
                const near = grown(tb, 2)
                if (line.some(([x, y]) => x > near.left && x < near.right && y > near.top && y < near.bottom)) through.push(`“${(t.textContent ?? '').trim()}” ${at(tb)}`)
              }
              resolve({
                inside,
                stops: stops.length,
                roving,
                named,
                moved,
                drew,
                visible: !!mine && !maskedOut,
                maskedOut,
                on,
                others,
                through,
                boxes: `ring ${at(r)}, target ${at(b)}`,
                key: hit ?? a?.tagName ?? null,
              })
            }),
          ),
        ),
      [id, o.ring ?? null, o.drawing ?? DRAWING],
    )
  await read()
  for (const [i, k] of keys.entries()) {
    const { key, stay } = typeof k === 'string' ? { key: k, stay: false } : { key: k.key, stay: k.stay === true }
    await page.keyboard.press(key)
    const ring = await read()
    const acted = stay ? (ring.moved ? 'the focus moved, though the key is listed to stay' : '') : ring.moved || ring.drew ? '' : 'the key did nothing (the focus where it was, nothing drawn anew)'
    const ringWhy = !ring.visible
      ? ring.maskedOut
        ? 'no ring (its mask draws none of it)'
        : 'no ring'
      : !ring.on
        ? `the ring off the focused target (${ring.boxes})`
        : ring.others
          ? `a ring drawn on ${ring.others} other items too`
          : ring.through.length
            ? `the ring through ${ring.through.length} texts of the drawing (${ring.through.slice(0, 2).join('; ')}; ${ring.boxes})`
            : ''
    const why = !ring.inside
      ? ['focus left the instrument']
      : [
          ...(ring.roving ? [] : [ring.stops === 1 ? 'tabindex 0 left on another item, not the focused one' : `tabindex 0 on ${ring.stops} items of the drawing, not on the focused one alone`]),
          ...(ring.named ? [] : ['the focused target has no accessible name']),
          ...(ringWhy ? [ringWhy] : []),
          ...(acted ? [acted] : []),
        ]
    if (why.length) bad.push(`${i}:${key} ${ring.key} ${why.join('; ')}`)
  }
  await page.evaluate(() => delete window.__sweepAt)
  // a sweep of no key reads no ring, which cannot fail (SCOPE C83)
  ctx.check(
    keys.length > 0 && bad.length === 0,
    `${id}${where ? ` ${where}` : ''}: at each of ${keys.length} keys the focused target the drawing's one Tab stop, named, with a visible focus ring on it alone, the key seen to act (the focus moved or the drawing drawn anew; one listed to stay, the focus kept)${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`,
  )
}

/**
 * The lines of a list as the browser's accessibility tree holds them (CDP `Accessibility.getFullAXTree`'s `nodes`), for
 * the list whose DOM node is `backendNodeId`: each `listitem`'s text, its static texts joined in order (through the
 * ignored spans a run's tag makes, never its list marker). Null when the list is not in the tree (absent, hidden or
 * `aria-hidden`): a screen reader cannot reach it.
 */
export function axLines(nodes, backendNodeId) {
  const by = new Map(nodes.map((n) => [n.nodeId, n]))
  const list = nodes.find((n) => n.backendDOMNodeId === backendNodeId)
  if (!list || list.ignored) return null
  const kids = (n) => (n.childIds ?? []).map((c) => by.get(c)).filter(Boolean)
  const text = (n) => (n.role?.value === 'StaticText' ? (n.name?.value ?? '') : n.role?.value === 'ListMarker' ? '' : kids(n).map(text).join(''))
  return kids(list)
    .filter((n) => !n.ignored && n.role?.value === 'listitem')
    .map(text)
}

/**
 * A description the browser cut short: the computed description (`got`) a strict prefix of the words of its
 * `aria-describedby` targets (`want`), spaces aside. Chromium stops a description after about a hundred nodes, so a
 * long list as a description is heard in part (review 2; IK.md §11).
 */
export function cutDescription(got, want) {
  const flat = (t) => t.replace(/\s+/g, '')
  const g = flat(got)
  const w = flat(want)
  return g.length < w.length && w.startsWith(g)
}

/**
 * The card's spoken list and descriptions as the page's accessibility tree holds them (CDP), for the card of `id` on
 * screen: `lines`, the list's lines as a screen reader reaches them (`axLines`; null when it cannot), `want`, its lines
 * in the DOM, and `cut`, each element of the card whose description the browser cut short (`cutDescription`), named.
 * Null when no card of `id` is on screen.
 */
export async function spokenInTree(ctx, id) {
  const page = ctx.page
  const dom = await page.evaluate((k) => {
    const cards = [...document.querySelectorAll(`[data-inst="${k}"]`)]
    const at = cards.findIndex((c) => c.getClientRects().length > 0)
    if (at < 0) return null
    const card = cards[at]
    const named = (e) => `${e.tagName.toLowerCase()}${[...e.classList].map((c) => `.${c}`).join('')}`
    return {
      at,
      want: [...card.querySelectorAll('.inst-spoken li')].map((l) => l.textContent ?? ''),
      described: [...card.querySelectorAll('[aria-describedby]')].map((e) => ({
        name: named(e),
        want: (e.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map((x) => document.getElementById(x)?.textContent ?? '')
          .join(' '),
      })),
    }
  }, id)
  if (!dom) return null
  const cdp = await page.context().newCDPSession(page)
  try {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const card = (await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: `[data-inst="${id}"]` })).nodeIds[dom.at]
    const list = (await cdp.send('DOM.querySelector', { nodeId: card, selector: '.inst-spoken' })).nodeId
    let lines = null
    if (list) {
      const { node } = await cdp.send('DOM.describeNode', { nodeId: list })
      lines = axLines((await cdp.send('Accessibility.getFullAXTree', {})).nodes, node.backendNodeId)
    }
    const cut = []
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: card, selector: '[aria-describedby]' })
    for (const [k, nodeId] of nodeIds.entries()) {
      const ax = (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0]
      const got = ax?.description?.value ?? ''
      const d = dom.described[k]
      if (d && cutDescription(got, d.want)) cut.push(`${d.name} described by ${got.replace(/\s+/g, '').length} of its ${d.want.replace(/\s+/g, '').length} characters`)
    }
    return { lines, want: dom.want, cut }
  } finally {
    await cdp.detach().catch(() => undefined)
  }
}

/**
 * T-A11Y (IK.md §11): the spoken list as the accessibility tree holds it (`spokenInTree`): reachable, line for line its
 * DOM lines (spaces aside), and no description in the card cut short. `where` names the pass in the checks.
 */
async function spokenReachable(ctx, id, where = '') {
  const t = await spokenInTree(ctx, id)
  const at = where ? ` ${where}` : ''
  if (!t) {
    ctx.check(false, `${id}: the spoken list in the accessibility tree${at}: no card of it on screen`)
    return
  }
  const flat = (x) => x.replace(/\s+/g, ' ').trim()
  const off = t.lines === null ? -1 : t.want.findIndex((l, i) => flat(l) !== flat(t.lines[i] ?? ''))
  const whole = t.lines !== null && t.lines.length === t.want.length && off < 0
  ctx.check(
    t.want.length > 0 && whole,
    `${id}: the spoken list is in the accessibility tree, a screen reader reaching each of its ${t.want.length} lines${at}${t.lines === null ? ' (not in the tree: hidden or aria-hidden)' : whole ? '' : ` (${t.lines.length} lines reached${off >= 0 ? `; line ${off + 1} reads “${(t.lines[off] ?? '').slice(0, 60)}” for “${t.want[off].slice(0, 60)}”` : ''})`}`,
  )
  ctx.check(t.cut.length === 0, `${id}: no description in the card cut short by the browser${at}${t.cut.length ? ` (${t.cut.slice(0, 3).join('; ')})` : ''}`)
}

/**
 * The accessibility subtree of the instrument (names, roles, values), for IQ's VoiceOver comparison: the card's
 * `ariaSnapshot`, returned as it is; and the spoken list as the page's accessibility tree holds it, checked
 * (`spokenReachable`: every line reached, no description cut short; review 2: the snapshot shows no description).
 */
export async function axTree(ctx, id) {
  const card = ctx.page.locator(`[data-inst="${id}"]`)
  const snapshot = await card.ariaSnapshot()
  await spokenReachable(ctx, id, 'in the axTree pass')
  return snapshot
}

/** The live region the app announces through (state.tsx `announce`: one polite `role="status"` region). */
const LIVE = 'div.visually-hidden[aria-live="polite"][role="status"]'

/** How long Copy as text may take to come back to rest after a press (ms): it says `Copied` for 1.2 s (IK.md §11). */
export const COPY_REST_MS = 5000
/**
 * How long the live region must take no words before Copy as text is pressed (ms): state.tsx's `announce` speaks 250 ms
 * after its last call, and a frame later, so words asked just before the press are spoken before it, never after the
 * copy's (S17: 1 press in 13 silent); and how many such waits a press makes at most before it goes ahead.
 */
export const ANNOUNCE_QUIET_MS = 300
export const ANNOUNCE_QUIET_TRIES = 10

/**
 * Waits until the app's live region has taken no words for `ANNOUNCE_QUIET_MS` (watched from now: an announcement
 * pending from before speaks within the first wait), at most `ANNOUNCE_QUIET_TRIES` waits; whether it stood quiet.
 */
async function liveQuiet(page) {
  await page.evaluate((l) => {
    const r = document.querySelector(l)
    const w = { n: 0, mo: null }
    if (r) {
      w.mo = new MutationObserver(() => (w.n += 1))
      w.mo.observe(r, { childList: true, characterData: true, subtree: true })
    }
    window.__liveQuiet = w
  }, LIVE)
  try {
    for (let i = 0; i < ANNOUNCE_QUIET_TRIES; i++) {
      await page.waitForTimeout(ANNOUNCE_QUIET_MS)
      const n = await page.evaluate(() => {
        const w = window.__liveQuiet
        const k = w?.n ?? 0
        if (w) w.n = 0
        return k
      })
      if (n === 0) return true
    }
    return false
  } finally {
    await page.evaluate(() => {
      window.__liveQuiet?.mo?.disconnect()
      delete window.__liveQuiet
    })
  }
}

/**
 * Presses the card's Copy as text once it is at rest (`data-state="idle"`, so a press 1.2 s after another is not read
 * as its answer) and the app's live region has stood quiet past its debounce (`liveQuiet`, so words asked before the
 * press never overtake the copy's; `quiet` says whether it did) and waits for its answer: the button's `data-state` as the press changed it (`copied` once the
 * clipboard took the write, or `failed` when it refused it; `idle` where it never changed), the first change an
 * observer begun before the press records, never a later read of the attribute, which a slow page reads back at rest
 * (S14-green); the text the page wrote to the clipboard (null when it wrote none), the name the button copies for (from
 * its label, `Copy <name> as text`), what the app's live region said after it (`heard`: the last text it took after
 * the press, waited for up to 2 s to read `Copied <name> as text`; empty when it took none), and whether the button
 * came back to rest within `COPY_REST_MS` (`rest`), waited for so that the step's next shot or T-IDLE sees it at rest
 * (S10). The region is watched from before the press, so words left in it by an earlier press are not heard as this
 * one's (state.tsx's `announce` clears it and sets it again, even to the same words). The text is the page's own
 * `navigator.clipboard.writeText` argument, the write itself passed on as it was: the system pasteboard is one for
 * every e2e run on the machine, so reading it back could read another run's copy (S14-green: the Strands check read
 * the Kāraka card's list). A step that reads what a press copied reads this text, never the pasteboard (SCOPE C167).
 */
export async function pressCopy(ctx, id) {
  const page = ctx.page
  const sel = `[data-inst="${id}"] .inst-h button[aria-label$=" as text"]`
  await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: 5000 })
  const name = ((await page.locator(sel).getAttribute('aria-label')) ?? '').replace(/^Copy /, '').replace(/ as text$/, '')
  const quiet = await liveQuiet(page)
  await page.evaluate(([l, s]) => {
    const r = document.querySelector(l)
    const said = []
    const mo = r ? new MutationObserver(() => said.push(r.textContent ?? '')) : null
    mo?.observe(r, { childList: true, characterData: true, subtree: true })
    // the button's states from here on, each change as it lands: the first is the press's own
    const button = document.querySelector(s)
    const states = []
    const bo = button ? new MutationObserver(() => states.push(button.getAttribute('data-state'))) : null
    bo?.observe(button, { attributes: true, attributeFilter: ['data-state'] })
    // the page's writes, each passed on to the clipboard; the method put back as it was after the press
    const cb = navigator.clipboard
    const own = Object.getOwnPropertyDescriptor(cb, 'writeText')
    const write = cb.writeText
    const wrote = []
    cb.writeText = (t) => {
      wrote.push(String(t))
      return write.call(cb, t)
    }
    const stop = () => {
      mo?.disconnect()
      bo?.disconnect()
      if (own) Object.defineProperty(cb, 'writeText', own)
      else delete cb.writeText
    }
    window.__copyHeard = { said, wrote, states, stop }
  }, [LIVE, sel])
  try {
    await page.locator(sel).click()
    await page.waitForFunction(() => (window.__copyHeard?.states.length ?? 0) > 0, null, { timeout: 2000 }).catch(() => undefined)
    const state = await page.evaluate(() => window.__copyHeard?.states[0] ?? 'idle')
    const text = await page.evaluate(() => window.__copyHeard?.wrote.at(-1) ?? null)
    const said = state === 'copied' ? `Copied ${name} as text` : `Could not copy ${name}`
    await page.waitForFunction((w) => window.__copyHeard?.said.at(-1) === w, said, { timeout: 2000 }).catch(() => undefined)
    const heard = await page.evaluate(() => window.__copyHeard?.said.at(-1) ?? '')
    const rest = await page.waitForFunction((s) => document.querySelector(s)?.getAttribute('data-state') === 'idle', sel, { timeout: COPY_REST_MS }).then(
      () => true,
      () => false,
    )
    return { state, text, name, heard, rest, quiet }
  } finally {
    await page.evaluate(() => {
      window.__copyHeard?.stop()
      delete window.__copyHeard
    })
  }
}

/** Where a copied text first differs from the spoken list, line by line (empty where they agree). */
export function firstLineDiffering(spoken, text) {
  if (text === null) return 'the press wrote no text'
  const got = text.split('\n')
  const k = spoken.findIndex((l, i) => got[i] !== l)
  if (k >= 0) return `line ${k + 1}: spoken “${spoken[k]}”, copied ${got[k] === undefined ? 'nothing' : `“${got[k]}”`}`
  return got.length > spoken.length ? `line ${spoken.length + 1}: spoken nothing, copied “${got[spoken.length]}”` : ''
}

/**
 * In the page (self-contained: it runs in the page, and in the unit tests on a fake document): whether the card of `k`
 * on screen (the first whose box is rendered) holds a drawing, rendered: the kit's mount (`.inst-mount`, laid out from
 * the mount's first render, before its scene) or an element whose details are the card's spoken list (`aria-details`:
 * every drawing points at it, a host's own drawing too; IK.md §11). An empty or banner state holds neither, and makes no
 * entry in the kit's registry. Null where no card of it is on screen.
 */
export function cardHoldsDrawing(k) {
  const card = [...document.querySelectorAll(`[data-inst="${k}"]`)].find((c) => c.getClientRects().length > 0)
  if (!card) return null
  return [...card.querySelectorAll('.inst-mount, [aria-details]')].some((e) => e.getClientRects().length > 0)
}

/**
 * T-A11Y: once the instrument has settled (`settled`, S14: the list read as a scene committed), Copy as text puts
 * exactly the spoken list on the clipboard (the card's own list, `.inst-spoken`, one line per item, read before the
 * press and again after it: a card that follows now redraws the list and the copy at the minute's turn, so where the
 * two reads differ the copy is taken once more, and the copy is compared with a list that stood unchanged through its
 * press; a difference names its first line, `firstLineDiffering`, and a list that changed through the press says so),
 * the button says it did (`data-state="copied"`) and comes back to rest
 * (`pressCopy`), and the app's live region announces it (`Copied <name> as text`: a title is not heard); the list is the
 * one a screen reader reaches line for line (`spokenReachable`). The wait for the registry entry is made only where
 * the card on screen holds a drawing (`cardHoldsDrawing`, read after the fonts and two frames): a card with none, an
 * empty or banner state, makes no entry, so the wait timed out, or passed on another tab's mount of the same id (S17's
 * banner, run S17-w5-r1); a note says the card holds none. Returns the press's answer (`pressCopy`'s, of the press the
 * list was compared with): a step that reads the copy again reads its `text`, the page's own write, never the system
 * pasteboard, which another run may have written since (SCOPE C167).
 */
export async function copyEqualsSpoken(ctx, id) {
  await ctx.page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))))
  if ((await ctx.page.evaluate(cardHoldsDrawing, id)) === false) console.log(`  note ${id}: the card on screen holds no drawing (an empty or banner state), so Copy as text waits for no registry entry`)
  else await settled(ctx, id)
  const read = () => ctx.page.locator(`[data-inst="${id}"] .inst-spoken li`).allTextContents()
  let spoken = await read()
  let copy = await pressCopy(ctx, id)
  let after = await read()
  if (after.join('\n') !== spoken.join('\n')) {
    spoken = after
    copy = await pressCopy(ctx, id)
    after = await read()
  }
  const { state, text, name, heard, rest, quiet } = copy
  ctx.check(state === 'copied', `${id}: Copy as text reached copied (${state})`)
  const noise = quiet ? '' : `; the live region never stood quiet ${ANNOUNCE_QUIET_MS} ms before the press`
  ctx.check(heard === `Copied ${name} as text`, `${id}: the copy is announced: “${heard}”${heard ? '' : ' (the live region took no words after the press)'}${heard === `Copied ${name} as text` ? '' : noise}`)
  const still = after.join('\n') === spoken.join('\n')
  const same = spoken.length > 0 && still && text === spoken.join('\n')
  // the first line the two reads differ in (a line the second read added, where they agree up to the first's end)
  const changed = spoken.findIndex((l, i) => after[i] !== l)
  const at = changed >= 0 ? changed : spoken.length
  const differs = same ? '' : !spoken.length ? 'no spoken list' : !still ? `the list changed through the press, line ${at + 1}: “${spoken[at] ?? ''}” before, “${after[at] ?? ''}” after` : firstLineDiffering(spoken, text) || 'the lines break otherwise'
  ctx.check(same, `${id}: Copy as text is the spoken list, line for line (${spoken.length} lines)${differs ? ` (${differs})` : ''}`)
  ctx.check(rest, `${id}: Copy as text back at rest within ${COPY_REST_MS / 1000} s of its press`)
  await spokenReachable(ctx, id)
  return copy
}

/**
 * The noon values of a scan that stand alone in a text once the scan's ends (the day paths and ranges the kit writes,
 * in figures and in words) are removed where no digit follows them (an end is written to the minute, so one inside a
 * seconds figure stays): kit/format.ts `scanNoon`, which format.test.ts holds this equal to.
 */
export function scanNoon(text, scan) {
  const rest = withoutEnds(text, scan.ends)
  return scan.values.filter((v) => standsAlone(rest, v.text)).map((v) => ({ graha: v.graha, format: v.format, found: v.text }))
}

/** `text` with each of `ends` removed where no digit follows it (kit/format.ts `withoutEnds`). */
function withoutEnds(text, ends) {
  let rest = text
  for (const end of ends) {
    let out = ''
    let from = 0
    for (let i = rest.indexOf(end); i >= 0; i = rest.indexOf(end, i + 1)) {
      if (i < from || /[0-9०-९]/.test(rest[i + end.length] ?? '')) continue
      out += `${rest.slice(from, i)} `
      from = i + end.length
    }
    rest = out + rest.slice(from)
  }
  return rest
}

/** The words of the shared varies mark (planetFacts `VARIES_SR`) that make a `.vy` part a marked working value. */
export const VARIES_WORDS = 'varies with birth time'

/**
 * The scan's working dates (a date a host prints that the birth time moves, IK.md §9) that stand alone in a text once
 * the scan's ends and each date's range forms are removed; one followed by the spoken varies mark (`, varies with birth
 * time`) is marked: kit/format.ts `scanInstants`, which format.test.ts holds this equal to.
 */
export function scanInstants(text, scan) {
  const rest = withoutEnds(text, [...scan.ends, ...scan.instants.flatMap((x) => [x.range, x.rangeSaid])].sort((a, b) => b.length - a.length))
  return scan.instants.filter((x) => standsAlone(rest.split(`${x.text}, ${VARIES_WORDS}`).join(' '), x.text)).map((x) => ({ what: x.what, found: x.text }))
}

/**
 * The split of a longitude within its sign (@shared/format `splitZodiacal`, display §4.3, the operation order
 * normative): sign, degrees, minutes, seconds and the second's fraction (0 when the seconds are rounded).
 */
function splitZodiacal(ddegIn, roundSec) {
  let ddeg = ddegIn
  let dadd = 0
  if (roundSec) {
    dadd = 0.5 / 3600.0
    if ((ddeg % 30) + dadd >= 30) dadd = 0
  }
  ddeg = ddeg + dadd
  let sign = Math.trunc(ddeg / 30)
  if (sign === 12) sign = 0
  ddeg = ddeg % 30
  const deg = Math.trunc(ddeg)
  ddeg = ddeg - deg
  const min = Math.trunc(ddeg * 60)
  ddeg = ddeg - min / 60.0
  const sec = Math.trunc(ddeg * 3600)
  return { sign, deg, min, sec, frac: roundSec ? 0 : ddeg * 3600 - sec }
}

/**
 * A longitude's position forms as the noon scan holds them (kit/format.ts `positionTexts`: planetFacts `angleText` and
 * `angleSpoken` of the `inSign` and `lon` kinds, to the second and to the minute in figures, to the minute in words)
 * under the angle rule `f` (planetFacts `angleFmt`: `rounding`, `decimals`, `numerals`). e2eHelpers.test.ts holds each
 * form equal to planetFacts'.
 */
function positionForms(lon, f) {
  // @shared/format `norm360`
  let x = lon % 360
  if (x < 0) x = x + 360
  if (x >= 360 || x === 0) x = 0
  const sp = splitZodiacal(x, f.rounding === 'round-sec-keep-sign')
  const sub = f.decimals ? Math.min(10 ** f.decimals - 1, Math.trunc(sp.frac * 10 ** f.decimals)) : 0
  const pad2 = (v) => String(v).padStart(2, '0')
  const digits = (s) => (f.numerals === 'devanagari' ? s.replace(/[0-9]/g, (c) => String.fromCharCode(0x0966 + Number(c))) : s)
  const said = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`
  const sec = `${pad2(sp.sec)}${f.decimals ? `.${String(sub).padStart(f.decimals, '0')}` : ''}″`
  const out = []
  for (const [kind, deg] of [
    ['in sign', sp.deg],
    ['', sp.sign * 30 + sp.deg],
  ]) {
    const at = kind ? ` ${kind}` : ''
    out.push([`D°MM′${at}`, digits(`${deg}°${pad2(sp.min)}′`)], [`D°MM′SS″${at}`, digits(`${deg}°${pad2(sp.min)}′${sec}`)], [kind ? `words ${kind}` : 'words', digits(`${said(deg, 'degree')} ${said(sp.min, 'minute')}`)])
  }
  return out
}

/**
 * The texts a value of the page's instant prints in (SCOPE C166): each point's (`points`, `{ what, lon }`) position
 * forms (`positionForms`) under the angle rule `f`, each text with the points and forms it is, in their order.
 */
export function instantTexts(points, f) {
  const out = new Map()
  for (const p of points) for (const [form, text] of positionForms(p.lon, f)) out.set(text, [...(out.get(text) ?? []), `${p.what} ${form}`])
  return out
}

/**
 * In the page: the values of the page's instant (SCOPE C166) where the active chart tab follows now (the time bar
 * draws no `.inst-instant` chip, IK.md §10: the instrument and its host view, the Transit companion among them, show
 * the page clock's minute): each graha's position from the engine (the bridge's `computeChart`, at a UTC clock
 * reading of the minute's start, as the Transit view's `transitInput` asks, at the active chart's place, under the
 * stored calculation settings) at each whole minute from the one before `from` (a host's chart for a new minute is
 * computed after the minute turns, so the last minute's may still show) to the one of `to` (page-clock ms). A lagna of
 * the instant is left out: it hangs on the host's place, which the page does not say. `{ set: true }` where the tab's
 * instant is set (a chip shows it: no value of it is read); `{ points, minutes }` else, or `{ error }` where the
 * engine refused.
 */
async function nowPoints([from, to]) {
  if (document.querySelector('.inst-instant')) return { set: true }
  const api = window.jyotish
  const s = await api.getSettings()
  if (!s.ok) return { error: s.error.message }
  const place = window.__verify?.activeChart?.()?.place ?? { lat: 0, lon: 0 }
  const points = []
  const minutes = []
  for (let m = Math.floor(from / 60000) - 1; m <= Math.floor(to / 60000); m++) {
    const d = new Date(m * 60000)
    const r = await api.computeChart({
      input: {
        name: 'Instant',
        dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: 0 },
        place: { name: 'Instant', lat: place.lat, lon: place.lon, elevation: 0, tz: 'UTC' },
        timeMode: 'fixedOffset',
        fixedOffsetMinutes: 0,
        offsetChoice: null,
      },
      settings: s.value.calc,
      opts: { sensitivity: false },
    })
    if (!r.ok) return { error: r.error.message }
    const at = d.toISOString().slice(11, 16)
    minutes.push(at)
    for (const [g, b] of Object.entries(r.value.bodies)) points.push({ what: `${g} at ${at} UTC`, lon: b.lon })
  }
  return { points, minutes }
}

/**
 * The texts of the elements `sels` find, for the noon scan (runs in the page): each element's text with the `title` and
 * `aria-label` of it and of every element inside it, after the parts marked as working values are left out (a `.vy`
 * part that holds `words`: the value carries the shared varies mark, which R-K allows). With each, its parts (an element
 * and its own text: its text nodes, title and label) and where it stands, so a finding can be named.
 */
export function noonTexts([sels, words]) {
  const own = (e) => {
    let t = ''
    for (const c of e.childNodes) if (c.nodeType === 3) t += c.textContent ?? ''
    return `${t} ${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`.trim()
  }
  const name = (e) => `${e.tagName.toLowerCase()}${[...e.classList].map((c) => `.${c}`).join('')}${e.getAttribute('data-hit') !== null ? `[data-hit="${e.getAttribute('data-hit')}"]` : ''}`
  const out = []
  for (const sel of sels)
    for (const [i, e] of [...document.querySelectorAll(sel)].entries()) {
      const c = e.cloneNode(true)
      for (const v of [...c.querySelectorAll('.vy')]) if ((v.textContent ?? '').includes(words)) v.remove()
      const parts = []
      const walk = (n, path) => {
        const p = path ? `${path} > ${name(n)}` : name(n)
        const t = own(n)
        if (t) parts.push({ path: p, text: t })
        for (const k of n.children) walk(k, p)
      }
      walk(c, '')
      out.push({ where: `${sel} [${i}]`, text: `${c.textContent ?? ''} ${parts.map((x) => x.text).join(' ')}`, parts })
    }
  return out
}

/** In the page: how many shown elements (with a rendered box) each selector of `sels` finds, in order. */
export function scopesShown(sels) {
  return sels.map((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length > 0).length)
}

/** The inspector the shell shows beside a chart (IK.md §16 T-STATE: its rows are scanned under an unknown time). */
export const INSPECTOR = 'aside.inspector'

/**
 * In the page: the focus the shown inspector holds (components/Inspector.tsx): its kind as its head writes it (`Graha`,
 * `Bhāva`, …) where it holds one (its Clear button drawn), else null; and the rows of its body that hold words (each a
 * `dt`, `tr` or `li`). Null where no inspector is shown.
 */
export function inspectorFocus(sel) {
  const ins = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length > 0)
  if (!ins) return null
  const kind = ins.querySelector('.ins-clear') ? (ins.querySelector('.ins-h .v')?.textContent ?? '').trim() || null : null
  const rows = [...ins.querySelectorAll('.ins-body dt, .ins-body tr, .ins-body li')].filter((e) => (e.textContent ?? '').trim()).length
  return { kind, rows }
}

/**
 * T-STATE (R-K): with the time unknown, no single noon value the instrument's registered `noon` scan holds (a graha's
 * position forms that change over the day and its motion where the day changes it, SCOPE C15; each graha's distance
 * from the Sun, the Sun's own left out, and each war's separation under both its grahas, in the D°MM′SS″ form and in
 * words, kit/format.ts `FIGURE_FORMS`, IK.md §9; a single position of the Lagna or a lagna computed from the time;
 * kit/format.ts `noonScan`, read from the registry, so this scan takes every form the kit registers) in the `scopes`
 * (selectors: the instrument, its companion, the inspector; the card's spoken list is in the card; each element's text, titles and labels,
 * `noonTexts`) or in Copy as text; the checks name the scopes scanned, as given. A value that carries the shared varies
 * mark (a `.vy` part holding its words) is not stated as known and is left out. The ends removed first are the scan's.
 * Under Devanagari numerals the scan must hold values in them (a scan built in Latin digits would find nothing the page
 * writes). The scan's dates the birth time moves (`instants`, a period's start; IK.md §9) are held likewise by a check
 * of their own wherever it registers any (`scanInstants`); where the step says its host prints such dates
 * (`o.instants: true`), a scan that registers none fails (S18's river: its period starts went unregistered, and so
 * unscanned). Each finding names the element that writes it; `o.where` names the pass in the checks (`under
 * Devanagari numerals`). Each scope must find a shown element, or the check names it (review 2: a scope that found
 * nothing was named as scanned and clean). With `o.focus` (an async function that gives the inspector a focus: a graha
 * or a cell selected), it runs first, and the inspector must then show a focus with rows (INSTRUMENTS.md T-STATE: the
 * inspector's rows are scanned; review 2: the steps scanned its empty panel); the inspector is then among the scopes.
 * Copy as text is scanned only where the press wrote a text (a failed copy is the copy check's failure). A noon value
 * found whose text is also a value of the page's instant (SCOPE C166: the Transit companion's Jupiter `Le 2°44′` at
 * 2026-12-18 20:22 IST against the noon Lagna `Sc 2°44′`) is set aside, each in a note naming what it also is: the
 * texts of each graha's position at the instant, from the engine, in the display's angle rule (`nowPoints`,
 * `instantTexts`), read only where the scan found any; where the tab's instant is set, or the engine refused, none is
 * set aside, and a note says so.
 */
export async function noNoonValues(ctx, id, scopes, o = {}) {
  const focus = typeof o.focus === 'function' ? o.focus : null
  if (focus) await focus()
  await settled(ctx, id)
  const scan = (await registry(ctx, id)).noon
  const at = o.where ? ` ${o.where}` : ''
  ctx.check(!!scan && scan.values.length > 0, `${id}: registers its noon scan under an unknown time${at} (${scan ? scan.values.length : 'none'} values)`)
  if (!scan) return
  const all = focus && !scopes.includes(INSPECTOR) ? [...scopes, INSPECTOR] : scopes
  if (focus) {
    const f = await ctx.page.evaluate(inspectorFocus, INSPECTOR)
    ctx.check(!!f && f.kind !== null && f.rows > 0, `${id}: the inspector shows a focus with its rows for the noon scan${at} (${!f ? 'no inspector shown' : f.kind === null ? 'no focus: its empty panel' : `${f.kind}, ${f.rows} rows`})`)
  }
  const shown = await ctx.page.evaluate(scopesShown, all)
  const empty = all.filter((_, k) => shown[k] === 0)
  ctx.check(empty.length === 0, `${id}: each scope of the noon scan finds a shown element${at} (${all.map((x, k) => `“${x}” ${shown[k]}`).join(', ')})`)
  const format = (await storedSettings(ctx))?.display.format
  if (format?.numerals === 'devanagari') {
    const deva = scan.values.filter((v) => /[०-९]/.test(v.text)).length
    ctx.check(deva > 0, `${id}: the registered noon scan holds the Devanagari numerals the page writes (${deva} of ${scan.values.length} values)`)
  }
  const from = await ctx.page.evaluate(() => Date.now())
  const texts = await ctx.page.evaluate(noonTexts, [all, VARIES_WORDS])
  const copied = await pressCopy(ctx, id)
  const to = await ctx.page.evaluate(() => Date.now())
  ctx.check(copied.state === 'copied', `${id}: Copy as text reached copied for the noon scan${at} (${copied.state})`)
  ctx.check(copied.rest, `${id}: Copy as text back at rest within ${COPY_REST_MS / 1000} s of its press for the noon scan${at}`)
  const hits = []
  const dates = []
  const wrote = typeof copied.text === 'string' ? [{ where: 'Copy as text', text: copied.text, parts: [] }] : []
  for (const t of [...texts, ...wrote]) {
    for (const f of scanNoon(t.text, scan)) {
      const part = t.parts.findLast((x) => scanNoon(x.text, scan).some((g) => g.found === f.found))
      hits.push({ text: f.found, said: `${f.graha} ${f.format} ${f.found} in ${t.where}${part ? ` ${part.path}` : ''}` })
    }
    for (const f of scanInstants(t.text, scan)) {
      const part = t.parts.findLast((x) => scanInstants(x.text, scan).some((g) => g.found === f.found))
      dates.push(`${f.what} ${f.found} in ${t.where}${part ? ` ${part.path}` : ''}`)
    }
  }
  // a text that is also a value of the page's instant is set aside (SCOPE C166), read only where the scan found any
  let found = hits.map((h) => h.said)
  if (hits.length) {
    const now = await ctx.page.evaluate(nowPoints, [from, to])
    if (now.points) {
      const rule = { rounding: format?.angleRounding, decimals: format?.angleRounding === 'truncate' ? (format?.secondsDecimals ?? 0) : 0, numerals: format?.numerals ?? 'latin' }
      const also = instantTexts(now.points, rule)
      for (const h of hits.filter((x) => also.has(x.text))) console.log(`  note ${id}: ${h.said} is also ${also.get(h.text).join(', ')} at the page's instant (minutes ${now.minutes.join(', ')} UTC), so it is set aside${at} (SCOPE C166)`)
      found = hits.filter((x) => !also.has(x.text)).map((x) => x.said)
    } else console.log(`  note ${id}: no value of the page's instant is set aside${at}: ${now.set ? 'the tab’s instant is set (not now)' : `the engine refused (${now.error})`}`)
  }
  // what was scanned, as given: a scope the step left out is not claimed (review 1: the river's companion was named
  // in the check though it was never scanned)
  const scanned = `${all.map((x) => `“${x}”`).join(', ')} and ${wrote.length ? 'Copy as text' : 'no Copy as text (the press wrote none)'}`
  ctx.check(found.length === 0, `${id}: no single noon value of a moving graha or a lagna in ${scanned}${at}${found.length ? ` (${found.slice(0, 8).join('; ')})` : ''}`)
  // the dates the birth time moves: where the step says its host prints them, the scan must register them
  if (o.instants === true)
    ctx.check(scan.instants.length > 0, `${id}: the noon scan registers the dates the birth time moves, which its host prints${at} (${scan.instants.length} registered)`)
  if (scan.instants.length > 0)
    ctx.check(
      dates.length === 0,
      `${id}: none of the ${scan.instants.length} dates the birth time moves stands as known (each its range, or marked varies) in ${scanned}${at}${dates.length ? ` (${dates.slice(0, 8).join('; ')})` : ''}`,
    )
}

/**
 * `noNoonValues` again under Devanagari numerals (`ctx.setNumerals`, through Settings), the numerals put back after it
 * even when it throws; nothing to do where the display already writes them (the first pass was in them). The stored
 * numerals are checked to be Devanagari before the pass (review 2: a switch that failed ran a second Latin pass under
 * the Devanagari name), so the pass's own check that the scan holds Devanagari values always runs; and checked put back
 * after it. `o` is the first pass's (`instants`, `focus`: the inspector given its focus again, as the switch may leave
 * none).
 */
async function noNoonValuesDevanagari(ctx, id, scopes, o = {}) {
  const was = (await storedSettings(ctx))?.display.format?.numerals ?? 'latin'
  if (was === 'devanagari') return
  await ctx.setNumerals('devanagari')
  try {
    const now = (await storedSettings(ctx))?.display.format?.numerals ?? null
    if (ctx.check(now === 'devanagari', `${id}: the display writes Devanagari numerals for the second noon pass (the stored numerals ${now})`)) await noNoonValues(ctx, id, scopes, { ...o, where: 'under Devanagari numerals' })
  } finally {
    await ctx.setNumerals(was)
    const back = (await storedSettings(ctx))?.display.format?.numerals ?? null
    ctx.check(back === was, `${id}: the numerals put back to ${was} after the Devanagari noon pass (${back})`)
  }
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

/**
 * The states every declared view, segment and mode is covered under (INSTRUMENTS §1.14 T-STATE, I7; INSTRUMENTS-PORT
 * §4.12): a second chart, Devanagari labels, an unknown birth time, a polar place and reduced motion.
 */
export const COVERED_STATES = ['second chart', 'labels=hi', 'unknown time', 'polar place', 'reduced motion']

/**
 * The second chart T-STATE covers (IC.md §16, ruling I7: test/fixtures/instrument-states.json `secondChart`, held equal
 * to the engine by test/integration/instrument-states.test.ts): its name, the engine's instant (`jdUt`) and its place.
 */
export function secondChart() {
  const s = JSON.parse(readFileSync(new URL('../../fixtures/instrument-states.json', import.meta.url), 'utf8')).secondChart
  return { name: s.input.name, jdUt: s.engine.jdUt, lat: s.input.place.lat, lon: s.input.place.lon }
}

/** In the page: the Devanagari letter runs the card body of `id` draws (its `<title>`s left out; a digit is no letter), or null with no body. */
export function devanagariRuns(id) {
  const body = document.querySelector(`[data-inst="${id}"] .inst-b`)
  if (!body) return null
  let n = 0
  const walk = (e) => {
    for (const c of e.childNodes) {
      if (c.nodeType === 3) n += ((c.nodeValue ?? '').match(/[ऀ-॥॰-ॿ]+/g) ?? []).length
      else if (c.nodeType === 1 && c.localName !== 'title') walk(c)
    }
  }
  walk(body)
  return n
}

/**
 * Whether a covered state holds on the page (IK.md §16), read after its setter and the mode's entry: `{ ok, read }`,
 * `read` naming what was read; null for a state the kit does not know (a package's own). The second chart: the active
 * tab's chart, as `window.__verify.activeChart()` reads it, at the second chart's instant and place (`secondChart`:
 * its `jdUt` exactly, the engine's own, and its latitude and longitude); `labels=hi`: the stored labels Devanagari and
 * the card's body drawing a Devanagari letter; the unknown time and the polar place: the active tab's chart's
 * unknown-time record, and the engine's `SUNRISE_POLAR` warning; reduced motion: the page matching
 * `(prefers-reduced-motion: reduce)`.
 */
export async function stateHolds(ctx, id, state) {
  if (state === 'labels=hi') {
    const script = (await storedSettings(ctx))?.display?.labels?.script ?? null
    const runs = await ctx.page.evaluate(devanagariRuns, id)
    return { ok: script === 'hi' && runs > 0, read: `the stored labels ${script ?? 'unreadable'}, ${runs === null ? 'no card body' : `${runs} Devanagari runs drawn in the card's body`}` }
  }
  if (state === 'second chart' || state === 'unknown time' || state === 'polar place') {
    const facts = await ctx.page.evaluate(() => window.__verify?.activeChart?.() ?? null)
    if (facts === null) return { ok: false, read: 'no active chart read (window.__verify.activeChart)' }
    if (state === 'second chart') {
      const want = secondChart()
      if (typeof facts.jdUt !== 'number' || typeof facts.place?.lat !== 'number' || typeof facts.place?.lon !== 'number')
        return { ok: false, read: `the active tab's chart read with no instant or place (window.__verify.activeChart gives jdUt ${facts.jdUt}, place ${JSON.stringify(facts.place ?? null)}); the second chart, ${want.name}, is at JD ${want.jdUt} UT` }
      const ok = facts.jdUt === want.jdUt && facts.place.lat === want.lat && facts.place.lon === want.lon
      return { ok, read: `the active tab's chart at JD ${facts.jdUt} UT, ${facts.place.lat}, ${facts.place.lon}; the second chart, ${want.name}, at JD ${want.jdUt} UT, ${want.lat}, ${want.lon}` }
    }
    const ok = state === 'unknown time' ? facts.unknownTime : facts.polar
    return { ok, read: `the active tab's chart: unknown time ${facts.unknownTime ? 'yes' : 'no'}, polar ${facts.polar ? 'yes' : 'no'}` }
  }
  if (state === 'reduced motion') {
    const on = await ctx.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
    return { ok: on, read: `(prefers-reduced-motion: reduce) ${on ? 'matches' : 'does not match'}` }
  }
  return null
}

/**
 * State coverage (INSTRUMENTS §1.14 T-STATE; INSTRUMENTS-PORT §4.12): every view, segment and mode a package declares
 * (`o.modes`: its name → an async function that enters it), under each of the five `COVERED_STATES` (`o.states`: its
 * name → an async setter that returns its restore; all five are required, and a package may add more), is audited
 * (`auditInstrument` with `o.audit`: the six widths at 2x and 1x, the reduced heights with the T-A11Y walk), held to
 * T-EQ (`o.eq(mode, state)`, the step's own comparison of the instrument with its companion, required, which must
 * record at least one check each time), to T-A11Y's Copy as text = the spoken list, reached in the accessibility tree
 * (`copyEqualsSpoken`), measured (`perf` with `o.perf`) and, under the unknown time, scanned for noon values
 * (`noNoonValues` over `o.noonScopes`, the companion, `o.companion`, a selector, required, and the inspector at a
 * focus, `o.focus`, an async function that gives the inspector a focus, required; each scope must find a shown
 * element) in the display's numerals and again under Devanagari numerals (IK.md §9: the registered scan is held to the
 * numerals the page writes); where the step says its host prints dates the birth time moves (`o.instants: true`), the
 * scan must register them. Before the audit, each state is checked to hold: by the package's own reading where it
 * gives one (`o.holds`: a state's name → an async function giving `{ ok, read }`, for a view that reads a state of its
 * own, such as the Orrery's place, and required for a state of the package's own outside `COVERED_STATES`), else by the
 * kit's (`stateHolds`). Each mode × state records a check worded by what ran (review 2: `held to T-EQ` was said where
 * no T-EQ ran), which fails where T-EQ was not given or recorded nothing, where the unknown time's scan had no
 * companion or no inspector focus, or where any check failed; the state is restored even when a helper throws.
 */
export async function stateCoverage(ctx, id, o) {
  const modes = Object.entries(o.modes ?? {})
  const states = Object.entries(o.states ?? {})
  const missing = COVERED_STATES.filter((s) => typeof o.states?.[s] !== 'function')
  const scopes = Array.isArray(o.noonScopes) ? o.noonScopes : []
  const companion = typeof o.companion === 'string' && o.companion.trim() ? o.companion : null
  const eq = typeof o.eq === 'function' ? o.eq : null
  const focus = typeof o.focus === 'function' ? o.focus : null
  const noonScopes = companion === null || scopes.includes(companion) ? scopes : [...scopes, companion]
  ctx.check(
    modes.length > 0 && missing.length === 0 && scopes.length > 0 && companion !== null && eq !== null && focus !== null,
    `${id}: state coverage of ${modes.length} declared views, segments and modes under ${COVERED_STATES.join(', ')}${modes.length ? '' : ' (none declared)'}${missing.length ? ` (no setter for ${missing.join(', ')})` : ''}${scopes.length ? '' : ' (no scopes for the noon scan)'}${companion === null ? ' (no companion named)' : ''}${eq === null ? ' (no T-EQ given)' : ''}${focus === null ? ' (no inspector focus given)' : ''}`,
  )
  // the checks recorded so far, passed and failed (the harness's log keeps both)
  const recorded = () => (ctx.log.checks?.length ?? 0) + ctx.log.failures.length
  for (const [mode, enter] of modes)
    for (const [state, set] of states) {
      if (typeof set !== 'function') continue
      const before = ctx.log.failures.length
      const restore = await set()
      let measured = null
      // the checks the step's T-EQ recorded (null: none given)
      let eqChecks = null
      try {
        await enter()
        const own = typeof o.holds?.[state] === 'function' ? o.holds[state] : null
        const holds = own ? ((await own()) ?? { ok: false, read: 'nothing read' }) : await stateHolds(ctx, id, state)
        ctx.check(holds?.ok === true, `${id}: ${mode} · ${state}: the state holds (${holds ? `${holds.read}${own ? '; the view’s own reading' : ''}` : 'not read: a state of the package’s own is read by its o.holds, and none is given'})`)
        await auditInstrument(ctx, id, o.audit)
        if (eq) {
          const n0 = recorded()
          await eq(mode, state)
          eqChecks = recorded() - n0
          if (eqChecks === 0) ctx.check(false, `${id}: ${mode} · ${state}: the step's T-EQ ran and recorded no check`)
        }
        await copyEqualsSpoken(ctx, id)
        measured = await perf(ctx, id, o.perf)
        if (state === 'unknown time') {
          await noNoonValues(ctx, id, noonScopes, { instants: o.instants === true, focus })
          await noNoonValuesDevanagari(ctx, id, noonScopes, { instants: o.instants === true, focus })
        }
      } finally {
        if (typeof restore === 'function') await restore()
      }
      const failed = ctx.log.failures.length - before
      const fp = measured ? PERF_WIDTHS.map((w) => `${measured[w].firstPaintMs === null ? 'none' : `${measured[w].firstPaintMs.toFixed(1)} ms`} at ${w}`).join(', ') : 'not measured'
      const eqWords = eqChecks === null ? 'no T-EQ (none given)' : `held to T-EQ (${eqChecks} checks)`
      const unknown = state === 'unknown time'
      const noonWords = !unknown ? '' : `, scanned for noon values in both numeral systems (${companion === null ? 'no companion named' : 'the companion'}, ${focus === null ? 'no inspector focus given' : 'the inspector at a focus'})`
      ctx.check(
        failed === 0 && typeof restore === 'function' && measured !== null && eqChecks !== null && (!unknown || (companion !== null && focus !== null)),
        `${id}: ${mode} · ${state}: audited, ${eqWords}, held to Copy as text = the spoken list, measured (first paint ${fp})${noonWords}, ${failed} failures${typeof restore === 'function' ? '' : ' (the setter returned no restore)'}`,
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

/** The keys a T-PERF scrub presses in turn: `opts.scrubKeys`, else `opts.scrubKey` alone, else none. */
export function scrubKeys(opts) {
  return opts.scrubKeys?.length ? [...opts.scrubKeys] : opts.scrubKey ? [opts.scrubKey] : []
}

/**
 * The scrub keys as a check names them: each run of one key once, with its count where it repeats (`ArrowDown ×35,
 * ArrowUp ×35`; detail-QA round 2, r2-34: the Yoga list's 70 keys were each named, 820 characters before the figure).
 */
export function keysSaid(keys) {
  const runs = []
  for (const k of keys) {
    const last = runs.at(-1)
    if (last?.key === k) last.n += 1
    else runs.push({ key: k, n: 1 })
  }
  return runs.map((r) => (r.n > 1 ? `${r.key} ×${r.n}` : r.key)).join(', ')
}

/** INSTRUMENTS §1.11's budgets that T-PERF holds (R-F): first paint, a scrub or MORPH frame (script and layout), the drawing's nodes. */
export const PERF_BUDGET = { firstPaintMs: 50, frameMs: 8, nodes: 2500 }

/**
 * T-PERF at 1440 and 1280 (INSTRUMENTS §1.11, R-F), by width: first paint, the p95 of 20 cold mounts
 * (`opts.cold({ w, h })` each: a new window at that size, or `coldMount`, which returns the page the instrument is now
 * in; every later read is from that page, and a cold mount that returns nothing keeps the page it had). Each must be a
 * mount: a first paint newer than the one before it (`firstPaintSeq`) that the drawing registers as a mount's
 * (`firstPaintFrom`); a drawing an `<Activity>` showed again, one that does not say, or no new first paint is named in a
 * failed check and left out of the figure (review 2: a re-show timed 7.5 ms as a cold mount). Scrub, the p95 frame time over
 * 120 presses with the drawing focused (`opts.focus(page)`), of `opts.scrubKeys` in turn (`scrubKeys(opts)`: e.g. a
 * step out and a step back, so the scrub stays within the drawing's range) or of `opts.scrubKey`; MORPH (`opts.morph(page)`), the p95
 * over every frame of the transition; each the median of 3 runs; and the drawing's node count. Each is checked against
 * `PERF_BUDGET`, with the 1-minute load average and the Electron process count beside. A run that recorded no frame
 * fails its check and is left out (never read as 0 ms). `opts.nodes` is the instrument's own node budget where its spec
 * sets one lower than §1.11's (the Bhāveśa web's 300); a budget over §1.11's fails a check. Returns the figures by
 * width, or null with no `opts.cold`.
 */
export async function perf(ctx, id, opts = {}) {
  if (typeof opts.cold !== 'function') {
    ctx.check(false, `${id}: T-PERF: the step gives no cold mount (INSTRUMENTS-PORT §4.12)`)
    return null
  }
  // the instrument's own node budget where its spec sets one, never over INSTRUMENTS §1.11's
  if (opts.nodes !== undefined) ctx.check(Number.isInteger(opts.nodes) && opts.nodes > 0 && opts.nodes <= PERF_BUDGET.nodes, `${id}: its own node budget ${opts.nodes} is a count within INSTRUMENTS §1.11's ${PERF_BUDGET.nodes}`)
  const nodes = Math.min(opts.nodes ?? PERF_BUDGET.nodes, PERF_BUDGET.nodes)
  let page = ctx.page
  const out = {}
  // read after each run's cold mounts, as a step's getter may answer for the state they left
  let keys = []
  for (const w of PERF_WIDTHS) {
    await ctx.setWindow(w, 900)
    const firsts = []
    const scrubs = []
    const morphs = []
    const notMounts = []
    for (let run = 0; run < 3; run++) {
      const fp = []
      for (let i = 0; i < 20; i++) {
        const before = await page.evaluate((k) => window.__verify?.instruments?.[k]?.firstPaintSeq ?? 0, id)
        const next = (await opts.cold({ w, h: 900 })) ?? page
        // a new window counts its first paints afresh
        const since = next === page ? before : 0
        page = next
        const at = `run ${run + 1}, mount ${i + 1}`
        const fresh = await page.waitForFunction(([k, n]) => (window.__verify?.instruments?.[k]?.firstPaintSeq ?? 0) > n, [id, since], { timeout: 10000 }).then(
          () => true,
          () => false,
        )
        if (!fresh) {
          notMounts.push(`${at}: no new first paint after the cold mount`)
          continue
        }
        const e = await registry({ page }, id)
        if (e.firstPaintFrom !== 'mount') notMounts.push(`${at}: ${e.firstPaintFrom === 'show' ? 'the drawing shown again by an <Activity>, no new mount' : 'a first paint the drawing does not say is a mount'} (${e.firstPaintMs.toFixed(1)} ms)`)
        else fp.push(e.firstPaintMs)
      }
      if (fp.length) firsts.push(p95(fp))
      keys = scrubKeys(opts)
      if (keys.length) {
        await opts.focus(page)
        const sample = await framesOf(ctx, page, id, async () => {
          for (let i = 0; i < 120; i++) await page.keyboard.press(keys[i % keys.length])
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
    const r = { firstPaintMs: firsts.length ? median(firsts) : null, scrubMs: scrubs.length ? median(scrubs) : null, morphMs: morphs.length ? median(morphs) : null, nodes: e.nodes, ...m }
    const beside = `load ${m.load1.toFixed(2)}, ${m.procs} processes`
    ctx.check(notMounts.length === 0, `${id}: each of the 60 cold mounts at ${w} is a new mount, its first paint timed from its first render${notMounts.length ? ` (${notMounts.length} not: ${notMounts.slice(0, 3).join('; ')})` : ''}`)
    ctx.check(
      r.firstPaintMs !== null && r.firstPaintMs <= PERF_BUDGET.firstPaintMs,
      `${id}: first paint at ${w}, the p95 of 20 cold mounts (the median of 3 runs) ${r.firstPaintMs === null ? 'not measured (no cold mount was a mount)' : `${r.firstPaintMs.toFixed(1)} ms`} (≤ ${PERF_BUDGET.firstPaintMs}; ${beside})`,
    )
    if (r.scrubMs !== null) ctx.check(r.scrubMs <= PERF_BUDGET.frameMs, `${id}: a scrub frame at ${w}, the p95 of 120 presses of ${keysSaid(keys)} (the median of 3 runs) ${r.scrubMs.toFixed(2)} ms (≤ ${PERF_BUDGET.frameMs}; ${beside})`)
    if (r.morphMs !== null) ctx.check(r.morphMs <= PERF_BUDGET.frameMs, `${id}: a MORPH frame at ${w}, the p95 of its frames (the median of 3 runs) ${r.morphMs.toFixed(2)} ms (≤ ${PERF_BUDGET.frameMs}; ${beside})`)
    ctx.check(e.nodes > 0 && e.nodes <= nodes, `${id}: the drawing at ${w} has ${e.nodes} nodes (≤ ${nodes}${nodes < PERF_BUDGET.nodes ? ', its own budget' : ''})`)
    out[w] = r
  }
  await ctx.setWindow(1440, 900)
  return out
}

/**
 * A cold mount of the instrument's drawing for T-PERF (`perf`'s `opts.cold`; IK.md §16): the card's Collapse pressed,
 * which unmounts its body (its registry entry goes), the cache emptied of what no mounted series reads
 * (`window.__verify.cache.clear`), then Expand, which mounts the body afresh: a new mount laid out from its first
 * render, never an `<Activity>` showing the old one again. The pointer is parked and the focus let go after, so neither
 * stands on the card. Returns the page.
 */
export async function coldMount(ctx, id) {
  const page = ctx.page
  const toggle = page.locator(`[data-inst="${id}"]:visible .inst-h button.inst-col`)
  await toggle.click()
  await page.waitForFunction((k) => !window.__verify?.instruments?.[k], id)
  await page.evaluate(() => window.__verify?.cache?.clear())
  await toggle.click()
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  return page
}

/** T-PERF's view switch: the sizes, the p95 bound (INSTRUMENTS §1.11), and the runs at each. */
export const SWITCH_SIZES = [
  [1440, 900],
  [1280, 900],
]
export const SWITCH_P95_MS = 150
export const SWITCH_RUNS = 20

/**
 * How far a text's anchor, a mark's box, a stroke's line or a stretch of it may lie from where it lay and still read as
 * there, or two stretches as one (px).
 */
export const STAND_TOL_PX = 0.01
/** The widest clearance a stroke keeps from a text's box (IN-sandhi's probe: the 1.5 px knock-out and 1 more), px. */
export const KNOCKOUT_PX = 2.5
/** The longest piece of a stroke an instrument leaves undrawn between knock-outs (IN-sandhi's `STEM_MIN`), px. */
export const PIECE_MIN_PX = 4
/**
 * The clearance a stroke keeps, ink to ink, from a leader that lands with a series, and from a circle or a chip that
 * does (SCOPE C109; IN-strands §4: 2 px from a leader, 1 px from a circle and from a chip's border), px; the broken
 * stroke's own half width is added to it.
 */
export const LEADER_CLEAR_PX = 2
export const MARK_CLEAR_PX = 1
/**
 * How long before the first reading of a landing a minute's turn still counts as turned between the two readings,
 * and how long past that turn a switch made again waits to begin (ms): the app's now moves at each minute (state.tsx
 * `NowProvider`, display §8.2), its tick 20 ms after it, the render after that, later on a busy page.
 */
export const MINUTE_SLACK_MS = 2000
/** How many times, at most, a view switch is made again because the minute turned as its series landed. */
export const MINUTE_RERUNS = 2

/**
 * Where the line of a straight stroke `s` (the points `[ux·t − uy·c, uy·t + ux·c]`) passes through `box` (`[x0, y0,
 * x1, y1]`) grown by `grow` on every side: the range of `t` it is inside, or null where it misses.
 */
export function lineThroughBox(s, box, grow = 0) {
  const [x0, y0, x1, y1] = [box[0] - grow, box[1] - grow, box[2] + grow, box[3] + grow]
  let lo = -Infinity
  let hi = Infinity
  // x = ux·t − uy·c, y = uy·t + ux·c
  for (const [d, o, a, b] of [
    [s.ux, -s.uy * s.c, x0, x1],
    [s.uy, s.ux * s.c, y0, y1],
  ]) {
    if (d === 0) {
      if (o < a || o > b) return null
    } else {
      const [p, q] = [(a - o) / d, (b - o) / d]
      lo = Math.max(lo, Math.min(p, q))
      hi = Math.min(hi, Math.max(p, q))
    }
  }
  return lo <= hi ? [lo, hi] : null
}

/**
 * The stretches of a line that pieces ink (`[lo, hi]` each, along the line), merged where they meet or overlap within
 * `STAND_TOL_PX`, in order.
 */
export function inked(spans) {
  const out = []
  for (const [lo, hi] of [...spans].sort((p, q) => p[0] - q[0])) {
    const last = out.at(-1)
    if (last && lo <= last[1] + STAND_TOL_PX) last[1] = Math.max(last[1], hi)
    else out.push([lo, hi])
  }
  return out
}

/** The parts of the stretches `a` that the stretches `b` leave uninked (both merged, `inked`), each longer than `STAND_TOL_PX`. */
export function inkedOnlyIn(a, b) {
  const out = []
  for (const [lo, hi] of a) {
    let at = lo
    for (const [p, q] of b) {
      if (q <= at || p >= hi) continue
      if (p > at) out.push([at, p])
      at = Math.max(at, q)
    }
    if (at < hi) out.push([at, hi])
  }
  return out.filter(([p, q]) => q - p > STAND_TOL_PX)
}

/**
 * How far two strokes' unit vectors may differ, component by component, and the strokes still read as on one line
 * (their offsets within `STAND_TOL_PX`).
 */
export const LINE_DIR_TOL = 1e-4

/** A signature's words and its numbers apart: `text 759.6852 12.6355 middle` is `text # # middle` with its two numbers. */
function sigParts(sig) {
  const nums = []
  const shape = sig
    .split(/([\s,]+)/)
    .map((w) => {
      if (!/^-?\d+(\.\d+)?$/.test(w)) return w
      nums.push(Number(w))
      return '#'
    })
    .join('')
  return { shape, nums }
}

/** The multiset of `xs`: each value and how many times it occurs. */
function counted(xs) {
  const m = new Map()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return m
}

/**
 * Pairs each signature of `before` with one of `after` (a multiset, first fit in order) of the same words whose every
 * number lies within `STAND_TOL_PX` of its own, so a mark that drifts less than that stands wherever a rounding edge
 * falls (a 6e-4 px drift across 12.635 read as moved while signatures were compared as strings rounded to 0.01 px).
 * Returns the signatures of `before` paired with none (`gone`) and those of `after` left unpaired (`left`).
 */
export function pairWithin(before, after) {
  const free = new Map()
  for (const sig of after) {
    const p = sigParts(sig)
    const group = free.get(p.shape)
    if (group) group.push({ sig, nums: p.nums })
    else free.set(p.shape, [{ sig, nums: p.nums }])
  }
  const gone = []
  for (const sig of before) {
    const p = sigParts(sig)
    const group = free.get(p.shape) ?? []
    const at = group.findIndex((a) => a.nums.every((v, i) => Math.abs(v - p.nums[i]) <= STAND_TOL_PX))
    if (at < 0) gone.push(sig)
    else group.splice(at, 1)
  }
  return { gone, left: [...free.values()].flat().map((a) => a.sig) }
}

/**
 * Every element that stood before a series landed and does not stand where it stood after, as `switchRun` reads the
 * drawing (`{ marks, strokes, texts, inks, pending, pendingTexts }`); empty when nothing moved. `marks` are a multiset of
 * signatures (a text by its anchor, a mark that is not a straight stroke by its box), paired before with after within
 * `STAND_TOL_PX` (`pairWithin`); `texts` are each text's signature and box; `inks` the circles, rects and leaders,
 * each by the boxes of its ink. A straight stroke is compared by its line, never by its ink pieces or the elements that
 * draw them (SCOPE C61, C76): the strokes of one class on one line (`id`; unit vectors within `LINE_DIR_TOL`, offsets
 * within `STAND_TOL_PX`) are read together as the stretches of the line they ink (`spans`, merged by `inked`).
 * A stretch inked before and not after is the knock-out round marks that landed where it meets their boxes and lies
 * within them save stretches shorter than `PIECE_MIN_PX` (IN-sandhi's t₀ and probe stem as BT5's tick labels land; the
 * strands' year rules and Moon staff as their labels land): the boxes of the texts that landed (a text after the
 * landing whose signature no text had before it, counted as a multiset: a label that stood throughout, though drawn
 * after too, never landed) grown by `KNOCKOUT_PX`; and, by SCOPE C109, the ink of the leaders, circles and chips that
 * landed (an ink after the landing whose signature none had before it, counted so; a chip is a rect that holds the
 * centre of a text that landed) grown by its clearance (`LEADER_CLEAR_PX`, `MARK_CLEAR_PX`) and the broken stroke's own
 * half width (the strands' instant line about a station letter's leader and circle as they land). A stretch inked after and not
 * before is no move where it lies within what stood under `[data-pending]` before the landing: within a series' area
 * (`pending`: laid out at its final size, the rule its rows carry inked in it as the series lands, such as the kāraka
 * changes' axis) to `STAND_TOL_PX`, the area a hard box that needs no knock-out's clearance; or, on the knock-out's
 * terms, within the scene's own pending words (`pendingTexts`: `strands: computing` on the Moon staff, whose leaving
 * is the named landing, the staff inked anew through the clearance it kept round them). Any other stretch lost or
 * gained has moved: an end trimmed to no text that landed, a stroke grown outside a series' area, one off its line.
 */
export function standsWhereItStood(before, after) {
  const { gone: moved, left } = pairWithin(before.marks, after.marks)
  // the texts that landed: after the landing, of a signature no text had before it (the multiset left above)
  const fresh = counted(left)
  const landed = after.texts.filter((t) => {
    const n = fresh.get(t.sig) ?? 0
    if (n > 0) fresh.set(t.sig, n - 1)
    return n > 0
  })
  // the stretch of `s`'s line from `from` to `to` meets the boxes grown by `grow` and lies within them, save gaps of
  // `gap` or more
  const within = (s, from, to, boxes, grow, gap) => {
    const spans = boxes
      .map((box) => lineThroughBox(s, box, grow))
      .filter((r) => r !== null && r[1] >= from && r[0] <= to)
      .sort((p, q) => p[0] - q[0])
    if (!spans.length) return false
    let at = from
    for (const [a, b] of spans) {
      if (a - at >= gap) return false
      at = Math.max(at, b)
    }
    return to - at < gap
  }
  const knockedOut = (s, p, q, boxes) => within(s, p, q, boxes, KNOCKOUT_PX, PIECE_MIN_PX)
  const inArea = (s, p, q, boxes) => within(s, p, q, boxes, STAND_TOL_PX, STAND_TOL_PX)
  // the leaders, circles and chips that landed (SCOPE C109): after the landing, of a signature none had before it (a
  // multiset, as the texts, paired within `STAND_TOL_PX`); a rect only where it holds the centre of a text that landed
  // (a chip round its words)
  const unheld = counted(pairWithin((before.inks ?? []).map((k) => k.sig), (after.inks ?? []).map((k) => k.sig)).left)
  const centred = (b) => landed.some((t) => b[0] <= (t.box[0] + t.box[2]) / 2 && (t.box[0] + t.box[2]) / 2 <= b[2] && b[1] <= (t.box[1] + t.box[3]) / 2 && (t.box[1] + t.box[3]) / 2 <= b[3])
  const inks = (after.inks ?? []).filter((k) => {
    const n = unheld.get(k.sig) ?? 0
    if (n > 0) unheld.set(k.sig, n - 1)
    return n > 0 && (k.kind !== 'rect' || k.boxes.some(centred))
  })
  const grownBy = (b, g) => [b[0] - g, b[1] - g, b[2] + g, b[3] + g]
  // what a stroke `s` may lose as marks land: the landed texts' boxes, and the landed marks' ink past their clearance
  // and `s`'s own half width
  const knocks = (s) => [
    ...landed.map((t) => grownBy(t.box, KNOCKOUT_PX)),
    ...inks.flatMap((k) => k.boxes.map((b) => grownBy(b, (k.kind === 'leader' ? LEADER_CLEAR_PX : MARK_CLEAR_PX) + (s.half ?? 0)))),
  ]
  // the strokes of one class on one line, as the stretches they ink: on one line where their unit vectors lie within
  // `LINE_DIR_TOL` and their offsets within `STAND_TOL_PX` (no rounding edge splits a line in two), the line the first
  // stroke read on it, before the landing first, and named by it
  const found = []
  const lineOf = (s) => {
    let r = found.find((q) => q.id === s.id && Math.abs(q.ux - s.ux) <= LINE_DIR_TOL && Math.abs(q.uy - s.uy) <= LINE_DIR_TOL && Math.abs(q.c - s.c) <= STAND_TOL_PX)
    if (!r) {
      r = s
      found.push(r)
    }
    return r
  }
  const lines = (strokes) => {
    const m = new Map()
    for (const s of strokes) {
      const r = lineOf(s)
      const g = m.get(r) ?? { s, spans: [] }
      g.spans.push(...s.spans)
      m.set(r, g)
    }
    for (const g of m.values()) g.spans = inked(g.spans)
    return m
  }
  const was = lines(before.strokes)
  const now = lines(after.strokes)
  const said = (xs) => xs.map(([p, q]) => `${p.toFixed(2)}–${q.toFixed(2)}`).join(', ')
  for (const [r, b] of was) {
    const a = now.get(r)?.spans ?? []
    const lost = inkedOnlyIn(b.spans, a).filter(([p, q]) => !within(b.s, p, q, knocks(b.s), 0, PIECE_MIN_PX))
    const gained = inkedOnlyIn(a, b.spans).filter(([p, q]) => !inArea(b.s, p, q, before.pending ?? []) && !knockedOut(b.s, p, q, before.pendingTexts ?? []))
    if (lost.length || gained.length) moved.push(`${r.id} on ${r.key}${lost.length ? `, ${said(lost)} no longer inked` : ''}${gained.length ? `, ${said(gained)} inked anew` : ''}`)
  }
  return moved
}

/**
 * One view switch, in the page (self-contained: Playwright sends its source), after the step's key press: the time
 * from the press (the `inst-switch` mark) to the paint after the instrument's entry is made (a message posted from the
 * frame, delivered after its paint; IK.md §4), or `{ error }` where no entry is made within 5 s of the press; whether that drawing is a mount's (`from`, the registry's
 * `firstPaintFrom`); the series the view asked before that paint (`asked`) and after the press at all (`askedAfter`,
 * `__verify.viewRequests`); the series read from a cache entry asked before the press (`__verify.viewHits`: no cold
 * read); the series pending at that paint, each label once, in the card on screen (a hidden chart tab keeps a card of
 * the same id) and in the companion `companion` names; in a held run (`held`, the labels held), the paint read once each
 * of them shows pending there, frame by frame after the entry, at most `landMs` (SCOPE C141: a series the view asks only
 * after another lands, the Expand switch's BT1 and BT5, is pending only at a later paint); with `release`, every hold let
 * go just after the paint (`__verify.cache.hold(null)`), or before the error where no entry is made; each pending series' landing, timed from the first view request after the press to
 * the paint after its `[data-pending]` areas go; the layout shifts from the first paint to the last landing, each with
 * its sources; and the drawing as it stood before and after (`standsWhereItStood`: texts by their anchor to 1e-4 px,
 * straight strokes by their line, the stretches each piece inks and their half width, in the drawing's coordinates,
 * other marks by their box, each text's signature with its box, each inked circle, rect and leader by the boxes of its
 * ink (SCOPE C109), and the boxes of the series' areas (`pending`) and of the scene's own pending words
 * (`pendingTexts`) apart; the pending areas and words,
 * titles, groups and the motion layer left out of the comparison); and whether the page's clock, moving, turned a
 * minute between the two readings or within `slackMs` before the first (`crossed`: the app's now moved with it, which
 * moves the marks that show now; a clock that stands still turns none), the minute it stood at by the second
 * (`minute`, `HH:MM UTC`) and that minute's boundary (`turn`, ms).
 */
export async function switchRun({ id, landMs, drawing, companion, release, held = [], slackMs = 2000 }) {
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
  // the press mounts the instrument within 5 s, or the run names why it timed nothing (a wrong key, a card withheld);
  // a held run lets its holds go first, so the switch's later runs start cold (IN-sandhi §10, IKe)
  const until = performance.now() + 5000
  while (!window.__verify?.instruments?.[id]) {
    if (performance.now() > until) {
      if (release) window.__verify?.cache?.hold(null)
      return { error: `no registry entry for ${id} 5 s after the press` }
    }
    await frame()
  }
  const shown = (e) => e.getClientRects().length > 0
  // a held run: the paint once every held series shows pending in the card on screen or the companion (SCOPE C141), at
  // most `landMs` past the entry; one that never shows is read as it stands, and the run counts it as not pending
  if (held.length) {
    const showing = () => {
      const c = [...document.querySelectorAll(`[data-inst="${id}"]`)].find(shown) ?? null
      const els = [...(c ? c.querySelectorAll('[data-pending]') : []), ...(companion ? [...document.querySelectorAll(`${companion} [data-pending]`)].filter(shown) : [])]
      return new Set(els.map((e) => e.getAttribute('data-pending')))
    }
    const by = performance.now() + landMs
    while (!held.every((l) => showing().has(l)) && performance.now() < by) await frame()
  }
  const paintAt = await painted()
  const card = [...document.querySelectorAll(`[data-inst="${id}"]`)].find(shown) ?? null
  const areas = () => [...(card ? card.querySelectorAll('[data-pending]') : []), ...(companion ? [...document.querySelectorAll(`${companion} [data-pending]`)].filter(shown) : [])]
  const pendingNow = () => [...new Set(areas().map((e) => e.getAttribute('data-pending')))]
  const asked = (until) => [...new Set((window.__verify?.viewRequests ?? []).filter((r) => r.at >= t0 && r.at <= until).map((r) => r.label))]
  const named = (e) => `${e.localName ?? e.nodeName}${(e.getAttribute?.('class') ?? '').trim() ? `.${e.getAttribute('class').trim().split(/\s+/).join('.')}` : ''}`
  // a `line`, or a `path` of M/L/H/V/Z pieces, as its points per piece in its own coordinates; null for anything else
  const piecesOf = (el) => {
    const n = (a) => Number(el.getAttribute(a)) || 0
    if (el.tagName === 'line') return [[[n('x1'), n('y1')], [n('x2'), n('y2')]]]
    if (el.tagName !== 'path') return null
    const toks = (el.getAttribute('d') ?? '').match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
    const subs = []
    let [x, y, sx, sy, cmd, cur, i] = [0, 0, 0, 0, null, null, 0]
    const num = () => Number(toks[i++])
    while (i < toks.length) {
      if (/^[A-Za-z]$/.test(toks[i])) cmd = toks[i++]
      if (cmd === 'M' || cmd === 'm') {
        ;[x, y] = cmd === 'M' ? [num(), num()] : [x + num(), y + num()]
        ;[sx, sy] = [x, y]
        cur = [[x, y]]
        subs.push(cur)
        cmd = cmd === 'M' ? 'L' : 'l'
      } else if (cmd === 'Z' || cmd === 'z') {
        ;[x, y] = [sx, sy]
        cur?.push([x, y])
        cmd = null
      } else if (cur && 'LlHhVv'.includes(cmd ?? '-')) {
        if (cmd === 'L') [x, y] = [num(), num()]
        else if (cmd === 'l') [x, y] = [x + num(), y + num()]
        else if (cmd === 'H') x = num()
        else if (cmd === 'h') x += num()
        else if (cmd === 'V') y = num()
        else y += num()
        cur.push([x, y])
      } else return null
    }
    return subs.length ? subs : null
  }
  const standing = () => {
    const out = { marks: [], strokes: [], texts: [], inks: [], pending: [], pendingTexts: [] }
    const svg = card?.querySelector(drawing)
    if (!svg) return out
    const toSvg = (el, [x, y]) => {
      const m = el.getCTM()
      return m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y]
    }
    // an element's box in the drawing's coordinates
    const boxOf = (el) => {
      const b = el.getBBox()
      const c = [toSvg(el, [b.x, b.y]), toSvg(el, [b.x + b.width, b.y + b.height])]
      return [Math.min(c[0][0], c[1][0]), Math.min(c[0][1], c[1][1]), Math.max(c[0][0], c[1][0]), Math.max(c[0][1], c[1][1])]
    }
    // a paint that inks (not none, transparent or of alpha 0)
    const paints = (p) => !!p && p !== 'none' && p !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(p)
    // the ink an element draws past its geometry, in the drawing's coordinates: half its stroke, where it is stroked
    const halfOf = (el, cs) => {
      if (!paints(cs.stroke)) return 0
      const m = el.getCTM()
      return ((parseFloat(cs.strokeWidth) || 0) / 2) * (m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1)
    }
    // the marks SCOPE C109 names, by the boxes of their ink: a circle, a rect (a chip, where it lands round a text that
    // lands) and a leader (`.inst-leader`, each straight piece apart), each drawn with ink (a hit target, transparent,
    // draws none); `subs` the element's pieces in the drawing's coordinates
    const inkOf = (el, tag, subs) => {
      const cls = (el.getAttribute('class') ?? '').split(/\s+/)
      const kind = tag === 'circle' ? 'circle' : tag === 'rect' ? 'rect' : cls.includes('inst-leader') ? 'leader' : null
      if (kind === null) return
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return
      if (!paints(cs.stroke) && !(paints(cs.fill) && parseFloat(cs.fillOpacity) !== 0)) return
      const boxes =
        kind === 'leader'
          ? subs.flatMap((sub) => sub.slice(1).map((q, k) => [Math.min(sub[k][0], q[0]), Math.min(sub[k][1], q[1]), Math.max(sub[k][0], q[0]), Math.max(sub[k][1], q[1])]))
          : typeof el.getBBox === 'function'
            ? [boxOf(el)]
            : []
      const half = halfOf(el, cs)
      // its signature: its kind, class and box (IK.md §16)
      const sig = `${kind} ${tag}.${cls.join(' ')} ${boxes.map((b) => b.map((v) => v.toFixed(4)).join(',')).join(' ')}`
      if (boxes.length) out.inks.push({ kind, sig, boxes: boxes.map((b) => [b[0] - half, b[1] - half, b[2] + half, b[3] + half]) })
    }
    // a text's anchor to 1e-4 px, as a box mark's, paired within STAND_TOL_PX (S18: the minute's tick moved a now-pinned
    // text 3e-4 px)
    const anchor = (el, n) => {
      const v = el.getAttribute(n)
      return v === null ? '-' : v.trim().split(/[\s,]+/).map((x) => Number(x).toFixed(4)).join(',')
    }
    for (const el of svg.querySelectorAll('*')) {
      const tag = el.tagName
      if (tag === 'g' || tag === 'title' || el.closest('[data-layer="motion"], defs, clipPath')) continue
      if (el.closest('[data-pending]')) {
        // a series' area, and a scene's own pending words (SCOPE C76): never compared; each box is where a stroke is
        // inked anew as the series lands (a rule its rows carry, inside its area; a stroke broken round the words)
        if (typeof el.getBBox === 'function') (tag === 'text' || tag === 'tspan' ? out.pendingTexts : out.pending).push(boxOf(el))
        continue
      }
      if (tag === 'text') {
        const sig = `text ${anchor(el, 'x')} ${anchor(el, 'y')} ${el.getAttribute('text-anchor') ?? 'start'}`
        out.marks.push(sig)
        out.texts.push({ sig, box: boxOf(el) })
        continue
      }
      // a straight stroke: every point of its pieces on the line through its first two distinct points; each piece
      // the stretch of that line it inks, and the stroke's half width (its own ink beside the line)
      const subs = (piecesOf(el) ?? []).map((sub) => sub.map((p) => toSvg(el, p)))
      inkOf(el, tag, subs)
      const pts = subs.flat()
      const far = pts.find((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > 1e-6)
      if (far) {
        let [ux, uy] = [far[0] - pts[0][0], far[1] - pts[0][1]]
        const len = Math.hypot(ux, uy)
        ;[ux, uy] = [ux / len, uy / len]
        if (ux < -1e-9 || (Math.abs(ux) <= 1e-9 && uy < 0)) [ux, uy] = [-ux, -uy]
        const c = -uy * pts[0][0] + ux * pts[0][1]
        if (pts.every((p) => Math.abs(-uy * p[0] + ux * p[1] - c) <= 0.01)) {
          const spans = subs.map((sub) => sub.map((p) => ux * p[0] + uy * p[1])).map((ts) => [Math.min(...ts), Math.max(...ts)]).filter(([lo, hi]) => hi - lo > 1e-6)
          out.strokes.push({ id: `${tag}.${el.getAttribute('class') ?? ''}`, key: `${ux.toFixed(4)} ${uy.toFixed(4)} ${c.toFixed(2)}`, ux, uy, c, spans, half: halfOf(el, getComputedStyle(el)) })
          continue
        }
      }
      if (typeof el.getBBox === 'function') {
        const b = el.getBBox()
        out.marks.push(`${tag}.${el.getAttribute('class') ?? ''} ${b.x.toFixed(4)} ${b.y.toFixed(4)} ${b.width.toFixed(4)} ${b.height.toFixed(4)}`)
      }
    }
    return out
  }
  const pending = pendingNow()
  if (release) window.__verify?.cache?.hold(null)
  const none = () => ({ marks: [], strokes: [], texts: [], inks: [], pending: [], pendingTexts: [] })
  const res = { paintMs: paintAt - t0, from: window.__verify?.instruments?.[id]?.firstPaintFrom ?? null, asked: asked(paintAt), askedAfter: [], pending, hits: [], landed: {}, firstRequestAt: null, shifts: 0, shiftSources: [], before: none(), after: none(), crossed: false, minute: null, turn: null }
  const done = () => {
    res.askedAfter = asked(performance.now())
    res.hits = [...new Set((window.__verify?.viewHits ?? []).filter((h) => h.at >= t0 && h.sentAt < t0).map((h) => h.label))]
    return res
  }
  if (!pending.length) return done()
  res.firstRequestAt = (window.__verify?.viewRequests ?? []).find((r) => r.at >= t0)?.at ?? null
  const clock0 = Date.now()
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
  const box = (r) => (r ? `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)}` : 'none')
  res.shiftSources = shifts.flatMap((s) => (s.sources ?? []).map((src) => `${src.node ? named(src.node) : 'a node gone'} ${box(src.previousRect)} → ${box(src.currentRect)}`)).slice(0, 6)
  res.after = standing()
  const clock1 = Date.now()
  // the last minute boundary the clock passed by the second reading: crossed where it lies after the slack before the
  // first, and the clock moved (a page clock that stands still, a frozen Date, ticks no minute: review 2, kakṣyā's
  // clock frozen on 12:00:00 read as crossed in every run)
  const turn = Math.floor(clock1 / 60_000) * 60_000
  res.crossed = clock1 > clock0 && turn > clock0 - slackMs
  res.turn = turn
  res.minute = `${new Date(turn).toISOString().slice(11, 16)} UTC`
  return done()
}

/**
 * The load the busy-host-B half of `viewSwitch` puts on engine host B: `n` trial charts of the saved chart `name` at
 * offsets of 1 s, 2 s, … from its recorded time (`sensitivity: false`, as validation asks of a trial chart, IC.md),
 * under the stored calculation settings; each a distinct computation, so none is coalesced away. Returns the requests
 * (`{ input, settings, opts }`) for `opts.busyHostB` to give; `viewSwitch` sends them with `prefetch: true`.
 */
export async function hostBLoad(ctx, name, n = 4) {
  return ctx.page.evaluate(
    async ([chart, count]) => {
      const api = window.jyotish
      const s = (await api.listCharts()).value.find((c) => c.name === chart)
      if (!s) throw new Error(`hostBLoad: no saved chart named ${chart}`)
      const file = (await api.loadChart(s.id)).value
      const settings = (await api.getSettings()).value.calc
      return Array.from({ length: count }, (_, i) => ({ input: file.input, settings, opts: { sensitivity: false, trialOffsetMs: (i + 1) * 1000 } }))
    },
    [name, n],
  )
}

/**
 * In the page: sends each request to engine host B (`prefetch: true`) and keeps, in `window.__instHostB`, how many were
 * sent, how many have been answered, and each refusal (its code and message); the press reads it (`hostBAtPress`).
 */
function sendHostB(reqs) {
  const s = { sent: reqs.length, answered: 0, refused: [] }
  window.__instHostB = s
  for (const r of reqs)
    window.jyotish.computeChart({ ...r, prefetch: true }).then(
      (res) => {
        s.answered += 1
        if (!res?.ok) s.refused.push(`${res?.error?.code ?? 'no result'}: ${res?.error?.message ?? ''}`)
      },
      (e) => {
        s.answered += 1
        s.refused.push(e instanceof Error ? e.message : String(e))
      },
    )
}

/** In the page, at the key press: host B's load as `sendHostB` keeps it (null when none was sent). */
function hostBAtPress(k) {
  if (window.__verify?.instruments) delete window.__verify.instruments[k]
  performance.clearMarks('inst-switch')
  performance.mark('inst-switch')
  const s = window.__instHostB
  return s ? { sent: s.sent, inFlight: s.sent - s.answered, refused: [...s.refused] } : null
}

/** The runs, at most, `viewSwitch` adds for a named exception pending in none of the 20, its series held until the paint. */
export const HELD_RUNS = 3

/**
 * Why one run of `viewSwitch` was no cold switch (SCOPE C59; empty when it was): the drawing at the timed paint shown
 * again by an `<Activity>`, or not said to be a mount's; a series read from an entry asked before the press (other than
 * one a series on screen keeps, `kept`); no view request before the timed paint, unless the step declares the
 * instrument reads no engine series (`asks: false`), where a view request after the press fails that declaration.
 */
export function warmWhy(r, kept, asks) {
  const why = []
  if (r.from === 'show') why.push('the drawing shown again by an <Activity>, no new mount')
  else if (r.from !== 'mount') why.push('a first paint the drawing does not say is a mount')
  const warm = r.hits.filter((l) => !kept.includes(l))
  if (warm.length) why.push(`${warm.join(', ')} read from an entry asked before the press`)
  if (asks === false) {
    if (r.askedAfter.length) why.push(`the step says the instrument reads no engine series, yet ${r.askedAfter.join(', ')} asked after the press`)
  } else if (!r.asked.length) why.push('no view request preceded the timed paint')
  return why
}

/**
 * T-PERF's cold view switch (§6, R-R; SCOPE C59; IK.md §16) at 1440 × 900 and 1280 × 900: 20 switches cold and 20 more
 * with load running on engine host B when the key is pressed. Each run holds the prefetcher, calls `opts.cold()`, which
 * must make the press a first mount (for a view an `<Activity>` keeps, `freshTab`), empties the cache of every entry no
 * mounted series reads (the kit's cold-start hook, `window.__verify.cache`), presets the instrument's state where the
 * step gives one (`opts.prepare`, the tab's open keys `opts.open` and its trial offset `opts.trialOffsetMs`, in ms, through
 * `window.__verify.prepare`; a page without either hook fails a check); the
 * prefetcher is let go and every hold released when the switch is done, even when it throws. A run is warm, and fails
 * as such (`warmWhy`): a re-show, a series read from an entry asked before the press (one a series on screen keeps is
 * named, not failed), or no view request before the timed paint (`opts.asks: false` declares an instrument that reads no
 * engine series). The busy half: after `opts.cold()`, `opts.busyHostB()` gives the requests (`hostBLoad` makes the usual
 * ones) and the kit sends them to host B (`prefetch: true`), required (a step that gives no busyHostB fails a check that
 * names it). A busy run fails unless host B is busy at the key press: the step gave at least one request, none was
 * refused (its code and message are named), and at least one is still unanswered when the key is pressed. Each
 * `opts.press()` is timed from the key press to the paint after the instrument's entry is made. Each set's p95 is at
 * most 150 ms; every series pending at the paint (each label once, in the card on screen and in the companion
 * `opts.companion` names) is a named exception (`opts.exceptions`: its `data-pending` label → its figure in ms) and lands
 * within its figure, timed from the first view request after the press; and nothing moves when it lands (no
 * `layout-shift` entry, each named by its sources; `standsWhereItStood`; the drawing is `opts.drawing`, `svg.inst-svg`
 * by default). Per mode and size, each named exception must be pending at the paint in a run, so its landing is timed
 * (R-H); one pending in none of the 20 is run again, at most `HELD_RUNS` times, its series held until the paint
 * (`hold`; the paint read once they show pending, SCOPE C141), those runs checked as the others and left out of the
 * p95; one still never pending fails. A run that is not
 * cold (warm, or no registry entry within 5 s of the press) fails the "each run cold" check and times nothing: its paint
 * is left out of the p95, which fails, saying how many runs were not cold, unless all 20 were; its pending series are
 * not counted as pending in a run. A held run counts only the labels it held, and a held label no view request after
 * the press asked fails the run (the hold held nothing). A run in which the minute turned as its series landed
 * (`switchRun`'s `crossed`) is made again, once the page's clock stands `MINUTE_SLACK_MS` past that turn, at most
 * `MINUTE_RERUNS` times, and the attempt made again counts in no figure and no check: each is a note in the log (the
 * run, the attempt and the minute the clock turned to), and their count is in the p95 check's words, so a run whose
 * switches were mostly made again does not read as a clean one; a run the minute turned in at every attempt fails,
 * named. No waivers (C59).
 */
export async function viewSwitch(ctx, id, opts) {
  const page = ctx.page
  const exceptions = opts.exceptions ?? {}
  const landMs = Math.max(0, ...Object.values(exceptions)) + 5000
  const busyHostB = typeof opts.busyHostB === 'function' ? opts.busyHostB : null
  if (!busyHostB) ctx.check(false, `${id}: the view switch with another view's prefetch running on engine host B: the step gives no busyHostB (INSTRUMENTS-PORT §4.12)`)
  const hook = await page.evaluate(() => ['clear', 'pausePrefetch', 'hold'].every((k) => typeof window.__verify?.cache?.[k] === 'function') && typeof window.__verify?.prepare === 'function')
  ctx.check(hook, `${id}: the kit's cold-start hooks are on the page (window.__verify.cache: clear, pausePrefetch, hold; window.__verify.prepare; IK.md §13)`)
  const out = {}
  try {
    for (const [w, h] of SWITCH_SIZES) {
      await ctx.setWindow(w, h)
      out[w] = {}
      for (const [mode, busy] of [['cold', null], ...(busyHostB ? [['busy host B', busyHostB]] : [])]) {
        const runs = []
        const bad = []
        const load = []
        const pendingIn = Object.fromEntries(Object.keys(exceptions).map((l) => [l, 0]))
        const heldIn = Object.fromEntries(Object.keys(exceptions).map((l) => [l, 0]))
        const keptRead = new Set()
        // the runs made again as the minute turned (`MINUTE_RERUNS` at most per run)
        let reruns = 0
        // one switch: `held` the labels whose series are held until the paint; `at` names the run in the checks; `again`
        // how many times it was made again because the minute turned as its series landed
        const once = async (at, held, again = 0) => {
          await page.evaluate(() => {
            window.__verify?.cache?.pausePrefetch(true)
            delete window.__instHostB
          })
          await opts.cold()
          const kept = (await page.evaluate(() => window.__verify?.cache?.clear() ?? null)) ?? []
          // the instrument's state, the tab's open keys and its trial offset, through the kit's hook (IK.md §13; S12)
          const trial = opts.trialOffsetMs ?? null
          const preset =
            opts.prepare || opts.open || trial !== null
              ? await page.evaluate(([k, v, o, t]) => window.__verify?.prepare?.(k, v, o, t ?? undefined) ?? null, [id, opts.prepare ?? {}, opts.open ?? {}, trial])
              : 'none asked'
          for (const l of held) await page.evaluate((k) => window.__verify?.cache?.hold(k), l)
          const reqs = busy ? await busy() : null
          if (busy && Array.isArray(reqs) && reqs.length) await page.evaluate(sendHostB, reqs)
          const b = await page.evaluate(hostBAtPress, id)
          await opts.press()
          const r = await page.evaluate(switchRun, { id, landMs, drawing: opts.drawing ?? DRAWING, companion: opts.companion ?? null, release: held.length > 0, held, slackMs: MINUTE_SLACK_MS })
          // the app's minute turned as the series landed: the marks that show now moved with it, which is no landing
          // (S18); the switch is made again once the page's clock stands the slack past that turn (so the app's tick and
          // its render are done, and the turn is not read again: review 2, one turn cost two attempts), and this
          // attempt counts in no figure and no check, but in the log and in the run's summary (how often a run was not
          // timed at its first attempt); a last attempt the minute turned in too fails, named
          if (r.crossed && again < MINUTE_RERUNS) {
            reruns += 1
            console.log(`  note ${id}: at ${w} × ${h} (${mode}) ${at}, attempt ${again + 1}, made again: the page's clock turned to ${r.minute} as its series landed`)
            await page.waitForFunction(([t, slack]) => Date.now() >= t + slack, [r.turn, MINUTE_SLACK_MS], { timeout: MINUTE_SLACK_MS + 5000 })
            return once(at, held, again + 1)
          }
          if (r.crossed) bad.push(`${at}: the page's clock turned a minute in each of its ${again + 1} attempts (the last to ${r.minute}), so its landing was never read clear of the minute`)
          if (preset === null) bad.push(`${at}: the instrument's state not preset (no chart tab active)`)
          if (busy) {
            if (!Array.isArray(reqs) || !reqs.length) bad.push(`${at}: host B idle at the key press: busyHostB gave no request to send`)
            else {
              if (b.refused.length) bad.push(`${at}: host B refused ${b.refused.length} of ${b.sent} requests (${b.refused[0]})`)
              else if (b.inFlight === 0) bad.push(`${at}: host B idle at the key press: all ${b.sent} requests answered before it`)
              if (!held.length) load.push(b.inFlight)
            }
          }
          if (r.error) {
            bad.push(`${at}: ${r.error}`)
            return { ...r, cold: false, pending: [] }
          }
          // each label once, whatever the run returned (two areas of one series are one pending series)
          const pending = [...new Set(r.pending)]
          // a held label no view request after the press carried: the hold held nothing (hold() takes any key or series)
          for (const l of held) if (!r.askedAfter.includes(l)) bad.push(`${at}: ${l} held, but no view request after the press asked it, so the hold held nothing`)
          const warm = warmWhy(r, kept, opts.asks)
          for (const l of r.hits) if (kept.includes(l)) keptRead.add(l)
          if (warm.length) bad.push(`${at}: warm (${warm.join('; ')})`)
          for (const l of pending) {
            if (!(l in exceptions)) bad.push(`${at}: ${l} pending at the paint, not a named exception`)
            else if (!(l in r.landed)) bad.push(`${at}: ${l} did not land within ${landMs} ms`)
            else if (r.firstRequestAt === null) bad.push(`${at}: ${l} pending with no view request after the press`)
            else if (r.landed[l] - r.firstRequestAt > exceptions[l]) bad.push(`${at}: ${l} landed ${(r.landed[l] - r.firstRequestAt).toFixed(1)} ms after its first request (> ${exceptions[l]})`)
          }
          if (r.shifts) bad.push(`${at}: ${r.shifts} layout shifts as the series landed${r.shiftSources.length ? ` (${r.shiftSources.join('; ')})` : ''}`)
          const moved = standsWhereItStood(r.before, r.after)
          if (moved.length) bad.push(`${at}: ${moved.length} elements moved as the series landed (${moved.slice(0, 3).join('; ')})`)
          if (busy && Array.isArray(reqs) && reqs.length) {
            // a refusal answered after the press is as much a refusal as one before it
            const later = await page.evaluate(() => window.__instHostB?.refused.length ?? 0)
            if (!b.refused.length && later) bad.push(`${at}: host B refused ${later} requests after the key press`)
          }
          return { ...r, pending, cold: warm.length === 0 }
        }
        // a run that was not cold (warm, or no mount within its wait) is failed above and times nothing: its paint is no
        // cold figure and its pending series no cold landing (review 1: a p95 of 20 warm runs passed as `(cold)`)
        let notCold = 0
        for (let i = 0; i < SWITCH_RUNS; i++) {
          const r = await once(`run ${i + 1}`, [])
          if (!r.cold) {
            notCold += 1
            continue
          }
          runs.push(r.paintMs)
          for (const l of r.pending) if (l in pendingIn) pendingIn[l] += 1
        }
        // a named exception pending in none of the cold runs: run again with its series held until the paint (at most
        // HELD_RUNS); a held run counts only the labels it held, and only when it was cold
        const named = Object.keys(pendingIn)
        const heldTried = Object.fromEntries(named.map((l) => [l, 0]))
        for (let k = 0; k < HELD_RUNS; k++) {
          const want = named.filter((l) => pendingIn[l] === 0 && heldIn[l] === 0)
          if (!want.length) break
          for (const l of want) heldTried[l] += 1
          const r = await once(`held run ${k + 1} (${want.join(', ')})`, want)
          if (r.cold) for (const l of r.pending) if (want.includes(l)) heldIn[l] += 1
        }
        const p = runs.length ? p95(runs) : null
        // a busy-host-B p95 is one only when host B was busy at every press, and a cold p95 one only of 20 cold runs
        const idle = busy ? SWITCH_RUNS - load.filter((n) => n > 0).length : 0
        const busyWords = !busy ? '' : idle ? `; host B not busy at ${idle} of ${SWITCH_RUNS} presses, so this is no busy-host-B figure` : `, host B busy at each press (${Math.min(...load)}–${Math.max(...load)} requests in flight)`
        const coldWords = notCold ? `; ${notCold} of ${SWITCH_RUNS} runs not cold, so this is no cold figure` : ''
        const rerunWords = reruns ? `; ${reruns} ${reruns === 1 ? 'run' : 'runs'} made again as the minute turned` : ''
        ctx.check(p !== null && p <= SWITCH_P95_MS && idle === 0 && notCold === 0, `${id}: the view switch at ${w} × ${h} (${mode}), p95 ${p === null ? 'not measured (no cold run)' : `${p.toFixed(1)} ms of ${runs.length}`} (≤ ${SWITCH_P95_MS})${coldWords}${busyWords}${rerunWords}`)
        const kept = keptRead.size ? `; read from entries a series on screen keeps: ${[...keptRead].join(', ')}` : ''
        ctx.check(bad.length === 0, `${id}: at ${w} × ${h} (${mode}) each run cold, every pending series a named exception that lands within its figure, and nothing moves${busy ? '; host B busy at every key press' : ''}${kept}${bad.length ? ` (${bad.slice(0, 4).join('; ')})` : ''}`)
        if (named.length) {
          const never = named.filter((l) => pendingIn[l] === 0 && heldIn[l] === 0)
          const said = named.map((l) => `${l} in ${pendingIn[l]} of ${runs.length} cold runs${heldTried[l] ? `, then in ${heldIn[l]} of ${heldTried[l]} runs holding its series until the paint` : ''}`)
          ctx.check(never.length === 0, `${id}: at ${w} × ${h} (${mode}) each named exception pending at the paint in a cold run, so its landing is timed (${said.join('; ')})${never.length ? `: ${never.join(', ')} never pending, unmeasured (R-H)` : ''}`)
        }
        out[w][mode] = { p95: p, runs, pending: pendingIn, held: heldIn, ...(await machine(ctx)) }
      }
    }
  } finally {
    await page.evaluate(() => {
      window.__verify?.cache?.hold(null)
      window.__verify?.cache?.pausePrefetch(false)
      delete window.__instHostB
    })
    await ctx.setWindow(1440, 900)
  }
  return out
}

/**
 * The remount helper for a view an `<Activity>` keeps (SCOPE C59; IK.md §16), for `viewSwitch`'s and `perf`'s cold():
 * the chart tab of the saved chart `name` is closed (focused in the Open charts strip, Delete) and the chart opened
 * again: a new tab at its defaults, where no other view has been shown and whose cache keys (each carries the tab) no
 * entry holds, so the next press of a view's key mounts it afresh. With no `opts.section` the chart is opened from the
 * palette, on the Overview; with `opts.section` (SCOPE C81: a card the Overview hosts) it is opened through the app's
 * `window.__verify.openChart` (ui/InstrumentStatus: the palette's open, the tab's first view the one named), on that
 * view alone, so the press of `1` mounts the Overview, and a card in it, afresh; the helper checks that the tab shows
 * that view and holds no Overview panel. With `opts.sub` too the tab opens on that sub-view of the section (S16's
 * delta 89: a tab opened on Strength · Gati), the hook's third argument. With `opts.subs` (a view → its sub-view, each
 * a view other than the one the tab opens on) the hook's fourth argument presets those views' sub-views in the new
 * tab before any of them first shows, so the press of a view's key is a first mount of it on that sub-view (S16:
 * key 5 a first mount of Strength on Gati, the tab opened on the Overview); the helper checks that no panel of a
 * preset view is mounted in the tab. The pointer is parked and the focus let go after. Throws, before any tab is
 * closed, where no saved chart has the name (a chart never saved cannot be opened again), on a view the app has not,
 * on a `sub` or `subs` without a `section`, on a `subs` entry for the view the tab opens on (that is `sub`), where the
 * app has no hook (with a section), and where the app's hook takes no sub-view (no third parameter) or no presets (no
 * fourth). Returns the page.
 */
export async function freshTab(ctx, name, opts = {}) {
  const page = ctx.page
  const section = opts.section ?? null
  const sub = opts.sub ?? null
  const subs = opts.subs ?? null
  if (section !== null && (typeof section !== 'string' || !section)) throw new Error(`freshTab: the section option names no view (${JSON.stringify(section)})`)
  if (sub !== null && (typeof sub !== 'string' || !sub)) throw new Error(`freshTab: the sub option names no sub-view (${JSON.stringify(sub)})`)
  if (sub !== null && section === null) throw new Error(`freshTab: the sub-view ${sub} is opened only with the section it is of`)
  if (subs !== null) {
    const pairs = typeof subs === 'object' && !Array.isArray(subs) ? Object.entries(subs) : []
    if (!pairs.length || pairs.some(([v, u]) => !v || typeof u !== 'string' || !u)) throw new Error(`freshTab: the subs option maps no view to a sub-view (${JSON.stringify(subs)})`)
    if (section === null) throw new Error(`freshTab: the sub-views ${JSON.stringify(subs)} are preset only in a tab opened on a section`)
    if (section in subs) throw new Error(`freshTab: ${section} is the view the tab opens on: its sub-view is the sub option, not a preset (${JSON.stringify(subs)})`)
  }
  const saved = await page.evaluate(async (n) => !!(await window.jyotish.listCharts()).value?.some((c) => c.name === n), name)
  if (!saved) throw new Error(`freshTab: no saved chart is named ${name}, so its tab cannot be opened again`)
  if (section !== null) {
    // the app's hook, and the arguments it takes, before any tab is closed: one that cannot open what is asked would
    // leave the chart's tab closed and the view unopened (a hook of two parameters opens the view on its default sub-view)
    const takes = await page.evaluate(() => (typeof window.__verify?.openChart === 'function' ? window.__verify.openChart.length : null))
    if (takes === null) throw new Error(`freshTab: ${name} not opened on the view ${section}: the app has no window.__verify.openChart (kit/audit registerOpenHook)`)
    if (sub !== null && takes < 3) throw new Error(`freshTab: ${name} not opened on ${section} · ${sub}: the app's window.__verify.openChart takes no sub-view (${takes} parameters; kit/audit OpenHook)`)
    if (subs !== null && takes < 4) throw new Error(`freshTab: ${name} not opened with ${JSON.stringify(subs)} preset: the app's window.__verify.openChart takes no presets of other views' sub-views (${takes} parameters; kit/audit OpenHook)`)
  }
  const strip = page.getByRole('tablist', { name: 'Open charts' })
  const tab = strip.getByRole('tab', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()
  if (await tab.count()) {
    const open = await strip.getByRole('tab').count()
    await tab.focus()
    await page.keyboard.press('Delete')
    await page.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length < n, ['[role="tablist"][aria-label="Open charts"] [role="tab"]', open])
  }
  if (section === null) await ctx.palette(name, name)
  else {
    const why = await page.evaluate(([n, s, u, us]) => (us === null ? (u === null ? window.__verify.openChart(n, s) : window.__verify.openChart(n, s, u)) : window.__verify.openChart(n, s, u ?? undefined, us)), [name, section, sub, subs])
    if (why) throw new Error(`freshTab: ${name} not opened on the view ${section}${sub === null ? '' : ` · ${sub}`}${subs === null ? '' : ` with ${JSON.stringify(subs)} preset`}: ${why}`)
  }
  await page.locator('.chart-header .chart-name', { hasText: name }).waitFor({ timeout: 30_000 })
  await page.locator('.tab-panel:visible').first().waitFor()
  if (section !== null) {
    // the new tab shows the view named, and no other view of that tab was mounted: no Overview panel, no panel of a
    // view whose sub-view was preset (its first show is the press the step times)
    const shown = await page.evaluate((preset) => {
      const visible = [...document.querySelectorAll('.tab-panel')].filter((p) => p.getClientRects().length > 0).map((p) => p.id)
      const prefix = visible.length === 1 ? visible[0].replace(/-panel-[a-z]+$/, '') : null
      const mounted = (v) => prefix !== null && !!document.getElementById(`${prefix}-panel-${v}`)
      return { visible, overview: mounted('overview'), preset: preset.filter(mounted) }
    }, Object.keys(subs ?? {}))
    const other = section !== 'overview' && shown.overview
    if (shown.visible.length !== 1 || !shown.visible[0].endsWith(`-panel-${section}`) || other || shown.preset.length)
      throw new Error(
        `freshTab: ${name} opened, but its tab does not show the view ${section} alone (panels shown: ${shown.visible.join(', ') || 'none'}${other ? '; an Overview panel is mounted in it' : ''}${shown.preset.length ? `; the panel of ${shown.preset.join(', ')}, whose sub-view was preset, is mounted in it` : ''})`,
      )
  }
  await page.mouse.move(1, 1)
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  return page
}

/**
 * How long the kit's count of prefetches queued or running must stand at 0 before a step takes the prefetch as landed
 * (ms): longer than the 1 s the prefetch driver's idle call may come late (`IDLE_LATE_MS`, kit/cache.ts), so a
 * prefetch a state change has yet to schedule is waited for; the longest wait, and the interval of the reads.
 */
export const PREFETCH_QUIET_MS = 1500
export const PREFETCH_LAND_MS = 30_000
export const PREFETCH_POLL_MS = 100

/**
 * Waits for the prefetch to land (IK.md §16; S14's request of wave 3: a fixed 6 s before the Strands' first pan): the
 * kit's count of prefetches queued or running (`window.__verify.cache.prefetching()`, §13) read every
 * `PREFETCH_POLL_MS` until it has stood at 0 for `PREFETCH_QUIET_MS`, at most `PREFETCH_LAND_MS`. Records a check under
 * `label`: a count never back at 0 fails (a queue held by C101's gate counts), named with the count left and the most
 * seen, as does a page without the hook. Returns whether it landed.
 */
export async function prefetchLanded(ctx, label) {
  const page = ctx.page
  const count = () => page.evaluate(() => (typeof window.__verify?.cache?.prefetching === 'function' ? window.__verify.cache.prefetching() : null))
  const t0 = Date.now()
  // the first read of 0 since the count was last read above it: the queue is known empty from there, not before
  let empty = null
  let n = await count()
  let most = n ?? 0
  while (n !== null && Date.now() - t0 < PREFETCH_LAND_MS) {
    if (n > 0) empty = null
    else if (Date.now() - (empty ??= Date.now()) >= PREFETCH_QUIET_MS) break
    await page.waitForTimeout(PREFETCH_POLL_MS)
    n = await count()
    most = Math.max(most, n ?? 0)
  }
  const landed = n === 0 && empty !== null && Date.now() - empty >= PREFETCH_QUIET_MS
  const read = n === null ? 'the page has no window.__verify.cache.prefetching (kit/audit CacheHook)' : landed ? `none queued or running for ${PREFETCH_QUIET_MS / 1000} s; at most ${most}` : `${n} queued or running after ${PREFETCH_LAND_MS / 1000} s; at most ${most}`
  ctx.check(landed, `${label}: the prefetch landed (${read})`)
  return landed
}

/**
 * The page's clock as T-IDLE's watch begins this far into a minute, at least and at most: the app's now moves at each
 * minute boundary (state.tsx `NowProvider`, display §8.2), and a drawing that shows now redraws then (the river's now
 * label, a pin), which is a change, not idle work. The watch and its captures take under 10 s.
 */
export const IDLE_IN_MINUTE_MS = [2_000, 40_000]

/**
 * Waits, in the test's own time, until the page's clock stands within `IDLE_IN_MINUTE_MS` of its minute. A page clock
 * that stands still (Playwright's paused or fixed clock) ticks no minute, and the wait ends all the same.
 */
async function offMinute(page) {
  const [lo, hi] = IDLE_IN_MINUTE_MS
  const at = await page.evaluate(() => Date.now() % 60_000)
  const ms = at < lo ? lo - at : at > hi ? 60_000 + lo - at : 0
  if (ms > 0) await new Promise((r) => setTimeout(r, ms))
}

/**
 * T-IDLE (IK.md §16): once the instrument is audited, its card holds no `[data-pending]` series, its Copy as text is
 * at rest (a press says `Copied` for 1.2 s: the answer to a press, not idle work; S10), and the landing's scene is
 * audited too; then for 3 s nothing in the card mutates (a mutation is named: the changed element's tag and classes
 * with the attribute, `childList` or `characterData`, and its count) and no frame is recorded, 2 s in
 * `document.getAnimations()` is empty, and two screenshots of the card taken 500 ms apart (each the settled picture,
 * `settledShot`) are byte-identical. A capture that never settles fails a check of its own (SCOPE C25). Where one is
 * unsettled or the two differ, the check says where (`pixelDifference`), the captures (and, before an unsettled one,
 * its previous capture) are written to the shots folder and named in it, and C25's diagnostics follow (`captureFacts`,
 * from a `layerWatch` begun before the captures). The watch keeps clear of the app's minute tick (`offMinute`).
 */
export async function idle(ctx, id) {
  const page = ctx.page
  await page.mouse.move(2, 2)
  await settled(ctx, id)
  await page.waitForFunction((k) => !document.querySelector(`[data-inst="${k}"] [data-pending]`), id, { timeout: 30000 })
  const copy = `[data-inst="${id}"] .inst-h button[aria-label$=" as text"]`
  const rested = await page.waitForFunction((s) => (document.querySelector(s)?.getAttribute('data-state') ?? 'idle') === 'idle', copy, { timeout: COPY_REST_MS }).then(
    () => true,
    () => false,
  )
  if (!rested) ctx.check(false, `${id}: Copy as text at rest before the idle watch (data-state ${await page.evaluate((s) => document.querySelector(s)?.getAttribute('data-state') ?? 'none', copy)} after ${COPY_REST_MS / 1000} s)`)
  // the watch clear of the minute tick; the audits after it, so a redraw at the boundary is audited first
  await offMinute(page)
  await settled(ctx, id)
  const sel = `[data-inst="${id}"]`
  const card = page.locator(sel)
  const watch = await layerWatch(page)
  try {
    const watching = page.evaluate(
      (k) =>
        new Promise((resolve) => {
          const root = document.querySelector(`[data-inst="${k}"]`)
          const entry = () => window.__verify?.instruments?.[k]
          if (!root || !entry()) return resolve({ found: false, mutations: 0, frames: 0, animations: [], changed: [] })
          let mutations = 0
          let animations = []
          // each distinct change: the element (a text's parent) by tag and classes, and what changed on it
          const changed = new Map()
          const named = (n) => {
            const e = n.nodeType === 1 ? n : n.parentElement
            if (!e) return n.nodeName
            const c = (e.getAttribute('class') ?? '').trim()
            return `${e.localName}${c ? `.${c.split(/\s+/).join('.')}` : ''}`
          }
          const mo = new MutationObserver((l) => {
            mutations += l.length
            for (const m of l) {
              const k2 = `${named(m.target)} ${m.type === 'attributes' ? m.attributeName : m.type}`
              changed.set(k2, (changed.get(k2) ?? 0) + 1)
            }
          })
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
            resolve({ found: !!e, mutations, frames: e ? e.frameCount - f0 : 0, animations, changed: [...changed].map(([what, n]) => `${what} ×${n}`) })
          }, 3000)
        }),
      id,
    )
    await page.waitForTimeout(2000)
    // each the settled picture, the caret left as it is (settledShot: hiding it writes a style on every <input>)
    const a = await settledShot(card)
    await page.waitForTimeout(500)
    const b = await settledShot(card)
    const r = await watching
    const changes = r.changed.length ? `: ${r.changed.slice(0, 6).join(', ')}${r.changed.length > 6 ? `, and ${r.changed.length - 6} more` : ''}` : ''
    ctx.check(r.found && r.mutations === 0 && r.frames === 0, `${id}: idle for 3 s (${r.found ? `${r.mutations} mutations, ${r.frames} frames${changes}` : 'no card or no entry to watch'})`)
    ctx.check(r.animations.length === 0, `${id}: no animation running 2 s into the idle (${r.animations.length ? r.animations.slice(0, 4).join('; ') : 'none'})`)
    const caps = [
      ['a', a],
      ['b', b],
    ]
    const same = a.png.equals(b.png)
    let why = ''
    if (!same || !a.settled || !b.settled) why = `written ${writeCaptures(ctx, id, 'idle', shotParts(...caps)).join(', ')}; ${await captureFacts(page, id, sel, watch)}`
    await settleCheck(ctx, `${id}: the card's captures (a, b)`, sel, caps, why)
    ctx.check(same, `${id}: two screenshots of the card 500 ms apart are byte-identical${same ? '' : ` (${await pixelDifference(page, sel, a.png, b.png)}; settled: ${a.settled}, ${b.settled}; ${why})`}`)
  } finally {
    await watch.stop()
  }
}

/** T-TRAD's sizes (IK.md §16). */
export const TRAD_SIZES = [
  [1280, 800],
  [1440, 900],
]
/** The least an element must show of itself, across and down, to stand in the viewport for T-TRAD (px): a row of a table. */
export const IN_VIEW_MIN_PX = 24

/**
 * In the page, for T-TRAD: the companion's first content, the element that opens what a reader of it meets: `content`
 * (a selector inside it) where the step names it, else the first element, in the order the page holds them, that
 * writes words of its own (a text node with words) and is drawn (a box of some size; not hidden, not visually hidden,
 * not a `<title>`). `act` 'read' gives its words and its box (null where it has none); 'scroll' scrolls it into view in
 * every ancestor that scrolls, as a reader would to reach it (`scrollIntoView`, nearest), keeping each ancestor's
 * scroll as it was, and gives the pixels scrolled, all ancestors together; 'back' puts that scroll back.
 */
export function tradContent([sel, content, act]) {
  if (act === 'back') {
    for (const [a, top, left] of window.__tradScroll ?? []) {
      a.scrollTop = top
      a.scrollLeft = left
    }
    delete window.__tradScroll
    return null
  }
  const el = document.querySelector(sel)
  const drawn = (e) => {
    const b = e.getBoundingClientRect()
    if (b.width <= 1 || b.height <= 1 || e.closest('.visually-hidden, [hidden], title, desc')) return false
    const cs = getComputedStyle(e)
    return cs.visibility !== 'hidden' && cs.display !== 'none'
  }
  const own = (e) => [...e.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? '').trim())
  const c = !el ? null : content ? el.querySelector(content) : [el, ...el.querySelectorAll('*')].find((e) => own(e) && drawn(e))
  if (!c) return null
  if (act === 'scroll') {
    const was = []
    for (let a = c.parentElement; a; a = a.parentElement) was.push([a, a.scrollTop, a.scrollLeft])
    window.__tradScroll = was
    c.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return was.reduce((n, [a, top, left]) => n + Math.abs(a.scrollTop - top) + Math.abs(a.scrollLeft - left), 0)
  }
  const b = c.getBoundingClientRect()
  return { text: (c.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40), box: { top: b.top, left: b.left, bottom: b.bottom, right: b.right } }
}

/**
 * T-TRAD (IK.md §16): at 1280 × 800 and 1440 × 900, the traditional companion (`sel.companion`) as the reader meets it:
 * its regions by role and accessible name, its column headers, its checked segment, its width and visibility.
 * `capture` (before the port) returns the record; `assert` compares the page with it (the companion unchanged by the
 * instrument and by collapsing its card), and checks that the instrument (`sel.instrument`) stands in the viewport at
 * both sizes: its visible box (its box clipped by the viewport and by every ancestor that clips, so a part under the
 * time bar, past the main area's foot, is not seen) at least `IN_VIEW_MIN_PX` across and down. The companion, in both
 * modes, stands in the viewport where its visible box is so and its first content (its title or first line of words,
 * or the element `sel.content` names; `tradContent`) lies whole inside that box (review 2: 28 px of a section's
 * padding passed while its title was cut by the time bar). Where a ruling gives up the companion's fold (`sel.fold = { ruling,
 * sizes }`: SCOPE C57's Chart form under the Kakṣyā Field card; `sizes`, the widths it holds at, both by default) and
 * the companion does not stand in view at rest, the log notes it at rest under that ruling, and the companion must
 * stand in view once its first content is scrolled into view as a reader would (the scroll put back after). Beside the
 * record, `firstRowInView[w]` says whether the companion's first body row (the first row with no column header) lies
 * wholly inside the companion's visible box at rest, null where it has none; with `sel.firstRow` it is checked at both
 * sizes.
 */
export async function traditionManifest(ctx, mode, sel, record = null) {
  const out = {}
  const firstRowInView = {}
  const fold = sel.fold ?? null
  const foldAt = fold && typeof fold.ruling === 'string' && fold.ruling.trim() ? (Array.isArray(fold.sizes) ? fold.sizes : TRAD_SIZES.map(([w]) => w)) : []
  if (fold && !foldAt.length) ctx.check(false, `T-TRAD: the fold given up names its ruling (${JSON.stringify(fold)})`)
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
      const row = [...el.querySelectorAll('tr, [role="row"]')].find((x) => !x.querySelector('th, [role="columnheader"]'))
      const rb = row?.getBoundingClientRect()
      return {
        record: { regions, headers, segment: seg?.textContent ?? null, w: Math.round(box.width * 100) / 100, visible: box.width > 0 && box.height > 0 },
        row: rb ? { top: rb.top, left: rb.left, bottom: rb.bottom, right: rb.right, height: rb.height } : null,
      }
    }, sel)
    // what the window shows of each (`visibleBox`): a part under the time bar, past the main area's foot, is not seen
    const shown = async (s) => {
      const el = s ? await ctx.page.$(s) : null
      return el ? (await el.evaluate(visibleBox)).v : null
    }
    const inView = (v) => !!v && v.right - v.left >= IN_VIEW_MIN_PX && v.bottom - v.top >= IN_VIEW_MIN_PX
    const said = (v) => (v ? `${Math.max(0, Math.round(v.right - v.left))} × ${Math.max(0, Math.round(v.bottom - v.top))} px shown` : 'none')
    const within = (b, v) => !!b && !!v && b.top >= v.top - 0.5 && b.bottom <= v.bottom + 0.5 && b.left >= v.left - 0.5 && b.right <= v.right + 0.5
    // the companion as it stands: its visible box, and its first content whole inside it
    const stands = async () => {
      const v = await shown(sel.companion)
      const c = await ctx.page.evaluate(tradContent, [sel.companion, sel.content ?? null, 'read'])
      const whole = within(c?.box, v)
      return { v, ok: !!r && inView(v) && whole, words: `${said(v)}, at least ${IN_VIEW_MIN_PX} each way; its first content ${c ? `“${c.text}” ${Math.round(c.box.top)}–${Math.round(c.box.bottom)} ${whole ? 'whole in it' : 'not whole in it'}` : 'none found'}` }
    }
    const rest = await stands()
    const rb = r?.row ?? null
    const firstRow = rb && rest.v ? rb.height > 0 && within(rb, rest.v) : null
    out[w] = r?.record ?? null
    firstRowInView[w] = firstRow
    if (rest.ok || !foldAt.includes(w)) ctx.check(rest.ok, `T-TRAD: the companion stands in the viewport at ${w} × ${h} (${rest.words})`)
    else {
      console.log(`  note T-TRAD: at ${w} × ${h} the companion's fold is given up under ${fold.ruling}: at rest ${rest.words}`)
      const by = await ctx.page.evaluate(tradContent, [sel.companion, sel.content ?? null, 'scroll'])
      try {
        const there = await stands()
        ctx.check(there.ok, `T-TRAD: the companion stands in the viewport at ${w} × ${h} once its first content is scrolled into view, ${Math.round(by)} px (${there.words}; at rest not, its fold given up under ${fold.ruling})`)
      } finally {
        await ctx.page.evaluate(tradContent, [sel.companion, null, 'back'])
      }
    }
    if (sel.firstRow) ctx.check(firstRow === true, `T-TRAD: the companion's first row lies inside its visible box at ${w} × ${h} (${firstRow ?? 'no row'})`)
    if (mode === 'assert') {
      const inst = sel.instrument ? await shown(sel.instrument) : null
      ctx.check(inView(inst), `T-TRAD: the instrument stands in the viewport at ${w} × ${h} (${said(inst)}; at least ${IN_VIEW_MIN_PX} each way)`)
    }
  }
  await ctx.setWindow(1440, 900)
  out.firstRowInView = firstRowInView
  if (mode === 'capture') return out
  for (const [w, h] of TRAD_SIZES) ctx.check(JSON.stringify(out[w]) === JSON.stringify(record?.[w]), `T-TRAD: the companion at ${w} × ${h} is as recorded (${JSON.stringify(out[w])?.slice(0, 200)})`)
  return out
}

/** Developer strings, with the instrument named in the context. */
export async function devStrings(ctx, id) {
  await ctx.verifyNoDevStrings(`instrument ${id}`)
}
