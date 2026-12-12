/* =============================================================================================
   JYOTISH · FINAL — chart.js
   Chart scene: size classes, North / South / East geometry, deterministic packer, SVG renderer,
   and verify() — a run-time self-check after every render (drawn set = engine set, no overflow
   chip, no token overlap, every token inside its region). Ports to src/renderer/chart/*.ts.
   ============================================================================================= */
(function () {
'use strict';
const J = window.J;
const { GR, PLANETS, SIGNS, VARGA, SIGN_LORD, esc, dmIn, degOnly, houseOf, vargaPos, markers, related, spokenDeg, isRetro, isCombust } = J;

/* ---------------------------------------------------------------------------------------------
   Text metrics — measured with the SAME features the chart renders (NORTH-STAR §6.9): an off-screen
   SVG <text> with tabular figures and the caller's letter-spacing, read by getComputedTextLength().
   Canvas measureText cannot apply tnum and under-measured '18°' by 2.9 px, so the packer and verify()
   reasoned about boxes narrower than the ink. Production: build-time tnum advance tables, same API.
   `font` is "<weight> <size>px Inter"; Inter maps to --font-ui so fallbacks match the render.
   --------------------------------------------------------------------------------------------- */
const SVGNS = 'http://www.w3.org/2000/svg';
const _mc = new Map(); let _mt = null;
function tw(text, font, ls = 0) {
  const k = font + '|' + ls + '|' + text; let v = _mc.get(k); if (v !== undefined) return v;
  if (!_mt) {
    const svg = document.createElementNS(SVGNS, 'svg'); svg.id = 'tw-measure'; svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', '1'); svg.setAttribute('height', '1');
    svg.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none';
    _mt = document.createElementNS(SVGNS, 'text'); svg.appendChild(_mt); document.body.appendChild(svg);
  }
  const [w, sz, ...fam] = font.split(' '); const f = fam.join(' '); const st = _mt.style;
  st.fontWeight = w; st.fontSize = sz; st.fontFamily = f === 'Inter' ? 'var(--font-ui)' : f; st.fontVariantNumeric = 'tabular-nums'; st.letterSpacing = ls ? ls + 'px' : 'normal';
  _mt.textContent = text; v = _mt.getComputedTextLength(); _mc.set(k, v); return v;
}
J.tw = tw; J.clearMetrics = () => _mc.clear();

/* DPR-aware snapping (§6.8.1): odd device widths → floor + ½ device px, even → round. */
const DPR = () => window.devicePixelRatio || 1;
function snapStroke(v, w = 1) { const d = DPR(); return (Math.round(w * d) % 2 === 1) ? (Math.floor(v * d) + 0.5) / d : Math.round(v * d) / d; }
function snapBase(v) { const d = DPR(); return Math.round(v * d) / d; }
const r2 = (v) => Math.round(v * 100) / 100;
J.snapStroke = snapStroke; J.snapBase = snapBase; J.r2 = r2;

/* ---------------------------------------------------------------------------------------------
   Size classes (§6.8.1). Abbreviation size is uniform across a chart; it changes only by class.
   --------------------------------------------------------------------------------------------- */
function sizeClass(s) {
  // ngap: clearance between a numeral (or furniture) box and the nearest token, so “Ma 6” never reads as one string
  // nminGap: the packer relaxes ngap to this only when a crowded cell cannot pack otherwise (still ≥ the old 1.5–2)
  if (s < 216) return { k: 'XS', ab: 10, dg: 0, mk: 7, sn: 8.5, row: 12, gap: 4, minGap: 3, ngap: 5, nminGap: 3, details: ['none'], marks: 'R' };
  if (s < 324) return { k: 'S', ab: 11, dg: 0, mk: 7.5, sn: 9, row: 13, gap: 5, minGap: 3, ngap: 4, nminGap: 3, details: ['none'], marks: 'RC' };
  if (s < 444) return { k: 'M', ab: 12, dg: 10, mk: 8.2, sn: 10, row: 15, gap: 6, minGap: 4, ngap: 3, nminGap: 2, details: ['deg', 'none'], marks: 'RC' };
  if (s < 600) return { k: 'L', ab: 13, dg: 11, mk: 8.8, sn: 11, row: 17, gap: 7, minGap: 4, ngap: 3, nminGap: 2, details: ['dm', 'deg', 'none'], marks: 'RC' };
  return { k: 'XL', ab: 14, dg: 12, mk: 9.5, sn: 12, row: 18, gap: 8, minGap: 5, ngap: 3, nminGap: 2, details: ['dm', 'deg', 'none'], marks: 'RC' };
}
J.sizeClass = sizeClass;
const F_AB = (z) => `600 ${z.ab}px Inter`;
const F_MK = (z) => `600 ${z.mk}px Inter`;
const F_DG = (z) => `400 ${z.dg}px Inter`;
const F_SN = (z) => `400 ${z.sn}px Inter`; // numerals render at 400 (.chart .snum); measure what is drawn
const ARROW_W = 6;
const MK_LS = 0.6; // marker letter-spacing; Chromium adds it after every glyph, the last one included
/* Lagna-lord underline: 1.5 px rule centred 2.5 px under the baseline (ink base+1.75 … base+3.25). It must
   clear the next row's ink by LL_CLEAR; the packer adds pitch where that needs it (llExtra). */
const LL_Y = 2.5, LL_W = 1.5, LL_CLEAR = 1.5;
function degText(t, detail) { return detail === 'dm' ? dmIn(t.deg) : detail === 'deg' ? degOnly(t.deg) : ''; }
const SEL_PAD = 3.5; // the focused graha's pill extends this far either side; the packer reserves it
function tokenWidth(t, z, detail) {
  if (t.more) return tw(t.abbr, `600 ${z.ab - 1}px Inter`) + 8;
  let w = tw(t.abbr, F_AB(z)) + (t.sel ? 2 * SEL_PAD : 0);
  if (t.mk) w += 1 + tw(t.mk, F_MK(z), MK_LS);
  if (t.arrow) w += 1.5 + ARROW_W;
  if (detail !== 'none' && z.dg) w += 2.5 + tw(degText(t, detail), F_DG(z));
  return w;
}
/** Extra row pitch for a region holding the lagna lord, so its underline clears the row below by LL_CLEAR. */
function llExtra(list, z) {
  if (!list.some((t) => t.ll)) return 0;
  const top = list.some((t) => t.sel) ? 0.98 : 0.78; // ink top of the next row (pill or glyph), in ab
  const need = LL_Y + LL_W / 2 + LL_CLEAR + top * z.ab - z.row;
  return need > 0 ? Math.ceil(need) : 0;
}

/** Extra row pitch for a region holding the focused graha. Its pill (ink box base − 0.98 ab … base + 0.40 ab) must
    clear a plain neighbour row (base − 0.78 ab … base + 0.24 ab) above and below: pitch ≥ 1.22 ab. Size classes M and
    up have it (row 15 ≥ 14.6); S (row 13 < 13.4) and XS (12 < 12.2) take 1 px. Found when slots began re-quantizing to S
    below 1440: a two-row bhāva with the focused graha overlapped the row above (South D10, Ve focus, every S size). */
function selExtra(list, z) {
  if (!list.some((t) => t.sel)) return 0;
  const need = 1.22 * z.ab - z.row;
  return need > 0 ? Math.ceil(need) : 0;
}

/* ---------------------------------------------------------------------------------------------
   Region geometry helpers (convex polygons)
   --------------------------------------------------------------------------------------------- */
function chordAt(poly, y) {
  let lo = Infinity, hi = -Infinity, hit = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[1] <= y && b[1] >= y) || (b[1] <= y && a[1] >= y)) {
      if (a[1] === b[1]) { lo = Math.min(lo, a[0], b[0]); hi = Math.max(hi, a[0], b[0]); }
      else { const t = (y - a[1]) / (b[1] - a[1]); const x = a[0] + t * (b[0] - a[0]); lo = Math.min(lo, x); hi = Math.max(hi, x); }
      hit = true;
    }
  }
  return hit ? [lo, hi] : null;
}
/** Usable [L, R] of a horizontal band: min chord over the band, inset, minus furniture boxes. */
function bandInterval(region, y0, y1, up = 0, down = 0) {
  if (y0 < region.ymin - 1e-6 || y1 > region.ymax + 1e-6) return null;
  const ys = [y0, y1, ...region.poly.map((p) => p[1]).filter((v) => v > y0 && v < y1)];
  let L = -Infinity, R = Infinity;
  for (const y of ys) { const c = chordAt(region.poly, y); if (!c) return null; L = Math.max(L, c[0]); R = Math.min(R, c[1]); }
  L += region.inset; R -= region.inset;
  for (const bx of region.avoid || []) {
    if (y1 + down > bx[1] && y0 - up < bx[3]) { // furniture is tested against the row's INK extent, not just its band
      if (bx.full) return null; // furniture that reserves its whole band (East triangles): no token shares its row
      const ax = region.anchor[0];
      const ag = region.agap ?? 2;
      if (ax <= bx[0]) R = Math.min(R, bx[0] - ag); else if (ax >= bx[2]) L = Math.max(L, bx[2] + ag);
      else { const lw = bx[0] - ag - L, rw = R - bx[2] - ag; if (lw >= rw) R = bx[0] - ag; else L = bx[2] + ag; }
    }
  }
  return R - L > 6 ? [L, R] : null;
}
function inConvex(poly, x, y, tol = 0.75) {
  let sgn = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const d = cr / len;
    if (Math.abs(d) <= tol) continue;
    const s = Math.sign(d); if (!sgn) sgn = s; else if (s !== sgn) return false;
  }
  return true;
}

