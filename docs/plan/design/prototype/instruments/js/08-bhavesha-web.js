/* =============================================================================================
   08 · Bhāveśa Web (I15, INSTRUMENTS.md T1-08). The Overview row (R4, A8): the D1 chart, the Candra lagna chart and slot
   3, the Observatory's chart card with its varga picker (D9 D10 D7 D60 · Bhāveśa: display.ui.overviewSlot2, D9 by
   default; the Bhāveśa chip, or ?slot2=bhavesha, puts the web card there; collapsing it brings the varga back). The web: the D1's twelve bhāva nodes in counting order (F3, turning as the chart style
   reads, I2), one thread out of each to the bhāva its lord occupies; loops are lords at home, paired threads are
   exchanges (a parivartana item of the yogas oracle), an outlined numeral marks a lord that falls 6th, 8th or 12th
   from its own bhāva, and the rims of the nodes where the chains end (OV2's terminal cycles) are drawn in ink. The
   graha table (with its Owns column) and the bhāva inspector follow the focus; selecting in the charts or the table
   lights the web.
   Data: K.state.page('bw') (tools/gen_08-bhavesha-web.py: OV1 bhāveśa table, OV2 lordship cycles, parivartana items,
   from the oracle, cross-checked against the engine JSON and the prototype's own lordship table) for every state the
   gate loads (reference, c2, polar, unknown). The page maps those values to geometry and nothing more (D24): every
   lord, lord's bhāva, count, exchange and terminal it draws or checks is a field of that data; checks() compares
   fields with fields and audit() compares the drawing with the companion table and the D1 chart (T-EQ).
   States. Lordship counted from the Lagna needs the Lagna. With the birth time unknown the engine marks the Lagna and
   the bhāvas undetermined; the web is then counted from the Candra lagna (the Moon's sign as bhāva 1, the generator's
   bwUnknown, held to the engine), as the kit's bhāva inspector counts on an unknown-time chart, beside the Candra lagna
   chart it reads with; the card and the rule say "Lagna undetermined". Only when no reference sign is a fact (a graha
   changing sign during the birth day, or the Lagna indeterminate with the time known) is the web replaced by the
   state's message (R19). Polar: the engine computes this Lagna, the D1 chart's own, without a stability window
   (SENSITIVITY_LAGNA_POLAR); the web counts from it, as the D1 beside it does, and the rule line's "polar Lagna" tag
   carries the engine's warning in its words. R19 (INSTRUMENTS-PORT §6.9: the web replaced in both states) is "subject
   to the gates": the gate's T-STATE needs an audited drawing in the unknown and polar states (a replaced web fails
   verify as withheld), so the replacement is kept for a state with no reference sign at all; the spec edits that make
   §6.9 and T1-08 say this are in the round report. Every fact the page states in these states is an engine field or
   an OV1 / OV2 field (D24): the generator's oracle sampling of the birth day and of the polar Lagna are cross-checks,
   named in titles as provenance, never said as facts. The charts keep s = 324 at ≥ 1440 in every state; under the D22
   banners the graha table scrolls under its sticky header. With the time unknown, the D1 and an undetermined varga
   are message cards of the same size, and nothing is said or drawn at a noon degree (auditNoon).
   Query: ?chart=c2|polar|unknown · ?slot2=D9|D10|D7|D60|bhavesha · ?focus=<house>|<graha>|none · ?style=north|south|east
   · ?follow=<hops> (with ?frame=f the last hop is frozen at f) · ?fault=threads (the fail-closed path).

   Geometry as drawn (amends T1-08's thread formula; R12: recorded, subject to the gates).
   The spec's quadratic Q = M + κ(C − M) cannot be drawn literally: at a crowded node its arrivals cross the rim
   0.2–1.4 px apart, so their arrowheads merge into one. The rule drawn, held by audit() and exposed in
   __verify.instruments.bhavesha.geo:
   1. Base: the spec quadratic centre to centre, κ 0.55 for bhāvas 4–8 apart and 0.25 for 1–3 apart; an exchange pair
      offset ±3.5 px along each chord's left normal; cut where it crosses the two rims (r = ν + 0.5).
   2. Fan: on each rim the thread ends (departures and arrivals) take slots a 6 px chord apart, in the circular order
      of the node each end comes from or goes to; an end moves ≤ 55° (≤ 75° between neighbouring nodes, whose ends
      ask to face each other). Held: ≥ 4 px between any two ends on a rim; no two arrowheads overlap.
   3. Control point: moved by the mean of its two ends' moves, then by the least further move that keeps the tangent
      at the tip within 25° of the line to f(X)'s centre and the departure within 60° of X's outward normal. Held: the
      arrowhead's axis (over its own length) ≤ 30° from the line to f(X)'s centre.
   4. A thread passes through no node it does not join and never re-enters its own two rims.
   5. Arrowheads scale with the stroke: 5 × 3 on 1 px (spec), 6 × 4 on 1.5 px, 6.5 × 4.5 on 2 px; tip on f(X)'s rim,
      base a straight chord of that length from the tip (a loop's base is the chord of its r 7 arc).
   6. Weights and inks: threads 1 px --text-3 (--text-2 under Increase Contrast); arriving at the focus 1 px --text-1
      in every scheme (never the plain ink: audit); exchange strands 1.5 px --text-1 (--text-2 in dark); the focused
      bhāva's own thread, the followed threads and the focus ring 2 px --accent (spec 1.5); the focus ring sits on the
      rim. Hover (REVEAL): the hovered graha's threads 1 px solid --accent on a chart-fill knock-out (≥ 3:1: audit), its
      token outlined --accent.
   7. Occupants: a block of rows slid out along the node's radial ray (the chart packer, 600 10 px tokens), tied to its
      node by a leader on that ray (1 px --chart-line, from the rim to 2 px short of the block). A lord at home's loop
      turns 40–60° off that ray (amends the spec's loop "outside the node"), so loop and leader read as two marks; with
      no clear side it stays on the ray and the leader starts beyond it. The leaders are the web's radial marks: T-ANG
      and T-DIR read them (data-count, data-fr).
   8. Words (a word reads as the label of the mark nearest to it, so every word keeps ≥ 6 px from every graha token,
      ν + 4 from every other node centre and ≥ 2.5 px from every thread and leader it does not label):
      - Exchange chip (the class word, 600 10 px --text-2 on a knock-out, I4): on its pair at the midpoint (q 0.5 ±
        0.1, ≥ 12 px of each strand visible either side), else beside the pair (q 0.3–0.7, 5.5–7.5 px off the nearer
        strand, the pair ≥ 2 px nearer than any other thread), else none, and the readout names the class.
      - Count tag (amends I4's bare numeral, which beside a token reads as a degree or a bhāva: the ordinal, "12th", in
        a 14 px outlined tag, 600 10 px): on its thread at the q nearest 0.7 (0.45–0.9; ≥ 12 px of thread before, ≥ 10
        after), else a badge touching X's rim on the side its thread leaves from (within 90° of the departure), ≥ 75°
        from the ray its occupants hang on (≥ 2 px from every thread, ≥ 1 px nearer its own thread than any other, X its
        nearest node), tied to its own thread by a 1 px --text-2 tie from the badge's edge to the thread's nearest
        point (round 3: a badge off its thread read as floating). A tag with no place is named by a key line.
   9. The corner key (cap 400 10 px) explains the web's marks where they are drawn (the page's legend row is the
      Observatory's, for the charts beside it): the static lines (`→ to where its lord sits`, and the count tag's
      meaning when a tag is drawn; each with a shorter wording, `→ to its lord’s bhāva`, used only where the longer one
      fits no corner), widest line nearest the frame edge, take the first frame corner (in the chart style's corner
      order) where every line keeps ≥ 8 px from every graha token (6 at the least), 3 px from every thread, arrowhead
      and leader and ν + 3 from every node centre; the state lines (the focus's accent and arrivals, the hovered graha)
      take the static key's corner, else the corner across from it (x, then y, then both), with the same clearances.
   10. Frame: the chart card's square less the rule line under it: w = s, h = s − 13 (the kit's card body is the card
      less 76 px of chrome; the card is the chart card's s + 65, so the row never grows when the web is picked). The
      nodes' circle is fitted to that frame. Terminal nodes (OV2's chains' ends) have their rims inked 1.5 px --text-1
      (amends T1-08, which marks terminals by the readout alone; the readout's mini nodes are drawn the same way).
   State and motion. Every thread, arrowhead, node and token is drawn plain in every state; the state's emphasis is an
   overlay group per layer. A focus change REVEALs the new overlays (opacity, --dur-fast, ease-enter) while the last
   ones fade out (--dur-quick, ease-exit) from the opacity shown on screen; each REVEAL is one clock whose start is the
   CSS animation's own start time, so a re-draw resumes exactly the frame on screen. Hover is the same, with its own
   clock. Follow (F) runs one hop per press (DERIVE: --dur-explain with --ease-standard, R12, through K.motion.run): a
   knock-out dot (r 3, 1.5 px --accent rim on --chart-fill) leaves from inside X, runs the thread and sinks into f(X);
   the 2 px accent draws in behind it. A frozen ?frame= is a pure function of the follow state (doneOf), so a
   scrubbed frame equals a fresh load at that frame. Reduced motion: every motion lands at once.
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const { esc, sa, GR, PLANETS } = J;
const { qs, r3, grow, err } = K.util;
const LBL = K.label;   // ?labels=hi: graha tokens in Devanagari (lang sa-Deva)
const RAD = Math.PI / 180;
const ID = 'bhavesha';
const c = K.state.c; const TK = K.state.timeKnown; const CRAW = K.state.raw(c);
const D = K.state.page('bw');   // this state's own data (INST.bw, bwC2, bwPolar, bwUnknown): never another chart's
/** The reference sign of bhāva 1: the Lagna; with the birth time unknown, the Candra lagna (MOON: the generator's
    reference 'Candra', the Moon's sign determinate through the birth day). UNDET (R19's message, no web) only when
    neither is a fact. */
const IND = new Set(CRAW.indeterminate || []);
const MOON = D.reference === 'Candra';
const MOON_UD = !TK && !!((K.state.undetermined() || {}).Mo || {}).sign;   // the Moon changes sign during the birth day
const UNDET = !!D.undetermined || !Array.isArray(D.houses) || (MOON ? TK || MOON_UD : !TK || IND.has('lagna') || IND.has('houses'));
const REF = MOON ? 'Candra lagna' : 'Lagna';
/** A polar place whose Lagna the engine computes without a stability window: its warning SENSITIVITY_LAGNA_POLAR
    (sensitivity.lagnaComputed false). The web counts from that Lagna, the D1 chart's own, and says the engine's words;
    the generator's oracle sampling of it across the birth-time uncertainty (D.polar) is a cross-check, named only in
    the tag's title. */
const POLAR_W = TK ? (CRAW.warnings || []).find((w) => w.code === 'SENSITIVITY_LAGNA_POLAR') || null : null;
const POLAR = !UNDET && (!!POLAR_W || !!(CRAW.sensitivity && CRAW.sensitivity.lagnaComputed === false));
const ROWS = UNDET ? [] : D.houses;
const FAULT = qs.get('fault') === 'threads';
const WORD = { maha: 'Mahā', khala: 'Khala', dainya: 'Dainya' };
/** An exchange's class word, or null when the generator leaves the class undetermined (the time unknown: klassWhy). */
const klassWord = (e) => (e && e.klass ? WORD[e.klass] || e.klass : null);
const UNKLASS = 'class undetermined: the birth time is unknown';
const STYLES = ['north', 'south', 'east'];
/** The parivartana item (yogas oracle, pd-6.32) joining bhāvas a and b, or null: a lookup, never a pairing of threads. */
const exItem = (a, b) => (!UNDET && a !== b ? D.exchanges.find((e) => e.houses.includes(a) && e.houses.includes(b)) : null) || null;
/** OV2: the bhāvas where chains end (fixed points, exchange and cycle members). */
const TERM = new Set(UNDET ? [] : D.cycles.terminals.flatMap((t) => t.members));
const LAGNA_LORD = ROWS.length ? ROWS[0].lord : null;   // OV1: the lord of bhāva 1 (the Lagna's, or the Candra lagna's: underlined as the chart beside it underlines it; --lagna marks the Lagna only)
/** Each graha's sign (oracle, checked against the engine by the generator): a token's data-sign (T-EQ with the table). */
const SIGN_OF = Object.fromEntries((D.grahas || []).map((g) => [g.id, g.sign]));
/** Each graha's bhāva (OV1's, counted from the state's reference): where Follow starts for a selected graha. */
const HOUSE_OF = Object.fromEntries((D.grahas || []).map((g) => [g.id, g.house]));
const st = { style: K.frame.chartStyle('north'), kbd: null, follow: null, S: null, G: null, live: false, rendering: false,
  ghosts: [], ovClk: null, hv: null, wordIn: null, prevYield: new Set(), withheld: false, cks: null, ruleW: null, roT: 0 };

/* focus: ?focus=<1..12> | <graha> | none; default bhāva 10 (its thread, two arrivals and the D1 wash in one view) */
(function initFocus() {
  const q = qs.get('focus');
  if (q === 'none') K.bus.state.focus = null;
  else if (q && /^\d+$/.test(q) && +q >= 1 && +q <= 12) K.bus.state.focus = { kind: 'house', h: +q };
  else if (q && ((q === 'As' && TK) || PLANETS.includes(q))) K.bus.state.focus = { kind: 'graha', id: q };
  else K.bus.state.focus = { kind: 'house', h: 10 };
})();
/** The bhāva the web treats as focused (the Lagna opens bhāva 1), or null. */
const focusHouse = () => { const fz = K.bus.state.focus; return !fz ? null : fz.kind === 'house' ? fz.h : fz.kind === 'graha' && fz.id === 'As' && TK ? 1 : null; };
const focusGraha = () => { const fz = K.bus.state.focus; return fz && fz.kind === 'graha' && fz.id !== 'As' ? fz.id : null; };


/* =============================================================================================
   Vector helpers and tracks
   ============================================================================================= */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]; const add = (a, b) => [a[0] + b[0], a[1] + b[1]]; const mul = (a, k) => [a[0] * k, a[1] * k];
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(a[0], a[1]); const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const perp = (a) => [-a[1], a[0]];   // +90° on screen (y down): the left normal of a direction
const rot = (v, deg) => { const a = deg * RAD, ca = Math.cos(a), sn = Math.sin(a); return [v[0] * ca - v[1] * sn, v[0] * sn + v[1] * ca]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot2(unit(a), unit(b))))) / RAD;
/** Distance from a point to an axis-aligned box [x0, y0, x1, y1] (0 inside). Math.sqrt, not Math.hypot: the layout
    calls it some 10⁵ times on first paint (perf), and dTo's sqrt of the least square is then exactly its least value. */
const boxDist = (b, p) => { const x = Math.max(b[0] - p[0], 0, p[0] - b[2]), y = Math.max(b[1] - p[1], 0, p[1] - b[3]); return Math.sqrt(x * x + y * y); };
const boxHit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const inBox = (b, p) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3];
/** Monotone root of g on [a, b] (g(a) and g(b) of opposite sign), bisection to 1e-9. */
function root(g, a, b) { let ga = g(a); for (let i = 0; i < 64; i++) { const m = (a + b) / 2, gm = g(m); if ((gm < 0) === (ga < 0)) { a = m; ga = gm; } else b = m; if (b - a < 1e-10) break; } return (a + b) / 2; }

/* A track: a quadratic Bézier (thread), a circular arc (loop) or a segment, with at(t), tan(t) and an exact
   SVG sub-path. */
function quad(P0, Q, P2) {
  const at = (t) => { const u = 1 - t; return [u * u * P0[0] + 2 * u * t * Q[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * Q[1] + t * t * P2[1]]; };
  const tan = (t) => unit([2 * (1 - t) * (Q[0] - P0[0]) + 2 * t * (P2[0] - Q[0]), 2 * (1 - t) * (Q[1] - P0[1]) + 2 * t * (P2[1] - Q[1])]);
  // blossom: the control point of the sub-curve on [t0, t1]
  const ctl = (t0, t1) => { const a = (1 - t0) * (1 - t1), b = (1 - t0) * t1 + t0 * (1 - t1), d = t0 * t1; return [a * P0[0] + b * Q[0] + d * P2[0], a * P0[1] + b * Q[1] + d * P2[1]]; };
  const d = (t0, t1) => { const a = at(t0), q = ctl(t0, t1), b = at(t1); return `M${r3(a[0])} ${r3(a[1])}Q${r3(q[0])} ${r3(q[1])} ${r3(b[0])} ${r3(b[1])}`; };
  return { kind: 'q', P0, Q, P2, at, tan, d, ctl };
}
function arcTrack(L, r, phi0, sweep) {   // φ(t) = φ0 + t·sweep (degrees, SVG sense)
  const ph = (t) => (phi0 + t * sweep) * RAD;
  const at = (t) => [L[0] + r * Math.cos(ph(t)), L[1] + r * Math.sin(ph(t))];
  const tan = (t) => { const s = Math.sign(sweep) || 1; return [-Math.sin(ph(t)) * s, Math.cos(ph(t)) * s]; };
  // two half arcs: an arc whose rounded end points meet (a full ring) would not be drawn at all
  const d = (t0, t1) => { const a = at(t0), m = at((t0 + t1) / 2), b = at(t1); const sw = sweep > 0 ? 1 : 0; return `M${r3(a[0])} ${r3(a[1])}A${r3(r)} ${r3(r)} 0 0 ${sw} ${r3(m[0])} ${r3(m[1])}A${r3(r)} ${r3(r)} 0 0 ${sw} ${r3(b[0])} ${r3(b[1])}`; };
  return { kind: 'a', L, r, phi0, sweep, at, tan, d };
}
function segTrack(A, Bp) { const u = unit(sub(Bp, A)); return { kind: 's', at: (t) => [A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t], tan: () => u, d: (t0, t1) => `M${r3(A[0] + (Bp[0] - A[0]) * t0)} ${r3(A[1] + (Bp[1] - A[1]) * t0)}L${r3(A[0] + (Bp[0] - A[0]) * t1)} ${r3(A[1] + (Bp[1] - A[1]) * t1)}` }; }
/** Arc-length table of a track on [t0, t1]: tAt(p ∈ [0, 1]) → t; lenTo(t) → length from t0. */
function lengthTable(tr, t0, t1, n = 96) {
  const ts = [t0], ls = [0]; let prev = tr.at(t0), acc = 0;
  for (let i = 1; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; const p = tr.at(t); acc += dist(prev, p); ts.push(t); ls.push(acc); prev = p; }
  const tAt = (p) => { const Lq = Math.max(0, Math.min(1, p)) * acc; let i = 1; while (i < n && ls[i] < Lq) i++; const f = (Lq - ls[i - 1]) / ((ls[i] - ls[i - 1]) || 1); return ts[i - 1] + (ts[i] - ts[i - 1]) * f; };
  const lenAt = (t) => { const u = Math.max(t0, Math.min(t1, t)); let i = 1; while (i < n && ts[i] < u) i++; const f = (u - ts[i - 1]) / ((ts[i] - ts[i - 1]) || 1); return ls[i - 1] + (ls[i] - ls[i - 1]) * f; };
  return { total: acc, tAt, lenAt };
}
const trackLen = (tr, a, b) => lengthTable(tr, a, b, 48).total;
/** Pieces of a track on [t0, t1] outside every box (each ≥ 1.5 px long): sampled, then refined by bisection. */
function trackPieces(tr, t0, t1, boxes) {
  const n = 160; const inside = (t) => { const p = tr.at(t); return boxes.some((b) => inBox(b, p)); };
  const out = []; let start = inside(t0) ? null : t0; let prevT = t0, prevIn = start === null;
  for (let i = 1; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n; const inn = inside(t);
    if (inn !== prevIn) { let a = prevT, b = t; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (inside(m) === prevIn) a = m; else b = m; } const edge = (a + b) / 2;
      if (inn) { out.push([start, edge]); start = null; } else start = edge; }
    prevT = t; prevIn = inn;
  }
  if (start !== null) out.push([start, t1]);
  return out.filter(([a, b]) => lengthTable(tr, a, b, 8).total >= 1.5);
}
/** Draw a stroked track piece: an exact path, registered through S._reg as a polyline (the crossing audit). */
function strokeTrack(S, layer, tr, t0, t1, cls, attrs = '') {
  const n = Math.max(4, Math.ceil(lengthTable(tr, t0, t1, 8).total / 2)); const segs = []; let p = tr.at(t0);
  for (let i = 1; i <= n; i++) { const q = tr.at(t0 + ((t1 - t0) * i) / n); segs.push([p[0], p[1], q[0], q[1]]); p = q; }
  const k = S._reg(segs, cls); S.add(layer, `<path class="${cls}" data-k="${k}" d="${tr.d(t0, t1)}"${attrs}/>`); return { k, segs, d: tr.d(t0, t1) };
}
/** A circle drawn as arcs outside every box (the keyboard ring must never touch a label, DESIGN §4.7). */
function brokenRing(S, layer, cx, cy, r, boxes, cls) {
  const tr = arcTrack([cx, cy], r, -90, 360); const ps = trackPieces(tr, 0, 1, boxes);
  // unbroken: one circle; else the pieces that meet at 12 o'clock join into one arc, so no seam is drawn there
  if (ps.length === 1 && ps[0][0] < 1e-6 && ps[0][1] > 1 - 1e-6) { S.circle(layer, cx, cy, r, cls); return; }
  if (ps.length > 1 && ps[0][0] < 1e-6 && ps[ps.length - 1][1] > 1 - 1e-6) { const a = ps.pop()[0]; const b = ps.shift()[1]; const tw = arcTrack([cx, cy], r, -90 + 360 * a, 360 * (1 - a + b)); strokeTrack(S, layer, tw, 0, 1, cls); }
  for (const [a, b] of ps) strokeTrack(S, layer, tr, a, b, cls);
}
/** The closest point to p inside the cone {A + k·u : angle(u, v) ≤ a, k ≥ 0} (v a unit axis). */
function projCone(p, A, v, a) {
  const w = sub(p, A); const L = len(w); if (L < 1e-9 || dot2(w, v) / L >= Math.cos(a * RAD) - 1e-12) return p;
  let best = A, bd = Infinity;
  for (const sg of [1, -1]) { const r = rot(v, sg * a); const k = Math.max(0, dot2(w, r)); const q = add(A, mul(r, k)); const d = dist(q, p); if (d < bd) { bd = d; best = q; } }
  return best;
}

/* =============================================================================================
   Geometry (F3). Centre (pad + s/2); node ring ρ = 0.32 s; node radius ν 11 / 9.5 and numeral 10.5 / 10 px at the
   two reference sizes (324, 270). rT: the radius a thread starts from and its arrow tip touches (outer edge of the
   node's 1 px stroke).
   ============================================================================================= */
function geometry(s, h = s) {
  const pad = 1, W = s + 2 * pad, H = h + 2 * pad, big = s >= 297; const nu = big ? 11 : 9.5;
  const w = K.frame.wheelSetting(c, st.style);   // I2: the direction the charts beside it read (records T-DIR's expectation)
  const f = K.frame.circle('count', { cx: pad + s / 2, cy: pad + s / 2, direction: w.direction, name: 'count' });
  const rho = 0.32 * s; const N = [null]; for (let k = 1; k <= 12; k++) N.push(f.pt(k, rho));
  return { s, h, pad, W, H, f, C: [f.cx, f.cy], rho, nu, rT: nu + 0.5, nf: big ? 10.5 : 10, N, dir: w.direction };
}
/** Arrowhead [length, width] by stroke weight (rule 5). */
const HEAD = { 1: [5, 3], 1.5: [6, 4], 2: [6.5, 4.5] };
const DOT_R = 3, DOT_SW = 1.5, DOT_GAP = DOT_R + DOT_SW / 2;   // the follow dot: a knock-out bead, r 3 with a 1.5 px accent rim; its own thread is broken at that rim
const TOK_CLEAR = 6, KEY_CLEAR = 8;   // a word or key line keeps ≥ 6 px from every graha token (the key asks for 8 first)

/* =============================================================================================
   Occupant regions: the slot square ∩ {(p − C)·u ≥ r_in} ∩ the ±15° wedge of node k (rays 2 px inward); convex, so
   chart.js pack() and verify() apply unchanged. Tokens: 600 10 px abbreviations, no markers (the D1 chart beside it
   carries R / C / dignity); the lagna lord underlined as in every chart. Every token reserves the selection pill's
   3.5 px on both sides (the packer is told all are selected), so selecting a graha never moves a label.
   ============================================================================================= */
/** The selection pill (and the hover outline) around a token: chart.js's 0.98 em above the baseline, raised to 1.05 em
    so its top clears the token's em box as a 1x raster snaps it (the box's top lands up to 0.5 px higher at 1x); 0.4 em
    below. The packer reserves chart.js's slot (0.98 em up); the 0.7 px over it stays 1 px clear of the em box of a row
    above (rows pitch 14). */
const PILL_UP = 10 * 1.05, PILL_DN = 10 * 0.4;
const ZW = { k: 'web', ab: 10, dg: 0, mk: 7, sn: 10, row: 14, gap: 0, minGap: 0, ngap: 4, nminGap: 3, details: ['none'], marks: '' };
const LL_Y = 2.5, LL_W = 1.5;   // chart.js lagna-lord rule: 1.5 px, centred 2.5 px under the baseline
const BLOCK_GAP = 14;           // slot gap between two nodes' blocks on a shared row band
/* Leaders (rule 7): from the rim + 1 (a lord at home: 1.5 px beyond its loop's apex at ν + 10) to LEAD_GAP short of
   the occupant block, ≥ LEAD_MIN long. */
const LEAD_GAP = 2, LEAD_MIN = 3.5;
const leadFrom = (nu, onRay) => (onRay ? nu + 3 + 7 + 1.5 : nu + 1.5);   // a loop left on the ray: the leader starts beyond its apex
function clipHalf(poly, C, n, d) {   // keep (p − C)·n ≥ d (Sutherland–Hodgman, one plane)
  const val = (p) => (p[0] - C[0]) * n[0] + (p[1] - C[1]) * n[1] - d; const out = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; const va = val(a), vb = val(b);
    if (va >= 0) out.push(a); if ((va >= 0) !== (vb >= 0)) { const t = va / (va - vb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}
function region(G, k, rIn, half = 15) {
  const th = G.f.theta(k) * RAD; const u = [Math.cos(th), Math.sin(th)]; const { pad, s, h, C } = G;
  let poly = [[pad, pad], [pad + s, pad], [pad + s, pad + h], [pad, pad + h]];
  poly = clipHalf(poly, C, u, rIn);
  for (const sg of [1, -1]) { const a = th + sg * half * RAD; poly = clipHalf(poly, C, [sg * Math.sin(a), -sg * Math.cos(a)], 2); }
  const ins = Math.max(3, 0.012 * s); const ys = poly.map((p) => p[1]);
  return { poly, anchor: add(C, mul(u, rIn + 7)), inset: ins, ymin: Math.min(...ys) + ins, ymax: Math.max(...ys) - ins, avoid: [], agaps: [ZW.ngap, ZW.nminGap] };
}
function blockRegion(G, k, toks, loop, avoid) {
  const { N, C, nu, rho, pad, s, h: fh } = G; const u = unit(sub(N[k], C)); const n = toks.length; if (!n) return null;
  // the block keeps room on its ray for the leader (rule 7): ≥ 3.5 px of leader between the rim (or a loop's apex)
  // and the block's 2 px gap
  const R0 = rho + nu + 4; const rNode = leadFrom(nu, !!(loop && loop.onRay)) + LEAD_GAP + LEAD_MIN; const loopC = loop ? loop.Lc : null;
  const widths = toks.map((t) => J.tw(t.abbr, `600 ${ZW.ab}px Inter`) + 2 * K.SEL_PAD); const ll = toks.some((t) => t.ll) ? 1 : 0; let best = null;
  for (let r = 1; r <= Math.min(3, n); r++) {
    const per = Math.ceil(n / r); let j = 0; const rowW = [];
    for (let i = 0; i < r; i++) { const cnt = Math.min(per, n - j - (r - i - 1)); rowW.push(widths.slice(j, j + cnt).reduce((a, b) => a + b, 0) + ZW.gap * (cnt - 1)); j += cnt; }
    const W = Math.max(...rowW) + 2, H = r * ZW.row + (r > 1 ? ll * (r - 1) : 0) + 2;
    for (let d = nu; d < nu + 140; d += 0.5) {
      const c0 = add(N[k], mul(u, d)); const b = [c0[0] - W / 2, c0[1] - H / 2, c0[0] + W / 2, c0[1] + H / 2];
      if (b[0] < pad + 3 || b[1] < pad + 3 || b[2] > pad + s - 3 || b[3] > pad + fh - 3) break;
      if (boxDist(b, C) < R0 || boxDist(b, N[k]) < rNode || (loopC && boxDist(b, loopC) < 7 + 3)) continue;
      // another node's block: ≥ 14 px of slot apart along a shared row band (twice the 7 px pitch inside a block, so two
      // blocks never read as one line), or ≥ 3 px apart vertically
      if (avoid.some((q) => boxHit([q[0] - BLOCK_GAP, q[1] - 3, q[2] + BLOCK_GAP, q[3] + 3], b))) continue;
      let near = false; for (let m = 1; m <= 12; m++) if (m !== k && boxDist(b, N[m]) < nu + 4) near = true; if (near) continue;
      if (!best || d < best.d - 4) best = { r, d, b }; break;
    }
  }
  if (!best) return null; const b = best.b;
  return { poly: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], anchor: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], inset: 0, ymin: b[1], ymax: b[3], avoid: [], agaps: [ZW.ngap, ZW.nminGap], rows: best.r };
}
/** chart.js renderRows' placement, kept as data: each token's reserved slot (pill extent), text x and baseline. */
function placeRows(Lp, anchorX, house) {
  const out = [];
  for (const row of Lp.rows) {
    const total = row.items.reduce((a, it) => a + it.w, 0) + Lp.gap * (row.items.length - 1);
    const cx = Math.min(Math.max(anchorX, row.iv[0] + total / 2), row.iv[1] - total / 2);
    let x = Math.round(cx - total / 2);
    if (x + total > row.iv[1] + 1e-6) x = Math.floor(row.iv[1] - total);
    if (x < row.iv[0] - 1e-6) x = Math.ceil(row.iv[0]);
    if (x + total > row.iv[1] + 1e-6) x = Math.max(row.iv[0], Math.min(cx - total / 2, row.iv[1] - total));
    const base = J.snapBase(row.y0 + ZW.row / 2 + 0.364 * ZW.ab);
    for (const it of row.items) {
      const t = it.t; const wa = J.tw(t.abbr, `600 ${ZW.ab}px Inter`);
      out.push({ id: t.id, abbr: t.abbr, house, as: t.as, ll: t.ll, x0: x, w: it.w, xt: x + K.SEL_PAD, wa, base,
        slot: [x, base - ZW.ab * 0.98, x + it.w, base + Math.max(PILL_DN, t.ll ? LL_Y + LL_W / 2 : 0)] });
      x += it.w + Lp.gap;
    }
  }
  return out;
}

/* =============================================================================================
   Static layout (independent of focus, follow, hover and the keyboard cursor; cached per size): numerals, occupants,
   the corner key, threads (base → fan → aim), arrowheads by weight, exchange chips and count tags.
   ============================================================================================= */
