/* =============================================================================================
   T1-09 Yoga Figures. For the yoga selected: which grahas and bhāvas make it, which condition passes or fails, and
   what would cancel it. The figure is the D1 chart in the user's chart style (?style=, North by default), drawn in the
   chart's own grammar (tokens in reading order with their R and C markers, dignity arrows, the Lagna lord underlined,
   the Lagna marked, the Moon's sign ringed in the North chart; the furniture row is the labels' alone, as chart.js
   packs it), with an overlay: the engine's participants ringed, the bhāvas a passing condition names lit (YO1
   refs.houses), each condition a badge by the graha it is about (solid outline: passes; × and a quiet outline:
   fails; where the words do not fit, the clause's key from the clause table: A1, ×B).
   Columns 1 and 3 are the traditional presentation: the yoga list (a listbox: present first, then absent, each in the
   engine's order, yogas §5.1) and the clause table (keys, the condition in words, what was found, passes / fails,
   cancellations, flags, the disputed reading).
   Data: K.state.page('yogaFig') (tools/gen_09-yoga-figures.py: the oracle's YogasResult, equal to the engine's, and
   the YO1 / YO3 prototypes), the chart from K.state.c (engine). The page maps values to geometry and nothing more.
   Unknown birth time (T-STATE, yogas §4): every yoga is undetermined; the chart counts bhāvas from the Moon's sign
   (no Lagna), no condition is evaluated or drawn, the clause table lists the rule (the families whose instances
   depend on the Lagna are one rule row each, named by their unit: every pair, each debilitated graha, each exchange),
   and the grahas of a bhāva follow their day ranges where those never overlap, else the classical order.
   Size: the Observatory chart's own size class (11 px tokens under s = 324, 12 px from it); s = 324 at 1440, the
   card's width below it, and it grows with the card above 1440. The token layout is chosen once per width from the
   tokens alone (every graha keeps its ring's room, 4 px inside its bhāva's lines; else 1.5 px, the Observatory pill's;
   else a bhāva packed by its ink marks its participants in the accent colour and rings them under the chart; a bhāva
   that cannot hold its grahas even so takes chart.js's last resort, a “+n” chip, and its last grahas in reading
   order are drawn under the chart beside its number), so the chart is always drawn, it never moves when the yoga
   changes, and the first paint settles only the yoga shown. A badge with no room even as its key is listed under the
   chart beside its bhāva's number; the height under the chart is reserved per yoga, so Show how never moves.
   Motion: a yoga change REVEALs the overlay (--dur-fast); Show how (D, ⇧D back) walks the settled figure clause by
   clause in table order: entering, the marks of later steps leave (REVEAL_OUT; nothing when none does); each step
   DERIVEs its own badges and newly lit bhāvas (--dur-explain) in their settled places; ⇧D takes the step's marks out
   (REVEAL_OUT) and, from step 1, brings the settled figure back (REVEAL_IN); after the last step D leaves Show how with
   nothing moving. Enter on a clause row (or a click on its badge) isolates its marks; a cancellation row hatches its
   bhāvas; hovering a row or a badge REVEALs that clause (the rest of the overlay at .38); Esc clears.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const c = K.state.c; const TK = K.state.timeKnown; const UD = K.state.undetermined(); const L = K.label;
const YF = K.state.page('yogaFig');
const { esc, GR, SIGNS, PLANETS } = J; const { qs } = K.util;
const ID = 'yogaFig';
const STYLE = K.frame.chartStyle('north');
const FAULT = qs.get('fault');                    // ?fault=participants | clause | attr | group: the fail-closed paths
const SEL_PAD = K.SEL_PAD;
const F_FUR = '400 10px Inter', F_MK = '600 10px Inter', F_BDG = '500 10px Inter';
const LANG = L.hi ? 'sa-Deva' : 'sa-Latn';
/** Clearances (outer stroke bounds: a 1 px stroke reaches ½ px past its geometry): a ring stays INSET inside its
    bhāva's lines (INSET_TIGHT in a bhāva that cannot keep INSET at any level: the Observatory pill's own clearance);
    a badge stays INSET inside them, CLEAR from every other outline (badges, rings) and CLEAR_TXT from every text box
    (a token's em box and its markers, a label's). Badges are planned SLACK wider than they are audited, so a 1x raster
    (hinted advances) keeps every clearance. */
const INSET = 4, INSET_TIGHT = 1.5, INSET_TXT = 3, CLEAR = 3, CLEAR_TXT = 2, SLACK = 0.25, HALF = 0.5, TGAP = 2, FUR_GAP = 3;
const BPX = 3.5, BPY = 1;
const CAP_T = 3.67, CAP_C = 3.63;                 // 10 px Inter: the em centre below the cap top, above the baseline                         // badge padding about its text box
const ARROW_W = 6;                                // the chart's dignity arrow (chart.js arrowGlyph)
const RO_RESERVE = 150;                           // the readout under the drawing (name, groups, Show how, legend)
/** Token levels, one for the whole chart: the Observatory's size class first (S: 11 px under s = 324; M: 12 px), then
    11 px, 11 px with a 2 px ring margin, 10 px (I4's floor). Markers (R C) and arrows stay at every level. */
const levelsFor = (s) => [...(s >= 324 ? [{ ab: 12, pad: SEL_PAD }] : []), { ab: 11, pad: SEL_PAD }, { ab: 11, pad: 2 }, { ab: 10, pad: 2 }];
const tokF = (lv) => `600 ${lv.ab}px Inter`;
const RAISE = 1.25;   // the markers sit raised (the chart's superscripts at the 10 px floor: their em box tops the token's)
/** Group letters as drawn: Latin, or Devanagari consonants under ?labels=hi (a badge never mixes scripts). */
const KEYL = L.hi ? 'कखगघङचछजझञ' : 'ABCDEFGHIJ';

/* ---------------------------------------------------------------------------------------------
   Items, order, words (data only)
   --------------------------------------------------------------------------------------------- */
const ITEMS = YF.items;
const DISP = YF.disputed || {};
/** yogas §11: the DISPUTED decisions each item's rule embodies (YF.disputeWords: the reading in force and the other
    reading, in words; item.disputes: [{q, here}], here the value of the chart the other reading turns on where it
    could change the verdict shown). Each is named on the rule line (a disputed tag, never dropped by its ladder),
    under the clause table and in the spoken list. */
const DW = YF.disputeWords || {}; const DF = YF.disputeFamilies || {};
const disputesOf = (it) => it.disputes || [];
const famOf = (it) => it.id.split('.')[0];
/** A value in words: text runs, an angle ({deg}: the engine's value, truncated as every engine value) and a sign. */
const hereText = (runs) => runs.map((r) => (typeof r === 'string' ? r : r.deg !== undefined ? J.absDm(r.deg) : SIGNS[r.sign].iast)).join('');
/** One dispute as the clause table's row says it: the reading in force, then what is not applied and the value of
    the chart it turns on (the spoken list says the row alike). */
const disputeRest = (d) => `${DW[d.q].other ? `Not applied: ${DW[d.q].other}.` : 'No reading is dropped.'}${d.here ? ` Here ${hereText(d.here)}.` : ''}`;
const disputeSaid = (d) => `Disputed reading (yogas §11 ${d.q}): ${DW[d.q].inForce}: in force. ${disputeRest(d)}`;
/** The disputes the table lists as rows (a setting's own, Q20 and Q21, is the foot's line with its other reading). */
const tableDisputes = (it) => disputesOf(it).filter((d) => !DW[d.q].setting);
const qRe = (q) => new RegExp(`§11 ${q}\\b`);
const groupsPass = (it) => (TK ? it.groups.filter((g) => g.pass).length : 0);
const cancelled = (it) => TK && it.present && it.cancellations.some((rc) => rc.applies);
/** Present first, then absent, each in the engine's item order (yogas §5.1). */
const PRESENT = TK ? ITEMS.filter((it) => it.present) : [];
const ABSENT = TK ? ITEMS.filter((it) => !it.present) : [];
const ORDER = TK ? [...PRESENT, ...ABSENT] : ITEMS.slice();
const BY_KEY = Object.fromEntries(ITEMS.map((it) => [it.key, it]));
const ALT = Object.fromEntries(Object.entries(DISP).filter(([, d]) => d.item).map(([k, d]) => [k, d.item]));
const pairOf = (it) => (it.pair ? it.pair.split('-').map((g) => L.graha(g)).join('–') : '');
const pairIast = (it) => (it.pair ? it.pair.replace('-', '–') : '');
const nameOf = (it) => (L.hi ? it.deva : it.name);
const fullName = (it) => `${it.name}${it.pair ? ` ${pairIast(it)}` : ''}`;
const SW = YF.sourceWords, VW = YF.variantWords;
const dash = (s) => String(s).replace(/(\d)-(\d)/g, '$1–$2');
/** A source in words: the text (short or full) and its reference. `fit` (the rule line's last rungs): 1, a comparison
    reference ("cf. …") and a qualifier in parentheses move to the title; 2, the reference too (the work stays): so
    the citation shown is never clipped, and the rule's title (and the clause table's source line) always gives it. */
function srcWords(src, full, fit = 0) {
  const w = (SW[src.text] || [src.text, src.text])[full ? 1 : 0]; let ref = dash(src.ref);
  if (fit) { if (fit > 1 || /^cf\./.test(ref)) return w; ref = ref.replace(/\s*\([^)]*\)$/, ''); }
  return `${w}${/^[a-z]/i.test(ref) ? ', ' : ' '}${ref}`;
}
const listWords = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const condOf = (it, n) => it.conditions.find((q) => q.n === n);
const groupIdx = (it, letter) => it.groups.findIndex((g) => g.letter === letter);
/** The clauses in group order (A first), each group's clauses in catalog order: the clause table and Show how. */
const tableOrder = (it) => it.conditions.slice().sort((a, b) => groupIdx(it, a.letter) - groupIdx(it, b.letter) || a.n - b.n);
/** A clause's key as drawn and listed: its group letter, and its number in the group when the group has several. */
const letterOf = (q) => KEYL[q.letter.charCodeAt(0) - 65];
const keyOf = (q) => `${letterOf(q)}${q.groupSize > 1 ? q.key.slice(1) : ''}`;
const keyIast = (q) => `${q.letter}${q.groupSize > 1 ? q.key.slice(1) : ''}`;
function verdictOf(it, alt) {
  if (!TK) return { state: 'undetermined', word: 'Undetermined', note: 'the birth time is unknown' };
  const gp = groupsPass(it), gn = it.groups.length; const q = `${gp} of ${gn} group${gn === 1 ? '' : 's'} pass${gn === 1 ? 'es' : ''}`;
  const a = alt ? 'other reading · ' : '';
  if (cancelled(it)) return { state: 'cancelled', word: 'Cancelled', note: a + q };
  if (it.present) return { state: 'present', word: it.minor ? 'Present, minor' : 'Present', note: a + q };
  return { state: 'absent', word: 'Absent', note: a + q };
}

/* ---------------------------------------------------------------------------------------------
   The chart: bhāva signs, tokens (engine values only), as the chart draws them (chart.js chartTokens)
   --------------------------------------------------------------------------------------------- */
const MOON_SIGN = c.bodies.Mo.sign;
/** Bhāva signs: whole sign from the Lagna; with the time unknown, from the Moon's sign (Candra lagna, as 00-kit). */
const CUSP = TK ? c.houses.wholeSign.cuspSigns.slice() : Array.from({ length: 12 }, (_, k) => (MOON_SIGN + k) % 12);
const bhOf = (sign) => ((sign - CUSP[0] + 12) % 12) + 1;
const meanNodes = c.settings.core.nodes.type === 'mean';
const LAGNA_LORD = TK ? J.SIGN_LORD[c.lagna.sign] : null;
const TOKS = [];
if (TK) TOKS.push({ id: 'As', sign: c.lagna.sign, cls: 'gk as' });
for (const id of PLANETS) { const u = UD[id]; const signs = u && u.sign ? (u.signs || []) : [c.bodies[id].sign]; for (const s of signs) TOKS.push({ id, sign: s, cls: signs.length > 1 ? 'gk cau' : 'gk', cand: signs.length > 1 ? signs : null }); }
/** Reading order per bhāva. Known time: As first, then ascending in-sign degree (chart.js). Unknown time (T-STATE): a
    degree is the working moment's, never a fact; the grahas of a bhāva follow their day ranges (unknownTime.arcs)
    where no two of them overlap (that order then holds all day), else the classical order Su Mo Ma Me Ju Ve Sa Ra Ke;
    a graha whose sign is undetermined comes after the rest. */
const ARCS = TK ? null : ((c.unknownTime || {}).arcs || {});
const canon = (id) => PLANETS.indexOf(id);
const ORDER_BY = {};   // sign → 'degree' | 'day' | 'classical'
if (TK) TOKS.sort((a, b) => (a.id === 'As' ? -1 : c.bodies[a.id].lon % 30) - (b.id === 'As' ? -1 : c.bodies[b.id].lon % 30));
else {
  const bySign = {}; for (const t of TOKS) if (!t.cand) (bySign[t.sign] = bySign[t.sign] || []).push(t);
  for (const [sg, ts] of Object.entries(bySign)) { const ar = ts.map((t) => ARCS[t.id]); const ok = ar.every(Boolean) && ar.every((a, i) => ar.every((b, j) => i === j || a.hi < b.lo || b.hi < a.lo));
    ORDER_BY[sg] = ts.length < 2 ? 'one' : ok ? 'day' : 'classical'; }
  const key = (t) => (t.cand ? 1e6 + canon(t.id) : ORDER_BY[t.sign] === 'day' ? ARCS[t.id].lo : canon(t.id));
  TOKS.sort((a, b) => a.sign - b.sign || key(a) - key(b));
}
const ORDER_WORD = { day: 'in their order all day: their day ranges never overlap', classical: 'in the classical graha order: their day ranges overlap, so their order is not a fact' };
for (const t of TOKS) {
  // chart markers (core.js markers): R (not for mean nodes) and C from D1 facts; the dignity arrow (exalted ↑,
  // debilitated ↓). With the time unknown: R only (combustion and dignity are the working moment's, not facts).
  if (TK) { const m = J.markers(c, t.id, 'D1'); t.mk = m.mk; t.arrow = m.arrow; t.ll = t.id === LAGNA_LORD; }
  else { // R only where the day's arc has no station: it then holds all day (else the working moment's, not a fact)
    t.station = t.id !== 'As' && !!(ARCS[t.id] && ARCS[t.id].stations && ARCS[t.id].stations.length);
    t.mk = t.id !== 'As' && !t.station && c.bodies[t.id].retrograde && !((t.id === 'Ra' || t.id === 'Ke') && meanNodes) ? 'R' : ''; t.arrow = null; t.ll = false; }
  const dg = TK && t.id !== 'As' && c.dignity.dignity[t.id]; const ob = !TK && ORDER_WORD[ORDER_BY[t.sign]];
  t.title = t.id === 'As' ? `Lagna · ${SIGNS[t.sign].iast} · bhāva 1` : `${GR[t.id].iast} · ${SIGNS[t.sign].iast} · bhāva ${bhOf(t.sign)}${TK ? '' : ' from the Moon'}${t.cand ? ' · its sign is undetermined (the birth time is unknown)' : ''}${t.mk.includes('R') ? ' · retrograde' : ''}${t.station ? ' · stations during the day: its motion (R or not) is not a fact with the time unknown' : ''}${t.mk.includes('C') ? ' · combust' : ''}${t.arrow ? ` · ${dg}` : ''}${t.ll ? ' · the Lagna lord' : ''}${ob ? ` · the bhāva's grahas ${ob}` : ''}`;
}
/** Unknown time: the drawn order of every bhāva is the one sorting by longitude gives at the day's start, at the
    working moment and at its end (the day order), or the classical order; it never depends on the moment. */
function orderCheck() {
  if (TK) return null; const bad = [];
  const bySign = {}; for (const t of TOKS) if (!t.cand) (bySign[t.sign] = bySign[t.sign] || []).push(t.id);
  for (const [sg, ids] of Object.entries(bySign)) { if (ids.length < 2) continue; const how = ORDER_BY[sg];
    const at = (f) => ids.slice().sort((a, b) => f(a) - f(b)).join(' ');
    const want = how === 'day' ? [at((g) => ARCS[g].startLon), at((g) => c.bodies[g].lon), at((g) => ARCS[g].endLon)] : [at(canon)];
    if (want.some((w) => w !== ids.join(' '))) bad.push(`${SIGNS[sg].iast}: drawn ${ids.join(' ')}, ${how} order ${want.join(' / ')}`); }
  return K.rule.check('order holds all day', !bad.length, bad.length ? `Token order depends on the moment: ${bad.join('; ')}` : 'Every bhāva\'s grahas are in the order they keep all day (day ranges that never overlap) or in the classical order: nothing from the working moment');
}
/** Unknown time: an R drawn holds all day (the graha's day arc has no station, and the engine says it is retrograde). */
function motionCheck() {
  if (TK) return null; const bad = [];
  for (const t of TOKS) { if (t.id === 'As' || !t.mk.includes('R')) continue; const a = ARCS[t.id];
    if (!a || !Array.isArray(a.stations) || a.stations.length || !c.bodies[t.id].retrograde) bad.push(GR[t.id].iast); }
  return K.rule.check('R holds all day', !bad.length, bad.length ? `R drawn where the day's motion changes or is not known: ${bad.join(', ')}` : `Every R drawn holds all day (no station in the graha's day arc)${TOKS.some((t) => t.station) ? `; ${TOKS.filter((t) => t.station).map((t) => GR[t.id].iast).join(', ')} station during the day: no R` : ''}`);
}

/* text boxes as the Scene plans them (Inter em box; Devanagari as drawn), relative to (x0 = 0, em centre y = 0) */
const BOX = new Map();
let MS = null;   // one measuring Scene (never drawn)
function boxOf(runs) { const k = JSON.stringify(runs); if (BOX.has(k)) return BOX.get(k); const S = MS || (MS = new K.Scene('measure', 10, 10)); const t = S.text('text', 0, 0, runs, 'm', { vc: true });
  const b = { l: t.box[0], t: t.box[1], r: t.box[2], b: t.box[3] }; BOX.set(k, b); return b; }
const isDeva = (s) => /[ऀ-ॿ]/.test(s);
/** A token's unit at a level, relative to (x = its left, yc = its row's centre): the abbreviation, the raised
    markers, the arrow; the Lagna lord's underline; its outer box (the selection pill and its stroke). */