/* ---------------------------------------------------------------------------------------------
   Packer (§6.9) — deterministic per region:
     1 detail (dm → deg → none)   2 rows 1…max (balanced, then greedy; reading order kept)
     3 vertical nudge ±k px        4 tighter gap (min gap)
     5 last resort: multi-row “+n” chip. As, the focused graha and the Lagna lord are NEVER absorbed.
   --------------------------------------------------------------------------------------------- */
function distribute(widths, ivs, gap) {
  const n = widths.length, r = ivs.length;
  const fits = (idx, iv) => idx.reduce((s, j) => s + widths[j], 0) + gap * (idx.length - 1) <= iv[1] - iv[0] + 1e-6;
  const per = Math.ceil(n / r); const bal = []; let j = 0;
  for (let i = 0; i < r; i++) { const cnt = Math.min(per, n - j - (r - i - 1)); bal.push([...Array(Math.max(cnt, 0)).keys()].map((k) => j + k)); j += Math.max(cnt, 0); }
  if (j === n && bal.every((idx, i) => idx.length && fits(idx, ivs[i]))) return bal;
  const out = []; j = 0;
  for (let i = 0; i < r; i++) { const idx = []; while (j < n && fits([...idx, j], ivs[i])) { idx.push(j); j++; } if (!idx.length) return null; out.push(idx); }
  return j === n ? out : null;
}
function pack(region, tokens, z) {
  if (!tokens.length) return { rows: [], detail: 'none', more: 0, gap: z.gap };
  const maxRows = Math.max(1, Math.floor((region.ymax - region.ymin) / z.row));
  const tryLayout = (list, detail, gap) => {
    const widths = list.map((t) => tokenWidth(t, z, detail)); const ex = Math.max(llExtra(list, z), selExtra(list, z));
    // ink overhang of a row past its z.row band (focus pill top 0.98 ab, its foot 0.40 ab, the lagna-lord rule
    // base + 3.25), plus the ¼ px a 2× baseline snap can add: furniture inside it is avoided, as verify() demands
    const bo = z.row / 2 + 0.364 * z.ab; const sel = list.some((t) => t.sel), llr = list.some((t) => t.ll);
    const up = Math.max(0, (sel ? 0.98 : 0.78) * z.ab - bo) + 0.25;
    const down = Math.max(0, bo + Math.max((sel ? 0.4 : 0.24) * z.ab, llr ? LL_Y + LL_W / 2 : 0) - z.row) + 0.25;
    for (let r = 1; r <= Math.min(maxRows, list.length); r++) {
      const pitch = z.row + (r > 1 ? ex : 0); const H = (r - 1) * pitch + z.row; const span = Math.ceil((region.ymax - region.ymin) / 2);
      for (let k = 0; k <= span; k++) {
        for (const dy of k ? [-k, k] : [0]) {
          const top = region.anchor[1] - H / 2 + dy;
          const ivs = []; let ok = true;
          for (let i = 0; i < r; i++) { const iv = bandInterval(region, top + i * pitch, top + i * pitch + z.row, up, down); if (!iv) { ok = false; break; } ivs.push(iv); }
          if (!ok) continue;
          const dist = distribute(widths, ivs, gap);
          if (dist) return { rows: dist.map((idx, i) => ({ y0: top + i * pitch, iv: ivs[i], items: idx.map((jj) => ({ t: list[jj], w: widths[jj] })) })), detail, gap, pitch };
        }
      }
    }
    return null;
  };
  // ladder: numeral gap (ngap → nminGap) outermost, then token gap (gap → minGap), then detail (dm → deg → none)
  for (const ag of region.agaps || [region.agap ?? 2]) { region.agap = ag;
    for (const gap of [z.gap, z.minGap]) for (const detail of z.details) { const L = tryLayout(tokens, detail, gap); if (L) {
      // test-vector hook (§4.4): set window.__packLog = [] before rendering to record every layout decision
      if (window.__packLog) window.__packLog.push({ ids: tokens.map((t) => t.id).join(' '), rows: L.rows.map((r) => ({ y0: Math.round(r.y0 * 100) / 100, ids: r.items.map((q) => q.t.id).join(' ') })), gap, agap: ag, pitch: L.pitch, detail });
      return { ...L, more: 0, agap: ag }; } } }
  // last resort: keep protected tokens, fold the rest into a chip (reported by verify())
  const prot = (t) => t.as || t.sel || t.ll;
  const order = [...tokens].sort((a, b) => (prot(b) - prot(a)));
  for (let keep = tokens.length - 1; keep >= 1; keep--) {
    const kept = order.slice(0, keep); if (tokens.filter(prot).some((t) => !kept.includes(t))) break;
    const list = tokens.filter((t) => kept.includes(t)).concat([{ abbr: `+${tokens.length - keep}`, more: true, deg: 0, hidden: tokens.filter((t) => !kept.includes(t)).map((t) => t.id) }]);
    const L = tryLayout(list, 'none', z.minGap); if (L) return { ...L, more: tokens.length - keep };
  }
  return { rows: [], detail: 'none', more: tokens.length, gap: z.gap };
}
J.pack = pack;

