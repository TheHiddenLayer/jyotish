/**
 * Chart checks (plan-final §8, owned by U2). Independently of the renderer's own geometry code, every chart on screen is
 * checked against the engine result and DESIGN.md §4 (the house / cell tables below are copied from DESIGN §4.2, not
 * imported from the renderer):
 * - every graha and the lagna is drawn, inside the house its engine sign puts it in, inside the chart square; no chip;
 *   every compact chart draws every body at its class's own type where it is drawn (its host draws it at an edge where
 *   it is whole: the Vargas grid's one edge, U8.md §3, a picture's grown edge); a tile drawn double (a grid that still
 *   draws one) is one that needs it; every Vargas tile's frame stands on its row and column partners' painted lines;
 *   every chart's ground is its s × sh;
 * - North numerals name the sign of their house (display §1); the South corner slash sits in the lagna cell; the East
 *   lagna edge is the lagna cell's outline;
 * - the run-time self-check (DESIGN §4.6 verify(), `window.__chartVerify`) reported no problem for the chart;
 * - PR U2 acceptance 2: no chart text under 9 CSS px (10 at DPR 1); no `dominant-baseline` attribute; every text the
 *   packer measured renders at the advance it assumed (`data-w`, DESIGN §4.3);
 * - PR U2 acceptance 3: at most one ortho and one diagonal path, 1 px, non-scaling; the chart is drawn at its edge, not
 *   CSS-scaled; the hollow ring is the Moon's sign only (D26), never on a transit token;
 * - PR U2 acceptance 4 (in the app, since the unit suite has no DOM): hovering every house and every token changes
 *   only the <svg>'s data attributes (the house, token and hatch paint from chart.css) and adds no ChartView render;
 * - the knock-out is the hatch layer's mask, never a stroke on a glyph (computed style, at rest and under hover): clean
 *   windows (rects, the Moon ring's disc), no glyph copy, every drawn token, numeral and furniture text inside one; the
 *   SAV form's band C dots cut on their own 6 px grid (issues U2-w2r-2, -10);
 * - the Transit view's D1 draws each transit graha's R and C exactly as the gocara table beside it lists them (the
 *   transit chart's own flags, issue U2-w2r-1);
 * - the keyboard contract (one Tab stop, ← / → and the ring, ↑ / ↓ and the token ring, Enter → aria-pressed, Esc,
 *   Tab out), "Show as table" (one name, aria-pressed) and its round trip keeping hover alive;
 * - the chip popover (a visible "House N" heading that names it, IAST names, spoken aria-labels; Esc, Close and an
 *   outside click dismiss it, Close and Esc hand the focus back to the house);
 * - a varga tile shows a focused graha as the wash and the dimming only (no pill, halo or hatch) and adds no problem;
 * - the chart card heading keeps a real space between the key and the name (`D1  Rāśi`, never `D1Rāśi`); headings side
 *   by side share one baseline, and a heading keeps it whether its name's Devanagari gloss is drawn or not;
 * - selecting a graha from the keyboard is spoken (`Moon selected`, then `Selection cleared`) in D1 and in a varga tile;
 * - the chip popover closes when the focus leaves it (Tab), leaves an Escape pressed elsewhere to the shell, and hands
 *   the focus to the chip's house when a new scene (the style key) unmounts it;
 * - a known-time chart draws no "varies with birth time" mark; `verifyChartVaries` checks an unknown-time chart's marks
 *   against the engine's `indeterminate` keys, its R and C letter by letter (ruling W8, QA U2-q1 item 3) and its D1
 *   arrow, an open mark on a fixed sign grey over a dotted rule of its own (`line.mu`, Wave 2A U2-f3 item 2: under
 *   Increase Contrast the grey is the plain mark's ink and the rule alone says it);
 * - every marker run rises from its token's baseline by its class's rule (QA U2-q1 item 2): a superscript (SUP_RISE · ab,
 *   on the device grid) from M up and for a Devanagari run in every class, its headline at least 2 px above its token's;
 *   a Latin run at XS and S raised to its token's cap line (`baselineRise`). The Overview's Devanagari charts are drawn
 *   at S and at the least XS edge where they are whole too (`verifyDevaSmall`), so the S / XS rule is held on screen;
 * - the chip popover is exercised at an edge where the chip packs (verify() reports the chip and nothing else), and no
 *   chip's box meets a numeral's ink or the Moon ring (QA U2-q1 item 4).
 *
 * - `verifyChartTextVaries` (run by `verifyChartVaries` on the Overview): the chart's text forms of an unknown-time
 *   chart, the r2 caption, "Show as table" and the drawn degrees, carry the shared varies mark (W16: the dotted rule and
 *   the unknown-time title) exactly where the engine leaves the fact open, the degrees by the engine's day arcs at the
 *   unit shown (W14); a house with no bodies is the one empty value (W15); and every rule, Latin and Devanagari, is
 *   whole, clear of the matras and inside its line box, read from device pixels (W18, lib/varies.mjs).
 *
 * Each check takes the harness `ctx`; `ctx.engine` holds the engine result for the chart on screen.
 */
import { readRule, ruleFaults, ruleSaid, varyMarks } from './varies.mjs'

export const SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
export const POINTS = ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']

// The marker run's rise (DESIGN §4.3; layout.ts SUP_RISE, CAP_H, baselineRise), restated here: a superscript rises
// 0.42 · 0.68 · 1.35 of its token's size; a Latin XS / S run rises until its capitals' top meets its token's (Inter's
// cap height 0.727 per em), at least 1 px. Both are snapped to the device grid (chartScene snapBase).
const SUP_RISE = 0.42 * 0.68 * 1.35
const CAP_H = 0.727
/** The least step between a Devanagari mark's headline and its token's that reads as a raised mark (U2.md §5). */
const DEVA_HEAD_STEP = 2

// DESIGN §4.2, normalised to the chart edge s (y down); the scene adds the pad.
const NV = { A: [0, 0], B: [1, 0], C: [1, 1], D: [0, 1], T: [0.5, 0], R: [1, 0.5], Bm: [0.5, 1], L: [0, 0.5], O: [0.5, 0.5], P1: [0.25, 0.25], P2: [0.75, 0.25], P3: [0.75, 0.75], P4: [0.25, 0.75] }
export const NORTH_HOUSES = {
  1: ['T', 'P2', 'O', 'P1'], 2: ['A', 'T', 'P1'], 3: ['A', 'P1', 'L'], 4: ['L', 'P1', 'O', 'P4'], 5: ['L', 'P4', 'D'], 6: ['D', 'P4', 'Bm'],
  7: ['Bm', 'P4', 'O', 'P3'], 8: ['Bm', 'P3', 'C'], 9: ['C', 'P3', 'R'], 10: ['R', 'P3', 'O', 'P2'], 11: ['R', 'P2', 'B'], 12: ['B', 'P2', 'T'],
}
/** South [row, col] per sign 1..12 (regular: Pisces top-left, clockwise; mirrored: PyJHora's irregular map). */
export const SOUTH_CELL = {
  regular: { 12: [0, 0], 1: [0, 1], 2: [0, 2], 3: [0, 3], 4: [1, 3], 5: [2, 3], 6: [3, 3], 7: [3, 2], 8: [3, 1], 9: [3, 0], 10: [2, 0], 11: [1, 0] },
  mirrored: { 3: [0, 0], 2: [0, 1], 1: [0, 2], 12: [0, 3], 4: [1, 0], 11: [1, 3], 5: [2, 0], 10: [2, 3], 6: [3, 0], 7: [3, 1], 8: [3, 2], 9: [3, 3] },
}
const T3 = 1 / 3
const T6 = 2 / 3
export const EAST_CELL = {
  1: [[T3, 0], [T6, 0], [T6, T3], [T3, T3]], 2: [[0, 0], [T3, 0], [T3, T3]], 3: [[0, 0], [T3, T3], [0, T3]], 4: [[0, T3], [T3, T3], [T3, T6], [0, T6]],
  5: [[0, T6], [T3, T6], [0, 1]], 6: [[0, 1], [T3, T6], [T3, 1]], 7: [[T3, T6], [T6, T6], [T6, 1], [T3, 1]], 8: [[T6, T6], [T6, 1], [1, 1]],
  9: [[T6, T6], [1, T6], [1, 1]], 10: [[T6, T3], [1, T3], [1, T6], [T6, T6]], 11: [[1, 0], [1, T3], [T6, T3]], 12: [[T6, 0], [1, 0], [T6, T3]],
}

export const houseOf = (sign1, lagna1) => ((sign1 - lagna1 + 12) % 12) + 1
export const signOfHouse = (h, lagna1) => ((lagna1 - 1 + h - 1) % 12) + 1

/**
 * The cell polygon (chart px) of sign `sign1` in a chart of edge s and pad p; sh is the height edge, s but for a
 * Vargas double tile drawn to its span's rectangle (figure data-sh; issue U2-q2-3).
 */
export function cellPoly(style, sign1, lagna1, s, p, southVariant = 'regular', sh = s) {
  const P = ([u, v]) => [p + u * s, p + v * sh]
  if (style === 'north') return NORTH_HOUSES[houseOf(sign1, lagna1)].map((k) => P(NV[k]))
  if (style === 'east') return EAST_CELL[sign1].map(P)
  const [r, c] = SOUTH_CELL[southVariant][sign1]
  return [[c / 4, r / 4], [(c + 1) / 4, r / 4], [(c + 1) / 4, (r + 1) / 4], [c / 4, (r + 1) / 4]].map(P)
}

/** A convex polygon cut to the rectangle [x0, x1] × [y0, y1] (Sutherland–Hodgman), independent of the renderer's. */
export function clipPoly(poly, x0, y0, x1, y1) {
  let out = poly
  for (const [inside, cut] of [
    [(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]],
  ]) {
    const src = out
    out = []
    for (let i = 0; i < src.length; i++) {
      const a = src[(i + src.length - 1) % src.length]
      const b = src[i]
      if (inside(b)) {
        if (!inside(a)) out.push(cut(a, b))
        out.push(b)
      } else if (inside(a)) out.push(cut(a, b))
    }
  }
  return out
}