const UNIT = new Map();
function unitOf(t, lv) {
  const k = `${t.id}|${t.sign}|${t.label || ''}|${lv.ab}|${lv.pad}`; if (UNIT.has(k)) return UNIT.get(k);
  if (t.chip) {   // chart.js's last resort: a “+n” chip (a rounded box about its text) for grahas drawn under the chart
    const ab = [[t.label, '600 10px Inter']]; const b = boxOf(ab); const u = { t, ab, b, chip: [b.l - 4, b.t - 0.75, b.r + 4, b.b + 0.75] };
    u.ink = u.chip.slice(); u.pill = u.chip.slice(); u.outer = grow(u.chip, HALF); u.w = u.outer[2] - u.outer[0]; UNIT.set(k, u); return u; }
  const ab = [[L.graha(t.id), tokF(lv)]]; const b = boxOf(ab); const u = { t, ab, b }; let x = b.r;
  if (t.mk) { const runs = [[t.mk, F_MK]]; const m = boxOf(runs); const dx = x + 1.25 - m.l; u.mk = { runs, dx, dy: -RAISE, box: [dx + m.l, m.t - RAISE, dx + m.r, m.b - RAISE] }; x = u.mk.box[2]; }
  if (t.arrow) { const ax = x + 1.5; const top = 0.3635 * lv.ab - 0.72 * lv.ab, h = 0.66 * lv.ab; u.arrow = { x: ax, top, h, dir: t.arrow }; x = ax + ARROW_W; }
  if (t.ll) u.ll = { y: b.b + 0.75, x0: b.l, x1: b.r };   // the Lagna lord's 1.5 px rule, just under the em box
  const top = Math.min(b.t, u.mk ? u.mk.box[1] : Infinity, u.arrow ? u.arrow.top - 0.65 : Infinity);
  const bot = Math.max(b.b, u.ll ? u.ll.y + 0.75 : -Infinity);
  u.ink = [b.l, top, x, bot];
  u.pill = [b.l - lv.pad, top - 1, x + lv.pad, bot + 1];   // the ring's rect (its geometry)
  u.outer = [u.pill[0] - HALF, u.pill[1] - HALF, u.pill[2] + HALF, u.pill[3] + HALF];
  u.w = u.outer[2] - u.outer[0];
  UNIT.set(k, u); return u;
}

/* ---------------------------------------------------------------------------------------------
   Geometry per (style, s): cells (polygon, its inset polygons, anchor, furniture, the chart's own marks) and lines
   --------------------------------------------------------------------------------------------- */
const { NV, NH, SOUTH_CELL, EAST } = J.GEOM; const T3 = 1 / 3, T6 = 2 / 3;
function xAt(poly, y) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    if (Math.min(y1, y2) - 1e-9 > y || Math.max(y1, y2) + 1e-9 < y) continue;
    if (Math.abs(y2 - y1) < 1e-9) { lo = Math.min(lo, x1, x2); hi = Math.max(hi, x1, x2); } else { const x = x1 + ((x2 - x1) * (y - y1)) / (y2 - y1); lo = Math.min(lo, x); hi = Math.max(hi, x); } }
  return lo <= hi ? [lo, hi] : null;
}
/** A convex polygon moved d inward, edge by edge (perpendicular): what stays d inside every line. */
function insetPoly(poly, d) {
  const P = poly.filter((p, i) => { const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-9; });
  const n = P.length; const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n;
  const ln = P.map((a, i) => { const b = P[(i + 1) % n]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const m = Math.hypot(nx, ny); nx /= m; ny /= m;
    if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) { nx = -nx; ny = -ny; } return { p: [a[0] + nx * d, a[1] + ny * d], v: [b[0] - a[0], b[1] - a[1]] }; });
  return ln.map((l, i) => { const m = ln[(i + n - 1) % n]; const den = m.v[0] * l.v[1] - m.v[1] * l.v[0]; const t = ((l.p[0] - m.p[0]) * l.v[1] - (l.p[1] - m.p[1]) * l.v[0]) / den; return [m.p[0] + m.v[0] * t, m.p[1] + m.v[1] * t]; });
}
/** The smallest distance from a box's corners inside a convex polygon to its edges (negative: outside). */
function clearIn(poly, b) {
  const n = poly.length; const cx = poly.reduce((s, p) => s + p[0], 0) / n, cy = poly.reduce((s, p) => s + p[1], 0) / n; let m = Infinity;
  for (let i = 0; i < n; i++) { const a = poly[i], q = poly[(i + 1) % n]; const ex = q[0] - a[0], ey = q[1] - a[1]; const len = Math.hypot(ex, ey); if (len < 1e-9) continue;
    const sg = Math.sign(ex * (cy - a[1]) - ey * (cx - a[0])) || 1;
    for (const [px, py] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) m = Math.min(m, (sg * (ex * (py - a[1]) - ey * (px - a[0]))) / len); }
  return m;
}
const r3 = K.util.r3;
const pathOf = (poly) => `M${poly.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}Z`;
const boxGap = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
const grow = (b, g) => [b[0] - g, b[1] - g, b[2] + g, b[3] + g];
/** A furniture label (sign number; sign abbreviation and bhāva number) at (x, em centre y), nudged towards the cell's
    anchor until its box (or its ring, the Moon's sign in the North chart) is 2 px inside the cell. */
function furn(cell, t, x, y, anchor, ringR = 0) {
  const b = boxOf([[t, F_FUR]]); const w = b.r - b.l; let px = x, py = y;
  for (let k = 0; k < 60; k++) { const x0 = anchor === 'end' ? px - w : anchor === 'middle' ? px - w / 2 : px; const box = [x0 + b.l, py + b.t, x0 + b.r, py + b.b];
    const cxr = (box[0] + box[2]) / 2; const keep = ringR ? [cxr - ringR - HALF, py - ringR - HALF, cxr + ringR + HALF, py + ringR + HALF] : box;
    if (clearIn(cell.poly, keep) >= (ringR ? 1.5 : 2)) { const f = { t, x: px, y: py, anchor, box, ring: ringR ? { cx: cxr, cy: py, r: ringR } : null, keep }; cell.furn.push(f); return f; }
    px += (cell.anchor[0] - px) * 0.08; py += (cell.anchor[1] - py) * 0.08; }
  throw new Error(`yoga figure: the label ${t} of bhāva ${cell.h} does not fit its cell at s = ${cell.s}`);
}
/** South and East: the furniture's row is the labels' alone (chart.js: a South region stops above it; an East corner's
    furniture reserves its whole band), so no token or badge reads with "Le 2". `toEdge`: the band runs to the cell's
    top (-1) or foot (1) edge past the label. */
function furnBand(cell, toEdge) {
  const xs = cell.poly.map((q) => q[0]), ys = cell.poly.map((q) => q[1]); const t = Math.min(...cell.furn.map((f) => f.box[1])), b = Math.max(...cell.furn.map((f) => f.box[3]));
  cell.avoid.push([Math.min(...xs) - 1, toEdge < 0 ? Math.min(...ys) - 1 : t, Math.max(...xs) + 1, toEdge > 0 ? Math.max(...ys) + 1 : b]);
}
function chartGeom(style, s, ox, oy) {
  const cells = []; const lines = []; const marks = [];   // marks: the Lagna's marks (lines or a band) and the ring
  const seg = (a, b, cls) => lines.push([a, b, cls]);
  const frame = () => { const q = [[ox, oy], [ox + s, oy], [ox + s, oy + s], [ox, oy + s]]; for (let i = 0; i < 4; i++) seg(q[i], q[(i + 1) % 4], 'yf-fr'); };
  const mkCell = (h, sign, poly, anchor) => ({ h, sign, s, poly, ip: insetPoly(poly, INSET), ipTight: insetPoly(poly, INSET_TIGHT), ipT: insetPoly(poly, INSET_TXT), ipB: insetPoly(poly, INSET + SLACK), anchor, furn: [], avoid: [] });
  if (style === 'north') {
    const P = (n) => [ox + NV[n][0] * s, oy + NV[n][1] * s];
    for (let h = 1; h <= 12; h++) { const H = NH[h]; const sign = CUSP[h - 1];
      const cell = mkCell(h, sign, H.poly.map(P), [ox + H.a[0] * s, oy + H.a[1] * s]); cells.push(cell);
      furn(cell, String(sign + 1), ox + H.n[0] * s, oy + H.n[1] * s, 'middle', TK && sign === MOON_SIGN ? 9.2 : 0); }
    frame(); seg(P('A'), P('C'), 'yf-ln'); seg(P('B'), P('D'), 'yf-ln');
    seg(P('T'), P('R'), 'yf-ln'); seg(P('R'), P('Bm'), 'yf-ln'); seg(P('Bm'), P('L'), 'yf-ln'); seg(P('L'), P('T'), 'yf-ln');
    if (TK) { const tx = ox + 0.5 * s; const c1 = cells[0];   // the Lagna: two short rules across bhāva 1's apex (chart.js)
      for (const d of [0.034 * s, 0.054 * s]) { const y = oy + d; const hw = d; marks.push({ kind: 'line', a: [tx - hw + 1.5, y], b: [tx + hw - 1.5, y] }); }
      c1.avoid.push([tx - 0.054 * s, oy, tx + 0.054 * s, oy + 0.054 * s + 1]); }
  } else if (style === 'south') {
    const cs = s / 4; const fy = 0.86 * cs;
    for (let sign = 0; sign < 12; sign++) { const [row, col] = SOUTH_CELL[sign]; const x0 = ox + col * cs, y0 = oy + row * cs; const h = bhOf(sign);
      const cell = mkCell(h, sign, [[x0, y0], [x0 + cs, y0], [x0 + cs, y0 + cs], [x0, y0 + cs]], [x0 + cs / 2, y0 + 0.42 * cs]); cells.push(cell);
      furn(cell, L.sign(sign), x0 + 5, y0 + fy, 'start'); furn(cell, String(h), x0 + cs - 5, y0 + fy, 'end'); furnBand(cell, 1);
      if (TK && sign === c.lagna.sign) { for (const d of [0.2 * cs, 0.27 * cs]) marks.push({ kind: 'line', a: [x0 + d, y0 + 0.5], b: [x0 + 0.5, y0 + d] }); cell.avoid.push([x0, y0, x0 + 0.27 * cs + 1, y0 + 0.27 * cs + 1]); } }
    const X = (k) => ox + k * cs, Y = (k) => oy + k * cs;
    frame(); seg([X(0), Y(1)], [X(4), Y(1)], 'yf-ln'); seg([X(0), Y(3)], [X(4), Y(3)], 'yf-ln'); seg([X(1), Y(0)], [X(1), Y(4)], 'yf-ln'); seg([X(3), Y(0)], [X(3), Y(4)], 'yf-ln');
    seg([X(0), Y(2)], [X(1), Y(2)], 'yf-ln'); seg([X(3), Y(2)], [X(4), Y(2)], 'yf-ln'); seg([X(2), Y(0)], [X(2), Y(1)], 'yf-ln'); seg([X(2), Y(3)], [X(2), Y(4)], 'yf-ln');
  } else {
    const t = s / 3; const P = ([u, v]) => [ox + u * s, oy + v * s];
    for (let sign = 0; sign < 12; sign++) { const E = EAST[sign]; const h = bhOf(sign);
      const cell = mkCell(h, sign, E.poly.map(P), P(E.a)); cells.push(cell);
      if (E.rect) { const [x0, y0] = P(E.poly[0]); const fy = y0 + 0.86 * t; furn(cell, L.sign(sign), x0 + 5, fy, 'start'); furn(cell, String(h), x0 + t - 5, fy, 'end'); furnBand(cell, 1); }
      else { const [fx, fy0, corner] = E.f; const [px, py] = P([fx, fy0]); const right = corner.includes('r'), bottom = corner.includes('b');
        // chart.js: inset 0.05 t + 2 along both legs, the cap top (a top corner) or the baseline (a bottom one) there
        const ins = 0.05 * t + 2; furn(cell, `${L.sign(sign)} ${h}`, right ? px - ins : px + ins, bottom ? py - ins - CAP_C : py + ins + CAP_T, right ? 'end' : 'start'); furnBand(cell, bottom ? 1 : -1); }
      // the Lagna: the cell's edge band (chart.js lagna-edge, a 3 px stroke clipped to the cell: 1.5 px inside)
      if (TK && sign === c.lagna.sign) marks.push({ kind: 'band', outer: cell.poly, inner: insetPoly(cell.poly, 1.5) }); }
    frame(); const g = (k) => k * t;
    seg([ox + g(1), oy], [ox + g(1), oy + s], 'yf-ln'); seg([ox + g(2), oy], [ox + g(2), oy + s], 'yf-ln'); seg([ox, oy + g(1)], [ox + s, oy + g(1)], 'yf-ln'); seg([ox, oy + g(2)], [ox + s, oy + g(2)], 'yf-ln');
    seg(P([0, 0]), P([T3, T3]), 'yf-ln'); seg(P([1, 0]), P([T6, T3]), 'yf-ln'); seg(P([0, 1]), P([T3, T6]), 'yf-ln'); seg(P([1, 1]), P([T6, T6]), 'yf-ln');
  }
  for (const cell of cells) for (const f of cell.furn) cell.avoid.push(f.ring ? f.keep : f.box);
  cells.sort((a, b) => a.h - b.h);
  return { cells, lines, marks, byH: Object.fromEntries(cells.map((q) => [q.h, q])) };
}

/* ---------------------------------------------------------------------------------------------
   Packing. A band [y0, y1] of a cell is free where the inset polygon is wide at both edges (cells are convex), less
   the furniture, the chart's marks and what is already placed (each grown by its clearance).
   --------------------------------------------------------------------------------------------- */
function cut(iv, a, b) { const out = []; for (const [l, r] of iv) { if (b <= l || a >= r) { out.push([l, r]); continue; } if (a > l) out.push([l, a]); if (b < r) out.push([b, r]); } return out; }
function band(cell, y0, y1, obst, g, poly = cell.ip) {
  const a = xAt(poly, y0), b = xAt(poly, y1); if (!a || !b) return [];
  let iv = [[Math.max(a[0], b[0]), Math.min(a[1], b[1])]];
  for (const o of obst) if (o[1] - g < y1 && o[3] + g > y0) iv = cut(iv, o[0] - g, o[2] + g);
  return iv.filter(([l, r]) => r - l > 0.5);
}
/** Rows for widths (reading order kept): balanced first, then greedy (chart.js distribute). */
function distribute(widths, ivs, gap) {
  const n = widths.length, r = ivs.length; const fits = (idx, iv) => idx.reduce((s, j) => s + widths[j], 0) + gap * (idx.length - 1) <= iv[1] - iv[0] + 1e-6;
  const per = Math.ceil(n / r); const bal = []; let j = 0;
  for (let i = 0; i < r; i++) { const cnt = Math.min(per, n - j - (r - i - 1)); bal.push([...Array(Math.max(cnt, 0)).keys()].map((k) => j + k)); j += Math.max(cnt, 0); }
  if (j === n && bal.every((idx, i) => idx.length && fits(idx, ivs[i]))) return bal;
  const out = []; j = 0;
  for (let i = 0; i < r; i++) { const idx = []; while (j < n && fits([...idx, j], ivs[i])) { idx.push(j); j++; } if (!idx.length) return null; out.push(idx); }
  return j === n ? out : null;
}
/** Tokens of one cell at level lv, in a mode: 'ring' (every token keeps its ring's room INSET inside the lines),
    'tight' (INSET_TIGHT), 'ink' (packed by their ink, INSET_TXT inside the lines). The fewest rows nearest the anchor,
    each row centred on the anchor where it can be, rows the cell's own pitch apart (outer boxes never meet); a row
    clamped by a slanted line steps along it. Null: no fit. */
function packTokens(cell, toks, lv, mode) {
  if (!toks.length) return [];
  if (mode === 'more') {   // chart.js's last resort: the Lagna and the Lagna lord always stay; the last in reading order go
    // under the chart, a “+n” chip in their place
    const prot = (t) => t.id === 'As' || t.ll; const order = [...toks].sort((a, b) => prot(b) - prot(a));
    for (let keep = toks.length - 1; keep >= 1; keep--) { const kept = order.slice(0, keep); if (toks.filter(prot).some((t) => !kept.includes(t))) break;
      const hid = toks.filter((t) => !kept.includes(t)); const chip = { id: `+${cell.h}`, sign: cell.sign, chip: true, label: `+${hid.length}`, mk: '', arrow: null, ll: false, hid };
      const p = packTokens(cell, [...toks.filter((t) => kept.includes(t)), chip], lv, 'ink'); if (p) return Object.assign(p, { hidden: hid }); }
    return null; }
  const ring = mode !== 'ink';
  const units = toks.map((t) => { const u = unitOf(t, lv); return ring ? u : { ...u, outer: grow(u.ink, HALF), w: u.ink[2] - u.ink[0] + 2 * HALF }; });
  const poly = mode === 'ring' ? cell.ip : mode === 'tight' ? cell.ipTight : cell.ipT;
  const up = Math.max(...units.map((u) => -u.outer[1])), down = Math.max(...units.map((u) => u.outer[3]));
  const pitch = up + down + TGAP; const W = units.map((u) => u.w); const ax = cell.anchor[0]; const n = units.length;
  const pick = (ivs) => (ivs.length ? ivs.reduce((a, q) => ((q[1] - q[0]) > (a[1] - a[0]) + 0.5 || (Math.abs((q[1] - q[0]) - (a[1] - a[0])) <= 0.5 && q[0] <= ax && ax <= q[1]) ? q : a)) : null);
  const ys = poly.map((q) => q[1]); const yTop = Math.min(...ys), yBot = Math.max(...ys);
  for (let r = 1; r <= Math.min(6, n); r++) { const half = ((r - 1) / 2) * pitch; const lo = yTop + up + half, hi = yBot - down - half; if (lo > hi + 1e-6) break;
    // row-block centres nearest the anchor first, in ½ px steps, and the two flush with the inset top and foot (a
    // corner triangle's widest row is the one against its long side)
    const Ys = [lo + 1e-6, hi - 1e-6]; for (let j = 0; j <= 180; j++) { const y = cell.anchor[1] + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.5; if (y >= lo && y <= hi) Ys.push(y); }
    Ys.sort((a, b) => Math.abs(a - cell.anchor[1]) - Math.abs(b - cell.anchor[1]));
    for (const Y of Ys) {
      const ycs = Array.from({ length: r }, (_, i) => Y + (i - (r - 1) / 2) * pitch);
      const ivs = []; let bad = false; for (const yc of ycs) { const q = pick(band(cell, yc - up, yc + down, cell.avoid, FUR_GAP, poly)); if (!q) { bad = true; break; } ivs.push(q); } if (bad) continue;
      const dist = distribute(W, ivs, TGAP); if (!dist) continue;
      const out = [];
      dist.forEach((idx, i) => { const iv = ivs[i]; const gw = idx.reduce((sm, k) => sm + W[k], 0) + TGAP * (idx.length - 1);
        let x = Math.max(iv[0], Math.min(iv[1] - gw, ax - gw / 2)); const yc = ycs[i];
        for (const k of idx) { const u = units[k]; const x0 = x - u.outer[0]; const sh = (b) => [x0 + b[0], yc + b[1], x0 + b[2], yc + b[3]];
          out.push({ t: u.t, u, x0, yc, box: [x0 + u.b.l, yc + u.b.t, x0 + u.b.r, yc + u.b.b], ink: sh(u.ink), pill: sh(u.pill), outer: sh(u.outer) }); x += u.w + TGAP; } });
      return out; } }
  return null;
}