/* ---------------------------------------------------------------------------------------------
   Geometry tables
   --------------------------------------------------------------------------------------------- */
/* North Indian (§6.8.2), normalized. House 1 top-centre diamond; houses run anticlockwise. */
const NV = { A: [0, 0], B: [1, 0], C: [1, 1], D: [0, 1], T: [0.5, 0], R: [1, 0.5], Bm: [0.5, 1], L: [0, 0.5], O: [0.5, 0.5], P1: [0.25, 0.25], P2: [0.75, 0.25], P3: [0.75, 0.75], P4: [0.25, 0.75] };
const NH = [null,
  { poly: ['T', 'P2', 'O', 'P1'], a: [0.5, 0.235], n: [0.5, 0.445] }, { poly: ['A', 'T', 'P1'], a: [0.25, 0.085], n: [0.25, 0.205] },
  { poly: ['A', 'P1', 'L'], a: [0.085, 0.25], n: [0.205, 0.25] }, { poly: ['L', 'P1', 'O', 'P4'], a: [0.235, 0.5], n: [0.445, 0.5] },
  { poly: ['L', 'P4', 'D'], a: [0.085, 0.75], n: [0.205, 0.75] }, { poly: ['D', 'P4', 'Bm'], a: [0.25, 0.915], n: [0.25, 0.795] },
  { poly: ['Bm', 'P4', 'O', 'P3'], a: [0.5, 0.765], n: [0.5, 0.555] }, { poly: ['Bm', 'P3', 'C'], a: [0.75, 0.915], n: [0.75, 0.795] },
  { poly: ['C', 'P3', 'R'], a: [0.915, 0.75], n: [0.795, 0.75] }, { poly: ['R', 'P3', 'O', 'P2'], a: [0.765, 0.5], n: [0.555, 0.5] },
  { poly: ['R', 'P2', 'B'], a: [0.915, 0.25], n: [0.795, 0.25] }, { poly: ['B', 'P2', 'T'], a: [0.75, 0.085], n: [0.75, 0.205] },
];
/* South Indian (§6.8.3): sign → [row, col]; Pisces top-left, Aries next to it, clockwise. */
const SOUTH_CELL = { 11: [0, 0], 0: [0, 1], 1: [0, 2], 2: [0, 3], 3: [1, 3], 4: [2, 3], 5: [3, 3], 6: [3, 2], 7: [3, 1], 8: [3, 0], 9: [2, 0], 10: [1, 0] };
/* East Indian (§6.8.4): fixed signs, anticlockwise from Aries top-middle; corner cells split on the
   outer→inner diagonal. poly in thirds; a = content anchor (incentre for triangles); f = furniture
   anchor + text-anchor for the sign abbreviation / bhāva number. */
const T3 = 1 / 3, T6 = 2 / 3;
const EAST = {
  0: { poly: [[T3, 0], [T6, 0], [T6, T3], [T3, T3]], a: [0.5, 0.15], rect: true },
  1: { poly: [[0, 0], [T3, 0], [T3, T3]], a: [0.236, 0.098], f: [T3, 0, 'tr'] },
  2: { poly: [[0, 0], [T3, T3], [0, T3]], a: [0.098, 0.236], f: [0, T3, 'bl'] },
  3: { poly: [[0, T3], [T3, T3], [T3, T6], [0, T6]], a: [0.167, 0.483], rect: true },
  4: { poly: [[0, T6], [T3, T6], [0, 1]], a: [0.098, 0.764], f: [0, T6, 'tl'] },
  5: { poly: [[0, 1], [T3, T6], [T3, 1]], a: [0.236, 0.902], f: [T3, 1, 'br'] },
  6: { poly: [[T3, T6], [T6, T6], [T6, 1], [T3, 1]], a: [0.5, 0.817], rect: true },
  7: { poly: [[T6, T6], [T6, 1], [1, 1]], a: [0.764, 0.902], f: [T6, 1, 'bl'] },
  8: { poly: [[T6, T6], [1, T6], [1, 1]], a: [0.902, 0.764], f: [1, T6, 'tr'] },
  9: { poly: [[T6, T3], [1, T3], [1, T6], [T6, T6]], a: [0.833, 0.483], rect: true },
  10: { poly: [[1, 0], [1, T3], [T6, T3]], a: [0.902, 0.236], f: [1, T3, 'br'] },
  11: { poly: [[T6, 0], [1, 0], [T6, T3]], a: [0.764, 0.098], f: [T6, 0, 'tl'] },
};
J.GEOM = { NV, NH, SOUTH_CELL, EAST };

/* ---------------------------------------------------------------------------------------------
   Scene tokens (pure): one list per chart; within a region As first, then ascending in-sign degree.
   key: 'D1' | 'Chandra' | 'Dn'. focus: { kind: 'graha', id } | { kind: 'house', h } | null
   --------------------------------------------------------------------------------------------- */