/** Two polygons' vertex sets equal to 0.01 px (order and duplicates aside). */
function sameVertices(a, b) {
  const key = (p) => [...new Set(p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`))].sort().join(' ')
  return key(a) === key(b)
}

/** Point in convex polygon (boundary counts as inside, with a small tolerance). */
export function inPoly(pt, poly, eps = 0.5) {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]
    const [x2, y2] = poly[(i + 1) % poly.length]
    const d = ((x2 - x1) * (pt[1] - y1) - (y2 - y1) * (pt[0] - x1)) / Math.hypot(x2 - x1, y2 - y1)
    if (Math.abs(d) <= eps) continue
    const sg = Math.sign(d)
    if (sign === 0) sign = sg
    else if (sg !== sign) return false
  }
  return true
}

const DEVA = '०१२३४५६७८९'
const toLatin = (t) => t.replace(/[०-९]/g, (c) => String(DEVA.indexOf(c)))

// North's sign numerals (DESIGN §4.2, U2 §2 North and §5 deviation 8), restated from the specs, independent of the
// renderer's: each starts at its house's `n` point (normalised to the chart edge) and `clearNumeral` pushes it from
// the cell's nearest vertex, in 0.25 px steps, until its box (half its advance across, 0.37 sn up and down), or the
// Moon's-sign ring (0.92 sn plus RING_INK), and an open lagna's dotted rule under it (C17) clear every edge of the cell
// by NUM_CLEAR. The text's y is its baseline, BASE_K sn under that centre, on the device grid.
const NORTH_N = {
  1: [0.5, 0.445], 2: [0.25, 0.205], 3: [0.205, 0.25], 4: [0.445, 0.5], 5: [0.205, 0.75], 6: [0.25, 0.795],
  7: [0.5, 0.555], 8: [0.75, 0.795], 9: [0.795, 0.75], 10: [0.555, 0.5], 11: [0.795, 0.25], 12: [0.75, 0.205],
}
const NUM_CLEAR = 2
const RING_K = 0.92
const RING_INK = 1
const NUM_HH = 0.37
const BASE_K = 0.364

/** The least inward distance from a numeral's box corners (or its ring, radius r) to the edges of its convex cell. */
function numClearance(poly, x, y, hw, hh, r) {
  const cx = poly.reduce((t, p) => t + p[0], 0) / poly.length
  const cy = poly.reduce((t, p) => t + p[1], 0) / poly.length
  const pts = r ? [[x, y]] : [[x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh], [x + hw, y + hh]]
  let m = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const ex = bx - ax
    const ey = by - ay
    const L = Math.hypot(ex, ey) || 1
    const sg = Math.sign(ex * (cy - ay) - ey * (cx - ax))
    for (const [px, py] of pts) m = Math.min(m, (sg * (ex * (py - ay) - ey * (px - ax))) / L)
  }
  return r ? m - r : m
}

/** A North numeral's centre after `clearNumeral` (DESIGN §4.2), its rule (`{ dy, hw }`) cleared with it where drawn. */
function northNumeral(poly, nx, ny, hw, hh, r, rule) {
  const V = poly.reduce((b, p) => (Math.hypot(p[0] - nx, p[1] - ny) < Math.hypot(b[0] - nx, b[1] - ny) ? p : b))
  const d0 = Math.hypot(nx - V[0], ny - V[1]) || 1
  const ux = (nx - V[0]) / d0
  const uy = (ny - V[1]) / d0
  const clear = (x, y) => Math.min(numClearance(poly, x, y, hw, hh, r), rule ? numClearance(poly, x, y + rule.dy, rule.hw, 0.5, 0) : Infinity)
  let best = [nx, ny]
  let bc = clear(nx, ny)
  for (let d = d0; bc < NUM_CLEAR && d < d0 + 40; d += 0.25) {
    const c = clear(V[0] + ux * d, V[1] + uy * d)
    if (c > bc) {
      bc = c
      best = [V[0] + ux * d, V[1] + uy * d]
    }
  }
  return best
}

/**
 * South's lagna marker as drawn (DESIGN §4.2, U2 §2 South), per `display.south.lagnaMarker`: the corner slash's two
 * lines across the cell's top-left corner at d = 0.20 and 0.27 of its shorter side, the full diagonal `/` from the
 * bottom-left corner to the top-right (display §5.3, SCOPE C100), or none; each end ½ px inside the cell's lines, and
 * every coordinate rounded to 0.01 px as the renderer writes it.
 */
function southMarker(marker, sign1, variant, s, sh, pad) {
  const [row, col] = SOUTH_CELL[variant][sign1]
  const cs = s / 4
  const ch = sh / 4
  const cm = Math.min(cs, ch)
  const x0 = pad + col * cs
  const y0 = pad + row * ch
  const r2 = (v) => Math.round(v * 100) / 100
  const lines = marker === 'corner-slash' ? [0.2 * cm, 0.27 * cm].map((d) => [x0 + d, y0 + 0.5, x0 + 0.5, y0 + d]) : marker === 'full-diagonal' ? [[x0 + 0.5, y0 + ch - 0.5, x0 + cs - 0.5, y0 + 0.5]] : []
  return lines.map((l) => l.map(r2))
}

/** In the page: everything the checks need from one rendered chart figure. */
function readFigures() {
  const out = []
  for (const f of document.querySelectorAll('figure.chart[data-varga]')) {
    if (!f.getClientRects().length || f.querySelector('g.av-numbers') || !f.querySelector('svg.chart-svg')) continue
    const svg = f.querySelector('svg.chart-svg')
    const sb = svg.getBoundingClientRect()
    const reg = window.__chartVerify?.charts?.[f.getAttribute('data-verify')] ?? null
    const texts = [...svg.querySelectorAll('text, tspan')].filter((t) => (t.textContent ?? '').trim())
    const minFont = texts.reduce((m, t) => {
      const ctm = t.getScreenCTM()
      const scale = ctm ? Math.hypot(ctm.a, ctm.b) : 1
      return Math.min(m, parseFloat(getComputedStyle(t).fontSize) * scale)
    }, Infinity)
    const minText = texts.find((t) => {
      const ctm = t.getScreenCTM()
      return parseFloat(getComputedStyle(t).fontSize) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1) === minFont
    })
    const widthOff = []
    for (const t of svg.querySelectorAll('text[data-w]')) {
      if (t.querySelector('tspan')) continue
      const d = t.getComputedTextLength() - Number(t.getAttribute('data-w'))
      if (Math.abs(d) > 0.3) widthOff.push(`"${t.textContent}" ${t.getComputedTextLength().toFixed(2)} vs ${t.getAttribute('data-w')}`)
    }
    const cs = (el) => (el ? getComputedStyle(el) : null)
    const ortho = svg.querySelectorAll('path.ortho')
    const diag = svg.querySelectorAll('path.diag')
    const strokes = [...ortho, ...diag, ...svg.querySelectorAll('.frame')].map((el) => ({ w: cs(el).strokeWidth, ve: cs(el).vectorEffect, sr: cs(el).shapeRendering, cls: el.getAttribute('class') }))
    // the knock-out: no drawn glyph carries a stroke; the hatch layer is masked by a copy of every token text
    const stroked = texts.filter((t) => !t.closest('mask') && cs(t).stroke !== 'none' && parseFloat(cs(t).strokeWidth) > 0).map((t) => `${t.getAttribute('class') ?? t.tagName} "${t.textContent}" ${cs(t).stroke}`)
    const hatches = svg.querySelector('g.hatches')
    const maskId = /url\(#([^)]+)\)/.exec(hatches?.getAttribute('mask') ?? '')?.[1] ?? null
    const mask = maskId ? svg.querySelector(`mask[id="${maskId}"]`) : null
    // the knock-out windows (issues U2-w2r-2, -10): the mask's white ground, then clean rects and the Moon ring's disc;
    // every drawn token, numeral and furniture text's ink (its advance box across, the face's measured ink up and down)
    // inside one window, so the hatch never runs between the letters of a row or through their counters
    const koShapes = mask ? [...mask.children].slice(1) : []
    const koRects = koShapes.filter((e) => e.tagName === 'rect').map((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k))))
    const koCanvas = document.createElement('canvas').getContext('2d')
    const inkBox = (t) => {
      const b = t.getBBox()
      const st = getComputedStyle(t)
      koCanvas.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      const m = koCanvas.measureText(t.textContent ?? '')
      const y = Number(t.getAttribute('y'))
      return [b.x, y - m.actualBoundingBoxAscent, b.x + b.width, y + m.actualBoundingBoxDescent]
    }
    let koMargin = Infinity
    const koMiss = []
    for (const t of svg.querySelectorAll('g.labels text:not(.more-t), g.sign-text text.sign-num, g.sign-text text.sabbr, g.sign-text text.bnum')) {
      if (!(t.textContent ?? '').trim()) continue
      const b = inkBox(t)
      const m = Math.max(...koRects.map(([x, y, w, h]) => Math.min(b[0] - x, b[1] - y, x + w - b[2], y + h - b[3])), -Infinity)
      koMargin = Math.min(koMargin, m)
      if (m < 0) koMiss.push(`${t.getAttribute('class')} "${t.textContent}" ${m.toFixed(2)} px`)
    }
    // the Lagna lines and the text (U2 §5 deviation 24): where a line's stroke meets a text's ink, a window of the line's
    // own mask holds that ink (South's full diagonal, cut round the text it crosses); a line with no mask meets none.
    // The stroke is the centre segment against the ink grown by the stroke's half (Liang–Barsky), never narrower.
    const meets = ([x1, y1, x2, y2], half, [bx0, by0, bx1, by1]) => {
      let t0 = 0
      let t1 = 1
      for (const [p, q] of [[x1 - x2, x1 - bx0 + half], [x2 - x1, bx1 + half - x1], [y1 - y2, y1 - by0 + half], [y2 - y1, by1 + half - y1]]) {
        if (p === 0) {
          if (q < 0) return false
          continue
        }
        if (p < 0) t0 = Math.max(t0, q / p)
        else t1 = Math.min(t1, q / p)
        if (t0 > t1) return false
      }
      return true
    }
    const lagnaCut = { crossed: 0, bad: [] }
    for (const l of svg.querySelectorAll('line.lagna-mark')) {
      const seg = ['x1', 'y1', 'x2', 'y2'].map((k) => Number(l.getAttribute(k)))
      const half = parseFloat(getComputedStyle(l).strokeWidth) / 2 || 0
      const id = /url\(#([^)]+)\)/.exec(l.getAttribute('mask') ?? '')?.[1] ?? null
      const lm = id ? svg.querySelector(`mask[id="${id}"]`) : null
      const wins = lm ? [...lm.children].slice(1).filter((e) => e.tagName === 'rect').map((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k)))) : []
      for (const t of svg.querySelectorAll('g.labels text:not(.more-t), g.sign-text text.sign-num, g.sign-text text.sabbr, g.sign-text text.bnum')) {
        if (!(t.textContent ?? '').trim()) continue
        const b = inkBox(t)
        if (!meets(seg, half, b)) continue
        lagnaCut.crossed++
        if (!wins.some(([x, y, w, h]) => b[0] >= x && b[1] >= y && b[2] <= x + w && b[3] <= y + h)) lagnaCut.bad.push(`${id ? 'masked' : 'unmasked'} line (${seg.join(',')}) through ${t.getAttribute('class')} "${t.textContent}"`)
      }
    }
    const frameEl = svg.querySelector('rect.frame')
    // the chart's ground as drawn (its geometry after CSS: a stylesheet's `height` on the rect counts), and the frame's
    // centre lines in page px, for a Vargas tile with its cell: a double tile stands on its row partners' lines
    const bgEl = svg.querySelector('rect.chart-bg')
    const bgBox = bgEl ? bgEl.getBBox() : null
    const cellEl = f.closest('.vcell')
    const cellBox = cellEl?.getBoundingClientRect()
    const line = frameEl
      ? (() => {
          const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(frameEl.getAttribute(k)))
          return { l: sb.left + x, t: sb.top + y, r: sb.left + x + w, b: sb.top + y + h }
        })()
      : null
    // the same centre lines where the browser paints them, in device px (QA coh-q3: a layout position is not what is
    // painted). An <svg> is painted on its border box snapped to the device grid, its viewBox scaled onto that box
    // (Chromium SVGRootPainter: each edge rounded to a device pixel), so a line at viewBox x is painted at
    // round(left · dpr) + x · (round(right · dpr) − round(left · dpr)) / viewBox width
    const dpr = window.devicePixelRatio || 1
    const paint = frameEl
      ? (() => {
          const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(frameEl.getAttribute(k)))
          const vb = svg.viewBox.baseVal
          const [L, R, T, B] = [sb.left, sb.right, sb.top, sb.bottom].map((v) => Math.round(v * dpr))
          const kx = vb && vb.width > 0 ? (R - L) / vb.width : dpr
          const ky = vb && vb.height > 0 ? (B - T) / vb.height : dpr
          return { l: L + x * kx, t: T + y * ky, r: L + (x + w) * kx, b: T + (y + h) * ky, dpr }
        })()
      : null
    // the card heading's key and IAST name (`D1  Rāśi`): the gap between the two boxes (DESIGN §5: 2 + a space + 2)
    // every rule under an abbreviation (the lagna lord's, a dotted underline in its slot) against the glyph's own ink:
    // Chromium's metrics of the drawn run in its computed face (a Devanagari ु / ू and a Latin descender hang below the
    // line; issue U2-qa1-1)
    const ink = document.createElement('canvas').getContext('2d')
    const rules = [...svg.querySelectorAll('g.lbl')].flatMap((g) => {
      const t = g.querySelector('text.lbl-text')
      const l = g.querySelector('line.ll, line.vu')
      if (!t || !l || !ink) return []
      const st = getComputedStyle(t)
      ink.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      const m = ink.measureText(t.textContent ?? '')
      const foot = Number(t.getAttribute('y')) + m.actualBoundingBoxDescent
      const top = Number(l.getAttribute('y1')) - parseFloat(getComputedStyle(l).strokeWidth) / 2
      return [{ text: t.textContent, cls: l.getAttribute('class'), gap: top - foot }]
    })
    // every marker run (R / C after its token, QA U2-q1 item 2): its baseline against its token's, both sizes, its script,
    // and for a Devanagari run both headlines (Chromium's ascent of व, a letter with nothing above its headline, in each
    // run's computed face). Its letters one by one: a tspan.vy is an open letter (unknown time), its fill against the run's
    const headOf = (st) => {
      ink.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      return ink.measureText('व').actualBoundingBoxAscent
    }
    const marks = [...svg.querySelectorAll('g.lbl')].flatMap((g) => {
      const m = g.querySelector('text.mk')
      const t = g.querySelector('text.lbl-text')
      if (!m || !t || !ink) return []
      const ms = getComputedStyle(m)
      const ts = getComputedStyle(t)
      const deva = /[\u0900-\u097f]/.test(m.textContent ?? '')
      return [
        {
          id: g.getAttribute('data-id'),
          tok: t.textContent,
          mk: m.textContent,
          base: Number(t.getAttribute('y')),
          y: Number(m.getAttribute('y')),
          ab: parseFloat(ts.fontSize),
          size: parseFloat(ms.fontSize),
          deva,
          headTok: deva ? headOf(ts) : null,
          headMk: deva ? headOf(ms) : null,
          grey: m.classList.contains('vy'),
          fill: ms.fill,
          parts: [...m.querySelectorAll('tspan')].map((sp) => ({ text: sp.textContent, vy: sp.classList.contains('vy'), fill: getComputedStyle(sp).fill })),
        },
      ]
    })
    const vb = f.querySelector('.chart-h .vname > b')
    const vn = vb ? f.querySelector('.chart-h .vname > span[lang="sa-Latn"]') : null
    const headGap = vb && vn ? vn.getBoundingClientRect().left - vb.getBoundingClientRect().right : null
    // the heading name's baseline (page px), whatever its markup (ChartView's own name, or a view's heading node: the
    // Overview D1 card's name group, the chips-mode name): a zero-size inline-block set on the name's line sits with its
    // bottom on the baseline; it is taken out in the same task, before React can render
    const r1 = f.querySelector('.chart-h .r1')
    const nameEl = [...f.querySelectorAll('.chart-h .r1 .vname span[lang="sa-Latn"]')].find((el) => !el.closest('.vchips, button') && el.getClientRects().length)
    const headBase = (() => {
      if (!r1 || !nameEl) return null
      const base = () => {
        const probe = document.createElement('span')
        probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
        nameEl.prepend(probe)
        const at = probe.getBoundingClientRect().bottom
        probe.remove()
        return at
      }
      const y = base()
      // the same baseline with the name's gloss drawn and not (QA coh-q2: a host hiding the gloss for room moved its
      // heading 0.5 px; chart.css gives a glossed name the gloss's line box). The gloss is toggled and restored in this
      // task, so nothing paints
      const gloss = nameEl.nextElementSibling?.classList.contains('deva') ? nameEl.nextElementSibling : null
      let glossShift = null
      if (gloss) {
        const was = gloss.style.display
        const drawn = getComputedStyle(gloss).display !== 'none'
        gloss.style.display = drawn ? 'none' : 'inline'
        glossShift = { drawn, d: base() - y }
        gloss.style.display = was
      }
      return { y, r1: r1.getBoundingClientRect().top, name: nameEl.textContent, glossShift }
    })()
    // every Devanagari run in the figure (an SVG token, numeral or furniture text, a tspan, the heading, the caption and
    // its table) sits under lang="sa-Deva" (issue U2-f2-8): the shaper's face choice and the screen reader's voice. An
    // element's own text nodes only, so a Latin text holding a Devanagari tspan is judged by the tspan
    const devaRuns = [...f.querySelectorAll('*')].filter((el) => [...el.childNodes].some((c) => c.nodeType === 3 && /[\u0900-\u097f]/.test(c.data)))
    out.push({
      varga: f.getAttribute('data-varga'),
      id: f.getAttribute('data-chart-id'),
      from: f.getAttribute('data-from') ?? 'lagna',
      style: (f.className.match(/chart-(north|south|east)/) ?? [])[1] ?? null,
      compact: f.classList.contains('compact'),
      s: Number(f.getAttribute('data-s')),
      // the size class the scene drew (XS S M L XL)
      sc: f.getAttribute('data-sc'),
      marks,
      // the height edge: s but for a double varga tile drawn to its span's rectangle (issue U2-q2-3)
      sh: Number(f.getAttribute('data-sh')) || Number(f.getAttribute('data-s')),
      pad: Number(f.getAttribute('data-pad')),
      dpr: Number(f.getAttribute('data-dpr')) || window.devicePixelRatio,
      svgW: sb.width,
      svgH: sb.height,
      reg,
      // each token's glyphs (SCOPE C84): its texts' ink (the advance across, the face's measured ink up and down, as the
      // knock-out check reads it), its arrow and its rules with their strokes; never its hit rect, pill or ring
      labels: [...svg.querySelectorAll('g.lbl')].map((g) => {
        const boxes = [...g.querySelectorAll('text')].filter((t) => (t.textContent ?? '').trim()).map(inkBox)
        for (const el of g.querySelectorAll('path, line')) {
          const b = el.getBBox()
          const half = parseFloat(getComputedStyle(el).strokeWidth) / 2 || 0
          boxes.push([b.x - half, b.y - half, b.x + b.width + half, b.y + b.height + half])
        }
        const [x0, y0, x1, y1] = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...boxes.map((b) => b[i])))
        return { kind: g.getAttribute('data-kind'), point: g.getAttribute('data-point'), x: x0, y: y0, w: x1 - x0, h: y1 - y0, ring: !!g.querySelector('circle') }
      }),
      chips: svg.querySelectorAll('g.badge-btn').length,
      hidden: [...svg.querySelectorAll('g.badge-btn')].flatMap((g) => (g.getAttribute('data-hidden') ?? '').split(' ').filter(Boolean)),
      // a NaN coordinate is dropped by the browser (and logged): the element silently vanishes
      nan: [...svg.querySelectorAll('*')].filter((el) => [...el.attributes].some((a) => /NaN/.test(a.value))).map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''}`),
      nums: [...svg.querySelectorAll('text.sign-num')].map((t) => ({ x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')), text: t.textContent, size: parseFloat(t.style.fontSize), w: Number(t.getAttribute('data-w')) })),
      // the dotted rules under numbers counted from an open lagna (C17) and the Moon's-sign ring: North's numeral anchors
      numRules: [...svg.querySelectorAll('line.num-vu')].map((l) => ['x1', 'x2', 'y1'].map((k) => Number(l.getAttribute(k)))),
      ring: (() => {
        const c = svg.querySelector('circle.cring')
        return c ? { cx: Number(c.getAttribute('cx')), cy: Number(c.getAttribute('cy')) } : null
      })(),
      slash: [...svg.querySelectorAll('line.lagna-mark')].map((l) => ['x1', 'y1', 'x2', 'y2'].map((k) => Number(l.getAttribute(k)))),
      edge: svg.querySelector('polygon.lagna-edge')?.getAttribute('points') ?? null,
      rings: svg.querySelectorAll('circle.cring').length,
      circles: [...svg.querySelectorAll('circle:not(.cring):not(.halo):not(.pat-dot)')].filter((c) => !c.closest('mask')).length,
      texts: texts.length,
      minFont,
      minText: minText ? `${minText.getAttribute('class') ?? minText.tagName} "${minText.textContent}"` : '',
      dominant: f.querySelectorAll('[dominant-baseline]').length,
      widthOff,
      ortho: ortho.length,
      diag: diag.length,
      strokes,
      stroked,
      mask: !!mask,
      maskTexts: mask ? mask.querySelectorAll('text, path').length : -1,
      koOther: koShapes.filter((e) => e.tagName !== 'rect' && e.tagName !== 'circle').map((e) => e.tagName),
      koMiss,
      koMargin,
      lagnaCut,
      frame: frameEl ? ['x', 'y', 'width', 'height'].map((k) => Number(frameEl.getAttribute(k))) : null,
      bg: bgBox ? [bgBox.x, bgBox.y, bgBox.width, bgBox.height] : null,
      line,
      paint,
      cell:
        cellEl && cellBox
          ? { grid: [...document.querySelectorAll('.vgrid')].indexOf(cellEl.parentElement), double: cellEl.classList.contains('is-double'), end: cellEl.getAttribute('data-align') === 'end', varga: cellEl.getAttribute('data-varga-cell'), top: cellBox.top, bottom: cellBox.bottom, left: cellBox.left, right: cellBox.right }
          : null,
      stops: svg.querySelectorAll('[tabindex="0"]').length,
      hits: svg.querySelectorAll('polygon.cell-hit').length,
      headGap,
      headBase,
      deva: devaRuns.length,
      devaOff: devaRuns.filter((el) => el.closest('[lang]')?.getAttribute('lang') !== 'sa-Deva').map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''} "${el.textContent}" lang=${el.closest('[lang]')?.getAttribute('lang') ?? 'none'}`),
      head: vb ? `${vb.textContent}|${vn?.textContent ?? ''}` : null,
      // the heading's key, the South / East centre's, and the chart's own natal Moon token (the Candra lagna's key)
      key: vb ? vb.textContent : null,
      ctrKey: svg.querySelector('text.ctr-key')?.textContent ?? null,
      moonTok: svg.querySelector('g.lbl[data-kind="natal"][data-point="Mo"] text.lbl-text')?.textContent ?? null,
      rules,
      // the heading's scheme note is fitted by whole segments, never cut (issue U2-qa1-3)
      note: (() => {
        const n = f.querySelector('.chart-h .h-note')
        if (!n) return null
        const r1 = n.parentElement.getBoundingClientRect()
        const b = n.getBoundingClientRect()
        return { text: n.textContent, full: n.getAttribute('title') ?? '', fit: n.getAttribute('data-fit'), inside: b.left >= r1.left - 0.5 && b.right <= r1.right + 0.5, cut: n.scrollWidth > n.clientWidth + 0.5, ellipsis: getComputedStyle(n).textOverflow === 'ellipsis' }
      })(),
      // "varies with birth time" marks (unknown time only)
      varies: svg.querySelectorAll('g.lbl.varies, .vy, line.vu, line.mu').length + f.querySelectorAll('.chart-h .vy, .ct-tok.vy').length,
    })
  }
  return out
}

/** Verify every chart on screen against the engine and DESIGN §4. */
export async function verifyCharts(ctx, context) {
  const { page, engine } = ctx
  await page.evaluate(() => document.fonts.ready)
  const figs = await page.evaluate(readFigures)
  if (!engine) {
    ctx.fail(`${context}: no engine result to compare with`)
    return
  }
  const south = await page.evaluate(async () => (await window.jyotish.getSettings())?.value?.display?.south ?? { variant: 'regular', lagnaMarker: 'corner-slash' })
  let n = 0
  let bad = 0
  let rules = 0
  let minRule = Infinity
  let koMargin = Infinity
  let deva = 0
  // what the geometry checks measured (SCOPE C83: a reported line states what was checked): North numerals and their
  // largest offset from the anchor, South markers held to their ends, texts a Lagna line crosses (each in its window)
  const geo = { nums: 0, numOff: 0, marks: 0, crossed: 0 }
  const notes = []
  // the marker runs held to their rise (QA U2-q1 item 2): per rule, and the closest Devanagari headline step
  const markRule = { sup: 0, cap: 0, deva: 0 }
  let headMin = Infinity
  const keys = new Set()
  const fail = (m) => {
    bad += 1
    ctx.fail(`${context} ${m}`)
  }
  for (const f of figs) {
    const vc = f.varga === 'D1' || f.from === 'moon' ? null : engine.vargas.charts[f.varga]
    if (f.varga !== 'D1' && f.from !== 'moon' && !vc) continue
    const signOf = (p) => {
      if (!vc) return (p === 'As' ? engine.lagna.sign : engine.bodies[p].sign) + 1
      const pos = vc.positions[p]
      return pos ? pos.sign + 1 : null
    }
    const lagna1 = f.from === 'moon' ? engine.bodies.Mo.sign + 1 : vc ? vc.lagnaSign + 1 : engine.lagna.sign + 1
    const tag = `${f.id} (${f.style}, s=${f.sh !== f.s ? `${f.s}×${f.sh}` : f.s})`
    // the drawing's own size: never CSS-scaled (DESIGN §4.1); a double varga tile is the rectangle s × sh (U2-q2-3)
    if (Math.abs(f.svgW - (f.s + 2 * f.pad)) > 0.01 || Math.abs(f.svgH - (f.sh + 2 * f.pad)) > 0.01) fail(`${tag}: drawn ${f.svgW}×${f.svgH}, expected ${f.s + 2 * f.pad}×${f.sh + 2 * f.pad} (scaled by CSS)`)
    if (f.sh !== f.s && !f.id?.startsWith('vg-')) fail(`${tag}: a rectangular drawing outside a Vargas double tile`)
    // the ground fills the drawing's rectangle, s × sh at the pad, under the frame on every side (issue U2-q3-n1: drawn
    // s × s, a double tile taller than wide showed the canvas's ground in a band inside the bottom of its frame)
    if (!f.bg || [f.pad, f.pad, f.s, f.sh].some((v, i) => Math.abs(f.bg[i] - v) > 0.01)) fail(`${tag}: the chart's ground is ${f.bg ? f.bg.map((v) => +v.toFixed(2)).join(' ') : 'missing'}, not the drawing's ${f.pad} ${f.pad} ${f.s} ${f.sh}`)
    if (!f.reg) fail(`${tag}: no verify() record`)
    else if (f.reg.problems.length) fail(`${tag}: verify() ${f.reg.problems.join('; ')}`)
    // a compact chart whose chart is not whole at its fit edge (ChartView `onFit` false: a crowded cell, U2.md §6) is its
    // host's to draw at an edge where it is whole: the Vargas grid's one edge (U8.md §3), and (issue U2-f2-5) the Home
    // brief's and the intake preview's grown edge; left at the edge where it is not whole it shows a chip
    const vgTile = f.id?.startsWith('vg-') === true
    // every compact chart is judged (issue U2-q2-5): at its own edge (`fitEdge`, the intake preview's 204) or through
    // `onFit`; an unjudged one (fit null: drawn off its fit edge with no `onFit`) could ship the 9 px rung unreported
    if (f.compact && f.reg && f.reg.fit === null) fail(`${tag}: a compact chart not judged at its own edge (fit null): its host must pass \`fitEdge\` and \`onFit\`, and draw it at an edge where it is whole when false`)
    // Every compact chart draws every body at its class's own type where it is drawn (the registry's `whole`: no chip,
    // no protected token without room, no crowded 9 px type). Updated (round U2-f4) from "onFit false: drawn at s ≥ 411"
    // for every host: the requirement is the whole drawing; a picture with no grid (the Home brief, the intake preview)
    // meets it at a grown edge (every seeded D1 is whole at 260, DPR 1 and 2, U2.md §6). Updated again (Wave 2A U2-f3)
    // from "a Vargas tile with onFit false drawn under 411 px: the grid must draw it double": that was the double tile's
    // policy, retired by the grid's one edge (U8.md §3, U8a's `checkEdge` holds the search: every tile at the least edge
    // where all are whole, its fit judged there). Under the double layout every case it failed fails here too (a tile
    // not whole at 202 and drawn there is not whole where it is drawn); under the one edge it failed a tile judged at a
    // probe edge while drawn whole at the grid's edge. The check is the drawing on screen, so an edge where the chart is
    // still not whole fails as before.
    if (f.compact && f.reg && f.reg.whole !== true) fail(`${tag}: not every body at its class's own type where it is drawn (s=${f.s}${f.chips ? `, ${f.chips} overflow chip(s)` : ''}${f.reg.fit === false ? '; not whole at its fit edge either' : ''}): its host must draw it at an edge where it is whole (the Vargas grid's one edge, a picture's grown edge), never a chip or a smaller type`)
    else if (f.chips) fail(`${tag}: ${f.chips} overflow chip(s)`)
    // a tile drawn double (a cell spanning two tracks, `.vcell.is-double`) is one that needs it: its fit, judged at the
    // tile edge whatever edge it is drawn at, is false. Updated (Wave 2A U2-f3) from "s > 404": the grid's one edge
    // draws every tile one track wide at an edge that may rise above the floor, so the double is named by its cell
    if (vgTile && f.cell?.double && f.reg?.fit === true) fail(`${tag}: drawn double (s=${f.s}) though its chart is whole at its fit edge`)
    const seen = new Set()
    for (const l of f.labels) {
      if (l.kind !== 'natal' || !POINTS.includes(l.point)) continue
      seen.add(l.point)
      const sg = signOf(l.point)
      const poly = cellPoly(f.style, sg, lagna1, f.s, f.pad, south.variant, f.sh)
      n += 1
      const c = [l.x + l.w / 2, l.y + l.h / 2]
      if (!inPoly(c, poly)) fail(`${tag}: ${l.point} (sign ${sg}) drawn at (${c[0].toFixed(1)},${c[1].toFixed(1)}) outside its ${f.style} cell`)
      if (l.x < f.pad || l.y < f.pad || l.x + l.w > f.pad + f.s || l.y + l.h > f.pad + f.sh) fail(`${tag}: ${l.point} box leaves the chart square`)
    }
    if (f.nan.length) fail(`${tag}: NaN attribute on ${f.nan.slice(0, 4).join(', ')}`)
    // a token folded into a chip is already reported (the chip); one that is neither drawn nor folded is lost. Under an
    // unknown birth time the Candra lagna chart has no As (its sign is any of the twelve over the day; U2.md §2), and
    // draws none
    const noAs = f.from === 'moon' && !!engine.indeterminate
    const missing = POINTS.filter((p) => signOf(p) !== null && !seen.has(p) && !f.hidden.includes(p) && !(noAs && p === 'As'))
    if (missing.length) fail(`${tag}: not drawn: ${missing.join(' ')}`)
    if (noAs && (seen.has('As') || f.hidden.includes('As'))) fail(`${tag}: the Candra lagna chart of an unknown birth time draws the As`)
    if (f.labels.some((l) => l.kind === 'transit' && l.ring)) fail(`${tag}: a transit token carries a ring (D26: the ring is the Moon's sign only)`)
    if (f.circles) fail(`${tag}: ${f.circles} circle(s) other than the Moon ring`)
    if (f.rings > (f.style === 'north' && f.from !== 'moon' ? 1 : 0)) fail(`${tag}: ${f.rings} Moon rings`)
    if (f.style === 'north') {
      // each sign's number at its house's anchor at the drawn size (SCOPE C84: within 0.6 px, as main's display §5 check;
      // the anchor is DESIGN §4.2's `n` after `clearNumeral`, with the C17 rule where one is drawn, so no wider bound)
      const signs = f.nums.map((t) => Number(toLatin(t.text)))
      if (f.nums.length !== 12 || new Set(signs).size !== 12 || signs.some((g) => !(g >= 1 && g <= 12))) fail(`${tag}: sign numbers ${signs.join(' ')}, expected 1 … 12 once each`)
      const moon1 = signOf('Mo')
      for (const t of f.nums) {
        const sign = Number(toLatin(t.text))
        if (!(sign >= 1 && sign <= 12)) continue
        const h = houseOf(sign, lagna1)
        const ringed = f.ring !== null && sign === moon1
        const ruleLine = f.numRules.find(([x1, x2, y]) => x1 >= t.x - t.w / 2 - 0.5 && x2 <= t.x + t.w / 2 + 0.5 && y > t.y && y < t.y + t.size)
        const rule = ruleLine && !ringed ? { dy: BASE_K * t.size + 0.5 / Math.max(1, f.dpr) + (ruleLine[2] - t.y), hw: t.w / 2 } : null
        const poly = cellPoly('north', sign, lagna1, f.s, f.pad, 'regular', f.sh)
        const [ex, ey] = northNumeral(poly, f.pad + NORTH_N[h][0] * f.s, f.pad + NORTH_N[h][1] * f.sh, t.w / 2, NUM_HH * t.size, ringed ? RING_K * t.size + RING_INK : 0, rule)
        const eBase = Math.round((ey + BASE_K * t.size) * f.dpr) / f.dpr
        geo.nums++
        geo.numOff = Math.max(geo.numOff, Math.abs(t.x - ex), Math.abs(t.y - eBase))
        if (Math.abs(t.x - ex) > 0.6 || Math.abs(t.y - eBase) > 0.6) fail(`${tag}: sign number "${t.text}" at (${t.x.toFixed(2)},${t.y.toFixed(2)}), its anchor in house ${h} (${ex.toFixed(2)},${eBase.toFixed(2)})${rule ? ' with its rule' : ''} (DESIGN §4.2)`)
        if (ringed && (Math.abs(f.ring.cx - ex) > 0.6 || Math.abs(f.ring.cy - ey) > 0.6)) fail(`${tag}: the Moon's-sign ring at (${f.ring.cx},${f.ring.cy}), its numeral's anchor (${ex.toFixed(2)},${ey.toFixed(2)})`)
      }
      if (f.slash.length !== 2) fail(`${tag}: ${f.slash.length} lagna bars, expected 2`)
    }
    if (f.style === 'south') {
      // the marker's exact ends for its setting (SCOPE C84), at the drawn size
      const want = southMarker(south.lagnaMarker, lagna1, south.variant, f.s, f.sh, f.pad)
      if (f.slash.length !== want.length || f.slash.some((l, i) => l.some((v, j) => Math.abs(v - want[i][j]) > 1e-6))) {
        fail(`${tag}: lagna marker ${JSON.stringify(f.slash)}, expected ${JSON.stringify(want)} (${south.lagnaMarker}, ${SIGN_EN[lagna1 - 1]})`)
      } else geo.marks++
    }
    geo.crossed += f.lagnaCut.crossed
    if (f.lagnaCut.bad.length) fail(`${tag}: ${f.lagnaCut.bad.length} text(s) struck through by a Lagna line (U2 §5 deviation 24): ${f.lagnaCut.bad.slice(0, 3).join('; ')}`)
    if (f.style === 'east') {
      // the lagna cell cut to the frame's centre line (the frame is drawn on the cells' own square, snapped)
      const [fx, fy, fw, fh] = f.frame ?? [f.pad, f.pad, f.s, f.sh]
      const cell = clipPoly(cellPoly('east', lagna1, lagna1, f.s, f.pad, 'regular', f.sh), fx, fy, fx + fw, fy + fh)
      const pts = (f.edge ?? '').split(' ').filter(Boolean).map((q) => q.split(',').map(Number))
      if (!sameVertices(pts, cell)) fail(`${tag}: lagna edge "${f.edge}" is not the ${SIGN_EN[lagna1 - 1]} cell cut to the frame`)
    }
    if (f.stroked.length) fail(`${tag}: ${f.stroked.length} glyph(s) carry a stroke (the knock-out is the hatch mask): ${f.stroked.slice(0, 3).join('; ')}`)
    // updated (issues U2-w2r-2, -10): the mask held a stroked copy of every glyph, which let the hatch run between the
    // letters of a row and in their counters; it now holds clean windows, so it must hold no glyph copy at all and
    // every drawn text must lie inside one of its windows
    if (!f.mask || f.maskTexts !== 0 || f.koOther.length) fail(`${tag}: the hatch layer's knock-out mask ${f.mask ? `holds ${f.maskTexts} glyph or path copies and ${f.koOther.join(', ') || 'no'} other shapes (clean windows only)` : 'is missing'}`)
    if (f.koMiss.length) fail(`${tag}: ${f.koMiss.length} text(s) reach outside every knock-out window: ${f.koMiss.slice(0, 4).join('; ')}`)
    if (Number.isFinite(f.koMargin)) koMargin = Math.min(koMargin, f.koMargin)
    if (f.hits && f.stops !== 1) fail(`${tag}: ${f.stops} tab stops in the chart (one roving stop)`)
    // Updated (INT-R w2a): the floor was 9 px at DPR 2 (D26's chart rung); SCOPE I4 puts data text at 10 px with no
    // exceptions, and the chart draws at MIN_CHART_FONT 10 at every DPR (U2), so 10 holds at both
    const min = 10
    if (f.minFont < min - 0.01) fail(`${tag}: smallest text ${f.minFont} px (${f.minText}), minimum ${min}`)
    if (f.dominant) fail(`${tag}: ${f.dominant} element(s) with a dominant-baseline attribute`)
    if (f.devaOff.length) fail(`${tag}: ${f.devaOff.length} of ${f.deva} Devanagari run(s) not under lang="sa-Deva": ${f.devaOff.slice(0, 4).join('; ')}`)
    deva += f.deva
    if (f.widthOff.length) fail(`${tag}: rendered advance differs from the packer's data-w: ${f.widthOff.slice(0, 4).join('; ')}`)
    if (f.ortho > 1 || f.diag > 1 || f.ortho + f.diag === 0) fail(`${tag}: ${f.ortho} ortho and ${f.diag} diagonal paths (one of each at most)`)
    // a flex box drops a plain space between its items: the heading must still read `D1  Rāśi` (issue U2-r2-1)
    if (f.head && !(f.headGap >= 7)) fail(`${tag}: heading "${f.head}" has ${f.headGap?.toFixed(2)} px between the key and the name (a space is ≥ 7)`)
    // the key the heading and the South / East centre write: a varga's code (Latin in every script), or for the Candra
    // lagna the Moon's code exactly as the chart's own Moon token writes it (issue cohesion-terms: the Devanagari card
    // read `Mo Candra lagna` over its चं token)
    const keyWant = f.from === 'moon' ? f.moonTok : f.varga
    for (const [where, k] of [['heading', f.key], ['centre', f.ctrKey]]) {
      if (k !== null && keyWant !== null && k !== keyWant) fail(`${tag}: the ${where} key "${k}" is not ${f.from === 'moon' ? `the chart's Moon token "${keyWant}"` : `the varga's code "${keyWant}"`}`)
    }
    if (f.from === 'moon' && (f.key !== null || f.ctrKey !== null)) keys.add(`${f.style} Candra ${[f.key, f.ctrKey].filter((k) => k !== null).join(' / ')}`)
    if (!engine.indeterminate && f.varies) fail(`${tag}: ${f.varies} "varies with birth time" mark(s) on a chart whose time is known`)
    // every marker run rises by its class's rule (QA U2-q1 item 2; DESIGN §4.3, layout.ts): a superscript from M up and
    // a Devanagari run in every class (superscriptMarks), a Latin run at XS and S raised to its token's cap line; the
    // baseline snapped to the device grid as the scene snaps it, so to 0.01 px. A Devanagari run's headline stands at
    // least DEVA_HEAD_STEP above its token's (letters joined along one headline read as one word, issue U2-w2c-1)
    for (const mk of f.marks) {
      const sup = mk.deva || !(f.sc === 'XS' || f.sc === 'S')
      const rise = sup ? SUP_RISE * mk.ab : Math.max(1, CAP_H * (mk.ab - mk.size))
      const want = Math.round((mk.base - rise) * f.dpr) / f.dpr
      const at = `${tag} ${f.sc} ${mk.tok}${mk.mk}`
      if (Math.abs(mk.y - want) > 0.01) fail(`${at}: the marker run's baseline at ${mk.y} (${(mk.base - mk.y).toFixed(2)} px above its token's ${mk.base}), not ${want} (${sup ? `SUP_RISE · ${mk.ab}` : `baselineRise(${mk.ab}, ${mk.size})`}${mk.deva ? ', a Devanagari run' : ''})`)
      if (mk.size < 10 - 0.01 || mk.size > mk.ab + 0.01) fail(`${at}: the marker run at ${mk.size} px beside a ${mk.ab} px token (10 px to the token's size)`)
      if (mk.deva) {
        const gap = mk.base - mk.headTok - (mk.y - mk.headMk)
        headMin = Math.min(headMin, gap)
        if (gap < DEVA_HEAD_STEP) fail(`${at}: the mark's headline ${gap.toFixed(2)} px above its token's (at least ${DEVA_HEAD_STEP}: one word otherwise)`)
        markRule.deva += 1
      } else if (sup) markRule.sup += 1
      else markRule.cap += 1
    }
    // a rule runs under its glyph's ink, never through it (verify()'s RULE_GLYPH_MIN, on the drawn face)
    for (const r of f.rules) if (r.gap < 0.75) fail(`${tag}: the ${r.cls} rule under "${r.text}" is ${r.gap.toFixed(2)} px under its ink (strikes the glyph; at least 0.75)`)
    rules += f.rules.length
    if (f.rules.length) minRule = Math.min(minRule, ...f.rules.map((r) => r.gap))
    if (f.note) {
      const { text, full, fit, inside, cut, ellipsis } = f.note
      const ok = inside && !cut && !ellipsis && (text === '' || full === text || full.endsWith(text)) && (fit === '2') === (text === '')
      if (!ok) fail(`${tag}: heading note "${text}" (of "${full}", fit ${fit}) ${inside ? '' : 'leaves its row '}${cut || ellipsis ? 'is cut' : ''}`)
      notes.push(`${text || '∅'}`)
    }
    for (const st of f.strokes) {
      if (st.w !== '1px' || st.ve !== 'non-scaling-stroke' || (st.cls.includes('diag') ? st.sr !== 'geometricprecision' : st.sr !== 'crispedges')) fail(`${tag}: ${st.cls} stroke ${st.w} ${st.ve} ${st.sr}`)
    }
  }
  // Every Vargas tile's frame stands on its row and column partners' lines (QA U2-q1 / U2-q2: the e2e chart's East D1
  // and D3, drawn double as squares, stopped 9 to 12 px short of them, visible at 1x). Each of a tile's four frame
  // lines is held against those of every tile of its grid whose cell shares that side (the same top, bottom, left or
  // right), PAINTED on its partners' device pixel to half a device px (`paint`, the lines where the browser draws them,
  // as the screenshots measure them; QA coh-q3: a layout difference of 21 px had passed as the D2 bottom at device y 1133
  // against D9's and D10's 1175, and a side had stood up to 1 CSS px, two device pixels, off its partner's). In layout
  // px the rows are whole pixels, so a top or bottom agrees to 0.5 px; a side to less than one device pixel. Updated
  // (Wave 2A U2-f3) from double tiles only: the grid's one edge (U8.md §3) retired the double tile, which left the check
  // with nothing to hold, so it now holds every tile, double or single; a double (a grid that still draws one) is held
  // against the single tiles of its two rows and two tracks, as before. After the zoomed Scheme menu, the enlarged
  // dialogs and the Matrix round trip a double had latched 8 to 19 px below its row partners (issue U2-q3-n2); its width
  // edge is its span's device-snapped width (chartScene `doubleTileSpanAt`: the free side's layout position is off its
  // partner's by the two edges' rounding, which the browser's own snap cancels)
  const tiles = figs.filter((f) => f.id?.startsWith('vg-') && f.cell && f.cell.grid >= 0 && f.line && f.paint)
  const spans = []
  let pairs = 0
  for (const [i, d] of tiles.entries()) {
    // a single tile's partners are the single tiles after it (each pair once); a double's, every single tile
    const same = tiles.filter((p, j) => !p.cell.double && p.cell.grid === d.cell.grid && p !== d && (d.cell.double || j > i))
    const row1 = same.filter((p) => Math.abs(p.cell.top - d.cell.top) < 1)
    const row2 = d.cell.double ? same.filter((p) => p.cell.top > d.cell.top + 1 && p.cell.top < d.cell.bottom - 1) : same.filter((p) => Math.abs(p.cell.bottom - d.cell.bottom) < 1)
    const colL = same.filter((p) => Math.abs(p.cell.left - d.cell.left) < 1)
    const colR = same.filter((p) => Math.abs(p.cell.right - d.cell.right) < 1)
    const off = []
    const at = (v) => v.toFixed(2)
    const dev = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2))
    const SIDE = { t: 'top', b: 'bottom', l: 'left', r: 'right' }
    const meet = (k, p) => {
      const layout = Math.abs(p.line[k] - d.line[k])
      const painted = Math.abs(p.paint[k] - d.paint[k])
      const layoutOff = k === 't' || k === 'b' ? layout > 0.5 : layout >= 1 / d.paint.dpr
      if (painted > 0.5 || layoutOff) off.push(`${SIDE[k]} ${at(d.line[k])} (device ${dev(d.paint[k])}) against ${p.cell.varga}'s ${at(p.line[k])} (device ${dev(p.paint[k])})`)
    }
    // South and East draw a double to its span's rectangle, so all four lines meet their partners'. North keeps the
    // square its 45° diagonals need (issue U2-q1 ruling: "keep the square only where North's diagonals require it"): it
    // stands on its first row's top and on its first track's line (its last track's where the span ends the row,
    // `data-align="end"`), and the span's longer side keeps the difference, so only those two lines are held
    const square = d.cell.double && d.style === 'north'
    for (const p of row1) meet('t', p)
    if (!square) for (const p of row2) meet('b', p)
    if (!square || !d.cell.end) for (const p of colL) meet('l', p)
    if (!square || d.cell.end) for (const p of colR) meet('r', p)
    pairs += row1.length + row2.length + colL.length + colR.length
    const tag = `${d.id} (${d.style}, s=${d.s}×${d.sh})`
    if (off.length) fail(`${tag}: a${d.cell.double ? ' double' : ''} tile off its row and column partners' frame lines: ${[...new Set(off)].slice(0, 6).join('; ')}`)
    if (d.cell.double) spans.push(`${d.cell.varga} ${d.s}×${d.sh} (${row1.length} + ${row2.length} row, ${colL.length} + ${colR.length} column partners; painted on device x ${dev(d.paint.l)} | ${dev(d.paint.r)}, y ${dev(d.paint.t)} | ${dev(d.paint.b)})`)
  }
  // card headings side by side share one baseline (issue U2-cq1 heads: at 1280 the chips-mode `Navāṃśa` stood 0.5 px
  // under `D1 Rāśi` and `Candra lagna`, one device px at 2x: the compact tier drops its Devanagari gloss, and the
  // gloss's taller line box had set the name's box, so the name centred lower without it). Headings whose rows start
  // within 0.5 px of each other are one row; layout is exact, so their baselines agree to 0.05 px
  const baseRows = []
  for (const f of figs.filter((g) => g.headBase)) {
    const row = baseRows.find((r) => Math.abs(r[0].headBase.r1 - f.headBase.r1) <= 0.5)
    if (row) row.push(f)
    else baseRows.push([f])
  }
  const baseSaid = []
  // a heading keeps its baseline whether its name's gloss is drawn or not (QA coh-q2), so a host that hides the gloss
  // for room (the compact tier's chips mode) can never move it off its row; layout is exact, so to 0.05 px
  const glossSaid = []
  for (const f of figs.filter((g) => g.headBase?.glossShift)) {
    const { drawn, d } = f.headBase.glossShift
    if (Math.abs(d) > 0.05) fail(`${f.id}: heading "${f.headBase.name}" moves ${d.toFixed(2)} px when its gloss is ${drawn ? 'hidden' : 'drawn'}`)
    glossSaid.push(`${f.headBase.name} ${drawn ? 'gloss drawn' : 'gloss hidden'} Δ${Math.abs(d).toFixed(2)}`)
  }
  for (const row of baseRows.filter((r) => r.length > 1)) {
    const ys = row.map((f) => f.headBase.y)
    const off = Math.max(...ys) - Math.min(...ys)
    const said = row.map((f) => `${f.headBase.name} ${f.headBase.y.toFixed(2)}`).join(', ')
    if (off > 0.05) fail(`card headings in one row on different baselines (${off.toFixed(2)} px apart): ${said}`)
    baseSaid.push(said)
  }
  // the chart legend (ChartLegend, under its charts, outside their figures) by the same rule (issue U2-f2-8)
  const lg = await page.evaluate(() => {
    const runs = [...document.querySelectorAll('.chart-legend')].filter((l) => l.getClientRects().length).flatMap((l) => [...l.querySelectorAll('*')])
    const deva = runs.filter((el) => [...el.childNodes].some((c) => c.nodeType === 3 && /[\u0900-\u097f]/.test(c.data)))
    return { n: deva.length, off: deva.filter((el) => el.closest('[lang]')?.getAttribute('lang') !== 'sa-Deva').map((el) => `${el.tagName}.${el.getAttribute('class') ?? ''} "${el.textContent}"`) }
  })
  if (lg.off.length) fail(`legend: ${lg.off.length} of ${lg.n} Devanagari run(s) not under lang="sa-Deva": ${lg.off.slice(0, 4).join('; ')}`)
  deva += lg.n
  const style = figs[0]?.style ?? '?'
  const heads = figs.filter((f) => f.head).map((f) => `${f.head.replace('|', ' ')} ${f.headGap.toFixed(1)} px`)
  ctx.check(
    bad === 0 && n > 0,
    `${context}: ${n} chart tokens across ${figs.length} charts in the engine's ${style} cells, each on its ground s × sh; verify() clean, text ≥ 10 px, data-w advances, 1 px non-scaling lines, no stroked glyph, every text inside a clean knock-out window${Number.isFinite(koMargin) ? ` (${koMargin.toFixed(2)} px of window round the closest ink)` : ''}, one tab stop, no "varies" mark (time known)${geo.nums ? `; ${geo.nums} North sign numbers at their DESIGN §4.2 anchors (largest offset ${geo.numOff.toFixed(2)} px)` : ''}${geo.marks ? `; ${geo.marks} South Lagna marker(s) at their exact ends (${south.lagnaMarker})` : ''}${geo.crossed ? `; ${geo.crossed} text(s) a Lagna line crosses, each in a window of its mask` : ''}${heads.length ? `; headings ${heads.join(', ')}` : ''}${rules ? `; ${rules} rule(s) under their glyphs' ink, the closest ${minRule.toFixed(2)} px` : ''}${notes.length ? `; notes ${notes.map((t) => `"${t}"`).join(', ')} whole` : ''}${keys.size ? `; keys = the Moon token: ${[...keys].join(', ')}` : ''}${deva ? `; ${deva} Devanagari run(s), each under lang="sa-Deva"` : ''}${markRule.sup + markRule.cap + markRule.deva ? `; marker runs on their rise: ${markRule.sup} superscript, ${markRule.cap} at the cap line (XS / S Latin), ${markRule.deva} Devanagari superscript${Number.isFinite(headMin) ? ` (headlines ${headMin.toFixed(2)} px apart at the closest)` : ''}` : ''}${tiles.length ? `; ${tiles.length} Vargas tile frame(s) on their row and column partners' painted lines (${pairs} side pairs)` : ''}${spans.length ? `; double tile(s) among them: ${spans.join(', ')}` : ''}${baseSaid.length ? `; headings side by side on one baseline: ${baseSaid.map((s) => `[${s}]`).join(' ')}` : ''}${glossSaid.length ? `; each heading's baseline the same with its gloss toggled: ${glossSaid.join(', ')}` : ''}`,
  )
  if (context.startsWith('overview') || context === 'Transits') await verifyChartHover(ctx, context)
  if (context === 'overview east') await shotEastHover(ctx, context)
  if (context === 'Transits') await verifyChartKeyboard(ctx, context)
  if (context === 'Transits') await verifyTransitMarks(ctx, context)
  if (context.startsWith('vargas')) await verifyTileFocus(ctx, context)
  if (context === 'vargas north') await verifyTileSelectSpoken(ctx, context)
  if (context === 'vargas north') await verifyChipPopover(ctx, context)
  if (/^overview (north|south|east) devanagari$/.test(context)) await verifyDevaSmall(ctx, context)
}