const LAYOUT = new Map();
const layKey = (G) => `${G.s}|${G.h}|${G.dir}`;
const layoutOf = (G) => { const k = layKey(G); if (!LAYOUT.has(k)) LAYOUT.set(k, computeLayout(G)); return LAYOUT.get(k); };
const rimPt = (G, k, deg, r = G.rT) => [G.N[k][0] + r * Math.cos(deg * RAD), G.N[k][1] + r * Math.sin(deg * RAD)];
const angAt = (G, k, p) => Math.atan2(p[1] - G.N[k][1], p[0] - G.N[k][0]) / RAD;
const NUMF = (G) => `600 ${G.nf}px Inter`;
const TAGF = '600 10px Inter', CHIPF = TAGF, CAPF = '400 10px Inter';   // words on threads: 600 10 px --text-2 (I4), a graha token's 10 px is --text-1
const TAG_H = 14, CHIP_H = 14;   // I4: the count tag grows to 16 × 14 (wider for two digits); the chip is as tall
const TOKF = `600 ${10}px Inter`;   // graha tokens (ZW.ab)
const FIG_H = 0.727;   // Inter's figure height (= its cap height, 1490 / 2048 em): the numerals' ink
function computeLayout(G) {
  const { N, nu, rT, C, s, pad } = G; const fh = G.h; const Z = new K.Scene(ID, G.W, G.H);   // scratch scene: boxes only
  const L = { nums: [], toks: [], T: [null], chips: [], tags: [], geo: {}, blocks: [], leads: [] };
  for (let k = 1; k <= 12; k++) { const t = Z.text('text', N[k][0], N[k][1], [[String(k), NUMF(G)]], 'bw-num', { anchor: 'middle', vc: true }); L.nums.push({ k, box: t.box }); }

  /* --- threads --- */
  const T = L.T; const V = { endMoveMaxDeg: 0, ctrlAimMovePx: 0, specDevMaxPx: 0, fanShort: 0, rules: 'fan ≤ 55° (75° between neighbours), sep 6 px, min 4 px; control = Q + mean move, cone-projected (tip 25°, start 60°); heads 5×3 / 6×4 / 6.5×4.5' };
  const clearOfRims = (tr, X, Y) => { for (let i = 1; i < 48; i++) { const p = tr.at(i / 48); if (dist(p, N[X]) < rT - 0.3 || dist(p, N[Y]) < rT - 0.3) return false; } return true; };
  const clearOfNodes = (tr, X, Y) => { for (let i = 0; i <= 64; i++) { const p = tr.at(i / 64); for (let k = 1; k <= 12; k++) if (k !== X && k !== Y && dist(p, N[k]) < nu + 2) return false; } return true; };
  for (const row of ROWS) {
    const X = row.h, Y = row.lordHouse; const t = { X, Y, row, lord: row.lord };
    if (X === Y) {   // own house: a loop of radius 7 outside the node (placed once the other threads have their ends)
      Object.assign(t, { loop: true, ex: false, r: 7 });
    } else {
      const it = exItem(X, Y); const ex = !!it; const d = Math.min(Math.abs(X - Y), 12 - Math.abs(X - Y)); const kap = d >= 4 ? 0.55 : 0.25;
      const P0 = N[X], P2 = N[Y]; const M = mul(add(P0, P2), 0.5); const Q = add(M, mul(sub(C, M), kap));
      const off = ex ? mul(perp(unit(sub(P2, P0))), 3.5) : [0, 0]; const cc = quad(add(P0, off), add(Q, off), add(P2, off));
      const u0 = root((u) => dist(cc.at(u), N[X]) - rT, 0, 0.5), u1 = root((u) => dist(cc.at(u), N[Y]) - rT, 0.5, 1);
      const Sp = cc.at(u0), Ep = cc.at(u1), Qs = cc.ctl(u0, u1);
      Object.assign(t, { ex, item: it, kap, adj: d === 1 && !ex, spec: quad(Sp, Qs, Ep), Q0: Qs, S0: Sp, E0: Ep, angS: angAt(G, X, Sp), angE: angAt(G, Y, Ep), tS: 0, tTip: 1 });
      t.S = Sp; t.E = Ep; t.Q = Qs; t.tr = t.spec;
    }
    T.push(t);
  }
    // fan (rule 2): slots in the circular order of the partner node, a 6 px chord apart
  const sep = (2 * Math.asin(3 / rT)) / RAD; const M360 = K.frame.mod360; const want = new Map();
  for (let k = 1; k <= 12; k++) {
    const out = Math.atan2(N[k][1] - C[1], N[k][0] - C[0]) / RAD; const rel = (deg) => M360(deg - out); const relP = (p) => rel(angAt(G, k, p));
    const items = [];
    for (const t of T.slice(1)) { if (t.loop) continue;
      if (t.Y === k) items.push({ t, end: 'e', cur: rel(t.angE), lon: t.adj ? relP(N[t.X]) : rel(t.angE), key: relP(N[t.X]) });
      if (t.X === k) items.push({ t, end: 's', cur: rel(t.angS), lon: t.adj ? relP(N[t.Y]) : rel(t.angS), key: relP(N[t.Y]) + (t.ex ? 0.5 : 0) }); }
    if (!items.length) continue;
    const slots = K.ring.spreadRingLabels(items, sep).map((q) => q.lon + q.moved).sort((a, b) => a - b);
    items.sort((a, b) => a.key - b.key || a.lon - b.lon).forEach((it, i) => { const lim = it.t.adj ? 75 : 55; const mv = Math.max(-lim, Math.min(lim, K.frame.sdiff(slots[i], it.cur)));
      const w = want.get(it.t) || { s: it.t.angS, e: it.t.angE }; w[it.end] = (it.end === 's' ? it.t.angS : it.t.angE) + mv; want.set(it.t, w); });
  }
  // each thread takes the largest share of its two moves for which the aimed curve (rule 3) stays clear of both rims
  // and of every other node and keeps its head within 30° of f(X)'s centre
  const aimOf = (t, tr) => { const tip = tr.at(1); const tb = root((u) => 6.5 - dist(tr.at(u), tip), 0, 1); return angBetween(sub(tip, tr.at(tb)), sub(N[t.Y], tip)); };
  for (const [t, w] of want) {
    let done = false;
    for (const fr of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0]) {
      const aS = t.angS + K.frame.sdiff(w.s, t.angS) * fr, aE = t.angE + K.frame.sdiff(w.e, t.angE) * fr; const S1 = rimPt(G, t.X, aS), E1 = rimPt(G, t.Y, aE);
      const Qm = add(t.Q0, mul(add(sub(S1, t.S0), sub(E1, t.E0)), 0.5));
      let Q1 = Qm; for (let i = 0; i < 60; i++) { const q0 = Q1; Q1 = projCone(Q1, E1, unit(sub(E1, N[t.Y])), 25); Q1 = projCone(Q1, S1, unit(sub(S1, N[t.X])), 60); if (dist(Q1, q0) < 1e-7) break; }
      if (dist(Q1, S1) < 2 || dist(Q1, E1) < 2) continue;
      const tr = quad(S1, Q1, E1);
      if (fr && (!clearOfRims(tr, t.X, t.Y) || !clearOfNodes(tr, t.X, t.Y) || aimOf(t, tr) > 30)) continue;
      if (fr < 1) V.fanShort++;
      V.endMoveMaxDeg = Math.max(V.endMoveMaxDeg, r3(Math.abs(K.frame.sdiff(aS, t.angS))), r3(Math.abs(K.frame.sdiff(aE, t.angE))));
      V.ctrlAimMovePx = Math.max(V.ctrlAimMovePx, r3(dist(Q1, Qm)));
      t.S = S1; t.E = E1; t.Q = Q1; t.tr = tr; t.fr = fr; done = true; break;
    }
    if (!done) { t.fr = 0; }
  }
  // loops (a lord at home): a circle of r 7 whose centre is ν + 3 from the node's, leaving and re-entering on the rim.
  // It turns 40–60° off the node's outward ray (that ray carries the occupants' leader, and a loop on it reads as one
  // mark with it; 55° first, on the side farther across the rows from the occupant block), to the first side where its rim arc keeps ≥ 15° from every thread end on that rim and the loop ≥ 2.5
  // px from every other thread and node; with no such side it stays on the ray (the leader then starts beyond it)
  const LOOP = new Map(); V.loops = [];
  const others = T.slice(1).filter((q) => !q.loop).map((q) => ({ q, pts: [...Array(65).keys()].map((i) => q.tr.at(i / 64)) }));
  for (const t of T.slice(1)) { if (!t.loop) continue; const X = t.X; const out = Math.atan2(N[X][1] - C[1], N[X][0] - C[0]) / RAD; const dd = nu + 3, r = 7;
    const gam = Math.acos((dd * dd + rT * rT - r * r) / (2 * dd * rT)) / RAD;   // half the rim arc the loop's two ends span
    const ends = others.filter((o) => o.q.X === X || o.q.Y === X).map((o) => angAt(G, X, o.q.X === X ? o.q.tr.at(0) : o.q.tr.at(1)));
    const fits = (a) => { const u = [Math.cos(a * RAD), Math.sin(a * RAD)]; const Lc = add(N[X], mul(u, dd));
      if (ends.some((e) => Math.abs(K.frame.sdiff(e, a)) < gam + 15)) return null;
      for (let k = 1; k <= 12; k++) if (k !== X && dist(Lc, N[k]) < nu + r + 2.5) return null;
      if (Lc[0] - r < pad + 3 || Lc[1] - r < pad + 3 || Lc[0] + r > pad + s - 3 || Lc[1] + r > pad + fh - 3) return null;
      for (const o of others) for (const p of o.pts) if (Math.abs(dist(p, Lc) - r) < 2.5 && dist(p, N[X]) > rT + 1) return null;
      return { u, Lc }; };
    // of the two sides, the one farther (across the rows) from where the occupant block hangs: blocks are rows of
    // tokens, wider than tall
    const P = add(N[X], mul(unit(sub(N[X], C)), nu + 16)); let a = out, f = null;
    for (const off of [55, 50, 60, 45, 40]) { const cands = [off, -off].map((o) => ({ a: out + o, f: fits(out + o) })).filter((q) => q.f);
      if (!cands.length) continue; const sep = (q) => 2 * Math.abs(q.f.Lc[1] - P[1]) + 0.5 * Math.abs(q.f.Lc[0] - P[0]);
      const q = cands.reduce((x, y) => (sep(y) > sep(x) + 0.5 ? y : x)); a = q.a; f = q.f; break; }
    const u = f ? f.u : unit(sub(N[X], C)); const Lc = f ? f.Lc : add(N[X], mul(u, dd));
    const al = Math.acos((dd * dd + r * r - rT * rT) / (2 * dd * r)) / RAD; const beta = Math.atan2(-u[1], -u[0]) / RAD;
    Object.assign(t, { tr: arcTrack(Lc, r, beta + al, 360 - 2 * al), tS: 0, tTip: 1, sweepDeg: 360 - 2 * al, r });
    LOOP.set(X, { Lc, onRay: !f }); V.loops.push({ X, offRayDeg: r3(K.frame.sdiff(a, out)) }); }
  // occupants (OV1), packed outside each node (after the threads: a lord at home's loop is placed first, and the
  // block keeps clear of it)
  const A = { chart: c.input.name, key: 'Bhāveśa', style: 'web', s, regions: [], drawn: [], chips: 0, numerals: [], numClear: [] }; L.wedgeFallback = [];
  for (const row of ROWS) {
    const k = row.h; const rIn = G.rho + nu + (row.ownHouse ? 14 : 4);
    // sel: true for every token reserves the pill (the packer widens and pitches as for a selected graha)
    // the generator's order (by degree in sign, the Lagna first); the token is K.label's (Devanagari under ?labels=hi)
    const toks = row.occupants.map((id) => ({ id, abbr: LBL.graha(id), as: id === 'As', sel: true, ll: id === LAGNA_LORD, mk: '', arrow: null }));
    // the region: a block of rows (1–3) slid out along node k's radial ray to the first place where it clears the
    // ring band (r ≥ ρ + ν + 4), the node and its loop, the frame and the labels already placed; fewer rows win unless
    // more rows sit ≥ 4 px nearer. Falls back to the whole wedge (±15°) if no block fits.
    const avoid = L.toks.map((q) => q.slot);
    let R = blockRegion(G, k, toks, LOOP.get(k) || null, avoid), Lp = R ? J.pack(R, toks, ZW) : null;
    if (!Lp || Lp.more) { R = region(G, k, rIn); R.avoid = avoid.map((q) => [q[0] - BLOCK_GAP, q[1] - 3, q[2] + BLOCK_GAP, q[3] + 3]); Lp = J.pack(R, toks, ZW); if (toks.length) L.wedgeFallback.push(k); }
    const items = placeRows(Lp, R.anchor[0], k);
    for (const it of items) { const t = Z.text('text', it.xt, it.base, [[it.abbr, TOKF]], 'bw-tk'); it.box = t.box; L.toks.push(it); }
    if (items.length && !L.wedgeFallback.includes(k)) L.blocks.push({ k, onRay: !!(LOOP.get(k) && LOOP.get(k).onRay), b: [R.poly[0][0], R.poly[0][1], R.poly[2][0], R.poly[2][1]] });
    A.regions.push({ poly: R.poly, avoid: [], ids: toks.map((t) => t.id), boxes: items.map((it) => ({ id: it.id, x0: it.slot[0], x1: it.slot[2], y0: it.slot[1], y1: it.slot[3] })) });
    for (const it of items) A.drawn.push(it.id); if (Lp.more) { A.chips += Lp.more; A.drawn.push(...toks.slice(toks.length - Lp.more).map((t) => `(${t.id})`)); }
  }
  L.audit = A;   // how far each drawn thread departs from its spec curve (same parameter): reported, the amendment's evidence
  V.threads = [];
  for (const t of T.slice(1)) { if (t.loop) continue; let m = 0; for (let i = 0; i <= 32; i++) m = Math.max(m, dist(t.tr.at(i / 32), t.spec.at(i / 32))); t.specDev = m; V.specDevMaxPx = Math.max(V.specDevMaxPx, r3(m));
    V.threads.push({ X: t.X, Y: t.Y, specDevPx: r3(m), moveS: r3(K.frame.sdiff(angAt(G, t.X, t.tr.at(0)), t.angS)), moveE: r3(K.frame.sdiff(angAt(G, t.Y, t.tr.at(1)), t.angE)), share: t.fr }); }
  // arrowheads by weight (rule 5): tip on f(X)'s rim, base a straight chord of the head's length from the tip
  for (const t of T.slice(1)) {
    const tip = t.tr.at(t.tTip); t.heads = {};
    for (const wt of [1, 1.5, 2]) {
      const [hl, hw] = HEAD[wt];
      const tBase = t.loop ? 1 - ((2 * Math.asin(hl / (2 * t.r))) / RAD) / t.sweepDeg : root((u) => hl - dist(t.tr.at(u), tip), 0, 1);
      // the stroke ends 4 px from the tip under every head (1 px into the smallest), so a thread's path never changes
      // with its weight; only the head grows
      const tEnd = t.loop ? 1 - ((2 * Math.asin(4 / (2 * t.r))) / RAD) / t.sweepDeg : root((u) => 4 - dist(t.tr.at(u), tip), 0, 1);
      const bc = t.tr.at(tBase); const ax = unit(sub(tip, bc)); const nn = perp(ax); const tri = [tip, add(bc, mul(nn, hw / 2)), add(bc, mul(nn, -hw / 2))];
      const xs = tri.map((p) => p[0]), ys = tri.map((p) => p[1]);
      t.heads[wt] = { tBase, tEnd, tri, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], aim: t.loop ? null : angBetween(ax, sub(N[t.Y], tip)) };
    }
  }
  V.aimTipMax = Math.max(0, ...T.slice(1).filter((t) => !t.loop).map((t) => r3(Math.max(t.heads[1].aim, t.heads[2].aim))));
  V.aimStartMax = Math.max(0, ...T.slice(1).filter((t) => !t.loop).map((t) => r3(angBetween(sub(t.tr.at(0.02), t.tr.at(0)), sub(t.tr.at(0), N[t.X])))));
  // ends on each rim (rule 2): pairwise chord ≥ 4 px
  V.fanMinChord = Infinity;
  for (let k = 1; k <= 12; k++) { const ends = [];
    for (const t of T.slice(1)) { if (t.loop) continue; if (t.Y === k) ends.push(t.tr.at(1)); if (t.X === k) ends.push(t.tr.at(0)); }
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) V.fanMinChord = Math.min(V.fanMinChord, dist(ends[i], ends[j])); }
  V.fanMinChord = r3(V.fanMinChord);
  L.geo = V;

  /* --- words on threads (rule 7): exchange chips, then count tags. A word reads as the label of the mark nearest to
     it, so every placement keeps ≥ 6 px from every graha token and is held to its own mark: on its thread (the thread
     runs through it), beside its pair with the pair ≥ 2 px nearer than any other thread, or (a count tag) touching its
     own node X's rim with X its nearest node. */
  const heads = T.slice(1).map((t) => t.heads[2].box);
  const samples = T.slice(1).map((t) => { const out = []; for (let i = 0; i <= 128; i++) out.push(t.tr.at(t.tS + ((t.tTip - t.tS) * i) / 128));
    const xs = out.map((p) => p[0]), ys = out.map((p) => p[1]); return { t, out, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
  L.samples = samples;
  // leaders (rule 7): node k's radial ray from leadFrom to LEAD_GAP short of its block; a leader any thread comes
  // within 1.5 px of is not drawn (the block's place on the ray still ties it to its node)
  L.leadSkipped = [];
  for (const q of L.blocks) { const u = unit(sub(N[q.k], C)); const a = leadFrom(nu, q.onRay);
    let tin = -Infinity, tout = Infinity;   // the ray N + u·t enters the block's box at t = tin (slabs)
    for (const ax of [0, 1]) { if (Math.abs(u[ax]) < 1e-12) { if (N[q.k][ax] < q.b[ax] || N[q.k][ax] > q.b[ax + 2]) tin = Infinity; continue; }
      const t1 = (q.b[ax] - N[q.k][ax]) / u[ax], t2 = (q.b[ax + 2] - N[q.k][ax]) / u[ax]; tin = Math.max(tin, Math.min(t1, t2)); tout = Math.min(tout, Math.max(t1, t2)); }
    const z = tin - LEAD_GAP; if (!(tin <= tout) || !isFinite(z) || z - a < LEAD_MIN - 1e-6) { L.leadSkipped.push(`${q.k}: no room (${r3(z - a)} px)`); continue; }
    const p0 = add(N[q.k], mul(u, a)), p1 = add(N[q.k], mul(u, z)); const seg = [p0, p1];
    let dMin = Infinity; for (const x of samples) { if (!boxHit(grow(x.bb, 3), [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])])) continue; for (const p of x.out) dMin = Math.min(dMin, segDist(seg, p)); }
    if (dMin < 1.5) { L.leadSkipped.push(`${q.k}: a thread ${r3(dMin)} px from it`); continue; }
    L.leads.push({ k: q.k, p0, p1, len: z - a }); }
  /** A box's distance to the nearest leader. */
  const leadGap = (b) => Math.min(Infinity, ...L.leads.map((q) => segBoxDist([q.p0, q.p1], b)));
  L.leadGap = leadGap;
  const numBoxes = L.nums.map((q) => q.box);
  const tokBoxes = L.toks.map((q) => q.box).concat(L.toks.filter((q) => q.ll).map(llBox)); L.tokBoxes = tokBoxes;
  const placed = [];
  const inFrame = (b) => b[0] >= pad + 3 && b[1] >= pad + 3 && b[2] <= pad + s - 3 && b[3] <= pad + fh - 3;
  const nodeClear = (b, except) => { for (let k = 1; k <= 12; k++) if (k !== except && boxDist(b, N[k]) < nu + 4) return false; return true; };
  /** A box's distance to the nearest of pts (= the least boxDist: sqrt is monotone and correctly rounded). */
  const dTo = (b, pts) => { let m = Infinity; for (const p of pts) { const x = Math.max(b[0] - p[0], 0, p[0] - b[2]), y = Math.max(b[1] - p[1], 0, p[1] - b[3]); const d = x * x + y * y; if (d < m) m = d; } return Math.sqrt(m); };
  const ownPts = (ts) => ts.flatMap((t) => samples.find((x) => x.t === t).out);
  /** A box's distance to its own threads and to the nearest other thread (threads more than `far` px away are skipped). */
  const near = (b, own, far = 40) => { let dOwn = Infinity, dOther = Infinity, other = null;
    for (const q of samples) { const isOwn = own.includes(q.t); if (!isOwn && !boxHit(grow(q.bb, far), b)) continue;
      const d = dTo(b, q.out); if (isOwn) dOwn = Math.min(dOwn, d); else if (d < dOther) { dOther = d; other = q.t; } }
    return { dOwn, dOther, other, margin: dOther - dOwn }; };
  const tokGap = (b) => Math.min(...tokBoxes.map((q) => boxGap(q, b)));
  // every thread's samples in 8 px cells (first paint, perf): a point within far px of a box lies in a cell that
  // grow(box, far) overlaps, so a query reads those cells only
  const GRID = 8, cellOf = new Map(), sIdx = new Map(samples.map((q, i) => [q.t, i])); const ck = (cx, cy) => (cx + 64) * 4096 + (cy + 64);
  samples.forEach((q, i) => { for (const p of q.out) { const k = ck(Math.floor(p[0] / GRID), Math.floor(p[1] / GRID)); let c = cellOf.get(k); if (!c) cellOf.set(k, (c = [])); c.push(p, i); } });
  /** The nearest point of a thread that is not one of `own`, when one is within `far` px of box b (else Infinity). */
  const otherWithin = (b, own, far) => { const oi = own.map((t) => sIdx.get(t)); let m = Infinity;
    const x1 = Math.floor((b[2] + far) / GRID), y0 = Math.floor((b[1] - far) / GRID), y1 = Math.floor((b[3] + far) / GRID);
    for (let cx = Math.floor((b[0] - far) / GRID); cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const c = cellOf.get(ck(cx, cy)); if (!c) continue;
      for (let j = 0; j < c.length; j += 2) { if (oi.includes(c[j + 1])) continue; const d = boxDist(b, c[j]); if (d < m) m = d; } }
    return m < far ? m : Infinity; };
  const heads1 = heads.map((h) => grow(h, 1)), nums2 = numBoxes.map((p) => grow(p, 2));
  const tokOk = (b) => tokBoxes.every((q) => boxGap(q, b) >= TOK_CLEAR), leadOk = (b) => L.leads.every((q) => segBoxDist([q.p0, q.p1], b) >= 2.5);
  // (o.dOther 0: no clearance from other threads is asked here; the caller holds its own margin)
  const clearOf = (b, own, o = {}) => inFrame(b) && nodeClear(b, o.except) && !heads1.some((h) => boxHit(h, b)) && placed.every((p) => boxGap(p.b, b) >= 4)
    && !nums2.some((p) => boxHit(p, b)) && tokOk(b) && leadOk(b) && (o.dOther === 0 || otherWithin(b, own, 4) >= (o.dOther ?? 2.5));
  // visible stroke of thread t outside box b, before (tail side) and after it (to the tip, the head included)
  const sides = (t, b) => { const n = 96; let first = null, last = null; for (let i = 0; i <= n; i++) { const u = t.tS + ((t.tTip - t.tS) * i) / n; if (inBox(b, t.tr.at(u))) { if (first === null) first = u; last = u; } }
    if (first === null) return null; return { before: trackLen(t.tr, t.tS, first), after: trackLen(t.tr, last, t.tTip), cut: trackLen(t.tr, first, last) }; };
  // a word by X's thread belongs to X: ν + 8 from every other node centre and X its nearest node
  const nodeOwn = (b, X) => { const dX = boxDist(b, N[X]); for (let k = 1; k <= 12; k++) if (k !== X && (boxDist(b, N[k]) < nu + 8 || boxDist(b, N[k]) < dX)) return false; return true; };
  const exDone = new Set(); L.chipless = [];
  // beside a thread or a pair (ts), q 0.3–0.7 nearest 0.5 along mid(q), 5.5–7.5 px off the nearer strand (outside the
  // follow dot's 3.75 px rim, so it never yields), the strands ≥ 2 px nearer than any other thread.
  // Pruned (first paint, perf): a box moved d px is at most d px nearer any point, so the walk out from the strands
  // jumps straight to the first 0.25 px step that can reach 5.5 px; only threads within 10 px can break the 2 px
  // margin of a box ≤ 7.5 px from its strands; a q farther from 0.5 than the best so far cannot win. A candidate that
  // fails "X nearest" or the 2 px margin by more than the walk can make up says how many more steps fail the same way
  // (round 3, first paint: each step moves the box δ = 0.25 px, every distance it is tested by changes ≤ δ, so the
  // margin dX − dk or 2 − (dOther − g) shrinks ≤ 2δ a step): those are not tested again, and when g cannot pass 7.5 on
  // them (it too changes ≤ δ a step) the walk goes straight past them: it ends where it ended, with the same candidate.
  //   nodeX (a count tag): X its nearest node, so it reads as X's (round 2: a tag by another node reads as that node's)
  function besideOf(ts, mid, nrm, w, h, nodeX) {
    const own = ownPts(ts); let bs = Infinity, best = null;
    for (let iq = 0; iq <= 80; iq++) { const q = 0.3 + iq * 0.005; if (q > 0.5 && Math.abs(q - 0.5) + 0.055 >= bs) break; const p0 = mid(q), nn = nrm(q);
      for (const sg of [1, -1]) { const n2 = mul(nn, sg); const ext = Math.abs(n2[0]) * w / 2 + Math.abs(n2[1]) * h / 2;
        // the strands' points that can come within 7.5 px of a box on this walk (its centres run p0 + n2·[ext, ext + 16]):
        // the nearer ones decide g exactly, and g > 7.5 ends the walk either way
        const a0 = add(p0, mul(n2, ext)), a1 = add(p0, mul(n2, ext + 16)); const rx = w / 2 + 7.5, ry = h / 2 + 7.5;
        const qx0 = Math.min(a0[0], a1[0]) - rx, qx1 = Math.max(a0[0], a1[0]) + rx, qy0 = Math.min(a0[1], a1[1]) - ry, qy1 = Math.max(a0[1], a1[1]) + ry;
        const ownQ = own.filter((pt) => pt[0] >= qx0 && pt[0] <= qx1 && pt[1] >= qy0 && pt[1] <= qy1);
        // (flat, for the step's scan: dx = max(x0 − x, 0, x − x1) as a branch, the same value; round 3, first paint)
        const nQ = ownQ.length, oX = new Float64Array(nQ), oY = new Float64Array(nQ); for (let j = 0; j < nQ; j++) { oX[j] = ownQ[j][0]; oY[j] = ownQ[j][1]; }
        const dl = 0.25 * Math.hypot(n2[0], n2[1]) + 1e-12, d2 = 2 * dl; let failTo = -1;   // δ, 2δ; the steps up to failTo fail
        // (scalars on the walk, the same arithmetic as add / mul / boxAt / dTo: a box is built only for a candidate)
        for (let i = 0; i <= 64; i++) { const d = ext + i * 0.25; const cx = p0[0] + n2[0] * d, cy = p0[1] + n2[1] * d; const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
          let m2 = Infinity; for (let j = 0; j < nQ; j++) { const px = oX[j], py = oY[j]; const dx = px < x0 ? x0 - px : px > x1 ? px - x1 : 0, dy = py < y0 ? y0 - py : py > y1 ? py - y1 : 0; const q2 = dx * dx + dy * dy; if (q2 < m2) m2 = q2; }
          const g = Math.sqrt(m2); if (g > 7.5) break;
          if (g < 5.5) { i += Math.max(0, Math.floor((5.5 - g) / 0.25) - 1); continue; }
          if (i <= failTo) continue;
          const p = [cx, cy], b = [x0, y0, x1, y1];
          if (nodeX) { const dX = boxDist(b, N[nodeX]); let dk = Infinity; for (let k = 1; k <= 12; k++) if (k !== nodeX) dk = Math.min(dk, boxDist(b, N[k]));   // cheap: before clearOf
            if (dk < dX) { const k = Math.floor((dX - dk - 1e-9) / d2); failTo = i + k; if (g + k * dl <= 7.5 - 1e-9) i = failTo; continue; } }
          const ow = otherWithin(b, ts, 10); if (ow - g < 2) { const k = Math.floor((2 - (ow - g) - 1e-9) / d2); failTo = i + k; if (g + k * dl <= 7.5 - 1e-9) i = failTo; continue; }
          if (!clearOf(b, ts, { dOther: 0 })) continue;
          const score = Math.abs(q - 0.5) + 0.01 * g; if (score < bs) { bs = score; best = { mode: 'beside', q, p, b, gap: r3(g) }; } break; } } }
    if (best) best.margin = r3(near(best.b, ts).margin);
    return best;
  }
  for (let X = 1; X <= 12; X++) { const t = T[X]; if (!t.ex || exDone.has(t.item.key)) continue; exDone.add(t.item.key); const u = T[t.Y];
    // a class the generator leaves undetermined (the time unknown) has no word to draw: the readout and the spoken
    // list say so
    const word = klassWord(t.item); if (!word) continue; const w = Math.ceil(Z.measure([[word, CHIPF]]).w) + 6, h = CHIP_H;
    // the pair's midline: the mean of the two strands at matching arc length (u runs Y → X)
    const LA = lengthTable(t.tr, 0, 1), LB = lengthTable(u.tr, 0, 1); const mid = (q) => mul(add(t.tr.at(LA.tAt(q)), u.tr.at(LB.tAt(1 - q))), 0.5);
    const nrm = (q) => perp(unit(sub(mid(Math.min(1, q + 0.01)), mid(Math.max(0, q - 0.01)))));
    let best = null;
    // 1. on the pair at its midpoint (spec), q within 0.5 ± 0.1, covering both strands with ≥ 12 px of each visible either side
    for (let i = 0; i <= 20 && !best; i++) for (const sg of i ? [-1, 1] : [1]) { const q = 0.5 + sg * i * 0.005; const p0 = mid(q), nn = nrm(q);
      for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) { const p = add(p0, mul(nn, off)); const b = boxAt(p, w, h);
        if (!clearOf(b, [t, u])) continue; const sa1 = sides(t, b), sb1 = sides(u, b); if (!sa1 || !sb1) continue;
        if (Math.min(sa1.before, sa1.after, sb1.before, sb1.after) < 12) continue;
        best = { mode: 'on', q, p, b, off, vis: [sa1, sb1] }; break; }
      if (best) break; }
    // 2. beside the pair (besideOf)
    if (!best) best = besideOf([t, u], mid, nrm, w, h);
    // no room at all: no chip; the readout names the class (an exchange is always one of OV2's terminals)
    if (!best) { L.chipless.push({ X, Y: t.Y, word, item: t.item }); continue; }
    placed.push({ b: best.b }); L.chips.push({ X, Y: t.Y, word, item: t.item, w, h, ...best, own: [X, t.Y] });
  }
    // count tags: the ordinal (amends I4's bare numeral, which reads as a bhāva or a degree beside a token: "12th", as the
  // key says it), 14 px tall, as wide as the word + 6
  const tagW = (n) => Math.max(16, Math.ceil(Z.measure([[J.ord(n), TAGF]]).w) + 6); L.tagW = tagW; L.tagless = [];
  const occ = new Set(L.toks.map((q) => q.house));
  // a badge touching X's rim (its box 0.5 px off the rim's outer edge, so its outline meets the rim), on the side X's
  // thread leaves from: the nearest angle to the departure, within 90° of it (round 2: further round the rim it reads
  // as another thread's or node's), where it keeps ≥ 2 px from every thread, its own included, and stands ≥ 1 px nearer
  // its own thread than any other, by its edge and by its centre (round 2: polar 12's badge's centre sat 5.3 / 5.4 px
  // from two threads; where no angle gives both, by its edge alone: touching X's rim it is X's), and, when X has
  // occupants,
  // ≥ 75° from the outward ray their block hangs on (a tag beside a token reads as its degree)
  const BADGE_ARC = 90, BADGE_MARGIN = 1; L.badgeRule = { arc: BADGE_ARC, margin: BADGE_MARGIN };
  // one pass round the rim: the first angle that holds by edge and centre wins, else the first that holds by its edge
  const heads15 = heads.map((hb) => grow(hb, 1.5));
  const badgeOf = (t, w, h) => { const X = t.X; const a0 = angAt(G, X, t.tr.at(t.tS)); const uo = unit(sub(N[X], C)); let edge = null;
    for (let da = 0; da <= BADGE_ARC; da += 1) for (const sg of da ? [1, -1] : [1]) { const a = (a0 + sg * da) * RAD; const u = [Math.cos(a), Math.sin(a)];
      if (occ.has(X) && angBetween(u, uo) < 75) continue;
      const d = root((dd) => boxDist(boxAt(add(N[X], mul(u, dd)), w, h), N[X]) - (rT + 0.5), 0, rT + w + h); const p = add(N[X], mul(u, d)); const b = boxAt(p, w, h);
      if (!inFrame(b) || !nodeOwn(b, X) || heads15.some((hb) => boxHit(hb, b)) || placed.some((q) => boxGap(q.b, b) < 4) || !tokOk(b) || !leadOk(b)) continue;
      if (nums2.some((q, i) => i + 1 !== X && boxHit(q, b))) continue;
      if (otherWithin(b, [], 3) < 2) continue;
      // nearer its own thread by both its edge and its centre (the centre is what the eye pairs it by)
      const nr = near(b, [t], 60); if (nr.dOther - nr.dOwn < BADGE_MARGIN) continue;
      const nc = near(boxAt(p, 0, 0), [t], 60); const byCentre = !(nc.dOther - nc.dOwn < BADGE_MARGIN); if (!byCentre && edge) continue;
      const at = { mode: 'badge', attr: byCentre ? 'centre' : 'edge', q: 0, p, b, ang: r3(sg * da), gap: r3(dTo(b, ownPts([t]))) };
      if (byCentre) return at; edge = at; }
    return edge; };
  for (let X = 1; X <= 12; X++) { const t = T[X]; const n = t.row.dusthanaFrom; if (!n || t.loop) continue;
    const label = J.ord(n); const w = tagW(n), h = TAG_H; let best = null;
    // 1. on the thread (spec t = 0.7), only where the thread keeps ≥ 12 px before and ≥ 10 px after the tag
    for (let i = 0; i <= 60 && !best; i++) for (const sg of i ? [-1, 1] : [1]) { const q = 0.7 + sg * i * 0.005; if (q < 0.45 || q > 0.9) continue;
      const p = t.tr.at(q); const b = boxAt(p, w, h); if (!clearOf(b, [t])) continue;
      const sd = sides(t, b); if (!sd || sd.before < 12 || sd.after < 10) continue; best = { mode: 'on', q, p, b, vis: sd }; break; }
    // 2. beside its thread (besideOf, as the exchange chip; round 2: a badge round the rim read as another thread's);
    // 3. a badge on X's rim; 4. none: a key line names it
    if (!best) { const LT = lengthTable(t.tr, t.tS, t.tTip); const at = (q) => t.tr.at(LT.tAt(q));
      best = besideOf([t], at, (q) => perp(unit(sub(at(Math.min(1, q + 0.01)), at(Math.max(0, q - 0.01))))), w, h, X); }
    if (!best) best = badgeOf(t, w, h);
    if (!best) { L.tagless.push({ X, Y: t.Y, n }); continue; }
    // a tag beside its thread (not on it) is tied to it (round 3: a beside tag read as floating): a 1 px --text-2 tie
    // from the box's edge to the thread's nearest point, the 5.5–7.5 px between them
    if (best.mode === 'beside') { const pts = ownPts([t]); let P = pts[0], dm = Infinity; for (const p of pts) { const d = boxDist(best.b, p); if (d < dm) { dm = d; P = p; } }
      const Bp = [Math.max(best.b[0], Math.min(best.b[2], P[0])), Math.max(best.b[1], Math.min(best.b[3], P[1]))]; best.tie = [Bp, P]; }
    placed.push({ b: best.b }); L.tags.push({ X, Y: t.Y, n, label, w, h, ...best });
  }
    // attribution margins (audit, __verify); a word yields to the follow dot only on a thread whose track comes within
  // the dot's rim (3.75 px) + 1 of it
  for (const q of L.chips.concat(L.tags)) { const own = q.own ? q.own.map((k) => T[k]) : [T[q.X]]; const nr = near(q.b, own, 60); q.dOwn = r3(nr.dOwn); q.dOther = r3(nr.dOther); q.nearestOther = nr.other ? `${nr.other.X}-${nr.other.Y}` : null;
    q.tokGap = r3(tokGap(q.b)); q.yieldOn = own.filter((x) => dTo(q.b, ownPts([x])) < DOT_GAP + 1).map((x) => x.X); }
  // the boxes a thread is broken around: its own chip or tag on it
  L.knock = L.chips.filter((q) => q.mode === 'on').map((q) => ({ b: q.b, own: q.own, word: q })).concat(L.tags.filter((q) => q.mode === 'on').map((q) => ({ b: q.b, own: [q.X], word: q })));
  // a thread's keep-out: each numeral's ink (Inter's figures stand FIG_H em tall, centred on the em box's centre where
  // the numeral is placed, vc) and each token's reserved slot; the chips, tags and key keep clear of the whole em box
  L.textAvoid = L.nums.map((q) => { const fs = G.nf; const cy = (q.box[1] + q.box[3]) / 2; return grow([q.box[0], cy - (FIG_H * fs) / 2, q.box[2], cy + (FIG_H * fs) / 2], 1.5); })
    .concat(L.toks.map((q) => grow(q.slot, 1)));

  /* --- the corner key's static lines (rule 8): the thread, and the count tag's meaning when a tag is drawn --- */
  // each line with its shorter wordings (tried, all lines together, only where the full ones find no clear corner);
  // in a column the widest line stands nearest the frame's edge (farthest from the ring)
  const ns = [...new Set(L.tags.map((q) => q.n))].sort((a, b) => a - b); const ords = ns.map(J.ord).join(' / ');
  const keySpec = [{ kind: 'thread', cls: '', sw: 22, txts: ['to where its lord sits', 'to its lord’s bhāva'] }];
  if (ns.length) keySpec.push({ kind: 'tag', ns, sw: Math.max(22, ns.reduce((a, n) => a + tagW(n) + 3, -3) + 6), txts: [`lord sits ${ords} from its bhāva`, `lord ${ords} from its bhāva`] });
  for (const q of L.tagless) keySpec.push({ kind: 'text', sw: 0, txts: [`lord of ${q.X} sits ${J.ord(q.n)} from ${q.X}`, `lord of ${q.X}: ${J.ord(q.n)} from ${q.X}`] });
  const linesAt = (lv) => keySpec.map((q) => { const txt = q.txts[Math.min(lv, q.txts.length - 1)]; const { txts, ...o } = q; return { ...o, txt, w: Z.measure([[txt, CAPF]]).w }; }).sort((a, b) => b.sw + b.w - (a.sw + a.w));
  L.keyStatic = null;
  for (const lv of [0, 1]) { const keyLines = linesAt(lv);
    for (const gap of [KEY_CLEAR, TOK_CLEAR]) { for (const corner of KEY_CORNERS) { const plan = keyPlan(G, corner, keyLines); if (plan.every((q) => keyClear(G, L, q.box, gap))) { L.keyStatic = { corner, lines: plan, gap, lv }; break; } } if (L.keyStatic) break; }
    if (L.keyStatic) break; }
  if (!L.keyStatic) { err(`instrument ${ID}: the corner key has no clear corner at s = ${s}, h = ${fh}`); L.keyStatic = { corner: 'bl', lines: keyPlan(G, 'bl', linesAt(1)), gap: 0, lv: 1 }; }
  return L;
}
const boxAt = (p, w, h) => [p[0] - w / 2, p[1] - h / 2, p[0] + w / 2, p[1] + h / 2];
/** Gap between two boxes (0 when they touch or overlap). */
const boxGap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
/** Distance from a point to a segment [p0, p1]. */
const segDist = (s, p) => { const ab = sub(s[1], s[0]); const u = Math.max(0, Math.min(1, dot2(sub(p, s[0]), ab) / (dot2(ab, ab) || 1))); return dist(p, add(s[0], mul(ab, u))); };
/** Distance from a segment to a box (0 when it enters it). */
const segBoxDist = (s, b) => { if (inBox(b, s[0]) || K.audit.segHitsBox(s[0][0], s[0][1], s[1][0], s[1][1], b)) return 0;
  return Math.min(boxDist(b, s[0]), boxDist(b, s[1]), ...[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map((p) => segDist(s, p))); };
/** The lagna lord's rule under a token. */
const llBox = (it) => [it.xt, it.base + LL_Y - LL_W / 2, it.xt + it.wa, it.base + LL_Y + LL_W / 2];

/* =============================================================================================
   The corner key (rule 9). A column is anchored at a frame corner: bottom ones stack up from 11.5 px above the
   frame's bottom edge, top ones down from 11.5 px below its top edge, 15 px apart (a line is 14 px: the count tag's
   swatch); left columns start 6 px inside
   the frame (swatch, then the text at +sw), right columns align swatches and texts on the widest line, which ends
   6 px inside (or on the static lines already there).
   ============================================================================================= */
const KEY_CORNERS = ['bl', 'tl', 'br', 'tr'];
function keyPlan(G, corner, lines, fixedX) {
  const { pad, s, h } = G; const bottom = corner[0] === 'b', right = corner[1] === 'r'; const R = pad + s - 6;
  const wMax = Math.max(...lines.map((q) => q.sw + q.w)); const x0 = right ? (fixedX ?? R - wMax) : pad + 6;
  return lines.map((q, i) => { const y = bottom ? pad + h - 11.5 - 15 * i : pad + 11.5 + 15 * i; const tx = x0 + q.sw;
    return { ...q, corner, y, sx: x0, tx, box: [x0 - 1, y - 7, tx + q.w, y + 7] }; });
}
/** A key line's box keeps ≥ gap px from every graha token (and the lagna lord's rule), 3 px from every thread,
    arrowhead and leader, ν + 3 from every node centre, 4 px from every word on a thread, and stays inside the frame. */
function keyClear(G, Lay, box, gap) {
  const { pad, s, h, N, nu } = G; if (box[0] < pad + 3 || box[1] < pad + 3 || box[2] > pad + s - 3 || box[3] > pad + h - 3) return false;
  for (let k = 1; k <= 12; k++) if (boxDist(box, N[k]) < nu + 3) return false;
  if (Lay.tokBoxes.some((q) => boxGap(q, box) < gap)) return false;
  if (Lay.chips.concat(Lay.tags).some((q) => boxGap(q.b, box) < 4)) return false;
  for (const x of Lay.samples) { if (!boxHit(grow(x.bb, 3), box)) continue; for (const p of x.out) if (boxDist(box, p) < 3) return false; }
  for (const t of Lay.T.slice(1)) if (boxHit(grow(t.heads[2].box, 3), box)) return false;
  if (Lay.leads.some((q) => segBoxDist([q.p0, q.p1], box) < 3)) return false;
  return true;
}
/** The state lines (focus, then hover) in the first corner column where they clear everything, the lines already
    placed included (≥ 4 px between columns, and ≥ KEY_ROW_GAP between two lines that share a baseline: round 4, at
    1440 'Ju, lord of 6 and 9, in 10' sat 7.9 px after '12th lord sits 12th from its bhāva' on one baseline, no wider
    than the 7 px from a swatch to its own words, and read as one statement); a column's existing lines never move.
    Memoized per size and text. */
const KEY_ROW_GAP = 20;   // ≥ 16 px and more than twice the widest gap inside a key line (swatch to words: 6–9.2 px drawn)
const sameRow = (a, b) => a[1] < b[3] && b[1] < a[3];
const KEYMEMO = new Map();
function keyState(G, Lay, fixed, lines) {
  const sig = `${G.s}|${G.h}|${G.dir}|${fixed.map((q) => `${q.corner}${q.y}${q.txt}`).join('|')}|${lines.map((q) => `${q.cls}:${q.txt}`).join('|')}`; if (KEYMEMO.has(sig)) return KEYMEMO.get(sig);
  const cols = { bl: [], tl: [], br: [], tr: [] }; for (const q of fixed) cols[q.corner].push({ ...q, fixed: true });
  const out = []; const missing = [];
  // one order (round 3): the static lines' corner (home) first, then the other corner of the same edge, then the far
  // edge's corner on the home side, then the last
  const home = fixed.length ? fixed[0].corner : 'bl'; const flipX = (k) => k[0] + (k[1] === 'l' ? 'r' : 'l'), flipY = (k) => (k[0] === 'b' ? 't' : 'b') + k[1];
  const order = [home, flipX(home), flipY(home), flipX(flipY(home))];
  for (const ln of lines) { let put = null;
    for (const gap of [KEY_CLEAR, TOK_CLEAR]) { for (const corner of order) {
        const col = cols[corner]; const fixedX = col.length && corner[1] === 'r' ? col[0].sx : undefined;
        const plan = keyPlan(G, corner, col.map((q) => ({ cls: q.cls, txt: q.txt, sw: q.sw, w: q.w, kind: q.kind, ns: q.ns })).concat([ln]), fixedX); const q = plan[plan.length - 1];
        if (q.box[2] > G.pad + G.s - 6 + 1e-6) continue;
        const others = Object.entries(cols).filter(([k]) => k !== corner).flatMap(([, v]) => v);
        if (!keyClear(G, Lay, q.box, gap) || others.some((o) => boxGap(o.box, q.box) < (sameRow(o.box, q.box) ? KEY_ROW_GAP : 4))) continue;
        put = q; col.push({ ...q, fixed: true }); break; }
      if (put) break; }
    if (put) out.push(put); else missing.push(ln.txt); }
  const res = { lines: out, missing }; KEYMEMO.set(sig, res); return res;
}
/** One key line: its swatch (a thread at the line's weight and ink, or the count tag) and its words. part: 'swatch'
    or 'text' (an overlay group draws each in its own layer); omitted, both. */
function drawKeyLine(S, q, part) {
  const y = q.y; const kl = `${q.corner}${r3(q.y)}`; const LG = ` data-role="legend" data-kl="${kl}"`;   // the key is a legend: hidden with the captions in the blind read (?bare=1); data-kl: its line (audit)
  if (part !== 'text') {
    if (q.kind === 'tag') { let x = q.sx; for (const n of q.ns) { const w = S.lay.tagW(n); const xx = J.snapStroke(x), yy = J.snapStroke(y - TAG_H / 2); S.rect('ink', xx, yy, w, TAG_H, 'bw-tag', 3, LG); x += w + 3; } }
    else if (q.kind !== 'text') { const wt = q.cls === 'fo' ? 2 : 1; const [hl, hw] = HEAD[wt]; const tip = q.sx + 15;
      S.line('ink', [q.sx, y], [tip - hl + 1, y], `bw-key-l${q.cls ? ` ${q.cls}` : ''}`, LG); S.fill('ink', headPath([[tip, y], [tip - hl, y - hw / 2], [tip - hl, y + hw / 2]]), `bw-key-ah${q.cls ? ` ${q.cls}` : ''}`, LG); }
  }
  if (part !== 'swatch') {
    if (q.kind === 'tag') { let x = q.sx; for (const n of q.ns) { const w = S.lay.tagW(n); const xx = J.snapStroke(x), yy = J.snapStroke(y - TAG_H / 2); S.text('text', xx + w / 2, yy + TAG_H / 2, [[J.ord(n), TAGF]], 'bw-tag-t', { anchor: 'middle', vc: true, role: 'legend', data: { kl, kp: 'swatch' } }); x += w + 3; } }
    let x = q.tx; for (const r of keyRuns(q.txt)) { const t = S.text('text', x, y, [[r[0], r[1]]], 'cap-t', { vc: true, role: 'legend', lang: r[2] ? 'sa-Deva' : undefined, data: { kl, kp: 'words' } }); x = r[2] ? Math.max(x + t.w, t.box[2] + DV_GAP) : x + t.w; }
  }
}

/* =============================================================================================
   REVEAL clocks. A REVEAL (in or out) is one CSS animation per layer group, every group of it sharing one start time:
   the first draw that puts one of its groups on screen fixes it (the document timeline's current frame), and every
   draw sets its groups' animations to that start (syncClocks), so a re-draw resumes exactly the frame on screen. The
   start is set, never read back from an animation's ready promise: a follow hop re-draws every frame, and an
   animation replaced before it is ready never reports a start (the round-2 hover-mid-hop defect). An abandoned group fades
   out from the opacity it shows, read back from the screen (shownOpacity), never from a model of it.
   ============================================================================================= */
const CLK = new Map(); let clkSeq = 0;
function clockNew(verb) { const dur = K.motion.ms(verb); if (dur <= 0 || K.motion.frame !== null || !st.live) return null; const id = `bw${++clkSeq}`; CLK.set(id, { id, dur, start: null }); return id; }
const clockDone = (id) => { const k = CLK.get(id); if (!k) return true; if (k.start === null) return false; const done = document.timeline.currentTime - k.start >= k.dur; if (done) CLK.delete(id); return done; };
/** ms until the clock ends (its whole duration while it has not started). */
const clockLeft = (id) => { const k = CLK.get(id); return !k ? 0 : k.start === null ? k.dur : Math.max(0, k.start + k.dur - document.timeline.currentTime); };
function syncClocks(svg) {
  const seen = new Set();
  const now = document.timeline.currentTime;
  for (const el of svg.querySelectorAll('[data-ag]')) { const k = CLK.get(el.dataset.ag); const a = el.getAnimations()[0]; if (!k || !a) continue; seen.add(k.id);
    if (k.start === null) k.start = now; a.startTime = k.start; }
  // a clock none of whose groups is on screen (a state with nothing to REVEAL: no focus, a hover on the focused graha)
  // never starts: it is over at once
  for (const [id, k] of CLK) if (k.start === null && !seen.has(id)) CLK.delete(id);
}
function shownOpacity(clk) { if (!clk) return 1; const svg = svgOf(); const el = svg && svg.querySelector(`[data-ag="${clk}"]`); return el ? parseFloat(getComputedStyle(el).opacity) : 1; }
const groupAttrs = (clk) => (clk ? `class="bw-og in" data-ag="${clk}"` : 'class="bw-og"');
/** Overlay parts: {layer, kind, st, X, draw(S)}. A group draws its parts layer by layer, each layer in one <g>. */
function emitGroup(S, parts, attrs) {
  const by = new Map(); for (const p of parts) { if (!by.has(p.layer)) by.set(p.layer, []); by.get(p.layer).push(p); }
  for (const [layer, ps] of by) { S.add(layer, `<g ${attrs}>`); for (const p of ps) p.draw(S); S.add(layer, '</g>'); }
}
/** Keep, for REVEAL out, some of the last frame's overlay parts (all of them by default), from the opacity on screen. */
function captureGhost(only, src = 'ov') {
  const S = st.S; if (!S || !st.live || K.motion.frame !== null || K.motion.ms('REVEAL_OUT') <= 0) return;
  const all = src === 'hv' ? S.info.hvParts : S.info.parts; const parts = only ? all.filter(only) : all.slice(); if (!parts.length) return;
  const o0 = shownOpacity(src === 'hv' ? S.info.hvClk : S.info.ovClk); if (o0 <= 0.001) return;
  const clk = clockNew('REVEAL_OUT'); if (clk) st.ghosts.push({ clk, o0, parts });
}

/* =============================================================================================
   Build: the static layout drawn in the current state. Every thread, arrowhead, node and token is drawn plain in every
   state; the state's emphasis (the focus ring, the lord's pill, the focused bhāva's thread, the arrivals, the followed
   threads, the dot, the key's state lines) is one overlay group, the hovered graha's another.
   ============================================================================================= */
/** The threads a follow has travelled: every finished hop, and the current one once it has arrived. A pure function
    of the follow's state, so a frozen frame (?frame=f) depends on f alone. */
function doneOf(F) { const d = new Set(); if (!F) return d; for (let i = 0; i < F.hops - 1; i++) d.add(F.path[i]); if (F.hops && F.p >= 1) d.add(F.path[F.hops - 1]); return d; }
/** A thread's emphasis: 'fw' travelled by the follow, 'fo' the focused bhāva's own (or the focused graha's), 'fi'
    arriving at the focused bhāva, '' none. */
function emphasisOf(X, done) {
  const fh = focusHouse(), fg = focusGraha();
  if (done.has(X)) return 'fw';
  if (fh !== null) { if (X === fh) return 'fo'; if (ROWS[X - 1].lordHouse === fh) return 'fi'; }
  if (fg && ROWS[X - 1].lord === fg) return 'fo';
  return '';
}
const baseWt = (t) => (t.ex ? 1.5 : 1);
const wtOf = (t, e) => (e === 'fo' || e === 'fw' ? 2 : baseWt(t));
const headPath = (tri) => `M${r3(tri[0][0])} ${r3(tri[0][1])}L${r3(tri[1][0])} ${r3(tri[1][1])}L${r3(tri[2][0])} ${r3(tri[2][1])}Z`;
/** Pieces [a, b] of a track clipped to [lo, hi], each ≥ 1 px long. */
const clipPieces = (tr, pcs, lo, hi) => pcs.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a && trackLen(tr, a, b) >= 1);
/** The bead: the dot's own thread is broken at the dot's rim (DOT_GAP of arc length either side); nothing else is cut. */
function gapOf(t, tDot) { const LT = t.LT || (t.LT = lengthTable(t.tr, t.tS, t.tTip, 128)); const l = LT.lenAt(tDot);
  return [LT.tAt(Math.max(0, l - DOT_GAP) / LT.total), LT.tAt(Math.min(LT.total, l + DOT_GAP) / LT.total)]; }