function chartTokens(c, key, focus, z) {
  const vk = key === 'Chandra' ? 'D1' : key; const pos = vargaPos(c, vk);
  const lagnaSign = key === 'Chandra' ? c.bodies.Mo.sign : pos.As.sign; const lagnaLord = SIGN_LORD[lagnaSign];
  const fg = focus && focus.kind === 'graha' ? focus.id : null;
  // graha focus: related set (D1 facts) dims in every slot; house focus: the bhāva is counted from each
  // chart's own lagna, and its related set (lord, occupants, full dṛṣṭi) dims only in D1.
  const rel = fg ? related(c, fg) : focus && focus.kind === 'house' && key === 'D1' ? J.relatedHouse(c, focus.h) : null;
  const toks = [];
  for (const id of ['As', ...PLANETS]) {
    const p = pos[id]; const m = markers(c, id, key);
    let mk = m.mk; if (z && z.marks === 'R') mk = mk.replace('C', '');
    const arrow = z && z.k === 'XS' ? null : m.arrow; // XS: R only (§6.8.1); dignity lives in the table / matrix
    toks.push({ id, abbr: id, sign: p.sign, deg: p.deg, mk, arrow, as: id === 'As', ll: id === lagnaLord, sel: fg === id,
      dim: !!(rel && id !== 'As' && !rel.set.has(id)) });
  }
  toks.sort((a, b) => (a.as ? -1 : b.as ? 1 : a.deg - b.deg));
  const focusSign = fg ? pos[fg].sign : focus && focus.kind === 'house' ? (lagnaSign + focus.h - 1) % 12 : null;
  // dṛṣṭi hatch: only in D1 and Candra (aspects are D1 facts); vargas show the focus bhāva only
  const aspSigns = fg && (vk === 'D1') ? rel.aspectsSigns : [];
  return { toks, lagnaSign, lagnaLord, focusSign, aspSigns, moonSign: pos.Mo.sign, pos, vk };
}
J.chartTokens = chartTokens;

/* ---------------------------------------------------------------------------------------------
   Rendering
   --------------------------------------------------------------------------------------------- */
let UID = 0;
function defs(uid) {
  return `<defs>
    <pattern id="hatch-${uid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" class="hatch-l"/></pattern>
    <radialGradient id="halo-${uid}"><stop offset="0" stop-color="var(--accent)" stop-opacity="0.30"/><stop offset="0.55" stop-color="var(--accent)" stop-opacity="0.09"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></radialGradient>
  </defs>`;
}
function arrowGlyph(x, base, dir, z) { // shape-only dignity mark, neutral ink (never red/green on charts)
  const h = z.ab * 0.66, top = base - z.ab * 0.72; const cx = x + ARROW_W / 2;
  return dir === 'up'
    ? `<path class="arw" d="M${r2(cx)} ${r2(top + h)}V${r2(top)}M${r2(cx - 2.3)} ${r2(top + 2.4)}L${r2(cx)} ${r2(top)}L${r2(cx + 2.3)} ${r2(top + 2.4)}"/>`
    : `<path class="arw" d="M${r2(cx)} ${r2(top)}V${r2(top + h)}M${r2(cx - 2.3)} ${r2(top + h - 2.4)}L${r2(cx)} ${r2(top + h)}L${r2(cx + 2.3)} ${r2(top + h - 2.4)}"/>`;
}
/** Draw packed rows; returns svg fragments (halo · under · over) + boxes for verify().
    o.clip: the region's cell polygon (points string) — the dark-theme halo is clipped to it so it never lights a
    neighbouring cell. Every text carries data-w (the advance the packer assumed) for the rendered-width audit. */
let HALO = 0;
function renderRows(L, z, uid, o) {
  let under = '', over = '', halo = ''; const boxes = [];
  for (const row of L.rows) {
    const total = row.items.reduce((s, it) => s + it.w, 0) + L.gap * (row.items.length - 1);
    const cx = Math.min(Math.max(o.anchorX, row.iv[0] + total / 2), row.iv[1] - total / 2);
    // whole-pixel start, but never outside the packed interval: rounding alone pushed a row up to ½ px into furniture
    // (East: Ve touches furniture at s = 277, 279 … 313). Where no whole pixel fits both edges, keep the exact start.
    let x = Math.round(cx - total / 2);
    if (x + total > row.iv[1] + 1e-6) x = Math.floor(row.iv[1] - total);
    if (x < row.iv[0] - 1e-6) x = Math.ceil(row.iv[0]);
    if (x + total > row.iv[1] + 1e-6) x = Math.max(row.iv[0], Math.min(cx - total / 2, row.iv[1] - total));
    const base = snapBase(row.y0 + z.row / 2 + 0.364 * z.ab);
    for (const it of row.items) {
      const t = it.t; const oh = o.onHatch ? ' oh' : '';
      if (t.more) {
        under += `<rect class="more" x="${x}" y="${r2(base - z.ab * 0.82)}" width="${r2(it.w)}" height="${r2(z.ab * 1.1)}" rx="${r2(z.ab * 0.55)}"/>`;
        over += `<text class="more-t" x="${r2(x + it.w / 2)}" y="${base - 0.5}" text-anchor="middle" style="font-size:${z.ab - 1}px">${esc(t.abbr)}</text>`;
        boxes.push({ id: t.abbr, more: t.hidden, x0: x, x1: x + it.w, y0: base - z.ab * 0.82, y1: base + z.ab * 0.28 });
        x += it.w + L.gap; continue;
      }
      if (t.sel) {
        if (o.dark) { const hid = `hc-${uid}-${++HALO}`; halo += `<clipPath id="${hid}"><polygon points="${o.clip}"/></clipPath><circle class="halo" cx="${r2(x + it.w / 2)}" cy="${r2(base - z.ab * 0.36)}" r="${r2(Math.max(it.w, 22) * 0.95)}" fill="url(#halo-${uid})" clip-path="url(#${hid})"/>`; }
        under += `<rect class="pill-sel" x="${r2(x)}" y="${r2(base - z.ab * 0.98)}" width="${r2(it.w)}" height="${r2(z.ab * 1.38)}" rx="3.5"/>`;
      }
      const x0 = x; if (t.sel) x += SEL_PAD;
      const cls = t.as ? 'as' : t.dim ? 'dim' : '';
      const wa = tw(t.abbr, F_AB(z)); const llOn = t.ll && o.lagnaLord !== false;
      over += `<text class="tk ${cls}${oh}" x="${x}" y="${base}" style="font-size:${z.ab}px" data-w="${r2(wa)}">${t.abbr}</text>`;
      if (llOn) { const ly = snapStroke(base + LL_Y, LL_W); over += `<line class="ll" x1="${x}" x2="${r2(x + wa)}" y1="${ly}" y2="${ly}"/>`; }
      let xx = x + wa;
      if (t.mk) { const wm = tw(t.mk, F_MK(z), MK_LS); over += `<text class="mk${t.dim ? ' dim' : ''}${oh}" x="${r2(xx + 1)}" y="${r2(base - 0.42 * 0.68 * z.ab * 1.35)}" style="font-size:${z.mk}px;letter-spacing:${MK_LS}px" data-w="${r2(wm)}">${t.mk}</text>`; xx += 1 + wm; }
      if (t.arrow) { over += arrowGlyph(xx + 1.5, base, t.arrow, z); xx += 1.5 + ARROW_W; }
      if (L.detail !== 'none' && z.dg) { const dt = degText(t, L.detail); over += `<text class="dg${t.dim ? ' dim' : ''}${oh}" x="${r2(xx + 2.5)}" y="${base}" style="font-size:${z.dg}px" data-w="${r2(tw(dt, F_DG(z)))}">${dt}</text>`; }
      const bot = Math.max(t.sel ? z.ab * 0.4 : z.ab * 0.24, llOn ? LL_Y + LL_W / 2 : 0);
      boxes.push({ id: t.id, ll: llOn, x0, x1: x0 + it.w, y0: base - z.ab * (t.sel ? 0.98 : 0.78), y1: base + bot });
      x = x0 + it.w + L.gap;
    }
  }
  return { halo, under, over, boxes };
}