/**
 * The Overview's Devanagari charts at S and XS (QA U2-q1 item 2: the marker rise was held only where a view drew a chart,
 * and no view draws a North S-class Devanagari chart). Every visible chart's stage is narrowed to S (270) and then to the
 * least XS edge from TILE_EDGE (202) up at which every one is whole (the registry's `whole`; a grid's one edge, U8.md §3,
 * is found the same way), and verifyCharts holds them there: the rise of every marker run, its headline step, the type
 * floor, verify(). Each is shot (the D1, light and dark); the stages are let go at the end.
 */
export async function verifyDevaSmall(ctx, context) {
  const { page } = ctx
  const style = context.split(' ')[1]
  const ids = await page.evaluate(() => [...document.querySelectorAll('figure.chart[data-verify]')].filter((f) => f.getClientRects().length && f.querySelector('.chart-stage')).map((f) => f.getAttribute('data-chart-id')))
  // one edge for every chart: the stage is the drawing plus its pad on each side (ChartView `stageEdges`)
  const drawAt = async (s) => {
    await page.evaluate(
      ([list, e]) => {
        for (const id of list) {
          const f = document.querySelector(`figure.chart[data-chart-id="${id}"]`)
          const st = f?.querySelector('.chart-stage')
          if (st) st.style.width = `${e + 2 * Number(f.getAttribute('data-pad') || 0)}px`
        }
      },
      [ids, s],
    )
    return page
      .waitForFunction(
        ([list, e]) =>
          list.every((id) => {
            const f = document.querySelector(`figure.chart[data-chart-id="${id}"]`)
            const reg = window.__chartVerify?.charts?.[f?.getAttribute('data-verify')]
            return f && Number(f.getAttribute('data-s')) === e && reg?.s === e
          }),
        [ids, s],
        { timeout: 3_000 },
      )
      .then(() => true)
      .catch(() => false)
  }
  const release = () =>
    page.evaluate((list) => {
      for (const id of list) {
        const st = document.querySelector(`figure.chart[data-chart-id="${id}"] .chart-stage`)
        if (st) st.style.width = ''
      }
    }, ids)
  const wholeAll = () => page.evaluate((list) => list.map((id) => window.__chartVerify?.charts?.[document.querySelector(`figure.chart[data-chart-id="${id}"]`)?.getAttribute('data-verify')]?.whole === true), ids)
  const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings())?.value?.display?.theme ?? 'parchment-light')
  const said = []
  try {
    // S: one edge in the class (324 > s ≥ 216)
    if (!(await drawAt(270))) ctx.fail(`${context} at S: the charts ${ids.join(', ')} did not draw at 270`)
    else {
      await verifyCharts(ctx, `Devanagari S 270 (${context})`)
      said.push('S 270')
      if (style === 'north') for (const th of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(th)
        await ctx.shot(`overview-north-devanagari-S270-D1-${th.replace('parchment-', '')}`, page.locator('figure.chart[data-varga="D1"]').first())
      }
    }
    // XS: the least edge from the tile floor at which every chart is whole
    let xs = null
    for (let e = 202; e < 216 && xs === null; e++) if ((await drawAt(e)) && (await wholeAll()).every(Boolean)) xs = e
    if (xs === null) ctx.fail(`${context} at XS: no edge from 202 to 215 at which ${ids.join(', ')} are all whole`)
    else {
      await verifyCharts(ctx, `Devanagari XS ${xs} (${context})`)
      said.push(`XS ${xs}`)
      if (style === 'north') for (const th of ['parchment-light', 'parchment-dark']) {
        await ctx.setTheme(th)
        await ctx.shot(`overview-north-devanagari-XS${xs}-D1-${th.replace('parchment-', '')}`, page.locator('figure.chart[data-varga="D1"]').first())
      }
    }
  } finally {
    await ctx.setTheme(theme0)
    await release()
    await page.waitForTimeout(300)
  }
  console.log(`    ${context}: Devanagari charts held at ${said.join(' and ')} (${ids.join(', ')})`)
}

/**
 * The Transit view's D1 (issue U2-w2r-1): each transit token's marker run is the transit chart's own R and C, exactly as
 * the gocara table beside it lists them (its R / C column, from the same transit chart). A combust transit graha drew
 * no C on the chart while the table showed it.
 */
export async function verifyTransitMarks(ctx, context) {
  const { page } = ctx
  const r = await page.evaluate(() => {
    const root = [...document.querySelectorAll('.view-transits.tr-root')].find((x) => x.getClientRects().length > 0)
    const svg = root?.querySelector('.tr-d1 svg.chart-svg')
    const gt = root?.querySelector('table.gt')
    if (!svg || !gt) return null
    const chart = [...svg.querySelectorAll('g.lbl[data-kind="transit"]')].map((g) => ({ abbr: (g.querySelector('text.lbl-text')?.textContent ?? '').replace(/^t/, ''), mk: g.querySelector('text.mk')?.textContent ?? '' }))
    const table = [...gt.querySelectorAll('tbody tr')].map((tr) => ({
      abbr: tr.querySelector('th .gab')?.textContent ?? '',
      mk: [...tr.querySelectorAll('td.rc .tag > [aria-hidden="true"]')].map((t) => (t.textContent ?? '').trim()).join(''),
    }))
    return { chart, table }
  })
  if (!r) {
    ctx.fail(`${context}: no transit D1 or gocara table on screen`)
    return
  }
  const off = []
  for (const row of r.table) {
    const tok = r.chart.find((t) => t.abbr === row.abbr)
    if (!tok) off.push(`${row.abbr}: no transit token on the D1`)
    else if (tok.mk !== row.mk) off.push(`${row.abbr}: the D1 draws "${tok.mk}", the gocara table "${row.mk}"`)
  }
  const marks = r.table.filter((x) => x.mk).map((x) => `t${x.abbr}${x.mk}`)
  ctx.check(
    off.length === 0 && r.table.length === 9 && r.chart.length === 9,
    `${context}: each transit token's R and C on the D1 are the gocara table's (${marks.join(' ') || 'no transit graha retrograde or combust'}${off.length ? `; ${off.join('; ')}` : ''})`,
  )
}

/**
 * Hover (plan-redesign §4 P2, PR U2 acceptance 4): pointer moves over every house and every token of every visible
 * chart set only the <svg>'s data-hover-* attributes, chart.css outlines the house (aspected and lagna houses included)
 * and paints the token from them, and ChartView renders no more than it had.
 */
export async function verifyChartHover(ctx, context) {
  const r = await ctx.page.evaluate(() => {
    const out = []
    const probe = document.createElement('span')
    probe.style.color = 'var(--accent-hi)'
    document.body.appendChild(probe)
    const accentHi = getComputedStyle(probe).color
    probe.style.color = 'var(--chart-frame)'
    const chartFrame = getComputedStyle(probe).color
    probe.remove()
    for (const f of document.querySelectorAll('figure.chart[data-verify]')) {
      if (!f.getClientRects().length || f.querySelector('g.av-numbers')) continue
      const svg = f.querySelector('svg.chart-svg[role="group"]')
      if (!svg) continue
      const key = f.getAttribute('data-verify')
      const before = window.__chartVerify?.charts?.[key]?.renders ?? -1
      const sb = svg.getBoundingClientRect()
      const fire = (type, x, y) => svg.dispatchEvent(new PointerEvent(type, { clientX: sb.left + x, clientY: sb.top + y, bubbles: false, pointerType: 'mouse' }))
      const bad = []
      let houses = 0
      let tokens = 0
      for (const hit of svg.querySelectorAll('polygon.cell-hit')) {
        const sign = hit.getAttribute('data-hit')
        const pts = hit.getAttribute('points').split(' ').map((q) => q.split(',').map(Number))
        // a point inside the house away from every token: the vertex-weighted centre nudged toward the first vertex
        const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
        const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
        const cands = [[cx, cy], ...pts.map(([x, y]) => [cx + (x - cx) * 0.7, cy + (y - cy) * 0.7])]
        const free = cands.find(([x, y]) => ![...svg.querySelectorAll('g.lbl rect.hit, g.badge-btn rect')].some((b) => {
          const bx = Number(b.getAttribute('x'))
          const by = Number(b.getAttribute('y'))
          return x >= bx - 2 && x <= bx + Number(b.getAttribute('width')) + 2 && y >= by - 2 && y <= by + Number(b.getAttribute('height')) + 2
        }))
        if (!free) continue
        fire('pointermove', free[0], free[1])
        houses += 1
        const hv = svg.querySelector(`.hvl[data-sign="${sign}"]`)
        const others = [...svg.querySelectorAll(`.hvl:not([data-sign="${sign}"])`)].filter((p) => getComputedStyle(p).stroke !== 'none')
        if (svg.getAttribute('data-hover-sign') !== sign) bad.push(`house of sign ${sign}: data-hover-sign ${svg.getAttribute('data-hover-sign')}`)
        // hover is a shape, never a fill (issue U2-cf1): the house's own lines, 2 px of the frame's colour over them
        // (issue U2-cq2), above the lines and under the marks, unmasked (every token box and numeral keeps 1 px of ground)
        else if (!hv || getComputedStyle(hv).stroke !== chartFrame || getComputedStyle(hv).fill !== 'none' || getComputedStyle(hv).strokeWidth !== '2px' || hv.closest('[mask]'))
          bad.push(`house of sign ${sign}: hover stroke ${hv && getComputedStyle(hv).stroke} ${hv && getComputedStyle(hv).strokeWidth} fill ${hv && getComputedStyle(hv).fill}${hv?.closest('[mask]') ? ' masked' : ''}`)
        else if (!(hv.closest('g.hovers')?.compareDocumentPosition(svg.querySelector('g.chart-lines')) & Node.DOCUMENT_POSITION_PRECEDING) || !(svg.querySelector('g.marks').compareDocumentPosition(hv) & Node.DOCUMENT_POSITION_PRECEDING))
          bad.push(`house of sign ${sign}: the hover is not between the lines and the marks`)
        else if (others.length) bad.push(`house of sign ${sign}: ${others.length} other house(s) drawn hovered`)
      }
      for (const g of svg.querySelectorAll('g.lbl[data-kind="natal"]')) {
        const b = g.querySelector('rect.hit')
        fire('pointermove', Number(b.getAttribute('x')) + Number(b.getAttribute('width')) / 2, Number(b.getAttribute('y')) + Number(b.getAttribute('height')) / 2)
        tokens += 1
        const p = g.getAttribute('data-point')
        const tk = g.querySelector('.tk')
        if (svg.getAttribute('data-hover-point') !== p) bad.push(`${p}: data-hover-point ${svg.getAttribute('data-hover-point')}`)
        else if (getComputedStyle(tk).fill !== accentHi) bad.push(`${p}: hovered token fill ${getComputedStyle(tk).fill}`)
        // the hovered graha's dṛṣṭi hatch shows, and no glyph under it (or anywhere) takes a ground-coloured stroke
        const stroked = [...svg.querySelectorAll('text, tspan')].filter((t) => !t.closest('mask') && getComputedStyle(t).stroke !== 'none' && parseFloat(getComputedStyle(t).strokeWidth) > 0)
        if (stroked.length) bad.push(`${p}: ${stroked.length} glyph(s) stroked under hover ("${stroked[0].textContent}" ${getComputedStyle(stroked[0]).stroke})`)
        const hh = [...svg.querySelectorAll(`.hh[data-from~="${p}"]`)]
        if (hh.some((h) => getComputedStyle(h).display === 'none')) bad.push(`${p}: its hover hatch does not show`)
      }
      svg.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }))
      const cleared = !svg.hasAttribute('data-hover-sign') && !svg.hasAttribute('data-hover-point')
      out.push({ id: f.getAttribute('data-chart-id'), houses, tokens, bad, cleared, before, after: window.__chartVerify?.charts?.[key]?.renders ?? -1 })
    }
    return out
  })
  const bad = r.filter((c) => c.bad.length || !c.cleared || c.after !== c.before || c.before < 0)
  for (const c of bad) ctx.fail(`${context} hover ${c.id}: ${[...c.bad.slice(0, 4), c.cleared ? '' : 'not cleared on leave', c.after !== c.before ? `ChartView rendered ${c.after - c.before} time(s)` : ''].filter(Boolean).join('; ')}`)
  const hv = r.reduce((a, c) => a + c.houses, 0)
  const tk = r.reduce((a, c) => a + c.tokens, 0)
  ctx.check(r.length > 0 && bad.length === 0 && hv > 0, `${context}: hovering ${hv} houses and ${tk} tokens in ${r.length} charts paints from data-hover-* with 0 ChartView renders`)
}