/* ---------------------------------------------------------------------------------------------
   Badges. A mark's words (or, where they do not fit, its key) in a rounded box by the graha it is about; the free
   rows of a cell for a badge of a given height are found once per layout and ring set; badges placed cut them.
   --------------------------------------------------------------------------------------------- */
const wordsOf = (sp) => (L.hi ? sp.hi : sp.text);
/** Under the chart no place says whose a badge is: a badge about a graha is named there ("Ju aspects Ma"). */
const coWordsOf = (sp) => (L.hi ? sp.chi || sp.hi : sp.ctext || sp.text);
/** A badge's words as drawn (its key aside): named under the chart. */
const drawnWords = (b) => (b.co ? coWordsOf(b.sp) : wordsOf(b.sp));
/** What a badge shows, in words: its key and what the key stands for, or its words (the × of a failing one). */
function shownWords(b) { const w = shownOf(drawnWords(b), b.pass, false); return b.isKey ? `key “${b.shown}” (for “${w}”)` : `badge “${w}”`; }
/** Where a badge is, in words: in its bhāva by its graha, or under the chart beside its bhāva's number. */
function whereWords(b) { return b.co ? `under the chart, beside “Bhāva ${b.h}”` : `in bhāva ${b.h}${b.subject ? ` by ${gname(b.subject)}` : ''}`; }
/** A badge's text as drawn: the words, or × and the words when it fails (the words state what the rule asks for); a
    key is set tight (×B1). */
const shownOf = (text, pass, isKey) => (pass ? text : `×${isKey ? '' : ' '}${text}`);
/** The exchange mark ⇄ is drawn, not set (Inter has no ⇄; a fallback font would set it in another face, as page 08
    notes): it takes XG_W of the line where it stands (xg: its x from the badge text's start), and xMark draws it
    there. Mid-line, the run after it starts XG_W on (dx); first, the text starts after it (lead), so the text's
    drawn box is its glyphs' own. */
const XG = '⇄', XG_W = 8;
function runsOf(text, pass, isKey) { const s = shownOf(text, pass, isKey); const i = s.indexOf(XG);
  if (i < 0) return { runs: [[s, F_BDG]], lead: 0, xg: null };
  if (i === 0) return { runs: [[s.slice(XG.length), F_BDG]], lead: XG_W, xg: 0 };
  const runs = [[s.slice(0, i), F_BDG], [s.slice(i + XG.length), F_BDG, undefined, XG_W]]; return { runs, lead: 0, xg: MSm(runs[0]) }; }
const MSm = (run) => { if (!MS) boxOf([['x', F_BDG]]); return MS.measure([run]).w; };
const runsText = (runs) => runs.map((r) => r[0]).join('');
/** ⇄ in the XG_W box from x, centred on the em centre yc: an arrow right above, an arrow left below (fill only: no
    stroke crosses the badge's text box). */
function xMark(S, x, yc, cls, attrs) {
  const arrow = (y, dir) => { const x0 = x + 0.75, x1 = x + XG_W - 0.75; const tip = dir > 0 ? x1 : x0, base = tip - dir * 2.5;
    const [s0, s1] = dir > 0 ? [x0, base] : [base, x1];
    return `M${r3(s0)} ${r3(y - 0.5)}H${r3(s1)}V${r3(y + 0.5)}H${r3(s0)}ZM${r3(tip)} ${r3(y)}L${r3(base)} ${r3(y - 2)}L${r3(base)} ${r3(y + 2)}Z`; };
  S.fill('text', arrow(yc - 1.75, 1) + arrow(yc + 1.75, -1), cls, attrs);
}
/** A mark's key: its clauses' keys (A1; B1+B3), or the group letter alone when it stands for a whole group (×C). */
function markKey(it, m) {
  const qs2 = m.ns.map((n) => condOf(it, n)); const q0 = qs2[0];
  const whole = qs2.length > 1 && qs2.every((q) => q.letter === q0.letter) && qs2.length === q0.groupSize;
  return whole ? letterOf(q0) : qs2.map(keyOf).join('+');
}
function badgeGeom(text, pass, isKey) { const { runs, lead, xg } = runsOf(text, pass, isKey); const tb = boxOf(runs); const b = lead ? { ...tb, l: Math.min(0, lead + tb.l), r: lead + tb.r } : tb;
  const rect = [b.l - BPX, b.t - BPY, b.r + BPX, b.b + BPY]; return { runs, lead, xg, b, rect, outer: [rect[0] - HALF, rect[1] - HALF, rect[2] + HALF, rect[3] + HALF] }; }
/** The obstacles a badge clears in a cell, for a figure whose ringed grahas are `ring`: a ringed token's pill (CLEAR;
    a bhāva packed by ink draws no ring), every other token's text (CLEAR_TXT), the labels and the chart's marks
    (CLEAR_TXT), each planned SLACK wider. */
function obstaclesOf(cell, ring) {
  const room = cell.mode === 'ring' || cell.mode === 'tight';   // a ring is drawn in the bhāva (else under the chart)
  const out = []; for (const p of cell.toks) { if ((room && ring.has(p.t.id)) || p.t.chip) out.push(grow(p.outer, CLEAR + SLACK)); else out.push(grow(p.ink, CLEAR_TXT + SLACK)); }
  for (const a of cell.avoid) out.push(grow(a, CLEAR_TXT + SLACK)); return out;
}
function cellRows(cell, up, down, ring) {
  const rk = cell.toks.filter((p) => ring.has(p.t.id)).map((p) => p.t.id).join(','); const k = `${r3(up)}|${r3(down)}|${rk}`; cell.rowsBy = cell.rowsBy || {}; if (cell.rowsBy[k]) return cell.rowsBy[k];
  const ys = cell.ipB.map((q) => q[1]); const y0 = Math.min(...ys), y1 = Math.max(...ys); const rows = []; const obst = obstaclesOf(cell, ring);
  for (let yc = y0 + up; yc <= y1 - down + 1e-9; yc += 1) { const iv = band(cell, yc - up, yc + down, obst, 0, cell.ipB); if (iv.length) rows.push({ yc, iv }); }
  for (const p of cell.toks) { const yc = p.yc; if (yc - up < y0 || yc + down > y1) continue; const iv = band(cell, yc - up, yc + down, obst, 0, cell.ipB); if (iv.length) rows.push({ yc, iv }); }
  return (cell.rowsBy[k] = rows);
}
/** Whose a badge reads as: the token whose ink is nearest the badge's box (the gap between the boxes); within ATTR_TIE
    px of the nearest, the nearer centre. A badge about a graha stands only where that graha is the one (else in
    another of its spots, as its key, or under the chart, named). */
const ATTR_TIE = 0.5;
const eucGap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
const ctrGap = (a, b) => Math.hypot((a[0] + a[2] - b[0] - b[2]) / 2, (a[1] + a[3] - b[1] - b[3]) / 2);
/** toks: [{ id, ink }] */
function nearestTok(box, toks) {
  let dmin = Infinity; const ds = toks.map((p) => { const d = eucGap(box, p.ink); if (d < dmin) dmin = d; return d; });
  let best = null, bc = Infinity; toks.forEach((p, i) => { if (ds[i] <= dmin + ATTR_TIE) { const cc = ctrGap(box, p.ink); if (cc < bc) { bc = cc; best = p.id; } } });
  return best;
}
const tokId = (p) => (p.t.chip ? `+${p.t.sign}` : p.t.id);
const attrToks = (lay) => lay.attr || (lay.attr = lay.placed.map((p) => ({ id: tokId(p), ink: p.ink })));
/** Place one badge of words `text` in a spot: the row and x nearest its graha (or the cell's tokens) in the space left
    by the badges already placed in that cell (occ), where a badge about a graha reads as that graha's. Null when it
    does not fit. */
/** A badge with no graha of its own (a count's bhāva, a lord's ruled bhāva) says whose it is by nothing but nearness:
    it stands where no graha its clause does not name is within ATTR px of it, unless one it names (or the Lagna) is
    nearer (planned ATTR_PLAN, audited ATTR; a key, which carries no words, ATTR_KEY), so a lord's key never reads as
    the clause of another graha in the bhāva it lords. A key also reads as whatever is nearest it, so it stands nearer
    its bhāva's own label (the sign number in the North chart; the sign and the bhāva number in the South and East) or
    a graha its clause names than any graha its clause does not name (planned KEY_PLAN px nearer): where no such spot
    is left, its clause is listed under the chart in words, beside its bhāva's number. */
const ATTR = 14, ATTR_PLAN = ATTR + 1, ATTR_KEY = 24, ATTR_KEY_PLAN = ATTR_KEY + 1, KEY_PLAN = 1;
/** A graha's badges are its as much as its token: a badge stacked under a graha's own badge reads as that graha's
    third mark (Sa / lords 7 / A), so the badges drawn as a graha's (its subject badges, data-subj) stand with its
    token on the far side of every test: a badge with no graha of its own keeps ATTR (a key ATTR_KEY) from the badges
    of every graha its clause does not name too, and a badge by its graha has no other graha's badge nearer than its
    own token. The near side is tokens alone (the grahas named, the Lagna, a badge's own graha): Show how draws a subset
    of the settled badges, and a subset only takes members away, so it never reads otherwise than the whole. */
const bdgMembers = (peers) => peers.filter((p) => p.subject && !p.co).map((p) => ({ id: p.subject, ink: p.rect }));
/** The gaps from a badge's box to the nearest token its clause allows (its grahas, the Lagna) and to the nearest
    other mark (the token of a graha it does not name, a “+n” chip, a badge drawn as a graha it does not name), with
    that mark's graha (xid) and whether it is a badge (xb). */
function attrGaps(box, toks, allow, bdgs = []) {
  let dA = Infinity, dX = Infinity, xid = null, xb = false;
  for (const p of toks) { const d = eucGap(box, p.ink); if (allow.has(p.id)) dA = Math.min(dA, d); else if (d < dX) { dX = d; xid = p.id; xb = false; } }
  for (const p of bdgs) { if (allow.has(p.id)) continue; const d = eucGap(box, p.ink); if (d < dX) { dX = d; xid = p.id; xb = true; } }
  return { dA, dX, xid, xb };
}
const freeOk = (gp, want) => gp.dX >= want || gp.dX > gp.dA + ATTR_TIE;
/** The gap from a box to the nearest of its bhāva's labels (boxes). */
const labGap = (box, labs) => labs.reduce((m, b) => Math.min(m, eucGap(box, b)), Infinity);
/** A key with no graha of its own: nearer its bhāva's label or a graha its clause names than any other graha's mark
    (slack: the audit's 0.05 px, or the plan's -KEY_PLAN). */
const keyOk = (gp, dLab, slack) => gp.dX + slack > Math.min(gp.dA, dLab) + ATTR_TIE;
/** The planned test of a badge with no graha of its own at box (in bhāva h). */
function freePlan(lay, box, h, toks, allow, bdgs, isKey) {
  const gp = attrGaps(box, toks, allow, bdgs);
  return freeOk(gp, isKey ? ATTR_KEY_PLAN : ATTR_PLAN) && (!isKey || FAULT === 'group' || keyOk(gp, labGap(box, lay.G.byH[h].furn.map((f) => f.box)), -KEY_PLAN));
}
/** The gap from a box to graha g's token (Infinity when it is not drawn in the chart). */
const ownGap = (box, toks, g) => { const t = toks.find((p) => p.id === g); return t ? eucGap(box, t.ink) : Infinity; };
/** The nearest badge drawn as a graha other than g: its gap and graha. */
function otherBdg(box, bdgs, g) {
  let d = Infinity, id = null; for (const p of bdgs) { if (p.id === g) continue; const e = eucGap(box, p.ink); if (e < d) { d = e; id = p.id; } }
  return { d, id };
}
/** Whether a badge already placed (p) still reads as its own once a badge drawn as graha g stands at r: a badge by
    another graha keeps its own token nearer than r; a badge with no graha of its own whose clause does not name g
    keeps its distance from g's marks (r with the rest). */
function keepsPeer(lay, p, r, g, toks, bdgs) {
  if (p.co || p.subject === g) return true;
  if (p.subject) return eucGap(p.rect, r) >= ownGap(p.rect, toks, p.subject);
  if (p.allow.has(g)) return true;
  return freePlan(lay, p.rect, p.h, toks, p.allow, bdgs.concat([{ id: g, ink: r }]), p.isKey);
}
function placeOne(lay, occ, sp, text, pass, ring, isKey, allow, peers = []) {
  const cell = lay.G.byH[sp.h]; const g = badgeGeom(text, pass, isKey); const up = -g.outer[1], down = g.outer[3]; const ow = g.outer[2] - g.outer[0];
  const near = sp.subject && cell.toks.find((p) => p.t.id === sp.subject);
  if (sp.subject && !near) return null;   // its graha is not drawn in the bhāva (under the chart): the badge goes there, named
  // a badge with no graha of its own stands by what it is about: the grahas its clause names in the bhāva (the row of
  // the bhāva's tokens), else the bhāva's own number (its label: the sign number in the North chart, the bhāva number
  // in the South and East), so a lord's key in a bhāva its lord is not in reads as the bhāva's
  const lab = FAULT !== 'group' && !near && !cell.toks.some((p) => p.t.id !== 'As' && allow.has(p.t.id)) && cell.furn.length ? cell.furn[cell.furn.length - 1].box : null;
  const ax = near ? (near.ink[0] + near.ink[2]) / 2 : lab ? (lab[0] + lab[2]) / 2 : cell.anchor[0];
  const ay = near ? near.yc : lab ? (lab[1] + lab[3]) / 2 : cell.toks.length ? cell.toks.reduce((s2, p) => s2 + p.yc, 0) / cell.toks.length : cell.anchor[1];
  const mine = occ[sp.h] || []; const cands = []; let top = null; const cl = CLEAR + SLACK;
  for (const r of cellRows(cell, up, down, ring)) { let ivs = r.iv;
    for (const o of mine) if (o[1] - cl < r.yc + down && o[3] + cl > r.yc - up) ivs = cut(ivs, o[0] - cl, o[2] + cl);
    for (const [l, rr] of ivs) { if (rr - l < ow - 1e-6) continue; const x = Math.max(l, Math.min(rr - ow, ax - ow / 2));
      const q = { score: Math.abs(r.yc - ay) + Math.abs(x + ow / 2 - ax) * 0.6, x, yc: r.yc, i: cands.length }; cands.push(q); if (!top || q.score < top.score) top = q; } }
  // the best spot (lowest score, the first on a tie) where the badge reads as its graha's: the best of all first
  const rectAt = (q) => { const x0 = q.x - g.outer[0]; return [x0 + g.rect[0], q.yc + g.rect[1], x0 + g.rect[2], q.yc + g.rect[3]]; };
  // the badges already placed count as their grahas' marks (?fault=group: the placement reads tokens alone, as before
  // this rule: no badge counts as its graha's, a key need not stand nearer its bhāva's label, and a badge with no
  // graha of its own takes the row of the bhāva's tokens; the attribution audit must catch the badge chained to a graha
  // through that graha's badge, e.g. ref North 1440, Rāja Ma–Sa: key A under Saturn's “lords 7”)
  const toks = attrToks(lay); const bdgs = FAULT === 'group' ? [] : bdgMembers(peers);
  const mineTok = (q) => { const r = rectAt(q); if (nearestTok(r, toks) !== sp.subject) return false; if (FAULT === 'group') return true;
    return otherBdg(r, bdgs, sp.subject).d >= ownGap(r, toks, sp.subject) && peers.every((p) => keepsPeer(lay, p, r, sp.subject, toks, bdgs)); };
  // ?fault=attr: a badge with no graha of its own skips its nearness test (the attribution audit must catch it)
  const free = (q) => FAULT === 'attr' || freePlan(lay, rectAt(q), sp.h, toks, allow, bdgs, isKey);
  const ok = near ? mineTok : free;
  const best = !top || ok(top) ? top : cands.filter((q) => q !== top).sort((a, b) => a.score - b.score || a.i - b.i).find(ok);
  if (!best) return null;
  const x0 = best.x - g.outer[0]; const sh = (b) => [x0 + b[0], best.yc + b[1], x0 + b[2], best.yc + b[3]];
  return { runs: g.runs, lead: g.lead, xg: g.xg, shown: shownOf(text, pass, isKey), x0, yc: best.yc, box: [x0 + g.b.l, best.yc + g.b.t, x0 + g.b.r, best.yc + g.b.b], rect: sh(g.rect), outer: sh(g.outer), h: sp.h, subject: sp.subject, text, pass, isKey, allow };
}
/** Place a figure's marks in order. A mark in mode 'one' takes the first of its spots with room (words first, in
    every spot, then its key); 'all' needs every spot. Marks in `keyed` go straight to their key. */
/** The tokens a badge of clauses ns may stand by: their grahas and the Lagna. */
const allowOf = (it, ns) => new Set(['As', ...ns.flatMap((n) => { const q = condOf(it, n); return q ? q.refs.grahas || [] : []; })]);
function tryPlace(lay, it, marks, keyed, ring) {
  const occ = {}; const placed = [], missed = [], missH = {};
  const put = (b) => { (occ[b.h] = occ[b.h] || []).push(b.outer); placed.push(b); };
  marks.forEach((m, mi) => { if (m.skip) return; const key = markKey(it, m); const allow = allowOf(it, m.ns);
    const opts = m.wordsOnly ? [false] : keyed.has(mi) ? [true] : [false, true]; let done = false;
    for (const isKey of opts) {
      if (m.mode === 'all') { const got = []; const o2 = Object.fromEntries(Object.entries(occ).map(([h, v]) => [h, v.slice()]));
        for (const sp of m.spots) { const b = placeOne(lay, o2, sp, isKey ? key : wordsOf(sp), m.pass, ring, isKey, allow, placed.concat(got)); if (!b) { got.length = 0; missH[mi] = sp.h; break; } (o2[sp.h] = o2[sp.h] || []).push(b.outer); got.push(Object.assign(b, { sp })); }
        if (got.length === m.spots.length) { for (const b of got) put(Object.assign(b, { mi: m.src === undefined ? mi : m.src, isKey })); done = true; break; }
      } else for (const sp of m.spots) { const b = placeOne(lay, occ, sp, isKey ? key : wordsOf(sp), m.pass, ring, isKey, allow, placed); if (b) { put(Object.assign(b, { mi: m.src === undefined ? mi : m.src, isKey, sp })); done = true; break; } }
      if (done) break;
      if (!isKey) keyed.add(mi);   // its words found no room in any spot: this mark is a key from now on
    }
    if (!done) { missed.push(mi); if (m.mode !== 'all' || missH[mi] === undefined) missH[mi] = m.spots.length ? m.spots[0].h : null; }
  });
  return { placed, missed, missH };
}
/** Words where they fit: a mark that cannot be placed even as its key turns the longest word badge of its bhāva into
    a key, until it fits or nothing is left to shorten. */