/** Push a numeral away from its nearest cell vertex, along the line through that vertex, until its glyph box
    (half-size hw × hh) — or, with ringR, the Moon ring — clears every edge of the cell by NUM_CLEAR (I6).
    Returns the (possibly moved) centre. Never moves inward. */
const NUM_CLEAR = 1.5;
/** Smallest inward distance from the numeral's ink (box corners, or the ring) to any edge of its convex cell. */
function numClearance(poly, x, y, hw, hh, ringR) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const inward = (a, b, px, py) => { const ex = b[0] - a[0], ey = b[1] - a[1]; const L = Math.hypot(ex, ey) || 1; const sg = Math.sign(ex * (cy - a[1]) - ey * (cx - a[0])); return (sg * (ex * (py - a[1]) - ey * (px - a[0]))) / L; };
  let m = Infinity; const pts = ringR ? [[x, y]] : [[x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh], [x + hw, y + hh]];
  for (let i = 0; i < poly.length; i++) for (const [px, py] of pts) m = Math.min(m, inward(poly[i], poly[(i + 1) % poly.length], px, py));
  return ringR ? m - ringR : m;
}
function clearNumeral(poly, nx, ny, hw, hh, ringR) {
  const clear = (x, y) => numClearance(poly, x, y, hw, hh, ringR);
  const V = poly.reduce((b, p) => (Math.hypot(p[0] - nx, p[1] - ny) < Math.hypot(b[0] - nx, b[1] - ny) ? p : b));
  const d0 = Math.hypot(nx - V[0], ny - V[1]) || 1; const ux = (nx - V[0]) / d0, uy = (ny - V[1]) / d0;
  let best = [nx, ny], bc = clear(nx, ny);
  for (let d = d0; bc < NUM_CLEAR && d < d0 + 40; d += 0.25) { const x = V[0] + ux * d, y = V[1] + uy * d; const c = clear(x, y); if (c > bc) { bc = c; best = [x, y]; } }
  return best;
}

/** Shared per-chart bookkeeping for verify(). */
function newAudit(c, key, style, s) { return { chart: c.input.name, key, style, s, regions: [], drawn: [], chips: 0, numerals: [], numClear: [] }; }
function pushRegion(A, region, Lp, R, list) {
  A.regions.push({ poly: region.poly, avoid: region.avoid || [], ids: list.map((t) => t.id), boxes: R.boxes });
  for (const b of R.boxes) { if (b.more) { A.chips++; A.drawn.push(...b.more.map((id) => '(' + id + ')')); } else A.drawn.push(b.id); }
}

/** Accessible house description (spoken; never °′″). */
function houseLabel(c, sc, h, sign, list) {
  const lord = SIGN_LORD[sign]; const lordSign = sc.pos[lord].sign;
  const occ = list.map((t) => `${GR[t.id].en}${t.mk.includes('R') ? ' retrograde' : ''}${t.mk.includes('C') ? ' combust' : ''} ${spokenDeg(t.deg)}`);
  return `House ${h}, ${SIGNS[sign].iast} (${SIGNS[sign].en}), lord ${GR[lord].en} in house ${houseOf(lordSign, sc.lagnaSign)}${occ.length ? '; ' + occ.join(', ') : '; empty'}`;
}