/**
 * East hover beside the lagna (issue U2-cq2): the lagna is a 1.5 px saffron edge inside its house, the hover the house's
 * own lines drawn 2 px in the frame's colour, so the two never differ by colour alone. The first East chart with house
 * 1 hovered, then house 2 (its neighbour across a shared line), in the light theme and the dark: a shot of each, and
 * the drawn forms checked (the hover on the lines, unmasked, under the marks; the lagna edge whole above it).
 */
export async function shotEastHover(ctx, context) {
  const { page } = ctx
  const fig = page.locator('figure.chart-east[data-verify]:visible:has(svg.chart-svg[role="group"])').first()
  const hover = (h) =>
    fig.evaluate((f, h) => {
      const svg = f.querySelector('svg.chart-svg[role="group"]')
      const hit = [...svg.querySelectorAll('polygon.cell-hit')].find((p) => (p.getAttribute('aria-label') ?? '').startsWith(`House ${h},`))
      if (!hit) return { sign: null }
      const sign = hit.getAttribute('data-hit')
      const pts = hit.getAttribute('points').split(' ').map((q) => q.split(',').map(Number))
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
      const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
      const sb = svg.getBoundingClientRect()
      svg.dispatchEvent(new PointerEvent('pointermove', { clientX: sb.left + cx, clientY: sb.top + cy, bubbles: false, pointerType: 'mouse' }))
      const hv = svg.querySelector(`.hvl[data-sign="${sign}"]`)
      const edge = svg.querySelector('.lagna-edge')
      return {
        sign,
        hovered: svg.getAttribute('data-hover-sign'),
        stroke: hv ? `${getComputedStyle(hv).stroke} ${getComputedStyle(hv).strokeWidth}` : null,
        edge: edge ? `${getComputedStyle(edge).stroke} ${getComputedStyle(edge).strokeWidth}` : null,
        order: !!edge && !!hv && !!(hv.compareDocumentPosition(edge) & Node.DOCUMENT_POSITION_FOLLOWING),
      }
    }, h)
  const leave = () => fig.evaluate((f) => f.querySelector('svg.chart-svg[role="group"]').dispatchEvent(new PointerEvent('pointerleave', { bubbles: false })))
  const seen = []
  for (const theme of ['parchment-light', 'parchment-dark']) {
    await ctx.setTheme(theme)
    await page.waitForFunction((t) => document.documentElement.dataset.theme === t, theme.replace('parchment-', ''), { timeout: 5_000 }).catch(() => undefined)
    await page.mouse.move(2, 2)
    for (const [h, name] of [
      [1, 'lagna'],
      [2, 'neighbour'],
    ]) {
      const r = await hover(h)
      const ok = r.sign !== null && r.hovered === r.sign && /^rgb.* 2px$/.test(r.stroke ?? '') && /^rgb.* 3px$/.test(r.edge ?? '') && r.order && r.stroke.split(' 2px')[0] !== r.edge.split(' 3px')[0]
      if (!ok) ctx.fail(`${context} East hover on house ${h} (${theme}): ${JSON.stringify(r)}`)
      seen.push(`${theme.replace('parchment-', '')} house ${h} ${ok ? 'ok' : 'FAIL'}`)
      await ctx.shot(`overview-east-hover-${name}-${theme.replace('parchment-', '')}`, fig.locator('.chart-stage'), { hover: true })
    }
    await leave()
  }
  await ctx.setTheme('parchment-light')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5_000 }).catch(() => undefined)
  ctx.check(seen.every((t) => t.endsWith('ok')), `${context}: East hover on the lagna house and its neighbour, light and dark: the house's lines 2 px in the frame's colour under the 1.5 px lagna edge, two forms (${seen.join(', ')})`)
}

/**
 * The keyboard contract (plan-redesign §4 U2, DESIGN §6) on the first visible interactive chart, and "Show as table":
 * one tabindex=0; → moves to the next house with the 4 px ring on it; Home, then ↓ puts the token ring on the lagna's
 * first token and ↑ past it returns to the house; Enter selects the house (aria-pressed), Esc clears it (the shell);
 * Tab leaves the chart. The toggle keeps the name "Show as table" with aria-pressed, and after the table round trip
 * hovering the redrawn chart still paints (the hover listener follows the new <svg>).
 */
export async function verifyChartKeyboard(ctx, context) {
  const { page } = ctx
  const any = page.locator('figure.chart[data-verify]:visible:has(svg.chart-svg[role="group"])').first()
  if (!(await any.count())) return ctx.fail(`${context} keyboard: no interactive chart on screen`)
  const id = await any.getAttribute('data-chart-id')
  // pinned by its id: the `:has(svg)` locator would lose the figure while it shows the table
  const fig = page.locator(`figure.chart[data-chart-id="${id}"]:visible`).first()
  const svg = fig.locator('svg.chart-svg')
  const state = () =>
    svg.evaluate((el) => {
      const a = document.activeElement
      const ring = el.querySelector('polygon.kring')
      const tring = el.querySelector('rect.tring')
      return {
        active: el.contains(a) ? a.getAttribute('data-hit') : null,
        pressed: [...el.querySelectorAll('polygon.cell-hit[aria-pressed="true"]')].map((p) => p.getAttribute('data-hit')),
        stops: [...el.querySelectorAll('[tabindex="0"]')].map((p) => p.getAttribute('data-hit')),
        ring: ring ? ring.getAttribute('points') : null,
        tring: tring ? tring.getAttribute('data-id') : null,
        lagna: [...el.querySelectorAll('g.lbl[data-id="As"]')].map((g) => g.getAttribute('data-sign'))[0] ?? null,
      }
    })
  const bad = []
  await page.keyboard.press('Escape')
  // where every token sits: selecting one must move none (the pill is an overlay; issue U2-qa1-12)
  const places = () => svg.evaluate((el) => [...el.querySelectorAll('g.lbl')].map((g) => `${g.getAttribute('data-id')}@${g.querySelector('text.lbl-text')?.getAttribute('x')},${g.querySelector('text.lbl-text')?.getAttribute('y')}`).join(' '))
  const before = await places()
  const stop = svg.locator('polygon.cell-hit[tabindex="0"]')
  await stop.focus()
  let st = await state()
  if (st.stops.length !== 1) bad.push(`${st.stops.length} tab stops`)
  const from = Number(st.active)
  await page.keyboard.press('ArrowRight')
  st = await state()
  const want = (from % 12) + 1
  if (Number(st.active) !== want) bad.push(`→ from sign ${from} focused ${st.active}, expected ${want}`)
  else {
    const poly = await svg.locator(`polygon.cell-hit[data-hit="${want}"]`).getAttribute('points')
    const cell = poly.split(' ').map((q) => q.split(',').map(Number))
    const ring = (st.ring ?? '').split(' ').filter(Boolean).map((q) => q.split(',').map(Number))
    if (!ring.length) bad.push('no 4 px ring on the focused house')
    else if (ring.some((p) => !inPoly(p, cell, 0.6))) bad.push(`the ring (${st.ring}) leaves house ${want}`)
  }
  if (st.stops.length !== 1 || st.stops[0] !== String(want)) bad.push(`the roving stop is ${st.stops.join(',')} after →`)
  // Home: the lagna's house; ↓ the first token (As leads its cell), ↑ back to the house
  await page.keyboard.press('Home')
  st = await state()
  if (st.active !== st.lagna) bad.push(`Home focused sign ${st.active}, the lagna is in ${st.lagna}`)
  await page.keyboard.press('ArrowDown')
  st = await state()
  if (st.tring !== 'As') bad.push(`↓ in the lagna's house rings ${st.tring}, expected As`)
  await page.keyboard.press('ArrowUp')
  st = await state()
  if (st.tring !== null) bad.push(`↑ from the first token leaves the token ring on ${st.tring}`)
  // Enter selects the house (aria-pressed); Escape (the shell's) clears it
  await page.keyboard.press('Enter')
  st = await state()
  if (st.pressed.join() !== st.active) bad.push(`Enter: aria-pressed on ${st.pressed.join(',') || 'nothing'}, focused ${st.active}`)
  // ↓ then Enter selects the graha under the token ring, and says so (the token has no element of its own); a second
  // Enter clears it and says that; a third selects it again. Escape steps back to the house first, keeping the selection
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  let pill = await svg.locator('g.lbl.sel[data-id="As"]').count()
  if (!pill) bad.push('↓ Enter on As did not select it (no pill)')
  const after = await places()
  if (after !== before) bad.push(`selecting As moved tokens: ${after.split(' ').filter((q) => !before.split(' ').includes(q)).slice(0, 4).join(', ')}`)
  // the pill: one pad round the token's ink on all four sides (Chromium's metrics of each drawn run, the stroked
  // arrow's geometry and half its 1.3 px stroke, the rule), the two of an axis within half a device pixel (issue U2-qa1-11)
  const pads = await svg.evaluate((el) => {
    const g = el.querySelector('g.lbl.sel')
    const p = g?.querySelector('rect.pill-sel')
    const ctx2 = document.createElement('canvas').getContext('2d')
    if (!g || !p || !ctx2) return null
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    const grow = (x0, y0, x1, y1) => {
      box.x0 = Math.min(box.x0, x0)
      box.y0 = Math.min(box.y0, y0)
      box.x1 = Math.max(box.x1, x1)
      box.y1 = Math.max(box.y1, y1)
    }
    for (const t of g.querySelectorAll('text')) {
      const st = getComputedStyle(t)
      ctx2.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      const m = ctx2.measureText(t.textContent ?? '')
      const x = Number(t.getAttribute('x'))
      const y = Number(t.getAttribute('y'))
      // a tracked run: the trailing letter-spacing is no ink
      const ls = parseFloat(st.letterSpacing) || 0
      grow(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight + ls * ([...(t.textContent ?? '')].length - 1), y + m.actualBoundingBoxDescent)
    }
    for (const a of g.querySelectorAll('path.arw')) {
      const b = a.getBBox()
      grow(b.x - 0.65, b.y - 0.65, b.x + b.width + 0.65, b.y + b.height + 0.65)
    }
    for (const l of g.querySelectorAll('line')) {
      const w = parseFloat(getComputedStyle(l).strokeWidth) / 2
      grow(Number(l.getAttribute('x1')), Number(l.getAttribute('y1')) - w, Number(l.getAttribute('x2')), Number(l.getAttribute('y1')) + w)
    }
    const px = Number(p.getAttribute('x'))
    const py = Number(p.getAttribute('y'))
    return { l: box.x0 - px, r: px + Number(p.getAttribute('width')) - box.x1, t: box.y0 - py, b: py + Number(p.getAttribute('height')) - box.y1 }
  })
  if (!pads) bad.push('no pill rect on the selected token')
  else if (Math.abs(pads.l - pads.r) > 0.5 + 0.01 || Math.abs(pads.t - pads.b) > 0.5 + 0.01) bad.push(`pill pads left ${pads.l.toFixed(2)} right ${pads.r.toFixed(2)} top ${pads.t.toFixed(2)} bottom ${pads.b.toFixed(2)}`)
  let said = await spoken(page)
  if (!/^Ascendant selected$/.test(said)) bad.push(`↓ Enter on As spoke "${said}", expected "Ascendant selected"`)
  await page.keyboard.press('Enter')
  said = await spoken(page)
  if (said !== 'Selection cleared' || (await svg.locator('g.lbl.sel').count())) bad.push(`a second Enter spoke "${said}" (expected "Selection cleared") and left ${await svg.locator('g.lbl.sel').count()} pill(s)`)
  await page.keyboard.press('Enter')
  pill = await svg.locator('g.lbl.sel[data-id="As"]').count()
  if (!pill) bad.push('a third Enter did not select As again')
  await page.keyboard.press('Escape')
  st = await state()
  if (st.tring !== null) bad.push('Escape on a token kept the token ring')
  if (!(await svg.locator('g.lbl.sel[data-id="As"]').count())) bad.push('Escape on a token cleared the selection (it should only leave the token)')
  await page.keyboard.press('Escape')
  if (await svg.locator('g.lbl.sel').count()) bad.push('Escape on the house did not clear the selection')
  await page.keyboard.press('Tab')
  st = await state()
  if (st.active !== null) bad.push(`Tab stayed in the chart (sign ${st.active})`)
  ctx.check(bad.length === 0, `${context} keyboard (${id}): one tab stop, → and the 4 px ring, Home, ↓ / ↑ token ring, Enter → aria-pressed, ↓ Enter selects the graha (no token moves, pill pads ${pads ? [pads.l, pads.r, pads.t, pads.b].map((v) => v.toFixed(2)).join(' / ') : '?'}) and says so, Enter again clears and says so, Esc steps out then clears, Tab leaves${bad.length ? ` (${bad.join('; ')})` : ''}`)

  // "Show as table": one name in both states, aria-pressed, and the hover listener follows the redrawn <svg>
  const tt = fig.locator('button.chart-tt')
  if (!(await tt.count())) return ctx.fail(`${context}: ${id} has no "Show as table" toggle`)
  const tbad = []
  // a chart with no heading reveals its toggle on focus: off the drawing (never over its line work), after the drawing
  // in the tab order, with its ring (issue U2-qa2-7)
  if (!(await fig.locator('.chart-h button.chart-tt').count())) {
    await tt.focus()
    const g = await fig.evaluate((f) => {
      const b = f.querySelector('button.chart-tt')
      const wrap = b.parentElement
      const bb = b.getBoundingClientRect()
      const fr = (f.querySelector('svg.chart-svg rect.frame') ?? f.querySelector('svg.chart-svg')).getBoundingClientRect()
      return {
        cls: wrap.className,
        side: wrap.getAttribute('data-side'),
        after: !!(f.querySelector('.chart-stage').compareDocumentPosition(wrap) & Node.DOCUMENT_POSITION_FOLLOWING),
        clear: bb.right <= fr.left + 0.5 || bb.left >= fr.right - 0.5 || bb.bottom <= fr.top + 0.5 || bb.top >= fr.bottom - 0.5,
        ring: getComputedStyle(b).outlineStyle,
        box: [bb.left - fr.left, bb.top - fr.top, bb.width, bb.height].map((v) => Math.round(v * 10) / 10).join(','),
      }
    })
    if (g.cls !== 'chart-tt-float' || !g.clear) tbad.push(`the focused toggle (${g.cls}, ${g.side}) is at ${g.box} from the frame's top left: over the drawing`)
    if (!g.after) tbad.push('the toggle precedes the drawing in the tab order')
    if (g.ring !== 'solid') tbad.push(`the focused toggle shows no ring (${g.ring})`)
  }
  const label0 = await tt.getAttribute('aria-label')
  await tt.evaluate((b) => b.click())
  await fig.locator('.chart-table').waitFor({ timeout: 3_000 })
  const label1 = await tt.getAttribute('aria-label')
  if (label0 !== 'Show as table' || label1 !== 'Show as table') tbad.push(`name "${label0}" / "${label1}"`)
  if ((await tt.getAttribute('aria-pressed')) !== 'true') tbad.push('aria-pressed not true with the table shown')
  const box = await tt.evaluate((b) => b.getBoundingClientRect().toJSON())
  if (box.width < 24 - 0.01 || box.height < 24 - 0.01) tbad.push(`toggle ${box.width}×${box.height} px`)
  // the table: the chart's width, at least its height, every row shown, never a scrollbar (issue U2-qa1-4)
  const tb = await fig.locator('.chart-table').evaluate((el) => {
    const b = el.getBoundingClientRect()
    const last = el.querySelector('tbody tr:last-child')?.getBoundingClientRect()
    const W = parseFloat(getComputedStyle(el.closest('figure')).getPropertyValue('--chart-w'))
    return { w: b.width, h: b.height, W, ov: getComputedStyle(el).overflowY, sh: el.scrollHeight, ch: el.clientHeight, rows: el.querySelectorAll('tbody tr').length, below: last ? b.bottom - last.bottom : -1 }
  })
  if (tb.ov === 'auto' || tb.ov === 'scroll' || tb.sh > tb.ch + 1) tbad.push(`the table scrolls (${tb.ov}, ${tb.sh} in ${tb.ch})`)
  if (Math.abs(tb.w - tb.W) > 0.5 || tb.h < tb.W - 0.5) tbad.push(`table ${tb.w}×${tb.h} for a ${tb.W} px chart`)
  if (tb.rows !== 12 || tb.below < -0.5) tbad.push(`${tb.rows} rows, the last ${(-tb.below).toFixed(1)} px past the box`)
  await tt.evaluate((b) => b.click())
  await fig.locator('svg.chart-svg').waitFor({ timeout: 3_000 })
  if ((await tt.getAttribute('aria-pressed')) !== 'false') tbad.push('aria-pressed not false with the chart shown')
  const hover = await fig.locator('svg.chart-svg').evaluate((el) => {
    const hit = el.querySelector('polygon.cell-hit')
    const pts = hit.getAttribute('points').split(' ').map((q) => q.split(',').map(Number))
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
    const b = el.getBoundingClientRect()
    el.dispatchEvent(new PointerEvent('pointermove', { clientX: b.left + cx, clientY: b.top + cy, bubbles: false, pointerType: 'mouse' }))
    const got = el.getAttribute('data-hover-sign')
    el.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false }))
    return got
  })
  if (!hover) tbad.push('after the table round trip a pointer over a house sets no data-hover-sign (stale listener)')
  ctx.check(tbad.length === 0, `${context}: "Show as table" keeps its name with aria-pressed, is 24 × 24, shows the twelve houses in a ${tb.w}×${tb.h} box for the ${tb.W} px chart with no scrollbar, and hover works after the table round trip${tbad.length ? ` (${tbad.join('; ')})` : ''}`)
}

/**
 * A varga tile (compact) shows a focused graha as the wash and the dimming only: with each of As and the nine grahas
 * selected in turn, no tile draws a pill, a halo or a hatch, and no tile reports a problem it did not report unfocused.
 */
export async function verifyTileFocus(ctx, context) {
  const { page } = ctx
  const snap = () =>
    page.evaluate(() => {
      const out = {}
      for (const f of document.querySelectorAll('figure.chart.compact[data-verify]')) {
        if (!f.getClientRects().length) continue
        const svg = f.querySelector('svg.chart-svg')
        out[f.getAttribute('data-chart-id')] = {
          problems: window.__chartVerify?.charts?.[f.getAttribute('data-verify')]?.problems ?? ['no verify() record'],
          pill: svg ? svg.querySelectorAll('rect.pill-sel').length : 0,
          halo: svg ? svg.querySelectorAll('circle.halo').length : 0,
          hatch: svg ? svg.querySelectorAll('polygon.hatch').length : 0,
          wash: svg ? svg.querySelectorAll('polygon.h-rel').length : 0,
        }
      }
      return out
    })
  await page.keyboard.press('Escape')
  const base = await snap()
  const ids = Object.keys(base)
  if (!ids.length) return ctx.fail(`${context} focus: no varga tile on screen`)
  const bad = []
  let n = 0
  for (const p of POINTS) {
    // click the graha in the first tile that draws it (sync.selection carries the focus to every tile)
    const hit = await page.evaluate((pt) => {
      for (const f of document.querySelectorAll('figure.chart.compact[data-verify]')) {
        const r = f.querySelector(`g.lbl[data-kind="natal"][data-point="${pt}"] rect.hit`)
        if (!f.getClientRects().length || !r) continue
        r.scrollIntoView({ block: 'center' })
        const b = r.getBoundingClientRect()
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
      }
      return null
    }, p)
    if (!hit) {
      bad.push(`${p}: drawn in no tile`)
      continue
    }
    await page.mouse.click(hit.x, hit.y)
    await page.waitForFunction(() => document.querySelectorAll('figure.chart.compact polygon.h-rel').length > 0, undefined, { timeout: 3_000 }).catch(() => undefined)
    const now = await snap()
    n += 1
    let washed = 0
    for (const id of ids) {
      const a = now[id]
      if (!a) continue
      washed += a.wash
      if (a.pill || a.halo || a.hatch) bad.push(`${p} in ${id}: pill ${a.pill}, halo ${a.halo}, hatch ${a.hatch}`)
      const fresh = a.problems.filter((q) => !base[id].problems.includes(q))
      if (fresh.length) bad.push(`${p} in ${id}: ${fresh.join('; ')}`)
    }
    if (!washed) bad.push(`${p}: no tile shows the focus wash`)
    await page.keyboard.press('Escape')
  }
  await page.keyboard.press('Escape')
  ctx.check(bad.length === 0 && n === POINTS.length, `${context} focus: As and the nine grahas focused in turn across ${ids.length} tiles: wash and dimming only (no pill, halo or hatch), no new verify() problem${bad.length ? ` (${bad.slice(0, 6).join('; ')})` : ''}`)
}

/**
 * The chip popover, wherever a chip is on screen (a chip is itself a verify() failure, reported by verifyCharts):
 * opened by a click and by the keyboard (↓ to the chip, Enter), it is a dialog named by its visible "House N" heading,
 * lists every body of the house with its IAST name and its spoken reading as the item's name; Escape, Close and a
 * pointer outside dismiss it, and Escape and Close hand the focus back to the chip's house.
 */