/** The keyboard cursor's radius: outside every arrowhead arriving at a node and 3 px outside a loop's apex. */
const ringR = (G) => Math.max(G.rT + HEAD[2][0] + 3, G.nu + 3 + 7 + 3);
/** The arrivals at bhāva fh, in words: one graha's lordships, or the lordships (as ranges) of several. */
function ranges(hs) { const s = hs.slice().sort((a, b) => a - b); const out = []; for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
  if (j - i >= 2) out.push(`${s[i]}–${s[j]}`); else for (let k = i; k <= j; k++) out.push(String(s[k])); i = j + 1; } return out.join(', '); }
function arrivalsText(rows, fh) { const lords = [...new Set(rows.map((r) => r.lord))]; const hs = rows.map((r) => r.h);
  return lords.length === 1 ? `${LBL.graha(lords[0])}, lord of ${listAnd(hs.map(String))}, in ${fh}` : `lords of ${ranges(hs)} in ${fh}`; }
/** The key's focus lines: the accent (the focused bhāva's lord, the focused graha's lordships, or the follow) and the
    arrivals' ink. Each is [class, text, ...shorter texts], tried in order where the longer has no clear place. */
function focusKeyLines(fh, fg, F) {
  const out = []; const ins = fh === null ? [] : ROWS.filter((r) => r.lordHouse === fh && r.h !== fh);
  if (F && F.hops) out.push(['fo', `followed from ${F.path[0]}`]);
  else if (fh !== null) out.push(['fo', `${LBL.graha(ROWS[fh - 1].lord)}, lord of ${fh}`, `lord of ${fh}`]);
  else if (fg) { const hs = ROWS.filter((r) => r.lord === fg).map((r) => r.h); if (hs.length) out.push(graLines('fo', fg, hs)); }
  if (ins.length) out.push(['fi', arrivalsText(ins, fh), `arriving in ${fh}`, `into ${fh}`]);
  return out;
}
/** A key line's words as runs: a graha named as the web draws its token (Devanagari under ?labels=hi: its own text,
    lang sa-Deva). */
const keyRuns = (txt) => txt.split(/([\u0900-\u097F]+[,:;.]?)/).filter(Boolean).map((x) => (/[\u0900-\u097F]/.test(x) ? [x, CAPF, 'bw-dv'] : [x, CAPF]));
const DV_GAP = 2;   // a Devanagari run (with the punctuation that follows it, so no gap opens before a comma) can have ink past its advance: the next run starts 2 px past its ink (at 1 px the overlap audit's 0.5 px per box left no slack: c2 + labels=hi flagged “गु” / “, lord of 10”); the line's width allows 3 px a run
const keyLineOf = (S, cls, txt) => { const runs = keyRuns(txt); return { kind: 'thread', cls, sw: 22, txt, w: S.measure(runs).w + 3 * runs.filter((r) => r[2]).length }; };
/** A graha's lordships as a key line: [class, full, shorter…, the abbreviation alone] (a line for a node: no lordship). */
const graLines = (cls, id, hs) => { const g = LBL.graha(id); return hs.length ? [cls, `${g}, lord of ${listAnd(hs.map(String))}`, `lord of ${listAnd(hs.map(String))}`, `lord of ${hs.join(', ')}`, g] : [cls, `${g}: no lordship`, g]; };
/** Lines [class, text, …shorter texts] placed by keyState, each at its longest text that has a clear place (fixed:
    the lines already placed, which never move); a line with no place even at its shortest is reported missing. */
function keyLadder(S, G, Lay, fixed, spec) {
  const at = spec.map(() => 1); const plan = () => keyState(G, Lay, fixed, spec.map((q, i) => keyLineOf(S, q[0], q[at[i]])));
  let k = plan();
  for (let n = 0; n < 6 && k.missing.length; n++) { let moved = false;
    spec.forEach((q, i) => { if (k.missing.includes(q[at[i]]) && at[i] < q.length - 1) { at[i]++; moved = true; } }); if (!moved) break; k = plan(); }
  return k;
}
const keyParts = (q) => [{ layer: 'ink', kind: 'key', st: q.cls, draw: (S) => drawKeyLine(S, q, 'swatch') }, { layer: 'text', kind: 'key', st: q.cls, draw: (S) => drawKeyLine(S, q, 'text') }];
/** The follow dot: a knock-out bead (r 3, 1.5 px accent rim on the chart fill), on the line layer under the nodes (it
    emerges from X and sinks into f(X)); its registered stroke is the part outside every node, the part on screen. */
function drawDot(S, G, p) { const { N, nu } = G; const segs = []; let prev = null;
  for (let i = 0; i <= 64; i++) { const a = (i / 64) * 2 * Math.PI; const q = [p[0] + DOT_R * Math.cos(a), p[1] + DOT_R * Math.sin(a)]; const vis = N.slice(1).every((n) => dist(q, n) > nu + 0.5);
    if (prev && vis && prev.vis) segs.push([prev.q[0], prev.q[1], q[0], q[1]]); prev = { q, vis }; }
  const k = S._reg(segs, 'bw-dot'); S.add('line', `<circle class="bw-dot" data-k="${k}" cx="${r3(p[0])}" cy="${r3(p[1])}" r="${DOT_R}"/>`); }
function build(G, o = {}) {
  const Lay = layoutOf(G); const S = new K.Scene(ID, G.W, G.H); S.frame(G.f); S.lay = Lay; const { N, nu } = G; const T = Lay.T;
  for (const k of ['nodes', 'tokens', 'leaders', 'threads', 'loops', 'exchangeThreads', 'exchangeChips', 'countTags', 'terminals']) S.count(k, 0);
  const fh = focusHouse(), fg = focusGraha(); const info = { pieces: {}, heads: {}, dot: null, ring: null, gap: null, parts: [], hvParts: [], wordsShown: [], keyDyn: [] };
  S.add('back', `<rect class="bw-bg" x="${G.pad}" y="${G.pad}" width="${G.s}" height="${G.h}"/>`);
  const fr = J.snapStroke(G.pad), fs = J.snapStroke(G.pad + G.s - 1) - fr, fsy = J.snapStroke(G.pad + G.h - 1) - fr; S.rect('back', fr, fr, fs, fsy, 'bw-frame');
  const F = st.follow; const done = doneOf(F); const D0 = F ? dotState(G, Lay, F) : null; const cur = D0 && D0.cur !== null ? D0 : null;
  // clocks: finished ones are dropped (their groups draw plain), finished ghosts go
  if (st.ovClk && clockDone(st.ovClk)) st.ovClk = null; if (st.hv && st.hv.clk && clockDone(st.hv.clk)) st.hv.clk = null;
  st.ghosts = st.ghosts.filter((g) => !clockDone(g.clk)); info.ovClk = st.ovClk; info.hvClk = st.hv ? st.hv.clk : null; info.ghosts = st.ghosts.length;
  // a word the dot would touch yields to it (fades out at the hop's start, back in on arrival)
  const words = Lay.chips.concat(Lay.tags);
  const yielded = new Set(cur ? words.filter((q) => q.yieldOn.includes(cur.cur)) : []);
  if (K.motion.frame === null) { const back = [...st.prevYield].filter((q) => !yielded.has(q)); if (back.length) st.wordIn = { set: new Set(back), clk: clockNew('REVEAL_IN') }; }
  st.prevYield = yielded; if (st.wordIn && (!st.wordIn.clk || clockDone(st.wordIn.clk))) st.wordIn = null;
  // nodes (T-ANG: centres at countTheta(k)); the rims of OV2's terminal bhāvas in ink
  for (let k = 1; k <= 12; k++) {
    S.circle('ink', N[k][0], N[k][1], nu, `bw-node${TERM.has(k) ? ' term' : ''}`, ` data-node="${k}"`); S.count('nodes'); if (TERM.has(k)) S.count('terminals');
    S.text('text', N[k][0], N[k][1], [[String(k), NUMF(G)]], `bw-num${G.nf < 10.5 ? ' sm' : ''}`, { anchor: 'middle', vc: true });
  }
  // occupants: each block's leader on its node's radial ray (T-ANG, T-DIR: data-count), the tokens (data-id, -sign,
  // -house: T-EQ with the graha table and the D1 chart) and the lagna lord's rule (the pill is the focus overlay's)
  for (const q of Lay.leads) { S.line('line', q.p0, q.p1, 'bw-ld', ` data-count="${q.k}" data-fr="count"`); S.count('leaders'); }
  for (const it of Lay.toks) {
    S.text('text', it.xt, it.base, [[it.abbr, TOKF]], `bw-tk${it.as ? ' as' : ''}`, { data: { id: it.id, sign: SIGN_OF[it.id], house: it.house }, lang: LBL.hi ? 'sa-Deva' : undefined,
      title: `${GR[it.id].iast} in bhāva ${it.house}${it.ll ? ' (lord of the Lagna)' : ''}` });
    if (it.ll) { const b = llBox(it); const y = J.snapStroke(it.base + LL_Y, LL_W); S.fill('ink', `M${r3(b[0])} ${r3(y - LL_W / 2)}h${r3(it.wa)}v${LL_W}h${r3(-it.wa)}Z`, 'bw-ll'); }
    S.count('tokens');
  }
  // threads, plain: every thread and its head at its own weight, broken only around its own word (and, while the follow
  // dot rides it, at the dot's rim)
  const avoidFor = (t) => Lay.textAvoid.concat(Lay.knock.filter((q) => q.own.includes(t.X) && !yielded.has(q.word)).map((q) => grow(q.b, 1.5)));
  const attrsOf = (t) => ` data-id="${t.lord}" data-h="${t.X}"`;
  for (const t of T.slice(1)) t.state = emphasisOf(t.X, done);
  for (const t of T.slice(1).sort((a, b) => baseWt(a) - baseWt(b) || a.X - b.X)) {
    const wb = baseWt(t); const hb = t.heads[wb]; let pcs = trackPieces(t.tr, t.tS, hb.tEnd, avoidFor(t));
    if (cur && cur.cur === t.X && cur.seg === 'thread') { const gap = gapOf(t, cur.tDot); pcs = clipPieces(t.tr, pcs, t.tS, gap[0]).concat(clipPieces(t.tr, pcs, gap[1], t.tTip)); info.gap = { X: t.X, t: gap }; }
    const ps = pcs.map(([a, b]) => strokeTrack(S, 'line', t.tr, a, b, `bw-th${t.ex ? ' ex' : ''}${t.loop ? ' lp' : ''}`, attrsOf(t)));
    S.fill('line', headPath(hb.tri), `bw-ah${t.ex ? ' ex' : ''}`, attrsOf(t)); info.heads[t.X] = hb;
    info.pieces[t.X] = { ps, pcs, wt: wb, track: trackLen(t.tr, t.tS, hb.tEnd) };
    S.count('threads'); if (t.loop) S.count('loops'); if (t.ex) S.count('exchangeThreads');
  }
  // words on threads: exchange chips (knock-outs) and count tags; a yielding word fades by the hop's clock, a word back
  // from yielding REVEALs in
  for (const q of words) { let attrs = 'class="bw-wd"';
    if (yielded.has(q)) { const a = yieldOpacity(); if (a <= 0) continue; attrs = `class="bw-wd" style="opacity:${r3(a)}"`; }
    else if (st.wordIn && st.wordIn.set.has(q) && st.wordIn.clk) attrs = `class="bw-wd bw-og in" data-ag="${st.wordIn.clk}"`;
    info.wordsShown.push(q); S.add('ink', `<g ${attrs}>`); S.add('text', `<g ${attrs}>`);
    if (q.word) { S.fill('ink', `M${r3(q.b[0])} ${r3(q.b[1])}h${r3(q.w)}v${r3(q.h)}h${r3(-q.w)}Z`, 'bw-chip');
      const it = q.item; const lo = it.lordOf || {}; const other = it.participants.map((p) => `${p} also lords ${(lo[p] || []).filter((h) => !it.houses.includes(h)).join(', ') || 'nothing else'}`).join('; ');
      S.text('text', q.p[0], q.p[1], [[q.word, CHIPF]], 'bw-chip-t', { anchor: 'middle', vc: true, lang: 'sa-Latn',
        title: `${q.word} parivartana between bhāvas ${it.houses.join(' and ')}: ${it.participants.map((p) => GR[p].iast).join(' ⇄ ')}. Class from the two exchanged bhāvas only (yogas §3.16: the bhāvas the two grahas occupy); ${other}: not considered. ${D.sources.exchangeText}` });
      S.count('exchangeChips'); }
    else { const t = T[q.X]; const x = J.snapStroke(q.b[0]), y = J.snapStroke(q.b[1]); if (q.tie) S.line('ink', q.tie[0], q.tie[1], 'bw-tie'); S.rect('ink', x, y, q.w, q.h, 'bw-tag', 3);
      S.text('text', x + q.w / 2, y + q.h / 2, [[q.label, TAGF]], 'bw-tag-t', { anchor: 'middle', vc: true,
        title: `${GR[t.lord].iast}, lord of ${q.X}, sits in ${q.Y}: ${J.ord(q.n)} counted from ${q.X} (a dusthāna from its own bhāva)` });
      S.count('countTags'); }
    S.add('ink', '</g>'); S.add('text', '</g>'); }
  // the corner key's static lines (plain)
  for (const q of Lay.keyStatic.lines) drawKeyLine(S, q);
  // the last states' overlays fading out (REVEAL out, --dur-quick / ease-exit) from the opacity they showed
  for (const g of st.ghosts) emitGroup(S, g.parts, `class="bw-og out" data-ag="${g.clk}" style="opacity:${r3(g.o0)}"`);
  // the focus overlay
  const parts = []; const put = (layer, kind, stt, X, draw) => parts.push({ layer, kind, st: stt, X, draw });
  if (fh !== null) { put('ink', 'ring', 'ring', fh, (S2) => S2.circle('ink', N[fh][0], N[fh][1], nu, 'bw-ring')); info.ring0 = fh; }
  const pillIds = new Set(fh !== null ? [ROWS[fh - 1].lord] : fg ? [fg] : []);
  for (const it of Lay.toks) if (pillIds.has(it.id)) put('ink', 'pill', 'pill', null, (S2) => { S2.rect('ink', it.x0, it.base - PILL_UP, it.w, PILL_UP + PILL_DN, 'pill', 3.5); S2.ink.push([it.x0, it.base - PILL_UP, it.x0 + it.w, it.base + ZW.ab * 0.4]); });
  // threads: the arrivals (ink), then the focus and travelled threads (accent); the thread the dot rides is accent
  // behind it and keeps its own state ahead of it (the focused thread its accent: the follow never erases the focus)
  const rank = (e) => (e === 'fo' || e === 'fw' ? 2 : e === 'fi' ? 1 : 0);
  for (const t of T.slice(1).filter((x) => x.state || (cur && cur.cur === x.X)).sort((a, b) => rank(a.state) - rank(b.state) || a.X - b.X)) {
    const P = info.pieces[t.X]; const isCur = cur && cur.cur === t.X;
    const seg = (e, lo, hi) => { if (!e) return; for (const [a, b] of clipPieces(t.tr, P.pcs, lo, hi)) put('line', 'thread', e, t.X, (S2) => strokeTrack(S2, 'line', t.tr, a, b, `bw-th ov ${e}${t.ex ? ' ex' : ''}${t.loop ? ' lp' : ''}`, attrsOf(t))); };
    let he = t.state;
    if (isCur) { const ahead = t.state; const passed = cur.seg === 'out' || cur.tDot >= t.heads[2].tBase;
      if (cur.seg === 'thread') { const g = info.gap ? info.gap.t : [cur.tDot, cur.tDot]; seg('fw', t.tS, g[0]); seg(ahead, g[1], t.tTip); }
      else if (cur.seg === 'out') seg('fw', t.tS, t.tTip); else seg(ahead, t.tS, t.tTip);
      he = passed ? 'fw' : ahead; }
    else seg(t.state, t.tS, t.tTip);
    if (he) { const hd = t.heads[wtOf(t, he)]; put('line', 'head', he, t.X, (S2) => S2.fill('line', headPath(hd.tri), `bw-ah ov ${he}${t.ex ? ' ex' : ''}`, attrsOf(t))); info.heads[t.X] = hd; }
  }
  // the key's state lines: the focus's, then the hovered graha's (placed after, so hovering never moves the focus's)
  const hv = st.hv && st.hv.id !== fg ? st.hv.id : null; const hvRows = hv ? ROWS.filter((r) => r.lord === hv) : [];
  const kf = keyLadder(S, G, Lay, Lay.keyStatic.lines, focusKeyLines(fh, fg, F));
  const kh = hv && hv !== 'As' ? keyLadder(S, G, Lay, Lay.keyStatic.lines.concat(kf.lines), [graLines('hv', hv, hvRows.map((r) => r.h))]) : { lines: [], missing: [] };
  for (const m of kf.missing.concat(kh.missing)) err(`instrument ${ID}: key line “${m}” has no clear place`);
  for (const q of kf.lines) parts.push(...keyParts(q));
  info.keyDyn = kf.lines.concat(kh.lines);
  emitGroup(S, parts, groupAttrs(st.ovClk));
  // the hover overlay: the hovered graha's threads in --accent-line on the chart fill (not those already accent), its
  // token outlined, its key line
  const hp = [];
  if (hv) {
    for (const r of hvRows) { const t = T[r.h]; if (t.state === 'fo' || t.state === 'fw' || (cur && cur.cur === t.X)) continue; const P = info.pieces[t.X]; const hb = t.heads[baseWt(t)];
      hp.push({ layer: 'line', kind: 'thread', st: 'hv', X: t.X, draw: (S2) => { for (const k of ['hvk', 'hv']) for (const [a, b] of P.pcs) strokeTrack(S2, 'line', t.tr, a, b, `bw-th ${k}${t.ex ? ' ex' : ''}`, attrsOf(t)); } });
      hp.push({ layer: 'line', kind: 'head', st: 'hv', X: t.X, draw: (S2) => { for (const k of ['hvk', 'hv']) S2.fill('line', headPath(hb.tri), `bw-ah ${k}`); } }); }
    for (const it of Lay.toks) if (it.id === hv && !pillIds.has(it.id)) hp.push({ layer: 'ink', kind: 'tok', st: 'hv', X: null, draw: (S2) => S2.rect('ink', it.x0, it.base - PILL_UP, it.w, PILL_UP + PILL_DN, 'bw-tko', 3.5) });
    for (const q of kh.lines) hp.push(...keyParts(q));
  }
  emitGroup(S, hp, groupAttrs(info.hvClk));
  // the follow dot, last on the line layer
  if (D0 && D0.pos) { const p = D0.pos; const hidden = N.slice(1).some((n) => dist(p, n) <= nu + 0.5 - DOT_GAP); info.dot = { p, r: DOT_R, seg: D0.seg, cur: D0.cur, hidden };
    if (!hidden) { const dp = { layer: 'line', kind: 'dot', st: 'dot', X: D0.cur, draw: (S2) => drawDot(S2, G, p) }; parts.push(dp); emitGroup(S, [dp], groupAttrs(st.ovClk)); } }
  info.parts = parts; info.hvParts = hp;
  // keyboard cursor (only while the web holds keyboard focus): the DESIGN focus ring, 2 px accent, 3 px outside the
  // arrowheads and a loop's apex, broken around labels; it passes behind the words on threads (broken 1.5 px clear of
  // their opaque boxes), so it never opens around them
  if (st.kbd !== null && o.kbd !== false) { const r = ringR(G); brokenRing(S, 'top', N[st.kbd][0], N[st.kbd][1], r, S.boxes(1).concat(info.wordsShown.map((q) => grow(q.b, 1.5))), 'kring bw-cur'); info.ring = { k: st.kbd, r }; }
  S.T = T; S.A = Lay.audit; S.info = info; S.fh = fh; S.G = G; S.yielded = yielded;
  hits(S, G, T);
  return S;
}
/** A word that yields to the dot: its opacity over the hop's first --dur-quick (ease-exit), by the hop's own clock. */
function yieldOpacity() { const F = st.follow; if (!F) return 1; const ms = (F.pt || 0) * K.motion.ms('DERIVE'); const d = K.motion.ms('REVEAL_OUT'); if (d <= 0) return 0; const x = Math.min(1, ms / d); return 1 - K.bezier(0.4, 0, 1, 1)(x); }
/** Hit targets: thread bands (±4 px, select the source bhāva, hover reveals its lord), node discs, token slots. */
/** I6 (24 px): a thread's band, ±4 px about the track, widened (≤ ±12) until its box is ≥ 24 × 24; cached per layout. */
function bandOf(t) {
  if (t.band) return t.band; let d = '';
  for (let w = 4; w <= 12; w += 1) { const n = 24; const Lh = [], R = []; for (let i = 0; i <= n; i++) { const u = t.tS + ((t.tTip - t.tS) * i) / n; const p = t.tr.at(u); const nn = perp(t.tr.tan(u)); Lh.push(add(p, mul(nn, w))); R.push(add(p, mul(nn, -w))); }
    const pts = Lh.concat(R.reverse()); d = `M${pts.map((p) => `${r3(p[0])} ${r3(p[1])}`).join('L')}Z`; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    if (Math.max(...xs) - Math.min(...xs) >= 24.5 && Math.max(...ys) - Math.min(...ys) >= 24.5) break; }
  return (t.band = d);
}
/** Hit targets (I6, ≥ 24 px): thread bands (select the source bhāva, hover reveals its lord), node discs (r ≥ 12), token
    boxes grown to 24 × 24 about their centres (K.Scene.hit), each later one on top. */