/** North Indian chart → SVG. */
function northChart(c, key, s, o = {}) {
  const z = sizeClass(s); const uid = ++UID; const pad = o.pad ?? 1; const W = s + pad * 2;
  const sc = chartTokens(c, key, o.focus, z); const A = newAudit(c, key, 'north', s);
  const P = (n) => [pad + NV[n][0] * s, pad + NV[n][1] * s];
  let fills = '', hatch = '', nums = '', marks = '', toks = '', under = '', hits = '', ring = '', halo = '';
  for (let h = 1; h <= 12; h++) {
    const H = NH[h]; const sign = (sc.lagnaSign + h - 1) % 12; const poly = H.poly.map(P);
    const pts = poly.map((p) => p.map(r2).join(',')).join(' ');
    const isFocus = sc.focusSign === sign; const isAsp = sc.aspSigns.includes(sign);
    if (isFocus) fills += `<polygon class="h-rel" points="${pts}"/>`;
    if (isAsp) hatch += `<polygon points="${pts}" fill="url(#hatch-${uid})"/>`;
    const nt = String(sign + 1); const nw = tw(nt, F_SN(z)); const hasRing = o.ring !== false && sign === sc.moonSign && key !== 'Chandra';
    const ringR = z.sn * 0.92;
    // numeral (and the Moon ring) pushed off the cell edges: ring needs r + ½ stroke + NUM_CLEAR from every line
    const [nx, ny] = clearNumeral(poly, pad + H.n[0] * s, pad + H.n[1] * s, nw / 2, 0.37 * z.sn, hasRing ? ringR + 0.5 : 0);
    // knock-out stroke only where hatch runs under the numeral; on a focus fill it would punch a blob
    nums += `<text class="snum${isAsp ? ' ko' : ''}" x="${r2(nx)}" y="${snapBase(ny + 0.364 * z.sn)}" text-anchor="middle" style="font-size:${z.sn}px">${nt}</text>`;
    if (hasRing) marks += `<circle class="cring" cx="${r2(nx)}" cy="${r2(ny)}" r="${r2(ringR)}"/>`;
    const bp = z.k === 'XS' ? 2 : 3; const box = [nx - nw / 2 - bp, ny - z.sn * 0.8, nx + nw / 2 + bp, ny + z.sn * 0.8];
    if (hasRing) { box[0] = Math.min(box[0], nx - ringR - 1.5); box[2] = Math.max(box[2], nx + ringR + 1.5); box[1] = Math.min(box[1], ny - ringR - 1.5); box[3] = Math.max(box[3], ny + ringR + 1.5); }
    A.numerals.push(box); A.numClear.push({ poly, x: nx, y: ny, hw: nw / 2, hh: 0.37 * z.sn, r: hasRing ? ringR + 0.5 : 0, label: nt });
    const ins = Math.max(3, 0.012 * s); const ys = poly.map((p) => p[1]);
    const region = { poly, anchor: [pad + H.a[0] * s, pad + H.a[1] * s], inset: ins, ymin: Math.min(...ys) + (h === 1 ? 0.075 * s : ins), ymax: Math.max(...ys) - ins, avoid: [box], agaps: [z.ngap, z.nminGap] };
    const list = sc.toks.filter((t) => t.sign === sign);
    const Lp = pack(region, list, z);
    const R = renderRows(Lp, z, uid, { anchorX: region.anchor[0], dark: o.dark, onHatch: isAsp, clip: pts });
    halo += R.halo; under += R.under; toks += R.over; pushRegion(A, region, Lp, R, list);
    if (o.a11y !== false) hits += `<polygon class="hit" points="${pts}" role="button" tabindex="${o.kbdHouse === h ? 0 : -1}" aria-pressed="${o.kbdHouse === h}" aria-label="${esc(houseLabel(c, sc, h, sign, list))}"/>`;
    if (o.kbdHouse === h) ring = `<clipPath id="kc-${uid}"><polygon points="${pts}"/></clipPath><polygon class="kring" points="${pts}" clip-path="url(#kc-${uid})"/>`;
  }
  const tx = pad + 0.5 * s;
  for (const d of [0.034 * s, 0.054 * s]) { const y = snapStroke(pad + d); const hw = y - pad; marks += `<line class="lagna-mark" x1="${r2(tx - hw + 1.5)}" x2="${r2(tx + hw - 1.5)}" y1="${y}" y2="${y}"/>`; }
  const f = (n) => P(n).map(r2).join(' ');
  const fr = snapStroke(pad); const fs = snapStroke(pad + s - 1) - fr;
  const frame = `<rect class="frame" x="${fr}" y="${fr}" width="${r2(fs)}" height="${r2(fs)}"/>`;
  const diag = `<path class="diag" d="M${f('A')}L${f('C')}M${f('B')}L${f('D')}M${f('T')}L${f('R')}L${f('Bm')}L${f('L')}Z"/>`;
  const label = o.label || `${key === 'Chandra' ? 'Candra lagna' : key + ' ' + (VARGA[key] || ['Rāśi'])[0]} chart, North Indian, Lagna ${SIGNS[sc.lagnaSign].en}`;
  J.audit(A);
  return `<svg class="chart north" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" role="group" aria-roledescription="chart" aria-label="${esc(label)}" ${o.tabStop !== false ? 'tabindex="0"' : ''}>${defs(uid)}
    <rect class="bg" x="${pad}" y="${pad}" width="${s}" height="${s}"/>${fills}${halo}${hatch}${diag}${frame}${marks}${nums}<g aria-hidden="true">${under}${toks}</g>${ring}<g class="hits">${hits}</g></svg>`;
}

/** South Indian chart → SVG. */
function southChart(c, key, s, o = {}) {
  const z = sizeClass(s); const uid = ++UID; const pad = o.pad ?? 1; const W = s + pad * 2; const cs = s / 4;
  const sc = chartTokens(c, key, o.focus, z); const A = newAudit(c, key, 'south', s);
  let fills = '', hatch = '', furn = '', marks = '', toks = '', under = '', hits = '', ring = '', halo = '';
  for (let sign = 0; sign < 12; sign++) {
    const [row, col] = SOUTH_CELL[sign]; const x0 = pad + col * cs, y0 = pad + row * cs;
    const cellPts = `${r2(x0)},${r2(y0)} ${r2(x0 + cs)},${r2(y0)} ${r2(x0 + cs)},${r2(y0 + cs)} ${r2(x0)},${r2(y0 + cs)}`;
    const rect = `x="${r2(x0)}" y="${r2(y0)}" width="${r2(cs)}" height="${r2(cs)}"`;
    const isFocus = sc.focusSign === sign; const isAsp = sc.aspSigns.includes(sign);
    if (isFocus) fills += `<rect class="h-rel" ${rect}/>`;
    if (isAsp) hatch += `<rect ${rect} fill="url(#hatch-${uid})"/>`;
    const bh = houseOf(sign, sc.lagnaSign); const fy = snapBase(y0 + cs - 0.075 * cs);
    if (z.k !== 'XS') {
      furn += `<text class="sabbr" x="${r2(x0 + 0.08 * cs)}" y="${fy}">${SIGNS[sign].abbr}</text>`;
      furn += `<text class="bnum" x="${r2(x0 + cs - 0.08 * cs)}" y="${fy}" text-anchor="end">${bh}</text>`;
    } else furn += `<text class="bnum" x="${r2(x0 + cs - 0.07 * cs)}" y="${fy}" text-anchor="end">${bh}</text>`;
    const isL = sign === sc.lagnaSign;
    if (isL) for (const d of [0.2 * cs, 0.27 * cs]) marks += `<line class="lagna-mark" x1="${r2(x0 + d)}" y1="${r2(y0 + 0.5)}" x2="${r2(x0 + 0.5)}" y2="${r2(y0 + d)}"/>`;
    const i = 0.08 * cs, b = (z.k === 'XS' ? 0.2 : 0.22) * cs;
    const poly = isL ? [[x0 + 0.33 * cs, y0 + i], [x0 + cs - i, y0 + i], [x0 + cs - i, y0 + cs - b], [x0 + i, y0 + cs - b], [x0 + i, y0 + 0.33 * cs]]
      : [[x0 + i, y0 + i], [x0 + cs - i, y0 + i], [x0 + cs - i, y0 + cs - b], [x0 + i, y0 + cs - b]];
    const ys = poly.map((p) => p[1]);
    const region = { poly, anchor: [x0 + cs / 2, y0 + (i + cs - b) / 2], inset: 0, ymin: Math.min(...ys), ymax: Math.max(...ys), avoid: [] };
    const list = sc.toks.filter((t) => t.sign === sign);
    const Lp = pack(region, list, { ...z, row: Math.min(z.row, z.ab + 2.5) });
    const R = renderRows(Lp, { ...z, row: Math.min(z.row, z.ab + 2.5) }, uid, { anchorX: region.anchor[0], dark: o.dark, onHatch: isAsp, clip: cellPts });
    halo += R.halo; under += R.under; toks += R.over; pushRegion(A, region, Lp, R, list);
    if (o.a11y !== false) hits += `<rect class="hit" ${rect} role="button" tabindex="${o.kbdHouse === bh ? 0 : -1}" aria-pressed="${o.kbdHouse === bh}" aria-label="${esc(houseLabel(c, sc, bh, sign, list))}"/>`;
    if (o.kbdHouse === bh) ring = `<rect class="kring" x="${r2(x0 + 1)}" y="${r2(y0 + 1)}" width="${r2(cs - 2)}" height="${r2(cs - 2)}"/>`;
  }
  const X = (k) => snapStroke(pad + k * cs);
  const ortho = `<path class="ortho" d="M${pad} ${X(1)}H${pad + s}M${pad} ${X(3)}H${pad + s}M${pad} ${X(2)}H${X(1)}M${X(3)} ${X(2)}H${pad + s}M${X(1)} ${pad}V${pad + s}M${X(3)} ${pad}V${pad + s}M${X(2)} ${pad}V${X(1)}M${X(2)} ${X(3)}V${pad + s}"/>`;
  const fr = snapStroke(pad); const fs = snapStroke(pad + s - 1) - fr;
  const frame = `<rect class="frame" x="${fr}" y="${fr}" width="${r2(fs)}" height="${r2(fs)}"/>`;
  const cx = pad + s / 2, cy = pad + s / 2; let ctr = '';
  if (o.caption !== false && z.k !== 'XS') {
    const vk = sc.vk; const nm = key === 'Chandra' ? ['Candra lagna', 'चन्द्र लग्न'] : VARGA[vk];
    ctr += `<text class="ctr-key" x="${r2(cx)}" y="${snapBase(cy - 0.06 * s)}" text-anchor="middle" style="font-size:${r2(cs * 0.3)}px">${key === 'Chandra' ? 'Mo' : vk}</text>`;
    ctr += `<text class="ctr-name" x="${r2(cx)}" y="${snapBase(cy + 0.035 * s)}" text-anchor="middle"><tspan lang="sa-Latn">${esc(nm[0])}</tspan><tspan class="ctr-deva" dx="5" lang="sa-Deva">${nm[1]}</tspan></text>`;
    const l = key === 'Chandra' ? `Lagna = Moon · ${SIGNS[sc.lagnaSign].abbr}` : `Lagna ${SIGNS[sc.pos.As.sign].abbr} ${dmIn(sc.pos.As.deg)}`;
    ctr += `<text class="ctr-l" x="${r2(cx)}" y="${snapBase(cy + 0.1 * s)}" text-anchor="middle">${l}</text>`;
  }
  const label = o.label || `${key} chart, South Indian, Lagna ${SIGNS[sc.lagnaSign].en}`;
  J.audit(A);
  return `<svg class="chart south" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" role="group" aria-roledescription="chart" aria-label="${esc(label)}" ${o.tabStop !== false ? 'tabindex="0"' : ''}>${defs(uid)}
    <rect class="bg" x="${pad}" y="${pad}" width="${s}" height="${s}"/>${fills}${halo}${hatch}${ortho}${frame}${marks}${furn}${ctr}<g aria-hidden="true">${under}${toks}</g>${ring}<g class="hits">${hits}</g></svg>`;
}

