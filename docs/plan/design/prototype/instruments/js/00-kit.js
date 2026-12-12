/* =============================================================================================
   00-kit: the ring kit on the selected chart (K.state: the reference chart, ?chart=c2 | polar | unknown). One F1
   instrument (Bhacakra: zodiac bezel, pāda / navāṃśa ring, bhāva ring, grahas, the Lagna line, the view instant's
   Sun and Moon) beside its traditional companions (the chart and the graha table), linked through K.bus.
   Demonstrates every kit part a Tier 1 page uses: states (fail closed), labels (?labels=hi), frames whose direction
   follows the chart style (I2, ?style=), MORPH (Wheel: Meṣa top ⇄ Lagna east), the time bar's instant (I5: K.time;
   no second "Instant" in the header), REVEAL (hover), selection, inspector, Copy as text = the spoken list (I6),
   24 px hit areas (I6), collapse (I1), rule line + checks (fail closed: ?fault=nodes), audits, ?frame= / __setFrame.
   Data: K.state.natal / K.state.today (tools/gen.py, Swiss Ephemeris via the oracle); companions read K.state.c.
   Unknown birth time: no Lagna line; bhāvas count from the Moon's sign (the Candra lagna companion beside it);
   a graha whose facts the engine marks undetermined (c.indeterminate: the Moon's nakṣatra and pāda, Mars's pāda) is
   drawn as its day arc (unknownTime.arcs) in caution, with no tick, and named by its range, never its noon value
   (K.state.undetermined()).
   ============================================================================================= */