function escalate(lay, it, marks, ring) {
  const keyed = new Set(); let r = null;
  for (let round = 0; round < 3 * marks.length + 2; round++) {
    r = tryPlace(lay, it, marks, keyed, ring); if (!r.missed.length) break; let grew = false;
    for (const mi of r.missed) { const hs = new Set(marks[mi].spots.map((sp) => sp.h)); let best = null;
      for (const p of r.placed) { const ci = marks.findIndex((m) => m.src === p.mi); if (!p.isKey && hs.has(p.h) && !keyed.has(ci) && !marks[ci].wordsOnly) { const w = p.outer[2] - p.outer[0]; if (!best || w > best.w) best = { ci, w }; } }
      if (best) { keyed.add(best.ci); grew = true; } }
    if (!grew) break; }
  return r;
}
/** Settle a figure: words where they fit, keys where they do not; a badge that finds no room even as its key (its
    bhāva is full) is listed under the chart, in words, beside its bhāva's number (`callout`), and the bhāva's other
    badges stay in place (they settle again without it, words first): never a badge on a line or on another mark. */
function settle(lay, it, marks) {
  const ring = new Set(TK ? it.participants : []); const cur = marks.map((m, i) => ({ ...m, src: i })); const co = []; let r = null;
  for (let guard = 0; guard <= marks.length + 1; guard++) {
    r = escalate(lay, it, cur, ring); const miss = r.missed.filter((mi) => !cur[mi].skip); if (!miss.length) break;
    for (const mi of miss) { const m = cur[mi]; const sp = m.spots.find((q) => q.h === r.missH[mi]) || m.spots[0];
      co.push({ mi: m.src, m: marks[m.src], sp, h: sp.h, pass: m.pass, isKey: false, subject: sp.subject, co: true });
      // an 'all' mark keeps its other spots in place, in words (one clause, one notation: never its key beside its words)
      const rest = m.mode === 'all' ? m.spots.filter((q) => q !== sp) : [];
      cur[mi] = rest.length ? { ...m, spots: rest, wordsOnly: true } : { ...m, spots: [], skip: true }; } }
  const out = { placed: r.placed, missed: r.missed.filter((mi) => !cur[mi].skip).map((mi) => cur[mi].src), callout: co };
  for (const p of out.placed) p.m = marks[p.mi];
  out.keys = out.placed.filter((p) => p.isKey).length; out.marks = marks; return out;
}
const marksOf = (it) => (FAULT === 'clause' && it.marks.length ? it.marks.slice(0, -1) : it.marks);
/** A clause on its own (Enter on its row): its own spots. */
const soloMarks = (it, n) => { const q = condOf(it, n); return q.solo.spots.length ? [{ ns: [n], pass: q.pass, mode: q.solo.mode, spots: q.solo.spots }] : []; };

/* ---------------------------------------------------------------------------------------------
   The layout at a width: chosen from the tokens alone, once, so the chart never moves when the yoga changes and the
   first paint settles only the yoga it shows. Every bhāva tries to keep its grahas' ring room at INSET, then at
   INSET_TIGHT, then packs them by ink; the first level at which every bhāva keeps INSET wins, else the one with the
   fewest bhāvas by ink, then the fewest tight ones (the larger level on a tie).
   --------------------------------------------------------------------------------------------- */
const LAYOUTS = {};
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
const toksOf = (cell) => TOKS.filter((t) => t.sign === cell.sign);
/** The chart's side: 324 at 1440 (the spec's reference), the card's width below it, and from a card of 346 px up it
    grows with the card (the Observatory's L sizes) as far as the card's height leaves room for the readout. */
function sideOf(W, H) { const cap = H > 0 ? Math.floor(H - 24.5 - 12 - RO_RESERVE) : 324; return Math.max(160, Math.min(W - 2 >= 346 ? Math.floor(W - 2) : Math.min(324, Math.floor(W - 2)), Math.max(324, cap))); }
function layoutFor(W, Hb) {
  const s = sideOf(W, Hb); const key = `${STYLE}|${W}|${s}`; if (LAYOUTS[key]) return LAYOUTS[key];
  const ox = Math.floor((W - s) / 2) + 0.5, oy = 24.5; let best = null; const fails = [];
  // the geometry is the level's own only in what packing writes on a cell (mode, toks, hidden): one chartGeom, each
  // level a shallow copy of its cells (polygons, furniture and what they avoid are never written after chartGeom)
  const G0 = chartGeom(STYLE, s, ox, oy);
  levelsFor(s).some((lv, li) => {
    const cells = G0.cells.map((q) => ({ ...q })); const G = { cells, lines: G0.lines, marks: G0.marks, byH: Object.fromEntries(cells.map((q) => [q.h, q])) }; const score = [0, 0, 0];
    for (const cell of G.cells) { const ts = toksOf(cell); let p = null;
      // (time unknown: no ring is drawn; its room is the spacing)
      for (const mode of ['ring', 'tight', 'ink', 'more']) { p = packTokens(cell, ts, lv, mode); if (p) { cell.mode = mode; break; } }
      if (!p) { fails.push(`${lv.ab} px: bhāva ${cell.h} (${ts.map((t) => t.id).join(' ')})`); return false; }
      cell.toks = p; cell.hidden = p.hidden || []; if (cell.mode === 'more') score[0] += cell.hidden.length; else if (TK && cell.mode === 'ink' && ts.some((t) => t.id !== 'As')) score[1]++; else if (cell.mode === 'tight') score[2]++; }
    const lay = { key, W, s, ox, oy, H: Math.ceil(oy + s + 2), G, lv, level: li, score, settled: new WeakMap(), reserve: new WeakMap(), placed: G.cells.flatMap((q) => q.toks),
      ink: TK ? G.cells.filter((q) => (q.mode === 'ink' || q.mode === 'more') && q.toks.some((p) => p.t.id !== 'As' && !p.t.chip)).map((q) => q.h) : [], tight: G.cells.filter((q) => q.mode === 'tight').map((q) => q.h),
      more: G.cells.filter((q) => q.mode === 'more').map((q) => q.h), hidden: G.cells.flatMap((q) => q.hidden.map((t) => ({ hid: true, t, h: q.h }))) };
    if (!best || cmp(score, best.score) < 0) best = lay;
    return !score[0] && !score[1] && !score[2]; });
  if (!best) throw new Error(`yoga figure: a bhāva's grahas do not fit even by their ink at s = ${s} (${STYLE}): ${fails.join('; ')}`);
  return (LAYOUTS[key] = best);
}
/** The mount's and the rule line's widths and the mount's height, read once per render (a yoga change reads them
    before it writes the columns, so the frame lays out once). */
const dimsOf = (el) => { const r = ruleEl(); return { w: el.clientWidth, h: el.clientHeight, rw: r ? r.clientWidth : undefined }; };
const layNow = (d) => layoutFor(Math.floor(d.w), Math.floor(d.h));

/* ---------------------------------------------------------------------------------------------
   The figure's state: rings, lit, veto, badges (the settled marks; Show how's first k steps of them, and the step a
   transition leaves or reaches; a clause alone)
   --------------------------------------------------------------------------------------------- */
const st = { key: BY_KEY[qs.get('yoga')] ? qs.get('yoga') : ORDER[0].key, iso: null, derive: null, tx: null, cancel: null, row: 0, alt: false, rv: null };
const item = () => (st.alt && ALT[st.key]) || BY_KEY[st.key];
/** Show how: the settled marks in table order (a lit-only clause is a step of its own); moot clauses, a token's own
    marker and a clause with nothing to draw are no step. */
function stepsOf(it) {
  const out = []; const ms = marksOf(it); const seen = new Set();
  for (const q of tableOrder(it)) { const mi = ms.findIndex((m) => m.ns.includes(q.n));
    if (mi >= 0) { if (!seen.has(mi)) { seen.add(mi); out.push({ mi, ns: ms[mi].ns }); } } else if (it.onLit.includes(q.n)) out.push({ mi: null, ns: [q.n] }); }
  return out;
}
const litOf = (it, ns) => { const lit = new Set(); for (const q of it.conditions) if (q.pass && (ns === null || ns.includes(q.n))) q.refs.houses.forEach((h) => lit.add(h)); return [...lit].sort((a, b) => a - b); };
/** The clauses that light a bhāva (a passing clause naming it): the REVEAL of a clause row reaches its lit bhāvas. */
const litBy = (it, h) => it.conditions.filter((q) => q.pass && q.refs.houses.includes(h)).map((q) => q.n);
function settledOf(lay, it) { if (!lay.settled.has(it)) lay.settled.set(it, settle(lay, it, marksOf(it))); return lay.settled.get(it); }
/** The marks visible at Show how step k (null: the settled figure): badge marks (mi; null: all) and lit bhāvas. */
function visibleAt(it, k) {
  if (k === null) return { mis: null, lit: litOf(it, null) };
  const sh = stepsOf(it).slice(0, k); return { mis: new Set(sh.map((x) => x.mi).filter((x) => x !== null)), lit: litOf(it, sh.flatMap((x) => x.ns)) };
}
const shows = (V, b) => V.mis === null || V.mis.has(b.mi);
const NONE = new Set();
function figureOf(lay, it) {
  if (!TK) return { rings: [], lit: [], veto: [], badges: [], missed: [], lvg: NONE, dvn: NONE, litIn: NONE, litOut: NONE };
  const veto = new Set(); if (st.cancel !== null) for (const q of it.cancellations[st.cancel].conditions) if (q.pass) q.refs.veto.forEach((h) => veto.add(h));
  const rings = FAULT === 'participants' && it.participants.length ? it.participants.slice(0, -1) : it.participants;
  const base = { rings, veto: [...veto].sort((a, b) => a - b), lvg: NONE, dvn: NONE, litIn: NONE, litOut: NONE };
  if (st.iso !== null) { const r = isoOf(lay, it, st.iso); return { ...base, lit: litOf(it, [st.iso]), badges: r.placed.concat(r.callout), missed: r.missed }; }
  const S0 = settledOf(lay, it); const all = S0.placed.concat(S0.callout);
  if (!st.tx) { const V = visibleAt(it, st.derive); return { ...base, lit: V.lit, badges: all.filter((b) => shows(V, b)), missed: S0.missed }; }
  // a transition: what both ends show; the marks only the start shows leave (lvg), the ones only the end shows arrive (dvn)
  const A = visibleAt(it, st.tx.from), B = visibleAt(it, st.tx.to); const badges = all.filter((b) => shows(A, b) || shows(B, b));
  return { ...base, lit: [...new Set([...A.lit, ...B.lit])].sort((a, b) => a - b), badges, missed: S0.missed,
    lvg: new Set(badges.filter((b) => shows(A, b) && !shows(B, b))), dvn: new Set(badges.filter((b) => !shows(A, b) && shows(B, b))),
    litOut: new Set(A.lit.filter((h) => !B.lit.includes(h))), litIn: new Set(B.lit.filter((h) => !A.lit.includes(h))) };
}

/* ---------------------------------------------------------------------------------------------
   Build the Scene
   --------------------------------------------------------------------------------------------- */
let LAST = null;   // the last drawn {S, fig, lay, ringed, drawnMk}
/** The participants of a bhāva packed by ink (no room for a ring there at this width) whose token is in the chart:
    ringed under the chart (a participant the chart lists under it is ringed there, on its own token). */
const inkRings = (lay, it, ring) => (TK ? (ring || it.participants).filter((g) => lay.ink.includes(bhOf(c.bodies[g].sign)) && !lay.hidden.some((x) => x.t.id === g)).map((g) => ({ ring: true, g, h: bhOf(c.bodies[g].sign) })) : []);
const tokOf = (g) => TOKS.find((t) => t.id === g);
/** Under the chart, one line per bhāva that needs it, headed by its number: the grahas a crowded bhāva could not hold
    (the chart shows “+n” there), the rings of its participants when it is packed by ink, then its badges that found no
    room in it, in words, in the clause table's order (wrapping at the drawing's width). Sets each item's geometry;
    returns the lines' labels and the height used. */
function calloutLayout(lay, items) {
  const out = { labels: [], H: 0 }; if (!items.length) return out; const hs = [...new Set(items.map((b) => b.h))].sort((a, b) => a - b);
  const geomOf = (b) => (b.hid ? unitOf(b.t, lay.lv) : b.ring ? unitOf(tokOf(b.g), lay.lv) : badgeGeom(coWordsOf(b.sp), b.pass, false));
  const rank = (b) => (b.hid ? 0 : b.ring ? 1 : 2);
  const x0 = lay.ox - 0.5, x1 = lay.ox + lay.s + 0.5; let y = lay.oy + lay.s + 8;
  for (const h of hs) { const row = items.filter((q) => q.h === h).sort((a, b) => rank(a) - rank(b)); const rh = Math.max(...row.map((b) => { const g = geomOf(b); return g.outer[3] - g.outer[1]; }));
    const lab = [[`Bhāva ${h}`, '500 10px Inter']]; const lb = boxOf(lab); const xs = x0 + (lb.r - lb.l) + 6; let yc = y + rh / 2; let x = xs; out.labels.push({ x: x0 - lb.l, yc, runs: lab });
    for (const b of row) { const g = geomOf(b); const ow = g.outer[2] - g.outer[0];
      if (x + ow > x1 + 1e-6 && x > xs) { yc += rh + CLEAR + 1; y += rh + CLEAR + 1; x = xs; }
      const bx = x - g.outer[0]; const sh = (q) => [bx + q[0], yc + q[1], bx + q[2], yc + q[3]];
      if (b.hid || b.ring) Object.assign(b, { u: g, x0: bx, yc, pill: sh(g.pill), ink: sh(g.ink), outer: sh(g.outer) });
      else Object.assign(b, { runs: g.runs, lead: g.lead, xg: g.xg, shown: shownOf(coWordsOf(b.sp), b.pass, false), x0: bx, yc, box: sh([g.b.l, g.b.t, g.b.r, g.b.b]), rect: sh(g.rect), outer: sh(g.outer), text: coWordsOf(b.sp) });
      x += ow + CLEAR + 1; }
    y += rh + CLEAR + 1; }
  out.H = y - (CLEAR + 1) + 2 - (lay.oy + lay.s); return out;
}
const hiddenItems = (lay) => lay.hidden.map((x) => ({ ...x }));
/** The height reserved under the chart for a yoga, in every mode (Show how, a clause alone, a cancellation, the other
    reading): the largest of its settled figure's callouts, its other reading's and each clause's alone, so the
    readout and its Show how button never move while the yoga stays (Show how and a cancellation draw a subset of the
    settled marks). */
function reserveOf(lay, key) {
  const it0 = BY_KEY[key]; if (lay.reserve.has(it0)) return lay.reserve.get(it0);
  const hOf = (it, r) => calloutLayout(lay, [...hiddenItems(lay), ...inkRings(lay, it), ...(TK ? r.callout.map((x) => ({ ...x })) : [])]).H;
  let v = 0;
  for (const it of [it0, ALT[key]].filter(Boolean)) { v = Math.max(v, hOf(it, TK ? settledOf(lay, it) : { callout: [] }));
    if (TK) for (const q of it.conditions) if (q.solo.spots.length) v = Math.max(v, hOf(it, isoOf(lay, it, q.n))); }
  lay.reserve.set(it0, v); return v;
}
/** A clause alone (Enter on its row), settled once per layout. */
function isoOf(lay, it, n) { const k = `${it.key}|${it === ALT[it.key] ? 'alt' : ''}|${n}`; lay.iso = lay.iso || new Map(); if (!lay.iso.has(k)) lay.iso.set(k, settle(lay, it, soloMarks(it, n))); return lay.iso.get(k); }
/** One graha token as the chart draws it, at (x0, yc): its abbreviation, raised markers, dignity arrow, the Lagna
    lord's rule; `cls` adds the state classes (dim, acc, co), `data` its data attributes. */