function hits(S, G, T) {
  for (const t of T.slice(1)) S.add('hit', `<path class="hit" data-hit="house" data-h="${t.X}" data-lord="${t.lord}" d="${bandOf(t)}"><title>${esc(spoken(t.row))}</title></path>`);
  const rh = Math.max(12, G.nu + 2);
  for (let k = 1; k <= 12; k++) S.add('hit', `<circle class="hit" data-hit="house" data-h="${k}" data-lord="${ROWS[k - 1].lord}" cx="${r3(G.N[k][0])}" cy="${r3(G.N[k][1])}" r="${r3(rh)}"><title>${esc(spoken(ROWS[k - 1]))}</title></circle>`);
  for (const it of S.lay.toks) S.hit(it.slot, ` data-hit="graha" data-gid="${it.id}"`);
}

/* =============================================================================================
   Follow geometry. A hop runs from inside node X (deep enough that the whole bead is under the node; from the second
   hop on, from where the last hop sank in, by a chord inside X), out along X's thread to its tip, and on into f(X)
   until the bead is covered. The dot is drawn under the nodes, so it is seen only on the thread: it emerges from X,
   travels, and sinks into f(X); between hops it rests inside f(X), out of sight.
   ============================================================================================= */
function hopPath(G, Lay, F, n) {   // hop n (1-based): X = path[n − 1] → path[n]
  const { N, nu } = G; const T = Lay.T; const X = F.path[n - 1]; const t = T[X]; const Y = t.Y; const segs = [];
  const sinkR = nu + 0.5 - DOT_GAP - 0.5; const inner = (k, p) => add(N[k], mul(unit(sub(p, N[k])), sinkR));
  const S0 = t.tr.at(t.tS), E = t.tr.at(t.tTip); const a = inner(X, S0);
  if (n > 1) { const pv = T[F.path[n - 2]]; const k0 = inner(X, pv.tr.at(pv.tTip)); if (dist(k0, a) > 0.01) segs.push({ kind: 'in', tr: segTrack(k0, a), a: 0, b: 1 }); }
  segs.push({ kind: 'in', tr: segTrack(a, S0), a: 0, b: 1 });
  segs.push({ kind: 'thread', tr: t.tr, a: t.tS, b: t.tTip });
  segs.push({ kind: 'out', tr: segTrack(E, inner(Y, E)), a: 0, b: 1 });
  for (const sg of segs) { sg.LT = lengthTable(sg.tr, sg.a, sg.b, sg.kind === 'thread' ? 96 : 8); sg.len = sg.LT.total; }
  return { X, segs, total: segs.reduce((q, s) => q + s.len, 0), last: n >= F.path.length - 1 };
}
/** Where the dot is (null once the hop has arrived: it rests inside f(X)), and how far along its thread it has gone. */
function dotState(G, Lay, F) {
  if (!F.hops || F.p >= 1) return { pos: null, cur: null, tDot: null };
  const H = hopPath(G, Lay, F, F.hops); const t = Lay.T[H.X];
  let Lq = Math.max(0, Math.min(1, F.p)) * H.total;
  for (const sg of H.segs) { if (Lq <= sg.len || sg === H.segs[H.segs.length - 1]) { const u = sg.LT.tAt(sg.len ? Lq / sg.len : 1); const pos = sg.tr.at(u);
      return { pos, cur: H.X, tDot: sg.kind === 'in' ? t.tS : sg.kind === 'thread' ? u : t.tTip, seg: sg.kind }; }
    Lq -= sg.len; }
  return { pos: null, cur: null, tDot: null };
}

/* =============================================================================================
   Words: the spoken list, the aria label, the terminal readout (r2) and the follow readout. The readout draws each
   terminal as the web does, at its own size: the numeral in a 1.5 px inked rim (a mini node), a lord at home with its
   loop and filled head, an exchange's two nodes with the exchange mark between them.
   ============================================================================================= */
function spoken(row) {
  const lord = GR[row.lord].en; const ex = exItem(row.h, row.lordHouse);
  return `House ${row.h}, lord ${lord} in house ${row.lordHouse}, ${row.ownHouse ? 'own house' : `${J.ord(row.countFromHouse)} from ${row.h}`}${row.dusthanaFrom ? ' (a dusthāna)' : ''}${ex ? `; exchange with house ${row.lordHouse} (${klassWord(ex) || UNKLASS})` : ''}`;
}
/** Copy as text = the spoken list (I6, T-A11Y): from the data, never from the drawing. One line per bhāva (the spec's
    "House 7, lord Saturn in house 5, 11th from 7", then its sign and occupants), framed by what the web is and where
    the chains end. */
function spokenLines() {
  if (UNDET) return [`Bhāveśa Web: ${undetText()}`];
  const name = (id) => (id === 'As' ? 'the Lagna (Ascendant)' : GR[id].en);
  const lines = [MOON ? `Bhāveśa Web: the birth time is unknown, so the Lagna is undetermined; each bhāva, counted from the Candra lagna (the Moon's sign, ${J.SIGNS[D.refSign].iast}) in whole signs, sends a thread to the bhāva its lord occupies. A bhāva's occupants are listed as the Candra lagna chart lists them, by their degrees at local noon, the chart's working instant.`
    : `Bhāveśa Web: each bhāva of the D1, counted from the Lagna (${J.SIGNS[D.refSign].iast}) in whole signs, sends a thread to the bhāva its lord occupies.${POLAR ? ` ${polarText()}` : ''}`];
  for (const r of ROWS) lines.push(`${spoken(r)}; ${J.SIGNS[r.sign].iast}, ${r.occupants.length ? `occupied by ${listAnd(r.occupants.map(name))}` : 'empty'}.`);
  lines.push(`${readoutTitle()}.`);
  return lines;
}
/** The spoken (and copied) lines are words: no engine path, spec section, rule number or warning code (those are in
    the titles, with the generator's sources). */