(function () {
'use strict';
const { J, K } = window;
const c = K.state.c; const N = K.state.natal; const T = K.state.today; const TK = K.state.timeKnown; const U = c.unknownTime; const UD = K.state.undetermined();
const L = K.label;
const { esc, sa, SIGNS, NAK, GR, PLANETS, SIGN_LORD } = J;
const { sdiff, qs } = K.util; const RING = K.ring;
const ID = 'bhacakra'; const IDS = TK ? ['As', ...PLANETS] : PLANETS.slice();
const STYLE = K.frame.chartStyle('north'); const W0 = K.frame.wheelSetting(c, STYLE);
const QW = qs.get('wheel'); const O0 = QW === 'aries-top' || QW === 'lagna-left' ? QW : W0.orientation; // ?wheel= overrides display.wheel (cold renders of either end)
const st = { disp: { orientation: O0, rot: 0 }, target: O0, S: null };
const meanNodes = c.settings.core.nodes.type === 'mean';
const pos = (id) => (id === 'As' ? N.lagna : N.bodies[id]);
/** Bhāva cusp signs: whole sign from the Lagna; with the time unknown, from the Moon's sign (Candra lagna). */
const CUSPS = TK ? c.houses.wholeSign.cuspSigns : Array.from({ length: 12 }, (_, k) => (N.bodies.Mo.sign + k) % 12);
const houseOf = (sign) => ((sign - CUSPS[0] + 12) % 12) + 1;
/** The wheel's reference longitude for "Lagna east": the Lagna, or the Moon's sign start when the time is unknown. */
const ASC = TK ? N.lagna.lon : CUSPS[0] * 30;
/** Chart markers from the oracle's D1 facts (core.js markers(): R except mean nodes, C when combust). */
function marks(id) {
  if (id === 'As') return ''; const b = N.bodies[id]; let m = '';
  if (b.retrograde && !((id === 'Ra' || id === 'Ke') && meanNodes)) m += 'R';
  if (N.combustion[id] && N.combustion[id].combust) m += 'C'; return m;
}
K.bus.state.focus = { kind: 'graha', id: 'Mo' };

/* ---------------------------------------------------------------------------------------------
   Geometry: the measured body sets R_b (text does not scale with it); 28 px outside the rim hold the instant marks
   --------------------------------------------------------------------------------------------- */
function geometry(el) { const W = Math.floor(el.clientWidth), H = Math.floor(el.clientHeight); return { W, H, cx: W / 2, cy: H / 2, Rb: Math.floor(Math.min(W, H) / 2 - 28) }; }
function frameOf(g, d) { return K.frame.circle('sky', { cx: g.cx, cy: g.cy, orientation: d.orientation, direction: W0.direction, asc: ASC, rot: d.rot, name: 'sky' }); }
const RAT = { padaIn: 0.655, tickIn: 0.625, lab: 0.56, hIn: 0.36, hOut: 0.45, moonArc: 0.605 };
const gFont = (w, px) => `${w} ${px}px Inter`;
/** The orientation's name: with the time unknown, "Lagna east" puts the Moon's sign east (Candra lagna). */
const orientCap = (o) => (o === 'lagna-left' && !TK ? 'Moon sign east' : K.frame.ORIENT_CAP[o]);

function build(g, f, now) {
  const S = new K.Scene(ID, g.W, g.H); S.frame(f); const Rb = g.Rb; const R = (k) => k * Rb; const fz = K.bus.state.focus;
  const bz = RING.bezel(S, f, { Rb, lagnaSign: TK ? N.lagna.sign : null });
  RING.padaRing(S, f, { rIn: R(RAT.padaIn), rOut: bz.rN, labels: 'pada',
    titles: N.padaNavamsa.map((s, q) => `Pāda ${(q % 4) + 1} of ${NAK[Math.floor(q / 4)].iast} · navāṃśa ${SIGNS[s].iast}`) });
  if (fz && fz.kind === 'graha' && IDS.includes(fz.id)) { // selection: the focus graha's nakṣatra sector(s) and pāda cell
    const p = pos(fz.id); const u = UD[fz.id]; const naks = u && u.nak ? u.naks || [] : [p.nakshatra];
    for (const n of naks) S.sector('fill', f, n * RING.NAK_W, (n + 1) * RING.NAK_W, bz.rN, bz.rS, 'n-wash');
    if (!u || (!u.pada && !u.nak)) { const q = p.nakshatra * 4 + p.pada - 1; S.sector('fill', f, q * RING.PADA_W, (q + 1) * RING.PADA_W, R(RAT.padaIn), bz.rN, 'n-wash'); }
  }
  RING.bhavaRing(S, f, { rIn: R(RAT.hIn), rOut: R(RAT.hOut), cuspSigns: CUSPS, focus: fz && fz.kind === 'house' ? fz.h : null, washTo: R(RAT.padaIn) });
  // a graha with undetermined facts (unknown time) sits on the middle of its day arc, tickless: the arc is the fact
  const items = IDS.map((id) => { const p = pos(id); const m = marks(id); const g0 = L.graha(id); const u = UD[id];
    return { id, lon: u ? u.mid : p.lon, cls: id === 'As' ? 'gk as' : 'gk', tickless: id === 'As' || !!u, runs: m ? [[g0, gFont(600, 12)], [m, gFont(600, 10), 'mk', 1.5]] : [[g0, gFont(600, 12)]],
      data: u ? { lon: u.lonKey, sign: u.signKey, nak: u.nakKey } : { sign: p.sign, nak: p.nakshatra }, title: grahaTitle(id) }; });
  const gr = RING.grahaRing(S, f, { items, tick: [R(RAT.tickIn), R(RAT.padaIn)], rLab: R(RAT.lab), focusId: fz && fz.kind === 'graha' ? fz.id : null, avoid: bz.ring.map((t) => K.util.grow(t.box, 1)) });
  dayArcs(S, f, R(RAT.moonArc));
  // the view instant: today's Sun and Moon (Hermite on today.sunMoon; outside its range nothing is drawn)
  const jd = now === 'now' ? T.nowJdUt : now; const sm = K.series.sunMoonAt(T.sunMoon, jd);
  if (sm) RING.instantMarks(S, f, { Rb, items: [{ id: 'Su', lon: sm.sun, title: `Sūrya ${J.dms(sm.sun)} at the view instant` }, { id: 'Mo', lon: sm.moon, title: `Candra ${J.dms(sm.moon)} at the view instant` }] });
  // captions (corners, data-role caption: hidden in ?bare=1) and the centre readout of the focus object
  const cap = `${orientCap(st.target)} · ${W0.direction} · sidereal λ${TK ? '' : ' · time unknown: bhāvas from the Moon'}`;
  S.text('text', 0, 10, [[cap, '400 10px Inter']], 'cap-t', { vc: true, role: 'caption' });
  const when = now === 'now' ? 'now' : `${J.fDT(jd, J.APP.now.offsetMinutes)} IST`;
  if (sm) S.text('text', 0, g.H - 10, [['Su Mo', '600 10px Inter', 'vi-k'], [` outside the rim: the view instant, ${when}`, '400 10px Inter']], 'cap-t', { vc: true, role: 'caption' });
  readout(S, g, fz);
  if (TK) RING.lagnaLine(S, f, { lon: N.lagna.lon, r0: R(RAT.hIn), r1: Rb });
  hits(S, f, g, gr);
  return S;
}
/** Unknown time: each undetermined graha's path through the birth day (engine unknownTime.arcs), a caution arc. */
function dayArcs(S, f, r) {
  for (const [id, u] of Object.entries(UD)) { if (u.lo === null) continue; const span = K.frame.sdiff(u.hi, u.lo); const n = Math.max(2, Math.ceil(Math.abs(span) / 0.5)); const avoid = S.boxes(1);
    for (let i = 0; i < n; i++) S.broken('ink', f.pt(u.lo + (span * i) / n, r), f.pt(u.lo + (span * (i + 1)) / n, r), avoid, 'cau-l moon-arc', ` data-id="${id}"`);
    S.count('dayArcs'); }
}
/** A graha's facts as words: its range and candidates when they change during an unknown birth day. */
const nakWords = (id) => { const p = pos(id); const u = UD[id]; if (u && u.nak) return (u.naks || []).map((x) => NAK[x].iast).join(' or '); return u && u.pada ? NAK[p.nakshatra].iast : `${NAK[p.nakshatra].iast} pāda ${p.pada}`; };
const signWords = (id) => { const u = UD[id]; return u && u.sign ? (u.signs || []).map((x) => SIGNS[x].iast).join(' or ') : SIGNS[pos(id).sign].iast; };
const lonWords = (id) => { const u = UD[id]; return u ? `from ${J.dms(u.lo)} to ${J.dms(u.hi)} during the birth day` : J.dms(pos(id).lon); };
function grahaTitle(id) {
  const m = marks(id);
  return `${GR[id].iast} · ${lonWords(id)} ${signWords(id)} · ${nakWords(id)}${UD[id] ? ' (birth time unknown)' : ''}${m ? ` · ${m}` : ''}`;
}
function readout(S, g, fz) {
  if (!fz) return; let l1, l2, l3, as = false;
  if (fz.kind === 'graha' && IDS.includes(fz.id)) { const p = pos(fz.id); const u = UD[fz.id]; as = fz.id === 'As'; l1 = L.grahaName(fz.id);
    // an undetermined graha reads as its day range (never the noon value) and its candidate nakṣatras
    l2 = u ? `${J.dm(u.lo)}–${J.dm(u.hi)} ${(u.sign ? u.signs || [] : [p.sign]).map(L.sign).join('/')}` : `${J.dms(p.lon)} ${L.sign(p.sign)}`;
    l3 = u && u.nak ? (u.naks || []).map(L.nakName).join(' / ') : u && u.pada ? L.nakName(p.nakshatra) : `${L.nakName(p.nakshatra)} ${p.pada}`; }
  else if (fz.kind === 'house') { const s = CUSPS[fz.h - 1]; l1 = `Bhāva ${fz.h}`; l2 = L.signName(s); l3 = `lord ${L.graha(SIGN_LORD[s])}`; }
  else return;
  const lang = L.hi ? 'sa-Deva' : 'sa-Latn';
  S.text('text', g.cx, g.cy - 17, [[l1, '600 13px Inter']], `ro-n${as ? ' as' : ''}`, { anchor: 'middle', vc: true, lang: fz.kind === 'house' ? 'sa-Latn' : lang });
  S.text('text', g.cx, g.cy + 1, [[l2, '400 11px Inter']], 'ro-d', { anchor: 'middle', vc: true, lang: L.hi ? lang : undefined });
  S.text('text', g.cx, g.cy + 17, [[l3, '400 10px Inter']], 'ro-k', { anchor: 'middle', vc: true, lang });
}
/** Hit targets (I6): a sector per bhāva (house band to the graha ring), then each graha label's box grown to
    24 × 24 px about its centre, on top. */
function hits(S, f, g, gr) {
  const R = (k) => k * g.Rb;
  for (let h = 1; h <= 12; h++) { const s = CUSPS[h - 1];
    S.add('hit', `<path class="hit" data-hit="house" data-h="${h}" role="button" tabindex="-1" aria-label="${esc(`Bhāva ${h}, ${SIGNS[s].iast}`)}" d="${K.sectorPath(f, s * 30, (s + 1) * 30, R(RAT.hIn), R(RAT.padaIn))}"/>`); }
  for (const pl of gr.placed) S.hit(K.util.grow(pl.t.box, 2), ` data-hit="graha" data-gid="${pl.it.id}" role="button" tabindex="0" aria-label="${esc(pl.it.title)}"`);
}

/* ---------------------------------------------------------------------------------------------
   The spoken list = Copy as text (I6, T-A11Y): from the data, not from the drawing
   --------------------------------------------------------------------------------------------- */
function spoken() {
  const lines = [`Bhacakra: the sidereal zodiac at birth for ${c.input.name}, ${orientCap(st.target)}, ${W0.direction} (${W0.style} chart style).`];
  if (TK) lines.push(`Lagna ${J.dms(N.lagna.lon)} ${SIGNS[N.lagna.sign].iast}, ${NAK[N.lagna.nakshatra].iast} pāda ${N.lagna.pada}.`);
  else lines.push(`Lagna undetermined: the birth time is unknown. Bhāvas count from the Moon's sign, ${SIGNS[CUSPS[0]].iast}.`);
  for (const id of PLANETS) { const p = pos(id); const m = marks(id); const flags = `${m.includes('R') ? ', retrograde' : ''}${m.includes('C') ? ', combust' : ''}`; const u = UD[id];
    if (u) { lines.push(`${GR[id].iast}: ${lonWords(id)}, in ${signWords(id)}, ${nakWords(id)}${u.pada && !u.nak ? ' (pāda undetermined)' : ''}; bhāva ${u.sign ? 'undetermined' : houseOf(p.sign)} from the Moon${flags}.`); continue; }
    lines.push(`${GR[id].iast}: ${J.dms(p.lon)} ${SIGNS[p.sign].iast}, ${NAK[p.nakshatra].iast} pāda ${p.pada}, bhāva ${houseOf(p.sign)}${TK ? '' : ' from the Moon'}${flags}.`); }
  return lines;
}

/* ---------------------------------------------------------------------------------------------
   Rule line + checks (fail closed)
   --------------------------------------------------------------------------------------------- */
function drawnLagnaErr(S) {
  const f = S.frames.sky; let e = 0; const want = f.theta(N.lagna.lon);
  for (const st0 of S.strokes) if (st0.cls === 'lg-l') for (const [x1, y1, x2, y2] of st0.segs) { const [x, y] = Math.hypot(x1 - f.cx, y1 - f.cy) > Math.hypot(x2 - f.cx, y2 - f.cy) ? [x1, y1] : [x2, y2];
    e = Math.max(e, Math.abs(sdiff(Math.atan2(y - f.cy, x - f.cx) * 180 / Math.PI, want))); }
  return e;
}
function checks(S) {
  const ke = qs.get('fault') === 'nodes' ? N.bodies.Ke.lon + 0.5 : N.bodies.Ke.lon; // ?fault=nodes: the fail-closed path
  const out = [K.rule.STD.nakshatra(S.counts), K.rule.STD.nodes(N.bodies.Ra.lon, ke)];
  if (TK) out.push(K.rule.STD.lagna(Math.max(Math.abs(sdiff(N.lagna.lon, c.lagna.lon)), drawnLagnaErr(S))));
  out.push(K.rule.STD.oracle()); return out;
}
function rule(cks) {
  return { what: `27 ${sa('nakṣatra')}, 108 ${sa('pāda')}`, source: '§1.3',
    tags: [{ t: 'Lahiri', title: `Ayanāṃśa Lahiri (true) ${J.absDms(c.ayanamsa.trueDeg)} at birth · Swiss Ephemeris ${c.meta.sweVersion}` }, { t: meanNodes ? 'mean nodes' : 'true nodes', title: 'Rāhu / Ketu node type (core.nodes)' }], checks: cks };
}

/* ---------------------------------------------------------------------------------------------
   Render: cold (with audits) or a motion frame. The last frame of a MORPH is the cold frame (morphFrame p = 1).
   A collapsed (or segment-hidden) card is not drawn: K.card.open(ID).
   --------------------------------------------------------------------------------------------- */
const body = () => document.querySelector(`[data-mount="${ID}"]`);
function render(o = {}) {
  const el = body(); if (!el || !K.card.open(ID)) return; const g = geometry(el); const f = o.frame || frameOf(g, st.disp);
  const t0 = performance.now(); const S = build(g, f, K.bus.state.instant); const cks = checks(S);
  const ruleEl = document.querySelector(`[data-rule="${ID}"]`); ruleEl.innerHTML = K.rule.line(rule(cks)); K.rule.fit(ruleEl);
  if (K.rule.withhold(ID, el, cks, 'beside it')) { st.S = null; return; }
  el.innerHTML = S.svg({ label: `Bhacakra: the sidereal zodiac at birth, ${orientCap(st.target)}, ${W0.direction}`, cls: '' }); st.S = S;
  if (o.force || o.cold) el.firstChild.getBoundingClientRect(); // first paint and perf runs: include style + layout in the timed region
  const V = window.__verify.instruments[ID] || (window.__verify.instruments[ID] = {});
  if (o.cold && V.paintMs === undefined) V.paintMs = Math.round((performance.now() - t0) * 1000) / 1000;
  K.companion.applyReveal();
  if (o.audit) audit();
}
function audit() {
  const el = body(); const svg = el && el.querySelector('svg.inst'); if (!svg || !st.S) return;
  K.audit.instrument(ID, svg, st.S, { expect: { signSectors: 12, nakSectors: 27, padaCells: 108, padas: 108, bhavas: 12, grahaLabels: IDS.length, grahaTicks: 9 - Object.keys(UD).length, lagnaLine: TK ? 1 : 0, dayArcs: Object.keys(UD).length } });
  K.audit.eq(ID, svg, document.querySelector('.ctable'), ['lon', 'sign', 'nak']);
}
K.MOUNTS[ID] = () => render({ audit: true, cold: true });

/** MORPH the wheel to an orientation: a rotation along arcs from whatever is on screen now (interruptible). */
function morphTo(orientation) {
  const el = body(); st.target = orientation; K.a11y.set(ID, spoken());
  document.querySelectorAll('[aria-label="Wheel orientation"] button').forEach((btn, i) => btn.setAttribute('aria-checked', String(['aries-top', 'lagna-left'][i] === orientation)));
  if (!el || !K.card.open(ID)) { st.disp = { orientation, rot: 0 }; return; }
  const g = geometry(el); const a = frameOf(g, st.disp), b = frameOf(g, { orientation, rot: 0 });
  K.motion.run(`${ID}:morph`, 'MORPH', 0, 1, (v) => { const f = K.frame.morph(a, b, v); st.disp = v >= 1 ? { orientation, rot: 0 } : { orientation: f.orientation, rot: f.rot };
    render({ frame: f, audit: K.motion.frame !== null || v >= 1 }); });
}

/* ---------------------------------------------------------------------------------------------
   Bus wiring: K.companion.link does click / Enter selection, hover REVEAL, the companions and the inspector; the
   page adds the instrument's re-draw on focus and on the view instant (the time bar: K.time, ←/→, ⇧, N)
   --------------------------------------------------------------------------------------------- */
function wire(root) {
  K.companion.link(root, c, () => render({ audit: true }));
  K.bus.on((type) => { if (type !== 'instant') return; K.motion.scrub(`${ID}:scrub`, () => render({ force: !!window.__perfRun })); if (!window.__perfRun) audit(); });
  root.addEventListener('click', (e) => { const b = e.target.closest('[aria-label="Wheel orientation"] button'); if (b) morphTo(b.textContent.includes('Lagna') ? 'lagna-left' : 'aries-top'); });
  const ts = T.sunMoon.jdUt; K.time.configure({ step: 10 / 1440, bigStep: 1 / 24, stepLabel: '10 min', bigLabel: '1 h', min: ts[0], max: ts[ts.length - 1] });
}

/* ---------------------------------------------------------------------------------------------
   Page
   --------------------------------------------------------------------------------------------- */
function page() {
  const right = J.seg('Wheel orientation', [['aries-top', 'Meṣa top'], ['lagna-left', TK ? 'Lagna east' : 'Moon east']], st.target);
  K.a11y.set(ID, spoken());
  const card = K.card({ id: ID, title: 'Bhacakra', deva: 'भचक्र', caption: 'the sky at birth · ring kit', aria: 'Bhacakra instrument', minW: innerWidth >= 1440 ? 634 : 554 });
  return K.shell({ section: 'Overview', canvas: `<div class="irow kit">${card}<div class="icol">${K.companion.panel(c, { cls: 'grow-y', key: TK ? 'D1' : 'Chandra', style: STYLE })}</div></div>`, right, label: 'Ring kit' });
}
K.boot(page, (root) => {
  wire(root);
  window.__kit = { render, morphTo, st, audit };
  // tools/gate.cjs reduced motion: each trigger runs one real user motion (here the Wheel MORPH); under reduced motion
  // it must land at once and leave nothing moving
  window.__motion = { wheel: () => morphTo(st.target === 'aries-top' ? 'lagna-left' : 'aries-top') };
  // tools/perf.cjs hooks: one SCRUB step (the view instant across today's series) and one MORPH frame (Meṣa top → Lagna east)
  const ease = K.bezier(0.2, 0, 0, 1);
  window.__perf = { id: ID,
    scrub: (i, n) => { const ts = T.sunMoon.jdUt; K.bus.setInstant(ts[0] + ((ts[ts.length - 1] - ts[0]) * i) / n, 'perf'); },
    morph: (p) => { const g = geometry(body()); render({ frame: K.frame.morph(frameOf(g, { orientation: 'aries-top', rot: 0 }), frameOf(g, { orientation: 'lagna-left', rot: 0 }), ease(p)), force: true }); },
    reset: () => { K.bus.setInstant('now', 'perf'); render({ audit: true }); } };
  if (K.motion.frame !== null) morphTo(st.target === 'aries-top' ? 'lagna-left' : 'aries-top'); // ?frame=f: the MORPH frozen at f
}, { states: ['ref', 'c2', 'polar', 'unknown'] });
})();