function drawUnit(S, u, x0, yc, cls, o) {
  const t = u.t; const lang = isDeva(u.ab[0][0]) ? 'sa-Deva' : undefined;
  if (u.chip) { S.rect('ink', x0 + u.chip[0], yc + u.chip[1], u.chip[2] - u.chip[0], u.chip[3] - u.chip[1], 'more', 5);
    S.text('text', x0, yc, u.ab, 'more-t', { vc: true, title: o.title }); return; }
  S.text('text', x0, yc, u.ab, `${t.cls}${cls} yrv`, { vc: true, lang, title: o.title, data: o.data });
  const dc = cls.includes(' dim') ? ' dim' : '';
  if (u.mk) S.text('text', x0 + u.mk.dx, yc + u.mk.dy, u.mk.runs, `yf-mk${dc} yrv`, { vc: true, data: { g: t.id } });
  const dg = ` data-g="${t.id}"`;   // a token's arrow and rule REVEAL with it
  if (u.arrow) { const cx = x0 + u.arrow.x + ARROW_W / 2; const top = yc + u.arrow.top, bot = top + u.arrow.h; const ac = `yf-arw${dc} yrv`; const tip = u.arrow.dir === 'up' ? top : bot; const sg = u.arrow.dir === 'up' ? 1 : -1;
    S.line('line', [cx, top], [cx, bot], ac, ` data-arw="${u.arrow.dir}"${dg}`); S.line('line', [cx - 2.3, tip + sg * 2.4], [cx, tip], ac, dg); S.line('line', [cx, tip], [cx + 2.3, tip + sg * 2.4], ac, dg); }
  if (u.ll) S.line('line', [x0 + u.ll.x0, yc + u.ll.y], [x0 + u.ll.x1, yc + u.ll.y], `yf-ll${dc} yrv`, ` data-ll="1"${dg}`);
}
const chipTitle = (t) => `bhāva ${bhOf(t.sign)}: ${t.hid.length} more graha${t.hid.length > 1 ? 's' : ''} (${listWords(t.hid.map((x) => GR[x.id].en))}) than it holds at this width, drawn under the chart beside “Bhāva ${bhOf(t.sign)}”`;
function build(d) {
  const W = Math.floor(d.w); const lay = layNow(d); const it = item(); const fig = figureOf(lay, it);
  const ring = new Set(fig.rings);
  const hid = hiddenItems(lay), rcs = inkRings(lay, it, fig.rings), cob = fig.badges.filter((b) => b.co);
  const co = calloutLayout(lay, [...hid, ...rcs, ...cob]); fig.H = Math.ceil(lay.H + Math.max(co.H, reserveOf(lay, st.key)));
  const S = new K.Scene(ID, W, fig.H); const { G, ox, oy, s, lv } = lay;
  // the verdict line (T-EQ against the clause column's chip)
  const v = verdictOf(it, st.alt);
  S.text('text', ox - 0.5, 10, [[v.word, '600 11px Inter', `k${v.state === 'undetermined' ? ' cau' : ''}`], [` · ${v.note}`, '400 11px Inter', 'q']], 'vd-t', { vc: true, data: { id: 'verdict', state: v.state, name: 'Figure' } });
  // the chart's fill, lit bhāvas, a cancellation's veto hatch, the lines, the Lagna's marks, the furniture
  S.fill('back', pathOf([[ox, oy], [ox + s, oy], [ox + s, oy + s], [ox, oy + s]]), 'yf-cell');
  for (const h of fig.lit) S.fill('fill', pathOf(G.byH[h].poly), `yf-lit ov yrv${fig.litIn.has(h) ? ' dvn' : ''}${fig.litOut.has(h) ? ' lvg' : ''}`, ` data-h="${h}" data-cn="${litBy(it, h).join(' ')}"`);
  for (const h of fig.veto) S.fill('fill', pathOf(G.byH[h].poly), 'yf-veto ov', ` data-h="${h}"`);
  S.count('litBhavas', fig.lit.length); S.count('vetoBhavas', fig.veto.length);
  for (const [a, b, cls] of G.lines) S.line('line', a, b, cls);
  for (const m of G.marks) { if (m.kind === 'line') S.line('line', m.a, m.b, 'yf-lm'); else S.fill('fill', `${pathOf(m.outer)}${pathOf(m.inner)}`, 'yf-le', ' fill-rule="evenodd"'); }
  for (const cell of G.cells) for (const f of cell.furn) { S.text('text', f.x, f.y, [[f.t, F_FUR]], STYLE === 'north' ? 'yf-num' : 'yf-sg', { vc: true, anchor: f.anchor, lang: isDeva(f.t) ? 'sa-Deva' : undefined });
    if (f.ring) S.circle('line', f.ring.cx, f.ring.cy, f.ring.r, 'yf-cring', ' data-moon="1"'); }
  // tokens: the participants ringed (the chart's selection pill; in a bhāva packed by ink, the accent colour and a ring
  // under the chart); the others dim while the yoga has participants
  const ringed = new Set(); const accented = new Set(); const drawnMk = {}; const sz = lv.ab === 12 ? '' : lv.ab === 11 ? ' sm' : ' xs'; let ntok = 0;
  for (const p of lay.placed) { if (p.t.chip) { drawUnit(S, p.u, p.x0, p.yc, '', { title: chipTitle(p.t) }); continue; }
    const on = ring.has(p.t.id); const ink = lay.ink.includes(bhOf(p.t.sign)); const dim = ring.size && !on && p.t.id !== 'As'; ntok++;
    if (on && !ink) { S.rect('ink', p.pill[0], p.pill[1], p.pill[2] - p.pill[0], p.pill[3] - p.pill[1], 'pill ov yrv', 4, ` data-g="${p.t.id}"`); ringed.add(p.t.id); }
    if (on && ink) accented.add(p.t.id);
    drawUnit(S, p.u, p.x0, p.yc, `${sz}${dim ? ' dim' : ''}${on && ink ? ' acc' : ''}`, { title: `${p.t.title}${on && ink ? ' · a participant: no room for its ring in this bhāva at this width, so it is in the accent colour and ringed under the chart' : ''}`, data: Object.assign({ mk: p.t.mk || '-', g: p.t.id }, on && !ink ? { id: p.t.id, ring: '1' } : {}) });
    drawnMk[p.t.id] = (drawnMk[p.t.id] || '') + (p.t.mk || ''); }
  // under the chart: the bhāva labels; a crowded bhāva's other grahas (whole tokens: markers, arrows; ringed when they
  // take part); the rings of an ink-packed bhāva's participants (a copy of the token); the badges that found no room
  for (const l of co.labels) S.text('text', l.x, l.yc, l.runs, 'yf-co', { vc: true });
  for (const r of hid) { const g = r.t.id; const on = ring.has(g); const dim = ring.size && !on; ntok++;
    if (on) { S.rect('ink', r.pill[0], r.pill[1], r.pill[2] - r.pill[0], r.pill[3] - r.pill[1], 'pill co ov yrv', 4, ` data-g="${g}"`); ringed.add(g); }
    drawUnit(S, r.u, r.x0, r.yc, `${sz}${dim ? ' dim' : ''} co`, { title: `${r.t.title} · drawn here: bhāva ${r.h} holds no more grahas at this width (it shows “+${lay.G.byH[r.h].hidden.length}”)`, data: Object.assign({ mk: r.t.mk || '-', g }, on ? { id: g, ring: '1' } : {}) });
    drawnMk[g] = (drawnMk[g] || '') + (r.t.mk || ''); }
  for (const r of rcs) { S.rect('ink', r.pill[0], r.pill[1], r.pill[2] - r.pill[0], r.pill[3] - r.pill[1], 'pill co ov yrv', 4, ` data-g="${r.g}"`); ringed.add(r.g);
    drawUnit(S, r.u, r.x0, r.yc, `${sz} co`, { title: `${GR[r.g].iast}: a participant in bhāva ${r.h}, ringed here (no room for its ring in the bhāva at this width)`, data: { mk: tokOf(r.g).mk || '-', id: r.g, ring: '1', g: r.g } }); }
  S.count('ringed', ringed.size); S.count('accented', accented.size); S.count('grahaTokens', ntok);
  // badges: one per mark, by the graha it is about, in the bhāva it names (a crowded bhāva's under the chart)
  for (const b of fig.badges) { const mv = fig.dvn.has(b) ? ' dvn' : fig.lvg.has(b) ? ' lvg' : '';
    const pf = b.pass ? 'pass' : 'fail'; const q = condOf(it, b.m.ns[0]); const cn = ` data-cn="${b.m.ns.join(' ')}"`;
    S.rect('ink', b.rect[0], b.rect[1], b.rect[2] - b.rect[0], b.rect[3] - b.rect[1], `bdg ${pf}${b.isKey ? ' key' : ''}${b.co ? ' co' : ''} ov yrv${mv}`, 3, `${cn}${b.subject && !b.co ? ` data-subj="${b.subject}"` : ''}`);
    const qs3 = b.m.ns.map((n) => condOf(it, n));
    S.text('text', b.x0 + b.lead, b.yc, b.runs, `bdg-t ${pf} ov yrv${mv}`, { vc: true, lang: isDeva(runsText(b.runs)) ? 'sa-Deva' : undefined, data: { id: `c${b.m.ns[0]}`, pass: b.pass ? '1' : '0', key: b.isKey ? '1' : '0', name: `Clause ${keyIast(q)}`, cn: b.m.ns.join(' ') },
      title: `${qs3.map(keyIast).join(', ')}: ${qs3.map((x) => x.label).join('; ')}${[...new Set(qs3.filter((x) => x.fact !== x.label).map((x) => ` · ${x.fact}`))].join('')} · ${b.pass ? 'passes' : 'fails'} · ${shownWords(b)}` });
    if (b.xg !== null) xMark(S, b.x0 + b.xg, b.yc, `bdg-x ${pf} ov yrv${mv}`, cn); }
  S.count('badges', fig.badges.length);
  // hit targets (I6): each token's box and each badge grown to 24 × 24; S.svg makes them one roving Tab stop
  for (const p of lay.placed) S.hit(p.ink, p.t.chip ? ` data-hit="graha" data-gid="more${p.t.sign}" role="button" tabindex="0" aria-label="${esc(chipTitle(p.t))}"` : ` data-hit="graha" data-gid="${p.t.id}" role="button" tabindex="0" aria-label="${esc(p.t.title)}"`);
  for (const r of hid) S.hit(r.ink, ` data-hit="graha" data-gid="${r.t.id}" role="button" tabindex="0" aria-label="${esc(`${r.t.title} · drawn under the chart`)}"`);
  for (const b of fig.badges) { const q = condOf(it, b.m.ns[0]);
    S.hit(b.rect, ` data-hit="badge" data-key="c${b.m.ns[0]}" data-cn="${b.m.ns.join(' ')}" role="button" tabindex="0" aria-label="${esc(`Clause ${b.m.ns.map((n) => keyIast(condOf(it, n))).join(', ')}: ${q.label}, ${b.pass ? 'passes' : 'fails'}; ${shownWords(b)} ${whereWords(b)}. Enter isolates it in the clause table.`)}"`); }
  return { S, fig, ringed, accented, lay, drawnMk };
}

/* ---------------------------------------------------------------------------------------------
   Checks (fail closed), rule line, the spoken list (= Copy as text)
   --------------------------------------------------------------------------------------------- */