const INTERNAL = /\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|§|\bR\d+\b|\b(?:[a-z]+[A-Z]\w*|[a-z]+)\.(?:[a-zA-Z]+\.)*[A-Z][a-z]?\b|\bunknownTime\b|\bindeterminate \(/;
function auditWords(lines) { for (const l of lines) { const m = INTERNAL.exec(l); if (m) err(`instrument ${ID}: the spoken line says an internal id “${m[0]}”: “${l.slice(Math.max(0, m.index - 40), m.index + 40)}”`); } }
/** The state's own words (spoken, copied and shown); with `prov` (a title) each clause also names its source. MOON:
    why the web counts from the Candra lagna. UNDET (R19): why there is no web. */
function undetText(prov = false) {
  const src = (t) => (prov ? ` (${t})` : '');
  if (MOON && !UNDET) return `The birth time is unknown, so the Lagna and the bhāvas counted from it are undetermined${src('engine: lagna and houses indeterminate')}. The web counts the bhāvas from the Candra lagna, the Moon's sign (${moonSigns()}, the same through the birth day${prov ? ': engine unknownTime.moonSigns' : ''}), as the Candra lagna chart beside it does.`;
  if (D.undetermined && D.reason && D.polar) return `lordship counted from the Lagna is undetermined: ${D.reason}${src(`generator: the oracle's Lagna sampled every ${D.polar.stepSec} s across ±${D.polar.U} s; engine: ${D.polar.warning || 'no Lagna stability window at this latitude'}`)}.`;
  if (D.undetermined && D.reason) return `lordship is undetermined: the birth time is unknown, so the Lagna is not a fact, and ${D.reason}${src("generator, from the engine's unknownTime and the oracle at the day's two ends")}.`;
  if (MOON_UD) return `lordship is undetermined: the birth time is unknown, so the Lagna is not a fact, and the Moon changes sign during the birth day (${moonSigns()}), so neither is the Candra lagna${src("engine: lagna, houses and the Moon's sign indeterminate")}.`;
  return `lordship counted from the Lagna is undetermined: the engine marks the Lagna and the bhāvas indeterminate${TK ? '' : ' (the birth time is unknown)'}.`;
}
/** The polar Lagna in words: the engine's own warning, and that the web counts from the D1 chart's Lagna; with `prov`
    (a title) the warning's code and spec section, and the generator's oracle cross-check (provenance, not a fact the
    page states). */
function polarText(prov = false) {
  const w = POLAR_W ? POLAR_W.message.replace(/\.$/, '') : 'the engine does not compute this Lagna\'s stability window this close to the pole';
  const P = D.polar; const m = (x) => J.dms(x % 30);
  const xc = prov && P ? ` Generator cross-check (provenance; the engine has no such window here): the oracle's Lagna sampled every ${P.stepSec} s across the birth-time uncertainty (±${P.U} s, ${P.samples} samples) stays in ${J.SIGNS[D.refSign].iast} (${m(P.lo)} to ${m(P.hi)}).` : '';
  return `Polar place: the engine computes this Lagna but not how long it holds its sign (${w}${prov && POLAR_W ? `; ${POLAR_W.code}, ${POLAR_W.source}` : ''}). The web counts from it, as the D1 chart beside it does.${xc}`;
}
/** The Moon's sign as the engine states it: one sign, or the signs it holds during the unknown birth day. */
function moonSigns() {
  const U = CRAW.unknownTime; return !TK && U && U.moonSigns ? U.moonSigns.map((m) => J.SIGNS[m.value].iast).join(' or ') : J.SIGNS[CRAW.bodies.Mo.sign].iast;
}
// arrows and the exchange mark are drawn (Inter has no → ⇄)
const ICO = {
  arw: '<svg class="bw-i" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 5h7.2M5.6 2.4 8.2 5 5.6 7.6"/></svg><span class="sr-only"> to </span>',
  ex: '<svg class="bw-i" width="11" height="10" viewBox="0 0 11 10" aria-hidden="true"><path d="M1 3h8M7.2 1.2 9 3 7.2 4.8M10 7H2M3.8 5.2 2 7l1.8 1.8"/></svg><span class="sr-only"> and </span>',
};
const MN_F = '600 10px Inter';
/** A terminal node at the readout's size: 15 px tall (the r2 line), the numeral 600 10 px in a 1.5 px --text-1 rim (a
    second digit widens the circle to a stadium), and for a lord at home the loop (r 4.25, 1 px --text-3) on its right
    with a filled 3.2 × 2.6 head arriving at the rim, as the web draws it. */
function miniNode(k, loop, said) {
  const t = String(k); const w = Math.max(15, Math.ceil(J.tw(t, MN_F)) + 8); const R = 7.5, rl = 4.25, cx = w - R, cy = 7.5; const dd = R + rl - 2.5;
  let lp = ''; let W = w;
  if (loop) { const lc = [cx + dd, cy]; const a = (dd * dd + R * R - rl * rl) / (2 * dd); const hh = Math.sqrt(R * R - a * a); const P1 = [cx + a, cy - hh], P2 = [cx + a, cy + hh];
    // the arc leaves P1, runs round the far side and ends at the head's base; the head's tip is P2 (on the rim)
    const ang = (p) => Math.atan2(p[1] - lc[1], p[0] - lc[0]); const a2 = ang(P2); const hl = 3.2, hw = 2.6; const ab = a2 - (2 * Math.asin(hl / (2 * rl)));
    const Bp = [lc[0] + rl * Math.cos(ab), lc[1] + rl * Math.sin(ab)]; const ax = unit(sub(P2, Bp)); const nn = perp(ax);
    lp = `<path class="bw-mn-l" d="M${r3(P1[0])} ${r3(P1[1])}A${rl} ${rl} 0 1 1 ${r3(Bp[0])} ${r3(Bp[1])}"/><path class="bw-mn-h" d="M${r3(P2[0])} ${r3(P2[1])}L${r3(Bp[0] + nn[0] * hw / 2)} ${r3(Bp[1] + nn[1] * hw / 2)}L${r3(Bp[0] - nn[0] * hw / 2)} ${r3(Bp[1] - nn[1] * hw / 2)}Z"/>`;
    W = Math.ceil(lc[0] + rl + 0.5); }
  return `<svg class="bw-mn" width="${W}" height="15" viewBox="0 0 ${W} 15" aria-hidden="true"><rect class="bw-mn-r" x=".75" y=".75" width="${w - 1.5}" height="13.5" rx="6.75"/><text class="bw-mn-t" x="${r3(w / 2)}" y="11.1" text-anchor="middle">${t}</text>${lp}</svg><span class="sr-only">${said || ` ${t}${loop ? ' (lord at home)' : ''}`}</span>`;
}
/** A bhāva in words: a terminal as its mini node, any other as its bold numeral. */
const nodeRef = (h) => (TERM.has(h) ? miniNode(h) : `<b>${h}</b>`);
const SEP = '<span class="sep">·</span>';
const listAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const exWord = (m) => klassWord(exItem(m[0], m[1])) || '';
/** An exchange in words: its class and "exchange", or "exchange (class undetermined …)". */
const exPhrase = (m) => (exWord(m) ? `${exWord(m)} exchange` : `exchange (${UNKLASS})`);
const exMark = (t) => `${miniNode(t.members[0])}${ICO.ex}${miniNode(t.members[1])}`;
/** Whether an exchange's class word is on the web in every state: a chip beside its pair (an on-pair chip yields to
    the dot, and a pair with no chip has none). */
const exOnWeb = (m) => { const L = st.G && LAYOUT.get(layKey(st.G)); return !!(L && L.chips.some((q) => q.mode === 'beside' && m.includes(q.X) && m.includes(q.Y))); };
/** r2: where the chains end (OV2's terminals), drawn as the web draws them, and how many bhāvas lead to the largest
    (the convergence: the web's main insight, kept on screen at every width). fit: 0 as written; 1 "bhāvas" dropped
    from the count; 2 also "exchange" after the class word; 3 also the word "Ends:" (the inked mini nodes say it); 4 the
    count compact ("11 of 12 → ②"). Never an ellipsis, never the count dropped (audit: readout()). */
const READOUT_FITS = 4;
const bigBasin = () => D.cycles.terminals.reduce((a, b) => (b.basin.length > a.basin.length ? b : a));
function readoutHtml(fit = 0) {
  const Ts = D.cycles.terminals; const big = bigBasin(); const parts = [];
  for (const t of Ts) if (t.kind === 'own') parts.push(miniNode(t.members[0], true, ` ${t.members[0]}, lord at home`));
  for (const t of Ts) if (t.kind === 'exchange') { const w = exWord(t.members); parts.push(`${exMark(t)}${w ? ` ${sa(w)}` : ''}${w && fit >= 2 ? '' : ' exchange'}`); }
    else if (t.kind === 'cycle') parts.push(t.members.concat(t.members[0]).map((m) => miniNode(m)).join(ICO.arw));
  const n = big.basin.length; const bh = fit >= 1 ? '' : ` ${sa('bhāvas')}`; const to = big.members.map((m) => miniNode(m)).join('');
  const lead = fit >= 4 ? `${n === 12 ? 'all 12' : `${n} of 12`}${ICO.arw}${to}` : n === 12 ? `all 12${bh} lead there` : `${n} of 12${bh} ${n === 1 ? 'leads' : 'lead'} to ${to}`;
  return `${fit >= 3 ? '' : '<span class="bw-ends">Ends:</span> '}${parts.join(SEP)}${SEP}${lead}`;
}
/** The readout's title: the same, in words. */
function readoutTitle() {
  const Ts = D.cycles.terminals; const own = Ts.filter((t) => t.kind === 'own').map((t) => t.members[0]); const out = [];
  if (own.length) out.push(`${own.length > 1 ? 'Lords' : 'Lord'} at home in ${listAnd(own.map(String))}`);
  for (const t of Ts) if (t.kind === 'exchange') out.push(`${exPhrase(t.members)} of ${t.members.join(' and ')}`); else if (t.kind === 'cycle') out.push(`cycle ${t.members.join(', ')}`);
  return `Where the chains end (their nodes' rims are inked in the web): ${out.join('; ')}. ${Ts.map((t) => `${t.basin.length} of 12 bhāvas ${t.basin.length === 1 ? 'leads' : 'lead'} to ${t.members.join(' / ')}`).join('; ')}`;
}
function ariaLabel() {
  const Ts = D.cycles.terminals; const own = Ts.filter((t) => t.kind === 'own').map((t) => `house ${t.members[0]}`);
  const parts = []; if (own.length) parts.push(`${listAnd(own)} (${own.length > 1 ? 'lords' : 'lord'} in ${own.length > 1 ? 'their' : 'its'} own house)`);
  for (const t of Ts.filter((x) => x.kind === 'exchange')) { const it = exItem(t.members[0], t.members[1]); parts.push(`the ${klassWord(it) ? `${klassWord(it)} ` : ''}exchange of houses ${t.members.join(' and ')}${it ? ` (${it.participants.map((p) => GR[p].en).join(' and ')}${klassWord(it) ? '' : `; ${UNKLASS}`})` : ''}`); }
  for (const t of Ts.filter((x) => x.kind === 'cycle')) parts.push(`the cycle of houses ${t.members.join(', ')}`);
  return `Bhāveśa ${MOON ? 'from the Candra lagna (the Lagna undetermined)' : 'of the D1 from Lagna'}; chains end at ${listAnd(parts)}`;
}
/** The follow readout: OV2's path from the focused bhāva as far as the dot has gone (terminal bhāvas as mini nodes, a
    lord at home's hop as its loop), and once the chain closes, what it ends in. An exchange whose class word is not on
    the web in every state is named from the first hop. */
function followParts(F) {
  const seen = F.path.slice(0, F.hops + 1); const term = D.cycles.terminals[D.cycles.terminalOf[F.path[0]]];
  const at = seen[seen.length - 1]; const ended = F.p >= 1 && F.hops >= F.path.length - 1;
  const end = term.kind === 'own' ? `<span class="bw-ends">ends at </span>${miniNode(at)}<span class="bw-ends"> (lord at home)</span>` : term.kind === 'exchange' ? `<span class="bw-ends">ends in </span>${exMark(term)}${exWord(term.members) ? ` ${sa(exWord(term.members))}` : ''}<span class="bw-ends"> exchange</span>` : '<span class="bw-ends">ends in a </span>cycle';
  const endSaid = term.kind === 'own' ? `ends at house ${at}, its lord in its own house` : term.kind === 'exchange' ? `ends in the ${exPhrase(term.members)} of houses ${term.members.join(' and ')}` : 'ends in a cycle';
  return { seen, ended, end, endSaid, term };
}
/** The follow readout as keyed parts: a part whose text changes cross-fades; the rest stays still. */
function followItems(F) {
  const P = followParts(F); const items = [{ k: 'n0', h: nodeRef(P.seen[0]) }];
  for (let i = 1; i < P.seen.length; i++) { const nx = i === P.seen.length - 1 && F.p < 1;
    items.push(P.seen[i] === P.seen[i - 1] ? { k: `l${i}`, h: miniLoop(), nx } : { k: `n${i}`, h: `${ICO.arw}${nodeRef(P.seen[i])}`, nx }); }
  const sayEx = P.term.kind === 'exchange' && !exOnWeb(P.term.members);
  if (P.ended) items.push({ k: 'end', h: `${SEP}${P.end}` });
  else if (sayEx) items.push({ k: 'tx', h: `${SEP}<span class="bw-ends">to </span>${exMark(P.term)} ${sa(exWord(P.term.members))}` });
  return items;
}
/** The loop of a lord at home's hop, drawn on the mini node before it (the readout has no gap between the two). */
function miniLoop() { const m = miniNode(1, true); const w = +/width="(\d+)"/.exec(m)[1]; return m.replace(/<rect[^>]*\/><text[^>]*>1<\/text>/, '').replace(`width="${w}" height="15" viewBox="0 0 ${w} 15"`, `width="${w - 15}" height="15" viewBox="15 0 ${w - 15} 15"`).replace(/<span class="sr-only">[^<]*<\/span>/, '<span class="sr-only"> (lord at home)</span>'); }
/** Said: each hop "to h", a lord at home's hop "stays in h (lord at home)" (round 2: "11 to 11" read as a move). */
function followSaid(F) {
  const P = followParts(F); const said = P.seen.map((h, i) => (i === 0 ? `${h}` : h === P.seen[i - 1] ? `, stays in ${h} (lord at home)` : ` to ${h}`)).join('');
  const loopSaid = P.seen.length > 1 && P.seen[P.seen.length - 1] === P.seen[P.seen.length - 2];
  return P.ended ? `${said}; ${P.term.kind === 'own' && loopSaid ? `the chain ends at house ${P.seen[P.seen.length - 1]}` : P.endSaid}` : said; }
/** The live region: said at once (a timer would be a DOM change after the motion landed, under reduced motion too). */
function announce(msg) { const el = document.getElementById('bw-live'); if (el && el.textContent !== msg) el.textContent = msg; }

/* =============================================================================================
   Checks (fail closed) and the rule line. Each check compares data fields with data fields and names what it compares
   with: the engine JSON (data.js), the prototype's own tables (core.js, compared by the generator), or the oracle's own
   output (oracle to oracle). D24: no lord, count or exchange is worked out here.
   ============================================================================================= */
function checks() {
  const mine = D.checks || []; const meta = K.state.meta; const all = meta.checks.concat(mine); const nOk = all.filter((x) => x.ok).length;
  const by = (a) => mine.filter((x) => x.against === a); const okN = (xs) => `${xs.filter((x) => x.ok).length}/${xs.length}`;
  const names = (xs) => [...new Set(xs.map((x) => x.name))].join('; ');
  const oracleOk = !!meta.ok && !!D.ok && nOk === all.length;
  const oracleTitle = `tools/gen.py ${okN(meta.checks)} (this state's natal, today and series data, shared by every instrument) · tools/gen_08-bhavesha-web.py ${okN(mine)}: `
    + `${okN(by('engine'))} against this state's engine JSON (${names(by('engine'))}); ${okN(by('prototype'))} against the prototype's core.js (${names(by('prototype'))}); `
    + `${okN(by('oracle'))} oracle-internal (${names(by('oracle'))})${all.some((x) => !x.ok) ? ` · failed: ${all.filter((x) => !x.ok).map((x) => x.name).join('; ')}` : ''}`;
  const oracle = K.rule.check(`Oracle ${nOk}/${all.length}`, oracleOk, oracleTitle);
  if (UNDET) return [oracle];
  const bad = [];
  if (ROWS.length !== 12) bad.push(`${ROWS.length} rows from OV1; expected 12`);
  else if (MOON) { const E = D.engineFromMoon;   // the engine's own placements counted from its Moon's sign (generator; D24: no counting here)
    if (!E) bad.push('the engine placements counted from its Moon (engineFromMoon) are missing');
    else { if (D.refSign !== E.moonSign || CRAW.bodies.Mo.sign !== E.moonSign) bad.push(`bhāva 1 is ${J.SIGNS[D.refSign].abbr}, the engine's Moon is in ${J.SIGNS[CRAW.bodies.Mo.sign].abbr}`);
      for (const r of ROWS) { const lh = FAULT && r.h === 7 ? (r.lordHouse % 12) + 1 : r.lordHouse; const eh = E.houseOf[r.lord];
        if (r.lord === 'Ra' || r.lord === 'Ke') bad.push(`bhāva ${r.h}: a node as lord`);
        if (eh !== lh) bad.push(`bhāva ${r.h}: lord ${r.lord} drawn in ${lh}, the engine's ${r.lord} sign counts ${eh} from its Moon's`);
        if (E.cuspSigns[r.h - 1] !== r.sign) bad.push(`bhāva ${r.h}: sign ${J.SIGNS[r.sign].abbr}, the engine's bhāva ${r.h} from its Moon is ${J.SIGNS[E.cuspSigns[r.h - 1]].abbr}`); } } }
  else for (const r of ROWS) { const lh = FAULT && r.h === 7 ? (r.lordHouse % 12) + 1 : r.lordHouse; const eh = c.houses.houseOf[r.lord];
    if (r.lord === 'Ra' || r.lord === 'Ke') bad.push(`bhāva ${r.h}: a node as lord`);
    if (eh !== lh) bad.push(`bhāva ${r.h}: lord ${r.lord} drawn in ${lh}, the engine places ${r.lord} in ${eh}`);
    if (c.houses.wholeSign.cuspSigns[r.h - 1] !== r.sign) bad.push(`bhāva ${r.h}: sign ${J.SIGNS[r.sign].abbr}, the engine's cusp sign is ${J.SIGNS[c.houses.wholeSign.cuspSigns[r.h - 1]].abbr}`); }
  const proto = by('prototype');
  if (!proto.length || proto.some((x) => !x.ok)) bad.push(`the generator's comparison of OV1's lords with the prototype's sign-lord table (core.js) ${proto.length ? 'failed' : 'is missing'}`);
  // exchanges: OV2's exchange terminals (the 2-cycles of the lordship map, an oracle field) against the yogas oracle's
  // parivartana items; the drawn strands are held to both in audit()
  const key = (m) => m.slice().sort((x, y) => x - y).join('–');
  const ov2 = D.cycles.terminals.filter((t) => t.kind === 'exchange').map((t) => key(t.members)).sort();
  const items = D.exchanges.map((e) => key(e.houses)).sort();
  // a class is a word of the yogas oracle, or (the time unknown only) null with the generator's reason
  const klassOk = (e) => (e.klass === null ? !TK && !!e.klassWhy : !!WORD[e.klass]);
  const eng = mine.find((x) => /parivartana pairs vs engine yogas/.test(x.name)); const engK = mine.find((x) => /parivartana classes vs engine yogas/.test(x.name));
  const skip = (D.skipped || []).find((x) => /parivartana pairs vs engine yogas/.test(x.check));
  const exOk = ov2.join() === items.join() && D.exchanges.every(klassOk) && (!eng || eng.ok) && (!engK || engK.ok); const nEx = items.length;
  // what the engine side of this check is, in the generator's words (never a reason the data does not carry)
  const engSay = eng ? `The engine's own yogas (${D.engineSource ? D.engineSource.sections : 'engine'}) agree on the pairs${engK ? ` (${eng.ok ? 'pass' : 'FAIL'}) and on the classes (${engK.ok ? 'pass' : 'FAIL'})` : ` (${eng.ok ? 'pass' : 'FAIL'})`}${D.engineYogas && D.engineYogas.note ? `; ${D.engineYogas.note}` : ''}.`
    : `Oracle to oracle: ${skip ? skip.why : 'the generator wrote no engine comparison'}.`;
  const unk = D.exchanges.filter((e) => e.klass === null).map((e) => `${key(e.houses)}: ${e.klassWhy}`);
  return [
    K.rule.check('12 threads', !bad.length, bad.length ? bad.join('; ')
      : `12 lords from OV1 (nodes own no sign): ${MOON ? "each lord's bhāva = its engine sign counted from the engine's Moon sign (bodies.Mo.sign); each bhāva's sign = the Moon's sign counted on" : "each lord's bhāva = engine houses.houseOf; each cusp sign = engine houses.wholeSign.cuspSigns"}; the lords = the prototype's sign-lord table (core.js SIGN_LORD), compared by tools/gen_08-bhavesha-web.py (${okN(proto)}), and ${MOON
        ? "each thread's end = its lord's Rāśi cell in the graha table below (the row's data-sign), as the bhāva of that sign counted from the Moon's (T-EQ, audit; the table's Bhāva column is the Lagna's, undetermined with the birth time unknown)"
        : "each thread's end = its lord's Bhāva cell and its origin one of its lord's Owns cells in the graha table below (T-EQ, audit)"}`),
    K.rule.check(`${nEx} exchange${nEx === 1 ? '' : 's'} = yogas`, exOk,
      `OV2 exchange terminals (2-cycles of the lordship map): ${ov2.join(', ') || 'none'}; parivartana items of the yogas oracle (rule ${D.sources.exchangeRule}, ${D.sources.exchangeText}): ${items.join(', ') || 'none'}${unk.length ? ` (class undetermined: ${unk.join('; ')})` : ''}. ${engSay}`),
    oracle,
  ];
}
/** The rule line, by a ladder of fits (never an ellipsis): lv 0 as written; 1 the convention tag and the oracle check
    shorten; 2 the rule drops "whole sign · counted inclusively" (into its title); 3 the nodes tag goes too (its words
    stay in the rule's title); 4 the convention tag goes (its words into the title); 5 the unknown-time web's "Lagna
    undetermined" tag reads "time unknown" and "polar Lagna" reads "polar" (their words in their titles); 6 the
    unknown-time tag goes into the rule's title (the frame words lead r2 at that width and the D1 card beside it says
    why). The "polar" tag stays at every level. K.rule.fit then drops the source and collapses the checks.
    The convention tags ("nodes: no lordship", the exchange class) are drawn as plain caption words in a hairline
    (page CSS: never heavier than the rule they qualify); the exchange-class tag only while a class is drawn (an
    exchange whose class the birth time leaves undetermined has none to qualify). */
const CLASSED = () => D.exchanges.some((e) => !!klassWord(e));
function rule(cks, lv = 0) {
  const nodes = `Rāhu and Ketu, the lunar nodes, own no sign: ${D.sources.nodes}`;
  if (UNDET) return { what: `${sa('Bhāveśa')}: f(X) = ${sa('bhāva')} of X’s lord, from the ${sa('Lagna')}`, full: `Bhāveśa: f(X) = bhāva of X’s lord, counted from the Lagna`, source: `${D.sources.lords} · R19`,
    tags: [{ t: 'Lagna undetermined', kind: 'unv', title: undetText(true) }], checks: cks };
  // the unknown-time tag down to level 5; at 6 (1280's 272 px) it goes into the rule's title, the frame words leading
  // r2 ("from Candra lagna") and the D1 card's message beside it saying the same
  const tags = MOON && lv < 6 ? [{ t: lv >= 5 ? 'time unknown' : 'Lagna undetermined', kind: 'unv', title: undetText(true) }] : [];   // the kit escapes tag text
  if (POLAR) tags.push({ t: lv >= 5 ? 'polar' : 'polar Lagna', kind: 'unv', title: polarText(true) });   // at every level, as the unknown-time tag
  if (lv < 3) tags.push({ t: 'nodes: no lordship', kind: 'conv', title: nodes });
  if (CLASSED() && lv < 4) tags.push({ t: lv >= 1 ? 'convention' : 'class by bhāvas · convention', kind: 'conv', title: `Convention: a parivartana is classed (Mahā, Khala, Dainya) by the two bhāvas whose lords exchange (yogas §3.16: hA and hB, the bhāvas the two grahas occupy). The grahas' other lordships are not considered, although yogas §3.16's prose ("an exchange involving the 6th, 8th or 12th lord") could be read to count them. ${D.sources.exchangeText} · ${D.sources.exchange}` });
  const ck = lv >= 1 ? cks.map((x) => (/^Oracle /.test(x.label) ? Object.assign({}, x, { label: x.label.replace(/^Oracle /, '') }) : x)) : cks;
  const conv = CLASSED() && lv >= 4 ? ' · convention: a parivartana is classed by the two bhāvas whose lords exchange' : '';
  const from = MOON ? 'from the Candra lagna' : 'D1';
  const full = `Bhāveśa (${from}): f(X) = bhāva of X’s lord · whole sign · counted inclusively${lv >= 3 ? ` · ${nodes}` : ''}${conv}${MOON && lv >= 6 ? ` · ${undetText()}` : ''}`;
  const what = lv >= 2 ? `f(X) = ${sa('bhāva')} of X’s lord` : `${sa('Bhāveśa')} (${MOON ? sa('Candra lagna') : 'D1'}): f(X) = ${sa('bhāva')} of X’s lord · whole sign · counted inclusively`;
  return { what, full, source: `${D.sources.lords} · ${D.sources.counting}`, tags, checks: ck };
}
function drawRule(cks) {
  const el = document.querySelector(`[data-rule="${ID}"]`); if (!el) return; const w = Math.round(el.clientWidth); if (st.ruleW === w && el.childNodes.length) return; st.ruleW = w;
  const fits = () => { const wh = el.querySelector('.rl-what'); return el.scrollWidth <= el.clientWidth + 1 && (!wh || wh.scrollWidth <= wh.clientWidth + 0.5); };
  // each level drops words from the one before, so the first that fits is found by bisection (first paint, perf: a
  // level is a re-layout of the page); with the Lagna undetermined the one line is drawn as it is
  let fit = 0; const draw = (lv) => { const R = rule(cks, lv); el.innerHTML = K.rule.line(R);
    const wh = el.querySelector('.rl-what'); if (wh) wh.setAttribute('title', `Rule · ${R.full} · ${R.source}`);   // plain text: the kit escapes the markup
    fit = K.rule.fit(el); return fits(); };
  let lo = 0, hi = UNDET ? 0 : 6, at = -1;
  while (lo < hi) { const mid = (lo + hi) >> 1; at = mid; if (draw(mid)) hi = mid; else lo = mid + 1; }
  if (at !== lo) draw(lo); const lv = lo;
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.ruleFit = { lv, kit: fit, fits: fits() };
}

/* =============================================================================================
   Render (cold, audited) and motion frames, into one persistent <svg> (keyboard focus never leaves it). The card is
   the chart card beside it plus its rule line: header r1 (22) + r2 (the readout, on the companions' caption line) as
   tall as theirs, so the body's top is their chart's top and the body exactly the web (W = s + 2).
   ============================================================================================= */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
const svgOf = () => { const el = body(); return el && el.querySelector(':scope > svg.inst.bw'); };
/** The Overview's chart size s, by the Observatory's own rule (DESIGN §4.1; screens.js mountChart, which the kit's
    companion mount repeats): the slot's measured edge less the 2 × 17 px inset and the 2 × 1 px pad, never above the
    324 the workspace is designed around; 270 at 1280, 299 at 1366, 324 at ≥ 1440. Every slot of the row draws at it,
    the web included, and the cards' height follows it (--bw-s on the canvas: a chart card is s + 65). */
const SLOT_REF = 324, SLOT_PAD = 2 * 17 + 2;
function slotS() {
  const cv = document.querySelector('.canvas'); const row = cv && cv.querySelector(':scope > .bw-row'); if (!row) return null;
  const k = [...row.children].find((x) => x.matches('.panel.slot, .icard:not(.ic-collapsed)') && x.getClientRects().length); if (!k) return null;
  const s = Math.min(SLOT_REF, Math.floor(k.getBoundingClientRect().width - SLOT_PAD)); const v = `${s}px`;
  if (cv.style.getPropertyValue('--bw-s') !== v) cv.style.setProperty('--bw-s', v); return s;
}
/** Where the web sits in the card body: centred, its top on the companion chart's top (the body's top, by the card's
    anatomy; measured once per body size, never below the body's room). */
function placeOf(el, W, H) {
  const k = `${el.clientWidth}|${el.clientHeight}|${W}|${H}`; if (st.place && st.place.k === k) return st.place;
  const top0 = el.getBoundingClientRect().top; const cw = [...document.querySelectorAll('.bw-row [data-mount="companionChart"]')].find((x) => x.getClientRects().length);
  const svgTop = Math.max(0, Math.min(cw ? Math.round(cw.getBoundingClientRect().top - top0) : 0, el.clientHeight - H));
  // centred as the Observatory centres its chart in the slot (fractional: the web's frame lands on the charts' columns)
  return (st.place = { k, svgTop, left: Math.max(0, r3((el.getBoundingClientRect().width - W) / 2)) });
}
const cardEl = () => document.querySelector(`.icard[data-inst="${ID}"]`);
const roEl = () => { const cd = cardEl(); return cd && cd.querySelector('.ic-h .bw-ro'); };
/** The frame words: r1's caption where its first part fits beside the picker, Copy and Collapse (≥ 1440 for the
    reference chart); else they lead r2, before the readout. Measured once per header width. */
function fitFrame() {
  const cd = cardEl(); const hd = cd && cd.querySelector(':scope > .ic-h'); if (!hd) return; const w = hd.clientWidth; if (!w || st.frameW === w) return; st.frameW = w;
  cd.classList.remove('bw-r2frame'); const hn = hd.querySelector(':scope > .h-note');
  if (hn && !UNDET) K.rule.fitCaption(hn); if (UNDET || !hn || hn.scrollWidth > hn.clientWidth + 1) cd.classList.add('bw-r2frame');
  lastRo = '';   // the readout's room changed: fit it again
}
function paint(el, S) {
  const html = S.svg({ label: ariaLabel(), role: 'group', tab: true, cls: 'bw' }).replace(/<g class="l-(back|fill|line|ink|text|top|hit)">/g, '<g class="l-$1" aria-hidden="true">');
  let svg = svgOf(); const P = placeOf(el, S.W, S.H);
  if (!svg) { el.innerHTML = html; lastRo = ''; svg = svgOf(); svg.setAttribute('aria-roledescription', 'lords’ web'); }
  else { if (+svg.getAttribute('width') !== S.W) { svg.setAttribute('width', S.W); svg.setAttribute('height', S.H); svg.setAttribute('viewBox', `0 0 ${S.W} ${S.H}`); }
    const al = ariaLabel(); if (svg.getAttribute('aria-label') !== al) svg.setAttribute('aria-label', al);
    svg.innerHTML = html.slice(html.indexOf('>') + 1, html.lastIndexOf('</svg>')); }
  const pos = `left:${P.left}px;top:${P.svgTop}px`; if (svg.getAttribute('style') !== pos) svg.setAttribute('style', pos);
  return svg;
}
/** R19: no Lagna, no web. The card body says why, in the state's own words; the companions beside it stay. */
function drawUndetermined(el) {
  const msg = undetText(); const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
  V.undetermined = msg; V.withheld = `undetermined: ${msg}`; st.S = null; st.withheld = true; fitFrame();
  if (!el.querySelector(':scope > .bw-undet')) el.innerHTML = `<div class="empty bw-undet" role="note" title="${esc(undetText(true))}">${J.ico('clock', 's14')}<span><b>Lordship undetermined.</b> ${esc(msg.replace(/^lordship[^:]*: /, '').replace(/^./, (x) => x.toUpperCase()))}</span></div>`;
  syncFollowButton();
}
function render(o = {}) {
  const el = body(); if (!el || !K.card.open(ID) || !el.getClientRects().length || el.closest('.bw-park')) return;   // a collapsed, segment-hidden or parked card is not drawn
  if (!st.cks) st.cks = checks(); const cks = st.cks; drawRule(cks);
  if (UNDET) { drawUndetermined(el); return; }
  // the slot's s; the frame is the chart's square less what the rule line under it takes (the kit's body, card − 76:
  // h = s − 13 in the chart card's s + 65), so the web's card is exactly as tall as the charts' beside it
  const s = slotS() || SLOT_REF; const G = geometry(s, Math.min(s, Math.floor(el.clientHeight) - 2)); st.G = G;
  if (K.rule.withhold(ID, el, cks, 'below')) {
    st.S = null; st.withheld = true; el.classList.add('withheld'); lastRo = ''; const ro = roEl(); if (ro) ro.innerHTML = '';
    const msg = el.querySelector('.empty.err span'); if (msg) msg.setAttribute('title', 'Engine fields: houses.houseOf, houses.wholeSign.cuspSigns');
    fitFrame(); syncFollowButton(); return;   // the frame words move to r2 where r1 cannot hold them, as with a web drawn
  }
  st.withheld = false; el.classList.remove('withheld');
  // a focus change: the last overlays fade out from the opacity on screen, the new ones REVEAL in
  if (o.reveal && st.S && st.live && K.motion.frame === null) { captureGhost(null); st.ovClk = clockNew('REVEAL_IN'); }
  st.rendering = true;
  try {
    const S = build(G, o); st.S = S; const svg = paint(el, S); syncClocks(svg);
    svg.classList.toggle('following', !!st.follow);
    if (o.cold || o.force) svg.getBoundingClientRect();   // first paint and perf runs: style + layout in the timed region
    K.companion.applyReveal();
  } finally { st.rendering = false; }
  readout(); if (o.cold) queueFit();
  if (o.audit) { if (o.defer && st.live && K.motion.frame === null) deferAudit(); else audit(); }
}
/** The audit after an interaction runs once every motion it started has settled (the REVEALs, the ghosts, the readout's
    cross-fade, a hop), then prunes the finished ghosts with a re-draw: it never lands inside a REVEAL. A newer
    interaction's audit supersedes a pending one. */
let auditTimer = null;
function settleMs() {
  let m = 0; for (const id of [st.ovClk, st.hv && st.hv.clk, st.wordIn && st.wordIn.clk, ...st.ghosts.map((g) => g.clk)]) if (id) m = Math.max(m, clockLeft(id));
  m = Math.max(m, st.roT + K.motion.ms('REVEAL_IN') - performance.now()); if (st.follow && st.follow.p < 1 && K.motion.active.has(`${ID}:follow`)) m = Math.max(m, 60);
  return m;
}
function deferAudit() { clearTimeout(auditTimer); if (window.__perfRun) return; auditTimer = setTimeout(function tick() { const m = settleMs(); if (m > 0) { auditTimer = setTimeout(tick, m + 20); return; } auditTimer = null;
  if (st.S && (st.S.info.ghosts || st.S.info.ovClk || st.S.info.hvClk)) render(); audit(); }, settleMs() + 20); }
/** r2. The rest readout, or the follow's path as keyed parts: a part that appears fades in (--dur-fast); the bhāva
    being reached turns from --text-3 to --text-1 by a colour transition; nothing else on the line moves. */
let lastRo = '';
function readout() {
  fitFrame(); const ro = roEl(); if (!ro) return; const F = st.follow;
  const items = F ? followItems(F) : [{ k: 'rest', h: readoutHtml() }]; ro.title = F ? followSaid(F) : readoutTitle();
  const sig = (F ? 'f' : 'r') + items.map((i) => `${i.k}\u0001${i.h}\u0001${i.nx ? 1 : 0}`).join('\u0002'); if (sig === lastRo) return;
  const anim = st.live && K.motion.frame === null && lastRo !== '' && K.motion.ms('REVEAL_IN') > 0; if (anim) st.roT = performance.now();
  const host = F ? ro.querySelector(':scope > .bw-fol') : null; const sameMode = F ? !!host : !!ro.querySelector(':scope > .bw-p[data-k="rest"]');
  lastRo = sig;
  const span = (i, fade) => `<span class="bw-p${i.nx ? ' nx' : ''}${fade ? ' bw-xf' : ''}" data-k="${i.k}" data-h="${esc(i.h)}">${i.h}</span>`;
  if (!sameMode) { const html = items.map((i) => span(i, anim)).join(''); ro.innerHTML = F ? `<span class="bw-fol">${html}</span>` : html; }
  else {
    const box = F ? host : ro; const have = new Map([...box.querySelectorAll(':scope > .bw-p')].map((e) => [e.dataset.k, e])); const keep = new Set();
    // a new part goes in after the part before it (never moved later: a moved node would restart its fade)
    let prev = null;
    for (const i of items) { const e = have.get(i.k); keep.add(i.k);
      if (e && e.dataset.h === i.h) { e.classList.toggle('nx', !!i.nx); prev = e; continue; }
      const tmp = document.createElement('span'); tmp.innerHTML = span(i, anim); const n = tmp.firstChild;
      if (e) e.replaceWith(n); else if (prev) prev.after(n); else box.prepend(n); prev = n; }
    for (const [k, e] of have) if (!keep.has(k)) e.remove();
  }
  // never an ellipsis: the ladder of readoutHtml(fit), or the follow's "Ends: " / "to " words (the terminal stays)
  const over = () => ro.scrollWidth > ro.clientWidth + 0.5; let fit = 0;
  if (!F) while (over() && fit < READOUT_FITS) { fit++; ro.innerHTML = `<span class="bw-p" data-k="rest" data-h="">${readoutHtml(fit)}</span>`; }
  else if (over()) ro.querySelectorAll('.bw-fol .bw-ends').forEach((e) => e.remove());
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.readout = { fit, over: over(), text: ro.textContent }; if (over()) err(`instrument ${ID}: the readout overflows its line (“${ro.textContent}”)`);
  // the convergence stays on screen (round 3: at 1280 it had gone to the title): the largest basin's count, as drawn
  if (!F) { const n = bigBasin().basin.length; const said = n === 12 ? 'all 12' : `${n} of 12`; if (!ro.textContent.includes(said)) err(`instrument ${ID}: the readout does not show the convergence (“${said}”): “${ro.textContent}”`); }
}
/** Instrument audit + T-ANG (node centres) + T-COUNT + T-EQ + the holds of rules 2–8 (words, key, dot, cursor). */
function audit() {
  const svg = svgOf(); const S = st.S; if (!svg || !S) return; const G = st.G; const { N, nu, rT } = G;
  const nOwn = ROWS.filter((r) => r.ownHouse).length; const shown = S.info.wordsShown;
  const nTok = ROWS.reduce((a, r) => a + r.occupants.length, 0);
  K.audit.instrument(ID, svg, S, { expect: { nodes: 12, threads: 12, loops: nOwn, exchangeThreads: 2 * D.exchanges.length, exchangeChips: shown.filter((q) => q.word).length, countTags: shown.filter((q) => !q.word).length, tokens: nTok, terminals: TERM.size, leaders: S.lay.leads.length } });
  const V = window.__verify.instruments[ID]; const bad = (m) => err(`instrument ${ID}: ${m}`); const Lay = S.lay;
  // T-COUNT: every count tag the data asks for is drawn (or named by a key line), every exchange pair drawn as strands
  const nTag = ROWS.filter((r) => r.dusthanaFrom && !r.ownHouse).length; if (Lay.tags.length + Lay.tagless.length !== nTag) bad(`T-COUNT ${Lay.tags.length} count tags placed and ${Lay.tagless.length} named, expected ${nTag}`);
  const exDrawn = [...new Set([...svg.querySelectorAll('path.bw-th.ex:not(.ov):not(.hv):not(.hvk)')].map((e) => +e.dataset.h))].sort((a, b) => a - b).join();
  const exWant = [...new Set(D.exchanges.flatMap((e) => e.houses))].sort((a, b) => a - b).join(); if (exDrawn !== exWant) bad(`exchange strands drawn from ${exDrawn || 'none'}, the parivartana items join ${exWant || 'none'}`);
  // leaders (rule 7): ≥ LEAD_MIN long, ≥ 1.5 px from every thread, ending LEAD_GAP short of their block; T-DIR needs
  // at least two that are not opposite (the gate measures the direction from them)
  const ldGeo = { n: Lay.leads.length, minLen: Infinity, threadGapMin: Infinity, skipped: Lay.leadSkipped };
  for (const q of Lay.leads) { ldGeo.minLen = Math.min(ldGeo.minLen, q.len); if (q.len < LEAD_MIN - 1e-6) bad(`leader of ${q.k} only ${r3(q.len)} px`);
    for (const x of Lay.samples) for (const p of x.out) ldGeo.threadGapMin = Math.min(ldGeo.threadGapMin, segDist([q.p0, q.p1], p)); }
  if (ldGeo.threadGapMin < 1.5 - 1e-6) bad(`a leader comes ${r3(ldGeo.threadGapMin)} px from a thread (needs 1.5)`);
  const ks = Lay.leads.map((q) => q.k); if (!ks.some((a) => ks.some((b) => { const d = Math.abs(a - b) % 12; return d && d !== 6; }))) bad(`only ${ks.length} leader${ks.length === 1 ? '' : 's'} (${ks.join(', ') || 'none'}): T-DIR needs two that are not opposite`);
  ldGeo.minLen = r3(ldGeo.minLen); ldGeo.threadGapMin = r3(ldGeo.threadGapMin);
  // T-ANG for the node circles (the kit reads line ends and tips only): drawn centre angle versus countTheta(k)
  const f = S.frames.count; for (const cEl of svg.querySelectorAll('circle.bw-node')) { const k = +cEl.dataset.node; const x = +cEl.getAttribute('cx'), y = +cEl.getAttribute('cy');
    const e = Math.abs(K.frame.sdiff(Math.atan2(y - f.cy, x - f.cx) / RAD, f.theta(k))); V.angleErrMax = Math.max(V.angleErrMax || 0, e); V.nodeAngleErrMax = Math.max(V.nodeAngleErrMax || 0, e);
    if (e > 0.01) bad(`T-ANG node ${k} drawn ${r3(e)}° off countTheta(${k})`); }
  // threads: no node they do not join; first piece on X's rim (±0.01 px); ≥ 60 % and ≥ 12 px of the track visible;
  // broken only by their own knock-out; head axis ≤ 30°
  const H = { visMin: Infinity, startErrMax: 0, foreignBreaks: 0, aimMax: 0 };
  for (const t of S.T.slice(1)) {
    for (let i = 0; i <= 64; i++) { const p = t.tr.at(t.tS + ((t.tTip - t.tS) * i) / 64); let hit = 0; for (let k = 1; k <= 12; k++) if (k !== t.X && k !== t.Y && dist(p, N[k]) < nu + 1) hit = k; if (hit) { bad(`thread ${t.X} → ${t.Y} passes through node ${hit}`); break; } }
    const P = S.info.pieces[t.X]; const first = svg.querySelector(`path.bw-th:not(.ov):not(.hv):not(.hvk)[data-h="${t.X}"]`);
    if (first && !(S.info.gap && S.info.gap.X === t.X)) { const m = /^M\s*([-\d.]+)[ ,]([-\d.]+)/.exec(first.getAttribute('d')); const e = Math.abs(dist([+m[1], +m[2]], N[t.X]) - rT); H.startErrMax = Math.max(H.startErrMax, e); if (e > 0.01) bad(`thread ${t.X} → ${t.Y}: first drawn piece starts ${r3(e)} px off X's rim`); }
    const vis = P.ps.reduce((a, p) => a + p.segs.reduce((q, s) => q + Math.hypot(s[2] - s[0], s[3] - s[1]), 0), 0); const frac = vis / P.track; H.visMin = Math.min(H.visMin, frac);
    const gapLen = S.info.gap && S.info.gap.X === t.X ? 2 * DOT_GAP : 0;
    if (frac + gapLen / P.track < 0.6 || vis + gapLen < 12) bad(`thread ${t.X} → ${t.Y}: only ${r3(vis)} px (${Math.round(frac * 100)} %) of its ${r3(P.track)} px drawn`);
    for (const q of Lay.knock.filter((k) => !k.own.includes(t.X))) if (trackPieces(t.tr, t.tS, t.tTip, [q.b]).length > 1 || [0.1, 0.3, 0.5, 0.7, 0.9].some((u) => inBox(q.b, t.tr.at(u)))) { H.foreignBreaks++; bad(`thread ${t.X} → ${t.Y} runs under another thread's chip or tag`); }
    for (const b of Lay.textAvoid) if ([...Array(33).keys()].some((i) => inBox(b, t.tr.at(t.tS + ((t.tTip - t.tS) * i) / 32)))) bad(`thread ${t.X} → ${t.Y} runs under a label`);
    if (!t.loop) { const a = S.info.heads[t.X].aim; H.aimMax = Math.max(H.aimMax, a); if (a > 30) bad(`thread ${t.X} → ${t.Y}: arrowhead ${r3(a)}° off the line to ${t.Y}'s centre`); }
  }
  // words on threads (rule 7), measured afresh from the drawn tracks: ν + 4 from every other node centre and ≥ 6 px from
  // every graha token; on its thread: the thread runs through it and keeps ≥ 10 px either side; beside its pair: 5.5–7.5 px
  // off it, the pair ≥ 2 px nearer than any other thread; a badge: its box 0.5 px off X's rim, ≥ 2 px from every thread,
  // X its nearest node
  const trk = S.T.slice(1).map((t) => { const pts = []; for (let i = 0; i <= 256; i++) pts.push(t.tr.at(t.tS + ((t.tTip - t.tS) * i) / 256)); return { t, pts }; });
  const dBox = (b, pts) => pts.reduce((m, p) => Math.min(m, boxDist(b, p)), Infinity);
  const tokMin = (b) => Math.min(...Lay.tokBoxes.map((q) => boxGap(q, b)));
  const words = []; let marginMin = Infinity, wordTokMin = Infinity;
  for (const q of Lay.chips.concat(Lay.tags)) { const nm = q.word || q.label; const own = (q.own || [q.X]).map((k) => S.T[k]);
    for (let k = 1; k <= 12; k++) if (!(q.mode === 'badge' && k === q.X) && boxDist(q.b, N[k]) < nu + 4 - 1e-6) bad(`“${nm}” ${r3(boxDist(q.b, N[k]) - nu)} px from node ${k} (needs ν + 4)`);
    const tg = tokMin(q.b); wordTokMin = Math.min(wordTokMin, tg); if (tg < TOK_CLEAR - 1e-6) bad(`“${nm}” ${r3(tg)} px from a graha token (needs ${TOK_CLEAR})`);
    let dOwn = Infinity, dOther = Infinity, other = null; for (const x of trk) { const d = dBox(q.b, x.pts); if (own.includes(x.t)) dOwn = Math.min(dOwn, d); else if (d < dOther) { dOther = d; other = x.t; } }
    const w = { word: nm, X: q.X, Y: q.Y, mode: q.mode, t: r3(q.q), dOwn: r3(dOwn), dOther: r3(dOther), nearestOther: other ? `${other.X}→${other.Y}` : null, margin: r3(dOther - dOwn), tokGap: r3(tg) };
    if (q.mode === 'on') { if (dOwn > 0) bad(`“${nm}” is drawn on its thread but the thread misses it by ${r3(dOwn)} px`); if (dOther < 2.5) bad(`“${nm}” ${r3(dOther)} px from thread ${w.nearestOther}`);
      for (const v of q.vis ? (Array.isArray(q.vis) ? q.vis : [q.vis]) : []) if (Math.min(v.before, v.after) < 10) bad(`“${nm}” leaves ${r3(Math.min(v.before, v.after))} px of its thread`); }
    else if (q.mode === 'beside') { marginMin = Math.min(marginMin, dOther - dOwn);
      if (dOwn < 5.5 - 1e-6 || dOwn > 7.5 + 1e-6) bad(`“${nm}” ${r3(dOwn)} px off its pair (5.5–7.5 px)`);
      if (dOther - dOwn < 2 - 1e-6) bad(`“${nm}” is ${r3(dOwn)} px from its pair but ${r3(dOther)} px from ${w.nearestOther}: it would read as that thread's`); }
    else if (q.mode === 'badge') { const dX = boxDist(q.b, N[q.X]); w.rim = r3(dX - rT);
      if (Math.abs(dX - rT - 0.5) > 0.05) bad(`“${nm}” stands ${r3(dX - rT)} px off bhāva ${q.X}'s rim (0.5: its outline meets the rim)`);
      if (Math.min(dOwn, dOther) < 2 - 1e-6) bad(`“${nm}” ${r3(Math.min(dOwn, dOther))} px from a thread (needs 2)`);
      if (Math.abs(q.ang) > Lay.badgeRule.arc + 1e-6) bad(`“${nm}” on bhāva ${q.X}'s rim ${r3(Math.abs(q.ang))}° from its thread's departure (≤ ${Lay.badgeRule.arc}°)`);
      if (dOther - dOwn < Lay.badgeRule.margin - 1e-6) bad(`“${nm}” at bhāva ${q.X} is ${r3(dOwn)} px from its thread but ${r3(dOther)} px from ${w.nearestOther}: it would read as that thread's`);
      const cx = [(q.b[0] + q.b[2]) / 2, (q.b[1] + q.b[3]) / 2]; let cOwn = Infinity, cOther = Infinity; for (const x of trk) { const d = Math.min(...x.pts.map((p) => Math.hypot(p[0] - cx[0], p[1] - cx[1]))); if (own.includes(x.t)) cOwn = Math.min(cOwn, d); else cOther = Math.min(cOther, d); }
      w.cOwn = r3(cOwn); w.cOther = r3(cOther); w.attr = q.attr; if (q.attr === 'centre' && cOther - cOwn < Lay.badgeRule.margin - 0.05) bad(`“${nm}” at bhāva ${q.X}: its centre is ${r3(cOwn)} px from its thread but ${r3(cOther)} px from another: it would read as that thread's`);
      for (let k = 1; k <= 12; k++) if (k !== q.X && (boxDist(q.b, N[k]) < nu + 8 - 1e-6 || boxDist(q.b, N[k]) < dX - 1e-6)) bad(`“${nm}” nearer node ${k} than its own bhāva ${q.X} allows`); }
    words.push(w); }
  // the corner key: every line ≥ 6 px from every graha token (8 wanted), 3 px from every thread, ν + 3 from every node
  const keyAll = Lay.keyStatic.lines.concat(S.info.keyDyn); let keyTokMin = Infinity;
  for (const q of keyAll) { const tg = tokMin(q.box); keyTokMin = Math.min(keyTokMin, tg); if (tg < TOK_CLEAR - 1e-6) bad(`key line “${q.txt}” ${r3(tg)} px from a graha token (needs ${TOK_CLEAR})`);
    if (!keyClear(G, Lay, q.box, 0)) bad(`key line “${q.txt}” touches a thread, a node or a word`); }
  // the key as drawn (round 4: two lines on one baseline read as one statement): each line read back from its marks
  // (data-kl), its swatch-to-words gap measured; two lines on one baseline stand ≥ 16 px apart and more than twice the
  // widest gap inside either (a ghost fading out is not read: the audit runs once the state has settled)
  const KL = new Map(); for (const e of svg.querySelectorAll('[data-kl]')) { if (e.closest('.bw-og.out')) continue; const b = e.getBBox(); if (!b.width && !b.height) continue;
    const k = e.dataset.kl; const q = KL.get(k) || { k, sw: null, wd: null, txt: '' }; const part = e.tagName === 'text' && e.dataset.kp === 'words' ? 'wd' : 'sw'; const bb = [b.x, b.y, b.x + b.width, b.y + b.height];
    q[part] = q[part] ? [Math.min(q[part][0], bb[0]), Math.min(q[part][1], bb[1]), Math.max(q[part][2], bb[2]), Math.max(q[part][3], bb[3])] : bb; if (part === 'wd') q.txt += e.textContent; KL.set(k, q); }
  const kls = [...KL.values()].map((q) => { const bx = [q.sw, q.wd].filter(Boolean); const box = [Math.min(...bx.map((b) => b[0])), Math.min(...bx.map((b) => b[1])), Math.max(...bx.map((b) => b[2])), Math.max(...bx.map((b) => b[3]))];
    return { ...q, box, inner: q.sw && q.wd ? Math.max(0, q.wd[0] - q.sw[2]) : 0 }; });
  const keyGeo = { lines: kls.length, innerGapMax: r3(Math.max(0, ...kls.map((q) => q.inner))), rowGapMin: null };
  for (let i = 0; i < kls.length; i++) for (let j = i + 1; j < kls.length; j++) { const a = kls[i], b = kls[j]; const ya = (a.box[1] + a.box[3]) / 2, yb = (b.box[1] + b.box[3]) / 2; if (Math.abs(ya - yb) >= 7) continue;
    const gap = Math.max(b.box[0] - a.box[2], a.box[0] - b.box[2]); keyGeo.rowGapMin = keyGeo.rowGapMin === null ? r3(gap) : Math.min(keyGeo.rowGapMin, r3(gap)); const need = Math.max(16, 2 * Math.max(a.inner, b.inner));
    if (gap < need - 1e-6) bad(`key lines “${a.txt}” and “${b.txt}” share a baseline ${r3(gap)} px apart (need ${r3(need)}: ≥ 16 and twice the widest swatch-to-words gap, ${r3(Math.max(a.inner, b.inner))})`); }
  // every exchange is named on screen in this state: by its chip on the web (drawn, not yielded) or in the readout
  const ro = (roEl() || {}).textContent || '';
  for (const e of D.exchanges) { const wd = klassWord(e); if (!wd) { if (!/exchange/.test(ro)) bad(`the exchange of ${e.houses.join(' and ')} (class undetermined) is named nowhere on screen`); continue; } const chip = shown.some((q) => q.word === wd && e.houses.includes(q.X) && e.houses.includes(q.Y)) && [...svg.querySelectorAll('text.bw-chip-t')].some((t) => t.textContent === wd);
    if (!chip && !ro.includes(wd)) bad(`the ${wd} exchange of ${e.houses.join(' and ')} is named nowhere on screen`); }
  // inks: the arrivals at the focus never take the plain thread's ink (threads and key swatches, every scheme and
  // contrast mode); a hovered graha's threads read ≥ 3:1 on the chart fill (WCAG 1.4.11), in an ink of their own
  const ink = (sel, prop = 'stroke') => { const e = svg.querySelector(sel); return e ? getComputedStyle(e)[prop] : null; };
  const rgb = (x) => { const m = /rgba?\(([^)]+)\)/.exec(x || ''); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (q) => { const f = (u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(q.r) + 0.7152 * f(q.g) + 0.0722 * f(q.b); };
  const ratio = (fg, bg) => { const a = rgb(fg), b = rgb(bg); if (!a || !b) return null; const o = { r: a.r * a.a + b.r * (1 - a.a), g: a.g * a.a + b.g * (1 - a.a), b: a.b * a.a + b.b * (1 - a.a) }; const l1 = lum(o), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const fillC = ink('rect.bw-bg', 'fill'); const plainC = ink('path.bw-th:not(.ex):not(.ov):not(.hv):not(.hvk)'); const fiC = ink('path.bw-th.fi'); const ki = { plain: ink('.bw-key-l:not(.fo):not(.fi):not(.hv)'), fi: ink('.bw-key-l.fi') };
  if (fiC && plainC && fiC === plainC) bad(`the arrivals at the focus are drawn in the plain thread ink (${fiC})`);
  if (ki.fi && ki.plain && ki.fi === ki.plain) bad(`the key's arrivals swatch has the plain thread's ink (${ki.fi})`);
  const hvC = ink('path.bw-th.hv'); V.inks = { fill: fillC, plain: plainC, arrivals: fiC, hover: hvC, plainRatio: plainC && r3(ratio(plainC, fillC)), hoverRatio: hvC && r3(ratio(hvC, fillC)) };
  if (hvC) { const h = ratio(hvC, fillC); if (h < 3) bad(`hovered threads ${r3(h)}:1 on the chart fill (needs 3:1)`); if (plainC && hvC === plainC) bad(`hovered threads drawn in the plain thread ink (${hvC})`); }
  // arrowheads at one node never overlap; ends ≥ 4 px apart
  if (Lay.geo.fanMinChord < 4) bad(`two thread ends on one rim only ${Lay.geo.fanMinChord} px apart`);
  const triHit = (a, b) => { const sepAx = (P, Q) => { for (let i = 0; i < 3; i++) { const e = sub(P[(i + 1) % 3], P[i]); const n = perp(e); const pa = P.map((p) => dot2(p, n)), pb = Q.map((p) => dot2(p, n)); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return true; } return false; }; return !sepAx(a, b) && !sepAx(b, a); };
  const hs = S.T.slice(1).map((t) => ({ t, tri: S.info.heads[t.X].tri })); let headHits = 0;
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) if (triHit(hs[i].tri, hs[j].tri)) { headHits++; bad(`arrowheads ${hs[i].t.X} → ${hs[i].t.Y} and ${hs[j].t.X} → ${hs[j].t.Y} overlap`); }
  // the follow dot: hidden under a node, or on its own thread where its rim touches no label and no other arrowhead; it
  // is the last mark on the line layer (nothing of the web runs over it)
  const triDist = (tri, p) => { const sgn = (a, b, c) => (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1]); const d1 = sgn(p, tri[0], tri[1]), d2 = sgn(p, tri[1], tri[2]), d3 = sgn(p, tri[2], tri[0]);
    if (!(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)))) return 0; let m = Infinity;
    for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; const ab = sub(b, a); const u = Math.max(0, Math.min(1, dot2(sub(p, a), ab) / (dot2(ab, ab) || 1))); m = Math.min(m, dist(p, add(a, mul(ab, u)))); } return m; };
  if (S.info.dot) { const p = S.info.dot.p; const hidden = S.info.dot.hidden; let headMin = Infinity;
    if (!hidden) { const covered = Lay.nums.map((q) => q.box);
      for (const t of S.texts) { if (covered.some((b) => t.box[0] >= b[0] - 1e-6 && t.box[2] <= b[2] + 1e-6 && t.box[1] >= b[1] - 1e-6 && t.box[3] <= b[3] + 1e-6)) continue;
        if (boxDist(t.box, p) < DOT_GAP + 1) { bad(`the follow dot touches “${t.s}”`); break; } }
      for (const t of S.T.slice(1)) { if (t.X === S.info.dot.cur) continue; for (const tri of [t.heads[baseWt(t)].tri, S.info.heads[t.X].tri]) headMin = Math.min(headMin, triDist(tri, p)); }
      if (headMin < DOT_GAP + 0.5) bad(`the follow dot comes ${r3(headMin)} px from another thread's arrowhead`);
      const lineKids = [...svg.querySelector('.l-line').querySelectorAll('path, circle')]; if (lineKids[lineKids.length - 1] !== svg.querySelector('circle.bw-dot')) bad('the follow dot is not the last mark on the line layer'); }
    V.dot = { seg: S.info.dot.seg, hidden, headMinPx: r3(headMin) }; } else V.dot = null;
  // the cursor ring clears every arrowhead arriving at its node and a loop's apex by ≥ 2 px
  if (S.info.ring) { const { k, r } = S.info.ring; for (const t of S.T.slice(1)) { if (t.Y !== k) continue; for (const p of t.heads[2].tri) if (dist(p, N[k]) > r - 1 - 1e-6) bad(`the keyboard ring crosses the arrowhead of ${t.X} → ${k}`);
      if (t.loop) { const apex = dist(N[k], t.tr.L) + t.r; if (r - 1 - apex < 2 - 1e-6) bad(`the keyboard ring comes ${r3(r - 1 - apex)} px from the loop of ${k}`); } } }
  V.geo = Object.assign({}, Lay.geo, { visibleMinFrac: r3(H.visMin), startOnRimErrMax: H.startErrMax, foreignBreaks: H.foreignBreaks, aimTipDrawnMax: r3(H.aimMax), headOverlaps: headHits,
    words, wordMarginMin: marginMin === Infinity ? null : r3(marginMin), wordTokenGapMin: wordTokMin === Infinity ? null : r3(wordTokMin), keyTokenGapMin: r3(keyTokMin), key: keyGeo, keyCorner: Lay.keyStatic.corner,
    keyLines: keyAll.map((q) => `${q.corner} ${q.cls || q.kind}: ${q.txt}`),
    chipless: Lay.chipless.map((q) => `${q.X}-${q.Y} ${q.word}: no room on or beside the pair, named in the readout`),
    tags: Lay.tags.map((q) => ({ X: q.X, label: q.label, mode: q.mode, t: r3(q.q), gap: q.gap, ang: q.ang })), tagless: Lay.tagless.map((q) => `${q.X}: ${q.n}`),
    chips: Lay.chips.map((q) => ({ pair: `${q.X}-${q.Y}`, mode: q.mode, t: r3(q.q), off: q.off, gap: q.gap, strandsVisible: q.vis ? q.vis.map((v) => [r3(v.before), r3(v.after)]) : null })), leaders: ldGeo });
  V.wedgeFallback = Lay.wedgeFallback;
  // chart.js's audit (token overlaps, regions, furniture, numeral clearance) holds its drawn set to As + the nine
  // grahas. Counted from the Candra lagna there is no Lagna to draw: the set is held here to the nine (no As, T-STATE),
  // and J.audit runs for its other checks with the Lagna named as absent by design (its token count corrected)
  if (MOON) { const got = S.A.drawn.filter((x) => !x.startsWith('(')).sort().join(','); const want = PLANETS.slice().sort().join(',');
    if (got !== want) bad(`drawn set ${got} ≠ the nine grahas ${want} (counted from the Candra lagna; no Lagna)`);
    J.audit(Object.assign({}, S.A, { regions: S.A.regions, drawn: S.A.drawn.concat(got === want ? ['As'] : []) })); if (got === want) window.__verify.tokens--; }
  else J.audit(Object.assign({}, S.A, { regions: S.A.regions }));
  // T-EQ: each token's sign and bhāva = the graha table's row (kit); each token's bhāva = where the chart it is counted
  // like draws that graha (the D1; from the Candra lagna, the Candra lagna chart); each thread = its lord's Bhāva and
  // Owns cells (from the Candra lagna the table's Bhāva is the Lagna's, undetermined: the lord's sign counted from the
  // Moon's instead)
  const tab = document.querySelector('.bw-lower .ctable'); if (!tab) bad('T-EQ the graha table is missing');
  else K.audit.eq(ID, svg, tab, MOON ? ['sign'] : ['house', 'sign']); let n = V.eqChecked || 0;
  const key = MOON ? 'Chandra' : 'D1'; const chName = MOON ? 'Candra lagna' : 'D1';
  const d1 = document.querySelector(`.bw-row [data-mount="companionChart"][data-key="${key}"] svg.chart`);
  if (d1) { const where = chartHouses(d1); const mine = {}; for (const t of svg.querySelectorAll('text.bw-tk')) mine[t.dataset.id] = +t.dataset.house;
    for (const [id, h] of Object.entries(where)) { n++; if (mine[id] !== h) bad(`T-EQ ${id} in bhāva ${mine[id]} on the web, ${h} in the ${chName} chart`); }
    if (Object.keys(where).length !== nTok) bad(`T-EQ the ${chName} chart shows ${Object.keys(where).length} grahas, the web ${nTok}`);
    // T-EQ order (round 4: the web drew House 2 Su Ma Me Ve beside the chart's Su Ve Ma Me): within a bhāva, every two
    // grahas both drawn keep the chart's reading order on the web (with the time unknown, both read the engine's degrees
    // at its working instant, local noon: no pair is excepted)
    const seqOf = (els, idOf, houseOf) => { const o = {}; for (const t of els) { const id = idOf(t); const hh = id && houseOf(t, id); if (hh) (o[hh] = o[hh] || []).push(id); } return o; };
    const webSeq = seqOf(svg.querySelectorAll('text.bw-tk'), (t) => t.dataset.id, (t) => +t.dataset.house); const chSeq = seqOf(d1.querySelectorAll('text.tk'), (t) => IDOF.get(t.textContent.trim()) || null, (t, id) => where[id]);
    let pairs = 0;
    for (const r of ROWS) { const wq = webSeq[r.h] || [], cq = chSeq[r.h] || [];
      for (let i = 0; i < cq.length; i++) for (let j = i + 1; j < cq.length; j++) { const x = cq[i], y = cq[j]; if (!wq.includes(x) || !wq.includes(y)) continue; pairs++; n++;
        if (wq.indexOf(x) > wq.indexOf(y)) bad(`T-EQ order: bhāva ${r.h} reads ${wq.join(' ')} on the web, ${cq.join(' ')} in the ${chName} chart (${y} before ${x})`); } }
    V.orderPairsChecked = pairs; }
  else if (K.card.open(ID) && !document.querySelector('.bw-row.ic-solo')) bad(`T-EQ the ${chName} chart is missing`);
  for (const r of ROWS) { const tr = tab && tab.querySelector(`tr[data-id="${r.lord}"]`); n += MOON ? 1 : 2;
    if (!tr) { bad(`T-EQ no table row for ${r.lord}`); continue; }
    if (MOON) { const sg = tr.dataset.sign; const row = /^\d+$/.test(sg || '') ? ROWS.find((x) => x.sign === +sg) : null; const hh = row ? row.h : null;   // the bhāva whose sign is the table's (OV1 rows: a lookup)
      if (hh !== r.lordHouse) bad(`T-EQ thread ${r.h} ends at ${r.lordHouse}, the table's ${r.lord} sign ${sg} is bhāva ${hh} from the Candra lagna`); continue; }
    if (+tr.dataset.house !== r.lordHouse) bad(`T-EQ thread ${r.h} ends at ${r.lordHouse}, table Bhāva of ${r.lord} ${tr.dataset.house}`);
    const owns = (tr.querySelector('td.owns') || {}).textContent || ''; if (!owns.split(/,\s*/).map(Number).includes(r.h)) bad(`T-EQ ${r.lord} owns “${owns}” in the table, thread from ${r.h}`); }
  V.eqChecked = n; auditNoon(); auditNulls();
}
/** T-STATE (unknown birth time), the spoken form the gate does not search: no graha whose spoken degree changes during
    the birth day (NOON_SAID, from the engine's arcs) is said or titled at its noon degree anywhere on the page;
    combustion is said as the engine has it (its noon flag, and while the engine leaves combustion undetermined only
    "combust at local noon", never a bare "combust"), and drawn so (the noon C); none whose whole degree changes during
    the day has its noon degree drawn beside its token in a companion chart. */