export async function verifyChipPopover(ctx, context) {
  const { page } = ctx
  const chip = page.locator('figure.chart[data-verify]:visible g.badge-btn').first()
  // A chip is a verify() failure (DESIGN §4.6): the packer avoids one at every edge a view draws, so a run on sound
  // charts shows none and the popover went unexercised (final.log: "no chip on screen"). So when none is drawn, the
  // tile with the most tokens in one house is narrowed a pixel at a time from its edge down to MIN_EDGE (120) until a
  // house folds into a chip that packs: verify() reports the chip and nothing else (below the tile floor aside, which a
  // tile under 202 always is). Updated (QA U2-q1 item 4) from a fixed 140 px stage: there the e2e D1's house 12 had no
  // band for its chip clear of the Moon's ring (the triangle holds 11.85 px above it; the chip is 11 px tall plus its
  // clearances), so the packer's last resort drew the `+3` forced over the ring's `11`, a drawing no view makes. The stage
  // is let go at the end.
  let forced = null
  let searched = null
  if (!(await chip.count())) {
    const pick = await page.evaluate(() => {
      let best = null
      let most = 0
      for (const f of document.querySelectorAll('figure.chart[data-verify]')) {
        if (!f.getClientRects().length || !f.querySelector('.chart-stage')) continue
        const per = {}
        for (const g of f.querySelectorAll('svg.chart-svg g.lbl[data-sign]')) per[g.dataset.sign] = (per[g.dataset.sign] ?? 0) + 1
        const m = Math.max(0, ...Object.values(per))
        if (m > most) {
          most = m
          best = f
        }
      }
      return best ? { id: best.getAttribute('data-chart-id'), most, s: Number(best.getAttribute('data-s')), pad: Number(best.getAttribute('data-pad')) || 0 } : null
    })
    if (pick) {
      const tried = []
      for (let e = pick.s - 1; e >= 120 && !forced; e--) {
        await page.evaluate(
          ([id, edge, pad]) => {
            const st = document.querySelector(`figure.chart[data-chart-id="${id}"] .chart-stage`)
            if (st) st.style.width = `${edge + 2 * pad}px`
          },
          [pick.id, e, pick.pad],
        )
        const drawn = await page
          .waitForFunction(
            ([id, edge]) => {
              const f = document.querySelector(`figure.chart[data-chart-id="${id}"]`)
              const reg = window.__chartVerify?.charts?.[f?.getAttribute('data-verify')]
              return !!f && Number(f.getAttribute('data-s')) === edge && reg?.s === edge
            },
            [pick.id, e],
            { timeout: 3_000 },
          )
          .then(() => true)
          .catch(() => false)
        if (!drawn) {
          tried.push(`${e}: not drawn`)
          continue
        }
        const st = await page.evaluate((id) => {
          const f = document.querySelector(`figure.chart[data-chart-id="${id}"]`)
          const reg = window.__chartVerify?.charts?.[f?.getAttribute('data-verify')]
          return { chips: f.querySelectorAll('g.badge-btn').length, problems: reg?.problems ?? ['no verify() record'] }
        }, pick.id)
        const other = st.problems.filter((q) => !/overflow chip used|below the tile floor/.test(q))
        if (st.chips && other.length === 0) forced = { id: pick.id, most: pick.most, s: e, from: pick.s, tried: tried.length }
        else if (st.chips) tried.push(`${e}: ${other[0]}`)
      }
      if (!forced) {
        await page.evaluate((id) => {
          const st = document.querySelector(`figure.chart[data-chart-id="${id}"] .chart-stage`)
          if (st) st.style.width = ''
        }, pick.id)
        searched = `${pick.id} from ${pick.s - 1} down to 120 (${pick.most} tokens in its fullest house; ${tried.slice(-3).join('; ') || 'no chip at any edge'})`
      }
    }
  }
  const release = async () => {
    if (!forced) return
    await page.evaluate((id) => {
      const st = document.querySelector(`figure.chart[data-chart-id="${id}"] .chart-stage`)
      if (st) st.style.width = ''
    }, forced.id)
    await page.waitForTimeout(400)
  }
  if (!(await chip.count())) {
    ctx.fail(`${context}: no chip on screen${searched ? `, nor one that packs on ${searched}` : ''}; the popover is not exercised`)
    await release()
    return
  }
  const fig = page.locator('figure.chart[data-verify]:visible', { has: page.locator('g.badge-btn') }).first()
  const id = await fig.getAttribute('data-chart-id')
  const sign = await chip.getAttribute('data-sign')
  const pop = fig.locator('.chart-popover[role="dialog"]')
  const bad = []
  // no chip's box meets a numeral's ink or the Moon ring (QA U2-q1 item 4): the chip's rect against each numeral's ink
  // (its advance across, Chromium's ascent and descent of the drawn text in its face) and the ring's stroked disc; a
  // touch is allowed, an overlap is not
  const meet = await fig.evaluate((f) => {
    const svg = f.querySelector('svg.chart-svg')
    const cv = document.createElement('canvas').getContext('2d')
    const inkOf = (t) => {
      const b = t.getBBox()
      const st = getComputedStyle(t)
      cv.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      const m = cv.measureText(t.textContent ?? '')
      const y = Number(t.getAttribute('y'))
      return { x0: b.x, y0: y - m.actualBoundingBoxAscent, x1: b.x + b.width, y1: y + m.actualBoundingBoxDescent, what: `${t.getAttribute('class')} "${t.textContent}"` }
    }
    const nums = [...svg.querySelectorAll('text.sign-num, text.bnum, text.sabbr')].filter((t) => (t.textContent ?? '').trim()).map(inkOf)
    const rings = [...svg.querySelectorAll('circle.cring')].map((c) => ({ cx: Number(c.getAttribute('cx')), cy: Number(c.getAttribute('cy')), r: Number(c.getAttribute('r')) + parseFloat(getComputedStyle(c).strokeWidth || '0') / 2 }))
    const out = []
    const chips = [...svg.querySelectorAll('g.badge-btn rect.more')]
    for (const r of chips) {
      const c = { x0: Number(r.getAttribute('x')), y0: Number(r.getAttribute('y')), x1: Number(r.getAttribute('x')) + Number(r.getAttribute('width')), y1: Number(r.getAttribute('y')) + Number(r.getAttribute('height')) }
      const label = r.closest('g.badge-btn')?.querySelector('text')?.textContent ?? '+?'
      for (const n of nums) {
        const ox = Math.min(c.x1, n.x1) - Math.max(c.x0, n.x0)
        const oy = Math.min(c.y1, n.y1) - Math.max(c.y0, n.y0)
        if (ox > 0.01 && oy > 0.01) out.push(`chip "${label}" over ${n.what} (${ox.toFixed(2)} × ${oy.toFixed(2)} px)`)
      }
      for (const g of rings) {
        const dx = Math.max(c.x0 - g.cx, 0, g.cx - c.x1)
        const dy = Math.max(c.y0 - g.cy, 0, g.cy - c.y1)
        const d = Math.hypot(dx, dy)
        if (d < g.r - 0.01) out.push(`chip "${label}" over the Moon ring (${(g.r - d).toFixed(2)} px into it)`)
      }
    }
    return { n: chips.length, nums: nums.length, rings: rings.length, out }
  })
  for (const m of meet.out) bad.push(m)
  const open = async () => {
    const b = await chip.locator('rect.more').evaluate((r) => {
      r.scrollIntoView({ block: 'center' })
      const q = r.getBoundingClientRect()
      return { x: q.left + q.width / 2, y: q.top + q.height / 2 }
    })
    await page.mouse.click(b.x, b.y)
    await pop.waitFor({ timeout: 3_000 })
  }
  const focusedHit = () => page.evaluate(() => document.activeElement?.getAttribute('data-hit') ?? document.activeElement?.tagName ?? null)
  await open()
  // The figure and the popover together: the popover reaches past a narrowed figure (INT-R q1: the shot of the figure
  // alone cut it off after its fifth row, Close and all).
  await ctx.shot(`${context.replace(/\s+/g, '-')}-chip-popover`, [fig, pop], { hover: true })
  const f = await pop.evaluate((d) => {
    const h = document.getElementById(d.getAttribute('aria-labelledby') ?? '')
    return {
      head: h ? h.textContent.replace(/\s+/g, ' ').trim() : null,
      items: [...d.querySelectorAll('li')].map((li) => ({ label: li.getAttribute('aria-label'), name: li.querySelector('.pop-nm')?.textContent ?? '', text: li.textContent })),
      focus: d.contains(document.activeElement) ? document.activeElement.textContent : null,
    }
  })
  if (!f.head || !/^House \S+ \S/.test(f.head)) bad.push(`heading "${f.head}"`)
  // the accessible name, as an assistive technology computes it: `House 2 Siṃha`, the number and the sign apart
  if (!(await fig.getByRole('dialog', { name: /^House \S+ \S/ }).count())) bad.push(`no dialog named "House <n> <sign>"`)
  if (!f.items.length) bad.push('no item')
  for (const it of f.items) {
    if (!it.label || /[°′″]/.test(it.label)) bad.push(`item "${it.text}" aria-label "${it.label}"`)
    if (/^(Hora|Ghati|Bhava|Arudha|Dhuma|Vyatipata|Parivesha|Indrachapa|Mandi)\b/.test(it.name)) bad.push(`ASCII name "${it.name}"`)
    if (!it.name) bad.push(`item "${it.text}" has no name`)
  }
  if (f.focus !== 'Close') bad.push(`focus in the popover on "${f.focus}"`)
  // the list is one table (issue U2-cq1 popover: the narrow tile held the dialog at its 180 px floor, Ju's row wrapped
  // "JuR" over "18°34′", and each row set its name after its own token, 17 px of spread): every row one line, every
  // name at one x, every degree ending at one x, nothing cut, and the dialog its own width, not the stage's
  const judgeList = async (when) => {
    const list = await pop.evaluate((d) => {
      const rows = [...d.querySelectorAll('li')].map((li) => {
        const cs = getComputedStyle(li)
        const lh = parseFloat(cs.lineHeight) || 1.2 * parseFloat(cs.fontSize)
        const deg = li.querySelector('.pop-deg')
        return {
          id: li.querySelector('.ct-tok b')?.textContent ?? '?',
          h: li.getBoundingClientRect().height,
          one: Math.max(parseFloat(cs.minHeight) || 0, lh),
          tok: li.querySelector('.ct-tok')?.getBoundingClientRect().left ?? NaN,
          nm: li.querySelector('.pop-nm')?.getBoundingClientRect().left ?? NaN,
          deg: deg && deg.textContent ? deg.getBoundingClientRect().right : null,
        }
      })
      const stage = d.closest('.chart-stage')?.getBoundingClientRect().width ?? 0
      return { rows, w: d.getBoundingClientRect().width, sw: d.scrollWidth, cw: d.clientWidth, stage }
    })
    const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0)
    for (const r of list.rows) if (r.h > r.one + 0.5) bad.push(`${when}: row ${r.id} wraps (${r.h.toFixed(1)} px tall, one line is ${r.one} px)`)
    const xs = { token: list.rows.map((r) => r.tok), name: list.rows.map((r) => r.nm), 'degree end': list.rows.map((r) => r.deg).filter((x) => x !== null) }
    for (const [k, v] of Object.entries(xs)) if (v.some((x) => !Number.isFinite(x)) || spread(v) > 0.5) bad.push(`${when}: ${k} x spread ${spread(v).toFixed(1)} px over ${v.length} rows`)
    if (list.sw > list.cw + 0.5) bad.push(`${when}: the list is cut (${list.sw} px of content in ${list.cw})`)
    return `${when} ${list.w.toFixed(0)} px over a ${list.stage.toFixed(0)} px stage`
  }
  const lists = [await judgeList('light')]
  // placed at the chip (under it, or over it when the room below is short) and inside the viewport and every clipping
  // ancestor on all four sides (issue U2-qa1-15)
  const geo = await pop.evaluate((d, sg) => {
    const c = d.closest('figure').querySelector(`g.badge-btn[data-sign="${sg}"] rect.more`)
    const p = d.getBoundingClientRect()
    const q = c.getBoundingClientRect()
    const de = document.documentElement
    const room = { l: 0, t: 0, r: de.clientWidth, b: de.clientHeight }
    for (let a = d.parentElement; a && a !== document.body && a !== de; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
      const b = a.getBoundingClientRect()
      room.l = Math.max(room.l, b.left + a.clientLeft)
      room.t = Math.max(room.t, b.top + a.clientTop)
      room.r = Math.min(room.r, b.left + a.clientLeft + a.clientWidth)
      room.b = Math.min(room.b, b.top + a.clientTop + a.clientHeight)
    }
    return { p: { l: p.left, t: p.top, r: p.right, b: p.bottom }, q: { l: q.left, t: q.top, r: q.right, b: q.bottom }, room }
  }, sign)
  const { p: pr, q: cr, room } = geo
  if (pr.l < room.l - 0.5 || pr.t < room.t - 0.5 || pr.r > room.r + 0.5 || pr.b > room.b + 0.5) bad.push(`popover ${JSON.stringify(pr)} leaves its room ${JSON.stringify(room)}`)
  const clampedX = Math.abs(pr.r - (room.r - 8)) <= 1 || Math.abs(pr.l - (room.l + 8)) <= 1
  const clampedY = Math.abs(pr.b - (room.b - 8)) <= 1 || Math.abs(pr.t - (room.t + 8)) <= 1
  if (!clampedX && Math.abs(pr.l - cr.l) > 2) bad.push(`popover left ${pr.l.toFixed(1)}, chip left ${cr.l.toFixed(1)} (offset from its chip)`)
  if (!clampedY && !(pr.t >= cr.b - 0.5 && pr.t <= cr.b + 8) && !(pr.b <= cr.t + 0.5 && pr.b >= cr.t - 8)) bad.push(`popover ${pr.t.toFixed(1)}–${pr.b.toFixed(1)} not at the chip ${cr.t.toFixed(1)}–${cr.b.toFixed(1)}`)
  await page.keyboard.press('Escape')
  await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('Escape did not close it'))
  if ((await focusedHit()) !== sign) bad.push(`after Escape the focus is on ${await focusedHit()}, not house sign ${sign}`)
  await open()
  await pop.getByRole('button', { name: 'Close' }).click()
  await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('Close did not close it'))
  if ((await focusedHit()) !== sign) bad.push(`after Close the focus is on ${await focusedHit()}, not house sign ${sign}`)
  await open()
  await page.mouse.click(2, 2)
  await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('an outside click did not close it'))
  // by keyboard: the chip's house, ↓ until the token ring is on the chip, Enter
  await fig.locator(`polygon.cell-hit[data-hit="${sign}"]`).focus()
  let onChip = false
  for (let i = 0; i < 12 && !onChip; i++) {
    await page.keyboard.press('ArrowDown')
    onChip = ((await fig.locator('rect.tring').getAttribute('data-id').catch(() => null)) ?? '').startsWith('more:')
  }
  if (!onChip) bad.push('↓ never reached the chip')
  else {
    await page.keyboard.press('Enter')
    await pop.waitFor({ timeout: 2_000 }).catch(() => bad.push('Enter on the chip did not open the list'))
    await page.keyboard.press('Escape')
    await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('Escape did not close the keyboard-opened list'))
  }
  // Tab from Close: the dialog closes where the focus went, so it never hides the next tab stop (WCAG 2.4.11)
  await open()
  await page.keyboard.press('Tab')
  await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('Tab out of the dialog left it open'))
  const after = await page.evaluate(() => {
    const a = document.activeElement
    if (!a || a === document.body) return { tag: 'BODY', covered: false, hit: null }
    const r = a.getBoundingClientRect()
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { tag: a.tagName, hit: a.getAttribute('data-hit'), covered: !!top?.closest('.chart-popover') }
  })
  if (after.tag === 'BODY') bad.push('Tab out of the dialog dropped the focus to <body>')
  if (after.covered) bad.push(`after Tab the focused ${after.tag} lies under a popover`)
  // Escape with the focus elsewhere is the shell's: the focus stays where it is (never pulled back to the chip's house)
  await open()
  const other = fig.locator(`polygon.cell-hit:not([data-hit="${sign}"])`).first()
  const otherSign = await other.getAttribute('data-hit')
  await other.focus()
  await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('moving the focus out of the dialog left it open'))
  await page.keyboard.press('Escape')
  if ((await focusedHit()) !== otherSign) bad.push(`Escape with the focus on house sign ${otherSign} moved it to ${await focusedHit()}`)
  // a new scene (the style key) unmounts the dialog while it holds the focus: the house takes it, not <body>
  await open()
  // the figure by its id: after the style key the first figure with a chip may be another one
  const same = page.locator(`figure.chart[data-chart-id="${id}"]`).first()
  const styleOf = () => same.evaluate((el) => (el.className.match(/chart-(north|south|east)/) ?? [])[1] ?? null)
  const style0 = await styleOf()
  await page.keyboard.press('s')
  await page.waitForFunction(([cid, s0]) => !document.querySelector(`figure.chart[data-chart-id="${cid}"]`)?.classList.contains(`chart-${s0}`), [id, style0], { timeout: 3_000 }).catch(() => bad.push('the style key did not change the chart style'))
  await same.locator('.chart-popover[role="dialog"]').waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push('a new scene left the dialog open'))
  const onNew = await page.evaluate(() => {
    const a = document.activeElement
    return { hit: a?.getAttribute('data-hit') ?? null, fig: a?.closest('figure.chart')?.getAttribute('data-chart-id') ?? null, tag: a?.tagName ?? null }
  })
  if (onNew.hit !== sign || onNew.fig !== id) bad.push(`after the style key the focus is on ${onNew.tag} ${onNew.fig ?? ''} ${onNew.hit ?? ''}, not house sign ${sign} of ${id}`)
  // back to the style the check started in
  for (let i = 0; i < 2 && (await styleOf()) !== style0; i++) await page.keyboard.press('s')
  if ((await styleOf()) !== style0) bad.push(`the style did not return to ${style0}`)
  await page.keyboard.press('Escape')
  // the list again in the dark theme and at the compact tier (1280 × 900), each shot: its ground, the names' text-3 and a
  // transit's text-2 are tokens, and its width is the list's own at either window; then the window and theme it had
  const win0 = await ctx.app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.isVisible() && !x.isDestroyed())
    const [cw, ch] = w.getContentSize()
    return { cw, ch, z: w.webContents.getZoomFactor() }
  })
  const theme0 = await page.evaluate(async () => (await window.jyotish.getSettings())?.value?.display?.theme ?? 'parchment-light')
  for (const [w, theme] of [
    [win0.cw, 'parchment-dark'],
    [1280, 'parchment-light'],
    [1280, 'parchment-dark'],
  ]) {
    const when = `${w} ${theme.replace('parchment-', '')}`
    if (w === 1280) await ctx.setWindow(1280, 900)
    await ctx.setTheme(theme)
    await open()
    await ctx.shot(`${context.replace(/\s+/g, '-')}-chip-popover-${w}-${theme.replace('parchment-', '')}`, [fig, pop], { hover: true })
    lists.push(await judgeList(when))
    await page.keyboard.press('Escape')
    await pop.waitFor({ state: 'detached', timeout: 2_000 }).catch(() => bad.push(`${when}: Escape did not close it`))
  }
  await ctx.setTheme(theme0)
  await ctx.setWindow(win0.cw, win0.ch, win0.z)
  await page.keyboard.press('Tab')
  await release()
  ctx.check(bad.length === 0, `${context} chip popover (${forced ? `drawn at ${forced.s} px, the first edge under its ${forced.from} where a chip packs (${forced.tried} edge(s) passed over where its chip did not pack), ` : ''}${id}, house of sign ${sign}; ${meet.n} chip(s) clear of ${meet.nums} numeral(s) and ${meet.rings} ring(s)): placed at its chip inside its room, "${f.head}" names the dialog, ${f.items.length} bodies with IAST names and spoken labels in one table (${lists.join(', ')}: every row one line, the names at one x, the degrees ending at one x); Esc, Close and an outside click dismiss it; Esc and Close return the focus; ↓ Enter opens it; Tab out closes it uncovered; Esc elsewhere leaves the focus; a new scene hands the focus to the house${bad.length ? ` (${bad.join('; ')})` : ''}`)
}

/** The shell's one polite live region, after its 250 ms debounce and the frame it re-sets the text on. */
async function spoken(page) {
  return page.evaluate(async () => {
    const read = () => (document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? '').trim()
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
    // the announcer's 250 ms debounce (state.tsx `announce`): a page timer set after its own fires after it, and the
    // region is then cleared and set again a frame later; read until two reads a frame apart agree (at most 2 s)
    await new Promise((r) => setTimeout(r, 250))
    let last = read()
    const end = performance.now() + 2000
    while (performance.now() < end) {
      await frame()
      const now = read()
      if (now !== '' && now === last) return now
      last = now
    }
    return last
  })
}

/**
 * A varga tile other than D1 (no dṛṣṭi sentence, no pill): ↓ to a graha and Enter selects it and says `<Graha> selected`, the house
 * label says so too; a second Enter clears it and says `Selection cleared` (issue U2-r2-4: the token is a virtual item).
 */
export async function verifyTileSelectSpoken(ctx, context) {
  const { page } = ctx
  // not the D1 tile: D1 adds the dṛṣṭi sentence (`Sun selected. Sun aspects …`)
  const fig = page.locator('figure.chart.compact[data-verify]:visible:not([data-varga="D1"])').first()
  if (!(await fig.count())) return ctx.fail(`${context} select: no varga tile on screen`)
  const id = await fig.getAttribute('data-chart-id')
  const bad = []
  await page.keyboard.press('Escape')
  await fig.locator('polygon.cell-hit[tabindex="0"]').focus()
  // the first house holding a graha: → until ↓ rings one (not As, not a chip)
  let tok = null
  for (let i = 0; i < 12 && !tok; i++) {
    for (let j = 0; j < 6 && !tok; j++) {
      await page.keyboard.press('ArrowDown')
      // read at once: the ring is absent on the house, and a locator would wait for it
      const d = await fig.evaluate((f) => f.querySelector('rect.tring')?.getAttribute('data-id') ?? null)
      if (!d) break
      if (d !== 'As' && !d.startsWith('more:')) tok = d
    }
    if (!tok) {
      await page.keyboard.press('Escape')
      await page.keyboard.press('ArrowRight')
    }
  }
  if (!tok) return ctx.fail(`${context} select: no graha token reached by ↓ in ${id}`)
  const names = { Su: 'Sun', Mo: 'Moon', Ma: 'Mars', Me: 'Mercury', Ju: 'Jupiter', Ve: 'Venus', Sa: 'Saturn', Ra: 'Rahu', Ke: 'Ketu' }
  await page.keyboard.press('Enter')
  let said = await spoken(page)
  if (said !== `${names[tok]} selected`) bad.push(`Enter on ${tok} spoke "${said}"`)
  const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
  if (!label.endsWith(`; ${names[tok]} selected`)) bad.push(`the house label does not say ${names[tok]} is selected ("${label.slice(-60)}")`)
  await page.keyboard.press('Enter')
  said = await spoken(page)
  if (said !== 'Selection cleared') bad.push(`a second Enter spoke "${said}"`)
  const left = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
  if (/ selected$/.test(left)) bad.push('the house label still says selected')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  ctx.check(bad.length === 0, `${context} select (${id}): Enter on ${tok} says "${names[tok]} selected" and the house says so; Enter again says "Selection cleared"${bad.length ? ` (${bad.join('; ')})` : ''}`)
}

/**
 * Unknown birth time (unknown-time UT-7): on every chart on screen, a graha token is drawn open (grey text, a dotted
 * underline or a dotted lagna-lord rule, spoken "(sign varies with birth time)") exactly when the engine lists its sign as
 * indeterminate, and the lagna marks are dashed and every house is spoken "(varies with birth time)" exactly when house
 * 1's sign is. Its R, C and D1 arrow each by its own key: on a fixed sign an open mark is grey over a dotted rule of its
 * own (`line.mu`), a fixed one neither; under Increase Contrast, and for an R or C on the focused graha's pill, the rule
 * alone (the grey is the mark's own ink there).
 * North's Moon's-sign ring is dashed (grey but under Increase Contrast) exactly where the engine leaves that chart's Moon
 * sign open, its dash closing the circle in whole periods (QA U2-q1 item 1, ruling W8: it was solid beside an open Moon).
 * Every dotted rule (the "varies" underline, an open mark's rule, the open lagna's lord rule) is whole dashes: its length
 * k·period + dash (QA U2-q1 item 3: a part-dot frayed its end). The legend on screen draws its samples as the charts draw
 * them (QA U2-q1 item 2): the As, the lagna lord and the marker sample in their D1 token's own fill, each with the
 * dotted underline exactly where that token has its sign open, a whole-open marker sample's letters worded "(time
 * unknown)", and the ring sample dashed exactly where a chart on screen dashes its ring; the arrow key's two rules, where
 * both arrows are ruled, part by twice their dash gap or more (w2r #28: 2 px apart they read as one run).
 * `keys` is the engine's `indeterminate` list for the chart on screen. `opts.minOpenFixed`: a pass meant to show open
 * marks on a fixed sign fails when it finds fewer (it passed vacuously once Mercury's C on 3 Mar was rightly fixed).
 * Returns the number of tokens checked.
 */