/** East Indian chart → SVG. */
function eastChart(c, key, s, o = {}) {
  const z = sizeClass(s); const uid = ++UID; const pad = o.pad ?? 1; const W = s + pad * 2; const t = s / 3;
  const sc = chartTokens(c, key, o.focus, z); const A = newAudit(c, key, 'east', s);
  const P = ([u, v]) => [pad + u * s, pad + v * s];
  let fills = '', hatch = '', furn = '', marks = '', toks = '', under = '', hits = '', ring = '', halo = '';
  const fsz = z.k === 'XS' ? 8 : z.sn - 1; // furniture is secondary: one step under the numerals, weight 400
  for (let sign = 0; sign < 12; sign++) {
    const E = EAST[sign]; const poly = E.poly.map(P); const pts = poly.map((p) => p.map(r2).join(',')).join(' ');
    const isFocus = sc.focusSign === sign; const isAsp = sc.aspSigns.includes(sign); const bh = houseOf(sign, sc.lagnaSign);
    if (isFocus) fills += `<polygon class="h-rel" points="${pts}"/>`;
    if (isAsp) hatch += `<polygon points="${pts}" fill="url(#hatch-${uid})"/>`;
    const avoid = [];
    if (E.rect) {
      const [x0, y0] = P(E.poly[0]); const fy = snapBase(y0 + t - 0.07 * t);
      furn += `<text class="sabbr" x="${r2(x0 + 0.07 * t)}" y="${fy}" style="font-size:${fsz}px">${SIGNS[sign].abbr}</text><text class="bnum" x="${r2(x0 + t - 0.07 * t)}" y="${fy}" text-anchor="end" style="font-size:${fsz}px">${bh}</text>`;
      avoid.push([x0, fy - fsz - 2, x0 + t, y0 + t]);
    } else {
      // furniture tucked into the right-angle corner, inset along both legs
      const [fx, fy0, corner] = E.f; const [px, py] = P([fx, fy0]); const w = tw(SIGNS[sign].abbr, `400 ${fsz}px Inter`) + 3 + tw(String(bh), `400 ${fsz}px Inter`); const ins = 0.05 * t + 2;
      const right = corner.includes('r'), bottom = corner.includes('b');
      const x = right ? px - ins : px + ins; const y = snapBase(bottom ? py - ins : py + ins + fsz * 0.74);
      furn += `<text class="efurn" x="${r2(x)}" y="${y}" text-anchor="${right ? 'end' : 'start'}" style="font-size:${fsz}px"><tspan class="sabbr">${SIGNS[sign].abbr}</tspan><tspan class="bnum" dx="3">${bh}</tspan></text>`;
      // the corner furniture reserves its whole band (ink + 3 px): tokens start on the next row, never beside it
      const fb = [right ? x - w - 2 : x - 2, y - fsz * 0.75 - 3, right ? x + 2 : x + w + 2, y + 3]; fb.full = true; avoid.push(fb);
    }
    if (sign === sc.lagnaSign) marks += `<clipPath id="lc-${uid}"><polygon points="${pts}"/></clipPath><polygon class="lagna-edge" points="${pts}" clip-path="url(#lc-${uid})"/>`;
    const ys = poly.map((p) => p[1]); const ins = Math.max(3, 0.014 * s);
    const region = { poly, anchor: P(E.a), inset: ins, ymin: Math.min(...ys) + ins, ymax: Math.max(...ys) - ins, avoid };
    const list = sc.toks.filter((tk) => tk.sign === sign);
    const Lp = pack(region, list, z);
    const R = renderRows(Lp, z, uid, { anchorX: region.anchor[0], dark: o.dark, onHatch: isAsp, clip: pts });
    halo += R.halo; under += R.under; toks += R.over; pushRegion(A, region, Lp, R, list);
    if (o.a11y !== false) hits += `<polygon class="hit" points="${pts}" role="button" tabindex="${o.kbdHouse === bh ? 0 : -1}" aria-pressed="${o.kbdHouse === bh}" aria-label="${esc(houseLabel(c, sc, bh, sign, list))}"/>`;
    if (o.kbdHouse === bh) ring = `<clipPath id="kc-${uid}"><polygon points="${pts}"/></clipPath><polygon class="kring" points="${pts}" clip-path="url(#kc-${uid})"/>`;
  }
  const g = (k) => snapStroke(pad + k * t);
  const ortho = `<path class="ortho" d="M${g(1)} ${pad}V${pad + s}M${g(2)} ${pad}V${pad + s}M${pad} ${g(1)}H${pad + s}M${pad} ${g(2)}H${pad + s}"/>`;
  const q = (u, v) => P([u, v]).map(r2).join(' ');
  const diag = `<path class="diag" d="M${q(0, 0)}L${q(T3, T3)}M${q(1, 0)}L${q(T6, T3)}M${q(0, 1)}L${q(T3, T6)}M${q(1, 1)}L${q(T6, T6)}"/>`;
  const fr = snapStroke(pad); const fs = snapStroke(pad + s - 1) - fr;
  const frame = `<rect class="frame" x="${fr}" y="${fr}" width="${r2(fs)}" height="${r2(fs)}"/>`;
  const cx = pad + s / 2, cy = pad + s / 2; let ctr = '';
  if (o.caption !== false && z.k !== 'XS') {
    const vk = sc.vk; const nm = key === 'Chandra' ? ['Candra lagna', 'चन्द्र लग्न'] : VARGA[vk];
    ctr += `<text class="ctr-key" x="${r2(cx)}" y="${snapBase(cy - 0.035 * s)}" text-anchor="middle" style="font-size:${r2(t * 0.22)}px">${key === 'Chandra' ? 'Mo' : vk}</text>`;
    ctr += `<text class="ctr-name sm" x="${r2(cx)}" y="${snapBase(cy + 0.04 * s)}" text-anchor="middle"><tspan lang="sa-Latn">${esc(nm[0])}</tspan></text>`;
    const l = key === 'Chandra' ? `= Moon · ${SIGNS[sc.lagnaSign].abbr}` : `As ${SIGNS[sc.pos.As.sign].abbr} ${dmIn(sc.pos.As.deg)}`;
    ctr += `<text class="ctr-l" x="${r2(cx)}" y="${snapBase(cy + 0.1 * s)}" text-anchor="middle">${l}</text>`;
  }
  const label = o.label || `${key} chart, East Indian, Lagna ${SIGNS[sc.lagnaSign].en}`;
  J.audit(A);
  return `<svg class="chart east" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" role="group" aria-roledescription="chart" aria-label="${esc(label)}" ${o.tabStop !== false ? 'tabindex="0"' : ''}>${defs(uid)}
    <rect class="bg" x="${pad}" y="${pad}" width="${s}" height="${s}"/>${fills}${halo}${hatch}${ortho}${diag}${frame}${marks}${furn}<g aria-hidden="true">${under}${toks}</g>${ctr}${ring}<g class="hits">${hits}</g></svg>`;
}
function chart(style, c, key, s, o) { return style === 'south' ? southChart(c, key, s, o) : style === 'east' ? eastChart(c, key, s, o) : northChart(c, key, s, o); }