function auditNoon() {
  if (TK) { auditInspector(); return; } const texts = [document.body.textContent, ...[...document.querySelectorAll('[aria-label], [title]')].flatMap((e) => [e.getAttribute('aria-label') || '', e.getAttribute('title') || ''])];
  const said = (re) => texts.find((t) => re.test(t));
  const quote = (t, re) => { const i = t.search(re); return t.slice(Math.max(0, i - 30), i + 70); };
  for (const id of PLANETS) { const en = GR[id].en;
    if (NOON_SAID.includes(id)) { const noon = inSign(CRAW.bodies[id].lon); const re = new RegExp(`${en}(?: retrograde)?(?: combust)? ${noon}(?! to | in )`);
      const hit = said(re); if (hit) err(`instrument ${ID}: T-STATE ${en} is spoken at its noon degree (${noon}) with the birth time unknown: “${quote(hit, re)}”`); }
    // combustion in words: the engine's noon flag, and while the engine leaves it undetermined only "at local noon"
    // (never chart.js's bare "combust" before a degree); a graha not combust at noon is never said combust
    const cbNoon = !!(CRAW.dignity.combustion[id] && CRAW.dignity.combustion[id].combust);
    if (NOON_C(id) || !cbNoon) { const re = new RegExp(`${en}(?: retrograde)? combust (?:${DEG_SAID})`);
      const hit = said(re); if (hit) err(`instrument ${ID}: T-STATE ${en} is said combust ${cbNoon ? 'without “at local noon” (the engine leaves its combustion undetermined)' : '(the engine: not combust at its working instant)'} with the birth time unknown: “${quote(hit, re)}”`); }
    if (!cbNoon) { const re = new RegExp(`${en}(?: retrograde)? ${DEG_SAID}, combust at local noon`); const hit = said(re); if (hit) err(`instrument ${ID}: T-STATE ${en} is said combust at local noon; the engine's noon flag is not combust: “${quote(hit, re)}”`); }
    if (cbNoon && NOON_C(id) && !said(new RegExp(`${en}(?: retrograde)? ${DEG_SAID}, combust at local noon`)) && texts.some((t) => new RegExp(`${en}(?: retrograde)? ${DEG_SAID}`).test(t))) err(`instrument ${ID}: T-STATE ${en} is combust at local noon (engine) and its spoken position never says so`);
    const cell = ARCS[id] && document.querySelector(`.bw-lower tr[data-id="${id}"]:not(.indet) .lon`);
    if (cell && cell.textContent !== lonShort(ARCS[id].lo, ARCS[id].hi)) err(`instrument ${ID}: T-STATE the graha table shows ${en} at “${cell.textContent}”, its range during the birth day is ${lonShort(ARCS[id].lo, ARCS[id].hi)}`);
    if (!DROP_DG.has(id)) continue;
    for (const svg of document.querySelectorAll('[data-mount="companionChart"] svg.chart')) { let cur = null;
      for (const t of svg.querySelectorAll('text')) { if (t.classList.contains('tk')) cur = IDOF.get(t.textContent.trim()) || null; else if (t.classList.contains('dg') && cur === id) err(`instrument ${ID}: T-STATE the ${svg.parentElement.dataset.key} chart draws ${id} at its noon degree (${t.textContent}) with the birth time unknown`); } } }
  // the drawn C marks of the D1-like charts (D1, Candra lagna) say what the words say: the engine's noon flag, and
  // while the engine leaves combustion undetermined the C is the noon C (caution ink, titled), never a plain C (a size
  // class without C marks draws none for any graha); a noon C drawn needs the legend's "combust at local noon" key
  let marksChecked = 0, noonDrawn = 0;
  for (const svg of document.querySelectorAll('[data-mount="companionChart"] svg.chart')) { const el = svg.parentElement; const key = el.dataset.key; if (key !== 'D1' && key !== 'Chandra') continue;
    const cOn = (J.sizeClass(+el.dataset.s || 0).marks || '').includes('C'); const M = chartMarks(svg);
    for (const id of PLANETS) { const m = M[id]; const cb = CRAW.dignity.combustion[id]; if (!m || !cb) continue; marksChecked++; const hasC = !!m.mk && m.mk.includes('C');
      const want = !cOn || !cb.combust ? 'none' : NOON_C(id) ? 'noon C' : 'C'; const got = !hasC ? 'none' : m.noon ? 'noon C' : 'C'; if (got === 'noon C') noonDrawn++;
      if (got !== want) err(`instrument ${ID}: T-STATE the ${key} chart draws ${got === 'none' ? 'no C' : `a ${got}`} on ${id}, whose engine flag at local noon is ${cb.combust ? 'combust' : 'not combust'}${NOON_C(id) ? ' (combustion undetermined: the birth time is unknown)' : ''} (want ${want === 'none' ? 'no C' : `a ${want}`})`); } }
  if (noonDrawn && !document.querySelector('.legend b.bw-cnoon')) err(`instrument ${ID}: T-STATE ${noonDrawn} noon C marks are drawn and the legend has no “combust at local noon” key`);
  (window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {})).noonMarksChecked = marksChecked;
  auditInspector();
}
/** T-STATE in the inspector (unknown birth time): for every graha's inspector as this page draws it (not only the
    focused one), each row whose engine path is indeterminate shows "undetermined" and not the engine's noon value,
    except the rows held for the whole day (the Sun's own From Sun row reads "the Sun itself" with no number; a graha
    the kāraka scheme never ranks reads "—"); Motion and Latitude (continuous, no day range from the engine) say
    "undetermined" with no figure and that reason (not "the birth time is unknown"), Motion's direction only where the
    engine holds it, except a row the engine holds all day by its own rule (heldRow: a node's latitude, a mean node's
    motion), which prints the engine's value as with the time known, marked data-held; in every state a node's
    Latitude says it is on the ecliptic (never "north" or "south" of it); the Viṃśottarī MD chip shows no dates while
    dashas.vimshottari is indeterminate; while dignity.combustion is indeterminate no aria-label or title pairs a degree
    with "from the Sun" and the Sun dial draws no dot. The values compared are the engine's own (the kāraka code, the
    dignity, the tārā and avasthā names as the workspace writes them). */
function auditInspector() {
  const B = CRAW;
  for (const id of NODES) { if (!onEcliptic(id) || (!TK && UDG[id])) continue;   // in every state: a node is on the ecliptic, not north or south of it
    const m = /<dt>Latitude<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/.exec(inspectorFor({ kind: 'graha', id })); const t = m ? m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (!m || /north|south/.test(t) || !t.includes(ECL_T)) err(`instrument ${ID}: the ${GR[id].en} inspector says Latitude “${t}”: a node is on the ecliptic (latitude 0), want “${ECL_T}”`); }
  if (TK) return;
  for (const id of PLANETS) { if (UDG[id]) continue;   // the kit's range inspector: Graha, Range, Rāśi, Nakṣatra, Bhāva only
    const h = inspectorFor({ kind: 'graha', id }); const dd = (dt) => { const m = new RegExp(`<dt>${dt}</dt><dd([^>]*)>([\\s\\S]*?)</dd>`).exec(h); return m ? { attrs: m[1], body: m[2] } : null; };
    const bad = (m) => err(`instrument ${ID}: T-STATE the ${GR[id].en} inspector ${m} with the birth time unknown`);
    const said = (r) => r.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [dt, path] of INDET_ROWS) { if (!isInd(path(id))) continue; const r = dd(dt); if (!r) continue;
      if (allDayRow(dt, id)) { const want = dt === 'From Sun' ? `— ${SUN_T}` : '—'; if (said(r) !== want) bad(`shows “${said(r)}” for ${dt}, held all day as “${want}” (allDay)`); continue; }
      if (!/undetermined/.test(r.body)) bad(`shows one value for ${dt} (${path(id)} is indeterminate): “${said(r).slice(0, 40)}”`); }
    for (const [dt, path] of CONT_ROWS) { const r = dd(dt); if (!r) { bad(`has no ${dt} row`); continue; } const t = said(r); const dir = dt === 'Motion' ? dirAllDay(id) : null;
      // held all day by the engine's own rule (the audit's own statement of it, not heldRow: a node's latitude, a mean
      // node's motion): the kit's figure (the engine's value), as with the time known
      if (onEcliptic(id) && (dt === 'Latitude' || MEAN_NODES)) {
        const want = J.signed(B.bodies[id][dt === 'Motion' ? 'speedLon' : 'lat'], J.absDms);
        if (!t.startsWith(want) || /undetermined/.test(t) || r.attrs.includes('data-indet') || !r.attrs.includes(`data-held="${path(id)}"`)) bad(`shows ${dt} “${t.slice(0, 48)}”: the engine holds it all day (${dt === 'Motion' ? 'a mean node' : 'a node: on the ecliptic'}), want “${want}”, marked data-held`);
        continue; }
      if (!/undetermined/.test(r.body) || !r.attrs.includes(`data-indet="${path(id)}"`) || /\d+°|\d+′|\d+″/.test(t)) bad(`shows ${dt} “${t.slice(0, 48)}”: its value at the working instant, as a fact (continuous through the birth day; want “undetermined”, no figure)`);
      if (!t.includes(CONT_WHY) || /birth time is unknown/.test(t)) bad(`says ${dt} “${t.slice(0, 60)}”: want the reason “${CONT_WHY}” (the engine gives no range for the birth day), not that the value depends on the birth time`);
      if (dt === 'Motion' && (/retrograde|direct/.test(t) ? !dir || !t.includes(dir) : !!dir)) bad(`says Motion “${t}”; the engine ${dir ? `holds it ${dir}` : `leaves bodies.${id}.motion indeterminate`}`); }
    const kar = B.karakas && B.karakas.byPlanet && B.karakas.byPlanet[id]; const ka = dd('Kāraka'); if (kar && isInd(`karakas.byPlanet.${id}`) && ka && new RegExp(`\\b${kar}\\b`).test(ka.body)) bad(`names the noon kāraka ${kar}`);
    const av = dd('Avasthā'); if (av) for (const [p, v] of [[`avasthas.jagradadi.${id}`, B.avasthas.jagradadi[id]], [`tara.${id}`, B.tara[id] && B.tara[id].name], [`avasthas.baladi.${id}`, B.avasthas.baladi[id]]])
      if (isInd(p) && !new RegExp(`\\b${p.replace(/\./g, '\\.')}\\b`).test(av.attrs)) bad(`shows the noon ${p} (${v}) in Avasthā`);
    if (isInd('dashas.vimshottari') && /<span class="k">MD<\/span>(?!<span class="conf-c">undetermined)/.test(h)) bad('dates its Viṃśottarī MD (dashas.vimshottari is indeterminate)');
    const pos = /<div class="pos"[^>]*>([\s\S]*?)<\/div>/.exec(h); if (pos && ARCS[id] && pos[1].includes(J.dms(B.bodies[id].lon))) bad(`gives its noon longitude ${J.dms(B.bodies[id].lon)}`);
    if (id === SUN || !isInd(`dignity.combustion.${id}`)) continue;
    const ps = /<div class="pos-sub"[^>]*>([\s\S]*?)<\/div>/.exec(h); if (ps && !/undetermined/.test(ps[1])) bad('gives its noon distance from the Sun (dignity.combustion is indeterminate)');
    for (const m of h.matchAll(/(?:aria-label|title)="([^"]*)"/g)) if (/\d+°[^"]*from the Sun|from the Sun[^"]*\d+°/.test(m[1])) bad(`says a distance from the Sun: “${m[1]}”`);
    const dial = /<svg class="orb"[\s\S]*?<\/svg>/.exec(h); if (dial && /<circle [^>]*r="3"/.test(dial[0])) bad('draws its Sun dial dot at the noon distance'); }
}
/** No value is missing where it is said or drawn (round 3: the kit's Sun dial wrote "orb null°" and cx="NaN"): in
    every state, every inspector this page can draw (each graha, the Lagna, each bhāva, no focus) and the live page
    (its text, every attribute of every element) has no "null", "undefined" or "NaN" (in prose, "undefined" after
    "is", "are", "was" or "be" is the English word: the polar state's note that the hours are undefined). */