export async function verifyChartVaries(ctx, context, keys, opts = {}) {
  const { minOpenFixed = 0 } = opts
  const k = new Set(keys)
  // the points the engine lists a varga's sign apart from its part for (`vargas.<K>.<P>.sign`, unknown-time UT-7.2)
  const signKeyed = new Set([...k].map((x) => /^vargas\.D\d+\.([A-Za-z0-9]+)\.sign$/.exec(x)?.[1]).filter(Boolean))
  const figs = await ctx.page.evaluate(() =>
    [...document.querySelectorAll('figure.chart[data-varga]')]
      .filter((f) => f.getClientRects().length && f.querySelector('svg.chart-svg') && !f.querySelector('g.av-numbers'))
      .map((f) => {
        const svg = f.querySelector('svg.chart-svg')
        // a graha drawn in plain ink (not open, not dimmed, not a secondary point) to compare the grey with
        const GR = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke']
        const plain = [...svg.querySelectorAll('g.lbl[data-kind="natal"]:not(.varies) text.tk:not(.dim)')].find((t) => GR.includes(t.closest('g.lbl').getAttribute('data-id')))
        const plainFill = plain ? getComputedStyle(plain).fill : null
        const dashed = (el) => !!el && getComputedStyle(el).strokeDasharray !== 'none'
        // whether the theme greys at all: Increase Contrast sets --text-3 to --text-2 (tokens.css)
        const root = getComputedStyle(svg)
        const greyable = root.getPropertyValue('--text-3').trim() !== root.getPropertyValue('--text-2').trim()
        // the dash pattern of a stroke (px), and whether a dotted line is whole dashes: k·(dash + gap) + dash
        const dashOf = (el) =>
          getComputedStyle(el)
            .strokeDasharray.split(/[ ,]+/)
            .map(parseFloat)
            .filter((v) => Number.isFinite(v))
        const wholeLine = (l) => {
          const [a, b] = dashOf(l)
          if (!(a > 0) || !(b > 0)) return null
          const len = Math.abs(Number(l.getAttribute('x2')) - Number(l.getAttribute('x1')))
          const q = (len - a) / (a + b)
          return { cls: l.getAttribute('class'), len: Math.round(len * 100) / 100, ok: q > 0.98 && Math.abs(q - Math.round(q)) < 0.02 }
        }
        // --text-2 as this svg resolves it (the ring's plain ink): an open ring greys off it but under Increase Contrast
        const probe = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        probe.style.stroke = 'var(--text-2)'
        svg.appendChild(probe)
        const text2 = getComputedStyle(probe).stroke
        probe.remove()
        const ringEl = svg.querySelector('circle.cring')
        const ring = ringEl
          ? (() => {
              const [a, b] = dashOf(ringEl)
              const c = 2 * Math.PI * Number(ringEl.getAttribute('r'))
              const q = a > 0 && b > 0 ? c / (a + b) : null
              return {
                open: ringEl.classList.contains('vy'),
                dashed: dashed(ringEl),
                grey: getComputedStyle(ringEl).stroke !== text2,
                whole: q === null ? null : Math.abs(q - Math.round(q)) < 0.01,
                num: [...svg.querySelectorAll('text.sign-num')].find((t) => Math.hypot(Number(t.getAttribute('x')) - Number(ringEl.getAttribute('cx')), Number(t.getAttribute('y')) - Number(ringEl.getAttribute('cy'))) < Number(ringEl.getAttribute('r')) + 2)?.textContent ?? null,
              }
            })()
          : null
        return {
          id: f.getAttribute('data-chart-id'),
          varga: f.getAttribute('data-varga'),
          from: f.getAttribute('data-from') ?? 'lagna',
          greyable,
          ring,
          dotted: [...svg.querySelectorAll('g.lbl line.vu, g.lbl line.mu, g.lbl line.ll.vy')].map(wholeLine).filter(Boolean),
          // the D1's tokens as drawn, for the legend's samples: each one's fill, its dotted underline and its rule
          drawn: Object.fromEntries(
            [...svg.querySelectorAll('g.lbl[data-kind="natal"]')].map((g) => [
              g.querySelector('text.tk')?.textContent ?? '',
              {
                id: g.getAttribute('data-id'),
                open: g.classList.contains('varies'),
                fill: getComputedStyle(g.querySelector('text.tk')).fill,
                // a dimmed token (another focus) or the focused one (its pill) keeps another ink than the legend's sample
                inked: !g.classList.contains('sel') && !g.querySelector('text.tk.dim'),
                vu: !!g.querySelector('line.vu'),
                ll: g.querySelector('line.ll') ? dashed(g.querySelector('line.ll')) : null,
              },
            ]),
          ),
          marks: [...svg.querySelectorAll('.lagna-mark, .lagna-edge')].map((m) => m.classList.contains('vy') && dashed(m)),
          label: svg.getAttribute('aria-label') ?? f.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '',
          houses: [...svg.querySelectorAll('polygon.cell-hit')].map((p) => p.getAttribute('aria-label') ?? ''),
          tokens: [...svg.querySelectorAll('g.lbl[data-kind="natal"]')].map((g) => {
            const tk = g.querySelector('text.tk')
            const vu = g.querySelector('line.vu')
            const ll = g.querySelector('line.ll')
            // the marker run letter by letter (ruling W8, QA U2-q1 item 3): the run greys whole (text.mk.vy) or an open
            // letter alone (tspan.vy); a letter is grey when it is so classed and its fill is not the run's plain ink.
            // Two grounds keep the plain mark's own ink, --text-2, on an open letter, so there the grey cannot differ and the
            // dotted rule under the letter (line.mu, Wave 2A U2-f3 item 2), required everywhere, is what says it: Increase
            // Contrast (--text-3 is --text-2) and the focused graha's pill (g.lbl.sel: --text-3 falls under 4.5:1 on
            // --accent-wash, so chart.css `.lbl.sel .mk .vy` paints the letter --text-2; QA reopened, this check had
            // demanded a grey the design does not draw there and reported every focused open letter "drawn in ink")
            const mk = g.querySelector('text.mk')
            const plainMk = [...svg.querySelectorAll('g.lbl[data-kind="natal"]:not(.varies) text.mk:not(.vy):not(.dim)')].find((m) => !m.querySelector('tspan.vy'))
            const mkInk = plainMk ? getComputedStyle(plainMk).fill : null
            const onPill = g.classList.contains('sel')
            const greyEl = (el) => !greyable || onPill || mkInk === null || getComputedStyle(el).fill !== mkInk
            const rules = [...g.querySelectorAll('line.mu')].map((l) => ({ x1: Number(l.getAttribute('x1')), x2: Number(l.getAttribute('x2')), y: Number(l.getAttribute('y1')), dashed: dashed(l) }))
            // a rule under a mark: dotted, below its ink's foot, across at least half of it
            const ruled = (ext) => rules.some((u) => u.dashed && u.y > ext.y1 && Math.min(u.x2, ext.x1) - Math.max(u.x1, ext.x0) >= (ext.x1 - ext.x0) / 2)
            const touched = (ext) => rules.some((u) => Math.min(u.x2, ext.x1) - Math.max(u.x1, ext.x0) > 0.5)
            const chars = mk ? [...(mk.textContent ?? '')] : []
            const letters = chars.map((ch, i) => {
              const sp = mk.querySelector('tspan') ? [...mk.querySelectorAll('tspan')].find((t) => [...(t.textContent ?? '')].includes(ch)) : null
              const el = sp ?? mk
              const e = mk.getExtentOfChar(i)
              const ext = { x0: e.x, x1: e.x + e.width, y1: Number(mk.getAttribute('y')) }
              return { text: ch, grey: (el.classList.contains('vy') || mk.classList.contains('vy')) && greyEl(el), ruled: ruled(ext), touched: touched(ext) }
            })
            // the arrow is a shape (3:1, WCAG 1.4.11): --text-3 holds 3:1 on the pill too (chartScene.test.ts), so chart.css
            // keeps it grey there and only Increase Contrast takes its grey away
            const arw = g.querySelector('path.arw')
            const plainArw =[...svg.querySelectorAll('g.lbl[data-kind="natal"]:not(.varies) path.arw:not(.vy):not(.dim)')][0]
            const ab = arw ? arw.getBBox() : null
            const aExt = ab ? { x0: ab.x, x1: ab.x + ab.width, y1: ab.y + ab.height } : null
            // its direction from its path (chartScene `arrowPath`: the shaft `M cx y1 V y2` first, upward where y2 < y1)
            const shaft = arw ? /^M\s*[-\d.]+[ ,]([-\d.]+)\s*V\s*([-\d.]+)/.exec(arw.getAttribute('d') ?? '') : null
            const arrow = arw
              ? { dir: shaft ? (Number(shaft[2]) < Number(shaft[1]) ? 'up' : 'down') : null, grey: arw.classList.contains('vy') && (!greyable || !plainArw || getComputedStyle(arw).stroke !== getComputedStyle(plainArw).stroke), ruled: ruled(aExt), touched: touched(aExt) }
              : null
            return {
              id: g.getAttribute('data-id'),
              open: g.classList.contains('varies'),
              grey: tk.classList.contains('vy') && (plainFill === null || getComputedStyle(tk).fill !== plainFill),
              vu: vu ? dashed(vu) : null,
              ll: ll ? (ll.classList.contains('vy') ? dashed(ll) : false) : null,
              letters,
              arrow,
              rules: rules.length,
            }
          }),
        }
      }),
  )
  // the chart legends on screen: each sample as drawn (its abbreviation's fill, its dotted underline and rule), the
  // marker key's words, the ring sample's dash and words
  const legends = await ctx.page.evaluate(() =>
    [...document.querySelectorAll('.chart-legend')]
      .filter((l) => l.getClientRects().length)
      .map((l) => {
        const key = (kk) => l.querySelector(`.lk[data-key="${kk}"]`)
        const dashed = (el) => !!el && getComputedStyle(el).strokeDasharray !== 'none'
        const sample = (kk) => {
          const el = key(kk)
          const ab = el?.querySelector('text.lg-ab')
          if (!ab) return null
          const vu = el.querySelector('line.lg-vu')
          return { text: ab.textContent, tr: ab.classList.contains('tr'), fill: getComputedStyle(ab).fill, open: ab.classList.contains('vy'), vu: vu ? dashed(vu) : null, ll: el.querySelector('line.lg-ll') ? dashed(el.querySelector('line.lg-ll')) : null, words: el.lastElementChild?.textContent ?? '' }
        }
        const ring = key('mark')?.querySelector('circle.lg-ring')
        // its dotted samples, whole dashes as the charts' (k·period + dash)
        const dotted = [...l.querySelectorAll('line.lg-vu, line.lg-mu, line.lg-ll.vy')].map((ln) => {
          const [a, b] = getComputedStyle(ln).strokeDasharray.split(/[ ,]+/).map(parseFloat)
          const len = Math.abs(Number(ln.getAttribute('x2')) - Number(ln.getAttribute('x1')))
          const q = (len - a) / (a + b)
          return { cls: ln.getAttribute('class'), len: Math.round(len * 100) / 100, ok: a > 0 && b > 0 && q > 0.98 && Math.abs(q - Math.round(q)) < 0.02 }
        })
        // the arrow key: each sample's direction, whether it is drawn open (grey, `.vy`) over a dotted rule of its own
        // (a `line.lg-mu` across at least half of its ink), and the key's words
        const ak = key('arrows')
        const arrows = ak
          ? {
              words: ak.lastElementChild?.textContent ?? '',
              samples: [...ak.querySelectorAll('path.lg-arw')].map((p) => {
                const b = p.getBBox()
                const ruled = [...ak.querySelectorAll('line.lg-mu')].some((ln) => {
                  const x1 = Math.min(Number(ln.getAttribute('x1')), Number(ln.getAttribute('x2')))
                  const x2 = Math.max(Number(ln.getAttribute('x1')), Number(ln.getAttribute('x2')))
                  return dashed(ln) && Math.min(x2, b.x + b.width) - Math.max(x1, b.x) >= b.width / 2
                })
                return { dir: p.getAttribute('data-dir'), open: p.classList.contains('vy'), ruled }
              }),
              // its rules' extents left to right and each one's dash gap: two rules part by twice the gap or more
              rules: [...ak.querySelectorAll('line.lg-mu')]
                .map((ln) => {
                  const xs = [Number(ln.getAttribute('x1')), Number(ln.getAttribute('x2'))]
                  return { x1: Math.min(...xs), x2: Math.max(...xs), gap: parseFloat(getComputedStyle(ln).strokeDasharray.split(/[ ,]+/)[1]) }
                })
                .sort((a, b) => a.x1 - b.x1),
            }
          : null
        return {
          dotted,
          arrows,
          lagna: sample('lagna'),
          lord: sample('lord'),
          markers: sample('markers'),
          ring: ring ? { dashed: dashed(ring), open: ring.classList.contains('vy'), num: ring.parentElement.querySelector('text.lg-num')?.textContent ?? null, words: key('mark').lastElementChild?.textContent ?? '' } : null,
        }
      }),
  )
  const bad = []
  let n = 0
  let marksN = 0
  let marksOpen = 0
  let marksRuled = 0
  let ringsN = 0
  let ringsOpen = 0
  let dottedN = 0
  for (const f of figs) {
    const vk = f.from === 'moon' ? 'D1' : f.varga
    // a varga states the sign: the sign-only key where the engine sign-keys the point (UT-7.2), else the
    // sign-and-part key (the Lagna and its points, listed in every varga all day; an engine before UT-7.2)
    const openSign = (p) =>
      p === 'As'
        ? vk === 'D1'
          ? k.has('lagna') || k.has('vargas.D1.As')
          : k.has(`vargas.${vk}.As${signKeyed.has('As') ? '.sign' : ''}`)
        : vk === 'D1'
          ? k.has(`bodies.${p}.sign`) || k.has(`vargas.D1.${p}`)
          : k.has(`vargas.${vk}.${p}${signKeyed.has(p) ? '.sign' : ''}`)
    const lagnaOpen = f.from === 'moon' ? openSign('Mo') : openSign('As')
    if (f.marks.length && f.marks.some((m) => m !== lagnaOpen)) bad.push(`${f.id}: lagna marks ${f.marks.map((m) => (m ? 'dashed' : 'solid')).join('/')}, the engine has house 1 ${lagnaOpen ? 'open' : 'fixed'}`)
    if (lagnaOpen && f.houses.some((h) => !/^House \d+ \(varies with birth time\)/.test(h))) bad.push(`${f.id}: a house label does not say its sign varies`)
    if (!lagnaOpen && f.houses.some((h) => /varies with birth time\)/.test(h.split(',')[0]))) bad.push(`${f.id}: a house label says house 1 varies`)
    let want = 0
    for (const t of f.tokens) {
      if (!POINTS.includes(t.id)) continue
      n += 1
      const o = openSign(t.id)
      if (o) want += 1
      // an open sign: grey, and either its own dotted underline or (the lagna lord) its dotted rule
      const marked = t.open && t.grey && (t.vu === true || t.ll === true) && !(t.vu !== null && t.ll !== null)
      // a fixed sign: nothing of its own; its lagna-lord rule is dotted only when the lagna is open
      const clean = !t.open && !t.grey && t.vu === null && (t.ll === null || t.ll === lagnaOpen)
      if (o ? !marked : !clean) bad.push(`${f.id} ${t.id}: open ${t.open} grey ${t.grey} underline ${t.vu} rule ${t.ll}; the engine has its sign ${o ? 'open' : 'fixed'}`)
      // its R and C, each by its own key (ruling W8): the R by the graha's motion (`bodies.<P>.motion`), the C by its
      // combustion (`dignity.combustion.<P>`, the engine's per-graha key since the Wave 2A close; it read the coarse
      // `dignity`, which another graha raised: Mercury, combust all day on Chennai 3 Mar 1980, was wanted open); a
      // token whose sign is open greys whole, its marks with it, its own underline saying so (no mark rule). On a fixed
      // sign an open letter is grey over a dotted rule of its own, a fixed one neither (Wave 2A U2-f3 item 2). Letters
      // R / C or व / अ
      for (const ch of t.letters) {
        const isC = ch.text === 'C' || ch.text === 'अ'
        const want = o || (isC ? k.has(`dignity.combustion.${t.id}`) : k.has(`bodies.${t.id}.motion`))
        marksN += 1
        if (want) marksOpen += 1
        if (ch.grey !== want) bad.push(`${f.id} ${t.id}: its ${isC ? 'combustion' : 'retrograde'} mark "${ch.text}" drawn ${ch.grey ? 'grey' : 'in ink'}; the engine has it ${want ? 'open' : 'fixed'}`)
        if (!o && want && !ch.ruled) bad.push(`${f.id} ${t.id}: its open ${isC ? 'combustion' : 'retrograde'} mark "${ch.text}" has no dotted rule under it`)
        if (!(want && !o) && ch.touched) bad.push(`${f.id} ${t.id}: a dotted rule under its ${want ? 'mark "' + ch.text + '" on an open sign' : 'fixed mark "' + ch.text + '"'}`)
        if (!o && want) marksRuled += 1
      }
      // its D1 arrow (a D1-like chart: the D1 or Candra lagna), by the graha's D1 dignity key; a varga's arrow is its sign's
      if (t.arrow) {
        const want = o || (vk === 'D1' && (k.has(`vargas.D1.${t.id}.dignity`) || k.has(`bodies.${t.id}.sign`)))
        marksN += 1
        if (want) marksOpen += 1
        if (t.arrow.grey !== want) bad.push(`${f.id} ${t.id}: its arrow drawn ${t.arrow.grey ? 'grey' : 'in ink'}; the engine has its dignity ${want ? 'open' : 'fixed'}`)
        if (!o && want && !t.arrow.ruled) bad.push(`${f.id} ${t.id}: its open arrow has no dotted rule under it`)
        if (!(want && !o) && t.arrow.touched) bad.push(`${f.id} ${t.id}: a dotted rule under its ${want ? 'arrow on an open sign' : 'fixed arrow'}`)
        if (!o && want) marksRuled += 1
      }
      if (o && t.rules) bad.push(`${f.id} ${t.id}: ${t.rules} mark rule(s) beside its own underline (its sign is open)`)
    }
    const said = f.houses.join(' ').split('(sign varies with birth time)').length - 1
    if (said < want) bad.push(`${f.id}: ${want} open tokens, the house labels speak ${said}`)
    // the Moon's-sign ring (North; never the Candra lagna chart's): dashed and grey exactly where the Moon's sign is open
    if (f.ring) {
      ringsN += 1
      const mo = f.from !== 'moon' && openSign('Mo')
      if (mo) ringsOpen += 1
      if (f.ring.open !== mo || f.ring.dashed !== mo) bad.push(`${f.id}: the Moon's-sign ring (${f.ring.num}) drawn ${f.ring.dashed ? 'dashed' : 'solid'}; the engine has the Moon's sign ${mo ? 'open' : 'fixed'}`)
      if (mo && f.greyable && !f.ring.grey) bad.push(`${f.id}: the open Moon's-sign ring is not grey`)
      if (mo && f.ring.whole !== true) bad.push(`${f.id}: the open ring's dash does not close the circle in whole periods`)
    }
    // every dotted rule whole dashes (a part-dot frayed its end)
    for (const l of f.dotted) {
      dottedN += 1
      if (!l.ok) bad.push(`${f.id}: a dotted ${l.cls} of ${l.len} px is not whole dashes`)
    }
  }
  // the legend's samples, as the D1 draws them (its first figure on screen that is no Candra lagna chart)
  const d1 = figs.find((f) => f.varga === 'D1' && f.from !== 'moon')
  const lagnaOpen1 = k.has('lagna') || k.has('vargas.D1.As')
  let samples = 0
  for (const lg of legends) {
    if (!d1) break
    for (const [what, sm] of [
      ['Lagna', lg.lagna],
      ['lagna lord', lg.lord],
      ['marker', lg.markers],
    ]) {
      if (!sm || sm.tr) continue
      const t = d1.drawn[sm.text]
      if (!t) {
        bad.push(`legend: the ${what} sample "${sm.text}" is no token of ${d1.id}`)
        continue
      }
      samples += 1
      // its abbreviation in the D1 token's own fill; the dotted underline exactly where the token's sign is open (the
      // lord's sample shows its rule instead, dotted exactly where the D1's is)
      if (t.inked && sm.fill !== t.fill) bad.push(`legend: the ${what} sample "${sm.text}" filled ${sm.fill}, ${d1.id} draws it ${t.fill}`)
      if (sm.open !== t.open) bad.push(`legend: the ${what} sample "${sm.text}" ${sm.open ? 'open' : 'plain'}, ${d1.id} has its sign ${t.open ? 'open' : 'fixed'}`)
      if (what === 'lagna lord') {
        if (sm.ll !== t.ll) bad.push(`legend: the lagna lord's rule ${sm.ll ? 'dotted' : 'solid'}, ${d1.id} draws it ${t.ll ? 'dotted' : 'solid'}`)
      } else if ((sm.vu === true) !== t.open) bad.push(`legend: the ${what} sample "${sm.text}" ${sm.vu ? 'has' : 'lacks'} a dotted underline, its sign ${t.open ? 'open' : 'fixed'}`)
      if (what === 'Lagna' && t.open !== lagnaOpen1) bad.push(`legend: the D1's As drawn ${t.open ? 'open' : 'fixed'}, the engine has the lagna ${lagnaOpen1 ? 'open' : 'fixed'}`)
      // a whole-open marker sample: the letters of its run say "(time unknown)"
      if (what === 'marker' && t.open && !/\(time unknown\)/.test(sm.words)) bad.push(`legend: the open marker sample "${sm.text}" is not worded "(time unknown)" ("${sm.words}")`)
    }
    for (const l of lg.dotted) {
      dottedN += 1
      if (!l.ok) bad.push(`legend: a dotted ${l.cls} of ${l.len} px is not whole dashes`)
    }
    if (lg.ring) {
      samples += 1
      const anyOpen = figs.some((f) => f.ring && f.ring.dashed)
      if (lg.ring.dashed !== anyOpen || lg.ring.open !== anyOpen) bad.push(`legend: the ring sample (${lg.ring.num}) ${lg.ring.dashed ? 'dashed' : 'solid'}, a chart on screen ${anyOpen ? 'dashes' : 'dashes no'} ring`)
      if (/\(time unknown\)$/.test(lg.ring.words) !== anyOpen) bad.push(`legend: the ring key reads "${lg.ring.words}"`)
      if (anyOpen && !figs.some((f) => f.ring && f.ring.dashed && f.ring.num === lg.ring.num)) bad.push(`legend: the dashed ring sample (${lg.ring.num}) is no open ring on screen`)
    }
    // the arrow key (Wave 2A close, QA finU2-q1): a direction's sample is open (grey over a dotted rule, its word
    // "(time unknown)") exactly where an arrow of it on screen is open on a fixed sign, or where every arrow of it on
    // screen is grey, each on a token whose sign is open; it is plain where one is drawn in ink on a fixed sign
    if (lg.arrows) {
      const drawnArrows = figs.flatMap((f) => f.tokens.filter((t) => POINTS.includes(t.id) && t.arrow).map((t) => ({ dir: t.arrow.dir, grey: t.arrow.grey, openSign: t.open })))
      for (const sm of lg.arrows.samples) {
        samples += 1
        const mine = drawnArrows.filter((a) => a.dir === sm.dir)
        const word = sm.dir === 'up' ? 'exalted' : 'debilitated'
        if (!mine.length) {
          bad.push(`legend: the ${word} arrow is keyed, no chart on screen draws one`)
          continue
        }
        const want = mine.some((a) => a.grey && !a.openSign) || (mine.every((a) => a.openSign) && mine.some((a) => a.grey))
        if (sm.open !== want || sm.ruled !== want) bad.push(`legend: the ${word} arrow sample drawn ${sm.open ? 'grey' : 'in ink'}${sm.ruled ? ' over a dotted rule' : ''}, the charts on screen draw it ${want ? 'open' : 'fixed'} (${mine.map((a) => `${a.grey ? 'grey' : 'ink'}${a.openSign ? ' on an open sign' : ''}`).join(', ')})`)
        if (new RegExp(`${word} \\(time unknown\\)`).test(lg.arrows.words) !== want) bad.push(`legend: the arrow key reads "${lg.arrows.words}", its ${word} arrow ${want ? 'open' : 'fixed'} on screen`)
      }
      // one rule per arrow (w2r #28): the up rule's end and the down rule's start 2 px apart, barely the pattern's
      // 1.5 px gap, read as one run of dots under "↑↓"; two rules part by twice their gap or more
      const rs = lg.arrows.rules
      for (let i = 1; i < rs.length; i++) {
        const sep = rs[i].x1 - rs[i - 1].x2
        if (!(sep >= 2 * Math.max(rs[i].gap, rs[i - 1].gap) - 1e-6)) bad.push(`legend: the arrow key's rules ${rs[i - 1].x1}…${rs[i - 1].x2} and ${rs[i].x1}…${rs[i].x2} part by ${Math.round(sep * 100) / 100} px, under twice their ${rs[i].gap} px gap: one run of dots`)
      }
    }
  }
  if (marksRuled < minOpenFixed) bad.push(`${marksRuled} open mark(s) on a fixed sign, this pass needs ${minOpenFixed} or more`)
  ctx.check(
    bad.length === 0 && n > 0,
    `${context}: ${n} tokens on ${figs.length} charts drawn open (grey, dotted underline or rule, spoken) exactly where the engine leaves the sign open; ${marksN} R / C letter(s) and arrow(s), ${marksOpen} grey exactly where the engine leaves the motion, the combustion or the D1 dignity open, ${marksRuled} of them on a fixed sign over a dotted rule of their own${minOpenFixed ? ` (${minOpenFixed} or more wanted)` : ''}; ${ringsN} Moon's-sign ring(s), ${ringsOpen} dashed exactly where the Moon's sign is open; ${dottedN} dotted rule(s), each whole dashes; ${samples} legend sample(s) drawn as the D1 draws them; lagna marks dashed and houses spoken accordingly${bad.length ? ` (${bad.slice(0, 8).join('; ')})` : ''}`,
  )
  // the chart's text forms on the Overview: the caption, "Show as table" and the drawn degrees (W8, W14, W15, W16, W18)
  if (k.size) await verifyChartTextVaries(ctx, context, keys)
  return n
}

/** VARIES_TITLE (components/planetFacts.ts), written out here: the title of the shared varies mark (W16). */
const VARIES_TITLE = 'The birth time is unknown: this is the working chart’s value, and it changes with the birth time.'

/**
 * A longitude as a chart writes it at a unit (`deg` 2°, `dm` 2°14′, `dms` 2°14′05″, truncated as shared/format
 * `splitAbsolute` splits it), keyed by its sign: the convention, written out here. Two ends of a day's range that key
 * alike hold every longitude between them to the same text (truncation keeps the order).
 */
function degKey(lon, unit) {
  const x = ((lon % 360) + 360) % 360
  const sign = Math.floor(x / 30)
  let d = x - sign * 30
  const deg = Math.trunc(d)
  d -= deg
  const min = Math.trunc(d * 60)
  d -= min / 60
  const sec = Math.trunc(d * 3600)
  return unit === 'deg' ? `${sign} ${deg}` : unit === 'dm' ? `${sign} ${deg} ${min}` : `${sign} ${deg} ${min} ${sec}`
}

/** The chart on screen (the header's name), computed again through the API on the app's settings: its keys and arcs. */
function shownEngine(page) {
  return page.evaluate(async () => {
    const shown = document.querySelector('.chart-header .chart-name')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    const api = window.jyotish
    const list = (await api.listCharts()).value
    const s = list.find((c) => c.name === shown) ?? list.find((c) => shown.includes(c.name))
    if (!s) return null
    const f = await api.loadChart(s.id)
    const r = await api.computeChart({ input: f.value.input, settings: (await api.getSettings()).value.calc, opts: { sensitivity: false } })
    if (!r.ok) return null
    return { name: s.name, keys: r.value.indeterminate ?? [], arcs: r.value.unknownTime?.arcs ?? null }
  })
}

/**
 * In the page: tags each visible element matched by `sel` `data-e2e-vy` 0, 1, …; their count. A kept-alive panel of
 * another section is `display: none` (no client rects); the enlarged varga is portalled to the body.
 */
function tagMarks(sel) {
  for (const el of document.querySelectorAll('[data-e2e-vy]')) el.removeAttribute('data-e2e-vy')
  let i = 0
  for (const el of document.querySelectorAll(sel)) if (el.getClientRects().length) el.setAttribute('data-e2e-vy', String(i++))
  return i
}

/**
 * The caption's varies marks on the Overview, and the table's (an open sign's abbreviation, an open letter, an open
 * degree, and under an open lagna each row's Rāśi).
 */
const CAP_VY = '.view-overview .chart-h .r2 .cap .vy'
const TABLE_VY = '[role="dialog"] .chart-table :is(.ct-tok.vy > b, .ct-tok sup .vy, .ct-tok > .num.vy, .ct-rasi.vy)'

/** Charts (by name and theme grey) whose table and Devanagari captions `verifyChartTextVaries` has read this run. */
const textVariesDone = new Set()

/**
 * The enlarged D1 on Vargas (the tile's Enlarge button, else the palette's command) with "Show as table" pressed;
 * `fn(figure)`, then the dialog closed (Escape).
 */