function checks(B) {
  const it = item(); const out = [];
  const want = TK ? it.participants : []; const got = [...B.ringed]; const same = got.length === want.length && want.every((g) => B.ringed.has(g));
  out.push(K.rule.check('participants = engine', same, same ? `Ringed ${got.join(' ') || 'none'}: the engine's participants${TK ? '' : ' (none: every yoga is undetermined)'}${B.accented.size ? `; ${[...B.accented].join(' ')} in the accent colour in the chart and ringed under it` : ''}` : `Ringed ${got.join(' ') || 'none'}; the engine's participants are ${want.join(' ') || 'none'}`));
  let ok = true, detail;
  if (!TK) detail = 'The birth time is unknown: every yoga is undetermined (yogas §4), so no condition is drawn';
  else if (st.iso === null && st.derive === null) {
    // every mark by a badge (words or key); every lit-only clause by its lit bhāvas; a clause carried by its token by
    // the token's own markers (drawn at every size: the graha shows no C, and the engine says it is not combust)
    const drawn = new Set(B.fig.badges.flatMap((b) => b.m.ns)); const lost = it.marks.flatMap((m) => m.ns).filter((n) => !drawn.has(n));
    const litSet = new Set(B.fig.lit); for (const n of it.onLit) if (!condOf(it, n).refs.houses.every((h) => litSet.has(h))) lost.push(n);
    for (const t of it.onToken) { const mk = B.drawnMk[t.graha]; const comb = c.dignity.combustion[t.graha] && c.dignity.combustion[t.graha].combust; if (mk === undefined || mk.includes('C') || comb) lost.push(t.n); }
    ok = !lost.length && !B.fig.missed.length;
    const nk = B.fig.badges.filter((b) => b.isKey).length;
    detail = ok ? `Every condition drawn: ${B.fig.badges.length} badge${B.fig.badges.length === 1 ? '' : 's'}${nk ? ` (${nk} as the clause's key)` : ''}, ${it.onLit.length} as its lit bhāva, ${it.onToken.length} by its token's markers, ${it.moot.length} moot (another clause passes its group)` : `Not drawn: ${listWords([...new Set([...lost, ...B.fig.missed.flatMap((mi) => it.marks[mi].ns)])].map((n) => `clause ${keyIast(condOf(it, n))}`))}`;
  } else { ok = !B.fig.missed.length; detail = ok ? 'Every condition shown is drawn' : 'A condition shown found no room'; }
  out.push(K.rule.check('every clause drawn', ok, detail));
  if (!TK) out.push(orderCheck(), motionCheck());
  out.push(settingsCheck(it), disputesCheck(it), dataCheck(), K.rule.STD.oracle());
  return out;
}
/** The disputed settings a yoga's clauses read are the ones its rule line names (inputs = the union of the clauses'
    reads), and a clause reading a dignity grade (a relation: not the fixed debilitation sign) or a natural nature
    (Mercury's) says so. */
const READS_BY = [[/^dignity\(/, 'relations', (q) => q.id !== 'debilitated'], [/^(nature|beneficsConjunct|beneficsFullAspect)\(/, 'mercury', () => true]];
function settingsCheck(it) {
  const qs2 = [...it.conditions, ...it.cancellations.flatMap((rc) => rc.conditions)]; const bad = [];
  const all = new Set(qs2.flatMap((q) => q.reads)); const inp = new Set(it.inputs);
  if (all.size !== inp.size || [...all].some((x) => !inp.has(x))) bad.push(`named ${[...inp].join(', ') || 'none'}, read ${[...all].join(', ') || 'none'}`);
  for (const q of qs2) for (const [re, x, when] of READS_BY) if (q.factKey && re.test(q.factKey) && when(q) && !q.reads.includes(x)) bad.push(`clause ${keyIast(q)} (${q.factKey}) does not name ${YF.settingsInForce[x].id}`);
  const w = it.inputs.map((x) => `${YF.settingsInForce[x].id} = ${YF.settingsInForce[x].value}`);
  return K.rule.check('settings named', !bad.length, bad.length ? `Settings: ${bad.join('; ')}` : w.length ? `The disputed settings its clauses read, named on the rule line: ${w.join('; ')}` : 'Its clauses read no disputed setting');
}
/** The yogas §11 disputes an item carries are its family's rows (those limited to a rule variant: under that variant
    only), each with its words; the generator proves the rows against the spec (check_disputes). */
function disputesCheck(it) {
  const fam = famOf(it); const want = (DF[fam] || []).filter((d) => !d.only || d.only === it.ruleVariant).map((d) => d.q); const got = disputesOf(it).map((d) => d.q);
  const ok = want.join(' ') === got.join(' ') && got.every((q) => DW[q] && DW[q].inForce);
  return K.rule.check('disputes named', ok, ok ? (got.length ? `The yogas §11 disputes its rule embodies, named on the rule line, under the clause table and in the spoken list: ${got.join(', ')}` : 'No yogas §11 dispute decides its rule') : `yogas §11 disputes of ${fam}${it.ruleVariant ? ` (${it.ruleVariant})` : ''}: the rule has ${want.join(', ') || 'none'}, the yoga carries ${got.join(', ') || 'none'}`);
}
function dataCheck() {
  const n = YF.checks.length, k = YF.checks.filter((x) => x.ok).length;
  return K.rule.check(`Yoga data ${k}/${n}`, YF.ok && k === n, `tools/gen_09-yoga-figures.py (the oracle's YogasResult = the engine's, the other variants too; the words hold; the lords; the time-unknown rows; the rules restated = the oracle's constants): ${YF.checks.filter((x) => !x.ok).map((x) => x.name).join('; ') || 'all pass'}`);
}
/** The rule line at ladder step k (the kit's own ladder runs inside each step): 0 [rule v] [catalog c]; 1 rule and
    catalog as one tag; 2 the variant alone (the catalog in its title); 3 no variant tag (in the rule's title); 4 the
    flag tags in one word, the settings in force in their short form; 5 a comparison reference and a qualifier in
    parentheses into the title; 6 the "Rule ·" key into the title; 7 the settings in force as one tag (their short
    words, each setting in its title); 8 that tag and [disputed] as one ("disputed · pañcadhā · Me: majority"); 9 the
    settings counted in that tag ("disputed · 2 settings"), named in its title; 10 the source's reference into the
    title, the work alone on the line (a rule with both tags and a long reference in a rule line under 322 px, i.e. a
    window under about 1422 px, 1280 and 1366 among them: Nīcabhaṅga, Phaladīpikā 7.26, 7.28–29, [disputed]
    [unverified] and "6 checks ✓" need about 322 px; the clause table's source line beside it gives the verses). The
    [unverified] and [disputed] tags and the settings in force are never dropped; every value stays in a title; the
    citation shown is never clipped (the ladder stops at the first rung that fits, measured fractionally). */
const RUNGS = 10;
function ruleOf(cks, k = 0) {
  const it = item(); const vw = VW[it.ruleVariant]; const set = YF.ruleVariants[it.id] !== undefined || DISP[it.key];
  const vTitle = `ruleVariant ${it.ruleVariant}${vw ? ` (${vw})` : ''}${set ? `, the ${st.alt ? 'other' : 'chosen'} variant of the setting ${DISP[it.key].setting}` : ''}`;
  const tags = [];
  if (k === 0) tags.push({ t: `rule ${it.ruleVariant}`, title: vTitle, kind: set ? 'var' : undefined }, { t: `catalog ${YF.catalog}`, title: `catalog ${YF.catalog}` });
  else if (k === 1) tags.push({ t: `${it.ruleVariant} · ${YF.catalog}`, title: `${vTitle}; catalog ${YF.catalog}`, kind: set ? 'var' : undefined });
  else if (k === 2) tags.push({ t: it.ruleVariant, title: `${vTitle}; catalog ${YF.catalog}`, kind: set ? 'var' : undefined });
  // the disputed rule: its yogas §11 decisions (each row's id, the reading in force and the other reading in its
  // title, one line each) and its setting; then the disputed settings its clauses read in force on this chart (styled
  // as disputed, each setting's id and value in its title)
  const ds = disputesOf(it);
  const dl = [...(DISP[it.key] ? [`A disputed rule (yogas §6): ${DISP[it.key].setting}. The clause table gives the other school's reading.`] : []),
    ...ds.map((d) => `${d.q}: ${DW[d.q].inForce}. Other reading: ${DW[d.q].other ? `${DW[d.q].other}, not applied` : 'none dropped'}.`)];
  const dt = dl.length ? { t: 'disputed', title: `Disputed (yogas §11; the clause table says each):\n${dl.join('\n')}` } : null;
  const sw = it.inputs.map((x) => YF.settingsInForce[x]);
  if (k < 7 || !sw.length) { if (dt) tags.push({ ...dt, kind: 'conv' }); for (const w of sw) tags.push({ t: k >= 4 ? w.short : w.tag, title: w.title, kind: 'conv' }); }
  else { const sv = k >= 9 && sw.length > 1 ? `${sw.length} settings` : sw.map((w) => w.short).join(' · '); const st2 = sw.map((w) => w.title).join('\n');
    if (dt && k >= 8) tags.push({ t: `disputed · ${sv}`, title: `${dt.title}\n${st2}`, kind: 'conv' });
    else { if (dt) tags.push({ ...dt, kind: 'conv' }); tags.push({ t: sv, title: st2, kind: 'conv' }); } }
  for (const fw of it.flagWords) tags.push({ t: k >= 4 ? 'unverified' : fw[0], title: `${fw[1]} (${it.flags[it.flagWords.indexOf(fw)]})`, kind: 'unv' });
  const src = `${srcWords(it.source, false)} · ${it.spec}${k >= 3 ? ` · rule ${it.ruleVariant} · catalog ${YF.catalog}` : ''}`;
  return { what: esc(srcWords(it.source, false, k >= 10 ? 2 : k >= 5 ? 1 : 0)), source: src, tags, checks: cks };
}
/** Whether the rule line fits: no spill (the kit's own measure), and the citation box holds its text (fractional, as
    the kit's clipped audit measures it). */
function ruleFits(el) {
  if (el.scrollWidth > el.clientWidth + 1) return false; const w = el.querySelector('.rl-what'); if (!w) return true; const f = K.audit.textFit(w); return !f || f.over <= 0.05;
}
const ruleEl = () => document.querySelector(`[data-rule="${ID}"]`);
/** The line that fit, per width and line (its rung 0 markup: the yoga, the reading, the checks): drawn again as it
    was, unmeasured. A new line searches from the rung the last line at that width took: down while a lower rung fits,
    else up to the first that fits (a later rung only drops or shortens, so the first that fits is the same). */
const RULE_FIT = new Map(); const LAST_RUNG = {};
function paintRule(cks, rw) {
  const el = ruleEl(); if (!el) return; const w = rw === undefined ? el.clientWidth : rw; const hk = `${w}|${K.rule.line(ruleOf(cks, 0))}`;
  const hit = RULE_FIT.get(hk);
  if (hit) el.innerHTML = hit;
  else {
    const at = (k) => { el.innerHTML = K.rule.line(ruleOf(cks, k));
      if (k >= 6) { const wh = el.querySelector('.rl-what'); const kk = wh && wh.querySelector('.rl-k'); if (kk) { const d = kk.nextElementSibling; kk.remove(); if (d && d.classList.contains('rl-dot')) d.remove(); } }
      K.rule.fit(el); return ruleFits(el); };
    const g = Math.min(LAST_RUNG[w] || 0, RUNGS); let got = -1, html = '', shown = -1;
    if (at(g)) { got = shown = g; html = el.innerHTML; for (let k = g - 1; k >= 0; k--) { shown = k; if (!at(k)) break; got = k; html = el.innerHTML; } }
    else for (let k = g + 1; k <= RUNGS; k++) { shown = k; if (at(k)) { got = k; html = el.innerHTML; break; } }
    if (got < 0) window.__errors.push(`instrument ${ID}: the rule line of ${fullName(item())} does not fit at ${w} px, even at its last rung`);
    else { if (shown !== got) el.innerHTML = html; LAST_RUNG[w] = got; RULE_FIT.set(hk, html); }
  }
  // the settings in force are named on the line as drawn (a tag styled as disputed, titled with the setting's id)
  const tags = [...el.querySelectorAll('.tag.conv')];
  for (const x of item().inputs) { const id = YF.settingsInForce[x].id; if (!tags.some((t) => t.title.split('\n').some((l) => l.startsWith(`${id} = `)))) window.__errors.push(`instrument ${ID}: the rule line of ${fullName(item())} does not name the setting ${id}`); }
  // and every yogas §11 dispute its rule embodies (a tag styled as disputed, titled with the row's id)
  for (const d of disputesOf(item())) if (!tags.some((t) => t.textContent.startsWith('disputed') && t.title.split('\n').some((l) => l.startsWith(`${d.q}: `)))) window.__errors.push(`instrument ${ID}: the rule line of ${fullName(item())} does not name the dispute yogas §11 ${d.q}`);
}
/** The clause table's foot says every yogas §11 dispute of the yoga shown (a guard against a foot that drops one). */
function footCheck() {
  const it = item(); const f = document.querySelector('.yc .yc-foot'); const t = f ? f.textContent : '';
  for (const d of disputesOf(it)) { const row = document.querySelector(`.yct tr.dq[data-q="${d.q}"]`);
    if (!/§11/.test(t) || !new RegExp(`\\b${d.q}\\b`).test(t) || (!DW[d.q].setting && !(row && row.textContent.includes(DW[d.q].inForce)))) window.__errors.push(`instrument ${ID}: the clause table of ${fullName(it)} does not name the dispute yogas §11 ${d.q}`); }
}
function bhavaWords(B) {
  const by = {}; for (const t of TOKS) (by[bhOf(t.sign)] = by[bhOf(t.sign)] || []).push(t.id === 'As' ? 'Lagna' : GR[t.id].en);
  const how = (h) => { const w = !TK && ORDER_WORD[ORDER_BY[CUSP[h - 1]]]; return w ? `; ${w}` : ''; };
  const under = B ? B.lay.G.cells.filter((q) => q.hidden.length).map((q) => ` Bhāva ${q.h} shows “+${q.hidden.length}” at this width: ${listWords(q.hidden.map((t) => GR[t.id].en))} ${q.hidden.length > 1 ? 'are' : 'is'} drawn under the chart.`).join('') : '';
  return `Bhāvas${TK ? '' : ' from the Moon'}: ${Array.from({ length: 12 }, (_, i) => `${i + 1} ${SIGNS[CUSP[i]].iast}${by[i + 1] ? ` (${by[i + 1].join(', ')}${how(i + 1)})` : ''}`).join('; ')}.${under}`;
}
const gname = (g) => (g ? (g === 'As' ? 'the Lagna' : GR[g].en) : null);
/** One clause's drawing in words: each of its badges as drawn (its words, or its key and what the key stands for),
    with the bhāva and the graha it sits by. */
function badgeWords(bs) { return bs.map((b) => `${shownWords(b)} ${whereWords(b)}`).join(' and '); }
/** Why no figure is drawn (B null): the card is collapsed, or the row shows its Traditional side. */
function notShown() {
  const cd = document.querySelector(`.icard[data-inst="${ID}"]`);
  return cd && cd.classList.contains('ic-collapsed') ? 'Collapsed: the figure is not drawn. The facts follow; the clause table is the full text.' : 'Not shown: the Traditional view is selected, so the figure is not drawn. The facts follow; the clause table is the full text.';
}
/** The spoken list (= Copy as text). With a drawing (B), each mark as drawn; without one (B null: collapsed, or the
    Traditional side), the facts only: no line says ringed, drawn, lit or carried. */
function spoken(B) {
  const it = item(); const v = verdictOf(it, st.alt); const lines = [];
  if (NO_FIGURE) return [`Figure: ${fullName(it)}: undetermined. The birth time is unknown and the Moon changes sign during the day, so no bhāva can be counted and no figure is drawn.`, ...tableOrder(it).map((q) => `Clause ${keyIast(q)}: ${q.label}: undetermined.`), ...disputeLines(it)];
  lines.push(`Figure: ${fullName(it)}: ${v.word.toLowerCase()}, ${v.note}. ${srcWords(it.source, true)}; ${it.spec}. Chart style ${STYLE}.`);
  if (!B) lines.push(notShown());
  if (it.inputs.length) lines.push(`Settings in force (disputed): ${it.inputs.map((x) => YF.settingsInForce[x].title).join(' ')}`);
  if (!TK) {
    lines.push(`The birth time is unknown: every yoga is undetermined (yogas §4). Its rule is listed, not evaluated: no Lagna, no bhāva from the Lagna and no value of the working moment${B ? ' is drawn' : ''}.`);
    if (it.familyRow) lines.push(`One rule row for ${it.instanceWord.text}.`);
    if (it.note) lines.push(it.note);
    for (const q of tableOrder(it)) lines.push(`Clause ${keyIast(q)}: ${q.label}: undetermined.`);
    lines.push(...disputeLines(it));
    lines.push(bhavaWords(B)); return lines;
  }
  if (st.alt) { const d = DISP[st.key]; lines.push(`Other reading (${d.setting} = ${d.variant}, ${srcWords(d.source, true)}; yogas §11 ${d.q}), not this chart's setting.`); }
  const P = it.participants;
  if (!P.length) lines.push(`No participant${B ? ' is ringed' : ''}: the yoga is ${it.present ? 'present without one' : 'absent'}.`);
  for (const g of P) { const sg = c.bodies[g].sign; const h = bhOf(sg); const ink = B && B.lay.ink.includes(h); const under = B && B.lay.hidden.some((x) => x.t.id === g);
    const how = !B ? '' : under ? `, drawn and ringed under the chart beside “Bhāva ${h}” (its bhāva holds no more grahas at this width and shows “+${B.lay.G.byH[h].hidden.length}”)`
      : ink ? `, ringed under the chart beside “Bhāva ${h}” (its bhāva has no room for a ring at this width; its token there is in the accent colour)` : ', ringed';
    lines.push(`Participant ${GR[g].en} (${GR[g].iast})${how}: ${SIGNS[sg].iast}, bhāva ${h}.`); }
  const badges = B ? B.fig.badges : [];
  for (const q of tableOrder(it)) { const bs = badges.filter((x) => x.m.ns.includes(q.n)); const moot = it.moot.find((m) => m.n === q.n); const tok = it.onToken.find((t) => t.n === q.n);
    const where = !B ? '' : bs.length ? ` Drawn: ${badgeWords(bs)}.` : it.onLit.includes(q.n) && (st.derive === null || B.fig.lit.some((h) => q.refs.houses.includes(h))) ? ` Drawn as its lit bhāva${q.refs.houses.length > 1 ? 's' : ''} ${q.refs.houses.join(', ')}.`
      : tok ? ` Carried by its token: ${GR[tok.graha].en} shows no C (not combust).` : moot ? ` Not drawn: clause ${keyIast(condOf(it, moot.by))} passes the group.` : it.none.includes(q.n) ? ' Not drawn: nothing to count.' : '';
    lines.push(`Clause ${keyIast(q)}: ${q.label}. ${q.fact}: ${q.pass ? 'passes' : 'fails'}.${where}`); }
  if (B) { const lit = B.fig.lit; if (lit.length) lines.push(`Lit: bhāva${lit.length > 1 ? 's' : ''} ${lit.join(', ')}, named by passing conditions.`); }
  else { const lit = litOf(it, null); if (lit.length) lines.push(`Named by passing conditions: bhāva${lit.length > 1 ? 's' : ''} ${lit.join(', ')}.`); }
  it.cancellations.forEach((rc, i) => lines.push(`Cancellation ${i + 1}: ${rc.conditions.map((q) => q.label).join('; ')}: ${rc.applies ? 'applies' : 'does not apply'} (${rc.conditions.map((q) => `${q.fact}: ${q.pass ? 'passes' : 'fails'}`).join('; ')}).`));
  for (const fw of it.flagWords) lines.push(`Unverified: ${fw[1]}.`);
  lines.push(...disputeLines(it));
  lines.push(bhavaWords(B));
  return lines;
}
/** The yogas §11 disputes in words, as the clause table's foot says them (the setting's own: its other reading, or
    the line that says the other reading is shown, which the spoken list gives above). */
function disputeLines(it) {
  const disp = DISP[st.key];
  return disputesOf(it).filter((d) => !(disp && st.alt && DW[d.q].setting === disp.setting)).map((d) => (disp && DW[d.q].setting === disp.setting ? disputedWords(disp) : disputeSaid(d)));
}
/** The spoken list, set; without a drawing it may claim no mark (a guard against a stale or invented drawing); it
    names every yogas §11 dispute of the yoga shown. */
function say(B) {
  const lines = spoken(B);
  for (const d of disputesOf(item())) if (!lines.some((l) => qRe(d.q).test(l))) window.__errors.push(`instrument ${ID}: the spoken list of ${fullName(item())} does not name the dispute yogas §11 ${d.q}`);
  if (!B) { const bad = lines.filter((l) => /\b(?:ringed|Drawn|Carried by|in the accent colour)\b|\bLit:/.test(l)); if (bad.length) window.__errors.push(`instrument ${ID}: with no figure drawn the spoken list claims a mark: “${bad[0].slice(0, 80)}”`); }
  K.a11y.set(ID, lines);
}
/** The disputed rule in plain words: the other school's reading and the verdict under it. */
function disputedWords(d) {
  const ap = (d.cancellations || []).filter((x) => x.applies).map((x) => x.n);
  const v = !TK ? 'undetermined (the birth time is unknown)' : d.verdict === 'cancelled' ? `cancelled (cancellation${ap.length > 1 ? 's' : ''} ${listWords(ap.map(String))} appl${ap.length > 1 ? 'y' : 'ies'})` : d.verdict;
  return `Disputed rule: ${srcWords(d.source, false)} reads it as ${d.reading} (yogas §11 ${d.q}, the setting ${d.setting}); under that reading the yoga is ${v}.`;
}

/* ---------------------------------------------------------------------------------------------
   Render (cold, audited) and the readout under the drawing; overlay motion
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const KEY_SWATCH = {
  pill: '<svg width="18" height="12" aria-hidden="true"><rect class="k-pill" x="0.5" y="0.5" width="17" height="11" rx="4"/></svg>',
  lit: '<svg width="16" height="12" aria-hidden="true"><rect class="k-lit" x="0.5" y="0.5" width="15" height="11"/></svg>',
  pass: '<svg width="18" height="12" aria-hidden="true"><rect class="k-pass" x="0.5" y="0.5" width="17" height="11" rx="3"/></svg>',
  fail: '<svg width="18" height="12" aria-hidden="true"><rect class="k-fail" x="0.5" y="0.5" width="17" height="11" rx="3"/></svg>',
  veto: '<svg width="16" height="12" aria-hidden="true"><defs><pattern id="yf-key-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="k-hl" x1="0" y1="0" x2="0" y2="4"/></pattern></defs><rect class="k-veto" x="0.5" y="0.5" width="15" height="11"/></svg>',
};
/* the readout under the drawing, in parts (a caption: ?bare=1 hides it); a re-render replaces the parts' contents and
   never the Show how button (Enter on it keeps focus) */
function roName() { const it = item(); const pr = pairOf(it);
  return `<span class="n" lang="${LANG}">${esc(nameOf(it))}${pr ? ` ${esc(pr)}` : ''}</span>${L.hi ? '' : `<span class="deva" lang="sa-Deva">${esc(it.deva)}</span>`}${it.family ? `<span>${esc(it.family)}</span>` : ''}`; }
function roSay() { const it = item();
  if (!TK) return `<span class="cau">Birth time unknown.</span> Every yoga is undetermined: the figure shows the grahas by sign, with bhāvas counted from the Moon’s sign (${esc(SIGNS[CUSP[0]].iast)}), and draws no condition. The rule is in the clause table.`;
  return `Groups: <b>${esc(it.groups.map((g) => `${KEYL[g.letter.charCodeAt(0) - 65]} ${g.pass ? 'passes' : 'fails'}`).join(' · '))}</b>.${it.minor ? ' A minor yoga: not counted.' : ''}${cancelled(it) ? ' A cancellation applies: not counted.' : ''}${st.alt ? ' <b>Other reading</b>, not this chart’s setting.' : ''}`; }
const deriveTo = () => (st.tx ? st.tx.to : st.derive);
function roStatus() { const it = item();
  if (st.iso !== null) return `Clause <b>${esc(keyOf(condOf(it, st.iso)))}</b> alone · Esc clears`;
  const k = deriveTo(); if (st.derive !== null || (st.tx && k !== null)) return `Step <b>${k}</b> of ${stepsOf(it).length} · D next · ⇧D back · Esc`;
  if (st.cancel !== null) return `Cancellation ${st.cancel + 1} ${it.cancellations[st.cancel].applies ? '<b>applies</b>' : 'does not apply'} · Esc`;
  return ''; }
function roKey(B) { const it = item(); const nk = B && B.fig.badges.some((b) => b.isKey);
  return `<span>${KEY_SWATCH.pill}participant</span><span>${KEY_SWATCH.pass}passes</span><span>${KEY_SWATCH.fail}× fails</span><span>${KEY_SWATCH.lit}named by a passing condition</span>${it.cancellations.length ? `<span>${KEY_SWATCH.veto}cancellation</span>` : ''}${nk ? `<span>${KEY_SWATCH.pass}${esc(KEYL[0])}1 a clause’s key</span>` : ''}`; }
/** The readout under the drawing: the name, Show how, the groups and the key, one after the other (the key follows
    the words, so no band of empty card stands between them at any width; the card's spare height, if any, is below
    the key). */
const roBox = (B, d) => `top:${B.fig.H + 10}px;min-height:${Math.max(0, Math.floor(d.h) - B.fig.H - 10)}px`;
function readout(B, d) {
  const steps = TK ? stepsOf(item()).length : 0;
  const act = TK ? `<div class="yf-act"><button class="btn outline" type="button" data-yf="derive" aria-keyshortcuts="D Shift+D" title="Show how: the conditions one by one, in the clause table's order (D; ⇧D back)"${steps ? '' : ' disabled'}>Show how<kbd>D</kbd></button><span class="st" aria-live="polite">${roStatus()}</span></div>` : '';
  const key = TK ? `<div class="yf-key" data-role="legend">${roKey(B)}</div>` : '';
  // the Show how row right under the name: what follows it may change with the mode (the other reading), it never moves
  return `<div class="yf-ro" data-role="caption" style="${roBox(B, d)}"><div class="yf-nm">${roName()}</div>${act}<div class="yf-say">${roSay()}</div>${key}</div>`;
}
/** The Moon's sign undetermined with the time unknown: no bhāva can be counted, so there is no figure (the state's
    message, never a broken drawing). */
const NO_FIGURE = !TK && UD.Mo && UD.Mo.sign;
function render(o = {}) {
  const el = body(); if (!el || !K.card.open(ID)) { LAST = null; say(null); return; }   // collapsed: the facts still copy
  if (NO_FIGURE) { el.innerHTML = `<div class="empty" role="status"><span><b>Undetermined.</b> The birth time is unknown and the Moon changes sign during the day (${esc(UD.Mo.signs.map((x) => SIGNS[x].iast).join(' or '))}), so no bhāva can be counted. The clause table lists each yoga's rule.</span></div>`;
    say(null); LAST = null; return; }
  const d = o.dims || dimsOf(el); const B = o.B || build(d); const cks = checks(B);
  say(B);
  if (K.rule.withhold(ID, el, cks, 'beside it')) { LAST = null; paintRule(cks, d.rw); return; }
  const it = item(); const svgHtml = B.S.svg({ label: `Yoga figure: ${fullName(it)}, ${verdictOf(it, st.alt).word.toLowerCase()}, on the D1 chart (${STYLE})` });
  const sv = el.querySelector(':scope > svg.inst'), ro = el.querySelector(':scope > .yf-ro');
  if (sv && ro && !!ro.querySelector('[data-yf="derive"]') === TK) {
    const a = document.activeElement; const fk = sv.contains(a) && a.dataset ? (a.dataset.gid ? `[data-gid="${a.dataset.gid}"]` : a.dataset.key ? `[data-hit="badge"][data-key="${a.dataset.key}"]` : null) : null;
    const t = document.createElement('template'); t.innerHTML = svgHtml; const nv = t.content.firstElementChild; sv.replaceWith(nv);
    if (fk) { const h = nv.querySelector(fk); if (h) { nv.querySelectorAll('[data-hit][tabindex="0"]').forEach((x) => x.setAttribute('tabindex', '-1')); h.setAttribute('tabindex', '0'); h.focus({ preventScroll: true }); } }
    ro.style.cssText = roBox(B, d); ro.querySelector('.yf-nm').innerHTML = roName(); ro.querySelector('.yf-say').innerHTML = roSay();
    if (TK) { ro.querySelector('.yf-act .st').innerHTML = roStatus(); ro.querySelector('.yf-key').innerHTML = roKey(B); const bt = ro.querySelector('[data-yf="derive"]'); bt.disabled = !stepsOf(it).length; }
  } else el.innerHTML = svgHtml + readout(B, d);
  // the rule line last: its first measure lays the frame out once (every write above is done)
  LAST = B; applyRv(); paintRule(cks, d.rw); if (o.force) el.firstElementChild.getBoundingClientRect();
  if (o.audit === 'idle') idleAudit(); else if (o.audit !== false) audit();
}
/** The figure's own clearances, read back from the drawing: every badge and ring inside its cell's lines (a ring
    INSET_TIGHT in a tight bhāva); every badge CLEAR from every other badge and ring, CLEAR_TXT from every text box
    (outer stroke bounds). */
function clearAudit(svg) {
  const out = []; if (!LAST || !TK) return out; const { lay } = LAST; const G = lay.G;
  const bb = (e) => { const b = e.getBBox(); const w = parseFloat(getComputedStyle(e).strokeWidth) / 2 || 0; return [b.x - w, b.y - w, b.x + b.width + w, b.y + b.height + w]; };
  const tb = (e) => { const b = e.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
  const cellOf = (b) => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return G.cells.find((q) => clearIn(q.poly, [cx, cy, cx, cy]) > 0); };
  const bd = [...svg.querySelectorAll('rect.bdg')].map((e) => ({ e, b: bb(e), co: e.classList.contains('co') })); const pills = [...svg.querySelectorAll('rect.pill')].map((e) => ({ e, b: bb(e), co: e.classList.contains('co') }));
  for (const x of [...bd, ...pills].filter((q) => !q.co)) { const cell = cellOf(x.b); const want = x.e.classList.contains('pill') && cell && cell.mode === 'tight' ? INSET_TIGHT : INSET;
    const m = cell ? clearIn(cell.poly, x.b) : -1; if (m < want - 0.05) out.push(`${x.e.getAttribute('class')} is ${m.toFixed(2)} px from its cell's lines (want ≥ ${want})`); }
  const bdT = new Set([...svg.querySelectorAll('text.bdg-t')]); const texts = [...svg.querySelectorAll('text')].filter((t) => !bdT.has(t) && !t.classList.contains('vd-t')).map(tb);
  for (let i = 0; i < bd.length; i++) { for (let j = i + 1; j < bd.length; j++) { const g = boxGap(bd[i].b, bd[j].b); if (g < CLEAR - 0.05) out.push(`two badges ${g.toFixed(2)} px apart (want ≥ ${CLEAR})`); }
    for (const o of pills) { const g = boxGap(bd[i].b, o.b); if (g < CLEAR - 0.05) { out.push(`a badge ${g.toFixed(2)} px from a ring (want ≥ ${CLEAR})`); break; } }
    for (const o of texts) { const g = boxGap(bd[i].b, o); if (g < CLEAR_TXT - 0.05) { out.push(`a badge ${g.toFixed(2)} px from a text (want ≥ ${CLEAR_TXT})`); break; } } }
  for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) { const g = boxGap(pills[i].b, pills[j].b); if (g < TGAP - 0.05) out.push(`two rings ${g.toFixed(2)} px apart (want ≥ ${TGAP})`); }
  // whose a badge reads as: a badge by a graha has that graha's ink nearest it (no other token's ink, nor a “+n” chip,
  // nearer by more than ATTR_TIE), read from the drawn tokens (text, markers, arrow, rule) in the chart square
  const inChart = (b) => (b[1] + b[3]) / 2 < lay.oy + lay.s; const ink = {};
  for (const e of svg.querySelectorAll('[data-g]:not(.pill):not(.co), rect.more')) { if (e.closest('[data-hit]')) continue; const b = tb(e); if (!inChart(b)) continue;
    const id = e.classList.contains('more') ? `+${Math.round(b[0])},${Math.round(b[1])}` : e.dataset.g; const u = ink[id]; ink[id] = u ? [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[2], b[2]), Math.max(u[3], b[3])] : b; }
  const toks = Object.entries(ink).map(([id, b]) => ({ id, ink: b }));
  // the badges drawn as a graha's (data-subj, in the chart) are its marks with its token (bdgMembers)
  const bdgs = [...svg.querySelectorAll('rect.bdg[data-subj]:not(.co)')].map((e) => ({ id: e.dataset.subj, ink: tb(e) })).filter((m) => inChart(m.ink));
  for (const e of svg.querySelectorAll('rect.bdg[data-subj]')) { const b = tb(e); const g = e.dataset.subj; const own = toks.find((t) => t.id === g);
    const dOwn = own ? eucGap(b, own.ink) : Infinity; const o = toks.filter((t) => t.id !== g).map((t) => ({ id: t.id, d: eucGap(b, t.ink) })).sort((x, y) => x.d - y.d)[0];
    if (!own || (o && o.d < dOwn - ATTR_TIE - 0.05)) out.push(`the badge of clause ${e.dataset.cn} by ${g} is nearer ${o ? o.id : '?'} (${o ? o.d.toFixed(1) : '?'} px) than ${g} (${dOwn.toFixed(1)} px)`);
    // and no badge drawn as another graha nearer it than its own token (it would read as one of that graha's)
    const ob = otherBdg(b, bdgs, g);
    if (own && ob.d < dOwn - ATTR_TIE - 0.05) out.push(`the badge of clause ${e.dataset.cn} by ${g} is nearer a badge of ${ob.id} (${ob.d.toFixed(1)} px) than ${g} (${dOwn.toFixed(1)} px)`); }
  // a badge with no graha of its own (in the chart): no graha its clauses do not name (its token, or a badge drawn as
  // that graha's) within ATTR px of it (a key ATTR_KEY), unless a graha they name (or the Lagna) is nearer
  // (a key: and nearer its bhāva's own label, read from the drawn labels in its cell, or a graha its clause names)
  const labs = [...svg.querySelectorAll('text.yf-num, text.yf-sg')].map(tb);
  for (const e of svg.querySelectorAll('rect.bdg:not([data-subj]):not(.co)')) { const b = tb(e); if (!inChart(b)) continue;
    const gp = attrGaps(b, toks, allowOf(item(), String(e.dataset.cn).split(' ').map(Number)), bdgs);
    const isKey = e.classList.contains('key'); const want = isKey ? ATTR_KEY : ATTR; const who = gp.xb ? `a badge drawn as ${gp.xid}'s` : gp.xid;
    if (!freeOk({ ...gp, dX: gp.dX + 0.05 }, want)) out.push(`the ${isKey ? 'key' : 'badge'} of clause ${e.dataset.cn} (no graha of its own) is ${gp.dX.toFixed(1)} px from ${who}, a graha its clause does not name (want ≥ ${want} px, or a graha it names nearer)`);
    else if (isKey) { const cell = cellOf(b); const dLab = cell ? labGap(b, labs.filter((l) => clearIn(cell.poly, [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2, (l[0] + l[2]) / 2, (l[1] + l[3]) / 2]) > 0)) : Infinity;
      if (!keyOk(gp, dLab, 0.05)) out.push(`the key of clause ${e.dataset.cn} (no graha of its own) is nearer ${who} (${gp.dX.toFixed(1)} px), a graha its clause does not name, than its bhāva's label (${dLab.toFixed(1)} px) or a graha it names (${gp.dA.toFixed(1)} px)`); } }
  // one clause, one notation: a mark listed under the chart (in words) is never also drawn as its key
  for (const m of new Set(LAST.fig.badges.map((b) => b.m))) { const bs = LAST.fig.badges.filter((b) => b.m === m);
    if (bs.some((b) => b.co) && bs.some((b) => b.isKey)) out.push(`clause ${m.ns.join('+')} is drawn both as its key and in words under the chart`); }
  return out;
}
function audit() {
  const el = body(); const svg = el && el.querySelector('svg.inst'); if (!svg || !LAST) return;
  K.audit.instrument(ID, svg, LAST.S, { expect: { ringed: TK ? item().participants.length : 0, litBhavas: LAST.fig.lit.length, grahaTokens: TOKS.length } });
  K.audit.eq(ID, svg, document.querySelector('.yc'), ['pass', 'ring', 'state']);
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.clearance = clearAudit(svg);
  V.layout = { s: LAST.lay.s, level: LAST.lay.level, tokenPx: LAST.lay.lv.ab, tight: LAST.lay.tight, ink: LAST.lay.ink, more: LAST.lay.more, under: LAST.lay.hidden.map((x) => x.t.id) };
  for (const m of V.clearance.slice(0, 3)) window.__errors.push(`instrument ${ID}: ${m}`);
}
/** A yoga changed by the user (the list, ↑ ↓ held down): the drawing's audits run once input pauses, on the figure
    then shown (as the sibling pages scrub); a perf run measures the user's cost alone. */
let IDLE = 0;
function idleAudit() {
  if (window.__perfRun) return; const ric = window.requestIdleCallback || ((f) => setTimeout(f, 160)); const cic = window.cancelIdleCallback || clearTimeout;
  if (IDLE) cic(IDLE); const B = LAST; IDLE = ric(() => { IDLE = 0; if (LAST === B) audit(); }, { timeout: 600 });
}
K.MOUNTS[ID] = () => render();
/** Overlay opacity (REVEAL / DERIVE) on the marks with the class only: the chart never moves. 1 clears the style. */
function setOp(sel, v) { const el = body(); if (!el) return; for (const e of el.querySelectorAll(sel)) e.style.opacity = v >= 1 ? '' : String(Math.round(v * 1000) / 1000); }
function reveal() { setOp('svg.inst .ov', 0); K.motion.run(`${ID}:reveal`, 'REVEAL_IN', 0, 1, (v) => setOp('svg.inst .ov', v)); }

/* ---------------------------------------------------------------------------------------------
   REVEAL of one clause or one graha (hover a row, a badge or a token; focus a badge; the grid's keyboard row): its
   marks stay, the rest of the overlay goes to .38 (CSS, --dur-fast; fill / stroke opacity, so the REVEAL / DERIVE
   tweens' own opacity is untouched)
   --------------------------------------------------------------------------------------------- */
function applyRv() {
  const svg = body() && body().querySelector('svg.inst'); const grid = document.querySelector('.yc-scroll');
  if (grid) grid.querySelectorAll('tr.hv').forEach((e) => e.classList.remove('hv'));
  if (!svg) return; svg.querySelectorAll('.yon').forEach((e) => e.classList.remove('yon')); const r = st.rv;
  svg.classList.toggle('yrev', !!r); if (!r) return;
  // a clause: its badges, its lit bhāvas and the tokens (rings, markers) of the grahas it names; a graha: its token
  // and the badges about it
  const q = r.kind === 'clause' && condOf(item(), r.n); const gs = q ? q.refs.grahas || [] : [];
  const sel = r.kind === 'clause' ? [`.yrv[data-cn~="${r.n}"]`, ...gs.map((g) => `.yrv[data-g="${g}"]`)].join(', ') : `.yrv[data-g="${r.g}"], .yrv[data-cn]`;
  for (const e of svg.querySelectorAll(sel)) { if (r.kind === 'graha' && e.dataset.cn !== undefined && !badgeAbout(e, r.g)) continue; e.classList.add('yon'); }
  if (r.kind === 'clause' && grid) { const tr = grid.querySelector(`tr[data-row="c${r.n}"]`); if (tr) tr.classList.add('hv'); }
}
/** A badge (or a lit bhāva) is about graha g when g is one of its clause's grahas. */
function badgeAbout(e, g) { const it = item(); return String(e.dataset.cn).split(' ').some((n) => { const q = condOf(it, +n); return q && q.refs.grahas.includes(g); }); }
function setRv(r) { const k = (x) => (x ? `${x.kind}:${x.n || x.g}` : ''); if (k(r) === k(st.rv)) return; st.rv = r; applyRv(); }

/* ---------------------------------------------------------------------------------------------
   Columns 1 and 3: the yoga list and the clause table (traditional, data-min-w: I1)
   --------------------------------------------------------------------------------------------- */
const optId = (k) => `yo-${ORDER.findIndex((x) => x.key === k)}`;
function optHtml(it) {
  const pr = pairOf(it); const tags = [];
  if (it.minor) tags.push('<span class="tag" title="A minor yoga: not counted in presentCount">minor</span>');
  if (cancelled(it)) tags.push('<span class="tag" title="A cancellation applies: not counted">cancelled</span>');
  if (DISP[it.key]) tags.push(`<span class="tag conv" title="${esc(`A disputed rule with a setting (yogas §6; §11 ${DISP[it.key].q}): ${DISP[it.key].setting}`)}">disputed</span>`);
  if (it.flags.length) tags.push(`<span class="tag unv" title="${esc(it.flagWords.map((f) => f[1]).join('; '))}">unverified</span>`);
  const gp = TK ? `<span class="gp" title="Groups that pass, of all groups">${groupsPass(it) === it.groups.length ? `<b>${groupsPass(it)}</b>` : groupsPass(it)}/${it.groups.length}</span>` : '';
  // a time-unknown family row names its unit (yogas §4: one item per pair, per debilitated graha, per exchange)
  const unit = it.familyRow ? `<span class="pr" lang="${L.hi ? 'sa-Deva' : 'en'}" title="${esc(`One rule row: the engine evaluates ${it.instanceWord.text}`)}">${esc(L.hi ? it.instanceWord.hi : it.instanceWord.text)}</span>` : '';
  return `<div class="yl-o${TK && !it.present ? ' abs' : ''}" role="option" id="${optId(it.key)}" data-key="${esc(it.key)}" aria-selected="${it.key === st.key}"><span class="nm" lang="${LANG}">${esc(nameOf(it))}</span>${pr ? `<span class="pr" lang="${LANG}">${esc(pr)}</span>` : ''}${unit}${tags.join('')}<span class="grow"></span>${gp}</div>`;
}
function listHtml() {
  const secs = TK ? [['Present', PRESENT], ['Absent', ABSENT]] : [['Undetermined', ORDER]];
  const head = TK ? `<b>${YF.presentCount}</b><span>counted</span><span>·</span><span>${PRESENT.length} present</span><span>·</span><span>${ABSENT.length} absent</span>`
    : '<span><span class="cau">Undetermined:</span> the birth time is unknown, so no yoga is counted; each rule is listed once</span>';
  return `<section class="panel yl" data-min-w="262" aria-label="Yoga list"><div class="yl-h"><span class="yl-t">Yogas<span class="deva" lang="sa-Deva">योग</span></span></div><div class="yl-c" title="${esc(`The engine's yoga catalog ${YF.catalog}`)}">${head}</div>
    <div class="yl-lb" role="listbox" tabindex="0" aria-label="Yogas${TK ? ', present first, each in the catalog order' : ''}" aria-activedescendant="${optId(st.key)}">${secs.map(([t, xs], i) => `<div role="group" aria-labelledby="yl-s${i}"><div class="yl-sec" id="yl-s${i}">${esc(t)} <b>${xs.length}</b></div>${xs.map(optHtml).join('')}</div>`).join('')}</div></section>`;
}
/** The clause table's keyboard rows: the conditions in table order, then the cancellations. */
const rowList = (it) => [...tableOrder(it).map((q) => ({ k: `c${q.n}`, id: `ycr-${q.n}` })), ...it.cancellations.map((_, i) => ({ k: `x${i}`, id: `ycx-${i}` }))];
const okIco = (w) => `<span class="w">${J.ico('check', 's10')}${w}</span>`, noIco = (w) => `<span class="w f">${J.ico('x', 's10')}${w}</span>`;
function clauseHtml() {
  const it = item(); const v = verdictOf(it, st.alt); const P = TK ? it.participants : [];
  const rows = []; const order = tableOrder(it);
  order.forEach((q, i) => { const last = i === order.length - 1 || order[i + 1].letter !== q.letter; const moot = TK && it.moot.find((m) => m.n === q.n);
    rows.push(`<tr role="row" id="ycr-${q.n}" data-row="c${q.n}" data-id="c${q.n}"${TK ? ` data-pass="${q.pass ? 1 : 0}" title="${esc(`value ${q.valueText}`)}"` : ''} class="${[last ? 'ge' : '', TK && !q.pass ? 'f' : '', moot ? 'moot' : ''].filter(Boolean).join(' ')}">`
      + `<td role="gridcell" class="n" lang="${L.hi ? 'sa-Deva' : 'en'}">${esc(keyOf(q))}</td><td role="gridcell" class="cd">${esc(q.label)}${TK ? `<span class="fa">${esc(q.fact)}${moot ? ` · ${esc(keyOf(condOf(it, moot.by)))} passes the group` : ''}</span>` : ''}</td>`
      + `<td role="gridcell" class="rs">${!TK ? '<span class="w u">undetermined</span>' : q.pass ? okIco('passes') : noIco('fails')}</td></tr>`); });
  if (it.cancellations.length) {
    rows.push('<tr class="sub" title="A cancellation is listed apart: it never changes whether the yoga is present"><td colspan="3">Cancellations</td></tr>');
    it.cancellations.forEach((rc, i) => rows.push(`<tr role="row" id="ycx-${i}" data-row="x${i}" class="${TK && !rc.applies ? 'f' : ''}"><td role="gridcell" class="n">${i + 1}</td>`
      + `<td role="gridcell" class="cd">${esc(rc.conditions.map((q) => q.label).join('; '))}${TK ? `<span class="fa">${esc(rc.conditions.map((q) => q.fact).join('; '))}</span>` : ''}</td>`
      + `<td role="gridcell" class="rs">${!TK ? '<span class="w u">undetermined</span>' : rc.applies ? okIco('applies') : noIco('does not')}</td></tr>`)); }
  // the yogas §11 readings the rule takes where the sources disagree: in force, the other reading not applied, and the
  // value of the chart it turns on (no keyboard row: nothing to isolate on the figure)
  const tdq = tableDisputes(it);
  if (tdq.length) {
    rows.push('<tr class="sub" title="yogas §11: where the sources disagree, the reading the catalog applies and the one it does not"><td colspan="3">Disputed readings · yogas §11</td></tr>');
    tdq.forEach((d) => rows.push(`<tr class="dq" data-q="${d.q}"><td class="n">${d.q}</td><td class="cd">${esc(DW[d.q].inForce)}<span class="fa">${esc(disputeRest(d))}</span></td><td class="rs"><span class="w">in force</span></td></tr>`)); }
  const disp = DISP[st.key];
  // the yogas §11 disputes in row order; the one a setting decides (Q20, Q21) is the setting's own line (its other
  // reading can be shown)
  const setLine = disp && disputesOf(it).some((d) => DW[d.q].setting === disp.setting) ? (st.alt ? `Showing the other reading: ${esc(srcWords(disp.source, false))} (${esc(disp.setting)} = ${esc(disp.variant)}; yogas §11 ${esc(disp.q)}), not this chart’s setting. <button class="btn outline sm" type="button" data-yf="alt">Back to the chart’s setting</button>`
    : `<span class="tag conv">disputed</span> ${esc(disputedWords(disp).replace(/^Disputed rule: /, ''))}${TK && ALT[st.key] ? ` <button class="btn outline sm" type="button" data-yf="alt">Show that reading</button>` : ''}`) : '';
  const tq = tableDisputes(it).map((d) => d.q);
  const rowsLine = tq.length ? `<span class="tag conv">disputed</span> The rule takes one reading of yogas §11 ${esc(listWords(tq))}, where the sources disagree: the table’s last row${tq.length > 1 ? 's give each' : ' gives it'}.` : '';
  const foot = [...it.flagWords.map((fw) => `<span class="tag unv">unverified</span> ${esc(fw[1])}.`), rowsLine, setLine].filter(Boolean).map((x) => `<div>${x}</div>`).join('');
  const pt = TK ? `<div class="yc-pt">Participants${P.length ? P.map((g) => ` <span class="gp" data-id="${g}" data-ring="1" title="${esc(GR[g].iast)}" lang="${isDeva(L.graha(g)) ? 'sa-Deva' : 'sa-Latn'}">${esc(L.graha(g))}</span>`).join('') : ' <span>none</span>'}</div>`
    : `<div class="yc-note cau-n" title="yogas §4"><b>Undetermined.</b> The birth time is unknown, so no condition is evaluated: the day's values are not facts.${it.note ? ` ${esc(it.note)}` : ''}</div>`;
  const rl = rowList(it);
  return `<div class="yc-h"><span class="yc-t">Conditions</span><span class="grow"></span><span class="yc-v ${v.state}" data-id="verdict" data-state="${v.state}">${esc(v.word)}</span></div>
    <div class="yc-src" title="${esc(`${srcWords(it.source, true)} · ${it.spec}`)}"><b lang="sa-Latn">${esc(fullName(it))}</b><span>${esc(srcWords(it.source, true))}</span></div>${pt}
    <div class="yc-note">A letter is a group: one condition passes it; every group must pass.</div>
    <div class="yc-scroll" role="grid" tabindex="0" aria-label="${esc(`Conditions of ${fullName(it)}`)}"${TK ? ' title="Enter on a row, or a click on its badge, shows that condition alone (Esc clears)" aria-keyshortcuts="Enter Escape"' : ''} aria-activedescendant="${rl[Math.min(st.row, rl.length - 1)].id}"><table class="yct${TK ? (it.cancellations.length ? ' cx' : '') : ' ud'}" role="presentation"><colgroup><col class="cn"><col><col class="cr"></colgroup>
      <thead><tr role="row"><th role="columnheader">Key</th><th role="columnheader">Condition · found</th><th role="columnheader">Result</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>${foot ? `<div class="yc-foot">${foot}</div>` : ''}`;
}
function markRows() {
  const grid = document.querySelector('.yc-scroll'); if (!grid) return; const it = item(); const rl = rowList(it); st.row = Math.max(0, Math.min(rl.length - 1, st.row));
  grid.setAttribute('aria-activedescendant', rl[st.row].id); const steps = TK ? stepsOf(it) : []; const k = deriveTo(); const dv = k !== null && steps[k - 1] ? steps[k - 1].ns : []; const kb = document.activeElement === grid;
  for (const tr of grid.querySelectorAll('tbody tr[data-row]')) { const key = tr.dataset.row; const n = +key.slice(1);
    tr.classList.toggle('kc', kb && key === rl[st.row].k);
    tr.classList.toggle('on', (key[0] === 'c' && st.iso === n) || (key[0] === 'x' && st.cancel === n));
    tr.classList.toggle('dv', key[0] === 'c' && dv.includes(n)); }
}
/** Re-write the clause column; the control that had focus there keeps it (the same [data-yf] button, or the grid with
    its active row), so a keyboard user never falls back to <body>. */
function drawColumns(root) {
  const yc = root.querySelector('.yc'); const a = document.activeElement; const inside = a && yc.contains(a);
  const was = inside ? (a.dataset && a.dataset.yf ? `[data-yf="${a.dataset.yf}"]` : a.closest('.yc-scroll') ? '.yc-scroll' : null) : null;
  yc.innerHTML = clauseHtml(); footCheck();
  if (inside) { const t = (was && yc.querySelector(was)) || yc.querySelector('.yc-scroll'); if (t) t.focus({ preventScroll: true }); }
  markRows();
  const lb = root.querySelector('.yl-lb'); lb.setAttribute('aria-activedescendant', optId(st.key));
  for (const o of lb.querySelectorAll('[role="option"]')) { const v = String(o.dataset.key === st.key); if (o.getAttribute('aria-selected') !== v) o.setAttribute('aria-selected', v); }
}

/* ---------------------------------------------------------------------------------------------
   Interaction
   --------------------------------------------------------------------------------------------- */
const KEY_D = `${ID}:derive`;
function stopTween(key) { const tw = K.motion.active.get(key); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(key); } }
/** A Show how transition still running ends where it was going (its marks at their end state) before the next input. */
function settleTx() { if (st.tx) { st.derive = st.tx.to; st.tx = null; } stopTween(KEY_D); }
function selectYoga(key, o = {}) {
  if (!BY_KEY[key]) return; const same = key === st.key; const el = body(); const open = el && K.card.open(ID);
  const dims = open ? dimsOf(el) : undefined;   // read before any write
  settleTx(); Object.assign(st, { key, iso: null, derive: null, cancel: null, row: 0, alt: false, rv: null });
  const B = open && !NO_FIGURE ? build(dims) : undefined;   // placed and measured while the frame is clean (no layout forced)
  drawColumns(document.getElementById('root'));
  render({ force: o.force, audit: o.audit === undefined ? 'idle' : o.audit, dims, B });
  const opt = document.getElementById(optId(key)); if (opt && o.scroll !== false) opt.scrollIntoView({ block: 'nearest' });
  if (!same && o.tween !== false) reveal();
}
function clearModes() { if (st.iso === null && st.derive === null && st.cancel === null && !st.alt && !st.tx) return false; const wasAlt = st.alt; settleTx(); Object.assign(st, { iso: null, derive: null, cancel: null, alt: false }); if (wasAlt) drawColumns(document.getElementById('root')); else markRows(); render(); return true; }
function toggleAlt() { if (!TK || !ALT[st.key]) return; settleTx(); Object.assign(st, { iso: null, derive: null, cancel: null, row: 0, alt: !st.alt, rv: null }); drawColumns(document.getElementById('root')); render(); reveal(); }
/** Show how, one input = one verb. D: entering, the marks of later steps leave (REVEAL_OUT), or nothing moves when
    step 1 is the whole figure; each later step DERIVEs its own marks; past the last step Show how ends (the last step
    is the settled figure). ⇧D: the step's own marks leave (REVEAL_OUT); from step 1 the settled figure returns
    (REVEAL_IN). */