const NULLISH = /\b(?:null|NaN)\b|(?<!\b(?:is|are|was|be) )\bundefined\b/;
let nullsChecked = false, laidChecked = false;
function auditNulls() {
  const hit = (where, t) => { const m = NULLISH.exec(t); if (m) err(`instrument ${ID}: ${where} says “${t.slice(Math.max(0, m.index - 40), m.index + 20).replace(/\s+/g, ' ')}”`); return !!m; };
  const fzs = [null, { kind: 'graha', id: 'As' }, ...PLANETS.map((id) => ({ kind: 'graha', id })), ...Array.from({ length: 12 }, (_, i) => ({ kind: 'house', h: i + 1 }))];
  if (!nullsChecked) { nullsChecked = true;
    for (const fz of fzs) { const h = inspectorFor(fz); const name = inspectorName(fz);
      if (!hit(name, h.replace(/<[^>]+>/g, ' '))) for (const m of h.matchAll(/\s[\w:-]+="([^"]*)"/g)) if (hit(name, m[1])) break; } }
  // each one also laid out as drawn, at the inspector's own width, beside it (its styles' context): one line where one
  // line is meant, nothing clipped (auditInspectorLayout); the clone is gone before anything else reads the page. Once
  // per load, as soon as the inspector is on screen (the mount is display: contents; its aside is the inspector's
  // column, --w-inspector wide; the kit draws it when the page links its companions)
  const mount = document.querySelector('[data-mount="bwInspector"], [data-mount="inspector"]'); const side = mount && mount.querySelector('aside.inspector');
  if (!laidChecked && side && side.getClientRects().length) { laidChecked = true;
    const lay = document.createElement('div'); let laid = 0; const w = side.getBoundingClientRect().width;
    lay.setAttribute('aria-hidden', 'true'); lay.inert = true; lay.style.cssText = `position:fixed;left:-${innerWidth + 4000}px;top:0;width:${w}px;height:${innerHeight}px;display:flex;flex-direction:column;pointer-events:none`; mount.after(lay);
    try {
      for (const fz of fzs) { lay.innerHTML = inspectorHtmlFor(fz, webShown()); const a = lay.querySelector('aside.inspector'); if (a) a.style.flex = '1 1 auto';
        laid += auditInspectorLayout(a, `${inspectorName(fz)} (laid out at ${r3(w)} px)`); }
    } finally { lay.remove(); }
    const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.inspectorsLaidOut = { foci: fzs.length, width: r3(w), oneLineParts: laid }; }
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = tw.nextNode(); n; n = tw.nextNode()) if (hit('the page', n.data)) break;
  for (const e of document.body.querySelectorAll('*')) { if (e.matches('script, style')) continue; for (const a of e.attributes) if (hit(`the page (${e.tagName.toLowerCase()} ${a.name})`, a.value)) return; }
}
/** The D1 chart's bhāva contents, read from its drawing: each token's centre in the house hit shapes. */
function chartHouses(svg) {
  const shapes = [...svg.querySelectorAll('.hits .hit')].map((h) => { const m = /^House (\d+)/.exec(h.getAttribute('aria-label') || ''); if (!m) return null;
    if (h.tagName === 'rect') { const x = +h.getAttribute('x'), y = +h.getAttribute('y'); return { h: +m[1], poly: [[x, y], [x + +h.getAttribute('width'), y], [x + +h.getAttribute('width'), y + +h.getAttribute('height')], [x, y + +h.getAttribute('height')]] }; }
    return { h: +m[1], poly: h.getAttribute('points').trim().split(/\s+/).map((p) => p.split(',').map(Number)) }; }).filter(Boolean);
  const inPoly = (poly, x, y) => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
  const out = {};
  // a token's text is the graha's abbreviation in the chart's script: read back to its id
  const idOf = new Map(['As', ...PLANETS].flatMap((id) => [[id, id], [LBL.graha(id), id]]));
  for (const t of svg.querySelectorAll('text.tk')) { const id = idOf.get(t.textContent.trim()); if (!id) continue; const b = t.getBBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; const sh = shapes.find((q) => inPoly(q.poly, x, y)); if (sh) out[id] = sh.h; }
  return out;
}
/* First paint (R-F, INSTRUMENTS §1.11) is the kit's timing of the cold mount: the drawing, with its style and layout.
   The page's own audit of that drawing is a test cost, as the kit's audits are (the kit takes those out of the timing),
   so the boot's mount draws and K.boot's after() audits the same drawing at once, before the page is ready: nothing is
   skipped or deferred past ready (its errors are in __errors when the gate reads them). A later mount (a size change)
   audits as it draws. */
K.MOUNTS[ID] = () => { if (!st.live) { st.coldAudit = true; render({ cold: true }); return; } render({ audit: true, cold: true }); };

/* =============================================================================================
   Companions (R4): the D1 chart and the Candra lagna chart, the kit's companion panels (re-drawn on focus by
   K.companion.link and on the chart style here); the graha table, the workspace's own with its Bhāva and Owns columns
   (rows carry data-id, data-sign, data-house; a roving composite: ↑ / ↓ row, Enter selects the graha); the bhāva
   inspector with the web's own keys. With the Lagna undetermined the kit's graha table (bhāva undetermined) and the
   kit's inspector stand in.
   ============================================================================================= */
/* The kit's companion mount, wrapped for this page (kit requests in the report):
   - a parked chart (slot 3's varga behind the web) has no size and is not drawn; it is drawn when shown;
   - linking (DESIGN §6): each chart is one Tab stop; ← → ↑ ↓ (Home, End, 1–9 0 - =) move a cursor ring house by house
     (chart.js's kring), Enter or Space selects that bhāva, Esc hides the cursor; a click on a house selects it (the
     page re-enables the hit shapes, which jyotish.css leaves to the Observatory's own handlers). The Candra lagna
     chart counts its houses from the Moon: with the birth time known, its house selects the D1 bhāva of the same sign
     and the D1 focus is shown on the Candra house of that sign (both read from the charts' own house labels and the
     engine's whole-sign cusps: a lookup, no counting); counted from the Candra lagna (time unknown) they are the web's;
   - unknown birth time (T-STATE): chart.js speaks every graha at its noon degree and combustion (houseLabel,
     chartText, the sr-only list) and draws that degree beside its token. Every graha whose spoken degree changes during
     the birth day (the engine's unknownTime.arcs: lo and hi said differently) is spoken as its range over the day
     (NOON_SAID), and its drawn whole degree goes when that changes (DROP_DG). Combustion is the engine's own (round 2:
     no fact from the oracle alone): chart.js draws its C from the engine's flags at the working instant, local noon;
     while the engine leaves its dignity record indeterminate (NOON_C), each such C is drawn in the caution ink
     (birth-time uncertainty, as the unknown-time rows and banners), titled, keyed in the legend "combust at local
     noon", and said ", combust at local noon" after the graha's day range, never a bare "combust" (auditNoon reads the
     marks and the words back). */
const MOUNT0 = K.MOUNTS.companionChart;
const UDG = TK ? {} : K.state.undetermined();
const m360 = K.frame.mod360;
const ARCS = TK ? {} : (CRAW.unknownTime && CRAW.unknownTime.arcs) || {};
/** With the time unknown, a graha whose combustion the engine leaves undetermined (the dignity record, or a finer key
    of it): its noon C is the working instant's, drawn and said as such. */
const NOON_C = (id) => !TK && ['dignity', 'dignity.combustion', `dignity.combustion.${id}`].some((k) => IND.has(k));
const NOON_CT = (id) => `${GR[id].en}: combust at local noon, the chart's working instant. The birth time is unknown, so the engine leaves combustion undetermined: at the birth time it may differ`;
const inSign = (lon) => J.spokenDeg(m360(lon) % 30);
const rangeSaid = (u) => { const a = m360(u.lo), b = m360(u.hi); const s0 = Math.floor(a / 30), s1 = Math.floor(b / 30);
  return s0 === s1 ? `${J.spokenDeg(a % 30)} to ${J.spokenDeg(b % 30)} during the birth day` : `${J.spokenDeg(a % 30)} in ${J.SIGNS[s0].iast} to ${J.spokenDeg(b % 30)} in ${J.SIGNS[s1].iast} during the birth day`; };
/** The grahas whose spoken degree changes during the birth day (a range is said), and whose drawn whole degree does. */
const NOON_SAID = PLANETS.filter((id) => ARCS[id] && (inSign(ARCS[id].lo) !== inSign(ARCS[id].hi) || Math.floor(m360(ARCS[id].lo) / 30) !== Math.floor(m360(ARCS[id].hi) / 30)));
const DROP_DG = new Set(PLANETS.filter((id) => ARCS[id] && Math.floor(m360(ARCS[id].lo)) !== Math.floor(m360(ARCS[id].hi))));
const DEG_SAID = '\\d+ degrees \\d+ minutes(?: in [^ ,;]+)?(?: to \\d+ degrees \\d+ minutes(?: in [^ ,;]+)? during the birth day)?';
/** chart.js's phrase for each graha ("Sun retrograde combust 5 degrees 55 minutes"), said as it holds all day. */
const UNNOON = TK ? [] : PLANETS.filter((id) => ARCS[id]).map((id) => [new RegExp(`\\b${GR[id].en}( retrograde)?( combust)? (${DEG_SAID})(?!, combust at local noon)`, 'g'), (m, rt, cb, deg) => {
  const said = NOON_SAID.includes(id) ? rangeSaid(ARCS[id]) : deg;
  return cb && NOON_C(id) ? `${GR[id].en}${rt || ''} ${said}, combust at local noon` : `${GR[id].en}${rt || ''}${cb || ''} ${said}`; }]);
const unNoon = (s) => UNNOON.reduce((a, [re, to]) => a.replace(re, to), s);
/** Each graha's drawn marks in a chart: the mk text after its token (chart.js order: token, rule, marks, arrow, degree). */
function chartMarks(svg) { const out = {}; let cur = null;
  for (const t of svg.querySelectorAll('text')) { if (t.classList.contains('tk')) { cur = IDOF.get(t.textContent.trim()) || null; if (cur) out[cur] = out[cur] || { mk: null, noon: false }; }
    else if (t.classList.contains('mk') && cur) { out[cur].mk = mkText(t); out[cur].noon = !!t.querySelector('.bw-cnoon'); out[cur].el = t; } }
  return out; }
/** A mark's letters as drawn (a noon C's tspan counts; its title does not). */
const mkText = (t) => [...t.childNodes].map((n) => (n.nodeType === 3 ? n.nodeValue : n.nodeName.toLowerCase() === 'tspan' ? [...n.childNodes].filter((x) => x.nodeType === 3).map((x) => x.nodeValue).join('') : '')).join('');
/** The noon C: chart.js's C of a graha whose combustion the engine leaves undetermined, in the caution ink, titled (a
    tspan: an "RC" keeps its R). */
function markNoonC(svg) {
  const M = chartMarks(svg); for (const id of PLANETS) { const m = M[id]; if (!NOON_C(id) || !m || !m.el || m.noon) continue; const t = m.el; const txt = m.mk; const i = txt.lastIndexOf('C'); if (i < 0) continue;
    t.innerHTML = `${esc(txt.slice(0, i))}<tspan class="bw-cnoon">C<title>${esc(NOON_CT(id))}</title></tspan>${esc(txt.slice(i + 1))}`; } }
const IDOF = new Map(['As', ...PLANETS].flatMap((id) => [[id, id], [LBL.graha(id), id]]));
const SIGN_IX = new Map(J.SIGNS.map((x, i) => [x.iast, i]));
const HSIGNS = {};
/** The sign of each house of chart `key`, read from chart.js's own house labels ("House 1, Tulā (Libra), …"). */
const houseSigns = (key) => HSIGNS[key] || (HSIGNS[key] = J.chartText(CRAW, key).map((t) => SIGN_IX.get(/^House \d+, (\S+) \(/.exec(t)[1])));
const BYSIGN = (key) => TK && key === 'Chandra';
/** A D1 bhāva as chart `key`'s house, and back: the same number, or (the Candra lagna chart, time known) the same sign. */
const chartHouseOf = (key, h) => (BYSIGN(key) ? houseSigns(key).indexOf(CRAW.houses.wholeSign.cuspSigns[h - 1]) + 1 : h);
const bhavaOfChart = (key, h) => (BYSIGN(key) ? CRAW.houses.wholeSign.cuspSigns.indexOf(houseSigns(key)[h - 1]) + 1 : h);
const CK = { key: null, h: null };   // a companion chart's keyboard cursor (that chart's house number)
K.MOUNTS.companionChart = (el) => {
  if (!el.getClientRects().length || el.closest('.bw-park')) return; slotS();
  const key = el.dataset.key || 'D1'; const had = el.contains(document.activeElement);
  if (BYSIGN(key)) { const ref = +(el.dataset.ref || 324); const s = Math.min(ref, Math.floor(el.getBoundingClientRect().width - 2 * 17 - 2)); el.dataset.s = s;
    const fz = K.companion.chartFocus(); const focus = fz && fz.kind === 'house' ? { kind: 'house', h: chartHouseOf(key, fz.h) } : fz;
    el.innerHTML = J.chart(el.dataset.style || 'north', CRAW, key, s, { focus, dark: J.isDark(), pad: 1 }); const cv = el.closest('.canvas'); if (cv) cv.dataset.deg = J.sizeClass(s).dg ? '1' : '0'; }
  else MOUNT0(el);
  const svg = el.querySelector('svg.chart'); if (!svg) return;
  if (!TK) { markNoonC(svg); for (const h of svg.querySelectorAll('.hit')) h.setAttribute('aria-label', unNoon(h.getAttribute('aria-label') || ''));
    let cur = null; for (const t of [...svg.querySelectorAll('text')]) { if (t.classList.contains('tk')) cur = IDOF.get(t.textContent.trim()) || null; else if (t.classList.contains('dg') && cur && DROP_DG.has(cur)) t.remove(); } }
  kring(el);
  if (had) svg.focus({ preventScroll: true });
  queueFit();
};
/** A companion chart's cursor ring (chart.js's kring: 4 px accent clipped to the house, 2 px seen), set in place: the
    cursor moving, showing or hiding keeps the chart's svg, so focus stays on it and a blur's return finds it. */
function kring(el) {
  const svg = el && el.querySelector('svg.chart'); if (!svg) return; const key = el.dataset.key || 'D1';
  for (const g of svg.querySelectorAll('.bw-kr')) g.remove(); for (const x of svg.querySelectorAll('.hit[aria-pressed="true"]')) x.setAttribute('aria-pressed', 'false');
  if (CK.key !== key || !CK.h) return; const hit = [...svg.querySelectorAll('.hit')].find((x) => (x.getAttribute('aria-label') || '').startsWith(`House ${CK.h},`)); if (!hit) return;
  hit.setAttribute('aria-pressed', 'true'); const uid = `bwk-${key}`;
  const ring = hit.tagName === 'rect' ? `<rect class="kring" x="${+hit.getAttribute('x') + 1}" y="${+hit.getAttribute('y') + 1}" width="${+hit.getAttribute('width') - 2}" height="${+hit.getAttribute('height') - 2}"/>`
    : `<clipPath id="${uid}"><polygon points="${hit.getAttribute('points')}"/></clipPath><polygon class="kring" points="${hit.getAttribute('points')}" clip-path="url(#${uid})"/>`;
  hit.parentNode.insertAdjacentHTML('beforebegin', `<g class="bw-kr" aria-hidden="true">${ring}</g>`);
}
const chartSaid = (el, h) => { const hit = [...el.querySelectorAll('svg.chart .hit')].find((x) => (x.getAttribute('aria-label') || '').startsWith(`House ${h},`)); return hit ? hit.getAttribute('aria-label') : `House ${h}`; };
/** Slot 3 (R4 · A8: display.ui.overviewSlot2): the Observatory's chart card with its varga picker, D9 by default; the
    picker's Bhāveśa chip shows the web in its place (?slot2=bhavesha opens on it). Collapsing the web, or choosing a
    varga, brings the varga back. The card not shown is parked beside the row (laid out at the slot's width, invisible
    and inert, not drawn); a collapsed card stays in the row, its toggle laid at the right end of the varga's header. The
    web's own controls (Follow, F, the Bhāva cursor) bring it into slot 3; the blind read (?bare=1) opens on it, as the
    kit's segment does. */
const webShown = () => { const cd = document.querySelector(`.icard[data-inst="${ID}"]`); return !!cd && !!cd.closest('.bw-row') && K.card.open(ID); };
const VARGAS = ['D9', 'D10', 'D7', 'D60'];
const SLOT_Q = qs.get('slot2');
st.slot = [...VARGAS, 'bhavesha'].includes(SLOT_Q) ? SLOT_Q : qs.get('bare') === '1' ? 'bhavesha' : 'D9'; st.varga = VARGAS.includes(st.slot) ? st.slot : 'D9';
function chipsHtml(cur) {
  return `<div class="vchips bw-vchips" role="radiogroup" aria-label="Chart in slot 3">${[...VARGAS, 'bhavesha'].map((k) => { const on = k === cur;
    const ttl = k === 'bhavesha' ? 'Bhāveśa Web: each bhāva sends a thread to the bhāva its lord occupies' : `${k} ${J.VARGA[k][0]} · ${J.METHOD[CRAW.vargas.charts[k].method]} · ${J.VARGA[k][2]}`;
    return `<button class="vchip" role="radio" data-slot2="${k}" aria-checked="${on}" tabindex="${on ? 0 : -1}" title="${esc(ttl)}">${k === 'bhavesha' ? sa('Bhāveśa') : k}</button>`; }).join('')}</div>`;
}
/** A varga the engine leaves undetermined with the birth time unknown (its Lagna, or a graha's sign in it): the ids. */
const vargaUndet = (key) => (TK ? [] : ['As', ...PLANETS].filter((id) => IND.has(`vargas.${key}.${id}`)));
const nameList = (ids) => listAnd(ids.map((id) => (id === 'As' ? 'its Lagna' : id === 'Su' || id === 'Mo' ? `the ${GR[id].en}` : GR[id].en)));
/** A chart card holding the state's message instead of a chart (no Lagna, no chart): the slot's header and the words. */
function msgPanel(key, cls, words, head = '', prov = '') {
  const nm = J.VARGA[key]; const scheme = key === 'D1' ? 'whole sign' : `${J.METHOD[CRAW.vargas.charts[key].method]} · ${nm[2]}`;
  const r1 = head || `<span class="vname"><b>${key}</b>&nbsp;${sa(nm[0])}${J.deva(nm[1])}</span><span class="grow"></span><span class="h-note">${sa(scheme)}</span>`;
  return `<section class="panel slot bw-msg ${cls}" aria-label="${esc(`${nm[0]}: not drawn`)}"><div class="slot-h"><div class="r1">${r1}</div><div class="r2"><span class="cap">${sa('Lagna')} undetermined</span></div></div>`
    + `<div class="bw-msgb" data-min-w="${st.minW}"><div class="empty" role="note"${prov ? ` title="${esc(prov)}"` : ''}>${J.ico('clock', 's14')}<span>${words}</span></div></div></section>`;
}
function vslotInner(key) {
  const nm = J.VARGA[key]; const scheme = `${J.METHOD[CRAW.vargas.charts[key].method]} · ${nm[2]}`; const ud = vargaUndet(key);
  const r1 = `${chipsHtml(key)}<span class="grow"></span><span class="vname" title="${esc(`${nm[0]} ${nm[1]} · ${scheme}`)}">${sa(nm[0])}${J.deva(nm[1])}</span>`;
  if (ud.length) return msgPanel(key, 'bw-vslot', `<b>${key} not drawn.</b> The birth time is unknown, and the engine marks ${nameList(ud)} in the ${key} indeterminate.`, r1, `Engine: ${ud.map((id) => `vargas.${key}.${id}`).join(', ')} indeterminate`);
  return `<section class="panel slot bw-vslot" aria-label="${esc(`Slot 3: ${nm[0]}`)}"><div class="slot-h"><div class="r1">${r1}</div><div class="r2"><span class="cap">${J.captionOf(CRAW, key)}</span></div></div>`
    + `<div class="chartwrap" data-mount="companionChart" data-style="${st.style}" data-key="${key}" data-ref="${SLOT_REF}" data-min-w="${st.minW}" aria-label="${key} chart"></div>${J.srList(CRAW, key)}</section>`;
}
/** Draws slot 3's chart once the row holds it (a parked chart is not drawn, and one drawn before it was parked may
    be stale: the style or the varga changed meanwhile); one draw per frame however many callers ask. */
let vsDraw = 0;
function drawVslot(root) {
  if (vsDraw) return; vsDraw = requestAnimationFrame(() => { vsDraw = 0; const w = root.querySelector('.bw-row > .bw-vslot .chartwrap'); if (w) K.MOUNTS.companionChart(w); });
}
/** Puts slot 3's card in the row and parks the other; the pickers say which. */
function arrange(root = document.getElementById('root')) {
  const row = root.querySelector('.bw-row'), park = root.querySelector('.bw-park'), cd = root.querySelector(`.icard[data-inst="${ID}"]`), vs = root.querySelector('.bw-vslot'); if (!row || !cd || !vs) return;
  const col = cd.classList.contains('ic-collapsed'); const web = st.slot === 'bhavesha' && !col; const was = vs.parentNode === row;
  const pre = st.preLower || (st.live ? lowerRects() : null); st.preLower = null;   // a collapse: as before the kit toggled it
  if (web) { row.append(cd); park.append(vs); } else { row.append(vs); if (col) row.insertBefore(cd, vs); else park.append(cd); if (!was) drawVslot(root); }
  const cur = web ? 'bhavesha' : st.varga; document.documentElement.dataset.bwView = web ? 'web' : 'varga';
  root.querySelectorAll('.bw-vchips [data-slot2]').forEach((b) => { const on = b.dataset.slot2 === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  K.layout.rows(root); fitLower(); syncFollowButton(); drawInspector();
  if (pre) { const post = lowerRects(); ['legend', 'graha table'].forEach((n, i) => { if (pre[i] && post[i] && pre[i].some((v, j) => Math.abs(v - post[i][j]) > 0.5)) err(`instrument ${ID}: slot 3 showing ${web ? 'the web' : st.varga} moved the ${n} from ${pre[i].join(', ')} to ${post[i].join(', ')}`); }); }
}
/** A pick in slot 3's picker: a varga (re-drawn in place) or the web (expanded if it was collapsed). The URL keeps it. */
function pick(v, root, kbd) {
  if (v !== 'bhavesha' && v !== st.varga) { st.varga = v; const vs = root.querySelector('.bw-vslot'); const wrap = vs.querySelector('.chartwrap');
    const tmp = document.createElement('div'); tmp.innerHTML = vslotInner(v); const nv = tmp.firstElementChild;
    if (wrap && nv.querySelector('.chartwrap')) { nv.querySelector('.chartwrap').replaceWith(wrap); wrap.dataset.key = v; delete wrap.dataset.s; }   // the observed mount stays
    vs.replaceWith(nv); }
  st.slot = v; const cd = root.querySelector(`.icard[data-inst="${ID}"]`);
  if (v === 'bhavesha' && cd.classList.contains('ic-collapsed')) K.card.collapse(ID, false, root);
  arrange(root); keepFocus(root, kbd);
  slotUrl(v); announce(v === 'bhavesha' ? 'Slot 3: Bhāveśa Web' : `Slot 3: ${v} ${J.VARGA[v][0]}`);
  if (v === 'bhavesha') requestAnimationFrame(() => render({ audit: true })); else drawVslot(root);
}
/** The URL keeps slot 3's pick (D9, the default, is no parameter). */
function slotUrl(v) { const q = new URLSearchParams(location.search); if (v === 'D9') q.delete('slot2'); else q.set('slot2', v); history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}`); }
/** After slot 3 changes, focus that was in the card now parked (or hidden) moves to the picker's checked chip in the
    row; a key pick always lands there (the radiogroup's one Tab stop). */
function keepFocus(root, always) {
  const a = document.activeElement; const lost = !a || a === document.body || !!a.closest('.bw-park') || !a.getClientRects().length;
  if (!always && !lost) return; const b = [...root.querySelectorAll('.bw-row .bw-vchips [aria-checked="true"]')].find((x) => x.getClientRects().length); if (b) b.focus({ preventScroll: true });
}
/** The graha table's panel: the Observatory's own (natural height, the legend giving way first) wherever the canvas
    holds it; where it cannot (the D22 banners take height), a scroller of whole rows under its sticky header, so no row
    is cut through its glyphs. Measured once per canvas size and row height (a re-run with the same inputs changes
    nothing: T-IDLE). */
function fitLower() {
  const cv = document.querySelector('.canvas'); const lo = cv && cv.querySelector(':scope > .bw-lower'); const row = cv && cv.querySelector(':scope > .bw-row'); if (!lo || !row) return;
  const sig = `${cv.clientWidth}|${cv.clientHeight}|${row.offsetHeight}|${lo.querySelectorAll('tr').length}`; if (st.lowerSig === sig) return; st.lowerSig = sig;
  lo.classList.remove('bw-scroll'); lo.style.height = '';
  const over = cv.scrollHeight - cv.clientHeight; let h = null;
  if (over > 0) {
    const box = lo.getBoundingClientRect(); const room = box.height - over; const cs = getComputedStyle(lo); const tail = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
    for (const tr of lo.querySelectorAll('tbody tr')) { const b = tr.getBoundingClientRect().bottom - box.top + tail; if (b <= room + 0.01) h = b; else break; }
    if (h === null) { const hd = lo.querySelector('thead'); h = hd ? hd.getBoundingClientRect().bottom - box.top + tail : Math.max(0, room); }
  }
  const want = [h !== null, h !== null ? `${r3(h)}px` : ''];
  if (want[0]) { lo.style.height = want[1]; lo.classList.add('bw-scroll'); }
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {}); V.lower = { over, scroll: want[0], height: want[1] || 'natural' };
  auditLayout();
}
/** Layout, held at every width and state (the Observatory's Overview row, screens.js mountChart): each chart card's
    s = min(324, ⌊card − 36⌋), and the web's too; the web's svg sits in its card where the charts' sit in theirs (left
    and top within 0.5 px: centred, under the same header height) and is as wide; the row's cards are one height; with
    no banner (reference, c2) at the design height (900) the graha table shows every row, unscrolled. */
function auditLayout() {
  const cv = document.querySelector('.canvas'); const row = cv && cv.querySelector(':scope > .bw-row'); if (!row || !st.live) return;
  const bad = (m) => err(`instrument ${ID}: layout at ${innerWidth} × ${innerHeight}: ${m}`);
  const cards = [...row.children].filter((k) => k.getClientRects().length && !k.classList.contains('ic-collapsed'));
  const hs = cards.map((k) => r3(k.getBoundingClientRect().height)); if (Math.max(...hs) - Math.min(...hs) > 0.5) bad(`the row's cards are ${hs.join(', ')} px tall`);
  let ref = null;
  for (const k of cards) { const cb = k.getBoundingClientRect(); const want = Math.min(SLOT_REF, Math.floor(cb.width - SLOT_PAD));
    const web = k.matches(`.icard[data-inst="${ID}"]`); const svg = web ? svgOf() : k.querySelector('[data-mount="companionChart"] svg.chart'); if (!svg) continue;
    const s = web ? st.G && st.G.s : +svg.parentElement.dataset.s; if (s !== want) bad(`${web ? 'the web' : `the ${svg.parentElement.dataset.key} chart`} has s = ${s}, its card (${r3(cb.width)} px) gives ${want}`);
    const b = svg.getBoundingClientRect(); const at = { x: b.left - cb.left, y: b.top - cb.top, w: b.width, web };
    if (!web && !ref) ref = at; if (web) st.webAt = at; }
  const w = st.webAt; if (ref && w && w.web && svgOf() && (Math.abs(w.x - ref.x) > 0.5 || Math.abs(w.y - ref.y) > 0.5 || Math.abs(w.w - ref.w) > 0.5)) bad(`the web's svg is at ${r3(w.x)}, ${r3(w.y)} in its card (${r3(w.w)} wide), the charts' at ${r3(ref.x)}, ${r3(ref.y)} (${r3(ref.w)} wide)`);
  st.webAt = null;
  const V = window.__verify.instruments[ID] || {}; if (TK && !POLAR && innerHeight >= 900 && V.lower && V.lower.scroll) bad(`the graha table scrolls (${V.lower.height}) with no banner above the row`);
}
/** The legend and the graha table under the row: a pick in slot 3 (a varga, the web, a collapse) moves neither. */
const lowerRects = () => ['.canvas > .legend', '.canvas > .bw-lower'].map((q) => { const e = document.querySelector(q); const b = e && e.getBoundingClientRect(); return b ? [b.left, b.top, b.width, b.height].map(r3) : null; });
let fitQ = 0;
const queueFit = () => { if (!fitQ) fitQ = requestAnimationFrame(() => { fitQ = 0; fitLower(); }); };
/** The kit's graha table with the time unknown gives a graha its noon longitude unless its sign, nakṣatra or pāda
    changes (kit request: day ranges). Here every graha whose longitude changes during the birth day (the engine's
    unknownTime.arcs) shows its range, in the kit's own form (its rangeShort: 6°16′–54′ within one degree, else
    16°–28°; one minute all day: 6°01′), the row's title the range to the second. The kit re-draws the table on a focus
    (after this page's onFocus): dayTableAgain runs once that is done (a microtask). */
const lonShort = (lo, hi) => { const a = J.splitAbs(m360(lo) % 30), b = J.splitAbs(m360(hi) % 30); return a.deg !== b.deg ? `${a.deg}°–${b.deg}°` : a.min === b.min ? `${a.deg}°${J.p2(a.min)}′` : `${a.deg}°${J.p2(a.min)}′–${J.p2(b.min)}′`; };
function dayTable(h) {
  if (TK) return h;
  return h.replace(/<tr class="([^"]*)" data-id="(\w+)"([^>]*?) title="([^"]*)"([^>]*)>([\s\S]*?)<\/tr>/g, (m, cls, id, a1, t0, a2, inner) => {
    if (/\bindet\b/.test(cls) || !ARCS[id]) return m; const u = ARCS[id];
    const t = `${GR[id].en} during the birth day: ${J.dms(u.lo)} to ${J.dms(u.hi)} (the birth time is unknown)`;
    return `<tr class="${cls}" data-id="${id}"${a1} title="${esc(t)}"${a2}>${inner.replace(/<span class="num lon">[^<]*<\/span>/, `<span class="num lon">${lonShort(u.lo, u.hi)}</span>`)}</tr>`; });
}
const dayTableAgain = () => { if (TK || !(UNDET || MOON)) return; queueMicrotask(() => { for (const el of document.querySelectorAll('.bw-lower[data-companion="grahas"]')) el.innerHTML = dayTable(K.companion.grahaTable(c)); }); };
function tableHtml() {
  if (UNDET || MOON) return dayTable(K.companion.grahaTable(c));   // the kit's: no Lagna, bhāva undetermined (the kit redraws it on a focus: dayTableAgain)
  const fz = K.bus.state.focus; const ids = ['As', ...PLANETS]; let i = 0; const sel = fz && fz.kind === 'graha' ? fz.id : null; const cur = st.tableRow || sel || 'As';
  // the Observatory's planet table as it is (Practitioner: rows 24, header 28, its columns); its Lord column is the
  // nakṣatra lord, said so in its title on a page where "lord" also means the bhāva's lord
  let h = J.planetTable(c, sel).replace('<table class="ptable ', '<table class="ptable ctable ');
  h = h.replace(/<th class="" scope="col">Lord<\/th>/, '<th class="" scope="col" title="Nakṣatra lord: the Viṃśottarī lord of the graha\'s nakṣatra (not the bhāva lord the web draws)">Lord</th>');
  const tb = h.indexOf('<tbody>');
  h = h.slice(0, tb) + h.slice(tb).replace(/<tr class="/g, () => { const id = ids[i++]; const sg = id === 'As' ? c.lagna.sign : c.bodies[id].sign;
    return `<tr data-id="${id}" data-sign="${sg}" data-house="${c.houses.houseOf[id]}" tabindex="${id === cur ? 0 : -1}" class="inset-focus `; });
  return h;
}
function redrawTable(root) {
  const lo = root.querySelector('.bw-lower'); if (!lo || UNDET || MOON) return; const a = document.activeElement; const row = a && lo.contains(a) && a.dataset ? a.dataset.id : null;
  const h = tableHtml(); if (h === st.tableHtml) return; st.tableHtml = h;   // a bhāva focus leaves the table as it was
  lo.innerHTML = h; if (row) { const tr = lo.querySelector(`tr[data-id="${row}"]`); if (tr) tr.focus({ preventScroll: true }); }
}
/** The inspector: the workspace's (kit). While the web is in slot 3 its Keyboard section is the web's own keys;
    with a varga there it is the workspace's (the chart's keys), as on the Observatory. */
const WEB_KEYS = 'The web holds one Tab stop. <kbd>←</kbd><kbd>→</kbd> (or <kbd>↑</kbd><kbd>↓</kbd>) move the cursor bhāva by bhāva, <kbd>Home</kbd> 1, <kbd>End</kbd> 7, <kbd>1</kbd>–<kbd>9</kbd> <kbd>0</kbd> <kbd>-</kbd> <kbd>=</kbd> jump to 1–12; <kbd>Enter</kbd> or <kbd>Space</kbd> selects; <kbd>F</kbd> follows the selected bhāva’s lord one hop per press (a selected graha: from the bhāva it occupies; nothing selected: from bhāva 1; at the chain’s end it restarts); <kbd>esc</kbd> stops a follow, then hides the cursor, then clears the selection.';
/* The workspace graha inspector (components.js inspectorGraha, through the kit), as this page draws it.
   1. No combustion orb (AC §7.2: the Sun itself and the nodes; the engine's dignity.combustion[].orbDeg null). The
      kit's Sun dial scales its dot by the orb (cx NaN for the Sun) and says "orb null°". Here the dial keeps its disc,
      axis and the Sun at its centre, and has no orb ring and no dot (there is no scale to place one on); the line under
      the name and the From Sun row say why: the Sun is the dial's centre, a node is never combust.
   2. Unknown birth time (T-STATE): the inspector reads the engine at its noon working instant. A row whose engine path
      the engine marks indeterminate (c.indeterminate: the path or a parent of it) says "undetermined" instead of the
      noon value; the kit already does so for the Bhāva row, the Aspects and Owns numbers, and for a graha whose sign,
      nakṣatra or pāda changes (its range inspector). The Sun dial keeps its orb ring and drops its dot (no noon
      distance is drawn or said). Facts that hold all day although their whole section is indeterminate are read from
      the engine as rules of it (the generator's allDay, the oracle at the day's two ends, cross-checks them): a graha
      with no orb (orbDeg null and no dignity.combustion.<P>.orb key: the Sun itself, whose From Sun row reads as with the
      time known, and the nodes) and a graha the kāraka scheme never ranks (no kāraka at the working instant: every
      graha the scheme ranks holds one at every instant; Kāraka "—", as with the time known). Motion and Latitude are
      continuous through the day and the engine gives no day range for them (round 2: the noon values were printed as
      facts): each says "undetermined" with that reason (CONT_WHY; round 3: not "the birth time is unknown", which said
      the Sun's latitude depends on it); Motion keeps its direction where the engine holds it all day (no
      bodies.<P>.motion key). Except a row the engine holds all day by its own rule (heldRow, round 3: a node's latitude
      is 0, a mean node's motion one value): printed as with the time known. Each row, by its label, with the engine
      path it reads: a lookup, nothing worked out here. */
const isInd = (path) => { const p = path.split('.'); for (let i = 1; i <= p.length; i++) if (IND.has(p.slice(0, i).join('.'))) return true; return false; };
const INDET_ROWS = [['Dignity', (id) => `dignity.dignity.${id}`], ['Kāraka', (id) => `karakas.byPlanet.${id}`], ['From Sun', (id) => `dignity.combustion.${id}`], ['Yuddha', () => 'dignity.yuddha']];
const NO_ORB = new Set(PLANETS.filter((id) => CRAW.dignity.combustion[id] && CRAW.dignity.combustion[id].orbDeg == null && !IND.has(`dignity.combustion.${id}.orb`)));
/** The grahas the kāraka scheme does not rank (the engine's assignments at its working instant). */
const NO_KARAKA = TK ? [] : PLANETS.filter((id) => !(CRAW.karakas.assignments || []).some((a) => a.planet === id));
const SUN = 'Su';   // the dial's centre: a graha's distance from the Sun is the Sun's own row
/** A row held for the whole birth day, so not "undetermined": the Sun's From Sun row, an unranked Kāraka. */
const allDayRow = (dt, id) => !TK && ((dt === 'From Sun' && id === SUN) || (dt === 'Kāraka' && NO_KARAKA.includes(id)));
/** Unknown birth time: the continuous rows (the engine's bodies[].speedLon and .lat at its working instant), with the
    direction of motion where the engine holds it for the whole birth day. */
const CONT_ROWS = [['Motion', (id) => `bodies.${id}.speedLon`], ['Latitude', (id) => `bodies.${id}.lat`]];
const dirAllDay = (id) => (TK || IND.has(`bodies.${id}.motion`) || !CRAW.bodies[id] ? null : CRAW.bodies[id].retrograde ? 'retrograde through the birth day' : 'direct through the birth day');
/** Why a continuous row is undetermined (round 3: "the birth time is unknown" said the value depends on the birth time,
    which is false for the Sun's latitude at the printed precision): the engine gives no range for the birth day, so
    the page prints none (D24: it works none out). True of every row shown so, whether or not the value moves. */
const CONT_WHY = 'no day range from the engine';
/** A continuous row the engine holds for the whole birth day by a rule of its own, so printed with the time unknown
    as with it known (round 3: the nodes' rows were said to depend on the birth time):
    - a node's Latitude: a node is a point of the ecliptic (AC §2.7: the engine's lat and speedLat are exactly 0,
      whatever the node type), its latitude 0 at every instant;
    - a node's Motion with the engine's mean nodes (settings.core.nodes.type 'mean'): the mean node's daily motion is
      the same, to the second of arc, at every instant of the day (a true node's is not: undetermined then).
    The generator holds each printed value at every minute of the birth day against the oracle (it fails if one
    differs). The node rule fails closed: a node whose engine latitude or its rate is not 0 is undetermined like any
    graha, and keeps the kit's "north / south of ecliptic". Zero is the engine's 0 up to float residue (ZERO: data.js
    CHART1 and CHART2, written by an older engine, carry Swiss Ephemeris' 1e-16° for Rāhu; the engine now writes an
    exact 0, AC §2.7), over 10⁸ times below the printed second of arc (2.8e-4°). */
const NODES = ['Ra', 'Ke'];
const ZERO = 1e-12;
const onEcliptic = (id) => { const b = NODES.includes(id) && CRAW.bodies[id]; return !!b && Math.abs(b.lat) <= ZERO && Math.abs(b.speedLat) <= ZERO; };
const MEAN_NODES = !!(CRAW.settings && CRAW.settings.core && CRAW.settings.core.nodes && CRAW.settings.core.nodes.type === 'mean');
const heldRow = (dt, id) => !TK && (dt === 'Latitude' ? onEcliptic(id) : dt === 'Motion' && MEAN_NODES && onEcliptic(id));
const HELD_T = { Latitude: (en) => `${en} is a node, a point of the ecliptic: its latitude is 0 at every instant (the engine's latitude and its rate are 0), so the unknown birth time does not change it`,
  Motion: (en) => `${en} is a mean node (the engine's nodes setting): its daily motion is the same, to the second of arc, at every instant of the birth day, so the unknown birth time does not change it` };
const ECL_T = 'a node: on the ecliptic';
const UNDET_H = '<span class="conf-c">undetermined</span>';
const NODE_T = 'a node: never combust';
const SUN_T = 'the Sun itself';
const NOON_T = "The birth time is unknown: this derivation is worked at the chart's working instant, local noon; the engine holds this graha's sign, nakṣatra and pāda for the whole birth day";
const AV_NAME = { baladi: 'Bālādi', jagradadi: 'Jāgradādi', tara: 'Tārā' };
/** Ruling 14 in the workspace's HTML (the kit's own mount applies it; this page draws the inspector itself). */
const FIX14 = [[/Vim\u015Bottar/g, 'Vi\u1E43\u015Bottar'], [/sa\u1E45kr\u0101nti/g, 'sa\u1E43kr\u0101nti'], [/\u1E41/g, '\u1E43']];
const fix14 = (h) => FIX14.reduce((t, [a, b]) => t.replace(a, b), h);
/** The Sun dial (the kit's 56 px svg.orb) without its dot, and without its orb ring when the graha has no orb. */
function sunDialAs(h, id, label) {
  return h.replace(/<svg class="orb"[\s\S]*?<\/svg>/, (svg) => {
    let s = svg.replace(/aria-label="[^"]*"/, `aria-label="${esc(label)}"`).replace(/<circle cx="[^"]*" cy="[^"]*" r="3"[^>]*\/><\/svg>$/, '</svg>');
    if (NO_ORB.has(id)) s = s.replace(/<circle [^>]*stroke-dasharray="1\.5 2\.5"\/>/, '');
    return s; });
}
function grahaRows(h, id) {
  if (!id || id === 'As') return h;
  const en = GR[id].en; const ind = !TK && isInd(`dignity.combustion.${id}`) && id !== SUN;
  const row = (dt, f) => { h = h.replace(new RegExp(`(<dt>${dt}</dt>)(<dd[^>]*>[\\s\\S]*?</dd>)`), (m, a, dd) => a + f(dd)); };
  // 1. no orb: the Sun itself, a node
  if (id === SUN) {
    h = sunDialAs(h, id, 'Sun: the centre of the dial, from which combustion is measured');
    h = h.replace(/<div class="pos-sub">[\s\S]*?<\/div>/, '<div class="pos-sub">combustion is measured from the Sun</div>');
    row('From Sun', () => `<dd>—<span class="t3">${SUN_T}</span></dd>`);
  } else if (NO_ORB.has(id) && !ind) {
    const dist = (/<div class="pos-sub">([\s\S]*?) from the Sun · orb [\s\S]*?<\/div>/.exec(h) || [])[1];
    h = sunDialAs(h, id, `${en} ${(dist || '').replace(/<[^>]+>/g, '')} from the Sun; ${NODE_T}`);
    h = h.replace(/(<div class="pos-sub">[\s\S]*? from the Sun) · orb [\s\S]*?<\/div>/, '$1 · never combust</div>');   // one line: the row below says why
    row('From Sun', (dd) => dd.replace(/<span class="t3">[\s\S]*?<\/span><\/dd>$/, `<span class="t3">${NODE_T}</span></dd>`));
  }
  // a node's latitude is 0 by definition: on the ecliptic, not "north of" it (the kit's row says north for lat ≥ 0)
  if (onEcliptic(id)) row('Latitude', (dd) => dd.replace(/<span class="t3">[^<]*<\/span><\/dd>$/, `<span class="t3">${ECL_T}</span></dd>`));
  if (TK) return h;
  // 2. unknown birth time. The derivation ("Why …?") is worked at the chart's working instant: said so on the
  // derivation's own first line (round 4: a longer h-note wrapped beside "Why Uttarabhādrapadā 3?"); the h-note stays
  // the one word the kit writes
  h = h.replace(/(<span class="h-note">derivation<\/span><\/h3><div class="why">)/, `$1<div class="rel-note bw-noon" title="${esc(NOON_T)}">Worked at local noon: the birth time is unknown. The ${sa('nakṣatra')} and ${sa('pāda')} it explains hold through the birth day.</div>`);
  // The hero's longitude: its range over the day (the engine's arcs; the kit says its noon one)
  if (ARCS[id]) { const u = ARCS[id]; const a = J.dm(u.lo), z = J.dm(u.hi);
    h = h.replace(/<div class="pos">(<span class="sg">[^<]*<\/span>)[^<]*<\/div>/, (m, sg) => `<div class="pos" data-range="${esc(`${u.lo}..${u.hi}`)}" title="${esc(`${J.dms(u.lo)} to ${J.dms(u.hi)} during the birth day (the birth time is unknown)`)}">${sg}${a === z ? a : `${a}–${z}`}</div>`); }
  for (const [dt, path] of INDET_ROWS) {
    if (!isInd(path(id)) || allDayRow(dt, id)) continue;
    const extra = dt === 'From Sun' && NO_ORB.has(id) ? ` · ${NODE_T}` : '';
    row(dt, () => `<dd data-indet="${path(id)}">${UNDET_H}<span class="t3">the birth time is unknown${extra}</span></dd>`); }
  if (NO_KARAKA.includes(id)) row('Kāraka', () => `<dd title="${esc(`${en} is not ranked in the ${CRAW.karakas.scheme}-kāraka scheme at any time of the birth day`)}">—</dd>`);
  // Motion and Latitude: continuous through the birth day. A row the engine holds all day by its own rule (heldRow: a
  // node's latitude, a mean node's motion) keeps the kit's figure, with the rule in its title; every other one has no
  // day range from the engine: undetermined (the direction of motion stays where the engine holds it all day)
  for (const [dt, path] of CONT_ROWS) { const dir = dt === 'Motion' ? dirAllDay(id) : null; const who = id === 'Su' || id === 'Mo' ? `The ${en}` : en;
    if (heldRow(dt, id)) { row(dt, (dd) => dd.replace(/^<dd[^>]*>/, `<dd data-held="${path(id)}" title="${esc(HELD_T[dt](en))}">`)); continue; }
    row(dt, () => `<dd data-indet="${path(id)}" title="${esc(`${who}'s ${dt === 'Motion' ? 'daily motion' : 'ecliptic latitude'} at the birth time: the birth time is unknown, and the engine gives the value at its working instant (local noon) only, with no range for the birth day, so none is printed${dir ? `. The engine holds the motion ${dir.replace(' through the birth day', '')} for the whole birth day` : ''}`)}">${UNDET_H}<span class="t3">${CONT_WHY}${dir ? ` · ${dir}` : ''}</span></dd>`); }
  if (ind) { h = sunDialAs(h, id, `${en}: distance from the Sun undetermined; the birth time is unknown`);
    h = h.replace(/<div class="pos-sub">[\s\S]*?<\/div>/, `<div class="pos-sub" data-indet="dignity.combustion.${id}">from the Sun: ${UNDET_H}</div>`); }
  // Avasthā: Bālādi · Jāgradādi · Tārā, each on its own path. The determined ones as the kit writes them, in its order;
  // then the undetermined ones by name ("Jāgradādi, Tārā undetermined"; all three: "undetermined" and their names)
  h = h.replace(/<dt>Avasthā<\/dt><dd>([\s\S]*?)<span class="t3">([\s\S]*?) · Tārā ([\s\S]*?)<\/span><\/dd>/, (m, ba, jg, ta) => {
    const parts = [['baladi', `avasthas.baladi.${id}`, ba], ['jagradadi', `avasthas.jagradadi.${id}`, jg], ['tara', `tara.${id}`, ta, 'Tārā ']];
    const und = parts.filter(([, p]) => isInd(p)); if (!und.length) return m; const det = parts.filter(([, p]) => !isInd(p)).map(([, , v, pre]) => `${pre || ''}${v}`);
    const names = und.map(([k]) => sa(AV_NAME[k]));
    const body = det.length ? `${det[0]}<span class="t3">${[...det.slice(1), `${names.join(', ')} ${UNDET_H}`].join(' · ')}</span>` : `${UNDET_H}<span class="t3">${names.join(' · ')}</span>`;
    return `<dt>Avasthā</dt><dd data-indet="${und.map((q) => q[1]).join(' ')}" title="${esc(`Undetermined with the birth time unknown: ${listAnd(und.map((q) => AV_NAME[q[0]]))}`)}">${body}</dd>`; });
  // the Viṃśottarī MD chip (dashas.vimshottari: the seed is the Moon's nakṣatra at birth)
  if (isInd('dashas.vimshottari')) h = h.replace(/<span class="rchip"><span class="k">MD<\/span>[\s\S]*?<\/span><\/span>|<span class="rchip"><span class="k">MD<\/span>[^<]*<\/span>/, `<span class="rchip" data-indet="dashas.vimshottari" title="The Viṃśottarī seed is the Moon's nakṣatra at birth: undetermined with the birth time unknown"><span class="k">MD</span>${UNDET_H}</span>`);
  return h;
}
/** The inspector for a focus, as drawn: the kit's, its graha rows as above (grahaRows), ruling 14. */
const inspectorFor = (fz) => fix14(grahaRows(K.inspector.html(c, fz), fz && fz.kind === 'graha' ? fz.id : null));
function inspectorHtmlFor(fz, web) { const h = inspectorFor(fz); if (!web) return h;
  const keys = `<div class="ins-sec"><h3>Keyboard<span class="grow"></span></h3><div class="rel-note" style="margin-top:0">${WEB_KEYS}</div></div>`;
  const r = h.replace(/<div class="ins-sec"><h3>Keyboard[\s\S]*?<\/div><\/div>/, keys);
  // the unknown-time bhāva inspector (counted from the Moon, kit) has no Keyboard section: the web's keys close its body
  return r !== h ? r : h.replace(/<\/div><\/aside>\s*$/, `${keys}</div></aside>`); }
function drawInspector() { const el = document.querySelector('[data-mount="bwInspector"]'); if (!el) return;
  const fz = K.bus.state.focus; el.innerHTML = inspectorHtmlFor(fz, webShown()); auditInspectorLayout(el.querySelector('aside.inspector'), inspectorName(fz)); }
const inspectorName = (fz) => `the ${fz ? fz.id || `bhāva ${fz.h}` : 'empty'} inspector`;
/** The inspector as laid out (round 4: with the time unknown, Rāhu's derivation note wrapped beside its heading, and
    only a load that focused Rāhu saw it): each one-line part (a heading's own words, an h-note, a key, a chip) keeps one
    line, and nothing is clipped or cut by an ellipsis. Run on every draw (so a click is audited) and, once per load,
    on every inspector this page can draw, each laid out at the inspector's own width (auditNulls). */
const ONE_LINE = '.ins-sec > h3 > span:first-child, .h-note, kbd, .tag, .chip, .rchip';
function linesOf(e) { const tops = new Set(); const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.nodeValue.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0.5) tops.add(Math.round(q.top)); }
  return tops.size; }
function auditInspectorLayout(el, where) {
  if (!el || !el.getClientRects().length) return 0; let n = 0;
  for (const e of el.querySelectorAll(ONE_LINE)) { if (!e.getClientRects().length) continue; n++; const k = linesOf(e); if (k > 1) err(`instrument ${ID}: ${where}: “${e.textContent.trim().slice(0, 40)}” (${e.tagName.toLowerCase()}${e.className ? `.${String(e.className).split(' ')[0]}` : ''}) wraps onto ${k} lines`); }
  for (const c of K.audit.clip(el)) err(`instrument ${ID}: ${where}: clipped ${c.cls}: ${c.text} (text ${c.need} px in ${c.have} px)`);
  for (const m of K.audit.ellipsis(el)) err(`instrument ${ID}: ${where}: ${m}`);
  return n; }

/* =============================================================================================
   Follow (F): one hop per press along OV2's path from the focused bhāva; DERIVE (--dur-explain with --ease-standard,
   K.motion.run: R12, no other easing). The thread being
   followed turns accent behind the dot (the focused bhāva's own thread is accent already and stays so); the travelled
   threads stay accent; on the last hop's arrival the readout names the terminal, the live region says the chain is
   complete and the Follow button reads Restart, so the next press restarts at once. A press during a hop is queued
   (the hop is never cut short). Esc stops (announced; the travelled threads and the dot fade out); a focus change resets.
   ============================================================================================= */
function follow() {
  if (!webShown() && !UNDET && !st.withheld) pick('bhavesha', document.getElementById('root'), false);   // Follow is the web's: it brings the web into slot 3
  if (!webShown()) { announce('Follow is unavailable: the Bhāveśa web is not in slot 3'); return; }
  if (UNDET) { announce('Follow is unavailable: lordship from the Lagna is undetermined (the birth time is unknown)'); return; }
  if (st.withheld) { announce('Follow is unavailable: the web is withheld (a check failed)'); return; }
  // the keyboard cursor, when it was moved to another bhāva after the last selection, is selected first (as Enter
  // would); every selection moves or hides the cursor (syncCursor), so a stale cursor never takes over
  if (st.kbd !== null && st.kbd !== focusHouse()) K.bus.select({ kind: 'house', h: st.kbd }, 'key');
  // a selected graha: the chain from the bhāva it occupies (its lord, that lord's bhāva's lord, …: its dispositors);
  // nothing selected: from bhāva 1. Either is selected first, as a click on it would, and said
  if (focusHouse() === null) { const g = focusGraha(); const h = g ? HOUSE_OF[g] : 1; if (!h) { announce('Select a bhāva to follow its lord'); return; }
    K.bus.select({ kind: 'house', h }, 'key'); announce(g ? `Following from bhāva ${h}, where ${GR[g].en} sits` : `Following from bhāva ${h}`); }
  const h0 = focusHouse(); if (h0 === null) { announce('Select a bhāva to follow its lord'); return; }
  let F = st.follow;
  if (F && F.path[0] === h0) {
    if (F.p < 1) { F.queue = Math.min(F.queue + 1, F.path.length - 1 - F.hops); return; }
    // the chain is complete: restart; the travelled threads fade out, except the focused bhāva's own (accent throughout)
    if (F.complete) { captureGhost((p) => (p.st === 'fw') && p.X !== h0); F = null; announce(`Restarting from ${h0}`); }
  }
  if (!F || F.path[0] !== h0) F = st.follow = { path: D.cycles.paths[h0], hops: 0, p: 1, pt: 1, queue: 0, complete: false };
  hop(F); syncFollowButton();
}
function hop(F) {
  F.hops++; F.p = 0; F.pt = 0; F.complete = false;
  K.motion.run(`${ID}:follow`, 'DERIVE', 0, 1, (v, p) => { if (st.follow !== F) return; F.p = v; F.pt = p; if (p >= 1 && F.hops >= F.path.length - 1) F.complete = true;
      render({ audit: p >= 1 || K.motion.frame !== null, defer: true, kbd: true }); if (p >= 1) syncFollowButton(); },
    () => { if (st.follow !== F) return; announce(F.complete ? `Chain complete: ${followSaid(F)}. Press F to restart.` : followSaid(F)); syncFollowButton();
      if (F.queue > 0 && F.hops < F.path.length - 1) { F.queue--; hop(F); } });
}
/** Stop a follow. ghost: fade its travelled threads and the dot out (Esc, Enter on the same bhāva); a focus change
    fades them with the rest of the old state instead. */
function stopFollow(ghost) {
  if (!st.follow) return false; const tw = K.motion.active.get(`${ID}:follow`); if (tw) { tw.cancelled = true; if (tw.raf) cancelAnimationFrame(tw.raf); K.motion.active.delete(`${ID}:follow`); }
  if (ghost) captureGhost((p) => p.st === 'fw' || p.st === 'dot');
  st.follow = null; syncFollowButton(); return true;
}
function syncFollowButton() {
  document.querySelectorAll('.bw-follow').forEach((b) => { const F = st.follow; const done = !!(F && F.complete);
    b.classList.toggle('on', !!F); b.classList.toggle('done', done);
    b.setAttribute('aria-label', done ? `Restart the follow from bhāva ${F.path[0]} (the chain is complete)` : F ? `Follow, following from bhāva ${F.path[0]}` : 'Follow');
    if (st.withheld || UNDET) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); });
}
/** Select bhāva h from the web's or a chart's keys: a running follow stops; re-selecting the selected bhāva re-draws. */
function selectHouse(h, src) {
  const same = K.bus.key(K.bus.state.focus) === K.bus.key({ kind: 'house', h }); const had = stopFollow(same);
  K.bus.select({ kind: 'house', h }, src); if (same && had) render({ audit: true, defer: true });
}
/** After any selection the web's cursor sits on the selected bhāva (while the web holds keyboard focus) or is hidden. */
function syncCursor() { if (st.kbd === null) return; const svg = svgOf(); st.kbd = svg && document.activeElement === svg ? focusHouse() : null; }
/** Hover (the bus's reveal): the hovered graha's threads and token in --accent-line, by their own REVEAL clock; the last
    hover's overlay fades out from the opacity on screen. */
function onReveal() {
  const rv = K.bus.state.reveal; const id = rv && rv.kind === 'graha' && rv.id !== 'As' ? rv.id : null; if ((st.hv ? st.hv.id : null) === id) return;
  if (st.hv && st.S) captureGhost(null, 'hv');
  st.hv = id ? { id, clk: st.withheld ? null : clockNew('REVEAL_IN') } : null; if (st.S && !st.withheld) render({ audit: true, defer: true, kbd: true });
}

/* =============================================================================================
   Keys (display §9.7 sequential): one Tab stop; →/↓ next bhāva, ←/↑ previous, Home 1, End 7, 1–9 0 - = jump;
   Enter selects; F follows; Esc stops the follow, then clears the cursor, then the selection (each announced). Tabbing
   in, or the first arrow while the cursor is hidden, shows the cursor on the selected bhāva without moving it; each
   move is announced; a pointer press hides the cursor.
   ============================================================================================= */
const JUMP = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 0: 10, '-': 11, '=': 12 };
const stepKey = (e, cur) => (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (cur % 12) + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? ((cur + 10) % 12) + 1
  : e.key === 'Home' ? 1 : e.key === 'End' ? 7 : JUMP[e.key] !== undefined && !e.metaKey && !e.ctrlKey && !e.altKey ? JUMP[e.key] : null);