async function withD1Table(ctx, fn) {
  const { page } = ctx
  await page.locator('.tab-panel:visible .view-vargas figure.chart').first().waitFor({ timeout: 5_000 })
  const tile = page.locator('.tab-panel:visible .view-vargas [data-enlarge="D1"]').first()
  if (await tile.count()) await tile.click()
  else await ctx.palette('enlarge D1', 'Enlarge D1 Rāśi')
  const dlg = page.getByRole('dialog')
  await dlg.waitFor()
  const fig = dlg.locator('figure.chart[data-varga="D1"]')
  try {
    await fig.locator('button.chart-tt').click()
    await fig.locator('.chart-table').waitFor({ timeout: 3_000 })
    return await fn(fig)
  } finally {
    await page.keyboard.press('Escape')
    await dlg.waitFor({ state: 'detached', timeout: 3_000 })
  }
}

/** The table's rows of one line: their heights, which must agree (a varies mark adds no height to a row). */
function rowHeights(fig) {
  return fig.locator('.chart-table').evaluate((el) =>
    [...el.querySelectorAll('tbody tr')]
      .filter((tr) => new Set([...tr.querySelectorAll('.ct-tok')].map((t) => Math.round(t.getBoundingClientRect().top))).size <= 1)
      .map((tr) => tr.getBoundingClientRect().height),
  )
}

/**
 * "Show as table" read: per house its Rāśi (its sign's name: class, title, rule, colour, the hidden words after it) and
 * its tokens (sign, letters, arrow, degree: class, title, rule, colour, hidden words) or its empty value.
 */
function readTable(fig) {
  return fig.locator('.chart-table').evaluate((el) => {
    const cs = (e) => getComputedStyle(e)
    const dotted = (e) => !!e && cs(e).textDecorationLine.includes('underline') && cs(e).textDecorationStyle === 'dotted'
    // the grey of the table: text-3 as the table resolves it
    const probe = document.createElement('span')
    probe.style.color = 'var(--text-3)'
    el.appendChild(probe)
    const grey = cs(probe).color
    probe.remove()
    return [...el.querySelectorAll('tbody tr')].map((tr) => {
      const rd = tr.querySelectorAll('td')[0]
      const rs = rd.querySelector('[lang="sa-Latn"]')
      const td = tr.querySelectorAll('td')[1]
      const toks = [...td.querySelectorAll('.ct-tok')].map((t) => {
        const b = t.querySelector('b')
        const deg = t.querySelector(':scope > .num')
        const arw = t.querySelector(':scope > svg.ct-arw')
        return {
          abbr: b.textContent,
          transit: t.classList.contains('transit'),
          open: t.classList.contains('vy'),
          grey,
          bTitle: b.getAttribute('title') ?? '',
          bDotted: dotted(b),
          bColor: cs(b).color,
          letters: [...t.querySelectorAll('sup > span')].map((sp) => ({ text: sp.textContent, vy: sp.classList.contains('vy'), title: sp.getAttribute('title') ?? '', dotted: dotted(sp), color: cs(sp).color })),
          arrow: arw ? { vy: arw.classList.contains('vy'), title: arw.querySelector('title')?.textContent ?? '', color: cs(arw).color, up: /^M4 9/.test(arw.querySelector('path')?.getAttribute('d') ?? '') } : null,
          deg: deg ? { text: deg.textContent, vy: deg.classList.contains('vy'), title: deg.getAttribute('title') ?? '', dotted: dotted(deg), color: cs(deg).color } : null,
          hidden: [...t.querySelectorAll(':scope > .visually-hidden')].map((h) => h.textContent.trim()),
        }
      })
      const none = td.querySelector('.ct-none')
      return {
        house: tr.querySelector('th').textContent,
        rasi: {
          text: rs?.textContent ?? '',
          vy: !!rs?.classList.contains('vy'),
          title: rs?.getAttribute('title') ?? '',
          dotted: dotted(rs),
          color: rs ? cs(rs).color : null,
          hidden: [...rd.querySelectorAll(':scope > .visually-hidden')].map((h) => h.textContent).join(''),
          grey,
        },
        h: tr.getBoundingClientRect().height,
        lines: new Set([...td.querySelectorAll('.ct-tok')].map((t) => Math.round(t.getBoundingClientRect().top))).size || 1,
        toks,
        empty: toks.length
          ? null
          : {
              seen: [...td.childNodes].map((n) => (n.nodeType === 1 && n.matches('.visually-hidden, .sr-text') ? '' : n.textContent)).join('').trim(),
              shown: none?.querySelector('[aria-hidden="true"]')?.textContent ?? null,
              sr: none?.querySelector('.sr-text')?.textContent ?? null,
              color: none ? cs(none).color : null,
              grey,
            },
      }
    })
  })
}

/**
 * Every tagged mark's dotted rule read from device pixels (lib/varies.mjs), scrolled into view, against its line box;
 * with the line it sits in (`at`: its closest `line`, keyed by its index among the page's, named by its table row's
 * house or its chart's caption, and its top read in the same scroll as the mark), so `lineRowFaults` can compare the
 * rules of one line.
 */
async function rulesOf(page, sel, line) {
  const n = await page.evaluate(tagMarks, sel)
  const out = []
  for (let i = 0; i < n; i++) {
    const el = page.locator(`[data-e2e-vy="${i}"]`)
    await el.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const [b] = await page.evaluate(varyMarks, { marks: `[data-e2e-vy="${i}"]`, line })
    if (!b) continue
    const at = await el.evaluate((e, q) => {
      const l = e.closest(q) ?? e
      const f = l.closest('figure.chart')
      const house = l.closest('tr')?.querySelector('th')?.textContent?.trim()
      // the varies line the mark belongs to (base.css `.vy-line`): its size is the one the line's 0.42em is taken at
      const vl = e.closest('.vy-line')
      return {
        key: `${q} ${[...document.querySelectorAll(q)].indexOf(l)}`,
        name: house ? `house ${house}` : `${f?.getAttribute('data-varga') ?? '?'}${f?.getAttribute('data-from') === 'moon' ? ' Candra' : ''} caption`,
        top: l.getBoundingClientRect().top,
        lineSize: vl ? parseFloat(getComputedStyle(vl).fontSize) : null,
      }
    }, line)
    const r = await readRule(page, b)
    out.push({ b, r, at, faults: ruleFaults(b, r, { inLine: true }) })
  }
  await page.evaluate(() => document.querySelectorAll('[data-e2e-vy]').forEach((el) => el.removeAttribute('data-e2e-vy')))
  return out
}

/**
 * W18 at the line: the rules of one line (a table row's bodies cell, a caption) lie on one device row. Per line, every
 * mark's computed depth is one (`--vy-offset`, the line's `.vy-line` depth inherited as px), and the marks on the line's
 * baseline draw their rules' top on one device row (counted from the line's top, so a scroll between two reads cancels).
 * A superscript R or C stands on its own raised baseline (chart.css `vertical-align: 0.5em`): its rule is compared with
 * the marks on that baseline, never with the line's. QA w2r U2-q2: under the Devanagari labels the table's row 9 (16 Mar
 * 1980, `के 4°19′ बु 14°23′ चं`) drew its open degrees' rules on device rows 661-662 and चं's on 665-666 (3 px against
 * 5.04 px), and row 5 on 3 Mar (`श 0°55′ चं 4°22′`) the same. Returns the faults and, per line of two marks or more, its
 * reading.
 */
function lineRowFaults(rules) {
  const bad = []
  const said = []
  const lines = new Map()
  for (const x of rules) if (x.r && x.at) lines.set(x.at.key, [...(lines.get(x.at.key) ?? []), x])
  for (const marks of lines.values()) {
    if (marks.length < 2) continue
    const name = marks[0].at.name
    const offs = [...new Set(marks.map((x) => x.b.offset))]
    if (offs.length > 1) bad.push(`${name}: its marks' depths differ (${marks.map((x) => `“${x.b.text}” ${x.b.offset}`).join(', ')})`)
    // the marks by baseline (CSS px under the line's top), each group's rules' top device rows
    const groups = []
    for (const x of marks) {
      const base = x.b.base - x.at.top
      const g = groups.find((q) => Math.abs(q.base - base) < 0.5)
      if (g) g.marks.push(x)
      else groups.push({ base, marks: [x] })
    }
    for (const g of groups) {
      if (g.marks.length < 2) continue
      const rows = g.marks.map((x) => Math.round((x.b.base + x.r.top - x.at.top) * x.r.k))
      if (new Set(rows).size > 1) bad.push(`${name}: its rules on device rows ${g.marks.map((x, i) => `“${x.b.text}” ${rows[i]}`).join(', ')} under the line's top, not one`)
      else said.push(`${name} ${g.marks.map((x) => x.b.text).join(' | ')}: row ${rows[0]}, ${offs.join('/')}`)
    }
  }
  return { bad, said }
}

/**
 * W18 at the table: one "Show as table" takes one depth (ChartTable's body is its `.vy-line`), so every rule in it lies
 * at one depth: 0.42em of the table's size where any mark in it holds Devanagari, else the Latin 3 px (tokens.css). Per
 * row (each row's bodies cell the line), one table drew a row of Latin marks at 3 px and a row holding an open `चं` at
 * 5.04 px, 2 CSS px apart down one column (QA w2r U2-q3 159, 16 Mar 1980 under the Devanagari labels: house 3 at 3 px,
 * house 9 at 5.04). `lineRowFaults` still reads each row's rules on one device row. Returns the faults and the reading.
 */
function tableDepthFaults(rules) {
  if (!rules.length) return { bad: [], said: null }
  const offs = [...new Set(rules.map((x) => x.b.offset))]
  const deva = rules.some((x) => x.b.deva)
  const size = rules[0].at?.lineSize ?? null
  const want = deva ? (size === null ? null : 0.42 * size) : 3
  const bad = []
  if (offs.length > 1) bad.push(`its rules at ${offs.length} depths, not one (${offs.map((o) => `${o}: ${rules.filter((x) => x.b.offset === o).map((x) => `${x.at?.name ?? '?'} “${x.b.text}”`).join(', ')}`).join('; ')})`)
  else if (want === null) bad.push(`its marks hold Devanagari but lie in no varies line (.vy-line), so no one depth is set (${offs[0]})`)
  else if (Math.abs(parseFloat(offs[0]) - want) > 0.01) bad.push(`its one depth is ${offs[0]}, not ${deva ? `0.42em of its ${size} px (${want.toFixed(2)} px): a mark in it holds Devanagari` : '3 px: no mark in it holds Devanagari'}`)
  return { bad, said: `${rules.length} rules at ${offs.join('/')}${deva ? ', Devanagari in a mark' : ''}` }
}

/**
 * The chart's text forms under an unknown birth time, on the Overview (run by `verifyChartVaries` with the engine's keys
 * for the chart on screen; the Wave 2A residue QA found them outside every check):
 * - the r2 captions (D1, Candra, the second slot): each varies mark titled with the shared unknown-time title after its
 *   fact (W16, `Lagna. The birth time is unknown: …`, never `Varies with birth time`), dotted at the shared depth;
 * - "Show as table" of the same chart's D1, once per chart and theme (the Overview's slots draw no toggle, so it is the
 *   enlarged D1's on Vargas, its heading row's toggle; the Overview is shown again after): an open sign greys its token whole over the dotted rule under its abbreviation, titled
 *   `Sign. …`; on a fixed sign an open R, C, arrow or degree carries the mark alone, titled with its fact and said; the
 *   degree (`dm`, as the table writes it) is open exactly where the engine's day arc writes two texts at its ends (W14:
 *   `unknownTime.arcs`, compared at the unit here); a house with no bodies is `—` read "none" (W15);
 * - the drawn degrees (`d` turns them on and off again): `.dg.vy` over a dotted rule of its own (`line.mu.dgu`) exactly
 *   where the degree drawn, at its unit, can read otherwise (a varga's on every graha, U2.md §5 deviation 23), verify()
 *   clean with them drawn;
 * - every rule above whole, clear of the matras and inside its line box (W18), in the label language on screen and
 *   again under the Devanagari labels, where at least one mark over a lower matra (ु ू ृ) or a halant is read; and the
 *   rules of one line (a table row, a caption) at one depth on one device row (`lineRowFaults`), and every rule of the
 *   table at the table's one depth, 0.42em where a mark in it holds Devanagari, else 3 px (`tableDepthFaults`).
 */
export async function verifyChartTextVaries(ctx, context, keys) {
  const { page } = ctx
  const k = new Set(keys)
  const on = await page.evaluate(() => [...document.querySelectorAll('.view-overview figure.chart[data-varga]')].some((f) => f.getClientRects().length && f.querySelector('.chart-h .r2 .cap')))
  if (!on) return
  const eng = await shownEngine(page)
  if (!eng || !eng.arcs) {
    ctx.fail(`${context}: the unknown-time chart on screen is not in the library, so its day arcs cannot be read`)
    return
  }
  const bad = []
  const said = []
  const openSign = (p) => (p === 'As' ? k.has('lagna') || k.has('vargas.D1.As') : k.has(`bodies.${p}.sign`) || k.has(`vargas.D1.${p}`))
  const degOpen = (p, unit) => p === 'As' || !eng.arcs[p] || degKey(eng.arcs[p].lo, unit) !== degKey(eng.arcs[p].hi, unit)
  const titled = (t, fact) => t === `${fact}. ${VARIES_TITLE}`

  // 1. the captions: every mark titled and dotted (its rule is read with the table's, below)
  const caps = await page.evaluate(() =>
    [...document.querySelectorAll('.view-overview figure.chart[data-varga]')]
      .filter((f) => f.getClientRects().length)
      .flatMap((f) =>
        [...f.querySelectorAll('.chart-h .r2 .cap .vy')].map((m) => ({
          id: f.getAttribute('data-chart-id'),
          text: m.textContent,
          title: m.getAttribute('title') ?? '',
          dotted: getComputedStyle(m).textDecorationLine.includes('underline') && getComputedStyle(m).textDecorationStyle === 'dotted',
        })),
      ),
  )
  for (const c of caps) if (!c.dotted || !/^[A-Z][^.]*\. /.test(c.title) || !c.title.endsWith(VARIES_TITLE)) bad.push(`${c.id} caption “${c.text}”: title “${c.title}”${c.dotted ? '' : ', not dotted'}`)
  if (k.has('lagna') && !caps.length) bad.push('no caption marks the open lagna')

  // caption rules in the label language on screen, every call (each width and theme of the pass)
  const capRules = await rulesOf(page, CAP_VY, '.cap')

  // 2. once per chart and theme (the focused pass repeats neither): the captions under the Devanagari labels, then
  // "Show as table" of the same chart's D1. The Overview's slots draw no toggle (Overview.tsx `table={false}`, DESIGN
  // §5), so the table is the enlarged D1's on Vargas (its heading row's toggle), read and closed, and the Overview shown
  // again.
  // the theme, by its grey as drawn (the custom property's text is the same `light-dark()` in both schemes)
  const grey = await page.evaluate(() => {
    const p = document.createElement('span')
    p.style.color = 'var(--text-3)'
    document.body.appendChild(p)
    const c = getComputedStyle(p).color
    p.remove()
    return c
  })
  const once = `${eng.name} ${grey}`
  // Under Increase Contrast the table's row rule is ink-dark and lies in the band read under a mark (the cell's foot,
  // which the read includes to hold the rule inside its line box), so the pixel read would take the row rule for the
  // mark's: the table's rules are read in the light and dark themes (the depth is the same variable in every theme), its
  // marks, titles and words in all three.
  const hc = await page.evaluate(() => document.documentElement.dataset.contrast === 'more')
  // shots of the table and the drawn degrees, named by the pass (`overview-unknown-time-1440-light-…`)
  const tag = context.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  let table = null
  let tableRules = []
  let devaHeights = []
  const devaCapRules = []
  const devaTableRules = []
  if (!textVariesDone.has(once)) {
    textVariesDone.add(once)
    const d1 = page.locator('.view-overview figure.chart[data-varga="D1"]:not([data-from="moon"]):visible').first()
    const abbrToId = await d1.evaluate((f) => Object.fromEntries([...f.querySelectorAll('svg.chart-svg g.lbl[data-kind="natal"]')].map((g) => [g.querySelector('text.tk')?.textContent ?? '', g.getAttribute('data-id')])))
    // the label language in use, to put back after (the checked option's label: ui.tsx Segmented, an input in a label)
    const modeWas = await page
      .getByRole('radiogroup', { name: 'Label language' })
      .locator('label.on')
      .textContent()
      .then((t) => (t.trim() === 'देवनागरी' ? 'hi' : t.trim()))
      .catch(() => null)
    const devaOn = (sel) => page.waitForFunction((q) => [...document.querySelectorAll(q)].some((e) => e.getClientRects().length), sel, { timeout: 5_000 })
    try {
      if (modeWas && modeWas !== 'hi') {
        await ctx.setMode('hi')
        try {
          await devaOn(`${CAP_VY}[lang="sa-Deva"]`)
          await page.evaluate(() => document.fonts.ready)
          devaCapRules.push(...(await rulesOf(page, CAP_VY, '.cap')))
          await ctx.shot(`${tag}-captions-devanagari`, page.locator('.view-overview figure.chart[data-varga="D1"]:not([data-from="moon"]):visible').first())
        } finally {
          await ctx.setMode(modeWas)
        }
      }
      await ctx.openTab('Vargas')
      table = await withD1Table(ctx, async (fig) => {
        const rows = await readTable(fig)
        if (!hc) tableRules = await rulesOf(page, TABLE_VY, 'td')
        await ctx.shot(`${tag}-d1-table`, fig)
        return rows
      })
      if (modeWas && modeWas !== 'hi' && !hc) {
        await ctx.setMode('hi')
        try {
          await withD1Table(ctx, async (fig) => {
            await devaOn('[role="dialog"] .chart-table b[lang="sa-Deva"]')
            await page.evaluate(() => document.fonts.ready)
            devaTableRules.push(...(await rulesOf(page, TABLE_VY, 'td')))
            devaHeights = await rowHeights(fig)
            await ctx.shot(`${tag}-d1-table-devanagari`, fig)
          })
        } finally {
          await ctx.setMode(modeWas)
        }
      }
    } finally {
      await ctx.openTab('Overview')
      await d1.waitFor({ timeout: 5_000 })
      await page.locator('.workspace').evaluate((el) => el.scrollTo(0, 0)).catch(() => undefined)
    }
    // the house-and-sign pairing (W8, W14, W16): under an open lagna each house's sign, and so the house of every body
    // the row lists, changes with the birth time, so every row's Rāśi is the shared varies mark (dotted, grey, titled
    // with its fact, said); under a fixed one none is (QA w2r reqU2-q1: the twelve read as fact beside a caption that
    // dotted `lord Me in 9 · Moon in 9`)
    const lagnaOpen = openSign('As')
    for (const row of table ?? []) {
      const r = row.rasi
      const spoken = r.hidden === ' (varies with birth time)'
      if (r.vy !== lagnaOpen || r.dotted !== lagnaOpen || titled(r.title, 'Rāśi of this bhāva') !== lagnaOpen || spoken !== lagnaOpen || (lagnaOpen && r.color !== r.grey))
        bad.push(`table house ${row.house}: Rāśi “${r.text}” ${r.vy ? 'marked' : 'plain'}${r.dotted ? ' dotted' : ''} in ${r.color} titled “${r.title}” said “${r.hidden}”; the engine has the lagna ${lagnaOpen ? 'open' : 'fixed'}`)
    }
    if (table) said.push(`${table.filter((r) => r.rasi.vy).length} of ${table.length} Rāśi cells marked (lagna ${lagnaOpen ? 'open' : 'fixed'})`)
    for (const row of table ?? []) {
      if (row.empty) {
        if (row.empty.shown !== '—' || row.empty.sr !== 'none' || row.empty.color !== row.empty.grey) bad.push(`table house ${row.house}: empty as “${row.empty.seen}” (shown ${row.empty.shown}, read ${row.empty.sr}, ${row.empty.color})`)
        continue
      }
      for (const t of row.toks) {
        if (t.transit) continue
        const p = abbrToId[t.abbr]
        if (!p) {
          bad.push(`table house ${row.house}: “${t.abbr}” is no token of the D1`)
          continue
        }
        const o = openSign(p)
        const tag = `table ${p}`
        if (t.open !== o || t.bDotted !== o || titled(t.bTitle, 'Sign') !== o) bad.push(`${tag}: sign ${t.open ? 'open' : 'fixed'}${t.bDotted ? ' dotted' : ''} titled “${t.bTitle}”; the engine has it ${o ? 'open' : 'fixed'}`)
        if (o) {
          // grey whole, its parts with no mark of their own
          for (const l of t.letters) if (l.vy || l.color !== t.bColor) bad.push(`${tag}: its “${l.text}” on an open sign ${l.vy ? 'marked alone' : `in ${l.color}`}`)
          if (t.arrow && (t.arrow.vy || t.arrow.color !== t.bColor)) bad.push(`${tag}: its arrow on an open sign ${t.arrow.vy ? 'marked alone' : `in ${t.arrow.color}`}`)
          if (t.deg && (t.deg.vy || t.deg.color !== t.bColor)) bad.push(`${tag}: its degree on an open sign ${t.deg.vy ? 'marked alone' : `in ${t.deg.color}`}`)
          if (t.bColor !== t.grey) bad.push(`${tag}: its open sign in ${t.bColor}, not the grey ${t.grey}`)
          if (!t.hidden.includes('(sign varies with birth time)')) bad.push(`${tag}: its open sign is not said`)
          continue
        }
        if (t.deg) {
          const w = degOpen(p, 'dm')
          const a = eng.arcs[p]
          said.push(`${p} ${t.deg.text}${w ? ' open' : ''}`)
          if (t.deg.vy !== w || t.deg.dotted !== w || titled(t.deg.title, 'Degree') !== w || t.hidden.includes('(degree varies with birth time)') !== w || (w && t.deg.color !== t.grey)) bad.push(`${tag}: degree “${t.deg.text}” ${t.deg.vy ? 'marked' : 'plain'}${t.deg.dotted ? ' dotted' : ''} titled “${t.deg.title}”; the day runs ${a ? `${degKey(a.lo, 'dm')} to ${degKey(a.hi, 'dm')}` : 'with no arc'}, so it is ${w ? 'open' : 'fixed'}`)
        }
        for (const [i, l] of t.letters.entries()) {
          const isC = l.text === 'C' || l.text === 'अ' || i > 0
          const w = isC ? k.has(`dignity.combustion.${p}`) : k.has(`bodies.${p}.motion`)
          if (l.vy !== w || l.dotted !== w || titled(l.title, isC ? 'Combust' : 'Retrograde') !== w) bad.push(`${tag}: its “${l.text}” ${l.vy ? 'marked' : 'plain'} titled “${l.title}”; the engine has it ${w ? 'open' : 'fixed'}`)
        }
        if (t.arrow) {
          const w = k.has(`vargas.D1.${p}.dignity`)
          if (t.arrow.vy !== w || titled(t.arrow.title, t.arrow.up ? 'Exalted' : 'Debilitated') !== w) bad.push(`${tag}: its arrow ${t.arrow.vy ? 'marked' : 'plain'} titled “${t.arrow.title}”; the engine has its dignity ${w ? 'open' : 'fixed'}`)
        }
      }
    }
    if (table?.length !== 12) bad.push(`the enlarged D1's table has ${table?.length ?? 0} rows, not twelve`)
    // one row height for every row of one line, marked or not, in both scripts
    for (const [script, hs] of [
      ['Latin', (table ?? []).filter((r) => r.lines === 1).map((r) => r.h)],
      ['Devanagari', devaHeights],
    ])
      if (hs.length && Math.max(...hs) - Math.min(...hs) > 0.5) bad.push(`the table's one-line rows (${script}) are ${Math.min(...hs).toFixed(2)} to ${Math.max(...hs).toFixed(2)} px tall`)
    if (table) said.push(`rows ${Math.min(...table.filter((r) => r.lines === 1).map((r) => r.h)).toFixed(2)} px${devaHeights.length ? ` (Devanagari ${Math.min(...devaHeights).toFixed(2)}–${Math.max(...devaHeights).toFixed(2)})` : ''}`)
    if (!hc && !tableRules.length && table?.some((r) => r.toks.some((t) => t.open || t.deg?.vy || t.letters.some((l) => l.vy) || t.arrow?.vy))) bad.push('no rule of the table was read')
  }
  const latinRules = [...capRules, ...tableRules]
  const devaRules = [...devaCapRules, ...devaTableRules]
  for (const x of [...latinRules, ...devaRules]) if (x.faults.length) bad.push(`rule under “${x.b.text}”: ${x.faults.join(', ')} (${ruleSaid(x.b, x.r)})`)
  const devaSeen = devaRules.filter((x) => x.b.deva)
  if (devaRules.length && !devaSeen.some((x) => /[\u0941\u0942\u0943\u094d]/.test(x.b.text))) bad.push(`under the Devanagari labels no mark over a lower matra or a halant was read (${devaSeen.map((x) => x.b.text).join(', ')})`)
  // one line, one depth, one device row (W18): each table row's rules and each caption's, in the label language on
  // screen and again under the Devanagari labels (each reading on its own: one caption read in both is two readings)
  const oneRow = []
  for (const [script, list] of [
    ['on screen', latinRules],
    ['Devanagari', devaRules],
  ]) {
    const o = lineRowFaults(list)
    bad.push(...o.bad.map((m) => `${script}: ${m}`))
    if (o.said.length) oneRow.push(`${script}: ${o.said.join('; ')}`)
  }
  // one table, one depth (W18): every rule of "Show as table" at the table's one depth, in each label language read
  const oneDepth = []
  for (const [script, list] of [
    ['on screen', tableRules],
    ['Devanagari', devaTableRules],
  ]) {
    const o = tableDepthFaults(list)
    bad.push(...o.bad.map((m) => `${script} table: ${m}`))
    if (o.said) oneDepth.push(`${script}: ${o.said}`)
  }

  // 3. the drawn degrees: on (`d`), read, verify() clean, off again; only where a chart's size class draws them (M up:
  // chartScene SIZE_CLASSES, XS and S draw none, as the Overview's slots at 1280 × 800)
  const drawn = () => [...document.querySelectorAll('.view-overview svg.chart-svg text.dg')].filter((t) => t.getClientRects().length).length
  const drawnBefore = await page.evaluate(drawn)
  const degClass = await page.evaluate(() => [...document.querySelectorAll('.view-overview figure.chart[data-sc]')].some((f) => f.getClientRects().length && ['M', 'L', 'XL'].includes(f.getAttribute('data-sc'))))
  let degN = 0
  let degOpenN = 0
  if (drawnBefore === 0 && degClass) {
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    await page.keyboard.press('d')
    await page.waitForFunction(drawn, null, { timeout: 3_000 })
    try {
      await page.evaluate(() => document.fonts.ready)
      const figs = await page.evaluate(() =>
        [...document.querySelectorAll('.view-overview figure.chart[data-varga]')]
          .filter((f) => f.getClientRects().length && f.querySelector('svg.chart-svg'))
          .map((f) => {
            const svg = f.querySelector('svg.chart-svg')
            const key = f.getAttribute('data-verify')
            return {
              id: f.getAttribute('data-chart-id'),
              varga: f.getAttribute('data-varga'),
              from: f.getAttribute('data-from') ?? 'lagna',
              problems: (key && window.__chartVerify?.charts?.[key]?.problems) || [],
              toks: [...svg.querySelectorAll('g.lbl[data-kind="natal"]')].flatMap((g) => {
                const dg = g.querySelector('text.dg')
                if (!dg) return []
                const bb = dg.getBBox()
                const rules = [...g.querySelectorAll('line.mu.dgu')].map((l) => ({ x1: Math.min(+l.getAttribute('x1'), +l.getAttribute('x2')), x2: Math.max(+l.getAttribute('x1'), +l.getAttribute('x2')), y: +l.getAttribute('y1'), dashed: getComputedStyle(l).strokeDasharray !== 'none' }))
                const base = Number(dg.getAttribute('y'))
                return [{ id: g.getAttribute('data-id'), open: g.classList.contains('varies'), text: dg.textContent, vy: dg.classList.contains('vy'), ruled: rules.some((u) => u.dashed && u.y > base && Math.min(u.x2, bb.x + bb.width) - Math.max(u.x1, bb.x) >= bb.width / 2), rules: rules.length }]
              }),
            }
          }),
      )
      await ctx.shot(`${tag}-d1-degrees`, page.locator('.view-overview figure.chart[data-varga="D1"]:not([data-from="moon"]):visible').first())
      for (const f of figs) {
        for (const pr of f.problems) bad.push(`${f.id} with degrees: verify() ${pr}`)
        const d1Like = f.varga === 'D1' || f.from === 'moon'
        for (const t of f.toks) {
          if (!POINTS.includes(t.id)) continue
          degN += 1
          const unit = /″/.test(t.text) ? 'dms' : /′/.test(t.text) ? 'dm' : 'deg'
          // the sign open: the token greys whole (its degree with it) over its own underline, no degree rule
          const w = !t.open && (d1Like ? degOpen(t.id, unit) : true)
          if (w) degOpenN += 1
          if (t.open ? !t.vy || t.rules > 0 : t.vy !== w || t.ruled !== w || (!w && t.rules > 0)) bad.push(`${f.id} ${t.id}: drawn degree “${t.text}” ${t.vy ? 'grey' : 'in ink'}${t.ruled ? ' over a dotted rule' : ''}${t.open ? ' (its sign open)' : ''}; at ${unit} it is ${t.open || w ? 'open' : 'fixed'}${d1Like && eng.arcs[t.id] ? ` (${degKey(eng.arcs[t.id].lo, unit)} to ${degKey(eng.arcs[t.id].hi, unit)})` : ''}`)
        }
      }
    } finally {
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
      await page.keyboard.press('d')
      await page.waitForFunction(() => [...document.querySelectorAll('.view-overview svg.chart-svg text.dg')].every((t) => !t.getClientRects().length), null, { timeout: 3_000 })
    }
  }
  const rl = (list) => list.map((x) => `${x.b.text} ${x.r ? `${x.r.top}–${x.r.foot}/${x.r.lineFoot}` : 'none'}`).join(', ')
  ctx.check(
    bad.length === 0 && latinRules.length > 0,
    `${context}: the caption's ${caps.length} marks${table ? ` and the enlarged D1's "Show as table"` : ''} carry the shared varies mark (dotted, titled with the fact and the unknown-time title, said) exactly where the engine leaves a fact open${table ? `, each table degree by the day's arc at dm (${said.join(', ')}), empty houses “—” read “none”` : ' (its table read once per chart and theme)'}; ${degClass ? `${degN} drawn degrees, ${degOpenN} open at their unit over a dotted rule of their own, verify() clean` : 'no chart of a class that draws degrees'}; rules whole, clear and in their line boxes: ${latinRules.length} on screen (${rl(latinRules)})${devaRules.length ? `, ${devaRules.length} under the Devanagari labels (${rl(devaRules)})` : ''}${oneRow.length ? `; each line's rules on one device row (${oneRow.join(' · ')})` : ''}${oneDepth.length ? `; each table's rules at one depth (${oneDepth.join(' · ')})` : ''}${bad.length ? `; wrong: ${bad.slice(0, 10).join('; ')}` : ''}`,
  )
}