function deriveStep(dir = 1) {
  if (!TK || !LAST) return; const it = item(); const n = stepsOf(it).length; if (!n) return;
  settleTx(); Object.assign(st, { iso: null, cancel: null });
  const from = st.derive; let to;
  if (dir > 0) to = from === null ? 1 : from + 1 > n ? null : from + 1; else { if (from === null) return; to = from === 1 ? null : from - 1; }
  const A = visibleAt(it, from), B = visibleAt(it, to); const S0 = settledOf(LAST.lay, it); const all = S0.placed.concat(S0.callout);
  const leaves = all.some((b) => shows(A, b) && !shows(B, b)) || A.lit.some((h) => !B.lit.includes(h));
  const arrives = all.some((b) => !shows(A, b) && shows(B, b)) || B.lit.some((h) => !A.lit.includes(h));
  if (leaves && !arrives) {
    st.tx = { from, to }; markRows(); render();
    K.motion.run(KEY_D, 'REVEAL_OUT', 1, 0, (v) => setOp('svg.inst .lvg', v), () => { st.derive = to; st.tx = null; markRows(); render(); });
  } else if (arrives && !leaves) {
    st.derive = to; st.tx = { from, to }; markRows(); render(); setOp('svg.inst .dvn', 0);
    K.motion.run(KEY_D, dir > 0 && from !== null ? 'DERIVE' : 'REVEAL_IN', 0, 1, (v) => setOp('svg.inst .dvn', v), () => { st.tx = null; });
  } else { st.derive = to; markRows(); render(); }
}
function isolate(n) { if (!TK) return; settleTx(); Object.assign(st, { derive: null, cancel: null, iso: st.iso === n ? null : n }); markRows(); render(); }
function showCancel(i) { if (!TK) return; settleTx(); Object.assign(st, { derive: null, iso: null, cancel: st.cancel === i ? null : i }); markRows(); render(); }
function activateRow() { const r = rowList(item())[st.row]; if (!r) return; if (r.k[0] === 'c') isolate(+r.k.slice(1)); else showCancel(+r.k.slice(1)); }
/** A badge selects its clause row (the table's keyboard row follows it) and isolates its marks, as Enter on the row. */
function selectClause(n) { const i = rowList(item()).findIndex((r) => r.k === `c${n}`); if (i < 0) return; st.row = i; isolate(n);
  const tr = document.getElementById(rowList(item())[st.row].id); if (tr) tr.scrollIntoView({ block: 'nearest' }); }