/** Visually hidden ordered list mirroring a chart (A11Y §8.5) — same text as “Copy chart as text”. */
function chartText(c, key) {
  const sc = chartTokens(c, key, null, null); const out = [];
  for (let h = 1; h <= 12; h++) { const sign = (sc.lagnaSign + h - 1) % 12; out.push(houseLabel(c, sc, h, sign, sc.toks.filter((t) => t.sign === sign))); }
  return out;
}

/* ---------------------------------------------------------------------------------------------
   verify(): run-time self-check, wired to the screenshot/E2E harness via window.__errors
   --------------------------------------------------------------------------------------------- */
window.__verify = { charts: 0, tokens: 0, chips: 0, problems: [] };
J.audit = function (A) {
  const V = window.__verify; V.charts++;
  const bad = (m) => { V.problems.push(`${A.chart} ${A.key} ${A.style} s=${A.s}: ${m}`); window.__errors.push(`verify: ${A.chart} ${A.key} ${A.style} s=${A.s}: ${m}`); };
  const expected = ['As', ...PLANETS].sort().join(','); const drawn = A.drawn.filter((x) => !x.startsWith('(')).sort().join(',');
  V.tokens += A.drawn.length; V.chips += A.chips;
  if (A.chips) bad(`overflow chip used (${A.drawn.filter((x) => x.startsWith('(')).join(' ')})`);
  else if (drawn !== expected) bad(`drawn set ${drawn} ≠ engine set ${expected}`);
  const all = A.regions.flatMap((r) => r.boxes.map((b) => ({ ...b, r })));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (a.x0 < b.x1 - 0.3 && b.x0 < a.x1 - 0.3 && a.y0 < b.y1 - 0.3 && b.y0 < a.y1 - 0.3) bad(`overlap ${a.id}/${b.id}`);
  }
  // the lagna-lord underline must clear any ink below it by LL_CLEAR (it must never read as an overline)
  for (const a of all) if (a.ll) for (const b of all) if (b !== a && a.x0 < b.x1 - 0.3 && b.x0 < a.x1 - 0.3 && b.y0 > a.y0 && b.y0 < a.y1 + LL_CLEAR - 0.05) bad(`lagna-lord rule under ${a.id} crowds ${b.id}`);
  for (const r of A.regions) for (const b of r.boxes) {
    for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) if (!inConvex(r.poly, x, y, 1)) { bad(`${b.id} leaves its region`); break; }
    for (const nb of A.numerals.concat(r.avoid)) if (b.x0 < nb[2] && nb[0] < b.x1 && b.y0 < nb[3] && nb[1] < b.y1) { bad(`${b.id} touches furniture`); break; }
  }
  // numerals and Moon rings clear every edge of their cell (I6)
  for (const n of A.numClear) { const c = numClearance(n.poly, n.x, n.y, n.hw, n.hh, n.r); if (c < NUM_CLEAR - 0.01) bad(`numeral ${n.label}${n.r ? ' ring' : ''} only ${r2(c)} px from a cell edge`); }
};

Object.assign(J, { northChart, southChart, eastChart, chart, chartText, houseLabel, inConvex, chordAt, bandInterval });
})();