const ARROWS = new Set(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']);
const cursorSaid = (h) => `${spoken(ROWS[h - 1])}${h === focusHouse() ? ', selected' : ''}`;
function onKey(e) {
  const svg = e.target.closest && e.target.closest('svg.inst.bw'); if (!svg) return;
  if (st.kbd === null && ARROWS.has(e.key)) { e.preventDefault(); e.stopPropagation(); st.kbd = focusHouse() ?? 1; render({ kbd: true }); announce(cursorSaid(st.kbd)); return; }
  const next = stepKey(e, st.kbd ?? focusHouse() ?? 1);
  if (next !== null) { e.preventDefault(); e.stopPropagation(); st.kbd = next; render({ kbd: true }); announce(cursorSaid(next)); return; }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); const h = st.kbd ?? focusHouse(); if (h) { selectHouse(h, 'key'); announce(`House ${h} selected`); } return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation();
    if (stopFollow(true)) { render({ audit: true, defer: true }); announce('Follow stopped'); }
    else if (st.kbd !== null) { st.kbd = null; render({ audit: true, defer: true }); announce('Cursor hidden'); }
    else if (K.bus.state.focus) { K.bus.select(null, 'key'); announce('Selection cleared'); } }
}
/** A companion chart's keys: its own cursor (chart.js kbdHouse ring), Enter selects. */
function wire(root) {
  { const hostI = root.querySelector('[data-mount="inspector"]'); if (hostI) hostI.dataset.mount = 'bwInspector'; }   // the web's own keys and the unknown-time rows (drawInspector)
  // the web first: its size and place read a layout the focus has not dirtied yet; then the table and the inspector
  K.companion.link(root, c, () => { stopFollow(false); syncCursor(); render({ audit: true, defer: true, reveal: true }); redrawTable(root); dayTableAgain(); drawInspector(); });
  K.bus.on((type) => { if (type === 'reveal') onReveal(); });
  drawInspector();
  const web = body();
  web.addEventListener('keydown', onKey);
  // focus arriving by keyboard shows the cursor on the selected bhāva; focus leaving clears it (never while drawing)
  web.addEventListener('focusin', (e) => { const svg = svgOf(); if (st.rendering || !svg || e.target !== svg || st.kbd !== null || !svg.matches(':focus-visible')) return; st.kbd = focusHouse() ?? 1; render({ kbd: true }); announce(cursorSaid(st.kbd)); });
  web.addEventListener('focusout', () => { if (st.rendering) return; setTimeout(() => { if (!web.contains(document.activeElement) && st.kbd !== null) { st.kbd = null; render({ audit: true, defer: true }); } }, 0); });
  // a pointer press anywhere hides the keyboard cursor (a click that selects re-draws anyway; any other gets a frame)
  document.addEventListener('pointerdown', () => { if (st.kbd === null) return; st.kbd = null; requestAnimationFrame(() => { if (st.kbd === null && st.S && st.S.info.ring) render({ kbd: true }); }); }, true);
  // hover: a thread or a node reveals its lord (graha table row, the lord's threads); a token reveals itself
  // A click re-draws the web under a still pointer; the pointerover that follows lands on whatever the new frame has at
  // that point first (the svg root, before its hit layer), so the hit is read again at the pointer (round-2 defect).
  const hitAt = (e) => { const h = e.target.closest('[data-hit]'); if (h || !e.target.closest('svg.inst.bw')) return h;
    const t = document.elementFromPoint(e.clientX, e.clientY); return t && t.closest ? t.closest('svg.inst.bw [data-hit]') : null; };
  web.addEventListener('pointerover', (e) => { e.stopPropagation(); const h = hitAt(e);
    const id = !h ? null : h.dataset.hit === 'graha' ? h.dataset.gid : h.dataset.lord || null; K.bus.reveal(id ? { kind: 'graha', id } : null, 'hover'); });
  web.addEventListener('pointerleave', () => K.bus.reveal(null, 'hover'));
  // the graha table: ↑ / ↓ move the row (REVEAL), Enter / Space select (kit), Home / End
  root.addEventListener('keydown', (e) => { const tr = e.target.closest && e.target.closest('.bw-lower tbody tr[data-id][tabindex]'); if (!tr) return;
    const all = [...tr.parentNode.querySelectorAll('tr[data-id]')]; let k = all.indexOf(tr);
    if (e.key === 'ArrowDown') k++; else if (e.key === 'ArrowUp') k--; else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = all.length - 1; else return;
    if (k < 0 || k >= all.length) return; e.preventDefault(); all.forEach((x, j) => x.setAttribute('tabindex', j === k ? '0' : '-1')); all[k].focus(); st.tableRow = all[k].dataset.id; K.bus.reveal({ kind: 'graha', id: all[k].dataset.id }, 'key'); });
  root.addEventListener('focusout', (e) => { const t = e.target.closest && e.target.closest('.bw-lower'); if (t && !(e.relatedTarget && t.contains(e.relatedTarget)) && K.bus.state.reveal) K.bus.reveal(null, 'key'); });
  root.addEventListener('click', (e) => {
    // the chart style: the companion charts redraw in it and the web turns as they read (I2)
    const sb = e.target.closest('[aria-label="Chart style"] button'); if (sb) { st.style = STYLES[[...sb.parentNode.children].indexOf(sb)];
      sb.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === sb)));
      root.querySelectorAll('[data-mount="companionChart"]').forEach((el) => { el.dataset.style = st.style; K.MOUNTS.companionChart(el); }); render({ audit: true, defer: true }); return; }
    if (e.target.closest('.bw-follow')) { follow(); return; }
    const tab = e.target.closest('.toolbar .tab:not(.home)'); if (tab) { const i = [...tab.parentNode.querySelectorAll('.tab:not(.home)')].indexOf(tab); if (i > 1) return;
      const q = new URLSearchParams(location.search); if (i === 1) q.set('chart', 'c2'); else q.delete('chart'); location.search = q.toString(); }
  });
  // slot 3's picker (a radiogroup: click, or ← → which move and pick; Home / End)
  root.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.bw-vchips [data-slot2]'); if (!b) return; e.stopPropagation(); pick(b.dataset.slot2, root, false); });
  root.addEventListener('keydown', (e) => { const b = e.target.closest && e.target.closest('.bw-vchips [data-slot2]'); if (!b) return;
    const all = [...b.parentNode.querySelectorAll('[data-slot2]')]; let k = all.indexOf(b);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (k + 1) % all.length; else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (k + all.length - 1) % all.length;
    else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = all.length - 1; else if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation(); pick(all[k].dataset.slot2, root, true); });
  // the web's collapse (kit, kept for the surface): slot 3 shows its varga, as picking it does; the toggle stays where
  // it was (the header's right end) and expands the web again, as the Bhāveśa chip does. Held: the toggle does not move
  // under the pointer (≤ 0.5 px, at once and once the frame has settled: its rect before the kit's own handler runs).
  // The toggle is found in the capture phase: the kit's handler re-draws its icon, so a click on the icon has left the
  // button by the time the event bubbles here (round 4: such a click collapsed the card without this page's arrange)
  let colEv = null, colAt = null;
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest(`[data-collapse="${ID}"]`); if (!t) return;
    colEv = { e, t }; colAt = t.closest('.bw-park') ? null : t.getBoundingClientRect();   // a parked card's toggle is under no pointer
    st.preLower = st.live ? lowerRects() : null; }, true);   // the legend and the table before the kit's own handler runs
  const colHeld = (when) => { const t = document.querySelector(`[data-collapse="${ID}"]`); if (!t || !colAt) return; const r = t.getBoundingClientRect();
    if (Math.abs(r.left - colAt.left) > 0.5 || Math.abs(r.top - colAt.top) > 0.5) err(`instrument ${ID}: the collapse toggle moved ${r3(r.left - colAt.left)}, ${r3(r.top - colAt.top)} px ${when}`); };
  document.addEventListener('click', (e) => { const t = colEv && colEv.e === e ? colEv.t : null; colEv = null; if (!t) return;
    const col = cardEl().classList.contains('ic-collapsed');
    if (col) { stopFollow(false); const ro = roEl(); if (ro) ro.innerHTML = ''; lastRo = ''; st.frameW = null; } else st.slot = 'bhavesha';
    arrange(root); slotUrl(col ? st.varga : 'bhavesha');
    announce(col ? `Bhāveśa Web collapsed; slot 3: ${st.varga} ${J.VARGA[st.varga][0]}` : 'Slot 3: Bhāveśa Web');
    if (document.activeElement === document.body) t.focus({ preventScroll: true });
    colHeld(col ? 'as the web collapsed' : 'as the web expanded'); requestAnimationFrame(() => requestAnimationFrame(() => { colHeld(col ? 'once the web had collapsed' : 'once the web had expanded'); colAt = null; })); });
  // the companion charts: a click on a house selects it (the Candra lagna chart's by sign, time known); a chart's keys
  root.addEventListener('click', (e) => { const hit = e.target.closest && e.target.closest('[data-mount="companionChart"] svg.chart .hit'); if (!hit) return; const m = /^House (\d+)/.exec(hit.getAttribute('aria-label') || ''); if (!m) return;
    e.stopPropagation(); const el = hit.closest('[data-mount]'); CK.key = null; selectHouse(bhavaOfChart(el.dataset.key, +m[1]), 'click'); }, true);
  root.addEventListener('keydown', (e) => { const svg = e.target.closest && e.target.closest('[data-mount="companionChart"] svg.chart'); if (!svg) return; const el = svg.parentElement; const key = el.dataset.key;
    const sel = focusHouse(); const selC = sel ? chartHouseOf(key, sel) : null; const cur = CK.key === key ? CK.h : null;
    const move = (h) => { e.preventDefault(); e.stopPropagation(); CK.key = key; CK.h = h; kring(el); announce(`${chartSaid(el, h)}${h === selC ? ', selected' : ''}`); };
    if (cur === null && ARROWS.has(e.key)) { move(selC || 1); return; }
    const next = stepKey(e, cur || selC || 1); if (next !== null) { move(next); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); const h = cur || selC || 1; const b = bhavaOfChart(key, h); selectHouse(b, 'key'); announce(`House ${b} selected`); return; }
    if (e.key === 'Escape' && cur !== null) { e.preventDefault(); e.stopPropagation(); CK.key = null; kring(el); announce('Cursor hidden'); } }, true);
  // focus arriving by keyboard shows the chart's cursor on the selected bhāva and says it, as the web does (round 2)
  root.addEventListener('focusin', (e) => { const svg = e.target.closest && e.target.closest('[data-mount="companionChart"] svg.chart'); if (!svg || e.target !== svg || !svg.matches(':focus-visible')) return;
    const el = svg.parentElement; const key = el.dataset.key; if (CK.key === key) return; const sel = focusHouse(); const selC = sel ? chartHouseOf(key, sel) : null;
    const prev = CK.key; CK.key = key; CK.h = selC || 1; kring(el); announce(`${chartSaid(el, CK.h)}${CK.h === selC ? ', selected' : ''}`);
    const pe = prev && root.querySelector(`[data-mount="companionChart"][data-key="${prev}"]`); kring(pe); });   // the chart left loses its cursor
  root.addEventListener('focusout', (e) => { const svg = e.target.closest && e.target.closest('[data-mount="companionChart"] svg.chart'); if (!svg || CK.key === null) return;
    setTimeout(() => { const el = root.querySelector(`[data-mount="companionChart"][data-key="${CK.key}"]`); if (el && !el.contains(document.activeElement)) { CK.key = null; kring(el); } }, 0); });
  document.addEventListener('pointerdown', () => { if (CK.key === null) return; const el = root.querySelector(`[data-mount="companionChart"][data-key="${CK.key}"]`); CK.key = null; kring(el); }, true);
  // F is the web's (its view-bar control shows only while the web is in slot 3); Esc stops a follow
  addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input, textarea')) return; if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && !e.altKey && webShown()) { e.preventDefault(); follow(); }
    else if (e.key === 'Escape' && st.follow) { e.preventDefault(); stopFollow(true); render({ audit: true, defer: true }); announce('Follow stopped'); } });
}

/* =============================================================================================
   Page (R4, A8): the Observatory's Overview: the row D1 · Candra lagna · slot 3 (its varga, or the web), its legend,
   the planet table under it (DESIGN §5). The web's own marks are keyed in its corner, where they are drawn.
   ============================================================================================= */
function page() {
  // the chart cards' own size at every state (DESIGN §4.1: each slot measures its edge, slotS); their designed width
  // (I1, T-TRAD's data-min-w) is the slot of s = 324 at ≥ 1440 and of s = 270 below. Under the D22 banners the graha
  // table under the row scrolls (its header sticky, whole rows: fitLower) rather than the charts shrinking
  st.minW = innerWidth >= 1440 ? SLOT_REF + SLOT_PAD : 270 + SLOT_PAD;
  const said = spokenLines(); auditWords(said); K.a11y.set(ID, said);
  const off = UNDET ? ' aria-disabled="true"' : '';
  // the Observatory's Overview view bar (DESIGN §5: style · Lens · density) in every view; the web's Follow joins it
  // only while the web is in slot 3 (.bw-webctl, html[data-bw-view]). Lens and density are the Observatory's own
  // controls, unwired in both prototypes.
  // the view bar's right group is right-aligned (a grow before it): Follow leads the group, so its showing (web view)
  // moves nothing after it (the chart style, Lens and density keep their places)
  const right = `<button class="ctl bw-follow bw-webctl" aria-label="Follow" aria-keyshortcuts="F"${off} title="Follow the selected bhāva's lord one hop (F; a selected graha: from its bhāva); at the chain's end, F restarts"><span class="bw-fl"><span class="bw-fa">${J.ico('target', 's12')}Follow</span><span class="bw-fb" aria-hidden="true">${J.ico('undo', 's12')}Restart</span></span><kbd>F</kbd></button><span class="vdiv bw-webctl"></span>
    ${J.seg('Chart style', [['north', 'North', 'north'], ['south', 'South', 'south'], ['east', 'East', 'east']], st.style)}<span class="vdiv"></span>
    <button class="ctl" title="Lens (L)"><span class="lbl">Lens</span>None<kbd>L</kbd></button><span class="vdiv"></span>
    ${J.seg('Density', [['prac', 'Practitioner'], ['res', 'Research']], 'prac')}`;
  // r1 right: the frame (T1-08 `from Lagna · whole sign`; its first part the state's fact, K.rule.fitCaption keeps
  // the parts that fit). Where not even that fits beside the picker, Copy and Collapse, the frame words lead r2
  // instead (fitFrame): the card names its frame at every width (INSTRUMENTS §1.2)
  const caption = UNDET ? `${sa('Lagna')} undetermined` : MOON ? `from ${sa('Candra lagna')} · ${sa('Lagna')} undetermined` : POLAR ? `polar ${sa('Lagna')} · whole sign` : `from ${sa('Lagna')} · whole sign`;
  const frame = caption.split(' · ')[0];
  // the chart card's header (DESIGN §5 Chart card): r1 slot 3's picker · the frame · Copy · Collapse (§1.3: at the
  // right, after Copy); r2 the readout, on the companions' caption line. The title stays the card's name (sr-only).
  // its height: the chart card's (s + 65: the row never grows when the web is picked); the kit card's 76 px of chrome
  // (padding 8 / 3, header 47, rule line 18) leave the web a body of s − 11, its frame the chart's square less 13 px
  let card = K.card({ id: ID, title: 'Bhāveśa Web', deva: 'भावेश', caption, controls: chipsHtml('bhavesha'), aria: 'Bhāveśa Web instrument', minW: st.minW, style: 'height:calc(var(--bw-s, 324px) + 65px)' }).replace('<span class="ic-t">', '<span class="ic-t sr-only">');
  const colBtn = /<button class="ic-btn ic-col"[\s\S]*?<\/button>/.exec(card)[0]; card = card.replace(colBtn, '');
  card = card.replace(/(<button class="ic-btn" data-copy="[^"]*"[\s\S]*?<\/button>)/, (m) => `${m}${colBtn}<div class="bw-r2"><span class="bw-frm" data-role="caption">${frame}${SEP}</span><div class="bw-ro" data-role="caption"></div></div>`);
  const col = /class="icard ic-collapsed"/.test(card); const web = st.slot === 'bhavesha' && !col; document.documentElement.dataset.bwView = web ? 'web' : 'varga';
  // the kit's chart card, its designed width the slot's (s = 324 at ≥ 1440, 270 below), its cap the workspace's 324
  const panel = (key) => { const h = K.companion.panel(c, { key, ref: SLOT_REF, table: false, style: st.style }).replace(/data-min-w="\d+"/, `data-min-w="${st.minW}"`); return TK ? h : unNoon(h); };
  const d1 = TK ? panel('D1') : msgPanel('D1', 'bw-d1', `<b>D1 not drawn.</b> The birth time is unknown, so the engine marks the Lagna and the bhāvas counted from it indeterminate. The ${sa('Candra lagna')} chart beside it counts from the Moon.`, '', 'Engine: lagna, houses indeterminate');
  const vs = vslotInner(st.varga);
  const slot3 = web ? card : col ? `${card}${vs}` : vs; const parked = web ? vs : col ? '' : card;   // collapsed: in the row, not displayed
  const kit = UNDET || MOON;
  // the Observatory's legend under the slots (DESIGN §5 Legend, Practitioner); the web's own marks are keyed in its
  // corner and its rule line
  let legend = J.legend().replace('<div class="legend"', '<div class="legend" data-role="legend"');
  // with the birth time unknown and the engine's combustion undetermined, every C is the working instant's: the key says
  // so, in the caution ink the marks are drawn in
  if (PLANETS.some(NOON_C)) { const lg = legend.replace('<b>C</b> combust</span>', `<b class="bw-cnoon" title="${esc("Combust at local noon, the chart's working instant: the birth time is unknown, so the engine leaves combustion undetermined, and at the birth time a graha may be combust or not")}">C</b> combust at local noon</span>`);
    if (lg === legend) err(`instrument ${ID}: the chart legend has no C key to say "at local noon" in`); legend = lg; }
  const canvas = `<div class="irow bw-row">${d1}${panel('Chandra')}${slot3}</div>${legend}<div class="bw-park" inert>${parked}</div>`
    + `<section class="panel lower bw-lower${kit ? '' : ' bw-pt'}" aria-label="Grahas"${kit ? ' data-companion="grahas"' : ''}>${(st.tableHtml = tableHtml())}</section><div class="sr-only" id="bw-live" aria-live="polite"></div>`;
  return K.shell({ canvas, right, section: 'Overview', label: `Overview: D1, Candra lagna, slot 3 (${web ? 'the Bhāveśa web' : `${st.varga} ${J.VARGA[st.varga][0]}`})` });
}
K.boot(page, (root) => {
  if (st.coldAudit) { st.coldAudit = false; audit(); }   // the boot mount's drawing, audited before anything else runs
  wire(root); fitLower(); addEventListener('resize', queueFit);
  st.live = true; root.querySelector('.canvas').classList.add('bw-live'); syncFollowButton(); auditNoon(); auditNulls(); auditLayout();
  window.__bw = { render, audit, st, follow, stopFollow, D, layoutOf, hopPath, dotState, doneOf, settleMs, CLK, keyState, readoutHtml, inspectorFor };
  // tools/gate.cjs reduced motion: each trigger runs one real user motion (F: one follow hop); under reduced motion it
  // lands at once and leaves nothing moving
  window.__motion = { follow: () => follow() };
  // tools/perf.cjs: SCRUB (INSTRUMENTS §1.6: the user drags or steps the instant) does not apply: nothing the web draws
  // depends on the instant (no time bar configuration, no event stepper, no K.motion.scrub). A focus change is a REVEAL,
  // the follow hop the one MORPH: MORPH = one hop frame at p, layout forced.
  window.__perf = { id: ID, scrub: null,
    morph: UNDET ? null : (p) => { const h = focusHouse() || 10; st.follow = { path: D.cycles.paths[h], hops: 1, p, pt: p, queue: 0 }; render({ force: true }); },
    reset: () => { st.follow = null; st.ghosts = []; st.ovClk = null; K.bus.select({ kind: 'house', h: 10 }, 'click'); render({ audit: true }); } };
  // ?follow=n: hops 1…n−1 done, hop n animated (frozen by ?frame=f for the T-MOTION strips)
  const n = Math.max(0, Math.min(8, +(qs.get('follow') || 0))); const h0 = focusHouse();
  if (n && h0 !== null && !st.withheld) { const path = D.cycles.paths[h0]; const m = Math.min(n, path.length - 1);
    st.follow = { path, hops: m - 1, p: 1, pt: 1, queue: 0, complete: false }; hop(st.follow); syncFollowButton(); }
}, { states: ['ref', 'c2', 'polar', 'unknown'], instrumentView: { slot2: 'bhavesha' } });
})();