const inField = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable]');
function wire(root) {
  K.companion.link(root, c, null);
  // the card collapsed, or its row switched to the Traditional side: the kit empties the body and calls no mount, so
  // the spoken list (Copy as text) drops every drawing claim at once (the facts stay)
  const cd = root.querySelector(`.icard[data-inst="${ID}"]`);
  if (cd && window.MutationObserver) { let was = K.card.open(ID);
    const mo = new MutationObserver(() => { const now = K.card.open(ID); if (now === was) return; was = now; if (!now) { LAST = null; say(null); } });
    mo.observe(cd, { attributes: true, attributeFilter: ['class'] }); const row = cd.closest('.irow'); if (row) mo.observe(row, { attributes: true, attributeFilter: ['data-solo', 'class'] }); }   // the figure draws no focus (selecting a yoga never changes it): no redraw, focus stays
  K.bus.on((type, s) => { if (type !== 'reveal') return; const r = s.reveal; if (r && r.kind === 'graha') setRv({ kind: 'graha', g: r.id }); else if (st.rv && st.rv.kind === 'graha') setRv(null); });
  root.addEventListener('click', (e) => {
    const o = e.target.closest('.yl-o[role="option"]'); if (o) { selectYoga(o.dataset.key); return; }
    if (e.target.closest('[data-yf="derive"]')) { deriveStep(1); return; }
    if (e.target.closest('[data-yf="alt"]')) { toggleAlt(); return; }
    const bh = e.target.closest('[data-hit="badge"]'); if (bh) { selectClause(+bh.dataset.key.slice(1)); return; }
    const tr = e.target.closest('.yct tbody tr[data-row]'); if (tr) { const i = rowList(item()).findIndex((r) => r.k === tr.dataset.row); if (i >= 0) { st.row = i; activateRow(); } }
  });
  root.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target;
    if (t.closest && t.closest('.yl-lb')) { const i = ORDER.findIndex((x) => x.key === st.key); let j = null;
      if (e.key === 'ArrowDown') j = Math.min(ORDER.length - 1, i + 1); else if (e.key === 'ArrowUp') j = Math.max(0, i - 1); else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = ORDER.length - 1;
      if (j !== null) { e.preventDefault(); if (j !== i) selectYoga(ORDER[j].key); return; } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return; } }
    if (t.closest && t.closest('.yc-scroll')) { const n = rowList(item()).length;
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); st.row = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, st.row + (e.key === 'ArrowDown' ? 1 : -1))); markRows(); kbRv();
        const tr = document.getElementById(rowList(item())[st.row].id); if (tr) tr.scrollIntoView({ block: 'nearest' }); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activateRow(); return; } }
    const bh = t.closest && t.closest('[data-hit="badge"]'); if (bh && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectClause(+bh.dataset.key.slice(1)); }
  });
  // D, ⇧D and Esc work wherever the focus is (not in a text field), while the card is open, as the sibling pages bind
  // their page keys: a click on the figure's background or a re-written column never takes them away
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || inField(e.target) || !K.card.open(ID)) return;
    if (e.key === 'd' || e.key === 'D') { if (e.target.closest && e.target.closest('button[data-yf="alt"]')) return; e.preventDefault(); deriveStep(e.shiftKey ? -1 : 1); return; }
    if (e.key === 'Escape' && clearModes()) e.preventDefault();
  });
  // REVEAL: a clause row or a badge (hover; a badge's focus; the grid's keyboard row); a token through the bus
  const rvOf = (t) => { const bh = t.closest && t.closest('[data-hit="badge"]'); if (bh) return { kind: 'clause', n: +bh.dataset.key.slice(1) };
    const tr = t.closest && t.closest('.yct tbody tr[data-row^="c"]'); return tr && TK ? { kind: 'clause', n: +tr.dataset.row.slice(1) } : null; };
  root.addEventListener('pointerover', (e) => { const r = rvOf(e.target); if (r) setRv(r); else if (st.rv && st.rv.kind === 'clause') setRv(null); });
  root.addEventListener('pointerleave', () => { if (st.rv && st.rv.kind === 'clause') setRv(null); });
  const kbRv = () => { const g = document.querySelector('.yc-scroll'); if (!TK || !g || document.activeElement !== g) return; const r = rowList(item())[st.row]; setRv(r && r.k[0] === 'c' ? { kind: 'clause', n: +r.k.slice(1) } : null); };
  root.addEventListener('focusin', (e) => { const t = e.target; if (t.closest && t.closest('.yc-scroll')) { markRows(); kbRv(); return; }
    const bh = t.closest && t.closest('[data-hit="badge"]'); if (bh) { setRv({ kind: 'clause', n: +bh.dataset.key.slice(1) }); const tr = document.querySelector(`.yct tr[data-row="${bh.dataset.key}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' }); } });
  root.addEventListener('focusout', (e) => { const t = e.target; if (t.closest && (t.closest('.yc-scroll') || t.closest('[data-hit="badge"]'))) requestAnimationFrame(() => { markRows(); const a = document.activeElement; if (!(a && a.closest && (a.closest('.yc-scroll') || a.closest('[data-hit="badge"]')))) { if (st.rv && st.rv.kind === 'clause') setRv(null); } }); });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
function page() {
  const card = K.card({ id: ID, title: 'Yoga Figures', deva: 'योग', caption: `D1 · ${STYLE}${TK ? '' : ' · from the Moon'}`, aria: 'Yoga Figures instrument', minW: 304 });
  return K.shell({ section: 'Yogas', canvas: `<div class="irow yf">${listHtml()}${card}<section class="panel yc" data-min-w="290" aria-label="Conditions">${clauseHtml()}</section></div>`, label: 'Yoga Figures' });
}
/** ?walk=1 (a test mode, e.g. tools/gate.cjs 09-yoga-figures --query walk=1): every yoga and its other reading, each
    Show how step, each clause alone and each cancellation, is drawn at this width and audited as the cold load is
    (the page audits, the instrument audits, the figure's clearances, the rule line); the page then returns to the
    yoga it opened on. Failures go to __errors, the count to __verify.walk. ?walk=figures (a gate mode, K.boot
    gateModes): every yoga's settled figure and its other reading only, so the full gate audits each figure's
    clearances and attribution on the reference chart at 1440 and 1280, in each style (tools/gate.cjs loads a gate mode
    there; the other charts and widths: ?walk=1 by hand). A Show how step draws a subset of the settled badges,
    and a subset never reads otherwise than the whole; the clause-alone figures settle again (?walk=1). */
function walk(root, all) {
  const lb = root.querySelector('.yl-lb'); const top = lb ? lb.scrollTop : 0; const key0 = st.key; let n = 0; const seen = new Set();
  // the card captions as the kit fits them right after this hook (its ladder), so the page audit sees the page as drawn
  for (const el of root.querySelectorAll('.icard .ic-h .h-note')) if (el.getClientRects().length) K.rule.fitCaption(el);
  const check = (what) => { settleTx(); stopTween(`${ID}:reveal`); render(); n++; K.audit.page(root); const V = window.__verify.instruments[ID] || {};
    for (const m of V.clearance || []) { const k = `${what}: ${m}`; if (!seen.has(k)) { seen.add(k); window.__errors.push(`instrument ${ID} walk ${k}`); } } };
  const share = { badges: 0, keys: 0, under: 0 };   // the settled figures' badges: how many are keys, how many under the chart
  const tally = () => { if (!LAST) return; for (const b of LAST.fig.badges) { share.badges++; share.keys += b.isKey ? 1 : 0; share.under += b.co ? 1 : 0; } };
  for (const it0 of ORDER) { selectYoga(it0.key, { tween: false, scroll: false }); check(it0.key); tally();
    if (!TK || !K.card.open(ID)) continue;
    for (const alt of ALT[it0.key] ? [false, true] : [false]) { if (alt) { toggleAlt(); check(`${it0.key} other reading`); tally(); }
      if (!all) { if (alt) toggleAlt(); continue; }
      const it = item(); for (const q of it.conditions) { isolate(q.n); check(`${it0.key} clause ${keyIast(q)} alone`); isolate(q.n); }
      it.cancellations.forEach((_, i) => { showCancel(i); check(`${it0.key} cancellation ${i + 1}`); showCancel(i); });
      for (let k = 0; k <= stepsOf(it).length; k++) { deriveStep(1); check(`${it0.key} Show how ${k + 1}`); }
      if (alt) toggleAlt(); } }
  selectYoga(key0, { tween: false, scroll: false }); stopTween(`${ID}:reveal`); setOp('svg.inst .ov', 1); if (lb) lb.scrollTop = top;
  // the key-share budget (a ratchet on the measured worst case of the four charts, three styles: 66 % on CHART2 North
  // at s = 324, where its grahas fill the side triangles and no word fits beside them; 28 % from s = 400)
  const s = LAST ? LAST.lay.s : 0; const budget = s >= 400 ? 0.3 : s >= 324 ? 0.7 : 0.85; const sh = share.badges ? share.keys / share.badges : 0;
  if (sh > budget) window.__errors.push(`instrument ${ID} walk: ${Math.round(sh * 100)} % of the settled badges are keys at s = ${s}, over the ${Math.round(budget * 100)} % budget`);
  window.__verify.walk = { states: n, ...share, keyShare: Math.round(sh * 1000) / 1000, budget };
}
K.boot(page, (root) => {
  markRows(); footCheck(); wire(root);
  if (!K.card.open(ID)) say(null);   // collapsed (or the Traditional side) at boot: render never ran; the facts still copy
  window.__yf = { st, render, selectYoga, deriveStep, isolate, showCancel, toggleAlt, selectClause, clearModes, LAYOUTS, layoutFor, figureOf, settle, item, stepsOf, tableOrder, marksOf, soloMarks, ORDER, ALT, TOKS, packTokens, unitOf, levelsFor, settleTx, last: () => LAST };
  // tools/gate.cjs reduced motion: each trigger runs one real user motion; under reduced motion it lands at once
  window.__motion = { reveal: () => selectYoga(ORDER[(ORDER.findIndex((x) => x.key === st.key) + 1) % ORDER.length].key), derive: () => deriveStep(1) };
  // tools/perf.cjs: scrub = one yoga change (the list's ↓: a cold redraw of the figure and both columns); morph = one
  // DERIVE frame (Show how's second step at p, or its first; with the time unknown, the REVEAL frame); reset = the
  // first yoga
  const ease = K.bezier(0.2, 0, 0, 1);
  window.__perf = { id: ID,
    scrub: (i) => { const k = Math.round(i) % ORDER.length; selectYoga(ORDER[k < 0 ? k + ORDER.length : k].key, { tween: false, force: true, scroll: false }); },
    morph: (p) => { if (TK && st.derive === null && stepsOf(item()).length) { const k = Math.min(2, stepsOf(item()).length); Object.assign(st, { derive: k, tx: { from: k - 1 || null, to: k } }); render({ audit: false }); } setOp(TK ? 'svg.inst .dvn' : 'svg.inst .ov', ease(p)); const el = body(); if (el && el.firstChild) el.firstChild.getBoundingClientRect(); },
    reset: () => selectYoga(ORDER[0].key, { tween: false }) };
  if (qs.get('walk') === '1' || qs.get('walk') === 'figures') walk(root, qs.get('walk') === '1');
  if (K.motion.frame !== null && TK) { const f = qs.get('step'); if (f === 'leave') deriveStep(1); else { deriveStep(1); deriveStep(1); } }   // ?frame=f: Show how frozen at f (?step=leave: entering)
}, { states: ['ref', 'c2', 'polar', 'unknown'],
  // the full gate also walks every yoga's settled figure in each style (its clearances and whose each badge reads as)
  gateModes: [{ walk: 'figures' }, { walk: 'figures', style: 'east' }, { walk: 'figures', style: 'south' }] });
})();