/** Sarvāṣṭakavarga chart form: the number drawn in each cell is the engine's SAV for that cell's sign. */
export async function verifySavChart(ctx, context) {
  const { page, engine } = ctx
  const r = await page.evaluate(() => {
    const f = [...document.querySelectorAll('figure.chart')].find((x) => x.getClientRects().length && x.querySelector('g.av-numbers'))
    if (!f) return null
    const svg = f.querySelector('svg.chart-svg')
    const reg = window.__chartVerify?.charts?.[f.getAttribute('data-verify')] ?? null
    const widthOff = []
    for (const t of svg.querySelectorAll('text.av-num[data-w]')) {
      const d = t.getComputedTextLength() - Number(t.getAttribute('data-w'))
      if (Math.abs(d) > 0.3) widthOff.push(`"${t.textContent}" ${t.getComputedTextLength().toFixed(2)} vs ${t.getAttribute('data-w')}`)
    }
    return {
      style: (f.className.match(/chart-(north|south|east)/) ?? [])[1] ?? null,
      s: Number(f.getAttribute('data-s')),
      pad: Number(f.getAttribute('data-pad')),
      title: f.querySelector('svg > title')?.textContent ?? '',
      nums: [...f.querySelectorAll('text.av-num')].map((t) => ({ x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')) - 0.364 * parseFloat(getComputedStyle(t).fontSize), v: t.textContent })),
      signNums: [...svg.querySelectorAll('text.sign-num')].map((t) => ({ x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')), text: t.textContent })),
      marks: svg.querySelectorAll('line.lagna-mark').length,
      edge: !!svg.querySelector('polygon.lagna-edge'),
      rings: svg.querySelectorAll('circle.cring').length,
      grahas: svg.querySelectorAll('g.lbl').length,
      problems: reg ? reg.problems : null,
      widthOff,
      // the band C dots' knock-out (issues U2-w2r-2, U2-q1-7): each band C cell's dots under a mask of its own (a
      // clearing past its line never takes a neighbour's dots), windows on the 6 px dot grid, so no dot is cut, each
      // band C number's ink inside one, centred in it: the ground from the ink to the dots beyond each edge (the edge
      // less half a pitch plus the dot's radius) at least 4 px, the two sides of an axis within one pitch; none at all
      // without bands
      dots: (() => {
        const g = svg.querySelector('g.band-dots')
        if (!g) return null
        const pitch = Number(svg.querySelector('pattern circle.pat-dot')?.closest('pattern')?.getAttribute('width'))
        const rDot = Number(svg.querySelector('pattern circle.pat-dot')?.getAttribute('r'))
        const beyond = pitch / 2 - rDot
        const cells = [...g.querySelectorAll('polygon')].map((p) => {
          const id = /url\(#([^)]+)\)/.exec(p.getAttribute('mask') ?? '')?.[1] ?? null
          const m = id ? svg.querySelector(`mask[id="${id}"]`) : null
          const rects = m ? [...m.querySelectorAll('rect')].slice(1).map((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k)))) : []
          return { sign: p.getAttribute('data-sign') ?? '', masked: !!m, rects }
        })
        const rects = cells.flatMap((c) => c.rects)
        const offGrid = rects.filter(([x, y, w, h]) => [x, y, x + w, y + h].some((v) => Math.abs(v / pitch - Math.round(v / pitch)) > 1e-6)).length
        const cv = document.createElement('canvas').getContext('2d')
        const cSigns = new Set([...svg.querySelectorAll('polygon.fill-band-C')].map((p) => p.getAttribute('data-sign')))
        const miss = []
        const offCentre = []
        let least = Infinity
        for (const t of [...svg.querySelectorAll('text.av-num')].filter((q) => cSigns.has(q.getAttribute('data-sign')))) {
          const b = t.getBBox()
          const st = getComputedStyle(t)
          cv.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
          const k = cv.measureText(t.textContent ?? '')
          const y = Number(t.getAttribute('y'))
          // the ink: the glyphs' own box, not the advance
          const ax = Number(t.getAttribute('x'))
          const ink = { x0: ax - k.actualBoundingBoxLeft, x1: ax + k.actualBoundingBoxRight, y0: y - k.actualBoundingBoxAscent, y1: y + k.actualBoundingBoxDescent }
          const own = cells.find((c) => c.sign === t.getAttribute('data-sign'))?.rects ?? []
          const w = own.find(([x, ry, ww, h]) => x <= Math.min(ink.x0, b.x) + 1e-6 && ry <= ink.y0 + 1e-6 && x + ww >= Math.max(ink.x1, b.x + b.width) - 1e-6 && ry + h >= ink.y1 - 1e-6)
          if (!w) {
            miss.push(t.textContent)
            continue
          }
          const [x, ry, ww, h] = w
          const g4 = [ink.x0 - (x - beyond), x + ww + beyond - ink.x1, ink.y0 - (ry - beyond), ry + h + beyond - ink.y1]
          least = Math.min(least, ...g4)
          if (Math.min(...g4) < 4 - 0.01 || Math.abs(g4[0] - g4[1]) >= pitch || Math.abs(g4[2] - g4[3]) >= pitch) offCentre.push(`${t.textContent} ${g4.map((v) => v.toFixed(1)).join('/')}`)
        }
        return { mask: cells.every((c) => c.masked), rects: rects.length, pitch, offGrid, cSigns: cSigns.size, miss, offCentre, least: Math.round(least * 100) / 100 }
      })(),
    }
  })
  if (!r) return ctx.fail(`${context}: no aṣṭakavarga chart form`)
  if (!r.title.startsWith('SAV')) return ctx.fail(`${context}: chart form shows "${r.title}", expected SAV by default`)
  const lagna1 = engine.lagna.sign + 1
  let bad = 0
  const fail = (msg) => {
    bad += 1
    ctx.fail(msg)
  }
  for (const n of r.nums) {
    let s = null
    for (let k = 1; k <= 12; k++) if (inPoly([n.x, n.y], cellPoly(r.style, k, lagna1, r.s, r.pad), 0)) s = k
    const v = Number(toLatin(n.v))
    if (s === null || engine.sav[s - 1] !== v) fail(`${context}: SAV ${n.v} drawn at (${n.x},${n.y}) = sign ${s}, engine ${s ? engine.sav[s - 1] : '?'}`)
  }
  // display §8.4 (c), BPHS Ch.72 v.1: the whole kuṇḍalī "including Lagna", only the grahas replaced by the numbers
  if (r.style === 'north') {
    const seen = new Set()
    for (const n of r.signNums) {
      const k = Number(toLatin(n.text))
      seen.add(k)
      if (!inPoly([n.x, n.y - 3], cellPoly('north', k, lagna1, r.s, r.pad), 1)) fail(`${context}: sign number "${n.text}" is not in its north cell`)
    }
    if (seen.size !== 12) fail(`${context}: ${seen.size} North sign numbers, expected 12 (the reader cannot tell the signs without them)`)
    if (r.marks !== 2) fail(`${context}: ${r.marks} lagna bars over house 1, expected 2`)
  }
  if (r.style === 'south' && r.marks < 1) fail(`${context}: no South lagna marker`)
  if (r.style === 'east' && !r.edge) fail(`${context}: no East lagna edge`)
  if (r.rings) fail(`${context}: ${r.rings} Moon ring(s) in a chart that draws no graha`)
  if (r.grahas) fail(`${context}: ${r.grahas} graha label(s) in the chart form`)
  if (r.problems === null) fail(`${context}: the chart form registered no verify() entry`)
  else if (r.problems.length) for (const p of r.problems) fail(`${context}: verify() ${p}`)
  if (r.widthOff.length) fail(`${context}: rendered advance differs from data-w: ${r.widthOff.join('; ')}`)
  const total = r.nums.reduce((a, n) => a + Number(toLatin(n.v)), 0)
  if (r.dots && r.dots.cSigns > 0 && (!r.dots.mask || r.dots.offGrid || r.dots.miss.length || r.dots.offCentre.length || r.dots.rects === 0))
    fail(`${context}: the band C dots' knock-out: ${r.dots.mask ? `${r.dots.offGrid} of ${r.dots.rects} windows off the ${r.dots.pitch} px dot grid; band C numbers outside their cell's windows: ${r.dots.miss.join(' ') || 'none'}; off centre or under 4 px of ground (left/right/top/bottom): ${r.dots.offCentre.join(', ') || 'none'}` : 'a band C cell without its mask'}`)
  ctx.check(bad === 0 && r.nums.length === 12 && total === 337, `${context}: 12 SAV numbers in the engine's ${r.style} cells (total ${total}), on the whole chart style (sign numbers, lagna mark, no ring), verify() clean${r.dots?.cSigns ? `; band C dots cut whole on their ${r.dots.pitch} px grid by ${r.dots.rects} windows, each number centred in its clearing (least ground ${r.dots.least} px)` : ''}`)
}

/**
 * In the page: the visible aṣṭakavarga chart form's numbers and what marks them as open (W14, converge request U6 → U2:
 * ChartView `numbersVaries`). Per number: its sign, whether it is drawn open (`text.av-num.vy`), its fill, its foot (the
 * canvas's descent in the drawn face) and advance (`data-w`), its dotted rule (`line.av-vu[data-sign]`: ends, height,
 * computed stroke, width and dashes), its house's title and name, and the house list's line for it. Self-contained, so
 * it can be evaluated in any page that draws a chart form.
 */
export function savVaryFacts() {
  const f = [...document.querySelectorAll('figure.chart')].find((x) => x.getClientRects().length && x.querySelector('g.av-numbers'))
  if (!f) return null
  const svg = f.querySelector('svg.chart-svg')
  const cv = document.createElement('canvas').getContext('2d')
  const list = [...f.querySelectorAll('ol.visually-hidden > li')].map((li) => li.textContent ?? '')
  const nums = [...svg.querySelectorAll('text.av-num')].map((t) => {
    const sign = Number(t.getAttribute('data-sign'))
    const st = getComputedStyle(t)
    cv.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
    const k = cv.measureText(t.textContent ?? '')
    const x = Number(t.getAttribute('x'))
    const y = Number(t.getAttribute('y'))
    const w = Number(t.getAttribute('data-w'))
    const line = svg.querySelector(`line.av-vu[data-sign="${sign}"]`)
    const ls = line ? getComputedStyle(line) : null
    const hit = svg.querySelector(`polygon.cell-hit[data-hit="${sign}"]`)
    // `House N, …` or, with house 1 open, `House N (varies with birth time), …` (houseLabel's words, W17)
    const house = /^House (\d+)\b/.exec(hit?.getAttribute('aria-label') ?? '')?.[1] ?? null
    return {
      sign,
      text: t.textContent ?? '',
      open: t.classList.contains('vy'),
      fill: st.fill,
      // the figure's foot (the outlines' descent is the same in tabular and proportional figures; a canvas cannot set
      // tabular figures, so it is not asked for the ink across: each tabular figure stands centred in its cell)
      foot: y + k.actualBoundingBoxDescent,
      adv: { x0: x - w / 2, x1: x + w / 2 },
      rule: line ? { x1: Number(line.getAttribute('x1')), x2: Number(line.getAttribute('x2')), y: Number(line.getAttribute('y1')), y2: Number(line.getAttribute('y2')), stroke: ls.stroke, width: ls.strokeWidth, dash: ls.strokeDasharray } : null,
      title: hit?.querySelector(':scope > title')?.textContent ?? null,
      aria: hit?.getAttribute('aria-label') ?? '',
      said: list.find((l) => house !== null && new RegExp(`^House ${house}\\b`).test(l)) ?? '',
    }
  })
  return { title: svg.querySelector(':scope > title')?.textContent ?? '', dpr: window.devicePixelRatio, nums, rules: svg.querySelectorAll('line.av-vu').length }
}

/**
 * What is wrong with the chart form's open marks (`savVaryFacts`) against the engine's keys: the form `SAV` reads
 * `ashtakavarga.sav.<s>`, `BAV <P>` reads `ashtakavarga.bav.<P>.<s>` (s the sign index 0–11). An open number is grey in
 * the rule's own ink (never the plain numbers' ink), over a 1 px rule of the chart's dashes (1 1.5) whose length is whole
 * dashes, inside its advance, centred under the figure (its tabular cells' centre, within a device pixel and a quarter:
 * read from device pixels in the harness, the drawn ink's centre lies within 0.25 px of it and the rule's within 0.5 of
 * the ink's), and RULE_GLYPH_MIN (0.75 px) or more under its foot; its house carries the unknown-time title and says "varies with birth time" in its name and in the house
 * list. A number the engine does not list carries none of it. The house's name holds two facts, each said open by its
 * own key (W8, W14; one wording with the token chart's `houseLabel`, W17): `House N (varies with birth time), Sign
 * (English)` exactly when the engine leaves house 1 open (`lagna`, `vargas.D1.As`), then `: P points, varies with birth
 * time` exactly when it lists the number (QA w2r reqU2-f2: an open lagna was not said on the form's houses at all).
 */
export function savVaryFaults(r, keys) {
  const out = []
  if (!r) return ['no aṣṭakavarga chart form']
  const m = /^(SAV|BAV (\w\w))/.exec(r.title)
  if (!m) return [`chart form titled "${r.title}"`]
  const prefix = m[1] === 'SAV' ? 'ashtakavarga.sav.' : `ashtakavarga.bav.${m[2]}.`
  const listed = new Set([...keys].filter((k) => k.startsWith(prefix)).map((k) => Number(k.slice(prefix.length)) + 1))
  const plainFill = r.nums.find((n) => !n.open)?.fill ?? null
  const d = Math.max(1, r.dpr)
  const ks = new Set(keys)
  const lagnaOpen = ks.has('lagna') || ks.has('vargas.D1.As')
  const NAME = /^House (\d+)( \(varies with birth time\))?, [^:]+: (.*)$/
  if (r.nums.length !== 12) out.push(`${r.nums.length} numbers`)
  if (r.rules !== r.nums.filter((n) => n.open).length) out.push(`${r.rules} rules for ${r.nums.filter((n) => n.open).length} open numbers`)
  for (const n of r.nums) {
    const tag = `${r.title} sign ${n.sign} "${n.text}"`
    // the house fact first, by the lagna's key; then `pts`, the points fact, judged below by the number's own key
    const named = { aria: NAME.exec(n.aria), said: NAME.exec(n.said) }
    for (const [where, nm] of Object.entries(named)) {
      if (!nm) out.push(`${tag}: house ${where === 'aria' ? 'named' : 'list says'} "${n[where]}"`)
      else if (Boolean(nm[2]) !== lagnaOpen) out.push(`${tag}: house ${where === 'aria' ? 'named' : 'list says'} "${n[where]}" (the engine has house 1 ${lagnaOpen ? 'open' : 'fixed'})`)
    }
    const pts = { aria: named.aria?.[3] ?? '', said: named.said?.[3] ?? '' }
    if (n.open !== listed.has(n.sign)) {
      out.push(`${tag}: drawn ${n.open ? 'open' : 'plain'}, the engine ${listed.has(n.sign) ? 'lists' : 'does not list'} ${prefix}${n.sign - 1}`)
      continue
    }
    if (!n.open) {
      if (n.rule || n.title !== null || /varies/.test(pts.aria) || /varies/.test(pts.said)) out.push(`${tag}: plain, yet marked (${[n.rule && 'rule', n.title !== null && 'title', /varies/.test(pts.aria) && 'name', /varies/.test(pts.said) && 'list'].filter(Boolean).join(', ')})`)
      continue
    }
    const u = n.rule
    if (!u) {
      out.push(`${tag}: open without its dotted rule`)
      continue
    }
    if (plainFill !== null && n.fill === plainFill) out.push(`${tag}: open in the plain numbers' ink ${n.fill}`)
    if (u.stroke !== n.fill) out.push(`${tag}: rule ${u.stroke}, figure ${n.fill} (the rule is in the figure's ink)`)
    if (parseFloat(u.width) !== 1 || !/^1(px)?,?\s+1\.5(px)?$/.test(u.dash)) out.push(`${tag}: rule ${u.width} wide, dashes "${u.dash}" (1 px, 1 1.5)`)
    if (u.y !== u.y2) out.push(`${tag}: rule not level`)
    const len = u.x2 - u.x1
    const k = (len - 1) / 2.5
    if (Math.abs(k - Math.round(k)) > 1e-3 || Math.round(k) < 1) out.push(`${tag}: rule ${len.toFixed(2)} px is not whole dashes`)
    if (u.x1 < n.adv.x0 - 0.01 || u.x2 > n.adv.x1 + 0.01) out.push(`${tag}: rule ${u.x1}…${u.x2} leaves the advance ${n.adv.x0.toFixed(2)}…${n.adv.x1.toFixed(2)}`)
    const atEdge = Math.abs(u.x1 - n.adv.x0) < 1 / d + 1e-3 || Math.abs(u.x2 - n.adv.x1) < 1 / d + 1e-3
    const mid = (n.adv.x0 + n.adv.x1) / 2
    if (!atEdge && Math.abs((u.x1 + u.x2) / 2 - mid) > 1 / d + 0.25 + 0.01) out.push(`${tag}: rule centre ${((u.x1 + u.x2) / 2).toFixed(2)} off the figure's ${mid.toFixed(2)}`)
    if (u.y - 0.5 - n.foot < 0.75 - 0.01) out.push(`${tag}: rule ${(u.y - 0.5 - n.foot).toFixed(2)} px under the figure's foot (0.75 at least)`)
    if (n.title === null || !n.title.startsWith('Points. The birth time is unknown')) out.push(`${tag}: house title "${n.title}"`)
    if (!pts.aria.endsWith(' points, varies with birth time')) out.push(`${tag}: house named "${n.aria}"`)
    if (!pts.said.endsWith(' points, varies with birth time')) out.push(`${tag}: house list says "${n.said}"`)
  }
  return out
}

/**
 * The aṣṭakavarga chart form of an unknown-time chart (W14, converge request U6 → U2): each number the engine leaves
 * open by its own key, and only those, carries the shared varies mark (`savVaryFaults`). `keys`: the chart's
 * `indeterminate` list.
 */
export async function verifySavVaries(ctx, context, keys) {
  const r = await ctx.page.evaluate(savVaryFacts)
  const bad = savVaryFaults(r, keys)
  const open = r ? r.nums.filter((n) => n.open) : []
  ctx.check(
    bad.length === 0 && open.length > 0,
    `${context}: the chart form marks exactly the numbers the engine leaves open (${open.length} of ${r?.nums.length ?? 0}: ${open.map((n) => n.text).join(' ')}), each grey over a dotted rule of whole dashes under its ink, its house titled and said “varies with birth time”${bad.length ? `; wrong: ${bad.slice(0, 8).join('; ')}` : ''}`,
  )
}

/** Planet table shows the engine's rāśi for every row (English label mode). */
export async function verifyTable(ctx, context) {
  const { page, engine } = ctx
  await ctx.setMode('English')
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('table.planets tbody tr')].filter((tr) => tr.getClientRects().length).map((tr) => ({
      p: tr.querySelector('[data-graha]')?.getAttribute('data-graha'),
      sign: tr.querySelectorAll('td')[0]?.textContent ?? '',
    })),
  )
  let bad = 0
  for (const r of rows) {
    const s = r.p === 'As' ? engine.lagna.sign : engine.bodies[r.p]?.sign
    if (s === undefined || !r.sign.includes(SIGN_EN[s])) {
      bad += 1
      ctx.fail(`${context}: table row ${r.p} shows "${r.sign}", engine sign ${SIGN_EN[s]}`)
    }
  }
  ctx.check(bad === 0 && rows.length === 10, `${context}: planet table rāśi matches the engine for ${rows.length} rows`)
}
